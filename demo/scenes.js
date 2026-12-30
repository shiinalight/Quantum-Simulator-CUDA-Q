// The six scenes. Each has a group to show, controls, step(dt), a title, a caption and labels.
import * as T from './lib/three.min.js';
import { Cloud, solid, line, color, clamp, mix, ramp, follow, ZERO, ONE, ICE, VIOLET, AMBER } from './light.js';
import { FIRST_QUBITS, CPU_MS, GPU_MS, GHZ, NEAR, FAR, simple, energy, bestAngle, exact, survives, SHARES, ERRORS_MHA, Chip } from './model.js';

const TAU = Math.PI * 2;
const number = (v) => Math.round(v).toLocaleString('en-US');
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const tint = color('#fff'), tint2 = color('#fff');

// ---------- 1. Coherence of a GHZ state ----------

// Phase as a colour that comes back to its start after one turn
const WHEEL = [[0, '#2f8bff'], [0.27, '#9a7bff'], [0.5, '#ff3f7f'], [0.74, '#ffa12e'], [0.88, '#5fd6c0'], [1, '#2f8bff']].map(([a, c]) => [a, color(c)]);
export function phaseColor(out, phase) {
  const x = (((phase / TAU) % 1) + 1) % 1;
  const i = WHEEL.findIndex(([a], k) => x <= WHEEL[k + 1][0]);
  return out.copy(WHEEL[i][1]).lerp(WHEEL[i + 1][1], (x - WHEEL[i][0]) / (WHEEL[i + 1][0] - WHEEL[i][0]));
}

export class Coherence {
  view = { from: [4.4, 5.0, 12.5], at: [0.3, 0.75, 0], width: 11, blur: 0.15 };

  constructor() {
    this.group = new T.Group();
    this.half = 2.6;
    const e = this.half + 0.4;
    this.group.add(line([[-e, 0, -e], [e, 0, -e], [e, 0, e], [-e, 0, e], [-e, 0, -e]], '#2b4a86', 0.8));
    this.floor = new Cloud(this.group, 256);
    this.each = 1500;
    this.cloud = new Cloud(this.group, 4 * this.each);
    this.dots = list(4 * this.each, () => ({ x: Math.random() - 0.5, z: Math.random() - 0.5, h: Math.random(), s: Math.random(), away: [Math.random() - 0.5, Math.random(), Math.random() - 0.5] }));
    this.time = 0; this.phi = 0; this.keep = 1; this.shown = 1; this.turning = false;
    this.size(3);
  }

  size(n) { this.n = n; this.data = GHZ[n]; }

  controls(ui) {
    ui.main('Turn all qubits', () => { this.phi = 0; this.turning = true; });
    ui.choice('Qubits', Object.keys(GHZ).map((n) => [n, +n]), this.n, (v) => this.size(v));
    this.angle = ui.slider('φ', 0, 360, (this.phi * 360) / TAU, (v) => { this.phi = (v * TAU) / 360; this.turning = false; }, (v) => `${Math.round(v)}°`);
    ui.slider('Coherence', 0, 100, this.keep * 100, (v) => { this.keep = v / 100; }, (v) => `${v}%`);
  }

  step(dt) {
    this.time += dt;
    if (this.turning) {
      this.phi = Math.min(this.phi + dt * 1.05, TAU);
      if (this.phi === TAU) this.turning = false;
      this.angle?.((this.phi * 360) / TAU);
    }
    this.shown = follow(this.shown, this.keep, dt, 6);
    const { half, n, data, time } = this, side = Math.min(2 ** n, 16);
    for (let i = 0; i < 256; i++) {
      const on = i < side * side, x = (i % side) / (side - 1), z = Math.floor(i / side) / (side - 1);
      this.floor.set(i, (x * 2 - 1) * half, 0, (z * 2 - 1) * half, ICE, on ? 0.18 : 0, on ? 0.07 : 0);
    }
    this.floor.update();
    // [row, column, height, direction of the phase]
    const bars = [[-1, -1, data.p0, 0], [1, 1, data.p1, 0], [-1, 1, data.C / 2, -1], [1, -1, data.C / 2, 1]];
    this.dots.forEach((o, i) => {
      const [r, c, value, turn] = bars[Math.floor(i / this.each)], lost = turn && o.s > this.shown ? clamp((o.s - this.shown) * 5) : 0;
      if (turn) phaseColor(tint, turn * n * this.phi); else tint.copy(ZERO).lerp(ICE, 0.5);
      const power = (0.2 + o.h * 0.35 + (o.s * 7 % 1) ** 5) * (0.85 + 0.25 * Math.sin(o.s * 80 + time * 3)) * (1 - lost);
      this.cloud.set(i, c * half + o.x * 0.55 + o.away[0] * lost * 4, o.h * value * 6.4 + o.away[1] * lost * 2, r * half + o.z * 0.55 + o.away[2] * lost * 4, tint, power, 0.035 + (o.s * 13 % 1) ** 6 * 0.05);
    });
    this.cloud.update();
  }

  fidelity() { return (this.data.p0 + this.data.p1 + this.data.C * this.keep) / 2; }

  chart() {
    const X = (a) => 26 + (a / TAU) * 262, Y = (v) => 62 - v * 48, C = this.data.C * this.shown, { n } = this;
    const path = list(181, (i) => `${i ? 'L' : 'M'}${X((i * TAU) / 180).toFixed(1)} ${Y(C * Math.cos((n * i * TAU) / 180)).toFixed(1)}`).join('');
    const dots = this.keep === 1 ? this.data.points.map((v, i) => `<circle cx="${X((i * TAU) / (4 * n))}" cy="${Y(v)}" r="2.6" fill="#fff"/>`).join('') : '';
    const x = X(this.phi), y = Y(C * Math.cos(n * this.phi)), c = `#${phaseColor(tint, n * this.phi).getHexString()}`;
    return `<svg viewBox="0 0 300 124"><path d="M26 10V114M26 62H288" stroke="#3b4a69" fill="none"/><path d="${path}" stroke="#7d9be0" fill="none" stroke-width="1.6"/>${dots}<circle cx="${x}" cy="${y}" r="9" fill="${c}" opacity=".45"/><circle cx="${x}" cy="${y}" r="4.5" fill="${c}"/><g fill="#8797b6" font-size="11"><text x="2" y="18">+1</text><text x="8" y="66">0</text><text x="4" y="114">−1</text></g></svg><span>Parity ⟨${'X'.repeat(Math.min(n, 4))}${n > 4 ? '…' : ''}⟩ against φ${this.keep === 1 ? '. White: measured' : ''}</span>`;
  }

  labels() {
    const zero = '0'.repeat(this.n), one = '1'.repeat(this.n), f = this.half + 0.75, h = this.half;
    return [[[-h, 0, f], zero], [[h, 0, f], one], [[f + 0.2, 0, -h], zero], [[f + 0.2, 0, h], one]].map(([at, small]) => ({ at, small, tint: '#9fb6dc' }));
  }

  title() { return `Fidelity ${this.fidelity().toFixed(3)}`; }

  caption() {
    if (this.keep < 0.02) return 'Same counts, but no coherence. A coin toss could do this.';
    if (this.turning) return `The colour is the phase. It turns ${this.n} times while each qubit turns once.`;
    return this.fidelity() > 0.5 ? `Above 0.5, so all ${this.n} qubits are entangled.` : 'Not above 0.5, so this proves nothing.';
  }

  note() { return `${this.n} qubits on ibm_kingston  ·  corners of the density matrix: diagonal ${this.data.p0.toFixed(2)} and ${this.data.p1.toFixed(2)}, coherence ${((this.data.C * this.keep) / 2).toFixed(2)}${this.keep < 1 ? '  ·  coherence reduced by you' : ''}`; }
}

// ---------- 2. The speed test ----------

const CPU_C = color('#ff5a86'), GPU_C = color('#2f8fff');

const bytes = (b) => (b >= 1e6 ? `${number(b / 1e6)} MB` : b >= 1e3 ? `${number(b / 1e3)} kB` : `${b} bytes`);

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
    if (this.phase === 'ready') return `${number(2 ** this.qubits)} amplitudes, ${bytes(2 ** this.qubits * 16)}. Every gate updates them in pairs.`;
    if (this.phase === 'done') return gpu < cpu ? `The GPU is ${times} times as fast.` : `The CPU is ${times} times as fast. Starting the GPU costs more than the calculation.`;
    if (this.run < 4.5) return 'The pairs do not depend on each other, so the GPU can do many at once.';
    return gpu < cpu ? 'The GPU has finished. The CPU is still working.' : 'The CPU has finished first.';
  }

  note() {
    const each = 2 ** this.qubits / (this.nx * this.ny);
    const speed = this.phase !== 'race' ? '' : this.run < 4.5 ? '  ·  slow motion' : this.run > 5.8 ? '  ·  fast forward' : '';
    return `${each > 1.5 ? `each dot stands for ${number(each)} amplitudes  ·  ` : ''}measured GHZ circuit, fp64, NumPy against CUDA-Q on a T4${speed}`;
  }
}

// ---------- 3. The energy landscape of hydrogen ----------

const LOW = -2.7, HIGH = 1.1; // angles of the circuit

export class Landscape {
  view = { from: [-7.5, 6.6, 9.8], at: [0.2, -0.1, 0], width: 12.5, blur: 0.3 };

  constructor() {
    this.group = new T.Group();
    this.nx = 120; this.nz = 110;
    this.cloud = new Cloud(this.group, this.nx * this.nz);
    this.paths = [new Cloud(this.group, 420), new Cloud(this.group, 420)];
    this.ball = new Cloud(this.group, 90);
    this.trail = [];
    this.time = 0; this.d = 2.1; this.t = 0; this.rolling = false;
    this.X = (d) => ((d - NEAR) / (FAR - NEAR) - 0.5) * 10.5;
    this.Z = (t) => -((t - LOW) / (HIGH - LOW) - 0.5) * 7;
    this.Y = (e) => (Math.min(e, 0.2) + 0.85) * 5.2 - 1;
    for (let i = 0; i < this.cloud.count; i++) {
      const d = mix(NEAR, FAR, (i % this.nx) / (this.nx - 1)), t = mix(LOW, HIGH, Math.floor(i / this.nx) / (this.nz - 1)), e = energy(d, t);
      const h = clamp((e + 1.14) / 0.75);
      tint.copy(ZERO).lerp(VIOLET, clamp(h * 2)).lerp(tint2.copy(ONE), clamp(h * 2 - 1));
      this.cloud.set(i, this.X(d), this.Y(e), this.Z(t), tint, 0.62 * (1 - ramp(e, -0.6, -0.15)) + 0.05 * (e < -0.1), 0.045);
    }
    this.cloud.update();
    this.paths.forEach((cloud, k) => {
      for (let i = 0; i < 420; i++) {
        const d = mix(NEAR, FAR, i / 419), t = k ? bestAngle(d) : 0, e = energy(d, t);
        cloud.set(i, this.X(d), this.Y(e) + 0.04, this.Z(t), k ? ICE : AMBER, e > -0.6 ? 0 : 0.8, 0.06);
      }
      cloud.update();
    });
  }

  controls(ui) {
    ui.main('Optimise', () => { this.rolling = true; this.trail = []; });
    const stop = () => { this.rolling = false; this.trail = []; };
    this.sliders = [
      ui.slider('Distance', NEAR * 100, FAR * 100, this.d * 100, (v) => { this.d = v / 100; stop(); }, (v) => `${(v / 100).toFixed(2)} Å`),
      ui.slider('Angle', LOW * 100, HIGH * 100, this.t * 100, (v) => { this.t = v / 100; stop(); }, (v) => (v / 100).toFixed(2)),
    ];
  }

  step(dt) {
    this.time += dt;
    if (this.rolling) { // gradient descent in both directions
      for (let k = 0; k < 8; k++) {
        const s = 0.004, gd = (energy(this.d + s, this.t) - energy(this.d - s, this.t)) / (2 * s), gt = (energy(this.d, this.t + s) - energy(this.d, this.t - s)) / (2 * s);
        const step = (g, most) => clamp(-g * 1.6, -most, most) * (dt / 8) * 5;
        this.d = clamp(this.d + step(gd, 0.12), NEAR, FAR);
        this.t = clamp(this.t + step(gt, 0.22), LOW, HIGH);
      }
      this.sliders?.[0](this.d * 100); this.sliders?.[1](this.t * 100);
      const last = this.trail.at(-1);
      if (!last || Math.hypot(last[0] - this.d, last[1] - this.t) > 0.03) this.trail.push([this.d, this.t]);
      if (this.trail.length > 80) this.trail.shift();
    }
    const at = [this.X(this.d), this.Y(energy(this.d, this.t)) + 0.1, this.Z(this.t)];
    for (let i = 0; i < 90; i++) {
      if (i < 10) { this.ball.set(i, ...at, i ? ONE : ICE, i ? 0.35 : 6, i ? 0.5 + 0.05 * Math.sin(this.time * 3) : 0.26); continue; }
      const p = this.trail[i - 10];
      if (!p) { this.ball.set(i, 0, 0, 0, ICE, 0, 0); continue; }
      this.ball.set(i, this.X(p[0]), this.Y(energy(...p)) + 0.08, this.Z(p[1]), ONE, 1.6, 0.09);
    }
    this.ball.update();
  }

  above() { return (energy(this.d, this.t) - exact(this.d)) * 1000; }

  labels() {
    const d = 2.32, t = bestAngle(1.72);
    return [
      { at: [this.X(d), this.Y(simple(d)) + 0.75, this.Z(0)], small: 'Hartree-Fock: angle 0', tint: '#ffc27a' },
      { at: [this.X(1.5), this.Y(exact(1.5)) - 0.55, this.Z(t) + 1.9], small: 'exact: the valley floor', tint: '#cfe0ff' },
    ];
  }

  title() { return `${energy(this.d, this.t).toFixed(4).replace('-', '−')} Ha`; }

  caption() {
    const best = Math.abs(this.d - 0.735) < 0.02;
    if (this.above() < 0.05) return best ? 'The lowest point: the ground state, at the bond length of hydrogen.' : 'On the valley floor: the exact energy for this distance.';
    if (this.rolling) return 'The optimiser follows the slope, first into the valley, then along it.';
    if (Math.abs(this.t) < 0.02) return 'Angle 0 is Hartree-Fock. The further apart the atoms, the worse it gets.';
    return 'Two numbers decide the energy: the distance and the angle of the circuit.';
  }

  note() { const a = this.above(); return `${this.d.toFixed(2)} Å  ·  angle ${this.t.toFixed(2).replace('-', '−')}  ·  ${a < 0.05 ? 'exact' : `${a.toFixed(a < 10 ? 1 : 0)} millihartree above exact`}  ·  calculated for the 3-CNOT circuit, STO-3G`; }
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
    return this.lanes.map((lane) => ({ at: [-8.6, lane.y + (below(lane) ? -1.4 : 1.2), 0], left: true, below: below(lane), big: lane.gates > 9 ? 'UCCSD: 56 CNOTs' : 'GHZ type: 3 CNOTs', small: lane.done ? `${lane.right}% without an error` : '', tint: lane.gates > 9 ? '#9ecbff' : '#ffc27a' }));
  }

  title() { return 'Depth against noise'; }

  caption() {
    if (this.sent < 0) return `Two circuits for the same state. Every CNOT fails with p = ${+(RATES[this.rate] * 100).toFixed(2)}%.`;
    if (!this.lanes[1].done) return 'Each point is one run. It is lost at its first error.';
    return 'The share without an error is (1 − p) to the power of the number of CNOTs.';
  }

  note() { return 'depolarizing noise after each CNOT, everything else perfect  ·  the short circuit only fits this small model'; }
}

// ---------- 5. Errors on the real chip ----------

export class Faults {
  view = { from: [-1.6, 2.2, 19], at: [1.1, -0.3, 0], phone: [-0.6, -0.3, 0], width: 19, blur: 0.4 };

  constructor() {
    this.group = new T.Group();
    this.y = (w) => 2.1 - w * 1.4;
    this.gate = [-4.4, -1.9, 0.6]; this.flip = 3; this.end = 5.6; this.start = -7;
    for (let w = 0; w < 4; w++) this.group.add(line([[this.start, this.y(w), 0], [this.end, this.y(w), 0]], '#2b4a86', 0.9));
    this.marks = this.gate.map((x, k) => {
      const ball = solid(new T.SphereGeometry(0.13, 16, 12), VIOLET), ring = solid(new T.TorusGeometry(0.34, 0.035, 8, 48), VIOLET);
      ball.position.set(x, this.y(k), 0); ring.position.set(x, this.y(k + 1), 0);
      const link = line([[x, this.y(k), 0], [x, this.y(k + 1) + 0.34, 0]], VIOLET, 1);
      const cross = line([[x - 0.34, this.y(k + 1), 0], [x + 0.34, this.y(k + 1), 0], [x, this.y(k + 1), 0], [x, this.y(k + 1) + 0.34, 0], [x, this.y(k + 1) - 0.34, 0]], VIOLET, 1);
      this.group.add(ball, ring, link, cross);
      return [ball, ring, link, cross];
    });
    for (const w of [0, 1]) { // the two X gates at the end
      const r = 0.3, c = [this.flip, this.y(w)];
      this.group.add(line([[c[0] - r, c[1] - r, 0], [c[0] + r, c[1] - r, 0], [c[0] + r, c[1] + r, 0], [c[0] - r, c[1] + r, 0], [c[0] - r, c[1] - r, 0]], ICE, 0.8));
    }
    this.each = 420;
    this.cloud = new Cloud(this.group, 4 * this.each);
    this.burst = new Cloud(this.group, 160);
    this.dots = list(4 * this.each, () => ({ lag: Math.random() ** 1.3 * 3.4, a: Math.random() * TAU, r: Math.sqrt(Math.random()) * 0.17, s: 0.035 + Math.random() ** 4 * 0.09, p: Math.random() * TAU }));
    this.rays = list(160, () => [Math.random() * TAU, Math.random() * 2 - 1, 0.4 + Math.random()]);
    this.time = 0; this.sent = -1; this.fault = 1;
  }

  controls(ui) {
    ui.main('Run', () => { this.sent = 0; });
    ui.choice('Error', [['No error', -1], ['CNOT 1', 0], ['CNOT 2', 1], ['CNOT 3', 2]], this.fault, (v) => { this.fault = v; this.sent = 0; });
  }

  // Value of a wire at a place, without the small 0011 part. A flipped target passes the flip on.
  bit(w, x) {
    let v = 0;
    if (this.fault >= 0 && w > this.fault && x > this.gate[w - 1] + 0.05) v = 1;
    return w < 2 && x > this.flip ? 1 - v : v;
  }

  bits() { return [0, 1, 2, 3].map((w) => this.bit(w, 99)).join(''); }

  step(dt) {
    this.time += dt;
    if (this.sent >= 0) this.sent += dt;
    const front = this.sent < 0 ? this.start - 1 : this.start - 0.5 + this.sent * 4;
    this.dots.forEach((d, i) => {
      const w = Math.floor(i / this.each), free = front - d.lag, x = Math.min(free, this.end + 0.4 - d.lag * 0.45);
      const y = this.y(w) + Math.cos(d.a) * d.r + Math.sin(d.p + this.time * 4) * 0.02;
      this.cloud.set(i, x, y, Math.sin(d.a) * d.r, this.bit(w, x) ? ONE : ZERO, x < this.start ? 0 : 1.15, d.s);
    });
    this.cloud.update();
    this.marks.forEach((parts, k) => {
      const near = Math.exp(-((front - 1.2 - this.gate[k]) ** 2) / 1.2) * (this.sent >= 0), bad = k === this.fault && front > this.gate[k];
      parts.forEach((m) => m.material.color.copy(bad ? AMBER : VIOLET).multiplyScalar(0.55 + near));
    });
    const k = this.fault, age = k < 0 ? 99 : (front - this.gate[Math.max(k, 0)]) / 4;
    this.rays.forEach(([a, c, v], i) => {
      const on = age > 0 && age < 1.6, r = v * (1 - Math.exp(-age * 2.4)) * 1.5, s = Math.sqrt(1 - c * c);
      if (!on) { this.burst.set(i, 0, 0, 0, ICE, 0, 0); return; }
      this.burst.set(i, this.gate[k] + Math.cos(a) * s * r, this.y(k + 1) + Math.sin(a) * s * r, c * r, AMBER, 3 * Math.exp(-age * 2.8), 0.08);
    });
    this.burst.update();
    this.done = this.sent >= 0 && front - 2.4 > this.end;
  }

  kept() { const b = this.bits(); return b[0] !== b[2] && b[1] !== b[3]; }

  labels() {
    const names = ['↑ low', '↓ low', '↑ high', '↓ high'];
    return [0, 1, 2, 3].flatMap((w) => [
      { at: [this.start - 0.7, this.y(w) + 0.17, 0], small: names[w], tint: '#9fb6dc' },
      { at: [this.end + 1.1, this.y(w) + 0.2, 0], small: this.done ? `<span style="font-size:1.7em;line-height:.8;font-weight:750">${this.bit(w, 99)}</span>` : '', tint: this.bit(w, 99) ? '#ff86a8' : '#7dbcff' },
    ]);
  }

  chart() {
    const bars = ERRORS_MHA.map(([name, v], i) => `<rect x="0" y="${i * 30 + 14}" width="${v * 2.9}" height="7" rx="2" fill="${i === 2 ? '#2f8bff' : '#46557a'}"/><text x="0" y="${i * 30 + 9}" fill="#c5d3ec" font-size="12">${name}: ${v}</text>`).join('');
    return `<svg viewBox="0 0 300 106">${bars}<path d="M59.5 12v11M59.5 42v11M59.5 72v11" stroke="#ffa12e" stroke-width="2.5"/><text x="0" y="101" fill="#ffc27a" font-size="12">orange mark: Hartree-Fock, 20.5</text></svg><span>Measured energy, millihartree above exact</span>`;
  }

  title() { return this.done ? this.bits() : 'One flip spreads'; }

  caption() {
    if (this.done) {
      if (this.fault < 0) return 'One electron with spin up, one with spin down. This result is kept.';
      return `${this.fault === 2 ? 'Two electrons with spin down' : this.fault ? 'Four electrons instead of two' : 'Two electrons with spin up'}: impossible here, so this result is thrown away.`;
    }
    if (this.fault < 0) return 'The 3-CNOT circuit for hydrogen. Pink is 1, blue is 0.';
    return this.fault === 2 ? 'The last CNOT flips its target. Nothing comes after it.' : `CNOT ${this.fault + 1} flips its target, and the next gates pass the error on.`;
  }

  note() { return `${this.bits()}: ${SHARES[this.bits()]}% of the results on ibm_kingston${this.fault < 0 ? '' : '  ·  a flipped target explains it, but does not prove the cause'}`; }
}

// ---------- 6. My chip ----------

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
    ui.button('H', () => this.add('H'), 'Hadamard gate: half 0, half 1');
    ui.button('X', () => this.add('X'), 'X gate: 0 and 1 change places');
    ui.button('Z', () => this.add('Z'), 'Z gate: the 1 part turns negative');
    ui.button('CNOT to next', () => this.add('CNOT'), 'CNOT gate: flips the next qubit if this one is 1');
    ui.button('Reset', () => this.reset());
    ui.main('Make a GHZ state', () => this.show());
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
    return { H: `H on ${a}: each pair (a, b) becomes (a + b, a − b) / √2.`, X: `X on ${a}: the two amplitudes of each pair change places.`, Z: `Z on ${a}: the amplitude with ${a} = 1 changes its sign.`, CNOT: `CNOT from ${c} to ${a}: pairs change places, but only where ${c} is 1.` }[gate];
  }

  labels() {
    return list(8, (i) => ({ at: [this.x(i), this.Y - 0.2, 1.15], small: [0, 1, 2].map((q) => (i >> q) & 1).join(''), tint: Math.abs(this.level[i]) > 0.05 ? '#ffffff' : '#7385a8' }));
  }

  title() { return this.now ? `Clock ${this.now.clock + 1} of 4` : 'My VHDL chip'; }

  caption() {
    if (this.now) return this.words(this.now.gate);
    if ([0, 7].every((i) => Math.abs(this.chip.value(i)) > 0.7)) return 'A GHZ state in 12 clocks: only 000 and 111 are left.';
    if (this.last) return this.words(this.last);
    return '8 amplitudes in registers. A gate updates one pair per clock.';
  }

  note() { return 'blue is positive, orange is negative  ·  same steps and rounding as my VHDL design, tested in simulation'; }
}
