// The controls of the viewer: the buttons, the slider, and the loading of a
// circuit file (OpenQASM) with the button or by dropping it.

import { PLAY_INTERVAL_MS, PLAY_MARGIN_MS } from "./config.js";
import { state } from "./state.js";
import { reportError, t } from "./utils.js";
import { loadCircuitFile, loadFile, updateStep } from "./data.js";
import { initTourPanel } from "./lesson.js";
import { refreshPlayButton, runMeasurement } from "./panels.js";
import { stopGateSounds } from "./sound.js";
import { initTimeline } from "./timeline.js";
import { setTimeScale } from "./timing.js";

// The wait before the next step: the base interval, or the laser pulse of the
// current step (plus a margin) when the gate fires one, so a long MS or ZZ
// pulse is not cut in the middle.
function playDelay() {
  return Math.max(PLAY_INTERVAL_MS, state.pulseMs + PLAY_MARGIN_MS);
}

function schedulePlay() {
  state.playTimer = setTimeout(() => {
    if (!state.playing) return;
    if (state.stepIndex >= state.data.steps.length) {
      stopPlay();
      return;
    }
    updateStep(state.stepIndex + 1);
    schedulePlay();
  }, playDelay());
}

function startPlay() {
  if (!state.data) return;
  state.playing = true;
  refreshPlayButton();
  schedulePlay();
}

function stopPlay() {
  state.playing = false;
  refreshPlayButton();
  clearTimeout(state.playTimer);
}

/** True when the last step has been reached, so nothing is left to resume. */
function isFinished() {
  return Boolean(state.data) && state.stepIndex >= state.data.steps.length;
}

function readFile(file) {
  if (!file) return;
  stopPlay();
  loadCircuitFile(file);
}

/** True when the focus is in a field that uses the arrow keys itself. */
function isEditing() {
  const tag = document.activeElement && document.activeElement.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
}

function setControlText() {
  const slider = document.getElementById("slider");
  slider.setAttribute("aria-label", t("Paso", "Step"));
  document.getElementById("reset").title = t("Reiniciar", "Restart");
  document.getElementById("prev").title = t("Paso anterior", "Previous step");
  document.getElementById("next").title = t("Paso siguiente", "Next step");
  document.getElementById("stepLabel").textContent = `${t("paso", "step")} 0 / 0`;
}

function moveToStep(step) {
  stopPlay();
  updateStep(step);
}

function onKeyDown(event) {
  if (!state.data || isEditing() || event.ctrlKey || event.altKey || event.metaKey) return;
  const last = state.data.steps.length;
  const target = {
    ArrowLeft: state.stepIndex - 1,
    ArrowRight: state.stepIndex + 1,
    Home: 0,
    End: last,
  }[event.key];
  if (target === undefined) return;
  event.preventDefault();
  moveToStep(target);
}

function initKeyboardAndTimeline() {
  initTimeline(moveToStep);
  document.addEventListener("keydown", onKeyDown);
}

// A pointer click must not leave a button focused: pressing Space after a
// click should move the camera instead of pressing the button again. Keyboard
// focus (Tab, then Enter or Space) keeps working because its click has no detail.
function initPointerFocus() {
  document.addEventListener("click", (event) => {
    if (event.detail === 0) return;
    const target = event.target.closest && event.target.closest("button, summary, a");
    if (target) target.blur();
  });
}

function initFileInputs() {
  document.getElementById("file").addEventListener("change", (event) => {
    readFile(event.target.files[0]);
    event.target.value = "";
  });
  document.getElementById("fileSelect").addEventListener("change", (event) => {
    stopPlay();
    loadFile(event.target.value).catch(reportError);
  });
}

function initTransportButtons() {
  document.getElementById("prev").addEventListener("click", () => moveToStep(state.stepIndex - 1));
  document.getElementById("next").addEventListener("click", () => moveToStep(state.stepIndex + 1));
  document.getElementById("play").addEventListener("click", () => {
    if (state.playing) {
      stopPlay();
    } else if (isFinished()) {
      updateStep(0);
      startPlay();
    } else {
      startPlay();
    }
  });
  document.getElementById("reset").addEventListener("click", () => moveToStep(0));
  document.getElementById("slider").addEventListener("input", (event) => {
    moveToStep(Number(event.target.value));
  });
  // Measuring stops the simulation: the circuit is read at the step on screen.
  document.getElementById("measure").addEventListener("click", () => {
    stopPlay();
    stopGateSounds();
    runMeasurement();
  });
}

function initShotsField() {
  // The `-` and `+` of the shots field, so the native number spinner is not used.
  const shots = document.getElementById("shots");
  const bumpShots = (delta) => {
    const min = Number(shots.min) || 1;
    const max = Number(shots.max) || 100000;
    shots.value = String(Math.max(min, Math.min(max, (Number(shots.value) || 0) + delta)));
  };
  document.getElementById("shotsUp").addEventListener("click", () => bumpShots(1));
  document.getElementById("shotsDown").addEventListener("click", () => bumpShots(-1));
}

function initTimeScaleField() {
  // Playback speed of the gate animation. It scales the pulse and the time bar
  // without changing the physical duration shown in the step panel.
  const timeScale = document.getElementById("timeScale");
  if (!timeScale) return;
  timeScale.value = String(state.timing.scale || 1);
  timeScale.addEventListener("change", () => {
    const applied = setTimeScale(timeScale.value);
    timeScale.value = String(applied);
    if (state.data && state.timing.active) {
      state.timing.start = performance.now();
    }
  });
}

function initDropZone() {
  document.addEventListener("dragover", (event) => {
    event.preventDefault();
    document.body.classList.add("drop");
  });
  document.addEventListener("dragleave", () => document.body.classList.remove("drop"));
  document.addEventListener("drop", (event) => {
    event.preventDefault();
    document.body.classList.remove("drop");
    readFile(event.dataTransfer.files[0]);
  });
}

export function initControls() {
  setControlText();
  initKeyboardAndTimeline();
  initPointerFocus();
  initTourPanel(moveToStep);
  initFileInputs();
  initTransportButtons();
  initShotsField();
  initTimeScaleField();
  initDropZone();
}
