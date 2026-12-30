import { Vector3, OrbitControls } from './lib/three.min.js';
import { Stage, clamp } from './light.js';
import { Coherence, Race, Landscape, Noise, Faults, Core } from './scenes.js';

const $ = (id) => document.getElementById(id);
const SCENES = [
  { id: 'coherence', name: 'Entanglement', make: Coherence },
  { id: 'speed', name: 'Speed test', make: Race },
  { id: 'hydrogen', name: 'Hydrogen', make: Landscape },
  { id: 'noise', name: 'Noise', make: Noise },
  { id: 'errors', name: 'Real chip', make: Faults },
  { id: 'chip', name: 'VHDL chip', make: Core },
];

const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
const setText = (e, text) => { if (e.textContent !== text) e.textContent = text; };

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

for (const s of SCENES) {
  const tab = el('a', { href: `#${s.id}`, textContent: s.name });
  tab.dataset.id = s.id;
  $('tabs').append(tab);
}

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let stage, controls, scene, entry, last = 0, drift = 0;

function frameCamera() { // fit the scene between the title and the buttons
  const w = innerWidth, h = innerHeight, { camera } = stage, { from, width } = scene.view;
  const at = (w < h && scene.view.phone) || scene.view.at;
  stage.resize(w, h, Math.min(devicePixelRatio, 1.5));
  const panel = h - $('caption').getBoundingClientRect().top, top = w >= 760 ? 60 : scene.chart ? 230 : 90;
  camera.setViewOffset(w, h, 0, (panel - top) / 2, w, h);
  camera.updateProjectionMatrix();
  const target = new Vector3(...at), dir = new Vector3(...from).sub(target);
  const room = 1.9 * clamp((h - panel - top) / h / 0.62, 0.55, 1);
  const distance = Math.max(dir.length(), width / (2 * Math.tan((19 * Math.PI) / 180) * Math.min(w / h, room)));
  controls.target.copy(target);
  camera.position.copy(target).addScaledVector(dir.normalize(), distance);
  controls.minDistance = distance * 0.35;
  controls.maxDistance = distance * 1.6;
}

function open(id) {
  const next = SCENES.find((s) => s.id === id) ?? SCENES[0];
  if (next === entry) return;
  scene?.group.removeFromParent();
  entry = next;
  scene = next.scene ??= new next.make();
  stage.scene.add(scene.group);
  $('bar').replaceChildren();
  $('labels').replaceChildren();
  $('chart').replaceChildren();
  scene.controls(ui);
  for (const tab of $('tabs').children) {
    if (tab.dataset.id === next.id) { tab.setAttribute('aria-current', 'true'); tab.scrollIntoView({ block: 'nearest', inline: 'center' }); } else tab.removeAttribute('aria-current');
  }
  setText($('caption'), scene.caption());
  frameCamera();
}

const spot = new Vector3();
function drawLabels() {
  const labels = scene.labels?.() ?? [];
  while ($('labels').children.length < labels.length) $('labels').append(el('div', {}, el('b'), el('span')));
  labels.forEach((l, i) => {
    const e = $('labels').children[i];
    spot.set(...l.at).applyMatrix4(scene.group.matrixWorld).project(stage.camera);
    const x = ((spot.x + 1) / 2) * innerWidth, y = ((1 - spot.y) / 2) * innerHeight;
    e.className = l.big ? '' : 'bits';
    e.style.color = l.tint;
    e.style.textAlign = l.left ? 'left' : 'center';
    e.style.transform = `translate(${(l.left ? Math.max(x, 18) : x).toFixed(1)}px, ${y.toFixed(1)}px) translate(${l.left ? '0' : '-50%'}, ${l.big && !l.below ? '-100%' : '0'})`;
    setText(e.firstChild, l.big ?? '');
    if (e.html !== l.small) { e.html = l.small; e.lastChild.innerHTML = l.small; }
  });
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  scene.step(dt);
  drift += dt;
  if (!still) scene.group.rotation.y = Math.sin(drift * 0.22) * 0.07;
  controls.update();
  setText($('title'), scene.title());
  setText($('caption'), scene.caption());
  setText($('note'), scene.note());
  if (scene.chart) $('chart').innerHTML = scene.chart();
  stage.camera.updateMatrixWorld();
  scene.group.updateMatrixWorld();
  drawLabels();
  stage.render(stage.camera.position.distanceTo(controls.target), scene.view.blur);
  requestAnimationFrame(frame);
}

try {
  stage = new Stage($('view'));
  controls = new OrbitControls(stage.camera, $('view'));
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 2.1;
  const route = () => open(location.hash.slice(1));
  addEventListener('hashchange', route);
  addEventListener('resize', frameCamera);
  route();
  requestAnimationFrame((now) => { last = now; frame(now); });
} catch (error) {
  setText($('caption'), 'This browser can’t show 3D graphics.');
  console.error(error);
}
