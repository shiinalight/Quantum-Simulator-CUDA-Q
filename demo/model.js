// The numbers and rules behind the scenes. No drawing in here.

// ---------- Speed test, measured on a Google Colab T4 (results/ghz_colab_t4.csv) ----------
// Milliseconds for one GHZ run, from 4 qubits upwards.
export const FIRST_QUBITS = 4;
export const CPU_MS = [0.02, 0.03, 0.03, 0.04, 0.05, 0.07, 0.09, 0.13, 0.19, 0.28, 0.46, 0.95, 2.2, 5.38, 11.82, 31.11, 71.09, 209.33, 501.65, 1253.59, 2581.73, 5346.04];
export const GPU_MS = [0.63, 0.63, 0.61, 0.7, 0.69, 0.68, 0.76, 0.87, 0.97, 0.99, 1.08, 1.14, 1.17, 1.2, 1.38, 2.0, 3.37, 6.25, 12.32, 16.47, 32.98, 66.5];

// ---------- GHZ states measured on ibm_kingston, 30 December 2026 (results/real_chip_counts.json) ----------
// p0, p1: share of all 0 and all 1. C: coherence. points: parity at the angles 0, pi/2n, 2 pi/2n, ...
export const GHZ = {
  2: { p0: 0.5039, p1: 0.48, C: 0.9607, points: [0.972, -0.017, -0.955, 0.023, 0.966, 0.041, -0.95, -0.017] },
  3: { p0: 0.499, p1: 0.4526, C: 0.9097, points: [0.931, 0.063, -0.89, -0.045, 0.906, 0.017, -0.92, -0.013, 0.908, 0.064, -0.903, -0.026] },
  4: { p0: 0.4863, p1: 0.458, C: 0.8608, points: [0.889, 0.039, -0.85, 0.027, 0.876, 0.038, -0.837, 0.013, 0.887, -0.003, -0.827, 0.016] },
  6: { p0: 0.4604, p1: 0.4351, C: 0.7902, points: [0.783, 0.003, -0.797, 0.11, 0.812, -0.07, -0.752, 0.097, 0.815, -0.058, -0.781, 0.105] },
  8: { p0: 0.4526, p1: 0.4404, C: 0.7266, points: [0.762, -0.045, -0.712, -0.063, 0.691, 0.072, -0.732, -0.029, 0.722, 0.055, -0.74, -0.086] },
};

// ---------- Hydrogen, STO-3G ----------
// The 3-CNOT circuit makes cos(t/2) |1100> + sin(t/2) |0011>, so three numbers per distance give the energy for every angle t:
// H00 = <1100|H|1100> (this is Hartree-Fock), H11 = <0011|H|0011>, H01 = <1100|H|0011>. Hartree, for 0.45, 0.50, ... 2.50 angstrom.
export const NEAR = 0.45, FAR = 2.5;
const H00 = [-0.98751, -1.043, -1.07905, -1.10113, -1.113, -1.11735, -1.11615, -1.11085, -1.10251, -1.09191, -1.07964, -1.06611, -1.05166, -1.03654, -1.02096, -1.00511, -0.98911, -0.97311, -0.9572, -0.94148, -0.92602, -0.91087, -0.8961, -0.88173, -0.8678, -0.85434, -0.84135, -0.82885, -0.81684, -0.80533, -0.79432, -0.78379, -0.77375, -0.76418, -0.75507, -0.7464, -0.73817, -0.73035, -0.72294, -0.71591, -0.70925, -0.70294];
const H11 = [1.54805, 1.28932, 1.0669, 0.87493, 0.70874, 0.56447, 0.43884, 0.32899, 0.23248, 0.14724, 0.07155, 0.00401, -0.05652, -0.11096, -0.16003, -0.20435, -0.24442, -0.28068, -0.3135, -0.34321, -0.37011, -0.39447, -0.41652, -0.4365, -0.45458, -0.47096, -0.48579, -0.49921, -0.51136, -0.52235, -0.53229, -0.54128, -0.5494, -0.55674, -0.56336, -0.56932, -0.5747, -0.57954, -0.58388, -0.58779, -0.59128, -0.5944];
const H01 = [0.16662, 0.16887, 0.17124, 0.17373, 0.17632, 0.179, 0.18177, 0.18463, 0.18756, 0.19057, 0.19365, 0.19679, 0.19998, 0.20322, 0.20649, 0.20979, 0.2131, 0.21642, 0.21973, 0.22302, 0.22629, 0.22954, 0.23274, 0.2359, 0.23901, 0.24207, 0.24508, 0.24802, 0.2509, 0.25371, 0.25646, 0.25914, 0.26175, 0.26429, 0.26677, 0.26917, 0.27151, 0.27378, 0.27599, 0.27812, 0.2802, 0.28221];

const smooth = (table) => (distance) => { // smooth curve through the calculated points
  const x = Math.min(Math.max((distance - NEAR) / 0.05, 0), table.length - 1.0001);
  const i = Math.floor(x), t = x - i;
  const p = (k) => table[Math.min(Math.max(k, 0), table.length - 1)];
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
};
export const simple = smooth(H00);
const upper = smooth(H11), coupling = smooth(H01);
export const energy = (d, t) => (simple(d) + upper(d)) / 2 + ((simple(d) - upper(d)) / 2) * Math.cos(t) + coupling(d) * Math.sin(t);
export const bestAngle = (d) => -Math.atan2(2 * coupling(d), upper(d) - simple(d));
export const exact = (d) => energy(d, bestAngle(d));

// ---------- Noise: every CNOT goes wrong with probability p ----------
export const survives = (p, cnots) => (1 - p) ** cnots;

// ---------- The chip: same steps and same rounding as hardware/qsim3.vhd ----------
const ONE = 16384, INV_SQRT2 = 11585;
const scale = (v) => Math.floor((v * INV_SQRT2 + 8192) / 16384);

export class Chip {
  constructor() { this.reset(); }

  reset() { this.amp = [ONE, 0, 0, 0, 0, 0, 0, 0]; }

  // The two amplitudes that change in clock 0 to 3
  static pair(clock, target) {
    const low = clock & ((1 << target) - 1);
    const i0 = ((clock >> target) << (target + 1)) | low;
    return [i0, i0 | (1 << target)];
  }

  // One clock. A gate takes four.
  tick(gate, target, control, clock) {
    const [i0, i1] = Chip.pair(clock, target);
    const a = this.amp[i0], b = this.amp[i1];
    if (gate === 'H') { this.amp[i0] = scale(a + b); this.amp[i1] = scale(a - b); }
    if (gate === 'X' || (gate === 'CNOT' && i0 & (1 << control))) { this.amp[i0] = b; this.amp[i1] = a; }
    if (gate === 'Z') this.amp[i1] = b ? -b : 0;
  }

  value(i) { return this.amp[i] / ONE; }
}

// ---------- Second hydrogen run on ibm_kingston (results/more_shots_counts.json) ----------
// Share of the Z results in percent, without an error and after a flipped target of CNOT 1, 2 or 3.
export const SHARES = { 1100: 92.49, 1011: 0.68, 1111: 1.58, 1101: 1.35 };
export const ERRORS_MHA = [['raw', 78.1], ['readout corrected', 66.1], ['+ symmetry check', 12.6]];
