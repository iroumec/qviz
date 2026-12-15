"""Tests for the worked examples and classic algorithms."""

from __future__ import annotations

import importlib.util
import json
import math
import sys
from pathlib import Path

import jsonschema
import numpy as np
import pytest
from qiskit import QuantumCircuit
from qiskit.quantum_info import Operator, Statevector

from backend import compile
from examples import (
    bernstein_vazirani,
    deutsch_jozsa,
    grover,
    inverse_qft,
    qft,
    qft_adder,
    qft_basis,
    shor,
)

_SCHEMA = json.loads(
    (
        Path(__file__).parent.parent.parent
        / "documentation"
        / "schema"
        / "visualization.schema.json"
    ).read_text()
)


def _expected_qft(count: int) -> np.ndarray:
    size = 2**count
    return np.array(
        [
            [np.exp(2j * math.pi * a * b / size) for b in range(size)]
            for a in range(size)
        ]
    ) / math.sqrt(size)


def _register_distribution(circuit: QuantumCircuit, count: int) -> dict[int, float]:
    """Marginal probabilities of the lowest ``count`` qubits, by integer."""
    distribution: dict[int, float] = {}
    for bitstring, probability in Statevector(circuit).probabilities_dict().items():
        value = int(bitstring[-count:], 2)
        distribution[value] = distribution.get(value, 0.0) + float(probability)
    return distribution


@pytest.mark.parametrize("count", [1, 2, 3])
def test_qft_matches_the_fourier_matrix(count):
    assert Operator(qft(count)).equiv(Operator(_expected_qft(count)))


@pytest.mark.parametrize("count", [1, 2, 3])
def test_inverse_qft_undoes_qft(count):
    circuit = QuantumCircuit(count)
    circuit.compose(qft(count), inplace=True)
    circuit.compose(inverse_qft(count), inplace=True)
    assert Operator(circuit).equiv(Operator(np.eye(2**count, dtype=complex)))


def test_qft_basis_prepares_the_input_then_transforms():
    circuit = QuantumCircuit(3)
    circuit.x(0)
    circuit.x(2)
    circuit.compose(qft(3), inplace=True)
    assert Operator(qft_basis(3, 5)).equiv(Operator(circuit))


@pytest.mark.parametrize(("count", "value"), [(0, 0), (2, 4), (2, -1)])
def test_qft_basis_rejects_invalid_arguments(count, value):
    with pytest.raises(ValueError):
        qft_basis(count, value)


def test_grover_two_qubits_is_exact():
    probabilities = Statevector(grover(2, 0b11)).probabilities_dict()
    assert probabilities["11"] == pytest.approx(1.0, abs=1e-9)


def test_grover_three_qubits_amplifies_the_marked_state():
    probabilities = Statevector(grover(3, 0b101)).probabilities_dict()
    assert probabilities["101"] == pytest.approx(0.9453125, abs=1e-9)
    others = [
        probability
        for bitstring, probability in probabilities.items()
        if bitstring != "101"
    ]
    assert probabilities["101"] > max(others)


@pytest.mark.parametrize(("count", "marked"), [(1, 0), (2, 4), (2, -1)])
def test_grover_rejects_invalid_arguments(count, marked):
    with pytest.raises(ValueError):
        grover(count, marked)


def test_shor_finds_the_order_of_two_modulo_fifteen():
    distribution = _register_distribution(shor(), 3)
    peaks = {value for value, p in distribution.items() if p > 1e-9}
    assert peaks == {0, 2, 4, 6}
    for value in peaks:
        assert distribution[value] == pytest.approx(0.25, abs=1e-9)


def test_shor_rejects_a_small_counting_register():
    with pytest.raises(ValueError):
        shor(1)


def test_deutsch_jozsa_distinguishes_balanced_from_constant():
    balanced = _register_distribution(deutsch_jozsa(3, balanced=True), 3)
    constant = _register_distribution(deutsch_jozsa(3, balanced=False), 3)
    assert balanced.get(7) == pytest.approx(1.0, abs=1e-9)
    assert constant.get(0) == pytest.approx(1.0, abs=1e-9)


def test_deutsch_jozsa_rejects_zero_inputs():
    with pytest.raises(ValueError):
        deutsch_jozsa(0)


def test_bernstein_vazirani_reads_the_secret():
    distribution = _register_distribution(bernstein_vazirani("101"), 3)
    assert distribution.get(5) == pytest.approx(1.0, abs=1e-9)


@pytest.mark.parametrize("secret", ["", "102", "10 1"])
def test_bernstein_vazirani_rejects_non_binary_secrets(secret):
    with pytest.raises(ValueError):
        bernstein_vazirani(secret)


@pytest.mark.parametrize("count", [1, 2, 3])
def test_adder_computes_the_sum(count):
    for a in range(2**count):
        for b in range(2**count):
            circuit = QuantumCircuit(2 * count)
            for index in range(count):
                if (a >> index) & 1:
                    circuit.x(index)
                if (b >> index) & 1:
                    circuit.x(count + index)
            circuit.compose(qft_adder(count), inplace=True)

            state = Statevector(circuit).data
            index = int(np.argmax(np.abs(state) ** 2))
            result_a = index & (2**count - 1)
            result_b = (index >> count) & (2**count - 1)
            assert result_a == (a + b) % 2**count
            assert result_b == b


def test_adder_rejects_zero_count():
    with pytest.raises(ValueError):
        qft_adder(0)


def test_compiled_adder_validates_against_schema(basic_backend):
    circuit = QuantumCircuit(2)
    circuit.x(0)
    circuit.x(1)
    circuit.compose(qft_adder(1), inplace=True)

    data = compile(basic_backend, circuit)
    jsonschema.validate(data, _SCHEMA)
    assert data["total_qubits"] == 2


@pytest.mark.parametrize(
    "factory",
    [
        lambda: qft_basis(3, 5),
        lambda: grover(2, 3),
        lambda: grover(3, 5),
        lambda: shor(),
        deutsch_jozsa,
        bernstein_vazirani,
    ],
)
def test_classic_circuits_compile_to_the_schema(factory, basic_backend):
    data = compile(basic_backend, factory())
    jsonschema.validate(data, _SCHEMA)


def test_the_output_generator_uses_the_catalog_labels():
    script = (
        Path(__file__).parent.parent.parent
        / "resources"
        / "scripts"
        / "generate_outputs.py"
    )
    spec = importlib.util.spec_from_file_location("generate_outputs", script)
    module = importlib.util.module_from_spec(spec)
    sys.path.insert(0, str(script.parent))
    try:
        spec.loader.exec_module(module)
    finally:
        sys.path.remove(str(script.parent))

    from examples import catalog

    outputs = module._outputs()
    for name, label in catalog.LABELS.items():
        assert outputs[f"{name}.json"][0] == label
