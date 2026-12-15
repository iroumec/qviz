// The panels around the scene: the readouts, the detail of the step, the
// fidelity panel and the measurement.

import {
  OPERATIONS, TIMING_PROFILES, physicalPhase, timingProfileFor,
} from "./config.js";
import { sampleStep } from "./host.js";
import {
  BRIGHT_PHOTONS,
  DARK_PHOTONS,
  PHOTON_THRESHOLD,
  clearMeasurement,
  startMeasurement,
  summarizeMeasurement,
} from "./measurement.js";
import { formatUs, stepDurationUs } from "./timing.js";
import { playMeasureSound } from "./sound.js";
import { state } from "./state.js";
import {
  ketMath, physicalPhaseMath, probCorrectionMath, probOneMath, qubitMath, setError,
} from "./utils.js";

// The step of the last fidelity number that was popped, so a number is shown
// once per step and not again while the same step is redrawn.
let lastFidelityStep = 0;

/** Build one readout row per qubit, below the scene. */
export function buildReadouts(n) {
  lastFidelityStep = 0;
  const container = document.getElementById("readouts");
  container.innerHTML = "";
  for (let q = 0; q < n; q++) {
    const row = document.createElement("div");
    row.className = "readout";
    row.innerHTML = `<b>${qubitMath(q)}</b><div class="bar"><span></span></div><span class="p1">0.00</span>`;
    container.appendChild(row);
  }
}

/** Show the probability p(|1>) of every qubit for the current step. */
export function updateReadouts(step) {
  const rows = document.getElementById("readouts").children;
  for (let q = 0; q < rows.length; q++) {
    const p1 = step && step.probabilities ? step.probabilities[q][1] : 0;
    rows[q].querySelector(".bar > span").style.width = (100 * p1).toFixed(1) + "%";
    rows[q].querySelector(".p1").textContent = p1.toFixed(2);
  }
}

function operationInfo(step) {
  const operation = OPERATIONS[step.operation] || { name: step.operation, kind: "1q" };
  const detail = operation.kind === "2q" ? TEXT.op2q
    : operation.kind === "vz" ? TEXT.opvz : TEXT.op1q;
  return { operation, detail };
}

/** The logical and physical phase of every target that carries a phase. */
function phaseDetails(step) {
  if (!step.phases) return [];
  return step.targets.map((q, index) => {
    const logical = step.phases[index] || 0;
    const virtualZ = step.virtual_z && step.virtual_z[q] !== undefined
      ? step.virtual_z[q] : 0;
    return { q, logical, virtualZ, physical: physicalPhase(logical, virtualZ) };
  });
}

function phaseRowsHtml(details) {
  if (!details.length) return "";
  const logical = details.map((item) => item.logical.toFixed(4)).join(", ");
  const physical = details.map((item) => item.physical.toFixed(4)).join(", ");
  return `<tr><td>${TEXT.phases}</td><td>${logical}</td></tr>` +
    `<tr><td>${TEXT.physicalPhases}</td><td>${physical}</td></tr>`;
}

function phaseNoteHtml(step, details) {
  if (details.length) {
    const values = details.map((item) =>
      `${qubitMath(item.q)}: ${item.logical.toFixed(4)} − ` +
      `${item.virtualZ.toFixed(4)} = ${item.physical.toFixed(4)}`
    ).join(" · ");
    return `<p class="hint phase-note">${TEXT.physicalPhaseHint}: ${values}</p>`;
  }
  if (step.operation === "virtual_z") {
    return `<p class="hint phase-note">${TEXT.virtualZNote}</p>`;
  }
  return "";
}

/** A compact, localised description of the timing profile of a backend. */
function formatRangeUs(range) {
  if (!range) return "—";
  if (range.min === range.max) return "≈ " + formatUs(range.min);
  return `${formatUs(range.min)} – ${formatUs(range.max)}`;
}

function timingProfileText(backend) {
  const selected = timingProfileFor(backend);
  const profile = TIMING_PROFILES[selected.id] || TIMING_PROFILES.didactic;
  const name = TEXT.timingProfiles[profile.id] || profile.id;
  return `${name} (${TEXT.estimated}) · ${TEXT.singleQ} ${formatRangeUs(profile.singleQRangeUs)}` +
    ` · ${TEXT.twoQ} ${formatRangeUs(profile.twoQRangeUs)}`;
}

function trajectoryNoteHtml(step) {
  if (step.trajectory) {
    const samples = step.trajectory[0] ? step.trajectory[0].length : 0;
    return `<p class="hint trajectory-note">${TEXT.trajectoryNote(samples)}</p>`;
  }
  if (step.operation === "ms" || step.operation === "zz") {
    return `<p class="hint trajectory-note">${TEXT.trajectoryFallback}</p>`;
  }
  return "";
}

function stepSummaryHtml(step, operation, detail) {
  const details = phaseDetails(step);
  const profile = timingProfileFor(state.data.backend);
  let html = `<div class="op-line"><span class="op-badge op-${operation.kind}">${operation.name}</span></div>` +
    `<p class="op-detail">${detail}</p>` +
    `<table class="kv"><tr><td>${TEXT.targets}</td><td>` +
    step.targets.map((t) => `<span class="qchip">${qubitMath(t)}</span>`).join(" ") + "</td></tr>";
  html += phaseRowsHtml(details);
  if (typeof step.angle === "number") {
    html += `<tr><td>${TEXT.angle}</td><td>${step.angle.toFixed(4)}</td></tr>`;
  }
  const duration = stepDurationUs(step, profile);
  html += `<tr><td>${TEXT.duration}</td><td title="${profile.source}">${formatUs(duration)}</td></tr>`;
  html += `<tr><td>${TEXT.cumTime}</td><td>${formatUs(state.timing.cumulativeUs || 0)}</td></tr>`;
  html += `<tr><td>${TEXT.cumFidelity}</td><td>${step.cumulative_fidelity.toFixed(4)} %</td></tr>`;
  html += `<tr><td>${TEXT.cumCost}</td><td>$${step.cumulative_cost.toFixed(6)}</td></tr>`;
  html += "</table>";
  html += phaseNoteHtml(step, details);
  html += trajectoryNoteHtml(step);
  html += `<p class="hint timing-note">${TEXT.timingNote(timingProfileText(state.data.backend))}</p>`;
  return html;
}

function qubitRowHtml(q, step) {
  const qubit = state.qubits[q] || {};
  const idleUs = state.timing.idleUs && state.timing.idleUs[q] !== undefined
    ? state.timing.idleUs[q] : (qubit.idleUs || 0);
  const purity = qubit.purity !== undefined ? qubit.purity : 1;
  const crosstalk = qubit.crosstalk || 0;
  return `<tr><td>${qubitMath(q)}</td><td>${step.virtual_z[q].toFixed(2)}</td>` +
    `<td>${step.inactivity[q]} · ${formatUs(idleUs)}</td>` +
    `<td>${purity.toFixed(2)}</td><td>${step.fidelities[q].toFixed(2)}</td>` +
    `<td>${step.vibration[q].toFixed(3)}</td><td>${crosstalk.toFixed(3)}</td></tr>`;
}

function qubitsTableHtml(step, count) {
  let html = `<div class="qubits-scroll"><table class="qubits"><thead><tr><th></th><th>${TEXT.virtualZ}</th>` +
    `<th>${TEXT.inactivity}</th><th>${TEXT.purity}</th><th>${TEXT.fidelity}</th>` +
    `<th>${TEXT.vibration}</th><th>${TEXT.crosstalk}</th></tr></thead><tbody>`;
  for (let q = 0; q < count; q++) html += qubitRowHtml(q, step);
  return html + "</tbody></table></div>";
}

/** Show every field of the current step in the step-details panel. */
export function renderDetails(step) {
  const content = document.getElementById("detailsContent");
  if (!step) {
    content.innerHTML = `<p class="hint">${TEXT.initial}</p>`;
    return;
  }
  const { operation, detail } = operationInfo(step);
  const count = state.data.total_qubits;
  content.innerHTML = stepSummaryHtml(step, operation, detail) + qubitsTableHtml(step, count);
}

/** A readable model name: "basic_simulator" -> "Basic simulator". */
function prettyName(name) {
  const cleaned = String(name || "").trim().replace(/_/g, " ");
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Split the backend display name into the model and its species reference.
 *
 * A simulator reads "<name> -> iones (referencia <Aria|Forte>)"; a real machine
 * reads "IonQ Aria" and has no separate reference.
 */
function formatModel(backend) {
  const match = /^(.*?)\s*→\s*iones\s*\(referencia\s*(.*?)\)\s*$/.exec(backend || "");
  if (match) return { model: prettyName(match[1]), reference: match[2] };
  return { model: backend || "", reference: "" };
}

/** Fill the simulation details (model, reference, initial fidelity, size). */
export function updateSimulationDetails() {
  if (!state.data) return;
  const { model, reference } = formatModel(state.data.backend);
  document.getElementById("simModel").textContent = model;

  const referenceRow = document.getElementById("simRefRow");
  if (reference) {
    document.getElementById("simRef").textContent = reference;
    referenceRow.style.display = "";
  } else {
    referenceRow.style.display = "none";
  }

  const timing = document.getElementById("simTiming");
  if (timing) {
    const profile = timingProfileFor(state.data.backend);
    timing.textContent = timingProfileText(state.data.backend);
    timing.title = profile.source || "";
  }

  document.getElementById("simInitial").textContent = state.data.initial_fidelity + "%";
  document.getElementById("simQubits").textContent = String(state.data.total_qubits);
  document.getElementById("simSteps").textContent = String(state.data.steps.length);
}

/**
 * Refresh the label of the play button: *Pausa* while it plays, *Reiniciar*
 * when the simulation is over (it makes no sense to resume it), *Reanudar* in
 * the middle, and *Play* at the start.
 */
export function refreshPlayButton() {
  const button = document.getElementById("play");
  if (!button) return;
  if (state.playing) button.textContent = TEXT.pause;
  else if (state.data && state.stepIndex >= state.data.steps.length) button.textContent = TEXT.restart;
  else button.textContent = state.stepIndex > 0 ? TEXT.resume : TEXT.play;
}

// The word for the fidelity, in the language of the page (`<html lang>`).
const PAGE_LANG =
  (typeof document !== "undefined" && document.documentElement
    && document.documentElement.lang) || "es";
const ENGLISH = PAGE_LANG.toLowerCase().startsWith("en");
const FIDELITY_LABEL = ENGLISH ? "Fidelity" : "Fidelidad";
const PHASE_FORMULA = physicalPhaseMath();

// The texts of the panels, in the language of the page.
const TEXT = ENGLISH
  ? {
      guide: "Guide",
      tour: "Guided tour",
      tourObjective: "Objective",
      tourWatch: "What to watch",
      tourWhy: "Why these native gates",
      tourMilestones: "Milestones",
      tourPrediction: "Prediction",
      tourMeasure: "Measure final state",
      probabilities: "Probabilities",
      probabilitiesHint: `${probOneMath()} = probability of measuring 1 on each qubit.`,
      details: "Step details",
      zAxis: `z (${ketMath(0)} up)`,
      simulation: "Simulation details",
      model: "Model", reference: "Reference", initialFidelity: "Initial fidelity", qubits: "Qubits", steps: "Steps",
      timingProfile: "Timing profile", estimated: "estimate",
      timingProfiles: { didactic: "Didactic", ionq: "IonQ", quantinuum: "Quantinuum" },
      singleQ: "1Q", twoQ: "2Q",
      timingNote: (profile) => `Estimated duration from the ${profile}; not a machine calibration.`,
      measurementTitle: "Measurement", step: "Step", shots: "Shots",
      close: "Close", correction: "The probability is corrected with the fidelity",
      more: (n) => `… and ${n} more results.`, adjusted: "adjusted", measured: "measured",
      loadCircuit: "Load circuit", measure: "Measure",
      title: "QViz Trapped Ions",
      selectTitle: "Circuits generated in out/", fileTitle: "Circuit in OpenQASM 2 or 3",
      shotsTitle: "Number of shots", resetTitle: "Restart", prevTitle: "Previous step",
      timeScale: "Time", timeScaleTitle: "Animation speed",
      gateTimeTitle: "Estimated physical duration of the pulse",
      nextTitle: "Next step", zoomIn: "Zoom in", zoomOut: "Zoom out",
      detailsHint: `Choose a circuit from the list or load your own in OpenQASM (<code>.qasm</code>): the <i>Load circuit</i> button, or drop the file.`,
      legend: "drag: rotate · right click: move · wheel: zoom · WASD: move · space/Q: up/down",
      play: "Play", pause: "Pause", resume: "Resume", restart: "Restart", stepWord: "step",
      initial: `Initial state: every ion in ${ketMath(0)}.`,
      targets: "Target qubits",
      phases: "Logical phases (rad)", physicalPhases: "Physical laser phase (rad)",
      physicalPhaseHint: PHASE_FORMULA,
      virtualZNote: `VirtualZ is a software frame change: it fires no beam. Later gates use ${PHASE_FORMULA}.`,
      trajectoryNote: (n) => `Exact trajectory during the pulse: ${n} samples per qubit, uniform in pulse angle. The JSON <code>states</code> are only the post-step state.`,
      trajectoryFallback: "This step carries no <code>trajectory</code>: the viewer interpolates between the before and after states.",
      angle: "Angle (turns)",
      duration: "Estimated physical duration", cumTime: "Accumulated time",
      histogram: "Outcome histogram", threshold: "Detection threshold",
      fluorescence: "Dark / bright photons", confidence: "Confidence",
      detected: "detected", photons: "photons",
      cumFidelity: "Accumulated fidelity", cumCost: "Accumulated cost",
      virtualZ: "VirtualZ", inactivity: "Inact.", purity: "Purity",
      fidelity: "Fid.", vibration: "Vibr.", crosstalk: "X-talk",
      op1q: "single-qubit gate", op2q: "two-qubit entangling gate",
      opvz: "virtual phase rotation (software frame change; fires no laser)",
    }
  : {
      guide: "Guía",
      tour: "Recorrido guiado",
      tourObjective: "Objetivo",
      tourWatch: "Para mirar",
      tourWhy: "Por qué estas compuertas nativas",
      tourMilestones: "Hitos",
      tourPrediction: "Predicción",
      tourMeasure: "Medir el estado final",
      probabilities: "Probabilidades",
      probabilitiesHint: `${probOneMath()} = probabilidad de medir 1 en cada qubit.`,
      details: "Detalle del paso",
      zAxis: `z (${ketMath(0)} arriba)`,
      simulation: "Detalles de la simulación",
      model: "Modelo", reference: "Referencia", initialFidelity: "Fidelidad inicial", qubits: "Qubits", steps: "Pasos",
      timingProfile: "Perfil de tiempos", estimated: "estimado",
      timingProfiles: { didactic: "Didáctico", ionq: "IonQ", quantinuum: "Quantinuum" },
      singleQ: "1Q", twoQ: "2Q",
      timingNote: (profile) => `Duración estimada con el perfil ${profile}; no es una calibración de la máquina.`,
      measurementTitle: "Medición", step: "Paso", shots: "Shots",
      close: "Cerrar", correction: "La probabilidad se corrige con la fidelidad",
      more: (n) => `… y ${n} resultados más.`, adjusted: "ajustado", measured: "medido",
      loadCircuit: "Cargar circuito", measure: "Medir",
      title: "QViz Trapped Ions",
      selectTitle: "Circuitos generados en out/", fileTitle: "Circuito en OpenQASM 2 o 3",
      shotsTitle: "Número de shots", resetTitle: "Reiniciar", prevTitle: "Paso anterior",
      timeScale: "Tiempo", timeScaleTitle: "Velocidad de la animación",
      gateTimeTitle: "Duración física estimada del pulso",
      nextTitle: "Paso siguiente", zoomIn: "Acercar", zoomOut: "Alejar",
      detailsHint: `Elegí un circuito de la lista o cargá el tuyo en OpenQASM (<code>.qasm</code>): botón <i>Cargar circuito</i> o arrastrá el archivo.`,
      legend: "arrastrar: rotar · clic derecho: mover · rueda: zoom · WASD: mover · espacio/Q: subir/bajar",
      play: "Play", pause: "Pausa", resume: "Reanudar", restart: "Reiniciar", stepWord: "paso",
      initial: `Estado inicial: todos los iones en ${ketMath(0)}.`,
      targets: "Qubits objetivo",
      phases: "Fases lógicas (rad)", physicalPhases: "Fase física del láser (rad)",
      physicalPhaseHint: PHASE_FORMULA,
      virtualZNote: `VirtualZ es un cambio de marco por software: no dispara ningún haz. Las compuertas siguientes usan ${PHASE_FORMULA}.`,
      trajectoryNote: (n) => `Trayectoria exacta durante el pulso: ${n} muestras por qubit, uniformes en el ángulo del pulso. Los <code>states</code> del JSON son solo el estado al terminar el paso.`,
      trajectoryFallback: "Este paso no trae <code>trajectory</code>: el visor interpola entre el estado anterior y el posterior.",
      angle: "Ángulo (turnos)",
      duration: "Duración física estimada", cumTime: "Tiempo acumulado",
      histogram: "Histograma de resultados", threshold: "Umbral de detección",
      fluorescence: "Fotones oscuro / brillante", confidence: "Confianza",
      detected: "detectado", photons: "fotones",
      cumFidelity: "Fidelidad acumulada", cumCost: "Costo acumulado",
      virtualZ: "VirtualZ", inactivity: "Inact.", purity: "Pureza",
      fidelity: "Fidel.", vibration: "Vibr.", crosstalk: "Crosstalk",
      op1q: "compuerta de un qubit", op2q: "compuerta entrelazadora de dos qubits",
      opvz: "rotación virtual de fase (cambio de marco por software; no dispara láser)",
    };

function labelControl(id, label) {
  const node = document.getElementById(id);
  if (node) node.setAttribute("aria-label", label);
}

function translateNodes(selector, attribute, apply) {
  for (const node of document.querySelectorAll(selector)) {
    const value = TEXT[node.getAttribute(attribute)];
    if (value) apply(node, value);
  }
}

function initCollapsiblePanels() {
  for (const head of document.querySelectorAll(".panel-head")) {
    head.addEventListener("click", () => {
      const collapsed = head.nextElementSibling.classList.toggle("collapsed");
      head.setAttribute("aria-expanded", String(!collapsed));
    });
  }
}

/** Translate the panel titles and wire the collapse of each panel. */
export function initPanels() {
  labelControl("fileSelect", ENGLISH ? "Circuit" : "Circuito");
  labelControl("shots", ENGLISH ? "Shots" : "Disparos");
  labelControl("timeScale", ENGLISH ? "Time scale" : "Escala de tiempo");
  translateNodes("[data-i18n]", "data-i18n", (node, value) => { node.innerHTML = value; });
  translateNodes("[data-i18n-title]", "data-i18n-title", (node, value) => { node.title = value; });
  translateNodes("[data-i18n-aria]", "data-i18n-aria", (node, value) => {
    node.setAttribute("aria-label", value);
  });
  initCollapsiblePanels();
}

/** Say the current step to a screen reader: the gate, its qubits and the fidelity. */
export function announceStep(step) {
  const live = document.getElementById("stepLive");
  if (!live || !state.data) return;
  const total = state.data.steps.length;
  if (!step) {
    live.textContent = ENGLISH
      ? `Initial state, step 0 of ${total}.` : `Estado inicial, paso 0 de ${total}.`;
    return;
  }
  const operation = OPERATIONS[step.operation] ? OPERATIONS[step.operation].name : step.operation;
  const qubits = step.targets.map((target) => `q${target}`).join(", ");
  const fidelity = step.cumulative_fidelity.toFixed(2);
  live.textContent = ENGLISH
    ? `Step ${state.stepIndex} of ${total}: ${operation} on ${qubits}. Fidelity ${fidelity} %.`
    : `Paso ${state.stepIndex} de ${total}: ${operation} en ${qubits}. Fidelidad ${fidelity} %.`;
}

/**
 * Show the fidelity of the circuit: the accumulated fidelity of the step, a
 * bar and the total error (the fidelity that was lost). The bar is warm white
 * above 99 %, muted sand above 95 % and dull clay below; the error value takes
 * the same colour.
 */
function healthColor(clamped) {
  if (clamped >= 99) return "var(--ok)";
  if (clamped >= 95) return "var(--warn)";
  return "var(--bad)";
}

function updateFidelityLoss(step, clamped) {
  // What this step subtracted from the fidelity: the difference with the
  // previous step (or with the initial fidelity for the first step). It is
  // popped over the panel, like a damage number, when a gate is applied.
  const previous = state.stepIndex <= 1
    ? state.data.initial_fidelity
    : state.data.steps[state.stepIndex - 2].cumulative_fidelity;
  const loss = step ? Math.max(0, previous - clamped) : 0;
  if (step && loss > 0 && state.stepIndex > lastFidelityStep) {
    showFidelityLoss(loss);
  }
}

export function updateHealth(step) {
  if (!state.data) return;
  const value = step ? step.cumulative_fidelity : state.data.initial_fidelity;
  const clamped = Math.max(0, Math.min(100, value));
  const color = healthColor(clamped);

  document.getElementById("fidelityLabel").textContent = FIDELITY_LABEL;
  document.getElementById("healthValue").textContent = clamped.toFixed(2) + "%";
  document.getElementById("simCost").textContent =
    "$" + (step ? step.cumulative_cost.toFixed(6) : "0.000000");

  const fill = document.getElementById("healthFill");
  fill.style.width = clamped + "%";
  fill.style.background = color;

  const error = document.getElementById("fidelityErrorValue");
  error.textContent = (100 - clamped).toFixed(2) + "%";
  error.style.color = color;

  updateFidelityLoss(step, clamped);
  lastFidelityStep = state.stepIndex;
}

/** Pop the fidelity that this step subtracted, over the panel, like damage. */
function showFidelityLoss(loss) {
  const panel = document.getElementById("fidelity");
  const float = document.createElement("div");
  float.className = "fidelity-float";
  float.textContent = "\u2212" + loss.toFixed(2);
  panel.appendChild(float);
  float.addEventListener("animationend", () => {
    if (typeof float.remove === "function") float.remove();
    else if (typeof panel.removeChild === "function") panel.removeChild(float);
  });
}

export function closeMeasurement() {
  document.getElementById("measurePanel").classList.add("hidden");
  clearMeasurement();
}

/**
 * Measure the current step. The backend draws the outcomes from the statevector,
 * so the correlations of the entanglement are kept. The JSON only has marginal
 * probabilities, which cannot give them, so there is no other way to measure.
 */
function readShots() {
  const value = Number(document.getElementById("shots").value) || 1024;
  return Math.max(1, Math.min(100000, Math.round(value)));
}

function adjustedProbabilities(step, n) {
  const p1 = [];
  const fidelity = [];
  for (let q = 0; q < n; q++) {
    const base = step ? step.probabilities[q][1] : 0;
    const f = step ? step.fidelities[q] / 100 : 1;
    p1.push(0.5 + (base - 0.5) * f);
    fidelity.push(f);
  }
  return { p1, fidelity };
}

function measurementError(error) {
  return (ENGLISH ? "Could not measure: " : "No se pudo medir: ") + error.message;
}

export async function runMeasurement() {
  if (!state.data) return;
  const shots = readShots();
  const n = state.data.total_qubits;
  const step = state.stepIndex === 0 ? null : state.data.steps[state.stepIndex - 1];
  const { p1, fidelity } = adjustedProbabilities(step, n);

  const at = state.stepIndex;
  const measured = state.data;
  let sorted;
  try {
    sorted = await sampleStep(state.data, at, shots);
  } catch (error) {
    setError(measurementError(error));
    return;
  }
  // The user may have moved to another step or file while the backend worked.
  if (at !== state.stepIndex || measured !== state.data) return;
  setError("");

  // The full sampled distribution feeds the histogram, the photon/threshold
  // model and the 3D animation (not just the single most likely bitstring).
  const stats = summarizeMeasurement(sorted, shots, fidelity);
  startMeasurement(stats.outcome, stats);
  playMeasureSound(stats.outcome);

  renderMeasurement(stats, p1, n, at);
}

function renderMeasurement(stats, p1, n, step) {
  const top = stats.histogram.slice(0, 15);
  const maxCount = Math.max(1, ...stats.histogram.map((bin) => bin.count));
  const rows = top
    .map(({ bits, count, probability }) => {
      const percentage = 100 * probability;
      // Scale the bar to the most frequent outcome so rare bins stay visible,
      // and print the probability in the label.
      const barWidth = (100 * count) / maxCount;
      return (
        `<div class="measure-row"><span class="bits">${bits}</span>` +
        `<div class="bar"><span style="width:${barWidth.toFixed(1)}%"></span></div>` +
        `<span class="pct">${percentage.toFixed(1)}%</span></div>`
      );
    })
    .join("");

  const qubitRows = [];
  for (let q = 0; q < n; q++) {
    const item = stats.detection[q];
    const measured = item.pMeasured;
    qubitRows.push(
      `<tr><td>${qubitMath(q)}</td><td>${probOneMath()} ${TEXT.adjusted} ${p1[q].toFixed(3)} · ` +
      `${TEXT.measured} ${measured.toFixed(3)} · ${TEXT.detected} ${item.outcome} ` +
      `(${(100 * item.confidence).toFixed(0)}%, ${item.photons.toFixed(1)} ${TEXT.photons}) · ` +
      `fid ${(100 * item.fidelity).toFixed(2)}%</td></tr>`
    );
  }

  document.getElementById("measurePanel").innerHTML =
    `<button class="close" id="measureClose">${TEXT.close}</button>` +
    `<h2>${TEXT.measurementTitle}</h2>` +
    `<div class="measure-meta">` +
    `<div class="measure-stat"><span>${TEXT.step}</span><b>${step} / ${state.data.steps.length}</b></div>` +
    `<div class="measure-stat"><span>${TEXT.shots}</span><b>${stats.shots}</b></div>` +
    `<div class="measure-stat"><span>${TEXT.confidence}</span><b>${(100 * stats.meanConfidence).toFixed(0)}%</b></div>` +
    `</div>` +
    `<p class="hint">${TEXT.correction}: ${probCorrectionMath()}.</p>` +
    `<div class="measure-section-title">${TEXT.histogram}</div>` +
    `<div class="measure-histogram">${rows}</div>` +
    (stats.histogram.length > top.length
      ? `<p class="hint">${TEXT.more(stats.histogram.length - top.length)}</p>`
      : "") +
    `<div class="measure-threshold">` +
    `<div class="measure-stat"><span>${TEXT.threshold}</span><b>${PHOTON_THRESHOLD}</b></div>` +
    `<div class="measure-stat"><span>${TEXT.fluorescence}</span><b>${DARK_PHOTONS} / ${BRIGHT_PHOTONS}</b></div>` +
    `</div>` +
    `<hr /><table>${qubitRows.join("")}</table>`;

  document.getElementById("measurePanel").classList.remove("hidden");
  document.getElementById("measureClose").addEventListener("click", closeMeasurement);
}
