// The numbers and rules behind the toys. No drawing in here.

// ---------- Speed test, measured on a Google Colab T4 (results/ghz_colab_t4.csv) ----------
// Milliseconds for one GHZ run, from 4 qubits upwards.
export const FIRST_QUBITS = 4;
export const CPU_MS = [0.02, 0.03, 0.03, 0.04, 0.05, 0.07, 0.09, 0.13, 0.19, 0.28, 0.46, 0.95, 2.2, 5.38, 11.82, 31.11, 71.09, 209.33, 501.65, 1253.59, 2581.73, 5346.04];
export const GPU_MS = [0.63, 0.63, 0.61, 0.7, 0.69, 0.68, 0.76, 0.87, 0.97, 0.99, 1.08, 1.14, 1.17, 1.2, 1.38, 2.0, 3.37, 6.25, 12.32, 16.47, 32.98, 66.5];

// ---------- Hydrogen energy from the 4-qubit VQE (notebook 02) ----------
// Hartree, for distances 0.30, 0.35, ... 2.50 angstrom.
const CURVE = [-0.6018, -0.78927, -0.91415, -0.99842, -1.05516, -1.09263, -1.11629, -1.1299, -1.13619, -1.13712, -1.13415, -1.12836, -1.12056, -1.11134, -1.10115, -1.09034, -1.07919, -1.06793, -1.05674, -1.04578, -1.03519, -1.02505, -1.01547, -1.00649, -0.99815, -0.99048, -0.98347, -0.97713, -0.97143, -0.96633, -0.96182, -0.95783, -0.95434, -0.95129, -0.94864, -0.94635, -0.94437, -0.94268, -0.94122, -0.93998, -0.93892, -0.93802, -0.93725, -0.9366, -0.93605];
export const NEAR = 0.3, FAR = 2.5, BOND = 0.737;
export const CURVE_POINTS = CURVE.map((e, i) => [NEAR + i * 0.05, e]);

export function energy(distance) { // smooth curve through the calculated points
  const x = Math.min(Math.max((distance - NEAR) / 0.05, 0), CURVE.length - 1.0001);
  const i = Math.floor(x), t = x - i;
  const p = (k) => CURVE[Math.min(Math.max(k, 0), CURVE.length - 1)];
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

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
