import { WebGLRenderer, Scene, PerspectiveCamera, Vector3, ACESFilmicToneMapping, PCFShadowMap, OrbitControls } from './lib/three.min.js';
import { buildDesk, Lens } from './desk.js';
import { Coins, Race, Hydrogen, Whisper, Lamps } from './toys.js';

const $ = (id) => document.getElementById(id);
const rad = (deg) => (deg * Math.PI) / 180;

const TOYS = [
  { id: 'coins', name: 'Magic coins', make: Coins, why: [
    'A qubit is like a spinning coin: 0 and 1 at the same time, until you look. Then it lands on one of them.',
    'Linked (entangled) qubits land together. I linked two of them and measured 1,000 times: always 00 or 11, never a mix.',
    'The coins are a comparison. Real qubits can do more: their parts can also cancel each other out, which coins can’t.'] },
  { id: 'race', name: 'Painting race', make: Race, why: [
    'To imitate a quantum computer, a normal one has to work through a huge list of numbers. Every extra qubit doubles the list.',
    'A CPU has a few strong workers, a GPU has thousands of simple ones. The team needs a moment to get ready, so it only pays off for big jobs.',
    'The race uses my measured times on a Google Colab T4 GPU. The CPU runs my own NumPy simulator. The number of workers is only a picture.'] },
  { id: 'hydrogen', name: 'Two atoms', make: Hydrogen, why: [
    'Two hydrogen atoms stay at the distance where their energy is lowest. That is the length of the bond.',
    'Each white dot on the track is an energy I calculated with a 4-qubit circuit. The method is called VQE: try, measure, improve, repeat.',
    'Result: 0.74 Å, less than a billionth of a metre, as expected for this simple model.'] },
  { id: 'whisper', name: 'Whisper game', make: Whisper, why: [
    'Real quantum gates make small mistakes. In a long circuit they pile up, like in the whisper game.',
    'The usual circuit for hydrogen has 56 linking gates (CNOTs). I found a version for this small molecule that needs only 3.',
    'So it survives about 17 times more noise before a simple calculation without a quantum computer is better.'] },
  { id: 'chip', name: 'Build it yourself', make: Lamps, why: [
    'This is the chip I designed in VHDL. It holds 8 numbers, one for each possible result of 3 qubits. A lamp shows how big the number is.',
    'Every gate mixes or swaps lamps in pairs, one pair per clock tick, so each gate takes 4 ticks.',
    'This page follows the same steps and the same rounding as the chip. The chip is tested in simulation, not yet on a real board.'] },
];

// ---------- Controls ----------

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

const ui = {
  main: (text, action) => $('bar').append(el('button', { textContent: text, className: 'main', onclick: action })),
  button: (text, action, title = '') => $('bar').append(el('button', { textContent: text, title, onclick: action })),
  choice(name, options, start, change) {
    const buttons = options.map(([text, value]) => el('button', { textContent: text, onclick() {
      buttons.forEach((b) => b.setAttribute('aria-pressed', b === this));
      change(value);
    } }));
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', options[i][1] === start));
    const box = el('div', { className: 'choice' }, ...buttons);
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', name);
    $('bar').append(box);
  },
  slider(name, min, max, value, change, show) {
    const out = el('output', { textContent: show(value) });
    const input = el('input', { type: 'range', min, max, value });
    input.addEventListener('input', () => { out.textContent = show(+input.value); change(+input.value); });
    $('bar').append(el('label', {}, el('span', {}, `${name} `, out), input));
    return (v) => { input.value = v; out.textContent = show(v); };
  },
};

let toy, current, arriving = 0, leaving = null;

function open(id) {
  const next = TOYS.find((t) => t.id === id) ?? TOYS[0];
  if (next === current) return;
  if (toy) { leaving?.group.removeFromParent(); leaving = toy; }
  current = next;
  toy = next.toy ??= new next.make();
  if (leaving === toy) leaving = null;
  scene.add(toy.group);
  arriving = 0;
  $('bar').replaceChildren();
  toy.controls(ui);
  $('whyText').replaceChildren(...next.why.map((text) => el('p', { textContent: text })));
  for (const tab of $('tabs').children) {
    if (tab.dataset.id === next.id) { tab.setAttribute('aria-current', 'true'); tab.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    else tab.removeAttribute('aria-current');
  }
  resize(); // the buttons may need more or less room now
}

for (const t of TOYS) {
  const tab = el('a', { href: `#${t.id}`, textContent: t.name });
  tab.dataset.id = t.id;
  $('tabs').append(tab);
}

// ---------- View ----------

const scene = new Scene();
const camera = new PerspectiveCamera(30, 1, 20, 2600);
camera.up.set(0, 0, 1);
const target = new Vector3(0, 12, 30);
const VIEW = new Vector3(0.03, -0.92, 0.38).normalize();
let renderer, controls, lens, display, distance = 0, last = 0;

function resize() {
  const w = $('view').clientWidth, h = $('view').clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  lens.resize();
  camera.aspect = w / h;
  // Leave room for the buttons below, and fit the toy's width on narrow screens
  const panel = h - $('status').getBoundingClientRect().top;
  camera.setViewOffset(w, h, 0, Math.min(panel * 0.3, h * 0.12), w, h);
  camera.updateProjectionMatrix();
  const old = distance;
  distance = Math.max(345, (345 * 0.8 * h) / Math.max(h - panel, h * 0.4), 250 / (2 * Math.tan(rad(15)) * camera.aspect));
  if (!old) camera.position.copy(target).addScaledVector(VIEW, distance);
  else camera.position.sub(controls.target).multiplyScalar(distance / old).add(controls.target);
  controls.minDistance = distance * 0.5;
  controls.maxDistance = distance * 1.4;
}

async function setUp() {
  try {
    renderer = new WebGLRenderer({ canvas: $('view'), powerPreference: 'high-performance' });
  } catch {
    $('status').textContent = 'This browser can’t show 3D graphics.';
    return;
  }
  await document.fonts.load('800 80px "Nunito Variable"').catch(() => {});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  display = buildDesk(scene, renderer);
  lens = new Lens(renderer, camera);
  controls = new OrbitControls(camera, $('view'));
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minPolarAngle = rad(20);
  controls.maxPolarAngle = rad(84);
  controls.minAzimuthAngle = rad(-55);
  controls.maxAzimuthAngle = rad(55);
  resize();
  new ResizeObserver(resize).observe($('view'));
  const route = () => open(location.hash.slice(1));
  addEventListener('hashchange', route);
  route();
  requestAnimationFrame((now) => { last = now; frame(now); });
}

// A new toy drops onto the desk while the old one shrinks away.
const land = (t) => (t < 0.55 ? 1 - (t / 0.55) ** 2 : 0.05 * Math.sin(((t - 0.55) / 0.45) * Math.PI));

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  arriving = Math.min(arriving + dt / 0.7, 1);
  toy.group.position.z = 150 * land(arriving);
  toy.group.scale.setScalar(0.6 + 0.4 * Math.min(arriving / 0.4, 1));
  if (leaving) {
    const s = leaving.group.scale.x - dt * 5;
    if (s > 0.05) leaving.group.scale.setScalar(s);
    else { leaving.group.removeFromParent(); leaving = null; }
  }
  toy.step(dt);
  const text = toy.status();
  if ($('status').textContent !== text) $('status').textContent = text;
  toy.screen(display.canvas.getContext('2d'));
  display.refresh();
  controls.update();
  lens.render(scene, camera.position.distanceTo(controls.target) + 110);
  requestAnimationFrame(frame);
}

setUp();
