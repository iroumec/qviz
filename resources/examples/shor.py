"""Shor's order-finding circuit for N = 15 and a = 2.

The counting register is prepared in a superposition and the four-qubit work
register starts in |1>. Because multiplication by 2 modulo 15 is a cyclic
rotation of the four work bits, controlled powers of 2 are sequences of
controlled swaps. The order of 2 modulo 15 is 4, so only the first two
counting qubits act on the work register; higher controlled powers are the
identity (2**4 = 16 = 1 mod 15).

The inverse QFT on the counting register leaves peaks at the phases 0, 1/4,
1/2 and 3/4 of the counting period. With the default three counting qubits
those peaks are the values 0, 2, 4 and 6, each with probability 1/4, which
reveals the order 4.
"""

from __future__ import annotations

from qiskit import QuantumCircuit

from examples.qft import apply_inverse_qft

__all__ = ["shor"]


def _controlled_multiply_by_2(
    circuit: QuantumCircuit, control: int, work: list[int]
) -> None:
    """Multiply ``work`` by 2 modulo 15 when ``control`` is |1>."""
    # [b0, b1, b2, b3] -> [b3, b0, b1, b2].
    for left, right in ((2, 3), (1, 2), (0, 1)):
        circuit.cswap(control, work[left], work[right])


def _controlled_multiply_by_4(
    circuit: QuantumCircuit, control: int, work: list[int]
) -> None:
    """Multiply ``work`` by 4 modulo 15 when ``control`` is |1>."""
    # [b0, b1, b2, b3] -> [b2, b3, b0, b1].
    for left, right in ((0, 2), (1, 3)):
        circuit.cswap(control, work[left], work[right])


def shor(counting: int = 3) -> QuantumCircuit:
    """Return Shor's order-finding circuit for a = 2 and N = 15.

    The first ``counting`` qubits are the counting register and the last four
    are the work register. ``counting`` must be at least 2.
    """
    if counting < 2:
        raise ValueError("counting must be at least 2")

    circuit = QuantumCircuit(counting + 4)
    controls = list(range(counting))
    work = list(range(counting, counting + 4))
    circuit.x(work[0])
    circuit.h(controls)
    _controlled_multiply_by_2(circuit, controls[0], work)
    _controlled_multiply_by_4(circuit, controls[1], work)
    apply_inverse_qft(circuit, [circuit.qubits[index] for index in controls])
    return circuit
