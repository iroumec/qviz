// The phase and axis cues of single-qubit gates and VirtualZ rotations.
//
// A native GPI(phase) or GPI2(phase) rotates the qubit about the equatorial
// axis at angle `phase`; the viewer draws that logical axis through the Bloch
// sphere while the gate runs, because the JSON `states` live in that same
// logical frame. The physical laser phase shown in the step panel is
// `phi_physical = phi_logical - virtual_z[q]`. VirtualZ changes the reference
// phase without a laser (software frame change), so it is shown as a rotating
// marker around the vertical axis on the target ion. The cues are schematic:
// they expose the phase that the JSON already carries in `phases` and
// `virtual_z`.

import * as THREE from "three";
import { state } from "./state.js";
import {
  PHASE_CUE_OPACITY,
  PHASE_CUE_RADIUS,
  VIRTUAL_Z_RADIUS,
} from "./config.js";

const CUE_COLOR = 0xe6e2d9;
const VIRTUAL_Z_COLOR = 0xd7c6a6;
const FOCUS_COLOR = 0xffffff;

/** A thin bar along the equatorial axis at `phase` (radians, Bloch frame). */
function makePhaseAxis() {
  const geometry = new THREE.CylinderGeometry(0.025, 0.025, 2 * PHASE_CUE_RADIUS, 6);
  geometry.rotateZ(Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: CUE_COLOR, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** A small arrow tip at one end of the axis, to make its direction readable. */
function makeAxisTip() {
  const geometry = new THREE.ConeGeometry(0.09, 0.22, 8);
  geometry.rotateZ(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: CUE_COLOR, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.x = PHASE_CUE_RADIUS;
  mesh.frustumCulled = false;
  return mesh;
}

/** A soft focus spot just below the addressing head, at the ion. */
function makeFocusSpot() {
  const material = new THREE.MeshBasicMaterial({
    color: FOCUS_COLOR, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), material);
  mesh.frustumCulled = false;
  return mesh;
}

/** A ring in the equatorial plane with a marker block at the current phase. */
function makeVirtualZMarker() {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(VIRTUAL_Z_RADIUS, 0.018, 8, 48),
    new THREE.MeshBasicMaterial({
      color: VIRTUAL_Z_COLOR, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.frustumCulled = false;
  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.08, 0.08),
    ring.material.clone()
  );
  marker.position.x = VIRTUAL_Z_RADIUS;
  marker.frustumCulled = false;
  const group = new THREE.Group();
  group.add(ring, marker);
  group.frustumCulled = false;
  return { group, ring, marker };
}

/** Build one phase cue per ion. `null` if three has not been initialized. */
export function createPhaseCues(n) {
  const group = new THREE.Group();
  const cues = [];
  for (let i = 0; i < n; i++) {
    const holder = new THREE.Group();
    const axis = makePhaseAxis();
    axis.add(makeAxisTip());
    const focus = makeFocusSpot();
    const virtual = makeVirtualZMarker();
    holder.add(axis, focus, virtual.group);
    holder.frustumCulled = false;
    group.add(holder);
    cues.push({
      holder, axis, focus,
      virtualRing: virtual.ring, virtualMarker: virtual.marker,
      x: state.qubits[i] ? state.qubits[i].x : 0,
      phase: 0,
    });
  }
  state.three.phaseCues = cues;
  return group;
}

/** Convert a Bloch equatorial angle to the scene plane (x, z, -y). */
function axisAngle(phase) {
  // A rotation of the cue around +Y moves its +X tip to (cos phi, 0, -sin phi),
  // which is the scene image of the Bloch axis (cos phi, sin phi, 0).
  return phase;
}

function cueAlpha(time, start, end, edgeIn, edgeOut) {
  if (!(end > start) || time < start || time > end) return 0;
  const p = (time - start) / (end - start);
  return Math.min(1, p / edgeIn, (1 - p) / edgeOut) * PHASE_CUE_OPACITY;
}

function updateAxisCue(cue, qubit, time) {
  const alpha = cueAlpha(
    time, qubit.phaseStart || 0, qubit.phaseEnd || 0, 0.12, 0.12
  );
  cue.axis.material.opacity = alpha;
  cue.axis.rotation.y = axisAngle(qubit.phase || 0);
  cue.axis.children[0].material.opacity = alpha;
  cue.focus.material.opacity = (qubit.focusActive ? alpha : 0) * 0.9;
}

function updateVirtualZCue(cue, qubit, time) {
  const start = qubit.virtualZStart || 0;
  const end = qubit.virtualZEnd || 0;
  const alpha = cueAlpha(time, start, end, 0.15, 0.2);
  if (end > start && time >= start && time <= end) {
    const p = (time - start) / (end - start);
    const from = qubit.virtualZFrom ?? 0;
    const to = qubit.virtualZTo ?? from;
    const eased = p * p * (3 - 2 * p);
    const phaseValue = from + (to - from) * eased;
    cue.virtualRing.rotation.y = 0;
    cue.virtualMarker.position.set(
      VIRTUAL_Z_RADIUS * Math.cos(phaseValue), 0,
      -VIRTUAL_Z_RADIUS * Math.sin(phaseValue)
    );
  }
  cue.virtualRing.material.opacity = alpha;
  cue.virtualMarker.material.opacity = alpha;
  cue.virtualRing.visible = alpha > 0.001;
  cue.virtualMarker.visible = alpha > 0.001;
}

/** Advance the phase, focus and VirtualZ cues. Called from the render loop. */
export function updatePhaseCues(time) {
  const cues = state.three.phaseCues;
  if (!cues) return;
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    const qubit = state.qubits[i];
    if (!qubit) continue;
    cue.holder.position.set(qubit.x, 0, 0);
    updateAxisCue(cue, qubit, time);
    updateVirtualZCue(cue, qubit, time);
  }
}

