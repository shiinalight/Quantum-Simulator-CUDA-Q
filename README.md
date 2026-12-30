# Quantum simulator with CUDA-Q

Simulating a quantum computer on a CPU, on a GPU and in digital hardware, in four parts:

1. **Speed test:** how fast is a GPU compared with a CPU?
2. **Hydrogen molecule:** find its lowest energy and bond length with 4 qubits.
3. **Noise:** how do gate errors change the results, and does a shorter circuit help?
4. **Hardware:** a 3-qubit simulator in VHDL, checked against CUDA-Q.

| Speed test | Hydrogen molecule |
|---|---|
| ![GHZ simulation time](results/ghz_speed.png) | ![Hydrogen energy curve](results/h2_curve.png) |

## 1. GHZ speed test
A Hadamard gate and a chain of CNOT gates entangle all qubits, so a measurement gives only all 0 or all 1. The simulator stores 2ⁿ numbers for n qubits, so every extra qubit doubles the memory and, for large n, roughly the time.

Results on a free Google Colab T4 (median of 3 runs, all fp64):

| Compared with the GPU | Qubits | CPU time / GPU time |
|---|---|---|
| CUDA-Q `qpp-cpu` | 19 | about 2,000 |
| Small NumPy simulator (in the notebook) | 19 | about 16 |
| Small NumPy simulator (in the notebook) | 25 | about 80 |

**The baseline matters.** `qpp-cpu` is slow, so the 2,000 says more about the CPU program than about the GPU. Below 16 qubits, NumPy is faster than the GPU, because starting work on the GPU has a fixed cost.

Limits of this test: CUDA-Q also draws 100 measurements per run and NumPy does not. An optimized CPU simulator would make the gap smaller.

All measurements: [results/ghz_colab_t4.csv](results/ghz_colab_t4.csv)

## 2. Hydrogen molecule with VQE
VQE is a loop: a quantum circuit gives the energy for some angles, and a normal optimizer improves the angles.

- Model: STO-3G, translated to 4 qubits with Jordan-Wigner
- Circuit: UCCSD with 3 angles
- Optimizer: COBYLA

| | Result |
|---|---|
| Bond length | 0.737 Å |
| Lowest energy | -1.1373 Hartree |
| Largest error against the exact solution (FCI), 0.3 to 2.5 Å | 0.004 millihartree (goal: below 1.6) |

The errors are this small because the simulation has no noise. The exact solution is exact only within the STO-3G model.

## 3. Noise
Each CNOT now has a random error with probability p (depolarizing noise). Single-qubit gates and measurement stay perfect.

![Hydrogen energy error with noise](results/h2_noise.png)

| Circuit | CNOTs | Reaches chemical accuracy up to | Better than Hartree-Fock up to |
|---|---|---|---|
| UCCSD | 56 | p = 0.003 % | p = 0.04 % |
| Short circuit | 3 | p = 0.05 % | p = 0.7 % |

Above the Hartree-Fock line, the quantum circuit is worse than a simple calculation without a quantum computer.

The short circuit works because the hydrogen ground state is a GHZ state with unequal parts and two flipped qubits. It is made for this small model and does not work for other molecules.

## 4. A 3-qubit simulator in VHDL
[hardware/qsim3.vhd](hardware/qsim3.vhd) keeps the 8 amplitudes in registers and applies H, X, Z or CNOT.

- **Number format:** signed 16 bit with 14 fraction bits (1.0 = 16384)
- **Speed:** a gate changes 4 pairs of amplitudes, one pair per clock, so every gate takes 4 clocks
- **Test:** 201 circuits with 2,092 gates, compared with CUDA-Q. The largest difference is 2/16384, from rounding
- **Size:** 668 LUTs, 137 flip-flops and 4 DSP blocks for a Lattice iCE40 (Yosys synthesis)

After H and two CNOTs, amplitudes 0 and 7 are both 11585, which is 0.707: a GHZ state.

Limits: only gates with real numbers, so no phase gates. No measurement yet. Simulated and synthesized, but not run on an FPGA board.

```
cd hardware
ghdl -a --std=93 qsim3.vhd tb_qsim3.vhd
ghdl -e --std=93 tb_qsim3
ghdl -r --std=93 tb_qsim3
```
The last line should print PASS. `make_vectors.py` creates new test circuits (needs CUDA-Q).

## Run the notebooks
Open a notebook in [Google Colab](https://colab.research.google.com/) and choose Runtime > Run all. The first cell installs everything. Only the GPU lines in part 1 need a GPU runtime.

| Notebook | Content |
|---|---|
| [01_ghz_speed_test.ipynb](01_ghz_speed_test.ipynb) | Entanglement, statevector, CPU and GPU timing |
| [02_hydrogen_vqe.ipynb](02_hydrogen_vqe.ipynb) | Hamiltonian, UCCSD circuit, VQE, energy curve |
| [03_noise.ipynb](03_noise.ipynb) | Depolarizing noise, circuit length, a 3-CNOT circuit |

Tested with CUDA-Q 0.17.0, Python 3.13 and GHDL 4.1.
