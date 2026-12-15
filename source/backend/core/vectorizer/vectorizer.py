"""Convert spherical Bloch coordinates to Cartesian vectors and probabilities."""

from __future__ import annotations

import math

from backend.core.model import (
    SimulatedCircuit,
    VectorizedCircuit,
    VectorizedStep,
)


def _cartesian(angles) -> tuple[float, float, float]:
    """Convert one spherical Bloch state to a Cartesian vector."""
    r = min(angles.r, 1.0)
    sin_theta = math.sin(angles.theta)
    x = r * sin_theta * math.cos(angles.phi)
    y = r * sin_theta * math.sin(angles.phi)
    z = r * math.cos(angles.theta)
    return (x, y, z)


def vectorize(simulated: SimulatedCircuit) -> VectorizedCircuit:
    """Return ``(x, y, z)`` and ``[p0, p1]`` for every qubit after every step.

    The spherical-to-Cartesian conversion and the probabilities are computed in
    the same loop, so no per-qubit helper call is needed. The length ``r`` equals
    1 only for a pure single-qubit state; it is smaller when the qubit is
    entangled, and the clip is a guard against rounding making it larger. The
    intermediate trajectory of an ms/zz gate is converted as well.
    """
    steps: list[VectorizedStep] = []

    for step in simulated.steps:
        states: list[tuple[float, float, float]] = []
        probabilities: list[tuple[float, float]] = []
        for angles in step.qubits:
            vector = _cartesian(angles)
            states.append(vector)
            p0 = (1.0 + vector[2]) / 2.0
            probabilities.append((p0, 1.0 - p0))

        trajectory = None
        if step.trajectory is not None:
            trajectory = tuple(
                tuple(_cartesian(sample) for sample in samples)
                for samples in step.trajectory
            )

        steps.append(
            VectorizedStep(
                index=step.index,
                op=step.op,
                states=tuple(states),
                probabilities=tuple(probabilities),
                virtual_z=step.virtual_z,
                trajectory=trajectory,
            )
        )

    return VectorizedCircuit(native=simulated.native, steps=tuple(steps))
