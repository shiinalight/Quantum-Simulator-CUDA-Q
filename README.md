# The Quantum Desk

I built a quantum computer simulator, and five little toys to explain it. You don't need to know anything about quantum.

<a href="https://shiinalight.github.io/quantum-simulator-cudaq/demo/"><img src="results/gifs/desk.gif" alt="A 3D desk with five toys: magic coins, a painting race, two atoms, a whisper game and a chip with eight lamps" width="800"></a>

### ▶ [Play with it in your browser](https://shiinalight.github.io/quantum-simulator-cudaq/demo/)

---

## 1. Magic coins

<img src="results/gifs/coins.gif" alt="Five linked coins always land on the same side, ordinary coins land randomly" width="720">

A qubit is like a spinning coin: 0 and 1 at the same time, until you look.

Link a few of them and something strange happens. Nobody knows how they will land, but **they always land the same way**. This is called entanglement.

<details><summary>The real thing</summary><br>

The circuit is a Hadamard gate and a chain of CNOT gates (a GHZ state). With 2 qubits and 1,000 measurements I got `00` 542 times, `11` 458 times, and never a mix.

Coins are only a comparison. The parts of a real quantum state can also cancel each other out, and coins can't do that.

Notebook: [01_ghz_speed_test.ipynb](01_ghz_speed_test.ipynb)
</details>

## 2. The painting race

<img src="results/gifs/race.gif" alt="One CPU worker races a GPU team: the team wins the big job, the single worker wins the small one" width="720">

A normal computer can imitate a quantum computer, but every extra qubit **doubles** the work. So who should do it: one strong worker (CPU) or a huge team (GPU)?

- **Big job:** the team is 80 times as fast.
- **Small job:** the single worker is done before the team has even started.

<details><summary>My measurements</summary><br>

<img src="results/ghz_speed.png" alt="Time against number of qubits for two CPU simulators and a T4 GPU" width="600">

Measured on a free Google Colab T4, median of 3 runs, all fp64. The race uses these times.

| Compared with the GPU | Qubits | CPU time / GPU time |
|---|---|---|
| My small NumPy simulator | 25 | about 80 |
| My small NumPy simulator | 19 | about 16 |
| CUDA-Q `qpp-cpu` | 19 | about 2,000 |

**Why not advertise the 2,000?** `qpp-cpu` is a slow program, so that number says more about it than about the GPU. An optimized CPU simulator would make the gap smaller still.

CUDA-Q also draws 100 measurements per run, NumPy does not. All numbers: [ghz_colab_t4.csv](results/ghz_colab_t4.csv)
</details>

## 3. Two atoms and a marble

<img src="results/gifs/hydrogen.gif" alt="Two hydrogen atoms move together or apart until a marble rests at the lowest point of the energy track" width="720">

Two hydrogen atoms: too close and they push each other away, too far and the bond breaks. Let go, and they settle where the **energy is lowest**, like a marble in a valley.

Each white dot on the track is an energy I calculated with only 4 qubits.

<details><summary>How it is calculated</summary><br>

<img src="results/h2_curve.png" alt="Energy curve of hydrogen: VQE points on the exact line" width="600">

The method is called VQE. A quantum circuit gives the energy for some angles, a normal optimizer improves the angles, and they repeat.

| | Result |
|---|---|
| Bond length | 0.737 Å |
| Lowest energy | -1.1373 Hartree |
| Largest error, 0.3 to 2.5 Å | 0.004 millihartree (goal: below 1.6) |

STO-3G model, Jordan-Wigner, UCCSD circuit with 3 angles, COBYLA. The error is this small because this simulation has no noise.

Notebook: [02_hydrogen_vqe.ipynb](02_hydrogen_vqe.ipynb)
</details>

## 4. The whisper game

<img src="results/gifs/whisper.gif" alt="A message passes through 3 helpers safely, but gets scrambled in a chain of 56" width="720">

Real quantum computers make small mistakes at every step. It's like whispering a message down a line: the longer the line, the worse it gets.

The usual circuit for hydrogen passes the message 56 times. I use one that needs **only 3**, and it survives about 17 times more noise.

<details><summary>Why 3 steps are enough</summary><br>

<img src="results/h2_noise.png" alt="Energy error against noise for the 56-CNOT and the 3-CNOT circuit" width="600">

The answer for hydrogen is almost the magic coins again: a GHZ state with unequal parts and two flipped qubits. So the coin circuit from toy 1 needs only a small change.

| Circuit | CNOT gates | Better than a simple calculation up to |
|---|---|---|
| UCCSD | 56 | 0.04 % errors per CNOT |
| Short circuit | 3 | 0.7 % errors per CNOT |

The simple calculation is Hartree-Fock, which needs no quantum computer. The short circuit only works for this small molecule. Noise model: depolarizing errors after each CNOT, everything else perfect.

Notebook: [03_noise.ipynb](03_noise.ipynb)
</details>

## 5. Build it yourself

<img src="results/gifs/chip.gif" alt="A chip with eight lamps: after three gates only the first and the last lamp are lit" width="720">

I also designed a small **chip** that does the same job for 3 qubits. Each lamp is one possible result. Every step mixes or swaps lamps in pairs.

**Challenge:** can you light only the first and the last lamp? [Try it](https://shiinalight.github.io/quantum-simulator-cudaq/demo/#chip)

<details><summary>Inside the chip</summary><br>

Written in VHDL: [hardware/qsim3.vhd](hardware/qsim3.vhd)

- **Numbers:** 8 amplitudes, signed 16 bit with 14 fraction bits (1.0 = 16384)
- **Gates:** H, X, Z and CNOT, 4 clocks each
- **Test:** 201 circuits with 2,092 gates against CUDA-Q. The largest difference is 2/16384, from rounding
- **Size:** 668 LUTs, 137 flip-flops, 4 DSP blocks for a Lattice iCE40 (Yosys)

The browser toy uses the same steps and the same rounding as the chip.

Not done yet: gates with complex numbers, measurement, and running it on a real board.

```
cd hardware
ghdl -a --std=93 qsim3.vhd tb_qsim3.vhd
ghdl -e --std=93 tb_qsim3
ghdl -r --std=93 tb_qsim3
```
The last line should print PASS. `make_vectors.py` creates new test circuits (needs CUDA-Q).
</details>

---

## Run the notebooks

Open one in [Google Colab](https://colab.research.google.com/) and choose Runtime > Run all. The first cell installs everything. Only the GPU lines in the first notebook need a GPU.

To run the desk on your own computer: `python -m http.server`, then open `http://localhost:8000/demo/`.

Tested with CUDA-Q 0.17.0, Python 3.13 and GHDL 4.1. The demo uses [three.js](https://threejs.org) and the Nunito font.
