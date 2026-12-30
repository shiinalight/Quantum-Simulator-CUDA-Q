"""Write random test circuits and the statevectors CUDA-Q expects for them to vectors.txt.

Line format:
  R                      reset to 000
  G gate target control  gate: 0 H, 1 X, 2 Z, 3 CNOT
  E a0 a1 ... a7         expected amplitudes times 16384
"""
import random

import cudaq
import numpy as np

cudaq.set_target("qpp-cpu")
random.seed(1)


def expected(circuit):
    kernel = cudaq.make_kernel()
    q = kernel.qalloc(3)
    for gate, target, control in circuit:
        if gate == 0:
            kernel.h(q[target])
        elif gate == 1:
            kernel.x(q[target])
        elif gate == 2:
            kernel.z(q[target])
        else:
            kernel.cx(q[control], q[target])
    state = np.array(cudaq.get_state(kernel))
    assert abs(state.imag).max() < 1e-9
    return state.real


def random_gate():
    target, control = random.sample(range(3), 2)
    return random.randrange(4), target, control


circuits = [[(0, 0, 1), (3, 1, 0), (3, 2, 1)]]                 # GHZ first
circuits += [[random_gate() for _ in range(random.randint(1, 20))] for _ in range(200)]

with open("vectors.txt", "w") as f:
    for circuit in circuits:
        f.write("R\n")
        for g in circuit:
            f.write("G %d %d %d\n" % g)
        f.write("E " + " ".join(str(round(a * 16384)) for a in expected(circuit)) + "\n")
print(len(circuits), "circuits,", sum(map(len, circuits)), "gates")
