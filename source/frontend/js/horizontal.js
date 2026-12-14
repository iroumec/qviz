// The horizontal optical layer, at the height of the chain.
//
// A shared "global" Raman beam runs along the chain as a cylinder that passes
// through every ion; it leaves a fiber collimator at one end and is retro-
// reflected by a kinematic mirror at the other. A thin phonon guide rail
// threads the ion centres (the confinement axis): it is a faint steel thread
// that glows warm sand between the two ions of a two-qubit gate, with wave
// rings travelling along it. The readout objective sits on an axis perpendicular
// to the chain, so it can collect the fluorescence of every ion at once.

import * as THREE from "three";
import { state } from "./state.js";
import { markPart } from "./components.js";
import { pulseIntensity } from "./laser.js";
import {
  COLLECTION_CONE_OPACITY,
  GLOBAL_BEAM_OPACITY,
  GLOBAL_BEAM_RADIUS,
  INTRO_MS,
  POLARIZATION_MARKERS,
  RAIL_EXTRA,
  RAIL_RADIUS,
  SPACING,
  TABLE_TOP,
  WAVE_RING_COUNT,
  WAVE_RING_RADIUS,
  WAVE_RING_TUBE,
  READOUT_DISTANCE,
  beamDistance,
} from "./config.js";

const BEAM_COLOR = 0xdedbd3;
const RAIL_IDLE_COLOR = 0x5c5e62;
const RAIL_ACTIVE_COLOR = 0xd7c6a6;

// The side optics (collimator, mirror and objective): black anodised
// aluminium, brushed stainless trim and a thin warm band, the same materials as
// the laser heads.
const OPTIC_BLACK = 0x232527;
const OPTIC_GRAPHITE = 0x2c2e31;
const OPTIC_STEEL = 0x9a9da1;
const OPTIC_BAND = 0xb3a48a;

/** Rotate a cylinder (which three builds along Y) so its axis is X. */
function alongX(geometry) {
  geometry.rotateZ(-Math.PI / 2);
  return geometry;
}

/** The shared materials of the side optics. */
function createOpticMaterials() {
  return {
    black: new THREE.MeshStandardMaterial({ color: OPTIC_BLACK, metalness: 0.65, roughness: 0.36 }),
    graphite: new THREE.MeshStandardMaterial({ color: OPTIC_GRAPHITE, metalness: 0.8, roughness: 0.28 }),
    knurled: new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.8, roughness: 0.32 }),
    // Flat shading facets the low-sided cylinders of the adjuster wheels.
    knob: new THREE.MeshStandardMaterial({
      color: 0x34363a, metalness: 0.8, roughness: 0.34, flatShading: true,
    }),
    steel: new THREE.MeshStandardMaterial({ color: OPTIC_STEEL, metalness: 0.95, roughness: 0.18 }),
    band: new THREE.MeshStandardMaterial({
      color: OPTIC_BAND, metalness: 0.5, roughness: 0.35,
      emissive: 0x241d12, emissiveIntensity: 0.3,
    }),
    glassEdge: new THREE.MeshStandardMaterial({
      color: 0x5b6368, metalness: 0.6, roughness: 0.12, envMapIntensity: 1.8,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x929ba1, metalness: 0.12, roughness: 0.13,
      clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 2.8,
      emissive: 0x100e0b, emissiveIntensity: 0.15,
      transparent: true, opacity: 0.75, side: THREE.DoubleSide,
    }),
    aperture: new THREE.MeshStandardMaterial({
      color: 0x34393d, metalness: 0.7, roughness: 0.22, envMapIntensity: 1.2,
    }),
    mirror: new THREE.MeshStandardMaterial({
      color: 0xd6d8d4, metalness: 1.0, roughness: 0.03, envMapIntensity: 2.4,
    }),
  };
}

/**
 * A ring of flutes around the X axis: thin radial ribs that read as the knurl
 * of a focus or adjuster ring, catching light on one side.
 */
function addFlutedRing(group, material, { x, radius, length, count, thickness = 0.05, width = 0.05 }) {
  const geometry = new THREE.BoxGeometry(length, thickness, width);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const flute = new THREE.Mesh(geometry, material);
    flute.position.set(x, Math.cos(angle) * radius, Math.sin(angle) * radius);
    flute.rotation.x = angle;
    group.add(flute);
  }
}

/**
 * A compact fiber collimator that launches the global Raman beam (+X): a rear
 * fiber connector, a steel mounting flange, a black anodised body with a warm
 * index band and a fluted ring, a tapered nose and a steel aperture around the
 * dark glass exit. The rear collar is where the stand clamps it.
 */
function createBeamLauncher() {
  const group = new THREE.Group();
  const materials = createOpticMaterials();
  const add = (geometry, material, x) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.x = x;
    group.add(mesh);
    return mesh;
  };

  add(alongX(new THREE.CylinderGeometry(0.1, 0.14, 0.36, 20)), materials.graphite, -0.95);
  add(alongX(new THREE.CylinderGeometry(0.14, 0.18, 0.2, 20)), materials.steel, -0.72);
  add(alongX(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 32)), materials.steel, -0.54);
  add(alongX(new THREE.CylinderGeometry(0.34, 0.36, 0.66, 32)), materials.black, -0.2);
  add(alongX(new THREE.CylinderGeometry(0.37, 0.37, 0.16, 32)), materials.graphite, -0.38);
  addFlutedRing(group, materials.knurled, {
    x: -0.38, radius: 0.385, length: 0.14, count: 18, thickness: 0.03, width: 0.035,
  });
  add(alongX(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 32)), materials.band, 0.02);
  add(alongX(new THREE.CylinderGeometry(0.3, 0.34, 0.3, 32)), materials.black, 0.22);
  const aperture = add(new THREE.TorusGeometry(0.26, 0.04, 12, 32), materials.steel, 0.38);
  aperture.rotation.y = Math.PI / 2;
  add(alongX(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 32)), materials.aperture, 0.37);

  const clamp = add(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 16), materials.graphite, 0);
  clamp.position.y = -0.62;
  const collar = add(new THREE.TorusGeometry(0.18, 0.028, 10, 24), materials.steel, 0);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.5;

  // The fiber jacket leaves the rear connector and falls to the table.
  add(alongX(new THREE.CylinderGeometry(0.075, 0.1, 0.2, 16)), materials.graphite, -1.2);
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.3, 0, 0),
    new THREE.Vector3(-1.7, -0.18, 0.1),
    new THREE.Vector3(-1.95, -1.35, 0.36),
    new THREE.Vector3(-1.9, -2.92, 0.56),
    new THREE.Vector3(-1.55, TABLE_TOP + 0.07, 0.68),
    new THREE.Vector3(-0.75, TABLE_TOP + 0.06, 0.82),
    new THREE.Vector3(-0.1, TABLE_TOP + 0.06, 0.98),
  ]);
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 48, 0.048, 8, false),
    new THREE.MeshStandardMaterial({
      color: 0x62594a, metalness: 0.12, roughness: 0.64,
    })
  );
  group.add(cable);

  // A compact acousto-optic modulator / shutter module sits on the collimator:
  // a dark housing with a steel lid and a small indicator that lights while
  // the beam is gated on. A thin shutter blade in front of the aperture lifts
  // out of the beam path when the pulse fires.
  const aom = add(new THREE.BoxGeometry(0.52, 0.3, 0.44), materials.black, -0.18);
  aom.position.y = 0.52;
  add(new THREE.BoxGeometry(0.46, 0.04, 0.38), materials.graphite, -0.18).position.y = 0.69;
  const indicatorMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a352d, metalness: 0.35, roughness: 0.4,
    emissive: 0xe8e5de, emissiveIntensity: 0,
  });
  const indicator = add(new THREE.SphereGeometry(0.055, 12, 8), indicatorMaterial, -0.18);
  indicator.position.y = 0.74;
  const shutter = add(new THREE.BoxGeometry(0.028, 0.44, 0.44), materials.graphite, 0.46);
  shutter.position.y = 0;

  return { group, indicator: indicatorMaterial, shutter };
}

/**
 * A row of small double-headed arrows along the chain that marks the vertical
 * quantisation axis and the linear polarisation of the Raman light. They are a
 * schematic overlay, faint enough not to compete with the ions.
 */
function createPolarizationMarkers(chainWidth) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({
    color: 0xb8b3a8, transparent: true, opacity: 0.18,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const span = Math.max(chainWidth + SPACING, 4.0);
  const shaftGeometry = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 5);
  const tipGeometry = new THREE.ConeGeometry(0.045, 0.1, 6);
  for (let i = 0; i < POLARIZATION_MARKERS; i++) {
    const x = POLARIZATION_MARKERS > 1
      ? -span / 2 + (i / (POLARIZATION_MARKERS - 1)) * span
      : 0;
    const marker = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeometry, material);
    const top = new THREE.Mesh(tipGeometry, material);
    top.position.y = 0.22;
    const bottom = new THREE.Mesh(tipGeometry, material);
    bottom.position.y = -0.22;
    bottom.rotation.z = Math.PI;
    marker.add(shaft, top, bottom);
    marker.position.set(x, 0, 1.15);
    markPart(marker, "raman");
    group.add(marker);
  }
  group.userData.material = material;
  return group;
}

/**
 * A readout objective lens, its front element facing the ions (+X before it is
 * turned to face the chain): a black anodised barrel with a fluted focus ring
 * and a warm index band, a flared nose, a steel retaining ring and a thick,
 * gently convex coated glass element over a dark aperture. The rear collar is
 * where the stand clamps it.
 */
function createReadoutLens() {
  const group = new THREE.Group();
  const materials = createOpticMaterials();
  const add = (geometry, material, x) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.x = x;
    group.add(mesh);
    return mesh;
  };

  // Rear cap and the steel locking collar of the focus thread.
  add(alongX(new THREE.CylinderGeometry(0.92, 0.92, 0.16, 48)), materials.graphite, -1.24);
  add(alongX(new THREE.CylinderGeometry(1.01, 1.01, 0.08, 48)), materials.steel, -1.1);

  // The barrel, with the fluted focus ring and the warm index band.
  add(alongX(new THREE.CylinderGeometry(1.0, 1.0, 1.42, 48)), materials.black, -0.42);
  add(alongX(new THREE.CylinderGeometry(1.04, 1.04, 0.5, 48)), materials.graphite, -0.73);
  addFlutedRing(group, materials.knurled, {
    x: -0.73, radius: 1.075, length: 0.46, count: 32, thickness: 0.055, width: 0.045,
  });
  add(alongX(new THREE.CylinderGeometry(1.015, 1.015, 0.05, 48)), materials.band, -0.36);

  // The nose flares to the front cell, like the hood of a microscope objective.
  add(alongX(new THREE.CylinderGeometry(1.09, 1.0, 0.34, 48)), materials.black, 0.36);

  // The front cell: a graphite bezel and the steel thread that retains the lens.
  add(alongX(new THREE.CylinderGeometry(1.1, 1.1, 0.1, 48)), materials.graphite, 0.55);
  const ring = add(new THREE.TorusGeometry(0.95, 0.05, 16, 48), materials.steel, 0.61);
  ring.rotation.y = Math.PI / 2;

  // A dark aperture behind the glass, so the front element has depth.
  add(alongX(new THREE.CylinderGeometry(0.88, 0.88, 0.04, 48)), materials.aperture, 0.49);

  // The glass element: a thick rim (the edge you see from the side) and a
  // shallow convex cap. Its radius is 1.8, so the rim is 0.88 wide and the
  // apex 0.23 ahead of it.
  add(alongX(new THREE.CylinderGeometry(0.88, 0.88, 0.08, 48)), materials.glassEdge, 0.57);
  const theta = Math.asin(0.88 / 1.8);
  const glassGeometry = new THREE.SphereGeometry(1.8, 48, 24, 0, Math.PI * 2, 0, theta);
  glassGeometry.rotateZ(-Math.PI / 2);
  const glass = new THREE.Mesh(glassGeometry, materials.glass);
  glass.position.x = 0.6 - 1.8 * Math.cos(theta);
  group.add(glass);

  // The clamp that joins the objective to the post below it.
  add(new THREE.CylinderGeometry(0.21, 0.21, 0.5, 16), materials.graphite, 0).position.y = -1.0;
  const collar = add(new THREE.TorusGeometry(0.23, 0.035, 10, 24), materials.steel, 0);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.82;

  return group;
}

/**
 * An optics stand down to the optical table: a bolted base plate, a black post
 * holder with a setscrew, a stainless-steel post and the clamp that grips the
 * optic. `topY` is the bottom of the optic clamp in world coordinates.
 */
function createOpticStand(topY) {
  const group = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({
    color: 0x1c1e21, metalness: 0.62, roughness: 0.42,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x8e9195, metalness: 0.92, roughness: 0.24,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x34373b, metalness: 0.85, roughness: 0.34,
  });

  // Base plate on the breadboard, with two socket-head bolts.
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.08, 24), black);
  base.position.y = TABLE_TOP + 0.04;
  group.add(base);
  const boltGeometry = new THREE.CylinderGeometry(0.07, 0.07, 0.06, 6);
  for (const side of [-1, 1]) {
    const bolt = new THREE.Mesh(boltGeometry, darkSteel);
    bolt.position.set(side * 0.28, TABLE_TOP + 0.095, 0);
    group.add(bolt);
  }

  // Black post holder with its knurled collar and setscrew.
  const holderBottom = TABLE_TOP + 0.08;
  const holderHeight = 1.0;
  const holderTop = holderBottom + holderHeight;
  const holder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.27, holderHeight, 20), black
  );
  holder.position.y = (holderBottom + holderTop) / 2;
  group.add(holder);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.035, 10, 24), darkSteel);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = holderTop - 0.08;
  group.add(collar);
  const setscrew = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 8), darkSteel);
  setscrew.rotation.z = Math.PI / 2;
  setscrew.position.set(0.26, holderTop - 0.18, 0);
  group.add(setscrew);

  // Stainless post from the holder up into the clamp of the optic.
  const postBottom = holderTop - 0.05;
  const postTop = topY + 0.1;
  const postHeight = Math.max(0.2, postTop - postBottom);
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, postHeight, 16), steel
  );
  post.position.y = (postBottom + postTop) / 2;
  group.add(post);

  return group;
}

/**
 * A kinematic mirror mount, its reflective face toward the ions (-X): a black
 * housing with a chamfered front cell and a steel retaining ring around the
 * mirror, a ribbed back plate, three threaded adjusters with knurled
 * thumbwheels, and a central slotted lock screw.
 */
function createMirror() {
  const group = new THREE.Group();
  const materials = createOpticMaterials();
  const add = (geometry, material, x) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.x = x;
    group.add(mesh);
    return mesh;
  };

  // The housing, its chamfered front cell and a steel groove with a warm index
  // band around the body.
  add(alongX(new THREE.CylinderGeometry(0.84, 0.84, 0.56, 48)), materials.black, 0.04);
  add(alongX(new THREE.CylinderGeometry(0.84, 0.7, 0.12, 48)), materials.graphite, -0.3);
  add(alongX(new THREE.CylinderGeometry(0.85, 0.85, 0.025, 48)), materials.steel, 0.04);
  add(alongX(new THREE.CylinderGeometry(0.848, 0.848, 0.045, 48)), materials.band, 0.13);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.11), materials.steel);
  mark.position.set(0.13, 0.84, 0);
  group.add(mark);

  // The mirror itself, held by the steel ring at the front.
  add(alongX(new THREE.CylinderGeometry(0.68, 0.68, 0.05, 48)), materials.mirror, -0.3);
  const ring = add(new THREE.TorusGeometry(0.7, 0.05, 16, 48), materials.steel, -0.35);
  ring.rotation.y = Math.PI / 2;

  // The back plate, with a steel rim and three relief ribs.
  add(alongX(new THREE.CylinderGeometry(0.88, 0.88, 0.1, 48)), materials.graphite, 0.37);
  const rim = add(new THREE.TorusGeometry(0.87, 0.025, 12, 48), materials.steel, 0.42);
  rim.rotation.y = Math.PI / 2;

  // Three adjusters, 120° apart: seated washer, threaded shaft, knurled
  // thumbwheel and hex socket tip.
  const washerGeometry = alongX(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 28));
  const shaftGeometry = alongX(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 16));
  const wheelGeometry = alongX(new THREE.CylinderGeometry(0.17, 0.17, 0.11, 12));
  const capGeometry = alongX(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20));
  const tipGeometry = alongX(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 6));
  for (let i = 0; i < 3; i++) {
    const angle = Math.PI / 2 + (i * Math.PI * 2) / 3;
    const y = Math.cos(angle) * 0.52;
    const z = Math.sin(angle) * 0.52;
    add(washerGeometry, materials.steel, 0.43).position.set(0.43, y, z);
    add(shaftGeometry, materials.steel, 0.5).position.set(0.5, y, z);
    add(wheelGeometry, materials.knob, 0.6).position.set(0.6, y, z);
    add(capGeometry, materials.steel, 0.66).position.set(0.66, y, z);
    add(tipGeometry, materials.black, 0.69).position.set(0.69, y, z);
  }

  // The central lock screw, with its slot.
  add(alongX(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 32)), materials.steel, 0.45);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.26), materials.black);
  slot.position.set(0.5, 0, 0);
  group.add(slot);

  // The clamp that joins the mount to the post below it.
  add(new THREE.CylinderGeometry(0.21, 0.21, 0.45, 16), materials.graphite, 0).position.y = -0.88;
  const collar = add(new THREE.TorusGeometry(0.23, 0.035, 10, 24), materials.steel, 0);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.72;

  return group;
}

// The global Raman beam: a cylinder that runs along the chain, through every
// ion, from the fiber collimator to the retro-reflecting mirror. Invisible
// until a gate or the readout fires.
function createGlobalBeam(distance) {
  const beamGeometry = new THREE.CylinderGeometry(
    GLOBAL_BEAM_RADIUS, GLOBAL_BEAM_RADIUS, 2 * distance, 24, 1, true
  );
  beamGeometry.rotateZ(Math.PI / 2);
  return new THREE.Mesh(
    beamGeometry,
    new THREE.MeshBasicMaterial({
      color: BEAM_COLOR, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
}

// The phonon guide rail (a shader draws the idle thread and the active
// segment). It is skipped when the host gave no rail shaders.
function createRail(chainWidth) {
  if (!state.shaders.railVert || !state.shaders.railFrag) return null;
  const railGeometry = new THREE.CylinderGeometry(RAIL_RADIUS, RAIL_RADIUS, chainWidth + RAIL_EXTRA, 12);
  railGeometry.rotateZ(Math.PI / 2);
  return new THREE.Mesh(railGeometry, new THREE.ShaderMaterial({
    uniforms: {
      iTime: { value: 0 },
      uActiveCenter: { value: 0 },
      uActiveHalf: { value: 0 },
      uIntensity: { value: 0 },
      uIdleColor: { value: new THREE.Color(RAIL_IDLE_COLOR) },
      uActiveColor: { value: new THREE.Color(RAIL_ACTIVE_COLOR) },
    },
    vertexShader: state.shaders.railVert,
    fragmentShader: state.shaders.railFrag,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
}

// The wave rings that travel along the active segment.
function createWaveRings() {
  const waveGeometry = new THREE.TorusGeometry(WAVE_RING_RADIUS, WAVE_RING_TUBE, 8, 32);
  waveGeometry.rotateY(Math.PI / 2);
  const waves = [];
  for (let i = 0; i < WAVE_RING_COUNT; i++) {
    const ring = new THREE.Mesh(waveGeometry, new THREE.MeshBasicMaterial({
      color: RAIL_ACTIVE_COLOR, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    waves.push(ring);
  }
  return waves;
}

// The beam launcher and the retro-reflecting mirror at the two ends of the
// chain, the readout objective perpendicular to the chain (on -Z, so it sees
// every ion side by side), and the stands down to the optical table.
function addOpticsRig(group, distance) {
  const launcherParts = createBeamLauncher();
  const launcher = launcherParts.group;
  launcher.position.set(-distance, 0, 0);
  group.add(launcher);
  markPart(launcher, "beamLauncher");
  const mirror = createMirror();
  mirror.position.set(distance, 0, 0);
  group.add(mirror);
  markPart(mirror, "mirror");
  const lens = createReadoutLens();
  lens.position.set(0, 0, -READOUT_DISTANCE);
  lens.rotation.y = -Math.PI / 2;
  group.add(lens);
  markPart(lens, "readoutLens");

  for (const [x, z, topY] of [
    [-distance, 0, -0.82],
    [distance, 0, -1.105],
    [0, -READOUT_DISTANCE, -1.25],
  ]) {
    const stand = createOpticStand(topY);
    stand.position.set(x, 0, z);
    group.add(stand);
    markPart(stand, "stand");
  }
  return launcherParts;
}

// The faint collection cone of the objective: a frustum from the front element
// to the whole chain, visible only while the readout beam runs.
function addCollectionCone(group, chainWidth) {
  const coneLength = READOUT_DISTANCE - 0.7;
  const coneGeometry = new THREE.CylinderGeometry(
    Math.max(1.6, chainWidth / 2 + 1.2), 0.88, coneLength, 36, 1, true
  );
  coneGeometry.rotateX(Math.PI / 2);
  const collection = new THREE.Mesh(
    coneGeometry,
    new THREE.MeshBasicMaterial({
      color: 0xe8e5de, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    })
  );
  collection.position.set(0, 0, -coneLength / 2);
  group.add(collection);
  markPart(collection, "readoutLens");
  return collection;
}

/** Build the horizontal layer and keep its animated parts in the state. */
export function createHorizontalLayer(n) {
  const group = new THREE.Group();
  const chainWidth = (n - 1) * SPACING;
  const distance = beamDistance(n);

  const beam = createGlobalBeam(distance);
  group.add(beam);
  markPart(beam, "raman");

  const rail = createRail(chainWidth);
  if (rail) {
    group.add(rail);
    markPart(rail, "guideRail");
  }

  const waves = createWaveRings();
  for (const ring of waves) {
    group.add(ring);
    markPart(ring, "phononWave");
  }

  const launcherParts = addOpticsRig(group, distance);
  const collection = addCollectionCone(group, chainWidth);

  // Polarisation / quantisation-axis markers along the chain.
  const polarization = createPolarizationMarkers(chainWidth);
  group.add(polarization);

  state.three.horizontal = {
    beam, rail, waves, collection,
    launcherShutter: launcherParts.shutter,
    launcherIndicator: launcherParts.indicator,
    polarizationMaterial: polarization.userData.material,
    shutterOpen: 0,
  };
  return group;
}

function beamLevelForPulse(time) {
  let intensity = 0;
  for (const qubit of state.qubits) {
    intensity = Math.max(intensity, pulseIntensity(qubit.laserStart, qubit.laserEnd, time));
  }
  return intensity * GLOBAL_BEAM_OPACITY * state.view.sheetGain;
}

function beamLevelForIntro(time) {
  const elapsed = time - state.intro.start;
  if (elapsed >= INTRO_MS) {
    state.intro.active = false;
    return 0;
  }
  return GLOBAL_BEAM_OPACITY * state.view.sheetGain * Math.sin(Math.PI * (elapsed / INTRO_MS));
}

function wantedBeamLevel(time) {
  if (state.intro && state.intro.active) return beamLevelForIntro(time);
  return beamLevelForPulse(time);
}

// The global beam flashes with any gate (single- or two-qubit). At the start of
// the simulation it is emitted once, to prepare the ions. While a measurement
// runs, the measurement animation drives the beam instead.
function updateGlobalBeam(time, layer) {
  if (state.measure.active) return;
  const wanted = wantedBeamLevel(time);
  layer.beam.material.opacity += (wanted - layer.beam.material.opacity) * 0.2;
}

// The shutter blade and its indicator follow the beam.
function updateShutter(layer) {
  const beamLevel = Math.min(
    1,
    layer.beam.material.opacity /
      Math.max(0.001, GLOBAL_BEAM_OPACITY * (state.view.sheetGain || 1))
  );
  const wantOpen = beamLevel > 0.02 ? Math.min(1, beamLevel * 1.4) : 0;
  layer.shutterOpen += (wantOpen - layer.shutterOpen) * 0.25;
  if (layer.launcherShutter) {
    layer.launcherShutter.position.y = 0.62 * layer.shutterOpen;
  }
  if (layer.launcherIndicator) {
    layer.launcherIndicator.emissiveIntensity = 0.04 + 2.4 * layer.shutterOpen;
  }
  state.optics.shutter = layer.shutterOpen;
  state.optics.indicator = layer.shutterOpen;
}

function updateCollection(layer) {
  const reading = Boolean(state.measure && state.measure.active);
  const coneTarget = reading ? COLLECTION_CONE_OPACITY * (state.optics.beam || 0) : 0;
  layer.collection.material.opacity +=
    (coneTarget - layer.collection.material.opacity) * 0.18;
  layer.collection.visible = layer.collection.material.opacity > 0.001;
}

function updatePolarization(layer, time) {
  if (!layer.polarizationMaterial) return;
  const shimmer = state.view.reducedMotion ? 0 : 0.03 * Math.sin(time * 0.001);
  layer.polarizationMaterial.opacity = 0.16 + shimmer;
}

// The guide rail and the wave rings belong to a two-qubit gate.
function activeSegment(time) {
  const gate = state.gate;
  const twoIons = gate.targets.length === 2;
  const active = twoIons ? pulseIntensity(gate.start, gate.end, time) : 0;
  const first = twoIons ? state.qubits[gate.targets[0]].x : 0;
  const second = twoIons ? state.qubits[gate.targets[1]].x : 0;
  return { active, first, second };
}

function updateRail(layer, time, { active, first, second }) {
  if (!layer.rail) return;
  const uniforms = layer.rail.material.uniforms;
  uniforms.iTime.value = time * 0.001;
  uniforms.uIntensity.value = active;
  uniforms.uActiveCenter.value = (first + second) / 2;
  uniforms.uActiveHalf.value = Math.abs(second - first) / 2 + 0.3;
}

function updateWaveRings(layer, time, { active, first, second }) {
  for (let i = 0; i < layer.waves.length; i++) {
    const ring = layer.waves[i];
    if (active <= 0) {
      ring.material.opacity = 0;
      continue;
    }
    const progress = (time * 0.0006 + i / layer.waves.length) % 1;
    ring.position.set(first + (second - first) * progress, 0, 0);
    ring.scale.setScalar(0.4 + 0.8 * progress);
    ring.material.opacity = active * (1 - progress) * 0.7;
  }
}

/** Flash the global beam, light the rail segment and move the wave rings. */
export function updateHorizontal(time) {
  const layer = state.three.horizontal;
  if (!layer) return;

  updateGlobalBeam(time, layer);
  updateShutter(layer);
  updateCollection(layer);
  updatePolarization(layer, time);

  const segment = activeSegment(time);
  updateRail(layer, time, segment);
  updateWaveRings(layer, time, segment);
}

/** Emit the global beam once, to show the ions being prepared. */
export function startIntro() {
  state.intro = { active: true, start: performance.now() };
}
