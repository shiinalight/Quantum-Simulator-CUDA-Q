# Quantum simulator with CUDA-Q

Simulating a quantum computer on normal hardware, in two parts:

1. **Speed test:** how fast is a GPU compared with a CPU?
2. **Hydrogen molecule:** find its lowest energy and bond length with 4 qubits.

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

## Run it
Open a notebook in [Google Colab](https://colab.research.google.com/) and choose Runtime > Run all. The first cell installs everything. Only the GPU lines in part 1 need a GPU runtime.

| Notebook | Content |
|---|---|
| [01_ghz_speed_test.ipynb](01_ghz_speed_test.ipynb) | Entanglement, statevector, CPU and GPU timing |
| [02_hydrogen_vqe.ipynb](02_hydrogen_vqe.ipynb) | Hamiltonian, UCCSD circuit, VQE, energy curve |

Tested with CUDA-Q 0.17.0 and Python 3.13.
