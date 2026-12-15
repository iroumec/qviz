"""Tests for the guided tours and for the retired performance examples."""

from __future__ import annotations

import importlib.util
import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from backend import compile, load_circuit
from examples import catalog

_ROOT = Path(__file__).parent.parent.parent
_QASM = _ROOT / "resources" / "examples" / "qasm"
_TOURS = _ROOT / "source" / "frontend" / "js" / "tours.js"

def _outputs():
    script = _ROOT / "resources" / "scripts" / "generate_outputs.py"
    spec = importlib.util.spec_from_file_location("generate_outputs", script)
    module = importlib.util.module_from_spec(spec)
    sys.path.insert(0, str(script.parent))
    try:
        spec.loader.exec_module(module)
    finally:
        sys.path.remove(str(script.parent))
    return module._outputs()

def test_the_guide_button_opens_a_card_over_the_stage():
    html = (_ROOT / "source" / "frontend" / "index.html").read_text(encoding="utf-8")
    stage = html.index('<section class="stage-wrap">')
    aside = html.index('<aside class="aside-right" id="details">')
    assert stage < html.index('id="tourPanel"') < aside
    assert 'id="guideToggle"' in html[:aside]
    assert 'data-i18n="guide"' in html
    assert 'id="tourWhyIntro"' in html
    assert 'id="tourWhyGates"' in html
    panels = (_ROOT / "source" / "frontend" / "js" / "panels.js").read_text(
        encoding="utf-8"
    )
    assert 'guide: "Guide"' in panels
    assert 'guide: "Guía"' in panels
    assert 'tourWhy: "Why these native gates"' in panels
    assert 'tourWhy: "Por qué estas compuertas nativas"' in panels


def test_the_performance_circuits_leave_the_default_catalog():
    assert "ghz16" not in catalog.CIRCUITS
    assert "layered16" not in catalog.CIRCUITS
    assert set(catalog.LABELS) == set(catalog.CIRCUITS)
    outputs = _outputs()
    assert "ghz16.json" not in outputs
    assert "layered16.json" not in outputs
    assert "adder_n2_1_1.json" in outputs

@pytest.mark.parametrize("name", ["ghz16", "layered16"])
def test_the_performance_circuits_are_preserved_as_qasm(name):
    path = _QASM / f"{name}.qasm"
    assert path.is_file()
    text = path.read_text(encoding="utf-8")
    assert "OPENQASM 2.0;" in text
    assert load_circuit(text).num_qubits == 16

def test_the_layered_qasm_matches_the_deterministic_example():
    from examples.performance import layered

    expected = layered(16)
    loaded = load_circuit((_QASM / "layered16.qasm").read_text(encoding="utf-8"))
    assert loaded.count_ops() == expected.count_ops()
    assert loaded.parameters == expected.parameters
    for left, right in zip(loaded.data, expected.data, strict=True):
        assert left.operation.name == right.operation.name
        assert tuple(left.qubits) == tuple(right.qubits)
        assert left.operation.params == pytest.approx(right.operation.params)

@pytest.mark.skipif(shutil.which("node") is None, reason="node is not installed")
def test_every_preloaded_circuit_has_a_resolved_guided_tour(basic_backend, tmp_path):
    payload = {}
    for filename, (_, circuit) in _outputs().items():
        data = compile(basic_backend, circuit)
        payload[filename] = data

    payload_path = tmp_path / "circuits.json"
    payload_path.write_text(json.dumps(payload), encoding="utf-8")
    script = tmp_path / "tours.mjs"
    script.write_text(
        f"""
import fs from "node:fs";
globalThis.document = {{ documentElement: {{ lang: "en" }} }};
const tours = await import({json.dumps(_TOURS.as_uri())});
const payload = JSON.parse(fs.readFileSync({json.dumps(str(payload_path))}, "utf8"));
const results = {{}};
for (const [filename, data] of Object.entries(payload)) {{
  results[filename] = tours.resolveTour(data, filename);
}}
const bell = payload["bell.json"];
const zzBell = JSON.parse(JSON.stringify(bell));
for (const step of zzBell.steps) if (step.operation === "ms") step.operation = "zz";
const zz = tours.resolveTour(zzBell, "bell.json");
const bare = tours.resolveTour(bell, "bell");
const manual = tours.resolveTour(bell, "file:bell.qasm");
const unknown = tours.resolveTour(bell, "nope.json");
document.documentElement.lang = "es";
console.log(JSON.stringify({{
  results,
  zz,
  bare,
  manual,
  unknown,
  spanish: tours.resolveTour(bell, "bell.json"),
}}));
""",
        encoding="utf-8",
    )
    result = subprocess.run(
        ["node", str(script)], capture_output=True, text=True, check=True
    )
    got = json.loads(result.stdout.strip().splitlines()[-1])

    assert got["manual"] is None
    assert got["unknown"] is None
    assert got["bare"]["key"] == "bell"
    assert got["bare"]["objective"].startswith("Watch")
    assert got["spanish"]["objective"].startswith("Ver")
    assert got["zz"]["milestones"] == got["results"]["bell.json"]["milestones"]

    for filename, data in payload.items():
        tour = got["results"][filename]
        assert tour is not None, filename
        assert tour["key"] == filename.removesuffix(".json")
        assert tour["objective"] and tour["watch"]
        assert tour["why"]["intro"]
        assert len(tour["why"]["gates"]) == 3
        assert all(item["name"] and item["text"] for item in tour["why"]["gates"])
        assert tour["prediction"] and tour["prediction"]["text"]
        assert len(tour["milestones"]) >= 3, filename
        steps = [item["step"] for item in tour["milestones"]]
        assert steps == sorted(steps), filename
        assert steps[0] == 0, filename
        assert steps[-1] == len(data["steps"]), filename
        assert all(0 <= step <= len(data["steps"]) for step in steps), filename
        assert all(item["title"] and item["body"] for item in tour["milestones"])
