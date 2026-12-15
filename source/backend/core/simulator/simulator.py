"""Exact statevector simulation of a :class:`NativeCircuit`.

The state is a NumPy tensor of shape ``(2,) * n`` in Qiskit little-endian
order: qubit ``q`` lives on axis ``n - 1 - q`` (``spec.md`` §M3).
"""

from __future__ import annotations

import logging
import math
from typing import assert_never

import numpy as np

from backend.core import config, constants
from backend.core.model import (
    NativeCircuit,
    NativeOp,
    QubitAngles,
    SimulatedCircuit,
    SimulatedStep,
)
from backend.core.simulator import gpi, gpi2, ms, virtualz, zz

logger = logging.getLogger(__name__)

_R_SMALL = 1e-12


def _matrix(op: NativeOp) -> np.ndarray:
    if op.name == "gpi":
        return gpi.matrix(op.phases[0])
    if op.name == "gpi2":
        return gpi2.matrix(op.phases[0])
    if op.name == "ms":
        return ms.matrix(op.phases[0], op.phases[1], op.angle)
    if op.name == "zz":
        return zz.matrix(op.angle)
    if op.name == "virtual_z":
        return virtualz.matrix(op.z_rotation)
    assert_never(op.name)


def _apply(
    state: np.ndarray, matrix: np.ndarray, targets: tuple[int, ...]
) -> np.ndarray:
    """Apply a k-qubit ``matrix`` to ``targets`` (in order) of ``state``.

    The target axes are moved to the front, flattened to a contiguous buffer,
    contracted with the matrix (BLAS), and moved back. Materialising the
    contiguous buffer is what makes the contraction fast.
    """
    n = state.ndim
    target_axes = [n - 1 - q for q in targets]
    other_axes = [axis for axis in range(n) if axis not in target_axes]
    permutation = target_axes + other_axes

    transposed = np.transpose(state, permutation)
    k = len(targets)
    dim = 2**k
    contracted = matrix @ transposed.reshape(dim, -1)
    reshaped = contracted.reshape([2] * k + [2] * len(other_axes))
    return np.transpose(reshaped, np.argsort(permutation))


def _angles_from_rho(rho00: float, rho01: complex) -> QubitAngles:
    """Convert the two independent entries of a 2x2 density matrix to angles."""
    x = 2.0 * float(rho01.real)
    y = -2.0 * float(rho01.imag)
    z = 2.0 * rho00 - 1.0

    r = math.sqrt(x * x + y * y + z * z)
    if r <= _R_SMALL:
        return QubitAngles(0.0, 0.0, 0.0)

    cos_theta = max(-1.0, min(1.0, z / r))
    theta = math.acos(cos_theta)
    phi = math.atan2(y, x)
    if phi < 0.0:
        phi += constants.TWO_PI
    if phi >= constants.TWO_PI:
        phi = 0.0
    if math.isclose(math.sin(theta), 0.0, abs_tol=1e-12):
        phi = 0.0
    return QubitAngles(r, theta, phi)


def _angles(state: np.ndarray, qubit: int, n: int) -> QubitAngles:
    """Reduced Bloch state of one qubit as ``(r, theta, phi)``.

    The state is pure, so the reduced density matrix has trace one and only two
    entries are needed: ``rho00 = <a|a>`` and ``rho01 = <b|a>``. Computing those
    with ``vdot`` avoids building the 2x2 matrix and its conjugate copy, which
    is the inner loop of the whole simulation.
    """
    axis = n - 1 - qubit
    reduced = np.moveaxis(state, axis, 0).reshape(2, -1)
    rho00 = float(np.vdot(reduced[0], reduced[0]).real)
    rho01 = np.vdot(reduced[1], reduced[0])
    return _angles_from_rho(rho00, rho01)


def _pair_density(
    state: np.ndarray, targets: tuple[int, int], n: int
) -> np.ndarray:
    """Reduced 4x4 density matrix of the two ``targets``, in target order."""
    target_axes = [n - 1 - q for q in targets]
    other_axes = [axis for axis in range(n) if axis not in target_axes]
    transposed = np.transpose(state, target_axes + other_axes).reshape(4, -1)
    return transposed @ transposed.conj().T


def _target_angles(rho: np.ndarray, target: int) -> QubitAngles:
    """Reduced Bloch state of one member of a two-qubit density matrix."""
    tensor = rho.reshape(2, 2, 2, 2)
    reduced = (
        np.einsum("abcb->ac", tensor)
        if target == 0
        else np.einsum("abac->bc", tensor)
    )
    return _angles_from_rho(float(reduced[0, 0].real), reduced[0, 1])


def _partial_matrix(op: NativeOp, fraction: float) -> np.ndarray:
    """Unitary of ``op`` evolved by ``fraction`` of its pulse angle."""
    if op.name == "ms":
        return ms.matrix(op.phases[0], op.phases[1], op.angle * fraction)
    return zz.matrix(op.angle * fraction)


def _sample_trajectory(
    state: np.ndarray,
    op: NativeOp,
    before: tuple[QubitAngles, ...],
    n: int,
) -> tuple[tuple[QubitAngles, ...], ...]:
    """Sample the exact reduced states of the targets up to the final pulse.

    The reduced density matrix of the target pair is evolved by partial unitaries
    in its 4x4 space, so sampling 25 points costs one state contraction and 23
    matrix products instead of 23 full-state contractions. The final sample is
    appended by ``_finish_trajectory`` from the exact post-step state.
    """
    count = max(2, config.TRAJECTORY_SAMPLES)
    samples: list[list[QubitAngles]] = [[before[q]] for q in op.targets]
    if count > 2:
        rho = _pair_density(state, (op.targets[0], op.targets[1]), n)
        for k in range(1, count - 1):
            partial = _partial_matrix(op, k / (count - 1))
            evolved = partial @ rho @ partial.conj().T
            for index in range(len(op.targets)):
                samples[index].append(_target_angles(evolved, index))
    return tuple(tuple(sequence) for sequence in samples)


def _finish_trajectory(
    trajectory: tuple[tuple[QubitAngles, ...], ...],
    op: NativeOp,
    qubits: tuple[QubitAngles, ...],
) -> tuple[tuple[QubitAngles, ...], ...]:
    """Append the exact post-step state to each sampled trajectory."""
    return tuple(
        (*samples, qubits[qubit])
        for samples, qubit in zip(trajectory, op.targets, strict=True)
    )


def simulate(native: NativeCircuit) -> SimulatedCircuit:
    """Simulate every native op, storing the reduced state after each step.

    Two-qubit gates also carry the exact intermediate reduced states of their
    targets, sampled uniformly along the pulse angle.
    """
    n = native.num_qubits
    state = np.zeros((2,) * n, dtype=complex)
    state[(0,) * n] = 1.0

    virtual_z = [0.0] * n
    qubits = (QubitAngles(1.0, 0.0, 0.0),) * n  # every qubit starts in |0>
    steps: list[SimulatedStep] = []

    for index, op in enumerate(native.ops, start=1):
        trajectory = None
        if op.name in ("ms", "zz") and op.angle is not None:
            trajectory = _sample_trajectory(state, op, qubits, n)

        state = _apply(state, _matrix(op), op.targets)

        if op.name == "virtual_z":
            qubit = op.targets[0]
            virtual_z[qubit] = (virtual_z[qubit] + op.z_rotation) % constants.TWO_PI

        # A unitary acting on ``targets`` cannot change the reduced state of
        # the other qubits, so only the targets are recomputed.
        qubits = tuple(
            _angles(state, q, n) if q in op.targets else qubits[q] for q in range(n)
        )
        if trajectory is not None:
            trajectory = _finish_trajectory(trajectory, op, qubits)
        steps.append(
            SimulatedStep(
                index=index,
                op=op,
                qubits=qubits,
                virtual_z=tuple(virtual_z),
                trajectory=trajectory,
            )
        )

    if len(steps) > config.MAX_STEPS_WARNING:
        logger.warning(
            "simulation produced %d steps (more than %d)",
            len(steps),
            config.MAX_STEPS_WARNING,
        )

    return SimulatedCircuit(native=native, steps=tuple(steps))
