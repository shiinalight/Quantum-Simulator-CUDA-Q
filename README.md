# Quantum simulation: GPU, real chip and VHDL

[<img src="media/coherence.gif" alt="Density matrix of a 3-qubit GHZ state as four columns of light. The corner columns change their phase three times per turn. Without coherence they disappear and the parity wave becomes flat" width="100%">](https://shiinalight.github.io/quantum-simulator-cudaq/demo/)

I simulate quantum circuits with CUDA-Q on a GPU, run the same circuits on IBM's 156-qubit chip `ibm_kingston`, and build a small statevector simulator in VHDL. Every number here is measured or calculated in this repo.

**[Open the interactive version](https://shiinalight.github.io/quantum-simulator-cudaq/demo/)**

| Question | Answer |
|---|---|
| Are 8 qubits on the real chip really entangled? | Yes. GHZ fidelity **0.810 ± 0.006**, the limit is 0.5 |
| How much faster is a GPU? | **80 times** at 25 qubits, but slower below 16 |
| Can a 3-CNOT circuit beat Hartree-Fock on a real chip? | Yes, by **9.6 standard errors**, but only with a symmetry check |
| Does my VHDL simulator agree with CUDA-Q? | Yes, in 201 test circuits, up to rounding (2/16384) |

---

## 1. Is it really entangled?

A Hadamard gate and a chain of CNOTs make a GHZ state:

$$|GHZ\rangle = \tfrac{1}{\sqrt2}\left(|0..0\rangle + |1..1\rangle\right)$$

Measuring only all 0 or all 1 proves nothing, because a coin that prepares `000` or `111` gives the same counts. The two differ in the corners of the density matrix, the **coherence**.

To see it, I turn every qubit by φ around Z and measure in the X basis. Each qubit adds its phase to the `1..1` part, so the parity follows

$$\langle P(\varphi)\rangle = C\cos(n\varphi)$$

With the populations $P = p_{0..0} + p_{1..1}$, the fidelity is $F = (P + C)/2$. **F > 0.5 proves entanglement between all n qubits** [[1]](#references).

<img src="results/ghz_ibm_kingston.png" alt="Measured parity oscillation for 3 and 6 qubits, and GHZ fidelity from 0.97 at 2 qubits to 0.81 at 8 qubits" width="800">

| Qubits | 2 | 3 | 4 | 6 | 8 |
|---|---|---|---|---|---|
| Fidelity, `ibm_kingston` | 0.972 | 0.931 | 0.903 | 0.843 | **0.810** |
| Fidelity, simulated chip | 0.978 | 0.967 | 0.950 | 0.927 | 0.888 |

The uncertainty is 0.006 or less, without readout correction. The simulated chip uses the reported error rates and is too optimistic at every size.

In the animation, the column heights and the white dots are measured. I did not measure the rest of the density matrix.

[04_quantum_chip.ipynb](04_quantum_chip.ipynb) · [raw counts](results/real_chip_counts.json)

## 2. What a simulator does, and where the time goes

<img src="media/pairs.gif" alt="32 amplitudes in a half circle. Each gate connects pairs that are 1, 2, 4, 8 and 16 places apart, until only 00000 and 11111 are left" width="680">

n qubits are a list of 2ⁿ complex amplitudes. A gate on qubit k only mixes pairs whose index differs in bit k. The pairs do not depend on each other, so a GPU can update many at once.

<img src="results/ghz_speed.png" alt="Time against number of qubits for two CPU simulators and a T4 GPU" width="720">

| 25 qubits, fp64, Colab T4 | Time | Estimated memory traffic |
|---|---|---|
| CUDA-Q `nvidia` | 66.5 ms | 210 GB/s |
| My NumPy simulator | 5,346 ms | 2.6 GB/s |

- **The likely limit is memory, not arithmetic.** 210 GB/s is about two thirds of the T4's [peak of 320 GB/s](https://www.nvidia.com/en-eu/data-center/tesla-t4/). The estimate assumes one pass over the memory per gate.
- **Below 16 qubits the CPU wins.** Starting work on the GPU costs about 0.6 ms, however small the state is.
- **The baseline matters.** Against CUDA-Q's own `qpp-cpu` the GPU is 2,000 times faster at 19 qubits. That says more about `qpp-cpu` than about the GPU, so I compare with NumPy. An optimised CPU simulator would make the gap smaller still.

[01_ghz_speed_test.ipynb](01_ghz_speed_test.ipynb) · [all timings](results/ghz_colab_t4.csv)

## 3. Hydrogen: why one arrangement is not enough

<img src="media/hydrogen.gif" alt="Energy landscape of hydrogen over distance and circuit angle. A ball starts on the Hartree-Fock line, rolls into the valley and along it to the bond length" width="680">

Hydrogen in the STO-3G basis has 4 spin orbitals. Jordan-Wigner turns them into 4 qubits and a Hamiltonian with 15 Pauli terms. VQE then looks for the circuit angles with the lowest energy.

By symmetry, the ground state needs only two arrangements of the electrons:

$$|\psi(\theta)\rangle = \cos\tfrac{\theta}{2}\,|1100\rangle + \sin\tfrac{\theta}{2}\,|0011\rangle$$

Hartree-Fock is the line θ = 0. The exact energy is the valley floor. The difference is the correlation energy:

| Distance | Hartree-Fock above exact | VQE above exact |
|---|---|---|
| 0.75 Å | 21 millihartree | < 0.001 |
| 1.50 Å | 87 millihartree | < 0.001 |
| 2.50 Å | 233 millihartree | < 0.001 |

When the bond breaks, both arrangements become equally important, and Hartree-Fock can only use one.

<img src="results/h2_curve.png" alt="Energy curve of hydrogen: VQE points on the exact line, Hartree-Fock far above it at large distances" width="720">

VQE (UCCSD, COBYLA) gives a bond length of 0.737 Å from a parabola through its three lowest points. The exact minimum of this model is at 0.735 Å.

[02_hydrogen_vqe.ipynb](02_hydrogen_vqe.ipynb)

## 4. Noise: fewer gates win

<img src="media/noise.gif" alt="Points of light fly through 3 and through 56 CNOT gates. 97 percent survive the short circuit, 57 percent the long one" width="680">

CUDA-Q's UCCSD circuit needs 56 CNOTs. But the state above is a GHZ state with unequal parts and two flipped qubits. So `ry(θ)`, 3 CNOTs and 2 X gates are enough.

<img src="results/h2_noise.png" alt="Energy error against noise for the 56-CNOT and the 3-CNOT circuit" width="720">

| Circuit | CNOTs | Chemical accuracy up to | Better than Hartree-Fock up to |
|---|---|---|---|
| UCCSD | 56 | p = 0.003% | p = 0.04% |
| GHZ type | 3 | p = 0.05% | p = 0.7% |

Noise model: depolarizing errors with probability p after each CNOT, everything else perfect. The short circuit uses knowledge about this small model and does not scale to larger molecules.

[03_noise.ipynb](03_noise.ipynb)

## 5. The real chip disagrees

The chip reports a median error of 0.2% per two-qubit gate, so section 4 predicts that the 3-CNOT circuit wins. The first run did not show that:

<img src="results/h2_ibm_kingston.png" alt="Hydrogen energy errors on ibm_kingston: raw, readout corrected, and with symmetry check" width="800">

**One flip spreads.** The wrong results follow the circuit. When a CNOT flips its target, the next CNOTs pass the error on, and each gate leaves its own fingerprint: `1011`, `1111` or `1101`.

<img src="media/errors.gif" alt="A flip after the first CNOT spreads over the next gates and gives 1011. A flip after the second CNOT gives 1111. Both are thrown away" width="680">

Each appears in about 1% of the runs, several times more than 0.2% per gate would explain. The counts fit flipped targets, but they don't prove the cause.

**Symmetry finds them.** The molecule has one electron with spin up and one with spin down. All three fingerprints break this rule, so they can be thrown away [[2]](#references).

**Then I measured again.** In the first run the short circuit was only 1.8 standard errors better than Hartree-Fock. So I [fixed the rule before the second run](https://github.com/shiinalight/quantum-simulator-cudaq/commit/b152b66): same circuit, same corrections, 360,448 shots, and "better" means more than 3 standard errors.

| Millihartree above exact | Raw | Readout corrected | + symmetry check |
|---|---|---|---|
| Hartree-Fock, 0 CNOTs | 30.8 ± 0.5 | 20.6 ± 0.5 | 21.3 ± 0.3 |
| UCCSD double excitation, 39 two-qubit gates | 169.6 ± 2.0 | 150.4 ± 2.1 | 26.6 ± 1.2 |
| GHZ type, first run | 73.8 ± 3.8 | 56.9 ± 3.9 | 15.7 ± 2.7 |
| **GHZ type, second run** | 78.1 ± 1.5 | 66.1 ± 1.5 | **12.6 ± 0.8** |

Hartree-Fock without a quantum computer is at 20.5, so the second run is **9.6 standard errors better**. The symmetry check costs 6% of the results in the Z basis.

**What this does not show.** A laptop solves this molecule exactly, so this is no quantum advantage. Chemical accuracy is 1.6 millihartree, and 12.6 is still far from that.

[04_quantum_chip.ipynb](04_quantum_chip.ipynb) · [05_more_shots.ipynb](05_more_shots.ipynb) · [raw counts](results/more_shots_counts.json) · 5 minutes of quantum time, 30 December 2026

## 6. The same idea in VHDL

<img src="media/chip.gif" alt="A chip drawn in light with eight columns. One pair changes per clock. After three gates only 000 and 111 are lit" width="680">

[qsim3.vhd](hardware/qsim3.vhd) holds the statevector of 3 qubits in registers and updates one pair of amplitudes per clock, so every gate takes 4 clocks.

| | |
|---|---|
| Amplitudes | 8, real, signed 16 bit with 14 fraction bits |
| Gates | H, X, Z, CNOT |
| Verification | 201 circuits with 2,092 gates against CUDA-Q, largest difference 2/16384 |
| Size (Yosys, Lattice iCE40) | 668 LUTs, 137 flip-flops, 4 DSP blocks |

```
cd hardware
ghdl -a --std=93 qsim3.vhd tb_qsim3.vhd
ghdl -e --std=93 tb_qsim3
ghdl -r --std=93 tb_qsim3
```

The last line should print PASS. `make_vectors.py` creates new test circuits.

**Limits:** no complex amplitudes yet, so no S, T or Y gates, no measurement, and it has not run on a real board.

---

## Run it yourself

Open a notebook in [Google Colab](https://colab.research.google.com/github/shiinalight/quantum-simulator-cudaq) and choose Runtime > Run all. The first cell installs everything. Only the GPU lines in notebook 1 need a GPU. Notebooks 4 and 5 also run without an IBM account: with `USE_REAL_CHIP = False` they use a simulated chip.

Tested with CUDA-Q 0.17.0, Python 3.13 and GHDL 4.1. The interactive version uses [three.js](https://threejs.org) and the Inter font.

## References

1. G. J. Mooney et al., [Generation and verification of 27-qubit GHZ states in a superconducting quantum computer](https://arxiv.org/abs/2101.08946), 2021
2. X. Bonet-Monroig et al., [Low-cost error mitigation by symmetry verification](https://arxiv.org/abs/1807.10050), 2018
