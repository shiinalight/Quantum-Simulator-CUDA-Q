# Can a normal computer pretend to be a quantum computer?

[<img src="media/qubit.gif" alt="A glowing ball of blue and pink points, both 0 and 1, turns blue when someone looks" width="800">](https://shiinalight.github.io/quantum-simulator-cudaq/demo/)

**[Open the interactive version](https://shiinalight.github.io/quantum-simulator-cudaq/demo/)**

I built a quantum computer simulator, tested it on a CPU and a GPU, used it on a molecule, made it survive noise, and designed a small chip that does the same job. You don't need to know quantum to follow along.

---

## 1. Linked qubits

<img src="media/linked.gif" alt="Eight strands of light, blue and pink at once, all turn the same colour in one moment" width="640">

A qubit can be 0 and 1 at the same time, until you look. Then it picks one.

Gates can link qubits. Look at eight linked ones, and **they all pick the same**: all 0 or all 1, never a mix. This is entanglement.

### The details

The circuit is a Hadamard gate and a chain of CNOT gates (a GHZ state). With 2 qubits and 1,000 measurements I got `00` 542 times, `11` 458 times, and never a mix.

Notebook: [01_ghz_speed_test.ipynb](01_ghz_speed_test.ipynb)

## 2. The speed test

<img src="media/speed-test.gif" alt="CPU and GPU run the same 25 gates. After 67 ms the GPU has finished, the CPU is still on gate 1" width="640">

To imitate qubits, a computer keeps a long list of numbers. Every extra qubit **doubles** the list, and every gate means going through all of it again.

I ran the same circuit on both: 25 qubits, 25 gates, 33 million numbers.

- **GPU:** 67 ms
- **CPU:** 5,346 ms, about 80 times as long
- **Below 16 qubits the CPU wins,** because the GPU needs time to get started.

### All measurements

<img src="results/ghz_speed.png" alt="Time against number of qubits for two CPU simulators and a T4 GPU" width="600">

Measured on a free Google Colab T4, median of 3 runs, all fp64.

| Compared with the GPU | Qubits | CPU time / GPU time |
|---|---|---|
| My small NumPy simulator | 25 | about 80 |
| My small NumPy simulator | 19 | about 16 |
| CUDA-Q `qpp-cpu` | 19 | about 2,000 |

**Why not advertise the 2,000?** `qpp-cpu` is a slow program, so that number says more about it than about the GPU. An optimized CPU simulator would make the gap smaller still.

CUDA-Q also draws 100 measurements per run, NumPy does not. All numbers: [ghz_colab_t4.csv](results/ghz_colab_t4.csv)

## 3. A real molecule

<img src="media/hydrogen.gif" alt="Two electron clouds move together, overshoot and settle while the energy curve is drawn" width="640">

Two hydrogen atoms: too close and they push each other away, too far and the bond breaks. In between, the energy is lowest. That distance is the length of the bond.

With 4 qubits I found **0.74 Å**, less than a billionth of a metre.

### How it is calculated

<img src="results/h2_curve.png" alt="Energy curve of hydrogen: VQE points on the exact line" width="600">

The method is called VQE. A quantum circuit gives the energy for some angles, a normal optimizer improves the angles, and they repeat.

| | Result |
|---|---|
| Bond length | 0.737 Å |
| Lowest energy | -1.1373 Hartree |
| Largest error, 0.3 to 2.5 Å | 0.004 millihartree (goal: below 1.6) |

STO-3G model, Jordan-Wigner, UCCSD circuit with 3 angles, COBYLA. The error is this small because this simulation has no noise.

Notebook: [02_hydrogen_vqe.ipynb](02_hydrogen_vqe.ipynb)

## 4. Noise

<img src="media/noise.gif" alt="Points of light fly through 3 gates and through 56 gates. 97 percent survive the short way, 57 percent the long one" width="640">

Real quantum gates make mistakes. If each gate fails 1% of the time, only 57 of 100 runs survive the usual circuit for hydrogen, which has 56 linking gates.

I use a circuit that needs **only 3**. Now 97 of 100 survive.

### Why 3 gates are enough

<img src="results/h2_noise.png" alt="Energy error against noise for the 56-CNOT and the 3-CNOT circuit" width="600">

The answer for hydrogen is almost the linked strands again: a GHZ state with unequal parts and two flipped qubits. So the circuit from part 1 needs only a small change.

| Circuit | CNOT gates | Better than a simple calculation up to |
|---|---|---|
| UCCSD | 56 | 0.04 % errors per CNOT |
| Short circuit | 3 | 0.7 % errors per CNOT |

The simple calculation is Hartree-Fock, which needs no quantum computer. The short circuit only works for this small molecule. Noise model: depolarizing errors after each CNOT, everything else perfect.

Notebook: [03_noise.ipynb](03_noise.ipynb)

## 5. My own chip

<img src="media/chip.gif" alt="A chip drawn in light with eight columns. After three gates only the first and the last column are lit" width="640">

I also designed a chip that simulates 3 qubits. It holds 8 numbers, one for each possible result, and changes them in pairs: one pair per clock, four clocks per gate.

### Inside the chip

Written in VHDL: [hardware/qsim3.vhd](hardware/qsim3.vhd)

- **Numbers:** 8 amplitudes, signed 16 bit with 14 fraction bits (1.0 = 16384)
- **Gates:** H, X, Z and CNOT, 4 clocks each
- **Test:** 201 circuits with 2,092 gates against CUDA-Q. The largest difference is 2/16384, from rounding
- **Size:** 668 LUTs, 137 flip-flops, 4 DSP blocks for a Lattice iCE40 (Yosys)

The interactive page uses the same steps and the same rounding as the chip.

Not done yet: gates with complex numbers, measurement, and running it on a real board.

```
cd hardware
ghdl -a --std=93 qsim3.vhd tb_qsim3.vhd
ghdl -e --std=93 tb_qsim3
ghdl -r --std=93 tb_qsim3
```
The last line should print PASS. `make_vectors.py` creates new test circuits (needs CUDA-Q).

## 6. On a real quantum chip

I ran the circuits on `ibm_kingston`, a superconducting chip from IBM with 156 qubits (30 December 2026, 5 minutes of quantum time).

**Is the GHZ state really entangled?** Seeing only all 0 or all 1 is not enough, because a random classical mix gives the same counts. The proof is the coherence between the two parts. Turning every qubit by φ makes the parity follow cos(nφ), and a fidelity above 0.5 proves entanglement between all n qubits.

<img src="results/ghz_ibm_kingston.png" alt="Measured parity oscillation for 3 and 6 qubits, and GHZ fidelity from 0.97 at 2 qubits to 0.81 at 8 qubits" width="800">

| Qubits | 2 | 3 | 4 | 6 | 8 |
|---|---|---|---|---|---|
| Fidelity, real chip | 0.972 | 0.931 | 0.903 | 0.843 | **0.810** |
| Fidelity, simulated chip | 0.978 | 0.967 | 0.950 | 0.927 | 0.888 |

All states up to 8 qubits are entangled. The uncertainty is 0.006 or less.

**Hydrogen: my prediction failed.** Part 4 predicted that the 3-gate circuit beats the Hartree-Fock energy at the error rates of this chip. A simulation of the chip agreed, once readout errors were corrected. The real chip did not:

<img src="results/h2_ibm_kingston.png" alt="Hydrogen energy errors on ibm_kingston: raw, readout corrected, and with symmetry check" width="800">

| Energy above exact, in millihartree | Raw | Readout corrected | + symmetry check |
|---|---|---|---|
| Hartree-Fock, 0 gates | 30.8 ± 0.5 | 20.6 ± 0.5 | 21.3 ± 0.3 |
| Short circuit, 3 gates | 73.8 ± 3.8 | 56.9 ± 3.9 | **15.7 ± 2.7** |
| UCCSD double excitation, 39 gates | 169.6 ± 2.0 | 150.4 ± 2.1 | 26.6 ± 1.2 |

Hartree-Fock without a quantum computer is 20.5 above.

**Why it failed.** The wrong results follow the circuit: `1101`, `1111` and `1011` appear in about 1% of the runs each. That is what happens when a CNOT flips its target and the next CNOTs pass the error on. So each CNOT failed about 1% of the time here, several times the reported 0.2%.

**What helped.** The molecule has one spin-up and one spin-down electron. Results that break this rule must be errors and can be thrown away. With that, the short circuit was slightly better than Hartree-Fock, but only by 1.8 standard errors. That is not enough to be sure.

**So I measured again.** I fixed the rule before the run ([commit b152b66](https://github.com/shiinalight/quantum-simulator-cudaq/commit/b152b66)): same circuit, same corrections, 360,448 shots, and "better" only counts above 3 standard errors.

| Short circuit, second run | Raw | Readout corrected | + symmetry check |
|---|---|---|---|
| Energy above exact, in millihartree | 78.1 ± 1.5 | 66.1 ± 1.5 | **12.6 ± 0.8** |

This is 9.6 standard errors below Hartree-Fock. So the 3-gate circuit does find part of the energy that Hartree-Fock misses, but only when the results that break the electron rule are thrown away (6% of them).

**What this does not show.** A laptop solves this molecule exactly, so this is no advantage over a normal computer. Chemistry also needs an error of about 1.6 millihartree, and 12.6 is still far from that.

Notebooks: [04_quantum_chip.ipynb](04_quantum_chip.ipynb), [05_more_shots.ipynb](05_more_shots.ipynb) · Raw counts: [real_chip_counts.json](results/real_chip_counts.json), [more_shots_counts.json](results/more_shots_counts.json)

---

## Try it yourself

**[Interactive version](https://shiinalight.github.io/quantum-simulator-cudaq/demo/):** link qubits, run the race with 4 to 25 qubits, pull atoms apart, add noise and program the chip. To run it locally, use `python -m http.server` and open `http://localhost:8000/demo/`.

**Notebooks:** open one in [Google Colab](https://colab.research.google.com/) and choose Runtime > Run all. The first cell installs everything. Only the GPU lines in the first notebook need a GPU.

Tested with CUDA-Q 0.17.0, Python 3.13 and GHDL 4.1. The interactive version uses [three.js](https://threejs.org) and the Inter font. The electron clouds are a simple model, the energies are calculated.
