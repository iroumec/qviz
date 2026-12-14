// The laboratory environment: the vacuum chamber cutaway, the optical table
// and the magnetic-field coils around the trap.
//
// A dark anodised optical breadboard sits below everything, with a grid of
// threaded holes. The ultra-high-vacuum chamber is shown as an octagonal
// stainless-steel flange with bolted viewport ports and support posts, open
// above and below so the trap stays visible. Two copper field coils wound from
// several turns sit above and below the chamber on steel posts. Fog and a
// neutral ambient light give the volume of the laboratory.

import * as THREE from "three";
import { SPACING, TABLE_TOP, chamberRadius } from "./config.js";
import { markPart } from "./components.js";

const TABLE_COLOR = 0x0b0c0d;
const COPPER_COLOR = 0x5c5044;
const STEEL_COLOR = 0x4d5054;
const POST_COLOR = 0x2b2c2f;
const GRID_COLOR = 0x1e1f22;
const GRID_BASE = 0x131416;

const TABLE_HEIGHT = 0.5;
// The pair is symmetric about the trap plane (y = 0), like a Helmholtz pair.
const COIL_TOP_Y = 3.1;
const COIL_BOTTOM_Y = -3.1;
const COIL_TURNS = 5;
const COIL_TUBE = 0.07;
const COIL_TURN_STEP = 0.12;
const POST_RADIUS = 0.09;
const CHAMBER_TUBE = 0.22;
const PORT_ANGLES = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
// The coil pair hangs from two posts placed perpendicular to the default view
// (azimuth 0.7 in state.js), so the posts frame the scene instead of crossing
// the chain.
const COIL_POST_ANGLES = [0.7 + Math.PI / 2, 0.7 - Math.PI / 2];

/** A cylinder whose axis is X (built along Y by three.js). */
function alongX(geometry) {
  geometry.rotateZ(-Math.PI / 2);
  return geometry;
}

/** Build the chamber cutaway: flange ring, bolts, viewport ports and supports. */
function createChamber(radius) {
  const group = new THREE.Group();

  const steel = new THREE.MeshStandardMaterial({
    color: STEEL_COLOR, metalness: 0.88, roughness: 0.32,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: POST_COLOR, metalness: 0.85, roughness: 0.36,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x6d747a, metalness: 0.12, roughness: 0.12,
    clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 2.0,
    emissive: 0x0c0d0f, emissiveIntensity: 0.15,
    transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide,
  });

  // The octagonal CF flange ring of the cutaway chamber.
  const ringGeometry = new THREE.TorusGeometry(radius, CHAMBER_TUBE, 6, 8);
  ringGeometry.rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeometry, steel);
  group.add(ring);

  // Bolt heads on the top face of the flange.
  const boltGeometry = new THREE.CylinderGeometry(0.085, 0.085, 0.1, 6);
  const boltCount = 16;
  for (let i = 0; i < boltCount; i++) {
    const angle = ((i + 0.5) / boltCount) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeometry, darkSteel);
    bolt.position.set(radius * Math.cos(angle), CHAMBER_TUBE + 0.03, radius * Math.sin(angle));
    group.add(bolt);
  }

  // Viewport ports on the four compass sides, with smoked glass windows.
  const neckGeometry = alongX(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 24));
  const glassGeometry = alongX(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 24));
  const flangeGeometry = new THREE.TorusGeometry(0.52, 0.07, 10, 24);
  flangeGeometry.rotateY(Math.PI / 2);
  const portBoltGeometry = alongX(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6));
  for (const angle of PORT_ANGLES) {
    const port = new THREE.Group();
    const neck = new THREE.Mesh(neckGeometry, steel);
    neck.position.x = 0.4;
    port.add(neck);
    const windowGlass = new THREE.Mesh(glassGeometry, glass);
    windowGlass.position.x = 0.8;
    port.add(windowGlass);
    const flange = new THREE.Mesh(flangeGeometry, steel);
    flange.position.x = 0.84;
    port.add(flange);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bolt = new THREE.Mesh(portBoltGeometry, darkSteel);
      bolt.position.set(0.87, Math.cos(a) * 0.47, Math.sin(a) * 0.47);
      port.add(bolt);
    }
    port.position.set(radius * Math.cos(angle), 0, radius * Math.sin(angle));
    port.rotation.y = -angle;
    group.add(port);
  }

  // Four support posts from the optical table to the ring, under the ports.
  const supportHeight = -CHAMBER_TUBE - TABLE_TOP;
  const supportGeometry = new THREE.CylinderGeometry(0.13, 0.13, supportHeight, 14);
  const footGeometry = new THREE.CylinderGeometry(0.24, 0.28, 0.08, 16);
  for (const angle of PORT_ANGLES) {
    const x = radius * Math.cos(angle);
    const z = radius * Math.sin(angle);
    const post = new THREE.Mesh(supportGeometry, darkSteel);
    post.position.set(x, (TABLE_TOP - CHAMBER_TUBE) / 2, z);
    group.add(post);
    const foot = new THREE.Mesh(footGeometry, darkSteel);
    foot.position.set(x, TABLE_TOP + 0.04, z);
    group.add(foot);
  }

  return group;
}

/** Build the chamber environment for a chain of `n` ions. */
export function createEnvironment(n) {
  const group = new THREE.Group();
  const half = ((n - 1) * SPACING) / 2;
  const radius = chamberRadius(n);
  const coilRadius = Math.max(6.8, half + 5.0);
  const tableHalf = Math.max(coilRadius, radius) + 4;
  const tableSize = 2 * tableHalf;

  // The optical breadboard, with its grid of holes.
  const table = new THREE.Mesh(
    new THREE.BoxGeometry(tableSize, TABLE_HEIGHT, tableSize),
    new THREE.MeshStandardMaterial({ color: TABLE_COLOR, roughness: 0.5, metalness: 0.6 })
  );
  table.position.set(0, TABLE_TOP - TABLE_HEIGHT / 2, 0);
  group.add(table);
  markPart(table, "table");

  const grid = new THREE.GridHelper(tableSize, Math.round(tableSize), GRID_COLOR, GRID_BASE);
  grid.position.set(0, TABLE_TOP + 0.01, 0);
  group.add(grid);

  const chamber = createChamber(radius);
  markPart(chamber, "viewport");
  group.add(chamber);

  // The two copper field coils: several turns stacked so they read as windings.
  const copper = new THREE.MeshStandardMaterial({
    color: COPPER_COLOR, metalness: 0.85, roughness: 0.35,
  });
  const turnGeometry = new THREE.TorusGeometry(coilRadius, COIL_TUBE, 10, 72);
  turnGeometry.rotateX(Math.PI / 2);
  for (const y of [COIL_TOP_Y, COIL_BOTTOM_Y]) {
    const coil = new THREE.Group();
    coil.position.y = y;
    for (let turn = 0; turn < COIL_TURNS; turn++) {
      const offset = (turn - (COIL_TURNS - 1) / 2) * COIL_TURN_STEP;
      const loop = new THREE.Mesh(turnGeometry, copper);
      loop.position.y = offset;
      coil.add(loop);
    }
    markPart(coil, "coil");
    group.add(coil);
  }

  // Steel posts outside the chamber, from the table up to the top coil, with
  // brackets to both coils.
  const postHeight = COIL_TOP_Y - TABLE_TOP;
  const postGeometry = new THREE.CylinderGeometry(POST_RADIUS, POST_RADIUS, postHeight, 12);
  const postMaterial = new THREE.MeshStandardMaterial({
    color: POST_COLOR, metalness: 0.9, roughness: 0.3,
  });
  const postFootGeometry = new THREE.CylinderGeometry(0.2, 0.24, 0.07, 14);
  const bracketGeometry = new THREE.BoxGeometry(0.46, 0.1, 0.14);
  const postRadius = coilRadius + 0.34;
  for (const angle of COIL_POST_ANGLES) {
    const x = postRadius * Math.cos(angle);
    const z = postRadius * Math.sin(angle);
    const post = new THREE.Mesh(postGeometry, postMaterial);
    post.position.set(x, (TABLE_TOP + COIL_TOP_Y) / 2, z);
    group.add(post);
    markPart(post, "post");
    const foot = new THREE.Mesh(postFootGeometry, postMaterial);
    foot.position.set(x, TABLE_TOP + 0.035, z);
    group.add(foot);
    markPart(foot, "post");

    for (const y of [COIL_TOP_Y, COIL_BOTTOM_Y]) {
      const bracket = new THREE.Mesh(bracketGeometry, postMaterial);
      const r = coilRadius + 0.16;
      bracket.position.set(r * Math.cos(angle), y, r * Math.sin(angle));
      bracket.rotation.y = -angle;
      group.add(bracket);
      markPart(bracket, "post");
    }
  }

  return group;
}

/** Set the fog and the chamber lights on the scene, once. Returns the lights. */
export function applyAtmosphere(scene) {
  scene.fog = new THREE.FogExp2(0x0e0f11, 0.012);
  const ambient = new THREE.AmbientLight(0x8d8e91, 0.5);
  scene.add(ambient);

  const accent = new THREE.PointLight(0xfff3e4, 8, 45);
  accent.position.set(0, -3, 0);
  scene.add(accent);
  return [ambient, accent];
}
