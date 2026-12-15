// Physical timing of the steps: gate durations in microseconds, the cumulative
// time of the circuit, the idle time of every ion and the time bar of the
// current pulse. The JSON does not carry durations, so they come from the
// didactic table in `config.js`; this module only maps those numbers to the
// interface and to the animation.

import { gateDurationUs, TIME_SCALES, timingProfileFor } from "./config.js";
import { state } from "./state.js";

/** Estimated physical duration of one step in microseconds (0 for a VirtualZ). */
export function stepDurationUs(step, backend = null) {
  if (!step) return 0;
  return gateDurationUs(step.operation, step.angle, backend);
}

/**
 * The cumulative physical time (us) of the first `stepIndex` steps of the
 * circuit. The current step is `steps[stepIndex - 1]`, so passing the displayed
 * step index includes it, which is what the panels show as the accumulated
 * time.
 */
export function cumulativeUs(data, stepIndex) {
  if (!data || !data.steps) return 0;
  const profile = timingProfileFor(data.backend);
  let total = 0;
  for (let i = 0; i < stepIndex && i < data.steps.length; i++) {
    total += stepDurationUs(data.steps[i], profile);
  }
  return total;
}

/**
 * The physical time (us) that one ion has spent idle over the first
 * `stepCount` steps: every step whose targets did not include the ion.
 * VirtualZ steps take no time.
 */
export function idleUsThroughStep(data, stepCount, qubit) {
  if (!data || !data.steps) return 0;
  const profile = timingProfileFor(data.backend);
  let total = 0;
  for (let i = 0; i < stepCount && i < data.steps.length; i++) {
    const step = data.steps[i];
    if (!step.targets.includes(qubit)) total += stepDurationUs(step, profile);
  }
  return total;
}

/** Format microseconds with a compact, readable unit. */
export function formatUs(us) {
  if (!Number.isFinite(us) || us <= 0) return "0 µs";
  if (us >= 1000) return (us / 1000).toFixed(2) + " ms";
  return (Math.round(us * 100) / 100).toFixed(us < 10 ? 1 : 0) + " µs";
}

/** Format the physical time of the current pulse for the playback bar. */
function pulseStatus(time) {
  const timing = state.timing || {
    durationUs: 0, visualMs: 0, start: 0, active: false, scale: 1,
  };
  const durationMs = timing.visualMs || 0;
  if (!timing.active || durationMs <= 0) {
    return { fraction: 0, elapsedUs: 0, label: formatUs(timing.durationUs) };
  }
  const elapsed = Math.max(0, time - timing.start);
  const fraction = Math.min(1, elapsed / durationMs);
  const elapsedUs = Math.min(timing.durationUs, timing.durationUs * fraction);
  return {
    fraction,
    elapsedUs,
    label: formatUs(elapsedUs) + " / " + formatUs(timing.durationUs),
  };
}

/** Update the small gate-time bar in the playback strip. */
export function updateTimeBar(time) {
  if (typeof document === "undefined") return;
  const fill = document.getElementById("gateTimeFill");
  const label = document.getElementById("gateTimeLabel");
  if (!fill || !label) return;
  const status = pulseStatus(time);
  fill.style.width = (100 * status.fraction).toFixed(1) + "%";
  label.textContent = status.label;
}

/** Apply a playback speed to the timing state and to the stored choice. */
export function setTimeScale(value) {
  const numeric = Number(value);
  const scale = TIME_SCALES.includes(numeric) ? numeric : 1;
  if (state.timing) state.timing.scale = scale;
  return scale;
}
