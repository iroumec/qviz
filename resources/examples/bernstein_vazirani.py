"""Bernstein-Vazirani algorithm with a hidden binary string.

The circuit queries an oracle that computes the parity of the secret masked
with the input; one query is enough to read the whole string. The input
register ends in ``|secret>`` (the leftmost character is the highest qubit)
and the ancilla stays in |->.
"""

from __future__ import annotations

from qiskit import QuantumCircuit

__all__ = ["bernstein_vazirani"]


def bernstein_vazirani(secret: str = "101") -> QuantumCircuit:
    """Return the Bernstein-Vazirani circuit that reveals ``secret``."""
    if not secret or set(secret) - {"0", "1"}:
        raise ValueError("secret must be a non-empty binary string")

    count = len(secret)
    circuit = QuantumCircuit(count + 1)
    inputs = list(range(count))
    ancilla = count
    circuit.x(ancilla)
    circuit.h([*inputs, ancilla])
    for index, bit in enumerate(reversed(secret)):
        if bit == "1":
            circuit.cx(index, ancilla)
    circuit.h(inputs)
    return circuit
