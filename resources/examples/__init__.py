"""Worked quantum-circuit examples for QViz.

The examples are plain Qiskit circuits. They are not part of the backend
pipeline; they are used to demonstrate the visualiser and to feed the demo
scripts. The catalog includes classic algorithms (QFT, Grover, Shor,
Deutsch-Jozsa and Bernstein-Vazirani) and the QFT adder, which adds two numbers
with the quantum Fourier transform.
"""

from examples.bell import bell, distant_bell
from examples.bernstein_vazirani import bernstein_vazirani
from examples.deutsch_jozsa import deutsch_jozsa
from examples.grover import grover
from examples.performance import ghz, layered
from examples.qft import inverse_qft, qft, qft_adder, qft_basis
from examples.shor import shor

__all__ = [
    "bell",
    "bernstein_vazirani",
    "deutsch_jozsa",
    "distant_bell",
    "ghz",
    "grover",
    "inverse_qft",
    "layered",
    "qft",
    "qft_adder",
    "qft_basis",
    "shor",
]
