"""Deutsch-Jozsa algorithm with an explicit balanced parity oracle.

The circuit uses ``count`` input qubits and one ancilla. The balanced oracle
flips the ancilla for every input bit that is 1, which gives the phase
``(-1)^(x0 xor ... xor x_{n-1})`` when the ancilla is in |->. The input
register is read as |1...1> for the balanced function and |0...0> for the
constant-zero function.
"""

from __future__ import annotations

from qiskit import QuantumCircuit

__all__ = ["deutsch_jozsa"]


def deutsch_jozsa(count: int = 3, *, balanced: bool = True) -> QuantumCircuit:
    """Return the Deutsch-Jozsa circuit on ``count`` inputs and one ancilla.

    With ``balanced=True`` the oracle computes the parity of the input bits;
    with ``balanced=False`` it is the constant-zero function.
    """
    if count < 1:
        raise ValueError("count must be at least 1")

    circuit = QuantumCircuit(count + 1)
    inputs = list(range(count))
    ancilla = count
    circuit.x(ancilla)
    circuit.h([*inputs, ancilla])
    if balanced:
        for qubit in inputs:
            circuit.cx(qubit, ancilla)
    circuit.h(inputs)
    return circuit
