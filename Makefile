SHELL := /bin/bash

VENV := .venv
PY := $(VENV)/bin/python
PNPM ?= corepack pnpm
PUML_DIR := documentation/diagrams
PORT ?= 8000

.PHONY: venv install install-js test coverage lint lint-python lint-js architecture dead-code duplicates maintainability audit-js demo outputs qollab verify server open close resume render-puml install-plantuml

## venv: create the virtual environment (Python 3.12+).
venv:
	python3 -m venv $(VENV)

## install: install the package and the developer tools.
install:
	$(PY) -m pip install --upgrade pip
	$(PY) -m pip install -e ".[dev]"

## test: run the pytest suite.
test:
	$(PY) -m pytest source/tests/ -v

## coverage: run the tests with coverage of the backend (fails under 90 %).
coverage:
	$(PY) -m pytest source/tests/ --cov=source/backend --cov-report=term-missing --cov-fail-under=90

## lint: run the linters and the quality checks of Python and JavaScript.
lint: lint-python lint-js architecture dead-code duplicates maintainability

## lint-python: check style, docstrings, bugs and complexity with Ruff.
lint-python:
	$(PY) -m ruff check --output-format concise source/backend resources/examples main.py qollab_api.py resources/scripts source/tests

## install-js: install the JavaScript linters with pnpm.
install-js:
	$(PNPM) install --frozen-lockfile --ignore-scripts

## lint-js: check the syntax and the style of the viewer modules.
lint-js:
	@if command -v node >/dev/null 2>&1; then \
		for file in source/frontend/js/*.js; do node --check "$$file" || exit 1; done; \
		if [ -x node_modules/.bin/eslint ]; then \
			node_modules/.bin/eslint --config resources/tools/eslint.config.js source/frontend/js; \
		else \
			echo "ESLint is not installed: run make install-js"; \
		fi; \
	else \
		echo "node not found: skipping the JavaScript syntax check"; \
	fi

## architecture: check the Python import contracts and the viewer module layers.
architecture:
	$(VENV)/bin/lint-imports
	@if [ -x node_modules/.bin/depcruise ]; then \
		node_modules/.bin/depcruise source/frontend/js --config resources/tools/.dependency-cruiser.cjs; \
	else \
		echo "dependency-cruiser is not installed: run make install-js"; \
	fi

## dead-code: find unused Python code with Vulture and unused viewer code with Knip.
dead-code:
	$(PY) -m vulture source/backend resources/examples main.py qollab_api.py resources/scripts --min-confidence 80
	@if [ -x node_modules/.bin/knip ]; then \
		node_modules/.bin/knip --config resources/tools/knip.json; \
	else \
		echo "Knip is not installed: run make install-js"; \
	fi

## duplicates: find copied code with jscpd.
duplicates:
	@if [ -x node_modules/.bin/jscpd ]; then \
		node_modules/.bin/jscpd --config resources/tools/.jscpd.json; \
	else \
		echo "jscpd is not installed: run make install-js"; \
	fi

## maintainability: fail when a Python file falls below maintainability grade A (Radon).
maintainability:
	@out=$$($(PY) -m radon mi -n B -s --sort source/backend resources/examples main.py qollab_api.py resources/scripts); \
	if [ -n "$$out" ]; then \
		echo "$$out"; \
		echo "Python files below maintainability grade A (Radon)"; \
		exit 1; \
	fi; \
	echo "Radon maintainability: all files grade A"

## audit-js: check the JavaScript dependencies for known vulnerabilities.
audit-js:
	$(PNPM) audit --audit-level=high

## demo: run one module demo (M=translator).
demo:
ifndef M
	$(error Usage: make demo M=translator)
endif
	$(PY) resources/scripts/demo_$(M).py

## outputs: generate out/ with the example circuits and the manifest.
outputs:
	$(PY) resources/scripts/generate_outputs.py

## qollab: build the JS project that is uploaded to Qollab.
qollab:
	$(PY) resources/scripts/package_qollab.py viewer

## verify: run the tests with coverage, the linters, the quality checks and the Qollab package build.
verify: coverage lint qollab

## resume: show the branch, the last commits and the pending items.
resume:
	@git fetch -q 2>/dev/null; git status -sb; echo; git log --oneline -5
	@echo; echo "--- Pendientes (documentation/internal/memory.md) ---"
	@sed -n '/^## Pendientes/,/^## Equipo/p' documentation/internal/memory.md | sed '$$d'

## install-plantuml: install PlantUML and Graphviz with apt.
install-plantuml:
	@sudo apt update && sudo apt install -y plantuml graphviz

## render-puml: render the PlantUML diagrams to SVG.
render-puml:
	plantuml -tsvg -o svg $(PUML_DIR)/*.puml

## server: serve the viewer locally with compile and measure in Python (PORT=9000).
# The example circuits are generated on the first run, so that a fresh clone works.
server: out/manifest.json
	$(PY) resources/scripts/server.py --port $(PORT)

## open: like server, and opens the browser.
open: out/manifest.json
	$(PY) resources/scripts/server.py --port $(PORT) --open

## close: stop the local server listening on PORT (8000 by default).
close:
	@if ! command -v lsof >/dev/null 2>&1; then \
		echo "lsof is not installed: cannot find the server on port $(PORT)."; \
		exit 1; \
	fi; \
	pids=$$(lsof -ti tcp:$(PORT) -sTCP:LISTEN 2>/dev/null || true); \
	if [ -z "$$pids" ]; then \
		echo "No QViz server is listening on port $(PORT)."; \
	else \
		kill $$pids; \
		echo "Stopped the QViz server on port $(PORT)."; \
	fi

out/manifest.json: resources/scripts/generate_outputs.py
	$(PY) resources/scripts/generate_outputs.py

## install-requirements: install requirements.txt with the system pip.
install-requirements:
	pip install -r requirements.txt

# Git workflow makefile is included so that its targets become
# available from the this Makefile.
include resources/make/Makefile.git

# Quarto.
include resources/make/Makefile.quarto
