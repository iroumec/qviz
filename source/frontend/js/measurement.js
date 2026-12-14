// The measurement animation: state-dependent fluorescence.
//
// A broad horizontal readout beam floods the whole chain (the horizontal layer
// does the illumination). An ion in |1> scatters photons and glows; an ion in
// |0> is off resonance and stays dark. The photons are collected by the readout
// objective on an axis perpendicular to the chain, and a |0> or |1> badge is
// shown above every ion once the measurement resolves. The individual vertical
// lasers are not fired.

import * as THREE from "three";
import { state } from "./state.js";
import { ket } from "./utils.js";
import { INTRO_MS, READOUT_DISTANCE, SPACING } from "./config.js";

const READOUT_COLOR = 0xe8e5de;
const GATE_BEAM_COLOR = 0xd9d6cf;
const ONE_COLOR = "#f4f1ea";
const ZERO_COLOR = "#77787b";
const FLARE_SCALE = 3.4;
const BADGE_Y = 1.9;
const MAX_PARTICLES = 240;

// Didactic fluorescence model for the detection threshold. A bright (|1>) ion
// scatters about BRIGHT_PHOTONS photons per readout window and a dark (|0>) ion
// about DARK_PHOTONS; a threshold of PHOTON_THRESHOLD separates the two. The
// numbers make the threshold visible in the panel; they are not a calibration.
export const BRIGHT_PHOTONS = 48;
export const DARK_PHOTONS = 2;
export const PHOTON_THRESHOLD = 25;

// The four phases, in milliseconds.
const BEAM_UP = 200;
const GLOW_UP = 450;
const STREAM_START = 450;
const STREAM_END = 1000;
const FADE_START = 1000;
const FADE_END = 1300;
const BADGE_START = 1100;
const END = 1400;

/** A soft radial glow, for the fluorescence flares and the photons. */
function radialTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.35, "rgba(255, 255, 255, 0.55)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/** A text sprite texture, for the |0> and |1> badges. */
function textTexture(text, color) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  context.fillStyle = color;
  context.font = "bold 46px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 64, 34);
  return new THREE.CanvasTexture(canvas);
}

/** A ramp from 0 to 1 between a and b. */
function ramp(t, a, b) {
  return Math.max(0, Math.min(1, (t - a) / (b - a)));
}

/**
 * Turn the sampled shot table (`[[bitstring, count], ...]`) into statistics for
 * the panel and the 3D animation.
 *
 * The result keeps every outcome as a histogram bin, the measured p(|1>) of
 * every ion, a mean fluorescence photon count derived from it, the detection
 * threshold and the binary outcome that crosses it, and a confidence in [0, 1]
 * that measures how far the mean is from the threshold. `fidelities` are the
 * per-qubit readout fidelities as fractions (0-1).
 */
export function summarizeMeasurement(sorted, shots, fidelities) {
  const n = Array.isArray(fidelities) && fidelities.length
    ? fidelities.length
    : sorted.length ? sorted[0][0].length : 0;
  const ones = new Array(n).fill(0);
  let total = 0;
  for (const [bits, count] of sorted) {
    total += count;
    for (let q = 0; q < n; q++) {
      if (bits[n - 1 - q] === "1") ones[q] += count;
    }
  }
  const denominator = Math.max(1, total || shots || 1);
  const pMeasured = ones.map((count) => count / denominator);
  const detection = [];
  for (let q = 0; q < n; q++) {
    const p = pMeasured[q];
    const photons = DARK_PHOTONS + (BRIGHT_PHOTONS - DARK_PHOTONS) * p;
    const outcome = photons >= PHOTON_THRESHOLD ? 1 : 0;
    const halfRange = (BRIGHT_PHOTONS - DARK_PHOTONS) / 2;
    const confidence = Math.max(0, Math.min(1, Math.abs(photons - PHOTON_THRESHOLD) / halfRange));
    const fidelity = Array.isArray(fidelities) && fidelities[q] !== undefined
      ? fidelities[q] : 1;
    detection.push({
      ones: ones[q], pMeasured: p, photons, threshold: PHOTON_THRESHOLD,
      outcome, confidence, fidelity,
    });
  }
  const histogram = sorted.map(([bits, count]) => ({
    bits, count, probability: count / denominator,
  }));
  const percentile = (prob) => {
    let running = 0;
    for (const bin of histogram) {
      running += bin.probability;
      if (running >= prob - 1e-12) return bin.bits;
    }
    return histogram.length ? histogram[0].bits : "0".repeat(n);
  };
  const outcome = detection.map((item) => item.outcome);
  const meanConfidence = detection.length
    ? detection.reduce((sum, item) => sum + item.confidence, 0) / detection.length
    : 0;
  return {
    n, shots: denominator, ones, pMeasured, detection, histogram,
    outcome, meanConfidence,
    // Median / 95 % representative bitstrings are useful summaries of a sampled
    // distribution when no single outcome dominates.
    medianBits: percentile(0.5),
    highBits: percentile(0.95),
  };
}

/** Build the flares, the photon stream and the badges, one set for the chain. */
export function createMeasurement(n) {
  const group = new THREE.Group();
  const glow = radialTexture();

  const flares = [];
  const badges = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * SPACING;

    const flare = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color: READOUT_COLOR, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    }));
    flare.position.set(x, 0, 0);
    flare.scale.setScalar(FLARE_SCALE);
    group.add(flare);
    flares.push(flare);

    const badge = new THREE.Sprite(new THREE.SpriteMaterial({
      map: null, transparent: true, opacity: 0, depthTest: false,
    }));
    badge.position.set(x, BADGE_Y, 0);
    badge.scale.set(1.1, 0.55, 1);
    group.add(badge);
    badges.push(badge);
  }

  const positions = new Float32Array(MAX_PARTICLES * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const particles = new THREE.Points(geometry, new THREE.PointsMaterial({
    map: glow, color: READOUT_COLOR, size: 0.35, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  particles.frustumCulled = false;
  group.add(particles);

  state.three.measure = {
    flares, badges, particles,
    texOne: textTexture(ket(1), ONE_COLOR),
    texZero: textTexture(ket(0), ZERO_COLOR),
    assign: [],
  };
  return group;
}

/**
 * Start the animation for one measurement outcome (0 or 1 per ion).
 *
 * The photons are spread over the ions that are in |1>, and each is given a
 * phase and a small offset so the stream converges on the readout objective.
 */
export function startMeasurement(outcome, stats = null) {
  const data = state.three.measure;
  if (!data) return;
  const detection = stats && stats.detection ? stats.detection : null;
  state.measure = {
    active: true, start: performance.now(), outcome, showBadges: true,
    detection: detection ? detection.map((item) => item.confidence) : outcome.map(() => 1),
    stats,
  };

  // Distribute the photons over the ions with a weight equal to the measured
  // fluorescence rate (the sampled p(|1>) when it is available), so a partially
  // bright ion emits fewer photons than a fully bright one.
  const weights = [];
  for (let i = 0; i < outcome.length; i++) {
    const weight = detection ? detection[i].pMeasured : (outcome[i] ? 1 : 0);
    if (weight > 0.001) weights.push({ ion: i, weight });
  }
  const totalWeight = weights.reduce((sum, item) => sum + item.weight, 0);
  data.assign = [];
  for (let p = 0; p < MAX_PARTICLES; p++) {
    if (weights.length === 0 || totalWeight <= 0) {
      data.assign.push(null);
      continue;
    }
    // Deterministic weighted round-robin, so the particle stream is stable and
    // matches the sampled distribution without flicker.
    let cursor = ((p + 0.5) / MAX_PARTICLES) * totalWeight;
    let chosen = weights[weights.length - 1].ion;
    for (const item of weights) {
      cursor -= item.weight;
      if (cursor <= 0) {
        chosen = item.ion;
        break;
      }
    }
    data.assign.push({
      ion: chosen,
      phase: Math.random(),
      offsetY: (Math.random() - 0.5) * 1.6,
      offsetX: (Math.random() - 0.5) * 1.6,
    });
  }

  for (let i = 0; i < data.badges.length; i++) {
    data.badges[i].material.map = outcome[i] ? data.texOne : data.texZero;
    data.badges[i].material.needsUpdate = true;
  }
}

/** Hide the measurement animation and the badges (a step change). */
export function clearMeasurement() {
  state.measure = {
    active: false, start: 0, outcome: [], detection: [], showBadges: false, stats: null,
  };
  state.optics.beam = 0;
}

/** Advance the animation. Called from the render loop. */
export function updateMeasurement(time) {
  const data = state.three.measure;
  if (!data) return;
  const measure = state.measure;
  const t = measure.active ? time - measure.start : Infinity;

  // At the start of the simulation the ions are prepared: a single flash over
  // all of them, synchronized with the global beam emitted by the intro.
  if (state.intro && state.intro.active && !measure.active) {
    const elapsed = time - state.intro.start;
    const envelope = elapsed < INTRO_MS ? Math.sin(Math.PI * (elapsed / INTRO_MS)) : 0;
    for (const flare of data.flares) {
      flare.material.color.setHex(GATE_BEAM_COLOR);
      flare.material.opacity = envelope * 0.6;
    }
    return;
  }

  // Phase 1 and 4: the readout beam floods, then fades. The measurement drives
  // the global beam of the horizontal layer while it runs, and exposes its
  // envelope so the shutter and the collection cone follow it.
  const beam = measure.active
    ? ramp(t, 0, BEAM_UP) * (1 - ramp(t, FADE_START, FADE_END))
    : 0;
  state.optics.beam = beam;
  const layer = state.three.horizontal;
  if (layer) {
    layer.beam.material.opacity = 0.8 * beam * state.view.sheetGain;
    layer.beam.material.color.setHex(beam > 0 ? READOUT_COLOR : GATE_BEAM_COLOR);
  }

  // Phase 2: the ions glow in proportion to their measured fluorescence (the
  // sampled p(|1>) when available), with a small flicker; a |0> ion with a
  // significant dark/bright overlap still shows a faint flare.
  const glow = ramp(t, BEAM_UP, GLOW_UP) * (1 - ramp(t, FADE_START, FADE_END));
  const stats = measure.stats;
  for (let i = 0; i < data.flares.length; i++) {
    const detection = stats && stats.detection ? stats.detection[i] : null;
    const one = measure.outcome[i];
    const flicker = 0.85 + 0.15 * Math.sin(time * 0.02 + i);
    const fraction = detection ? detection.pMeasured : (one ? 1 : 0);
    const intensity = one ? (0.35 + 0.65 * fraction) : (0.4 * fraction);
    data.flares[i].material.color.setHex(READOUT_COLOR);
    data.flares[i].material.opacity = glow * flicker * intensity;
  }

  // Phase 3: photons stream from the |1> ions to the readout objective.
  const stream = ramp(t, STREAM_START, STREAM_START + 100) * (1 - ramp(t, STREAM_END - 50, STREAM_END + 100));
  const positions = data.particles.geometry.attributes.position;
  if (stream <= 0) {
    data.particles.material.opacity = 0;
  } else {
    const lensZ = -(READOUT_DISTANCE - 0.7);
    for (let p = 0; p < MAX_PARTICLES; p++) {
      const a = data.assign[p];
      if (!a) {
        positions.setXYZ(p, 0, 0, 0);
        continue;
      }
      const progress = ((time - measure.start - STREAM_START) / 700 + a.phase) % 1;
      const ionX = state.qubits[a.ion].x;
      const remaining = 1 - progress;
      positions.setXYZ(
        p,
        ionX * remaining + a.offsetX * remaining,
        a.offsetY * remaining,
        lensZ * progress
      );
    }
    positions.needsUpdate = true;
    data.particles.material.opacity = stream * 0.9;
  }

  // Phase 4: the state badges appear and stay.
  const badge = measure.showBadges ? ramp(t, BADGE_START, FADE_END) : 0;
  for (const sprite of data.badges) sprite.material.opacity = badge;

  if (measure.active && t > END) measure.active = false;
}
