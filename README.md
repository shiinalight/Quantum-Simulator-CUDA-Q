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

## 6. On a quantum chip

Everything above is simulated. This part prepares the test on real hardware: the same circuits, compiled for IBM's 156-qubit chip `ibm_kingston`.

**Status:** tested on `FakeKingston`, a simulation with the measured error rates of that chip. The run on the real chip is next.

**Is the GHZ state really entangled?** Seeing only all 0 or all 1 is not enough, because a random classical mix gives the same counts. The proof is the coherence between the two parts. Turning every qubit by φ makes the parity follow cos(nφ), and a fidelity above 0.5 proves entanglement between all n qubits.

<img src="results/ghz_fidelity_fake_kingston.png" alt="Parity oscillation for 3 and 6 qubits, and GHZ fidelity from 0.98 at 2 qubits to 0.89 at 8 qubits" width="800">

**Hydrogen, energy above the exact value in millihartree:**

| Circuit | Two-qubit gates | Raw | Readout corrected |
|---|---|---|---|
| Hartree-Fock | 0 | 29.0 ± 0.4 | 20.5 ± 0.4 |
| Short circuit | 3 | 26.1 ± 1.6 | **8.7 ± 1.7** |
| UCCSD double excitation | 39 | 100.7 ± 2.3 | 74.9 ± 2.4 |

Hartree-Fock without a quantum computer is 20.5 above. So the noise model in part 4 was too optimistic: with readout errors, not even the 3-gate circuit beats it. After correcting the readout, it does.

Notebook: [04_quantum_chip.ipynb](04_quantum_chip.ipynb)

---

## Try it yourself

**[Interactive version](https://shiinalight.github.io/quantum-simulator-cudaq/demo/):** link qubits, run the race with 4 to 25 qubits, pull atoms apart, add noise and program the chip. To run it locally, use `python -m http.server` and open `http://localhost:8000/demo/`.

**Notebooks:** open one in [Google Colab](https://colab.research.google.com/) and choose Runtime > Run all. The first cell installs everything. Only the GPU lines in the first notebook need a GPU.

Tested with CUDA-Q 0.17.0, Python 3.13 and GHDL 4.1. The interactive version uses [three.js](https://threejs.org) and the Inter font. The electron clouds are a simple model, the energies are calculated.
