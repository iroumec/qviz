// The surface-electrode ion trap under the ion chain. A microfabricated chip
// carries a dark silicon substrate, two continuous radio-frequency rails that
// flank the central channel, and two rows of segmented direct-current
// electrodes outside the rails. The chip is mounted on a dark ceramic carrier
// with gold wire bonds to its pads, on a copper block over the optical table.
//
// The chain runs along X at y = 0, so the substrate is placed below it. The
// electrodes under an ion glow when that ion is the target of the current step
// (a view convention, not a physical light).

import * as THREE from "three";
import { state } from "./state.js";
import { markPart } from "./components.js";
import {
  SPACING,
  TABLE_TOP,
  TRAP_CARRIER_MARGIN,
  TRAP_CARRIER_THICKNESS,
  TRAP_DEPTH,
  TRAP_MARGIN,
  TRAP_PAD_HEIGHT,
  TRAP_PAD_LENGTH,
  TRAP_PAD_SPACING,
  TRAP_PAD_WIDTH,
  TRAP_PAD_Z,
  TRAP_RAIL_HEIGHT,
  TRAP_RAIL_MARGIN,
  TRAP_RAIL_WIDTH,
  TRAP_RAIL_Z,
  TRAP_THICKNESS,
  TRAP_TOP,
  TRAP_ZONE_SIZE,
} from "./config.js";

const SUBSTRATE_COLOR = 0x111214;
const GROUND_COLOR = 0x1d1f22;
const PAD_COLOR = 0x4f4c46;
const RAIL_COLOR = 0x615c55;
const CARRIER_COLOR = 0x191a1d;
const MOUNT_COLOR = 0x473c33;
const WIRE_COLOR = 0xb3a17f;
const FIELD_COLOR = 0xdcd8cf;

const PAD_MATERIAL = { color: PAD_COLOR, roughness: 0.5, metalness: 0.65 };
const GLOW_OPACITY = 0.42;
const ZONE_SEAM_COLOR = 0x0b0c0e;

// Reusable colours for the live electrode colours in `updateTrap`.
const PAD_BASE_COLOR = new THREE.Color(PAD_COLOR);
const PAD_FIELD_COLOR = new THREE.Color(FIELD_COLOR);
const PAD_SCRATCH = new THREE.Color();

const UP = new THREE.Vector3(0, 1, 0);

/** A wire bond between two points, as an instance of a unit cylinder. */
function setWireMatrix(dummy, from, to) {
  dummy.position.copy(from).add(to).multiplyScalar(0.5);
  dummy.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
  dummy.scale.set(1, from.distanceTo(to), 1);
  dummy.updateMatrix();
}

function addTrapSubstrate(group, width) {
  // The dark, mirror-like silicon substrate.
  const substrate = new THREE.Mesh(
    new THREE.BoxGeometry(width, TRAP_THICKNESS, TRAP_DEPTH),
    new THREE.MeshStandardMaterial({ color: SUBSTRATE_COLOR, roughness: 0.3, metalness: 0.7 })
  );
  substrate.position.set(0, TRAP_TOP - TRAP_THICKNESS / 2, 0);
  group.add(substrate);
  markPart(substrate, "substrate");

  // Grounded centre strip between the two RF rails.
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(width - 2 * TRAP_RAIL_MARGIN, 0.035, 0.4),
    new THREE.MeshStandardMaterial({ color: GROUND_COLOR, roughness: 0.42, metalness: 0.75 })
  );
  ground.position.set(0, TRAP_TOP + 0.0175, 0);
  group.add(ground);
  markPart(ground, "substrate");

  // The two radio-frequency rails that run along the trapping channel.
  const railGeometry = new THREE.BoxGeometry(
    width - 2 * TRAP_RAIL_MARGIN, TRAP_RAIL_HEIGHT, TRAP_RAIL_WIDTH
  );
  const railMaterial = new THREE.MeshStandardMaterial({
    color: RAIL_COLOR, roughness: 0.42, metalness: 0.75,
  });
  const railY = TRAP_TOP + TRAP_RAIL_HEIGHT / 2;
  state.three.trapRails = [];
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeometry, railMaterial);
    rail.position.set(0, railY, side * TRAP_RAIL_Z);
    group.add(rail);
    markPart(rail, "rfRail");
    state.three.trapRails.push(rail);
  }
}

function addTrapPads(group, width) {
  // The direct-current control electrodes, segmented along the chain on both
  // sides of the RF rails. One instanced mesh per side. The spacing divides
  // `SPACING` and the grid is centred on zero, so a pair always sits right
  // under every ion.
  const padCount = Math.max(3, Math.round(width / TRAP_PAD_SPACING) | 1);
  const padX0 = -((padCount - 1) / 2) * TRAP_PAD_SPACING;
  const padGeometry = new THREE.BoxGeometry(TRAP_PAD_WIDTH, TRAP_PAD_HEIGHT, TRAP_PAD_LENGTH);
  const dummy = new THREE.Object3D();
  const padY = TRAP_TOP + TRAP_PAD_HEIGHT / 2;
  state.three.trapPads = [];
  for (const side of [-1, 1]) {
    const pads = new THREE.InstancedMesh(
      padGeometry, new THREE.MeshStandardMaterial(PAD_MATERIAL), padCount
    );
    pads.frustumCulled = false;
    for (let i = 0; i < padCount; i++) {
      dummy.position.set(padX0 + i * TRAP_PAD_SPACING, padY, side * TRAP_PAD_Z);
      dummy.updateMatrix();
      pads.setMatrixAt(i, dummy.matrix);
      pads.setColorAt(i, PAD_BASE_COLOR);
    }
    pads.instanceMatrix.needsUpdate = true;
    if (pads.instanceColor) pads.instanceColor.needsUpdate = true;
    group.add(pads);
    markPart(pads, "pad");
    state.three.trapPads.push({ mesh: pads, padX0, padCount });
  }
}

function addZoneSeams(group, n) {
  // Subtle insulating seams split the segmented DC electrodes into zones of
  // `TRAP_ZONE_SIZE` ions. A long chain is controlled zone by zone, not as one
  // continuous pair of rows; the seams make that grouping readable.
  if (n <= TRAP_ZONE_SIZE) return;
  const seamGeometry = new THREE.BoxGeometry(
    0.07, 0.03, 2 * TRAP_PAD_Z + TRAP_PAD_LENGTH + 0.12
  );
  const seamMaterial = new THREE.MeshStandardMaterial({
    color: ZONE_SEAM_COLOR, roughness: 0.55, metalness: 0.4,
  });
  for (let zone = TRAP_ZONE_SIZE; zone < n; zone += TRAP_ZONE_SIZE) {
    const x = (zone - (n - 1) / 2 - 0.5) * SPACING;
    const seam = new THREE.Mesh(seamGeometry, seamMaterial);
    seam.position.set(x, TRAP_TOP + 0.015, 0);
    group.add(seam);
    markPart(seam, "substrate");
  }
}

function addCarrier(group, width, substrateBottom) {
  // The ceramic chip carrier under the substrate, with its gold bond pads.
  const carrier = new THREE.Mesh(
    new THREE.BoxGeometry(
      width + 2 * TRAP_CARRIER_MARGIN,
      TRAP_CARRIER_THICKNESS,
      TRAP_DEPTH + 2 * TRAP_CARRIER_MARGIN
    ),
    new THREE.MeshStandardMaterial({ color: CARRIER_COLOR, roughness: 0.65, metalness: 0.2 })
  );
  const carrierY = substrateBottom - TRAP_CARRIER_THICKNESS / 2;
  carrier.position.set(0, carrierY, 0);
  group.add(carrier);
  markPart(carrier, "trapMount");
}

function addCarrierScrews(group, width, substrateBottom) {
  // Four socket-head screws clamp the carrier corners to the copper mount.
  const screwMaterial = new THREE.MeshStandardMaterial({
    color: 0x4a4d52, roughness: 0.3, metalness: 0.9,
  });
  const socketMaterial = new THREE.MeshBasicMaterial({ color: 0x08090a });
  const screwHeadGeometry = new THREE.CylinderGeometry(0.11, 0.11, 0.07, 16);
  const screwSocketGeometry = new THREE.CylinderGeometry(0.05, 0.05, 0.02, 6);
  const cornerX = width / 2 + TRAP_CARRIER_MARGIN - 0.28;
  const cornerZ = TRAP_DEPTH / 2 + TRAP_CARRIER_MARGIN - 0.28;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const head = new THREE.Mesh(screwHeadGeometry, screwMaterial);
      head.position.set(sx * cornerX, substrateBottom + 0.035, sz * cornerZ);
      group.add(head);
      markPart(head, "trapMount");
      const socket = new THREE.Mesh(screwSocketGeometry, socketMaterial);
      socket.position.set(sx * cornerX, substrateBottom + 0.072, sz * cornerZ);
      group.add(socket);
      markPart(socket, "trapMount");
    }
  }
}

function wireLayout(width, substrateBottom) {
  const padSpan = width - 1.2;
  return {
    substrateBottom,
    wireMaterial: new THREE.MeshStandardMaterial({
      color: WIRE_COLOR, roughness: 0.32, metalness: 0.95,
    }),
    bondZ: TRAP_DEPTH / 2 + 0.44,
    chipZ: TRAP_DEPTH / 2 - 0.16,
    padSpan,
    wireCount: Math.max(8, Math.floor(padSpan / 0.52)),
    busWidth: width - 0.7,
  };
}

function addBondPads(group, layout) {
  // Individual gold bond pads on the chip edge and on the carrier, joined by a
  // thin gold bus trace down each side of the carrier.
  const { wireMaterial, bondZ, chipZ, padSpan, wireCount, substrateBottom, busWidth } = layout;
  const bondPadGeometry = new THREE.BoxGeometry(0.26, 0.028, 0.26);
  const carrierPads = new THREE.InstancedMesh(bondPadGeometry, wireMaterial, wireCount * 2);
  const chipPads = new THREE.InstancedMesh(bondPadGeometry, wireMaterial, wireCount * 2);
  carrierPads.frustumCulled = false;
  chipPads.frustumCulled = false;
  const dummy = new THREE.Object3D();
  let padIndex = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < wireCount; i++) {
      const x = -padSpan / 2 + (i * padSpan) / Math.max(1, wireCount - 1);
      dummy.position.set(x, substrateBottom + 0.014, side * bondZ);
      dummy.quaternion.identity();
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      carrierPads.setMatrixAt(padIndex, dummy.matrix);
      dummy.position.set(x, TRAP_TOP + 0.018, side * chipZ);
      dummy.updateMatrix();
      chipPads.setMatrixAt(padIndex, dummy.matrix);
      padIndex++;
    }
    const bus = new THREE.Mesh(new THREE.BoxGeometry(busWidth, 0.018, 0.06), wireMaterial);
    bus.position.set(0, substrateBottom + 0.009, side * (bondZ + 0.18));
    group.add(bus);
    markPart(bus, "trapMount");
  }
  for (const pads of [carrierPads, chipPads]) {
    pads.instanceMatrix.needsUpdate = true;
    group.add(pads);
    markPart(pads, "trapMount");
  }
}

function addWireBonds(group, layout) {
  // Gold wire bonds from the chip edge pads to the carrier pads.
  const { wireMaterial, bondZ, chipZ, padSpan, wireCount, substrateBottom } = layout;
  const wireGeometry = new THREE.CylinderGeometry(0.014, 0.014, 1, 5);
  const wires = new THREE.InstancedMesh(wireGeometry, wireMaterial, wireCount * 2);
  wires.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  let wireIndex = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < wireCount; i++) {
      const x = -padSpan / 2 + (i * padSpan) / Math.max(1, wireCount - 1);
      from.set(x, TRAP_TOP + 0.034, side * chipZ);
      to.set(x, substrateBottom + 0.03, side * bondZ);
      setWireMatrix(dummy, from, to);
      wires.setMatrixAt(wireIndex++, dummy.matrix);
    }
  }
  wires.instanceMatrix.needsUpdate = true;
  group.add(wires);
  markPart(wires, "trapMount");
}

function addTrapMount(group, width, substrateBottom) {
  // The copper mounting block that holds the carrier above the table.
  const baseHeight = 0.1;
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(2.4, width - 0.4), baseHeight, TRAP_DEPTH - 0.4),
    new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.45, metalness: 0.8 })
  );
  base.position.set(0, TABLE_TOP + baseHeight / 2, 0);
  group.add(base);
  markPart(base, "trapMount");

  const mountTop = substrateBottom - TRAP_CARRIER_THICKNESS;
  const mountHeight = mountTop - (TABLE_TOP + baseHeight);
  const mount = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(1.8, width - 1.2), mountHeight, TRAP_DEPTH - 1.4),
    new THREE.MeshStandardMaterial({ color: MOUNT_COLOR, roughness: 0.38, metalness: 0.85 })
  );
  mount.position.set(0, (TABLE_TOP + baseHeight + mountTop) / 2, 0);
  group.add(mount);
  markPart(mount, "trapMount");
}

function addGlowStrips(group, n) {
  // Glow strips over the electrodes under an ion, plus over the RF rail
  // segments next to it, to mark the target of the current step.
  const glowPadGeometry = new THREE.BoxGeometry(
    TRAP_PAD_WIDTH * 1.1, 0.02, TRAP_PAD_LENGTH * 0.92
  );
  const glowRailGeometry = new THREE.BoxGeometry(1.0, 0.02, TRAP_RAIL_WIDTH * 1.15);
  const glowPadY = TRAP_TOP + TRAP_PAD_HEIGHT + 0.012;
  const glowRailY = TRAP_TOP + TRAP_RAIL_HEIGHT + 0.012;

  state.three.trapGlow = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * SPACING;
    const strips = [];
    const addGlow = (geometry, y, z, part) => {
      const glow = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({
          color: FIELD_COLOR,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.position.set(x, y, z);
      group.add(glow);
      markPart(glow, part);
      strips.push(glow);
    };
    for (const side of [-1, 1]) {
      addGlow(glowPadGeometry, glowPadY, side * TRAP_PAD_Z, "pad");
      addGlow(glowRailGeometry, glowRailY, side * TRAP_RAIL_Z, "rfRail");
    }
    state.three.trapGlow.push(strips);
  }
}

/** Build the trap chip for a chain of `n` ions and add its target glows to the state. */
export function createIonTrap(n) {
  const group = new THREE.Group();
  const width = (n - 1) * SPACING + 2 * TRAP_MARGIN;
  const substrateBottom = TRAP_TOP - TRAP_THICKNESS;
  addTrapSubstrate(group, width);
  addTrapPads(group, width);
  addZoneSeams(group, n);
  addCarrier(group, width, substrateBottom);
  addCarrierScrews(group, width, substrateBottom);
  const layout = wireLayout(width, substrateBottom);
  addBondPads(group, layout);
  addWireBonds(group, layout);
  addTrapMount(group, width, substrateBottom);
  addGlowStrips(group, n);
  return group;
}

function targetFlags(n) {
  const targets = new Array(n).fill(false);
  const zones = new Array(Math.max(1, Math.ceil(n / TRAP_ZONE_SIZE))).fill(false);
  let anyTarget = false;
  for (let i = 0; i < n; i++) {
    const qubit = state.qubits[i];
    if (qubit && qubit.isTarget) {
      targets[i] = true;
      zones[Math.floor(i / TRAP_ZONE_SIZE)] = true;
      anyTarget = true;
    }
  }
  return { targets, zones, anyTarget };
}

function nearestIon(x, n) {
  let near = Math.round(x / SPACING + (n - 1) / 2);
  near = Math.max(0, Math.min(n - 1, near));
  const nearX = (near - (n - 1) / 2) * SPACING;
  return { near, distance: Math.abs(x - nearX) };
}

function padLevel(near, distance, flags) {
  if (flags.targets[near] && distance <= TRAP_PAD_SPACING * 0.6) return 1;
  if (flags.zones[Math.floor(near / TRAP_ZONE_SIZE)]) return 0.22;
  return 0;
}

function padAmount(level, time, x) {
  // A small live voltage ripple on every pad, never above the target cue.
  const live = 0.025 + 0.015 * Math.sin(time * 0.0015 + x * 0.55);
  return Math.max(live, level);
}

function applyPadColor(mesh, p, amount) {
  if (amount >= 0.999) PAD_SCRATCH.copy(PAD_FIELD_COLOR);
  else PAD_SCRATCH.copy(PAD_BASE_COLOR).lerp(PAD_FIELD_COLOR, amount);
  mesh.setColorAt(p, PAD_SCRATCH);
}

function updatePads(time, n, flags) {
  for (const entry of state.three.trapPads) {
    const { mesh, padX0, padCount } = entry;
    for (let p = 0; p < padCount; p++) {
      const x = padX0 + p * TRAP_PAD_SPACING;
      const { near, distance } = nearestIon(x, n);
      const amount = padAmount(padLevel(near, distance, flags), time, x);
      applyPadColor(mesh, p, amount);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

function updateRails(time, anyTarget) {
  if (!state.three.trapRails) return;
  const rf = 0.05 + 0.035 * Math.sin(time * 0.004);
  const boost = anyTarget ? 0.12 * (0.7 + 0.3 * Math.sin(time * 0.008)) : 0;
  for (const rail of state.three.trapRails) {
    rail.material.emissive.setRGB(0.6, 0.52, 0.4);
    rail.material.emissiveIntensity = rf + boost;
  }
}

function updateGlows(time) {
  const rows = state.three.trapGlow;
  for (let i = 0; i < rows.length; i++) {
    const qubit = state.qubits[i];
    const target = qubit && qubit.isTarget;
    const glow = target ? GLOW_OPACITY * (0.7 + 0.3 * Math.sin(time * 0.008)) : 0;
    for (const strip of rows[i]) {
      strip.material.opacity += (glow - strip.material.opacity) * 0.12;
    }
  }
}

/**
 * Animate the electrodes of the trap: the pads under a target ion glow warm
 * white, the pads of its four-ion zone pick up a faint voltage shift, all pads
 * carry a slow live bias, and the RF rails pulse slightly while they confine
 * the chain.
 */
export function updateTrap(time) {
  const n = state.qubits.length;
  if (n > 0 && state.three.trapPads && state.three.trapPads.length) {
    const flags = targetFlags(n);
    updatePads(time, n, flags);
    updateRails(time, flags.anyTarget);
  }
  updateGlows(time);
}
