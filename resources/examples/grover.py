"""Grover's search algorithm for a single marked basis state.

The circuit prepares the uniform superposition, applies the phase oracle of
the marked state and then the diffusion operator. One iteration is exact for
two qubits; three qubits need two iterations and reach the marked state with
probability 0.9453125.
"""

from __future__ import annotations

import math

from qiskit import QuantumCircuit

__all__ = ["grover"]


def _phase_flip(circuit: QuantumCircuit, qubits: list[int]) -> None:
    """Flip the sign of |1...1> on ``qubits`` with a multi-controlled Z."""
    target = qubits[-1]
    circuit.h(target)
    circuit.mcx(qubits[:-1], target)
    circuit.h(target)


def _oracle(circuit: QuantumCircuit, qubits: list[int], marked: int) -> None:
    """Flip the sign of the basis state ``marked`` in little-endian order."""
    for index, qubit in enumerate(qubits):
        if not (marked >> index) & 1:
            circuit.x(qubit)
    _phase_flip(circuit, qubits)
    for index, qubit in enumerate(qubits):
        if not (marked >> index) & 1:
            circuit.x(qubit)


def _diffusion(circuit: QuantumCircuit, qubits: list[int]) -> None:
    """Reflect the state about the uniform superposition."""
    circuit.h(qubits)
    circuit.x(qubits)
    _phase_flip(circuit, qubits)
    circuit.x(qubits)
    circuit.h(qubits)


def grover(count: int = 2, marked: int | None = None) -> QuantumCircuit:
    """Return Grover's search circuit on ``count`` qubits.

    ``marked`` is the basis state to find, with qubit 0 as the least
    significant bit. When it is omitted, every qubit is 1 (``|11>`` for two
    qubits, ``|101>`` is passed explicitly for three). The number of
    iterations is the usual ``floor(pi / 4 * sqrt(2**count))``.
    """
    if count < 2:
        raise ValueError("count must be at least 2")
    if marked is None:
        marked = (1 << count) - 1
    if not 0 <= marked < 2**count:
        raise ValueError("marked must fit in count bits")

    circuit = QuantumCircuit(count)
    qubits = list(range(count))
    circuit.h(qubits)
    iterations = int(math.pi / 4 * math.sqrt(2**count))
    for _ in range(iterations):
        _oracle(circuit, qubits, marked)
        _diffusion(circuit, qubits)
    return circuit
