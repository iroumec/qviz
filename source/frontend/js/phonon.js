// The phonon bus and the axial normal-mode motion of a two-qubit gate (MS or ZZ).
//
// The two ions do not talk with light: the whole chain is one elastic spring, so
// the bus is a horizontal energy tube that joins the two targets and passes
// through the ions in between. While the pulse runs, the chain oscillates along
// X in a standing-wave normal mode (the targets move most, intermediate ions
// follow with the mode's sign), with a smaller vertical jiggle as a secondary
// cue. Once the pulse ends, the two targets keep a halo that pulses in step, to
// show the entanglement.

import * as THREE from "three";
import { state } from "./state.js";
import { markPart } from "./components.js";
import { pulseIntensity } from "./laser.js";
import {
  BUS_OPACITY,
  BUS_RADIUS,
  JIGGLE_FAINT,
  JIGGLE_STRONG,
  LASER_ENTANGLER_COLOR,
  PHONON_MODE_AMPLITUDE,
  PHONON_MODE_SPEED,
} from "./config.js";

const dummy = new THREE.Object3D();

/**
 * The standing-wave shape of axial normal mode ``mode`` (1..count) for a chain
 * of ``count`` ions, normalised to a maximum of 1. The ends of the chain move
 * more in the low modes and every mode has its own nodes.
 */
function normalModeShape(count, mode) {
  const shape = new Array(count);
  let peak = 0;
  for (let i = 0; i < count; i++) {
    const value = Math.sin(((i + 1) * Math.PI * mode) / (count + 1));
    shape[i] = value;
    peak = Math.max(peak, Math.abs(value));
  }
  if (peak > 0) for (let i = 0; i < count; i++) shape[i] /= peak;
  return shape;
}

/**
 * The normal mode that couples the two targets most strongly: the mode whose
 * shape has the largest product of amplitudes at both target positions. Ties
 * prefer the lower-frequency (lower-order) mode.
 */
function chooseNormalMode(targets, count) {
  if (count < 2 || !targets || targets.length < 2) return 1;
  let best = 1;
  let bestScore = -Infinity;
  for (let mode = 1; mode <= count; mode++) {
    const shape = normalModeShape(count, mode);
    const score = Math.abs(shape[targets[0]] * shape[targets[1]]);
    if (score > bestScore + 1e-6) {
      bestScore = score;
      best = mode;
    }
  }
  return best;
}

/** Build the bus mesh, or null when the host did not provide its shaders. */
export function createPhononBus() {
  if (!state.shaders.busVert || !state.shaders.busFrag) return null;

  // A unit cylinder along X: the caller scales it to the distance between the
  // two ions, so one mesh serves every pair.
  const geometry = new THREE.CylinderGeometry(BUS_RADIUS, BUS_RADIUS, 1, 20, 1, true);
  geometry.rotateZ(Math.PI / 2);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      iTime: { value: 0 },
      uColor: { value: new THREE.Color(...LASER_ENTANGLER_COLOR) },
      uOpacity: { value: 0 },
    },
    vertexShader: state.shaders.busVert,
    fragmentShader: state.shaders.busFrag,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return markPart(mesh, "bus");
}

function updateBus(bus, qubits, gate, time, intensity, running) {
  if (!bus) return;
  if (!running) {
    bus.visible = false;
    return;
  }
  const first = qubits[gate.targets[0]];
  const second = qubits[gate.targets[1]];
  bus.visible = true;
  bus.position.set((first.x + second.x) / 2, 0, 0);
  bus.scale.x = Math.abs(second.x - first.x);
  bus.material.uniforms.iTime.value = time * 0.001;
  bus.material.uniforms.uOpacity.value = intensity * BUS_OPACITY;
}

function normalModeFor(running, gate, count) {
  if (!running) return null;
  const mode = chooseNormalMode(gate.targets, count);
  gate.mode = mode;
  return normalModeShape(count, mode);
}

function ionOffset(i, gate, shape, time, intensity, low, high) {
  if (!state.view.jiggle || state.view.reducedMotion) return null;
  if (i < low || i > high) return null;
  const strong = i === gate.targets[0] || i === gate.targets[1];
  // Axial normal-mode standing wave along the chain. A slight transverse
  // component keeps the two target ions readable when they are at a node.
  const fallback = strong ? JIGGLE_STRONG : JIGGLE_FAINT;
  const amplitude = (shape ? PHONON_MODE_AMPLITUDE * shape[i] : fallback) * intensity;
  const phase = time * PHONON_MODE_SPEED;
  return {
    x: amplitude * Math.sin(phase),
    y: (strong ? 0.04 : 0) * JIGGLE_FAINT * Math.sin(phase * 1.7 + i * 0.4),
  };
}

function updateChainMatrices(time, gate, qubits, shape, low, high, intensity, running) {
  const entangled = state.three.entangledAttribute;
  for (let i = 0; i < qubits.length; i++) {
    const qubit = qubits[i];
    const offset = ionOffset(i, gate, shape, time, intensity, low, high);
    const x = qubit.x + (offset ? offset.x : 0);
    const y = offset ? offset.y : 0;
    dummy.position.set(x, y, 0);
    dummy.updateMatrix();
    state.three.instMesh.setMatrixAt(i, dummy.matrix);
    if (entangled) {
      entangled.array[i] = qubit.entangled && !running ? 1 : 0;
    }
  }
  state.three.instMesh.instanceMatrix.needsUpdate = true;
  if (entangled) entangled.needsUpdate = true;
}

/**
 * Update the bus, the jiggle and the synchronized halo for this frame.
 *
 * It is called from the render loop. When no two-qubit gate is running, it
 * still writes the ion matrices (with no offset) and the halo flags, so the
 * chain returns to rest.
 */
export function updatePhonon(time) {
  const { gate, qubits, three } = state;
  const twoIons = gate.targets.length === 2;
  const intensity = twoIons ? pulseIntensity(gate.start, gate.end, time) : 0;
  const running = intensity > 0;

  updateBus(three.busMesh, qubits, gate, time, intensity, running);

  const low = running ? Math.min(gate.targets[0], gate.targets[1]) : 0;
  const high = running ? Math.max(gate.targets[0], gate.targets[1]) : -1;
  const shape = normalModeFor(running, gate, qubits.length);
  updateChainMatrices(time, gate, qubits, shape, low, high, intensity, running);
}
