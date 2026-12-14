"""The example circuits that the viewer offers, in one place.

The viewer, the Qollab package and the generator of ``out/`` all read this
catalog, so a new example is added here once. The circuits themselves live in
the sibling modules.
"""

from __future__ import annotations

from collections.abc import Callable

from qiskit import QuantumCircuit

from examples.bell import bell, distant_bell
from examples.bernstein_vazirani import bernstein_vazirani
from examples.deutsch_jozsa import deutsch_jozsa
from examples.grover import grover
from examples.performance import ghz, layered
from examples.qft import qft_basis
from examples.shor import shor

__all__ = ["CIRCUITS", "LABELS"]

# The key is the name that the viewer uses in its selector and in ``run``.
CIRCUITS: dict[str, Callable[[], QuantumCircuit]] = {
    "bell": bell,
    "bell_distant": distant_bell,
    "ghz3": lambda: ghz(3),
    "qft3": lambda: qft_basis(3, 5),
    "grover2": lambda: grover(2, 3),
    "grover3": lambda: grover(3, 5),
    "shor": shor,
    "deutsch_jozsa": deutsch_jozsa,
    "bernstein_vazirani": bernstein_vazirani,
    "ghz16": lambda: ghz(16),
    "layered16": lambda: layered(16),
}

# The text that the selector shows for each circuit.
LABELS: dict[str, str] = {
    "bell": "Bell (2 qubits)",
    "bell_distant": "Distant Bell pair (q0-q2, 3 qubits)",
    "ghz3": "GHZ (3 qubits)",
    "qft3": "QFT (3 qubits, input 101)",
    "grover2": "Grover search (2 qubits, marked 11)",
    "grover3": "Grover search (3 qubits, marked 101)",
    "shor": "Shor order finding (N=15, a=2, 7 qubits)",
    "deutsch_jozsa": "Deutsch-Jozsa (3 inputs + ancilla, balanced)",
    "bernstein_vazirani": "Bernstein-Vazirani (3 inputs + ancilla, secret 101)",
    "ghz16": "GHZ (16 qubits, performance)",
    "layered16": "Random layers, depth 4 (16 qubits, performance)",
}
