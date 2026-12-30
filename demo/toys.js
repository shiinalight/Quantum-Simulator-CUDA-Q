// The five toys. Each one has a group to show, controls, and step(dt) for its movement.
// Units are millimetres, Z is up.
import * as T from './lib/three.min.js';
import { mat, add, box, upright, canvas } from './desk.js';
import { FIRST_QUBITS, CPU_MS, GPU_MS, NEAR, FAR, BOND, CURVE_POINTS, energy, survives, Chip } from './model.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const smooth = (t) => t * t * (3 - 2 * t);
const follow = (value, goal, dt, speed = 8) => value + (goal - value) * (1 - Math.exp(-dt * speed));
const BLUE = '#3f8fc4', CORAL = '#e8694a', GOLD = '#f2b441', INK = '#3a322d', CREAM = '#fbf3e4';
export const FONT = '"Nunito Variable", ui-rounded, system-ui, sans-serif';
const number = (v) => Math.round(v).toLocaleString('en-US');

const glowing = (color, power = 1.6) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) });

function print(text, { w = 256, h = 128, size = 80, color = INK, ground = null } = {}) {
  return canvas(w, h, (c) => {
    if (ground) { c.fillStyle = ground; c.fillRect(0, 0, w, h); }
    c.fillStyle = color;
    c.font = `800 ${size}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + size * 0.05);
  });
}

function label(parent, text, width, height, position, options) {
  const m = add(parent, new T.PlaneGeometry(width, height),
    mat('#ffffff', 0.8, { map: print(text, options), transparent: true }), position, false);
  m.receiveShadow = false;
  return m;
}

// ---------- Little helpers: many small robots drawn at once ----------

class Helpers {
  constructor(parent, count, color) {
    const make = (geometry, material, n = count, shadow = false) => {
      const m = new T.InstancedMesh(geometry, material, n);
      m.castShadow = shadow;
      m.receiveShadow = shadow;
      m.frustumCulled = false;
      parent.add(m);
      return m;
    };
    this.count = count;
    this.color = new T.Color(color);
    this.body = make(upright(new T.CapsuleGeometry(3.4, 3.6, 8, 20)).translate(0, 0, 5.2), mat('#ffffff', 0.4), count, true);
    this.face = make(box(5.4, 1.6, 3.6, 0.8).translate(0, -2.9, 7.2), mat('#2b3038', 0.25));
    this.eyes = make(new T.SphereGeometry(0.62, 10, 8), glowing('#a8f0ff', 1.8), count * 2);
    this.tip = make(new T.SphereGeometry(0.95, 10, 8).translate(0, 0, 11.8), mat(GOLD, 0.4));
    this.o = new T.Object3D();
    this.eye = new T.Object3D();
    this.o.add(this.eye);
    for (let i = 0; i < count; i++) this.tint(i);
  }

  tint(i, color) {
    this.body.setColorAt(i, color ? new T.Color(color) : this.color);
    this.body.instanceColor.needsUpdate = true;
  }

  put(i, x, y, z = 0, { turn = 0, size = 1, squash = 0 } = {}) {
    const { o, eye } = this;
    o.position.set(x, y, z);
    o.rotation.set(0, 0, turn);
    o.scale.set(size * (1 + squash * 0.5), size * (1 + squash * 0.5), size * (1 - squash));
    o.updateMatrixWorld();
    for (const m of [this.body, this.face, this.tip]) m.setMatrixAt(i, o.matrixWorld);
    [-1.2, 1.2].forEach((ex, k) => {
      eye.position.set(ex, -3.6, 7.3);
      eye.updateMatrixWorld();
      this.eyes.setMatrixAt(i * 2 + k, eye.matrixWorld);
    });
    for (const m of [this.body, this.face, this.tip, this.eyes]) m.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Small drawings for the screen on the desk (960 x 540) ----------

function screenTitle(c, text) {
  c.fillStyle = '#122033';
  c.fillRect(0, 0, 960, 540);
  c.fillStyle = '#8fe6ff';
  c.font = `800 64px ${FONT}`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(text, 56, 78);
}

function screenBar(c, y, name, amount, value, color) {
  c.font = `700 46px ${FONT}`;
  c.textAlign = 'left';
  c.fillStyle = '#dce9f5';
  c.fillText(name, 56, y);
  c.textAlign = 'right';
  c.fillText(value, 904, y);
  c.fillStyle = '#24374f';
  c.beginPath(); c.roundRect(56, y + 36, 848, 52, 26); c.fill();
  c.fillStyle = color;
  c.beginPath(); c.roundRect(56, y + 36, Math.max(52, 848 * clamp(amount)), 52, 26); c.fill();
}

// ---------- 1. Magic coins ----------

export class Coins {
  constructor() {
    this.group = new T.Group();
    this.count = 5;
    this.magic = true;
    this.tally = { magic: [0, 0], normal: [0, 0] };
    this.coins = [];
    const face = (digit, color) => canvas(256, 256, (c) => {
      c.fillStyle = color; c.fillRect(0, 0, 256, 256);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 9;
      c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke();
      c.fillStyle = '#fff'; c.font = `900 170px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(digit, 128, 138);
    });
    const upright2D = (texture, turn) => { texture.center.set(0.5, 0.5); texture.rotation = turn; return texture; };
    const rim = mat(GOLD, 0.28, { metalness: 0.65 });
    const zero = mat('#ffffff', 0.35, { map: upright2D(face('0', BLUE), Math.PI / 2) });
    const one = mat('#ffffff', 0.35, { map: upright2D(face('1', CORAL), -Math.PI / 2) });
    const geometry = upright(new T.CylinderGeometry(14, 14, 2.8, 64));
    for (let i = 0; i < 8; i++) {
      const turn = new T.Group();
      const coin = add(turn, geometry, [rim, zero, one]);
      this.group.add(turn);
      this.coins.push({ turn, coin, angle: i * 1.3, tilt: 1, face: 0, scale: i < this.count ? 1 : 0 });
    }
    this.thread = add(this.group, new T.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2), glowing('#ffb45a', 3), [0, 0, 15], false);
    this.sparks = Array.from({ length: 4 }, () => add(this.group, new T.SphereGeometry(1.9, 14, 10), glowing('#ffe2ad', 4), [0, 0, 15], false));
    this.phase = 'spin';
    this.time = 0;
  }

  controls(ui) {
    ui.main('Stop the coins', () => this.stop());
    ui.choice('Coins', [['Magic', true], ['Ordinary', false]], this.magic, (v) => { this.magic = v; this.spin(); });
    ui.slider('How many', 2, 8, this.count, (v) => { this.count = v; this.spin(); }, String);
  }

  spin() { this.phase = 'spin'; this.time = 0; }

  stop() {
    if (this.phase === 'land') this.spin();
    const shared = Math.random() < 0.5 ? 0 : 1;
    const live = this.coins.slice(0, this.count);
    for (const coin of live) coin.face = this.magic ? shared : Math.random() < 0.5 ? 0 : 1;
    this.same = live.every((coin) => coin.face === live[0].face);
    const t = this.tally[this.magic ? 'magic' : 'normal'];
    t[0] += this.same; t[1]++;
    this.phase = 'land';
    this.time = 0;
  }

  step(dt) {
    this.time += dt;
    if (this.phase === 'land' && this.time > 3.4) this.spin();
    const gap = Math.min(33, 205 / this.count);
    const landing = this.phase === 'land';
    this.coins.forEach((coin, i) => {
      const live = i < this.count;
      coin.scale = follow(coin.scale, live ? 1 : 0, dt, 9);
      const x = (i - (this.count - 1) / 2) * gap;
      coin.turn.position.x = follow(coin.turn.position.x, x, dt, 9);
      coin.turn.visible = coin.scale > 0.02;
      const size = coin.scale * Math.min(1, gap / 31);
      coin.turn.scale.setScalar(Math.max(size, 0.001));
      if (!landing) {
        const speed = this.magic ? 7 : 5.6 + ((i * 37) % 11) * 0.35;
        coin.angle = this.magic ? follow(coin.angle, this.coins[0].angle, dt, i ? 5 : 0) + speed * dt : coin.angle + speed * dt;
      } else {
        const rest = Math.round(coin.angle / TAU) * TAU;
        coin.angle = follow(coin.angle, rest, dt, 6);
      }
      coin.tilt = follow(coin.tilt, landing ? 0 : 1, dt, landing ? 7 : 5);
      // Standing on its edge while spinning, face up when it has landed. Leans a little to the viewer.
      const down = coin.face ? Math.PI : 0;
      coin.coin.rotation.x = coin.tilt * Math.PI / 2 + (1 - coin.tilt) * (down + 0.62);
      const wobble = landing ? Math.exp(-this.time * 3) * Math.sin(this.time * 26) * 0.16 : 0;
      coin.coin.rotation.y = wobble;
      coin.turn.rotation.z = coin.angle;
      coin.turn.position.z = size * (1.6 + 14 * Math.max(coin.tilt, 0.58));
    });
    const wide = (this.count - 1) * gap;
    const on = this.magic ? 1 : 0;
    this.thread.visible = on;
    const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 160);
    const z = this.coins[0].turn.position.z;
    this.thread.scale.set(Math.max(wide, 1), pulse, pulse);
    this.thread.position.z = z;
    this.sparks.forEach((s, i) => {
      s.visible = Boolean(on);
      s.position.set((((this.time * 0.45 + i / 4) % 1) - 0.5) * wide, -3, z);
    });
  }

  status() {
    if (this.phase === 'spin') {
      return this.magic
        ? 'The coins are linked. Nobody knows how they will land.'
        : 'Ordinary coins. Each one lands on its own.';
    }
    const face = this.coins[0].face;
    if (this.magic) return `All ${face}. Linked coins always agree.`;
    return this.same ? `All ${face}, but only by luck.` : 'A random mix. No link, no agreement.';
  }

  screen(c) {
    screenTitle(c, 'All the same?');
    const line = (t) => (t[1] ? `${t[0]} of ${t[1]}` : 'not tried');
    const part = (t) => (t[1] ? t[0] / t[1] : 0);
    screenBar(c, 190, 'Magic coins', part(this.tally.magic), line(this.tally.magic), GOLD);
    screenBar(c, 370, 'Ordinary coins', part(this.tally.normal), line(this.tally.normal), '#7f98b5');
  }
}

// ---------- 2. The painting race ----------

const COLS = 24, ROWS = 14, TILES = COLS * ROWS, TILE = 3.9, TEAM = 42;
const PICTURE = (() => { // a heart over hills
  const tiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let k = 0; k < COLS; k++) {
      const x = (k - 11.5) / 5.4, y = (6.6 - r) / 5.0 + 0.12;
      const heart = (x * x + y * y - 1) ** 3 - x * x * y ** 3 < 0;
      const hill = r > 10.6 + 1.5 * Math.sin(k * 0.42 + 1);
      tiles.push(heart ? (r + k) % 5 ? '#ee6f73' : '#f58d8c' : hill ? (k + r) % 2 ? '#74b17a' : '#82bd83' : r < 5 ? '#8ec9e6' : '#a9d8ea');
    }
  }
  return tiles.map((t) => new T.Color(t));
})();
const BARE = new T.Color('#efe6d6');

export class Race {
  constructor() {
    this.group = new T.Group();
    this.qubits = 25;
    this.sides = [['CPU', -58, 1, '#f0a04b'], ['GPU', 58, TEAM, '#6cc18b']].map(([name, x, workers, color]) => {
      const board = new T.Group();
      board.position.set(x, 12, 23);
      board.rotation.x = 0.62;
      this.group.add(board);
      add(board, box(COLS * TILE + 7, ROWS * TILE + 7, 4, 1.6), mat('#fffaf0', 0.5), [0, 0, -2.2]);
      const tiles = new T.InstancedMesh(box(TILE - 0.35, TILE - 0.35, 1.4, 0.4), mat('#ffffff', 0.55), TILES);
      tiles.receiveShadow = true;
      const o = new T.Object3D();
      for (let i = 0; i < TILES; i++) {
        o.position.set(...this.spot(i), 0.5);
        o.updateMatrix();
        tiles.setMatrixAt(i, o.matrix);
        tiles.setColorAt(i, BARE);
      }
      board.add(tiles);
      const sign = label(this.group, name === 'CPU' ? 'CPU: 1 worker' : 'GPU: a big team', 78, 13, [x, -43, 1.0], { w: 768, h: 128, size: 82 });
      sign.rotation.x = 0.35;
      sign.position.z = 4;
      return { name, workers, tiles, painted: 0, team: new Helpers(board, workers, color), progress: 0, at: Array.from({ length: workers }, () => null) };
    });
    this.phase = 'ready';
    this.time = 0;
  }

  spot(i) { return [(i % COLS - (COLS - 1) / 2) * TILE, ((ROWS - 1) / 2 - Math.floor(i / COLS)) * TILE]; }

  // Which tile comes after how many others. The team shares the board in equal pieces.
  order(side, i) {
    if (side.workers === 1) return i;
    const share = TILES / side.workers;
    return Math.floor(i / share) + (i % share) * side.workers;
  }

  times() { const i = this.qubits - FIRST_QUBITS; return [CPU_MS[i], GPU_MS[i]]; }

  controls(ui) {
    ui.main('Start the race', () => { this.phase = 'race'; this.time = 0; });
    ui.slider('Qubits', FIRST_QUBITS, FIRST_QUBITS + CPU_MS.length - 1, this.qubits, (v) => {
      this.qubits = v; this.phase = 'ready'; this.time = 0;
    }, String);
  }

  step(dt) {
    this.time += dt;
    const real = this.times();
    const fastest = Math.min(...real);
    const clock = this.phase === 'race' ? (this.time / 2.6) * fastest : 0; // the winner always takes 2.6 s here
    this.ended = this.phase === 'race' && this.time > 2.6;
    const start = GPU_MS[0]; // time to get the GPU going, whatever the size
    this.sides.forEach((side, k) => {
      const wait = k ? Math.min(start, real[1] * 0.9) : 0;
      side.progress = clamp((clock - wait) / (real[k] - wait));
      side.waiting = this.phase === 'race' && k === 1 && clock < wait;
      const goal = Math.floor(side.progress * TILES + 1e-6);
      if (goal !== side.painted) {
        for (let i = 0; i < TILES; i++) side.tiles.setColorAt(i, this.order(side, i) < goal ? PICTURE[i] : BARE);
        side.tiles.instanceColor.needsUpdate = true;
        side.painted = goal;
      }
      const busy = this.phase === 'race' && !side.waiting && side.progress < 1;
      const done = side.progress >= 1;
      for (let w = 0; w < side.workers; w++) {
        const share = TILES / side.workers;
        const inside = Math.min(side.progress * share, share - 0.001);
        const i = Math.floor(w * share + inside);
        let [x, y] = this.spot(i), z = 1.2;
        if (done) { // step off the board, so the picture is visible
          const row = w % 2;
          x = side.workers === 1 ? 0 : ((w - row) / 2 - 10) * 4.5 + row * 2.2;
          y = -32.5 - row * 5.5;
          z = row * 3.6 - 1;
        }
        const p = side.at[w] ??= [x, y, z];
        const quick = done ? 7 : 40;
        [x, y, z].forEach((v, a) => { p[a] = follow(p[a], v, dt, quick); });
        const hop = done ? Math.abs(Math.sin(this.time * 7 + w)) * 4 : busy ? Math.abs(Math.sin(this.time * 20 + w * 2)) * 1.1 : 0;
        const breathe = Math.sin(this.time * 3 + w) * 0.03;
        side.team.put(w, p[0], p[1], p[2] + hop, { size: side.workers === 1 ? 1.6 : 0.8, squash: breathe, turn: busy ? Math.sin(this.time * 12 + w) * 0.25 : 0 });
      }
    });
  }

  status() {
    const size = `${number(2 ** this.qubits)} numbers`;
    if (this.phase === 'ready') return `${this.qubits} qubits: ${size} to work through`;
    if (!this.ended) return this.sides[1].waiting ? 'The GPU team is still getting ready…' : 'Who paints the whole picture first?';
    const [cpu, gpu] = this.times();
    const ratio = Math.max(cpu, gpu) / Math.min(cpu, gpu);
    const times = ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1);
    return gpu < cpu ? `The GPU is ${times} times as fast` : 'Small job: the CPU is done before the team starts';
  }

  screen(c) {
    const [cpu, gpu] = this.times(), most = Math.max(cpu, gpu);
    const ms = (v) => (v < 10 ? `${v.toFixed(2)} ms` : `${number(v)} ms`);
    screenTitle(c, `Measured, ${this.qubits} qubits`);
    screenBar(c, 190, 'CPU', cpu / most, ms(cpu), '#f0a04b');
    screenBar(c, 370, 'GPU', gpu / most, ms(gpu), '#6cc18b');
  }
}

// ---------- 3. Two atoms and a marble ----------

export class Hydrogen {
  constructor() {
    this.group = new T.Group();
    this.distance = 1.9;
    this.speed = 0;
    this.phase = 'held';
    this.time = 0;
    this.x = (d) => (d - (NEAR + FAR) / 2) * 88;
    this.z = (d) => 14 + (energy(d) + 1.1373) * 118;

    // The track: its height is the energy at that distance.
    const track = new T.Group();
    track.position.set(0, 44, 0);
    this.group.add(track);
    const shape = new T.Shape();
    shape.moveTo(this.x(NEAR), 0);
    for (let d = NEAR; d <= FAR + 1e-6; d += 0.02) shape.lineTo(this.x(d), this.z(d) - 5);
    shape.lineTo(this.x(FAR), 0);
    add(track, new T.ExtrudeGeometry(shape, { depth: 15, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, curveSegments: 4 })
      .rotateX(Math.PI / 2), mat('#7fb7b0', 0.55), [0, 7.5, 0]);
    const dots = new T.SphereGeometry(1.25, 14, 10);
    for (const [d, e] of CURVE_POINTS) add(track, dots, mat('#fffaf0', 0.4), [this.x(d), -8.6, 14 + (e + 1.1373) * 118 - 7.5], false);
    this.marble = add(track, new T.SphereGeometry(6, 40, 28), new T.MeshPhysicalMaterial({ color: CORAL, roughness: 0.12, clearcoat: 1 }));
    const flag = new T.Group();
    flag.position.set(this.x(BOND), 9, 8);
    track.add(flag);
    add(flag, upright(new T.CylinderGeometry(0.7, 0.7, 44, 12)), mat('#fffaf0', 0.5), [0, 0, 22]);
    const cloth = label(flag, '0.74 Å', 26, 12, [13.4, 0, 38], { w: 320, h: 148, size: 88, color: '#fff', ground: CORAL });
    cloth.rotation.x = Math.PI / 2;
    cloth.material.side = T.DoubleSide;

    // The atoms: a surface around both nuclei that melts into one when they are close.
    this.atoms = new T.Group();
    this.atoms.position.set(0, -26, 23);
    this.group.add(this.atoms);
    this.N = 160; this.M = 40;
    const g = this.cloud = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array((this.N + 1) * (this.M + 1) * 3), 3));
    const index = [];
    for (let i = 0; i < this.N; i++) for (let j = 0; j < this.M; j++) {
      const a = i * (this.M + 1) + j, b = a + this.M + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
    g.setIndex(index);
    const skin = add(this.atoms, g, new T.MeshPhysicalMaterial({
      color: '#3b9be0', transparent: true, opacity: 0.42, roughness: 0.35, envMapIntensity: 0.5, depthWrite: false, side: T.DoubleSide }));
    skin.frustumCulled = false;
    this.nuclei = [0, 1].map(() => add(this.atoms, new T.SphereGeometry(4.6, 32, 24),
      new T.MeshPhysicalMaterial({ color: CORAL, roughness: 0.2, clearcoat: 1, emissive: '#7a1f0a', emissiveIntensity: 0.4 })));
  }

  controls(ui) {
    ui.main('Let go', () => { this.phase = 'free'; this.time = 0; });
    this.slider = ui.slider('Distance', NEAR * 100, FAR * 100, this.distance * 100, (v) => {
      this.distance = v / 100; this.speed = 0; this.phase = 'held';
    }, (v) => `${(v / 100).toFixed(2)} Å`);
  }

  shape() { // where the electron density of two atoms has the same value
    const half = this.distance * 17, decay = 0.13, level = Math.exp(-decay * 15);
    const field = (x, r) => Math.exp(-decay * Math.hypot(x - half, r)) + Math.exp(-decay * Math.hypot(x + half, r));
    let lo = half, hi = half + 40;
    for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (field(m, 0) > level) lo = m; else hi = m; }
    const end = lo, p = this.cloud.attributes.position;
    for (let i = 0; i <= this.N; i++) {
      const x = -end * Math.cos((i / this.N) * Math.PI);
      let a = 0, b = 34;
      if (field(x, 0) <= level) b = 0;
      for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (field(x, m) > level) a = m; else b = m; }
      for (let j = 0; j <= this.M; j++) {
        const t = (j / this.M) * TAU;
        p.setXYZ(i * (this.M + 1) + j, x, a * Math.cos(t), a * Math.sin(t));
      }
    }
    p.needsUpdate = true;
    this.cloud.computeVertexNormals();
    this.nuclei[0].position.x = -half;
    this.nuclei[1].position.x = half;
  }

  step(dt) {
    this.time += dt;
    if (this.phase === 'free') {
      for (let k = 0; k < 10; k++) {
        const h = dt / 10;
        const slope = (energy(this.distance + 0.004) - energy(this.distance - 0.004)) / 0.008;
        this.speed += (-slope * 11 - this.speed * 1.5) * h;
        this.distance = clamp(this.distance + this.speed * h, NEAR, FAR);
      }
      this.slider?.(this.distance * 100);
    }
    this.marble.position.set(this.x(this.distance), 0, this.z(this.distance) + 2);
    this.marble.rotation.y = this.x(this.distance) / 6;
    this.atoms.position.z = 23 + Math.sin(this.time * 1.6) * 0.8;
    this.shape();
  }

  status() {
    const d = this.distance;
    if (Math.abs(d - BOND) < 0.03 && Math.abs(this.speed) < 0.05) return 'Found it: the atoms rest where the energy is lowest';
    if (this.phase === 'free' && Math.abs(d - BOND) < 0.15) return 'Almost there…';
    if (this.phase === 'free') return d > BOND ? 'The atoms pull each other closer…' : 'Too close! They push each other away…';
    if (d < 0.6) return 'Too close: the two cores push each other away';
    if (d > 1.7) return 'Too far apart: the bond is breaking';
    return 'The marble shows the energy. Where would it stop?';
  }

  screen(c) {
    screenTitle(c, 'Energy');
    c.fillStyle = '#fff';
    c.textAlign = 'left';
    c.font = `800 128px ${FONT}`;
    c.fillText(energy(this.distance).toFixed(3), 56, 250);
    c.font = `700 46px ${FONT}`;
    c.fillStyle = '#dce9f5';
    c.fillText('Hartree', 470, 270);
    c.fillText('Lowest possible: -1.137', 56, 400);
    c.fillStyle = Math.abs(this.distance - BOND) < 0.05 ? '#6fe39a' : '#f2b441';
    c.fillText(`Distance: ${this.distance.toFixed(2)} Å`, 56, 475);
  }
}

// ---------- 4. The whisper game ----------

const LONG = 56, SHORT = 3, PER_ROW = 14;
export const RATES = [0.0001, 0.001, 0.005, 0.01, 0.03, 0.1];

export class Whisper {
  constructor() {
    this.group = new T.Group();
    this.rate = 3;
    this.lines = [
      { name: 'Short', at: Array.from({ length: SHORT }, (_, i) => [-56 + i * 56, -50]), pace: 0.55, color: '#f0a04b' },
      { name: 'Long', at: Array.from({ length: LONG }, (_, i) => {
        const row = Math.floor(i / PER_ROW), k = i % PER_ROW;
        return [((row % 2 ? PER_ROW - 1 - k : k) - (PER_ROW - 1) / 2) * 13.4, 58 - row * 21];
      }), pace: 0.095, color: '#8fb4e0' },
    ].map((line) => ({
      ...line, team: new Helpers(this.group, line.at.length, line.color), bounce: line.at.map(() => 0),
      ball: add(this.group, new T.SphereGeometry(3.3, 24, 18), new T.MeshStandardMaterial({ color: '#ff8a1c', emissive: '#ff7a00', emissiveIntensity: 0.9, roughness: 0.3 }), [0, 0, 20]),
    }));
    this.phase = 'ready';
    this.time = 0;
    this.reset();
  }

  controls(ui) {
    ui.main('Send the message', () => { this.reset(); this.phase = 'send'; this.time = 0; });
    ui.slider('Mistakes', 0, RATES.length - 1, this.rate, (v) => { this.rate = v; this.phase = 'ready'; this.reset(); },
      (v) => `${+(RATES[v] * 100).toFixed(2)}%`);
  }

  reset() {
    for (const line of this.lines) {
      // One throw of the dice per helper, like one possible error per CNOT
      line.wrong = line.at.findIndex(() => Math.random() < RATES[this.rate]);
      line.bounce.fill(0);
      line.at.forEach((_, i) => line.team.tint(i));
      line.reached = -1;
    }
  }

  step(dt) {
    this.time += dt;
    for (const line of this.lines) {
      const last = line.at.length - 1;
      const pos = this.phase === 'send' ? clamp(this.time / line.pace, 0, last) : 0;
      const i = Math.floor(pos), t = smooth(pos - i);
      const [a, b] = [line.at[i], line.at[Math.min(i + 1, last)]];
      if (this.phase === 'send') {
        while (line.reached < i) {
          line.reached++;
          line.bounce[line.reached] = 1;
          if (line.wrong >= 0 && line.reached >= line.wrong) line.team.tint(line.reached, line.reached === line.wrong ? '#d8453c' : '#b98bc9');
        }
      }
      const broken = line.wrong >= 0 && line.reached >= line.wrong;
      line.done = this.phase === 'send' && pos >= last;
      line.broken = broken;
      line.at.forEach(([x, y], k) => {
        line.bounce[k] = follow(line.bounce[k], 0, dt, 5);
        const cheer = line.done && !broken ? Math.abs(Math.sin(this.time * 6 + k)) * 2.5 : 0;
        line.team.put(k, x, y, cheer, {
          squash: line.bounce[k] * 0.28 + Math.sin(this.time * 2.4 + k) * 0.015,
          size: line.name === 'Short' ? 1.45 : 1.05,
          turn: k === line.wrong && broken ? Math.sin(this.time * 14) * 0.3 : 0 });
      });
      const high = line.name === 'Short' ? 23 : 17.5;
      line.ball.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, high + Math.sin(t * Math.PI) * (line.name === 'Short' ? 13 : 4));
      line.ball.material.color.set(broken ? '#6d2f8c' : '#ff8a1c');
      line.ball.material.emissive.set(broken ? '#3c0f57' : '#ff7a00');
      line.ball.scale.setScalar(line.name === 'Short' ? 1.25 : 1);
    }
  }

  status() {
    const p = `${+(RATES[this.rate] * 100).toFixed(2)}%`;
    if (this.phase === 'ready') return `Every helper gets it wrong ${p} of the time`;
    const [short, long] = this.lines;
    if (!long.done) return long.broken ? 'Oh no, one helper got it wrong, and nobody can fix it' : 'So far, so good…';
    if (short.broken && long.broken) return 'Both messages got scrambled this time';
    if (long.broken) return 'The short chain made it. The long one did not.';
    return short.broken ? 'Bad luck for the short chain this time' : 'Both made it this time. Send another one!';
  }

  screen(c) {
    const p = RATES[this.rate];
    const line = (v) => `${(v * 100).toFixed(v > 0.995 ? 1 : 0)} of 100`;
    screenTitle(c, 'Messages that arrive safely');
    screenBar(c, 190, '3 helpers', survives(p, SHORT), line(survives(p, SHORT)), '#f0a04b');
    screenBar(c, 370, '56 helpers', survives(p, LONG), line(survives(p, LONG)), '#8fb4e0');
  }
}

// ---------- 5. The chip with eight lamps ----------

const NAMES = 'ABC';
const place = (i) => ((i & 1) << 2) | (i & 2) | (i >> 2); // read the lamps as A B C from left to right

export class Lamps {
  constructor() {
    this.group = new T.Group();
    this.chip = new Chip();
    this.qubit = 0;
    this.queue = [];
    this.now = null;
    this.time = 0;
    const pack = new T.Group();
    this.group.add(pack);
    add(pack, box(206, 62, 9, 2), mat('#2a2f36', 0.5), [0, 8, 7]);
    const pin = box(5, 9, 1.6, 0.4), metal = mat('#d5dade', 0.25, { metalness: 0.9 });
    for (let i = 0; i < 17; i++) for (const y of [-26, 42]) add(pack, pin, metal, [-88 + i * 11, y, 4]);
    label(pack, 'qsim3', 40, 10, [-78, -16, 11.7], { w: 512, h: 128, size: 88, color: '#aeb7c0' });
    this.clocks = [0, 1, 2, 3].map((i) => add(pack, new T.SphereGeometry(2, 16, 12), mat('#48505a', 0.5), [58 + i * 9, -15, 12.5], false));

    this.lamps = Array.from({ length: 8 }, (_, i) => {
      const x = (place(i) - 3.5) * 24.5;
      const glass = add(this.group, upright(new T.CylinderGeometry(7.8, 7.8, 62, 40, 1, true)),
        new T.MeshPhysicalMaterial({ color: '#eaf6ff', transparent: true, opacity: 0.22, roughness: 0.05, clearcoat: 1, depthWrite: false, side: T.DoubleSide }), [x, 12, 43], false);
      add(this.group, new T.TorusGeometry(7.8, 0.9, 12, 44), mat('#fffaf0', 0.4), [x, 12, 74]);
      add(this.group, upright(new T.CylinderGeometry(9, 10, 4, 40)), mat('#fffaf0', 0.4), [x, 12, 13]);
      const light = add(this.group, upright(new T.CylinderGeometry(6.2, 6.2, 1, 40)).translate(0, 0, 0.5), glowing(GOLD, 1), [x, 12, 15], false);
      const bits = [0, 1, 2].map((q) => (i >> q) & 1).join('');
      const tag = label(this.group, bits, 19, 9.5, [x, -42, 1], { size: 100 });
      tag.rotation.x = 0.4;
      tag.position.z = 3;
      return { x, glass, light, level: 0 };
    });
    this.arc = add(this.group, new T.SphereGeometry(2.6, 18, 14), glowing('#ffe9b8', 5), [0, 12, 84], false);
    this.arc2 = this.arc.clone();
    this.group.add(this.arc2);

    const inner = this.group; // a little smaller and to the left, so the screen stays visible
    inner.scale.setScalar(0.86);
    inner.position.x = -22;
    this.group = new T.Group();
    this.group.add(inner);
  }

  controls(ui) {
    ui.choice('Qubit', [['A', 0], ['B', 1], ['C', 2]], this.qubit, (v) => { this.qubit = v; });
    ui.button('Split', () => this.run('H'), 'Hadamard gate: half 0, half 1');
    ui.button('Flip', () => this.run('X'), 'X gate: swaps 0 and 1');
    ui.button('Sign', () => this.run('Z'), 'Z gate: turns the 1 part negative');
    ui.button('Link to next', () => this.run('CNOT'), 'CNOT gate: flips the next qubit if this one is 1');
    ui.button('Reset', () => { this.queue = []; this.now = null; this.chip.reset(); this.last = null; });
    ui.main('Show me', () => this.show());
  }

  show() {
    this.now = null;
    this.last = null;
    this.chip.reset();
    this.queue = [['H', 0, 1], ['CNOT', 1, 0], ['CNOT', 2, 1]];
    this.pause = 0.9;
  }

  run(gate) {
    if (this.queue.length > 5) return;
    this.queue.push(gate === 'CNOT' ? [gate, (this.qubit + 1) % 3, this.qubit] : [gate, this.qubit, (this.qubit + 1) % 3]);
  }

  step(dt) {
    const TICK = 0.42;
    this.pause = Math.max((this.pause ?? 0) - dt, 0);
    if (!this.now && this.queue.length && !this.pause) this.now = { gate: this.queue.shift(), clock: 0, t: 0, applied: false };
    this.time += dt;
    let pair = null, t = 0;
    if (this.now) {
      const n = this.now;
      n.t += dt / TICK;
      if (n.t > 0.5 && !n.applied) { this.chip.tick(...n.gate, n.clock); n.applied = true; }
      if (n.t >= 1) { n.clock++; n.t = 0; n.applied = false; }
      if (n.clock > 3) { this.last = n.gate; this.now = null; this.pause = 0.55; } else { pair = Chip.pair(n.clock, n.gate[1]); t = n.t; }
    }
    this.clocks.forEach((m, i) => {
      const on = this.now && this.now.clock === i;
      m.material.color.set(on ? '#6fe39a' : '#48505a');
      m.material.emissive.set(on ? '#3ddc84' : '#000000');
      m.scale.setScalar(on ? 1.35 : 1);
    });
    this.lamps.forEach((lamp, i) => {
      const v = this.chip.value(i);
      lamp.level = follow(lamp.level, v, dt, 9);
      const h = Math.abs(lamp.level);
      lamp.light.visible = h > 0.01;
      lamp.light.scale.z = Math.max(h * 56, 0.01);
      lamp.light.material.color.set(lamp.level < 0 ? '#1f7fe0' : '#ff9a1a').multiplyScalar(0.95 + h * 0.35);
      lamp.glass.material.opacity = pair?.includes(i) ? 0.5 : 0.22;
    });
    this.arc.visible = this.arc2.visible = Boolean(pair);
    if (pair) {
      const [a, b] = pair.map((i) => this.lamps[i].x);
      const mid = (a + b) / 2, r = (b - a) / 2, s = smooth(t);
      const up = Math.min(Math.abs(r), 30);
      this.arc.position.set(mid - r * Math.cos(s * Math.PI), 12, 78 + Math.sin(s * Math.PI) * up);
      this.arc2.position.set(mid + r * Math.cos(s * Math.PI), 12, 78 + Math.sin(s * Math.PI) * up * 0.6);
    }
  }

  ghz() {
    return !this.now && [0, 7].every((i) => Math.abs(this.chip.value(i)) > 0.7);
  }

  words([gate, target, control]) {
    if (gate === 'H') return `Split ${NAMES[target]}: half 0, half 1`;
    if (gate === 'X') return `Flip ${NAMES[target]}: 0 and 1 change places`;
    if (gate === 'Z') return `Sign ${NAMES[target]}: the 1 part turns negative (blue)`;
    return `Link ${NAMES[control]} to ${NAMES[target]}: if ${NAMES[control]} is 1, flip ${NAMES[target]}`;
  }

  status() {
    if (this.now) return this.words(this.now.gate);
    if (this.ghz()) return 'Only 000 and 111 are left: three linked qubits!';
    if (this.last) return this.words(this.last);
    return 'Challenge: can you light only the first and the last lamp?';
  }

  screen(c) {
    screenTitle(c, 'Chance of each result');
    this.lamps.forEach((lamp, i) => {
      const x = 62 + place(i) * 107, h = lamp.level ** 2 * 300;
      c.fillStyle = '#24374f'; c.beginPath(); c.roundRect(x, 140, 82, 300, 14); c.fill();
      if (h > 2) { c.fillStyle = GOLD; c.beginPath(); c.roundRect(x, 440 - h, 82, h, Math.min(14, h / 2)); c.fill(); }
      c.fillStyle = '#dce9f5'; c.font = `700 36px ${FONT}`; c.textAlign = 'center';
      c.fillText(`${Math.round(lamp.level ** 2 * 100)}%`, x + 41, 484);
    });
  }
}
