// Load a visualization and move through its steps. A visualization is a JSON
// file that follows the contract of spec.md §6.

import {
  CROSSTALK_RANGE,
  CROSSTALK_STRENGTH,
  DECOHERENCE_IDLE_STEPS,
  DECOHERENCE_IDLE_US,
  ENTANGLED_R,
  HOST,
  MOTION_MS,
  MANIFEST_URL,
  OUT_URL,
  VIRTUAL_Z_MS,
  physicalPhase,
} from "./config.js";
import { applyLaserPulse, laserPulseFor } from "./laser.js";
import { startIntro } from "./horizontal.js";
import {
  gateRotation, makeMotion, makeTrajectoryMotion, wrapAngle,
} from "./motion.js";
import { playGateSound, stopGateSounds } from "./sound.js";
import { compileQasm } from "./host.js";
import { DEMO } from "./demo.js";
import { defaultFile, isCircuitFile, isVisualization, manifestEntries } from "./files.js";
import { state } from "./state.js";
import { cumulativeUs, idleUsThroughStep, stepDurationUs } from "./timing.js";
import { clearErrorCard, reportError, setError, setStatus, t } from "./utils.js";
import { buildScene, updatePerf } from "./scene.js";
import { clearPart } from "./inspect.js";
import { buildTimeline, highlightStep } from "./timeline.js";
import { renderTour, syncTourMeasure, updateTourStep } from "./lesson.js";
import {
  announceStep,
  buildReadouts,
  closeMeasurement,
  refreshPlayButton,
  renderDetails,
  updateHealth,
  updateReadouts,
  updateSimulationDetails,
} from "./panels.js";

/** The initial state: every qubit in |0>. It is step 0, which is not in the JSON. */
function initialState(n) {
  return Array.from({ length: n }, () => [0, 0, 1]);
}

/** Load a visualization object, rebuild the scene and show step 0. */
function loadData(obj, name = "") {
  if (!isVisualization(obj)) {
    throw new Error(t(
      "El JSON no tiene el contrato esperado (backend/steps).",
      "The JSON does not have the expected contract (backend/steps)."
    ));
  }
  state.data = obj;
  state.stepIndex = 0;
  buildScene(state.data.total_qubits);
  clearPart();
  buildReadouts(state.data.total_qubits);
  updateSimulationDetails();
  buildTimeline(state.data);
  const slider = document.getElementById("slider");
  slider.max = String(state.data.steps.length);
  slider.value = "0";
  setError("");
  clearErrorCard();
  renderTour(state.data, name);
  updateStep(0, true);
  startIntro();
  updatePerf();
}

/** The circuits that the user loaded, by selector key, to show them again. */
const userCircuits = new Map();

/** The latest load, so that an older compile cannot replace a newer one. */
let loadToken = 0;

/** Whether Python can compile (unknown until the probe in main.js answers). */
let compileAvailable = true;

/** Whether a compile is running. */
let loading = false;

/** Draw the buttons that need Python from the two flags above. */
function updateButtons() {
  const input = document.getElementById("file");
  if (input) {
    input.disabled = loading || !compileAvailable;
    const label = input.closest("label");
    if (label) {
      label.classList.toggle("busy", loading);
      label.classList.toggle("unavailable", !compileAvailable);
      label.setAttribute("aria-busy", String(loading));
      if (compileAvailable) {
        label.removeAttribute("aria-disabled");
        label.title = t("Circuito en OpenQASM 2 o 3", "Circuit in OpenQASM 2 or 3");
      } else {
        label.setAttribute("aria-disabled", "true");
        label.title = t(
          "Cargar circuitos necesita `make server` o Qollab.",
          "Loading circuits needs `make server` or Qollab."
        );
      }
    }
  }

  const measure = document.getElementById("measure");
  if (measure) {
    const available = compileAvailable || Boolean(HOST.sample);
    measure.disabled = !available;
    if (available) {
      measure.removeAttribute("aria-disabled");
      measure.title = t("Medir el paso actual", "Measure the current step");
    } else {
      measure.setAttribute("aria-disabled", "true");
      measure.title = t(
        "Medir necesita `make server` o Qollab.",
        "Measuring needs `make server` or Qollab."
      );
    }
  }
  syncTourMeasure();
}

/** Tell the viewer whether this page has the Python services. */
export function setPythonAvailable(available) {
  compileAvailable = Boolean(available);
  updateButtons();
}

/** Disable the load button while Python compiles, so it cannot start twice. */
function setLoading(busy) {
  loading = busy;
  updateButtons();
}

/** Compile a circuit file (OpenQASM 2 or 3) and show it. */
export async function loadCircuitFile(file) {
  if (!file) return;
  if (!isCircuitFile(file.name)) {
    reportError(new Error(t(
      "Elegí un archivo .qasm (OpenQASM 2 o 3).",
      "Choose a .qasm file (OpenQASM 2 or 3)."
    )));
    return;
  }
  const token = ++loadToken;
  setLoading(true);
  setStatus(t("Compilando ", "Compiling ") + file.name + "…");
  try {
    const compiled = await compileQasm(await file.text());
    if (token !== loadToken) return;
    const key = "file:" + file.name;
    userCircuits.set(key, compiled);
    const select = document.getElementById("fileSelect");
    if (![...select.options].some((option) => option.value === key)) {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = file.name;
      select.appendChild(option);
    }
    select.value = key;
    loadData(compiled, key);
  } catch (error) {
    if (token === loadToken) reportError(error);
  } finally {
    if (token === loadToken) setLoading(false);
  }
}

/** The Bloch vector of qubit ``q`` after step ``index`` (0 is the initial state). */
function vectorAt(q, index) {
  if (index === 0) return [0, 0, 1];
  const states = state.data.steps[index - 1].states;
  return (states[q] || [0, 0, 1]).slice();
}

/** The turn of the VirtualZ of step ``index`` on qubit ``q``, in radians. */
function zTurn(q, index) {
  const steps = state.data.steps;
  const now = steps[index - 1].virtual_z ? steps[index - 1].virtual_z[q] : 0;
  const before = index >= 2 && steps[index - 2].virtual_z ? steps[index - 2].virtual_z[q] : 0;
  return wrapAngle(now - before);
}

/** A small crosstalk estimate for an ion that is not targeted by the step. */
function crosstalkFor(step, q) {
  if (!step || step.operation === "virtual_z" || !step.targets.length) return 0;
  if (step.targets.includes(q)) return 0;
  let amount = 0;
  for (const target of step.targets) {
    amount = Math.max(
      amount,
      CROSSTALK_STRENGTH * Math.exp(-Math.abs(q - target) / CROSSTALK_RANGE)
    );
  }
  if (step.targets.length === 2) {
    const low = Math.min(...step.targets);
    const high = Math.max(...step.targets);
    if (q > low && q < high) amount = Math.max(amount, CROSSTALK_STRENGTH * 0.45);
  }
  return amount;
}

/**
 * How the vector of qubit ``q`` travels when the viewer goes from step ``from``
 * to step ``to``. Moving one step with a single-qubit gate turns the vector about
 * the axis of the gate (forwards, or backwards with the opposite turn), so it
 * stays on the sphere; any other change swings it along the shortest arc
 * (see ``motion.js``).
 */
function movedStep(from, to) {
  if (to === from + 1) return to;
  if (from === to + 1) return from;
  return 0;
}

function singleIonMotion(q, from, to, stepNumber, step, now, pulse) {
  let rotation = gateRotation(step.operation, step.phases, zTurn(q, stepNumber));
  if (rotation && stepNumber === from) {
    rotation = { axis: rotation.axis, angle: -rotation.angle };
  }
  const ms = stepNumber === to && pulse ? pulse.ms : MOTION_MS;
  return makeMotion(vectorAt(q, from), vectorAt(q, to), rotation, now, ms || MOTION_MS);
}

function trajectoryMotion(step, q, stepNumber, to, now, pulse) {
  if (!step || stepNumber !== to || !pulse || !step.targets.includes(q)) return null;
  if (!Array.isArray(step.trajectory)) return null;
  const samples = step.trajectory[step.targets.indexOf(q)];
  if (!Array.isArray(samples) || samples.length < 2) return null;
  return makeTrajectoryMotion(samples, now, pulse.ms);
}

function fallbackMotion(q, from, to, stepNumber, step, now, pulse) {
  const qubit = state.qubits[q];
  if (step && step.targets.length === 1 && step.targets[0] === q) {
    return singleIonMotion(q, from, to, stepNumber, step, now, pulse);
  }

  const start = qubit.current;
  const end = vectorAt(q, to);
  const distance = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  if (distance < 1e-6) return null;
  const twoIonPulse = step && stepNumber === to && pulse && step.targets.includes(q);
  return makeMotion(start, end, null, now, twoIonPulse ? pulse.ms : MOTION_MS);
}

function motionFor(q, from, to, now, pulse) {
  const stepNumber = movedStep(from, to);
  const step = stepNumber ? state.data.steps[stepNumber - 1] : null;
  const trajectory = trajectoryMotion(step, q, stepNumber, to, now, pulse);
  return trajectory || fallbackMotion(q, from, to, stepNumber, step, now, pulse);
}

function showStepIndex(index) {
  // Only a step forward by one has a sound: dragging the slider or jumping would
  // be a burst of clicks.
  const previous = state.stepIndex;
  const forward = index === previous + 1;
  state.stepIndex = Math.max(0, Math.min(state.data.steps.length, index));
  document.getElementById("slider").value = String(state.stepIndex);
  document.getElementById("stepLabel").textContent =
    `${t("paso", "step")} ${state.stepIndex} / ${state.data.steps.length}`;
  refreshPlayButton();
  return { previous, forward };
}

function configureTiming(step, pulse, virtualZ, now, scale) {
  const durationUs = stepDurationUs(step, state.data.backend);
  const cueMs = pulse && pulse.ms > 0 ? pulse.ms : virtualZ ? VIRTUAL_Z_MS * scale : 0;
  state.timing = {
    durationUs,
    cumulativeUs: cumulativeUs(state.data, state.stepIndex),
    idleUs: state.timing.idleUs || [],
    scale,
    start: now,
    active: cueMs > 0,
    visualMs: cueMs,
  };
}

function configureGate(step, pulse, now) {
  // The two-qubit gate that is running (MS or ZZ): its ions and its window,
  // for the phonon bus and the jiggle.
  const twoIonGate = step && (step.operation === "ms" || step.operation === "zz")
    && step.targets.length === 2;
  state.gate = twoIonGate
    ? {
        targets: step.targets.slice(), start: now, end: now + pulse.ms,
        operation: step.operation, angle: step.angle,
      }
    : { targets: [], start: 0, end: 0, operation: "", angle: 0 };
}

function updateQubitSnapshot(qubit, vector, q, step, targets) {
  qubit.target = vector;
  qubit.isTarget = targets.has(q);
  // The state of the register is pure, so a qubit is entangled with the others
  // exactly when its own Bloch vector is shorter than 1 (the reduced state is
  // mixed). The halo follows that, and not the last two-qubit gate that ran.
  const radius = Math.hypot(vector[0], vector[1], vector[2]);
  qubit.entangled = radius < ENTANGLED_R;
  qubit.purity = (1 + Math.min(1, radius) ** 2) / 2;
  qubit.vibration = step && step.vibration ? step.vibration[q] || 0 : 0;
  // Crosstalk from nearby addressed ions: the JSON has no crosstalk field, so
  // it is estimated from the distance to the targets of the step.
  qubit.crosstalk = crosstalkFor(step, q);
}

function updateQubitHealth(qubit, q, step, idleUsByQubit) {
  // The heat of the ion combines the step-count inactivity of the JSON with
  // the physical idle time accumulated from the gate durations. Coherence
  // decays with the idle time itself, so the count is absolute (see
  // DECOHERENCE_IDLE_STEPS and DECOHERENCE_IDLE_US). It only grows, so a
  // qubit never goes back to a healthy colour.
  const idleUs = step ? idleUsThroughStep(state.data, state.stepIndex - 1, q) : 0;
  idleUsByQubit[q] = idleUs;
  qubit.idleUs = idleUs;
  const inactiveSteps = step && step.inactivity ? step.inactivity[q] || 0 : 0;
  qubit.decoherence = step
    ? Math.min(0.88, 1 - Math.exp(
        -(inactiveSteps / DECOHERENCE_IDLE_STEPS + idleUs / DECOHERENCE_IDLE_US)
      ))
    : 0;
}

function activeWindow(active, now, ms) {
  return active ? { start: now, end: now + ms } : { start: 0, end: 0 };
}

function previousVirtualZ(q) {
  if (state.stepIndex < 2) return 0;
  const previous = state.data.steps[state.stepIndex - 2].virtual_z;
  return previous ? previous[q] : 0;
}

function currentVirtualZ(q, step) {
  return step && step.virtual_z ? step.virtual_z[q] : 0;
}

function qubitPhaseInfo(q, step, virtualZ) {
  const targetIndex = step ? step.targets.indexOf(q) : -1;
  if (targetIndex < 0 || !step.phases) {
    return { logical: 0, physical: null };
  }
  const logical = step.phases[targetIndex] || 0;
  return { logical, physical: physicalPhase(logical, virtualZ) };
}

function updateQubitCues(qubit, q, step, { now, scale, pulse, virtualZ }) {
  // Phase and axis cues: the logical phase of the target ion sets the axis in
  // the sphere frame; the physical laser phase subtracts the accumulated
  // VirtualZ. VirtualZ turns a ring around the vertical axis of its sphere.
  const currentVz = currentVirtualZ(q, step);
  const phase = qubitPhaseInfo(q, step, currentVz);
  qubit.virtualZ = currentVz;
  qubit.virtualZFrom = previousVirtualZ(q);
  qubit.virtualZTo = currentVz;
  qubit.logicalPhase = phase.logical;
  qubit.physicalPhase = phase.physical;
  qubit.phase = phase.logical;
  const firing = Boolean(pulse && qubit.isTarget);
  qubit.focusActive = firing;
  const pulseWindow = activeWindow(firing, now, pulse ? pulse.ms : 0);
  qubit.phaseStart = pulseWindow.start;
  qubit.phaseEnd = pulseWindow.end;
  // The laser is off unless this step fires it on this ion, so moving to a
  // step that does not fire it cancels a pulse that is still fading.
  qubit.laserStart = pulseWindow.start;
  qubit.laserEnd = pulseWindow.end;
  const vzWindow = activeWindow(Boolean(virtualZ && qubit.isTarget), now, VIRTUAL_Z_MS * scale);
  qubit.virtualZStart = vzWindow.start;
  qubit.virtualZEnd = vzWindow.end;
}

function setQubitMotion(qubit, q, previous, now, pulse, vector, instant) {
  if (instant) {
    qubit.current = vector.slice();
    qubit.motion = null;
  } else {
    qubit.motion = motionFor(q, previous, state.stepIndex, now, pulse);
  }
}

function stepSnapshot(index) {
  const step = index === 0 ? null : state.data.steps[index - 1];
  if (!step) {
    return {
      step: null,
      states: initialState(state.data.total_qubits),
      targets: new Set(),
    };
  }
  return { step, states: step.states, targets: new Set(step.targets) };
}

function beginStep(step, forward, instant) {
  // A native gate fires the laser on its target ions for a pulse whose colour
  // and length depend on the gate (see `laserPulseFor` in laser.js); the
  // animation turns it off at rest (see `laserIntensity` in scene.js). The
  // playback speed scales the animation, not the physical duration.
  const scale = state.timing.scale || 1;
  const pulse = step
    ? laserPulseFor(step.operation, state.data.backend, step.angle, scale)
    : null;
  const now = performance.now();
  state.pulseMs = pulse ? pulse.ms : 0;
  const virtualZ = Boolean(step && step.operation === "virtual_z");
  configureTiming(step, pulse, virtualZ, now, scale);
  stopGateSounds();
  if (step && forward && !instant) playGateSound(step.operation, state.pulseMs);
  configureGate(step, pulse, now);
  applyLaserPulse(pulse);
  return { now, scale, pulse, virtualZ };
}

function updateStepQubits(step, states, targets, previous, instant, cue) {
  const idleUsByQubit = new Array(state.qubits.length).fill(0);
  for (let q = 0; q < state.qubits.length; q++) {
    const qubit = state.qubits[q];
    const vector = (states[q] || [0, 0, 1]).slice();
    updateQubitSnapshot(qubit, vector, q, step, targets);
    updateQubitHealth(qubit, q, step, idleUsByQubit);
    updateQubitCues(qubit, q, step, cue);
    setQubitMotion(qubit, q, previous, cue.now, cue.pulse, vector, instant);
  }
  state.timing.idleUs = idleUsByQubit;
}

/** Show the step with this index. Step 0 is the initial state. */
export function updateStep(index, instant = false) {
  if (!state.data) return;
  closeMeasurement();
  const { previous, forward } = showStepIndex(index);
  const { step, states, targets } = stepSnapshot(state.stepIndex);
  const cue = beginStep(step, forward, instant);
  updateStepQubits(step, states, targets, previous, instant, cue);
  updateReadouts(step);
  highlightStep(state.stepIndex);
  updateTourStep(state.stepIndex);
  renderDetails(step);
  updateHealth(step);
  announceStep(step);
}

/** Load one entry of the selector: a circuit of the user, or from the host or HTTP. */
export async function loadFile(name) {
  // A newer choice wins: a slow 1 MB file must not replace a circuit that the
  // user picked after it, and a selector change cancels a file compile in flight.
  const token = ++loadToken;
  setLoading(false);
  if (userCircuits.has(name)) {
    loadData(userCircuits.get(name), name);
    return;
  }
  setStatus(t("Cargando ", "Loading ") + name + "…");
  try {
    let data;
    if (HOST.load) {
      data = await HOST.load(name);
    } else {
      const response = await fetch(OUT_URL + name);
      if (!response.ok) {
        throw new Error(t(
          "No se pudo cargar " + name + ".",
          "Could not load " + name + "."
        ));
      }
      data = await response.json();
    }
    if (token !== loadToken) return;
    loadData(data, name);
  } catch (error) {
    if (token === loadToken) throw error;
  }
}

function fillSelector(select, entries) {
  select.innerHTML = "";
  for (const entry of entries) {
    const option = document.createElement("option");
    option.value = entry.file;
    option.textContent = entry.label || entry.file;
    select.appendChild(option);
  }
}

/** Fill the file selector, from the host, from out/manifest.json, or with the demo. */
export async function loadManifest() {
  const select = document.getElementById("fileSelect");

  if (HOST.circuits && HOST.circuits.length) {
    fillSelector(select, HOST.circuits);
    try {
      await loadFile(select.value);
    } catch (error) {
      reportError(error);
    }
    return;
  }

  try {
    const response = await fetch(MANIFEST_URL);
    if (!response.ok) throw new Error("no manifest");
    const manifest = await response.json();
    const entries = manifestEntries(manifest);
    if (!entries.length) throw new Error("empty manifest");
    fillSelector(select, entries);
    select.value = defaultFile(entries, manifest.default);
    await loadFile(select.value);
  } catch (error) {
    // Without out/ (a fresh clone, or a static server) fall back to the
    // generated files that may still be reachable, and then to the built-in
    // demo. The selector says which one is shown instead of staying empty.
    for (const name of ["bell.json"]) {
      try {
        await loadFile(name);
        fillSelector(select, [{ file: name, label: name }]);
        select.value = name;
        return;
      } catch (missing) {
        // Try the next one.
      }
    }
    fillSelector(select, [{ file: "", label: t("Demostración", "Demo") }]);
    loadData(DEMO, "bell");
  }
}
