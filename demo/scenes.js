// The five scenes. Each has a group to show, controls, step(dt), a title, a caption and labels.
import * as T from './lib/three.min.js';
import { Cloud, solid, line, color, clamp, mix, ramp, follow, ZERO, ONE, ICE, VIOLET, AMBER } from './light.js';
import { FIRST_QUBITS, CPU_MS, GPU_MS, NEAR, FAR, BOND, CURVE_POINTS, energy, survives, Chip } from './model.js';

const TAU = Math.PI * 2;
const number = (v) => Math.round(v).toLocaleString('en-US');
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const tint = color('#fff'), tint2 = color('#fff');

// ---------- 1. Eight strands ----------

export class Link {
  view = { from: [9.5, 4.4, 12.5], at: [0.8, 0, 0], width: 17, blur: 0.35 };

  constructor() {
    this.group = new T.Group();
    const wires = 8, half = 15, radius = 2.7, each = 330;
    this.gateX = (i) => -7.4 + i * 1.25;
    this.at = (w, x, r = radius) => { const a = (w * TAU) / 8 + x * 0.16 + 0.6; return [x, Math.cos(a) * r, Math.sin(a) * r]; };
    this.half = half; this.radius = radius;
    for (let w = 0; w < wires; w++) this.group.add(line(list(121, (k) => this.at(w, -half + (k * half) / 60)), '#2b4a86', 0.55));
    this.cloud = new Cloud(this.group, wires * each);
    this.dots = list(wires * each, (k) => ({
      w: k % wires, x: (Math.random() * 2 - 1) * half, v: 1.5 + Math.random() * 1.1, a: Math.random() - 0.5, b: Math.random() - 0.5,
      one: Math.random() < 0.5, p: Math.random() * TAU, s: 0.035 + Math.random() ** 3 * 0.09 }));
    this.gates = list(7, (i) => {
      const x = this.gateX(i + 1);
      const pts = list(25, (k) => { const a = ((i + k / 24) * TAU) / 8 + x * 0.16 + 0.6; return new T.Vector3(x, Math.cos(a) * radius, Math.sin(a) * radius); });
      const arc = solid(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.028, 6), VIOLET);
      const ring = solid(new T.TorusGeometry(0.27, 0.03, 8, 40), VIOLET); ring.position.copy(pts[24]);
      const ball = solid(new T.SphereGeometry(0.1, 16, 12), VIOLET); ball.position.copy(pts[0]);
      ring.lookAt(x, ring.position.y * 9, ring.position.z * 9);
      this.group.add(arc, ring, ball);
      return [arc, ring, ball];
    });
    this.start = solid(new T.OctahedronGeometry(0.42), ICE, { wireframe: true });
    this.start.position.set(...this.at(0, this.gateX(0)));
    this.group.add(this.start);
    this.linked = true;
    this.bond = 1;
    this.tally = { true: [0, 0], false: [0, 0] };
    this.time = 0;
    this.looked = -1;
    this.bits = list(8, () => 0);
  }

  controls(ui) {
    ui.main('Look', () => this.look());
    ui.choice('Strands', [['Linked', true], ['Not linked', false]], this.linked, (v) => { this.linked = v; this.looked = -1; });
  }

  look() {
    const shared = Math.random() < 0.5 ? 0 : 1;
    this.bits = this.bits.map(() => (this.linked ? shared : Math.random() < 0.5 ? 0 : 1));
    this.same = this.bits.every((b) => b === this.bits[0]);
    const t = this.tally[this.linked];
    t[0] += this.same; t[1]++;
    this.looked = 0;
  }

  step(dt) {
    this.time += dt;
    if (this.looked >= 0) this.looked += dt;
    if (this.looked > 4.5) this.looked = -1;
    this.bond = follow(this.bond, this.linked ? 1 : 0, dt, 5);
    const t = this.time, { half, radius, cloud } = this;
    this.dots.forEach((d, k) => {
      const x = ((d.x + d.v * t + half) % (2 * half)) - half;
      const on = clamp((x - this.gateX(this.linked ? d.w : 0)) * 1.6);
      const m = this.looked < 0 ? 0 : clamp(this.looked * 9 - Math.abs(x - 2) * 0.35) * on;
      const wob = 0.1 + on * 0.16;
      const [px, py, pz] = this.at(d.w, x, radius + d.a * wob);
      const own = d.one ? ONE : ZERO, face = this.bits[d.w] ? ONE : ZERO;
      const shimmer = mix(0.65 + 0.5 * Math.sin(d.p + t * 7), 1.15, m) * (m > 0 && m < 1 ? 2.5 : 1);
      tint.copy(ICE).multiplyScalar(0.6).lerp(tint2.copy(own).lerp(face, m), on);
      cloud.set(k, px, py + Math.sin(d.p + t * 3) * wob * 0.5, pz + d.b * wob, tint, 0.32 + on * shimmer, d.s * (1 + on * 0.5));
    });
    cloud.update();
    this.gates.forEach((g) => g.forEach((m) => m.material.color.copy(VIOLET).multiplyScalar(0.06 + 0.4 * this.bond)));
    this.start.rotation.set(t, t * 0.7, 0);
  }

  title() { return this.looked >= 0 ? this.bits.join('') : 'Both 0 and 1'; }

  caption() {
    if (this.looked < 0) return this.linked ? 'Eight linked qubits. Each one is 0 and 1 at once, until you look.' : 'Without the links, every qubit decides alone.';
    if (this.linked) return 'One look, and all eight agree. This is entanglement.';
    return this.same ? 'All the same, but only by luck.' : 'No links, no agreement.';
  }

  note() {
    const say = (name, [a, b]) => (b ? `${name}: ${a} of ${b} looks all the same` : '');
    return [say('Linked', this.tally.true), say('Not linked', this.tally.false)].filter(Boolean).join('  ·  ');
  }
}

// ---------- 2. The speed test ----------

const CPU_C = color('#ff5a86'), GPU_C = color('#2f8fff');

export class Race {
  view = { from: [0, 1.0, 16.8], at: [0, -0.5, 0], width: 19.5, blur: 0.75 };

  constructor() {
    this.group = new T.Group();
    this.max = 576;
    this.clouds = [new Cloud(this.group, this.max), new Cloud(this.group, this.max)];
    this.jitter = list(this.max, () => Math.random());
    this.time = 0;
    this.set(25);
  }

  set(qubits) {
    this.qubits = qubits;
    this.ms = [CPU_MS[qubits - FIRST_QUBITS], GPU_MS[qubits - FIRST_QUBITS]];
    this.nx = qubits < 10 ? 2 ** Math.ceil(qubits / 2) : 32;
    this.ny = qubits < 10 ? 2 ** Math.floor(qubits / 2) : 18;
    this.gap = Math.min(0.62, 7.6 / this.nx, 5 / this.ny);
    this.wait = Math.min(GPU_MS[0], this.ms[1] * 0.9); // the small runs show how long the GPU needs to get going
    this.phase = 'ready';
    this.clock = 0;
  }

  controls(ui) {
    ui.main('Run the test', () => { this.phase = 'race'; this.run = 0; });
    ui.slider('Qubits', FIRST_QUBITS, FIRST_QUBITS + CPU_MS.length - 1, this.qubits, (v) => this.set(v), String);
  }

  step(dt) {
    this.time += dt;
    const [cpu, gpu] = this.ms, first = Math.min(cpu, gpu), last = Math.max(cpu, gpu);
    if (this.phase === 'race') {
      this.run += dt;
      // Slow motion until the first one is done, a pause, then fast forward
      this.clock = this.run < 4.5 ? (this.run / 4.5) * first : first + (last - first) * ramp(this.run, 5.8, 8.2);
      if (this.run > 8.2) this.phase = 'done';
    }
    const gates = this.qubits, n = this.nx * this.ny, t = this.time;
    this.gate = [clamp(this.clock / cpu) * gates, clamp((this.clock - this.wait) / (gpu - this.wait)) * gates];
    this.clouds.forEach((cloud, k) => {
      const g = this.gate[k], over = g >= gates - 1e-9, pass = over ? 1 : g - Math.floor(g);
      for (let i = 0; i < this.max; i++) {
        if (i >= n) { cloud.set(i, 0, 0, 0, ICE, 0, 0); continue; }
        const x = i % this.nx, y = Math.floor(i / this.nx), j = this.jitter[i];
        const d = k ? pass - (x / this.nx) * 0.8 : pass - i / n;
        let power = 0.28, lift = 0;
        if (over) power = 1.1;
        else if (g > 0) {
          const tail = k ? 6 : 60;
          power = d > 0 ? 0.7 + (k ? 2.4 : 3.2) * Math.exp(-d * tail) : g > 1 ? 0.5 : 0.24;
          lift = d > 0 ? Math.exp(-d * tail) * 0.45 : 0;
        }
        const v = ((this.ny - 1) / 2 - y) * this.gap * 1.12;
        const up = lift * 1.9 + 0.1 * Math.sin(x * 0.5 + t * 1.3) * Math.cos(y * 0.6 + t);
        cloud.set(i, (k ? 4.7 : -4.7) + (x - (this.nx - 1) / 2) * this.gap, v * 0.75 + up * 0.66, -v * 0.66 + up * 0.75,
          k ? GPU_C : CPU_C, power * 1.7 * (0.75 + 0.5 * j), (0.085 + 0.05 * j * j) * Math.sqrt(this.gap / 0.24) * (1 + lift * 1.2));
      }
      cloud.update();
    });
  }

  labels() {
    const ms = (v) => (v < 10 ? `${v.toFixed(2)} ms` : `${number(v)} ms`);
    return ['CPU', 'GPU'].map((name, k) => {
      const g = this.gate[k];
      const state = this.phase === 'ready' ? 'ready' : g >= this.qubits - 1e-9 ? `all ${this.qubits} gates done` : k && g === 0 ? 'getting started' : `gate ${Math.floor(g) + 1} of ${this.qubits}`;
      return { at: [k ? 4.7 : -4.7, -2.5, 2.1], below: true, big: name, small: `${state}<br>${ms(Math.min(this.clock, this.ms[k]))}`, tint: k ? '#7dbcff' : '#ff86a8' };
    });
  }

  title() { return `${this.qubits} qubits`; }

  caption() {
    const [cpu, gpu] = this.ms, ratio = Math.max(cpu, gpu) / Math.min(cpu, gpu), times = ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1);
    if (this.phase === 'ready') return `${number(2 ** this.qubits)} numbers. Every gate means going through all of them again.`;
    if (this.phase === 'done') return gpu < cpu ? `The GPU is ${times} times as fast.` : `The CPU is ${times} times as fast. The GPU needs too long to get started.`;
    if (this.run < 4.5) return 'The CPU works through the list bit by bit. The GPU does thousands at once.';
    return gpu < cpu ? 'The GPU has finished. The CPU is still working.' : 'The CPU has finished first.';
  }

  note() {
    const each = 2 ** this.qubits / (this.nx * this.ny);
    const speed = this.phase !== 'race' ? '' : this.run < 4.5 ? '  ·  slow motion' : this.run > 5.8 ? '  ·  fast forward' : '';
    return `${each > 1.5 ? `each dot stands for ${number(each)} numbers  ·  ` : ''}measured times, free Google Colab T4${speed}`;
  }
}

// ---------- 3. The bond ----------

export class Bond {
  view = { from: [-3.2, 1.6, 9.2], at: [0, 0, 0], width: 8.5, blur: 0.55 };

  constructor() {
    this.group = new T.Group();
    this.cloud = new Cloud(this.group, 26000);
    this.cores = new Cloud(this.group, 2);
    // Electron cloud of two 1s orbitals (exponent as in STO-3G): a part around each atom and a shared part
    const u = Math.random;
    this.dots = list(this.cloud.count, () => ({
      kind: u(), side: u() < 0.5 ? -1 : 1, r: -Math.log(u() * u() * u() + 1e-12) / 2, cos: 2 * u() - 1, f: u() * TAU,
      w: 0.25 + u() * 0.9, e: -Math.log(u() + 1e-9), eta: 2 * u() - 1, s: u() }));
    this.distance = 1.9; this.speed = 0; this.time = 0; this.free = false;
  }

  controls(ui) {
    ui.main('Let go', () => { this.free = true; });
    this.slider = ui.slider('Distance', NEAR * 100, FAR * 100, this.distance * 100, (v) => { this.distance = v / 100; this.speed = 0; this.free = false; },
      (v) => `${(v / 100).toFixed(2)} Å`);
  }

  step(dt) {
    this.time += dt;
    if (this.free) {
      for (let k = 0; k < 10; k++) {
        const slope = (energy(this.distance + 0.004) - energy(this.distance - 0.004)) / 0.008;
        this.speed += (-slope * 11 - this.speed * 1.5) * (dt / 10);
        this.distance = clamp(this.distance + this.speed * (dt / 10), NEAR, FAR);
      }
      this.slider?.(this.distance * 100);
    }
    const Z = 1.24 / 0.529177, SIZE = 1.75, h = this.distance / 2, w = Z * this.distance;
    const overlap = Math.exp(-w) * (1 + w + (w * w) / 3), share = overlap / (1 + overlap);
    this.dots.forEach((o, i) => {
      const xi = 1 + (o.e / w) * 1.25, sin = Math.sqrt(1 - o.cos * o.cos), r = o.r / Z;
      const s = ramp((share - o.kind) * 14 + 0.5, 0, 1), f = o.f + this.time * o.w * 0.5;
      const x = mix(o.side * h + r * o.cos, h * xi * o.eta, s);
      const q = mix(r * sin, h * Math.sqrt(Math.max((xi * xi - 1) * (1 - o.eta * o.eta), 0)), s);
      tint.setRGB(mix(0.16, 1, s), mix(0.42, 0.36, s), mix(1, 0.62, s));
      this.cloud.set(i, x * SIZE, q * Math.cos(f) * SIZE, q * Math.sin(f) * SIZE, tint, 0.075 + o.s ** 9 * 1.7, 0.016 + o.s ** 8 * 0.035);
    });
    this.cloud.update();
    [-1, 1].forEach((k, i) => this.cores.set(i, k * h * SIZE, 0, 0, ICE, 4, 0.1));
    this.cores.update();
  }

  chart() { // a small energy curve, drawn as SVG
    const X = (d) => 14 + ((d - NEAR) / (FAR - NEAR)) * 272, Y = (e) => 118 - ((e + 1.15) / 0.56) * 100;
    const dots = CURVE_POINTS.map(([d, e]) => `<circle cx="${X(d)}" cy="${Y(e)}" r="1.5" fill="#6d8fce"/>`).join('');
    const x = X(this.distance), y = Y(energy(this.distance));
    return `<svg viewBox="0 0 300 130">${dots}<circle cx="${x}" cy="${y}" r="10" fill="#ff5a86" opacity=".35"/><circle cx="${x}" cy="${y}" r="4.5" fill="#fff"/></svg><span>Energy, from my VQE: ${energy(this.distance).toFixed(3)} Hartree</span>`;
  }

  title() { return `${this.distance.toFixed(2)} Å`; }

  caption() {
    const d = this.distance;
    if (Math.abs(d - BOND) < 0.03 && Math.abs(this.speed) < 0.05) return 'Lowest energy found: this is the length of a hydrogen bond.';
    if (this.free) return Math.abs(d - BOND) < 0.15 ? 'Almost there…' : d > BOND ? 'The atoms pull each other closer…' : 'Too close. They push each other away…';
    return d > 1.7 ? 'Two separate atoms, each with its own electron cloud.' : d < 0.6 ? 'Too close: the two cores push each other away.' : 'The clouds overlap. The pink part is shared: that is the bond.';
  }

  note() { return 'the cloud is a simple model, the energies come from my 4-qubit circuit'; }
}

// ---------- 4. Noise ----------

export const RATES = [0.0001, 0.001, 0.003, 0.01, 0.03, 0.1];
const LONG = 56, SHORT = 3;

export class Noise {
  view = { from: [-6.5, 3.2, 17], at: [0.2, 0.35, 0], width: 23, blur: 0.5 };

  constructor() {
    this.group = new T.Group();
    this.count = 900;
    this.lanes = [[SHORT, 1.35, AMBER], [LONG, -2.1, ICE]].map(([gates, y, own]) => {
      const x = (g) => -8 + ((g + 0.5) / gates) * 16;
      const rings = list(gates, (g) => {
        const ring = solid(new T.TorusGeometry(1.05, gates > 9 ? 0.016 : 0.035, 8, 64), VIOLET);
        ring.position.set(x(g), y, 0);
        ring.rotation.y = Math.PI / 2;
        this.group.add(ring);
        return ring;
      });
      return { gates, y, own, x, rings, cloud: new Cloud(this.group, this.count) };
    });
    const u = Math.random;
    this.dots = list(this.count, () => {
      const a = u() * TAU, r = Math.sqrt(u()) * 0.72;
      return { y: Math.cos(a) * r, z: Math.sin(a) * r, lag: u() ** 1.4 * 3.2, s: 0.04 + u() ** 4 * 0.09, dx: u() - 0.3, dy: u() - 0.5, dz: u() * 2 - 1, p: u() * TAU };
    });
    this.rate = 3;
    this.time = 0;
    this.sent = -1;
    this.deal();
  }

  controls(ui) {
    ui.main('Send', () => { this.sent = 0; });
    ui.slider('Errors per gate', 0, RATES.length - 1, this.rate, (v) => { this.rate = v; this.deal(); this.sent = -1; }, (v) => `${+(RATES[v] * 100).toFixed(2)}%`);
  }

  // Each point is one run. It fails at the gate where the chance of still being right drops below its rank.
  deal() {
    const p = RATES[this.rate];
    for (const lane of this.lanes) {
      const rank = list(this.count, (i) => (i + 0.5) / this.count);
      for (let i = this.count - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rank[i], rank[j]] = [rank[j], rank[i]]; }
      lane.fails = rank.map((r) => { const g = Math.ceil(Math.log(r) / Math.log(1 - p)) - 1; return g < lane.gates ? g : Infinity; });
      lane.right = Math.round(survives(p, lane.gates) * 100);
    }
  }

  step(dt) {
    this.time += dt;
    if (this.sent >= 0) this.sent += dt;
    const SPEED = 4.2, t = this.time, front = this.sent < 0 ? -11 : -11 + this.sent * SPEED;
    for (const lane of this.lanes) {
      this.dots.forEach((d, i) => {
        const free = front - d.lag, x = Math.min(free, 10.8 - d.lag * 0.5), f = lane.fails[i], xf = f < Infinity ? lane.x(f) : 99;
        const lost = free > xf ? (free - xf) / SPEED : 0;
        if (lost) {
          const k = Math.min(lost, 3), fade = Math.exp(-lost * 0.75);
          lane.cloud.set(i, xf + d.dx * k * 1.2 + 0.4 * k, lane.y + d.y + d.dy * k * 1.5 - 0.35 * k * k, d.z + d.dz * k * 1.3, ONE, (0.35 + 3 * Math.exp(-lost * 5)) * fade, d.s * 1.1);
        } else lane.cloud.set(i, x, lane.y + d.y + Math.sin(d.p + t * 4) * 0.04, d.z, lane.own, this.sent < 0 ? 0.65 : 1.15, d.s);
      });
      lane.cloud.update();
      lane.done = front - 3.2 > lane.x(lane.gates - 1);
      lane.rings.forEach((ring, g) => {
        const d = front - 1.2 - lane.x(g);
        ring.material.color.copy(VIOLET).multiplyScalar((lane.gates > 9 ? 0.2 : 0.45) + (this.sent >= 0 ? 1.1 * Math.exp(-(d * d) / 2.5) : 0));
      });
    }
  }

  labels() {
    const below = (lane) => lane.gates > 9 && innerWidth < 760; // phones have more room underneath
    return this.lanes.map((lane) => ({ at: [-8.6, lane.y + (below(lane) ? -1.4 : 1.2), 0], left: true, below: below(lane), big: `${lane.gates} gates`, small: lane.done ? `${lane.right}% arrive unharmed` : '', tint: lane.gates > 9 ? '#9ecbff' : '#ffc27a' }));
  }

  title() { return 'Every gate can fail'; }

  caption() {
    if (this.sent < 0) return `Real quantum gates make mistakes. Here, ${+(RATES[this.rate] * 100).toFixed(2)}% of the time.`;
    if (!this.lanes[1].done) return 'Each point is one run. Every mistake throws some of them out.';
    return 'The usual circuit for hydrogen needs 56 of these gates. My version needs 3.';
  }

  note() { return 'the gates are CNOTs  ·  the short version only works for this small molecule'; }
}

// ---------- 5. The chip ----------

const NAMES = 'ABC';
const place = (i) => ((i & 1) << 2) | (i & 2) | (i >> 2); // columns read A B C from left to right

export class Core {
  view = { from: [-2.6, 3.4, 15], at: [0, -0.35, 0], width: 16.5, blur: 0.4 };

  constructor() {
    this.group = new T.Group();
    this.chip = new Chip();
    this.x = (i) => (place(i) - 3.5) * 1.55;
    const W = 6.9, D = 2.1, Y = this.Y = -1.6;
    const box = [[-W, Y, -D], [W, Y, -D], [W, Y, D], [-W, Y, D], [-W, Y, -D]];
    this.group.add(line(box, '#8f7bff', 0.9), line(box.map(([x, , z]) => [x, Y - 0.35, z]), '#8f7bff', 0.45));
    const pins = [], traces = [];
    for (let i = 0; i < 22; i++) for (const s of [-1, 1]) {
      const x = -W + 0.35 + (i * (2 * W - 0.7)) / 21, c = this.x(i % 8), bend = s * (1.15 + 0.1 * (i % 5));
      pins.push([x, Y - 0.15, s * D], [x, Y - 0.15, s * (D + 0.45)], [x, Y - 0.15, s * (D + 0.45)], [x, Y - 0.75, s * (D + 0.6)]);
      traces.push([x, Y, s * D], [x, Y, bend], [x, Y, bend], [c, Y, s * 0.62]);
    }
    this.group.add(line(pins, '#7f8fb8', 0.7, T.LineSegments), line(traces, '#4760a8', 0.35, T.LineSegments));
    this.pads = list(8, (i) => {
      const ring = solid(new T.TorusGeometry(0.56, 0.02, 8, 48), ICE);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(this.x(i), Y, 0);
      this.group.add(ring);
      return ring;
    });
    this.each = 300;
    this.cloud = new Cloud(this.group, 8 * this.each);
    this.dots = list(8 * this.each, () => ({ a: Math.random() * TAU, r: Math.sqrt(Math.random()) * 0.44, h: Math.random(), v: 0.1 + Math.random() * 0.25, s: 0.04 + Math.random() ** 4 * 0.08 }));
    this.sparks = new Cloud(this.group, 80);
    this.level = list(8, (i) => this.chip.value(i));
    this.qubit = 0; this.queue = []; this.time = 0; this.pause = 0;
  }

  controls(ui) {
    ui.choice('Qubit', [['A', 0], ['B', 1], ['C', 2]], this.qubit, (v) => { this.qubit = v; });
    ui.button('Split', () => this.add('H'), 'Hadamard gate: half 0, half 1');
    ui.button('Flip', () => this.add('X'), 'X gate: 0 and 1 change places');
    ui.button('Sign', () => this.add('Z'), 'Z gate: the 1 part turns negative');
    ui.button('Link to next', () => this.add('CNOT'), 'CNOT gate: flips the next qubit if this one is 1');
    ui.button('Reset', () => this.reset());
    ui.main('Show me', () => this.show());
  }

  reset() { this.queue = []; this.now = null; this.last = null; this.chip.reset(); }

  show() { this.reset(); this.queue = [['H', 0, 1], ['CNOT', 1, 0], ['CNOT', 2, 1]]; this.pause = 0.8; }

  add(gate) {
    if (this.queue.length > 5) return;
    const next = (this.qubit + 1) % 3;
    this.queue.push(gate === 'CNOT' ? [gate, next, this.qubit] : [gate, this.qubit, next]);
  }

  step(dt) {
    this.time += dt;
    this.pause = Math.max(this.pause - dt, 0);
    if (!this.now && this.queue.length && !this.pause) this.now = { gate: this.queue.shift(), clock: 0, t: 0 };
    let pair = null, t = 0;
    const n = this.now;
    if (n) {
      n.t += dt / 0.42;
      if (n.t > 0.5 && !n.applied) { this.chip.tick(...n.gate, n.clock); n.applied = true; }
      if (n.t >= 1) { n.clock++; n.t = 0; n.applied = false; }
      if (n.clock > 3) { this.last = n.gate; this.now = null; this.pause = 0.55; } else { pair = Chip.pair(n.clock, n.gate[1]); t = n.t; }
    }
    const TALL = 4.1;
    for (let i = 0; i < 8; i++) {
      const v = this.level[i] = follow(this.level[i], this.chip.value(i), dt, 9), h = Math.abs(v), active = pair?.includes(i);
      this.pads[i].material.color.copy(active ? VIOLET : ICE).multiplyScalar(active ? 2.2 : 0.3 + h * 0.6);
      for (let k = 0; k < this.each; k++) {
        const d = this.dots[i * this.each + k], up = (d.h + this.time * d.v) % 1, a = d.a + this.time * 0.4;
        this.cloud.set(i * this.each + k, this.x(i) + Math.cos(a) * d.r, this.Y + 0.05 + up * h * TALL, Math.sin(a) * d.r,
          v < 0 ? AMBER : ZERO, h < 0.01 ? 0 : 0.75 + 1.1 * up ** 6, d.s);
      }
    }
    this.cloud.update();
    for (let k = 0; k < 80; k++) {
      if (!pair) { this.sparks.set(k, 0, 0, 0, ICE, 0, 0); continue; }
      const [a, b] = pair.map((i) => this.x(i)), s = clamp(t * 1.25 - (k % 40) * 0.006), dir = k < 40 ? s : 1 - s;
      const y = this.Y + 3.5 + Math.sin(dir * Math.PI) * (0.5 + (b - a) * 0.13) * (k < 40 ? 1 : 0.6);
      this.sparks.set(k, mix(a, b, dir), y, 0, VIOLET, 2.4 * (1 - (k % 40) / 40), 0.13 - (k % 40) * 0.002);
    }
    this.sparks.update();
  }

  words([gate, target, control]) {
    const a = NAMES[target], c = NAMES[control];
    return { H: `Split ${a}: half 0, half 1.`, X: `Flip ${a}: 0 and 1 change places.`, Z: `Sign ${a}: the part where ${a} is 1 turns negative.`, CNOT: `Link ${c} to ${a}: where ${c} is 1, flip ${a}.` }[gate];
  }

  labels() {
    return list(8, (i) => ({ at: [this.x(i), this.Y - 0.2, 1.15], small: [0, 1, 2].map((q) => (i >> q) & 1).join(''), tint: Math.abs(this.level[i]) > 0.05 ? '#ffffff' : '#7385a8' }));
  }

  title() { return this.now ? `Clock ${this.now.clock + 1} of 4` : 'My chip'; }

  caption() {
    if (this.now) return this.words(this.now.gate);
    if ([0, 7].every((i) => Math.abs(this.chip.value(i)) > 0.7)) return 'Only 000 and 111 are left: three linked qubits.';
    if (this.last) return this.words(this.last);
    return 'Can you light only the first and the last column?';
  }

  note() { return 'blue is positive, orange is negative  ·  same steps and rounding as my VHDL design, tested in simulation'; }
}
