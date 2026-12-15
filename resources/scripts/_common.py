"""Helpers shared by the scripts (not part of the library)."""

from __future__ import annotations

from qiskit import QuantumCircuit

from backend.core.model import BackendInfo, Entangler
from backend.core.provider import profiles
from examples import ghz, qft_adder


def make_info(entangler: Entangler = "ms") -> BackendInfo:
    """Return a synthetic IonQ BackendInfo for the requested entangler."""
    profile = profiles.ARIA if entangler == "ms" else profiles.FORTE
    return BackendInfo(
        provider="ionq",
        name="Aria 1" if entangler == "ms" else "Forte 1",
        display_name="IonQ Aria 1" if entangler == "ms" else "IonQ Forte 1",
        entangler=entangler,
        is_hardware=False,
        profile=profile,
    )


def ghz3() -> QuantumCircuit:
    """Build a three-qubit GHZ-state circuit."""
    return ghz(3)


def adder_input(count: int, a: int, b: int) -> QuantumCircuit:
    """Prepare ``a`` and ``b`` in two registers, then add them with the QFT."""
    circuit = QuantumCircuit(2 * count)
    for index in range(count):
        if (a >> index) & 1:
            circuit.x(index)
        if (b >> index) & 1:
            circuit.x(count + index)
    circuit.compose(qft_adder(count), inplace=True)
    return circuit
