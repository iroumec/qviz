// The laboratory environment: the vacuum chamber cutaway, the ion pump, the
// optical table and the magnetic-field coils around the trap.
//
// A dark anodised optical breadboard sits on vibration-isolation legs over the
// laboratory floor, with a grid of threaded holes. The ultra-high-vacuum
// chamber is shown as an octagonal stainless-steel flange with bolted viewport
// ports, copper gaskets and support posts, open above and below so the trap
// stays visible. An ion pump hangs from a tee port on the back of the chamber.
// Two copper field coils wound on formers sit above and below the chamber on
// steel posts. Fog and a neutral ambient light give the volume of the room.
//
// Only the pieces that physically run along the chain (the chamber, the chip
// and the coils) stretch along X as more ions are added. The chamber and coil
// cross-section, the table depth, the pump and the readout distance stay fixed,
// because in a real apparatus they do not grow with the number of trapped ions.

import * as THREE from "three";
import { CHAMBER_HALF_Z, SPACING, TABLE_TOP, chamberHalfX } from "./config.js";
import { markPart } from "./components.js";

const TABLE_COLOR = 0x0b0c0d;
const TABLE_EDGE_COLOR = 0x191b1f;
const HOLE_COLOR = 0x020203;
const HOLE_RIM_COLOR = 0x202226;
const COPPER_COLOR = 0x5c5044;
const STEEL_COLOR = 0x4d5054;
const POST_COLOR = 0x2b2c2f;
const GASKET_COLOR = 0x7a5f46;
const COIL_FORMER_COLOR = 0x24262a;
const CERAMIC_COLOR = 0xb8b4aa;
const CABLE_COLOR = 0x131416;
const FLOOR_COLOR = 0x08090a;

const TABLE_HEIGHT = 0.5;
const LEG_HEIGHT = 3.2;
const FLOOR_Y = TABLE_TOP - TABLE_HEIGHT - LEG_HEIGHT;
// The top coil sits a little higher than its mirror image below the trap, so
// the chain and its Bloch spheres stay clearly visible from above.
const COIL_TOP_Y = 4.2;
const COIL_BOTTOM_Y = -3.1;
const COIL_TURNS = 16;
const COIL_TUBE = 0.045;
const COIL_TURN_STEP = 0.075;
const POST_RADIUS = 0.09;
const CHAMBER_TUBE = 0.22;
const PORT_ANGLES = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
// A fifth port on the front-left diagonal carries the tee and the ion pump.
const PUMP_ANGLE = (3 * Math.PI) / 4;
// The coil pair hangs from two posts placed perpendicular to the default view
// (azimuth 0.7 in state.js), so the posts frame the scene instead of crossing
// the chain.
const COIL_POST_ANGLES = [0.7 + Math.PI / 2, 0.7 - Math.PI / 2];

/** A cylinder whose axis is X (built along Y by three.js). */
function alongX(geometry) {
  geometry.rotateZ(-Math.PI / 2);
  return geometry;
}

/** A horizontal ellipse in the XZ plane, for the stretched rings and coils. */
class HorizontalEllipse extends THREE.Curve {
  constructor(halfX, halfZ) {
    super();
    this.halfX = halfX;
    this.halfZ = halfZ;
  }

  getPoint(t, target = new THREE.Vector3()) {
    const angle = t * Math.PI * 2;
    return target.set(
      this.halfX * Math.cos(angle), 0, this.halfZ * Math.sin(angle)
    );
  }
}

/** A point on an ellipse and its outward normal, offset along that normal. */
function ellipseFrame(halfX, halfZ, angle, offset = 0) {
  const x = halfX * Math.cos(angle);
  const z = halfZ * Math.sin(angle);
  const nx = Math.cos(angle) / halfX;
  const nz = Math.sin(angle) / halfZ;
  const length = Math.hypot(nx, nz);
  const normalAngle = Math.atan2(nz, nx);
  return {
    x: x + (nx / length) * offset,
    z: z + (nz / length) * offset,
    normalAngle,
  };
}

/** Evenly spaced points along an ellipse, measured by arc length. */
function pointsAlongEllipse(halfX, halfZ, count, shift = 0.5) {
  const samples = 360;
  const table = [{ x: 0, z: 0, s: 0 }];
  let previousX = halfX;
  let previousZ = 0;
  let total = 0;
  for (let i = 1; i <= samples; i++) {
    const angle = (i / samples) * Math.PI * 2;
    const x = halfX * Math.cos(angle);
    const z = halfZ * Math.sin(angle);
    total += Math.hypot(x - previousX, z - previousZ);
    table.push({ x, z, s: total });
    previousX = x;
    previousZ = z;
  }
  const points = [];
  let index = 0;
  for (let k = 0; k < count; k++) {
    const target = ((k + shift) / count) * total;
    while (index < table.length - 2 && table[index + 1].s < target) index++;
    const a = table[index];
    const b = table[index + 1];
    const t = (target - a.s) / Math.max(1e-9, b.s - a.s);
    points.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  }
  return points;
}

/** The grid of threaded holes on the breadboard, as two instanced meshes. */
function createThreadedHoles(group, halfX, halfZ) {
  const step = 1.2;
  const countAt = (half) => Math.max(1, Math.floor((2 * (half - 0.9)) / step));
  const countX = countAt(halfX);
  const countZ = countAt(halfZ);
  const startX = -((countX - 1) / 2) * step;
  const startZ = -((countZ - 1) / 2) * step;
  const total = countX * countZ;

  const holeGeometry = new THREE.CircleGeometry(0.095, 16);
  holeGeometry.rotateX(-Math.PI / 2);
  const rimGeometry = new THREE.RingGeometry(0.095, 0.125, 16);
  rimGeometry.rotateX(-Math.PI / 2);

  const holes = new THREE.InstancedMesh(
    holeGeometry,
    new THREE.MeshBasicMaterial({ color: HOLE_COLOR }),
    total
  );
  const rims = new THREE.InstancedMesh(
    rimGeometry,
    new THREE.MeshStandardMaterial({
      color: HOLE_RIM_COLOR, metalness: 0.65, roughness: 0.38,
    }),
    total
  );
  const dummy = new THREE.Object3D();
  let index = 0;
  for (let ix = 0; ix < countX; ix++) {
    for (let iz = 0; iz < countZ; iz++) {
      dummy.position.set(
        startX + ix * step, TABLE_TOP + 0.004, startZ + iz * step
      );
      dummy.updateMatrix();
      holes.setMatrixAt(index, dummy.matrix);
      dummy.position.y = TABLE_TOP + 0.005;
      dummy.updateMatrix();
      rims.setMatrixAt(index, dummy.matrix);
      index++;
    }
  }
  for (const mesh of [holes, rims]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    markPart(mesh, "table");
  }
}

function addTableTrim(group, halfX, halfZ, sizeX, sizeZ) {
  // A thin anodised rim around the top edge gives the slab a finished edge.
  const trimHeight = 0.08;
  const trimThickness = 0.09;
  const trimMaterial = new THREE.MeshStandardMaterial({
    color: TABLE_EDGE_COLOR, roughness: 0.38, metalness: 0.7,
  });
  for (const side of [-1, 1]) {
    const edgeX = new THREE.Mesh(
      new THREE.BoxGeometry(sizeX, trimHeight, trimThickness), trimMaterial
    );
    edgeX.position.set(
      0, TABLE_TOP - trimHeight / 2 + 0.01, side * (halfZ - trimThickness / 2)
    );
    group.add(edgeX);
    markPart(edgeX, "table");

    const edgeZ = new THREE.Mesh(
      new THREE.BoxGeometry(trimThickness, trimHeight, sizeZ - 2 * trimThickness),
      trimMaterial
    );
    edgeZ.position.set(
      side * (halfX - trimThickness / 2),
      TABLE_TOP - trimHeight / 2 + 0.01,
      0
    );
    group.add(edgeZ);
    markPart(edgeZ, "table");
  }
}

function addTableLeg(group, x, z, tableBottom, geometries, materials) {
  const { plateGeometry, bodyGeometry, sleeveGeometry, footGeometry, bodyHeight } = geometries;
  const { legMaterial, sleeveMaterial, rubberMaterial } = materials;
  const plate = new THREE.Mesh(plateGeometry, sleeveMaterial);
  plate.position.set(x, tableBottom - 0.045, z);
  group.add(plate);
  markPart(plate, "table");

  const body = new THREE.Mesh(bodyGeometry, legMaterial);
  body.position.set(x, FLOOR_Y + 0.12 + bodyHeight / 2, z);
  group.add(body);
  markPart(body, "table");

  const sleeve = new THREE.Mesh(sleeveGeometry, sleeveMaterial);
  sleeve.position.set(x, FLOOR_Y + 0.12 + 0.21, z);
  group.add(sleeve);
  markPart(sleeve, "table");

  const foot = new THREE.Mesh(footGeometry, rubberMaterial);
  foot.position.set(x, FLOOR_Y + 0.06, z);
  group.add(foot);
  markPart(foot, "table");
}

function addTableLegs(group, halfX, halfZ, tableBottom) {
  // Four vibration-isolation legs under the corners.
  const inset = Math.min(1.5, Math.min(halfX, halfZ) * 0.12);
  const cornerX = halfX - inset;
  const cornerZ = halfZ - inset;
  const materials = {
    legMaterial: new THREE.MeshStandardMaterial({
      color: 0x191b1f, metalness: 0.55, roughness: 0.5,
    }),
    sleeveMaterial: new THREE.MeshStandardMaterial({
      color: 0x34373b, metalness: 0.82, roughness: 0.32,
    }),
    rubberMaterial: new THREE.MeshStandardMaterial({
      color: 0x0d0e10, metalness: 0.1, roughness: 0.9,
    }),
  };
  const bodyHeight = tableBottom - 0.09 - FLOOR_Y - 0.12;
  const geometries = {
    plateGeometry: new THREE.CylinderGeometry(0.5, 0.5, 0.09, 18),
    bodyHeight,
    bodyGeometry: new THREE.CylinderGeometry(0.28, 0.32, bodyHeight, 18),
    sleeveGeometry: new THREE.CylinderGeometry(0.37, 0.37, 0.42, 18),
    footGeometry: new THREE.CylinderGeometry(0.44, 0.48, 0.12, 18),
  };
  for (const x of [-cornerX, cornerX]) {
    for (const z of [-cornerZ, cornerZ]) {
      addTableLeg(group, x, z, tableBottom, geometries, materials);
    }
  }
}

function addFloor(group, sizeX, sizeZ) {
  const floorSize = Math.max(140, Math.max(sizeX, sizeZ) + 50);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(floorSize, floorSize),
    new THREE.MeshStandardMaterial({ color: FLOOR_COLOR, roughness: 0.92, metalness: 0.05 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  group.add(floor);
  markPart(floor, "floor");
}

/** The optical breadboard, its edge trim, legs and the laboratory floor. */
function createTable(group, halfX, halfZ) {
  const sizeX = 2 * halfX;
  const sizeZ = 2 * halfZ;
  const table = new THREE.Mesh(
    new THREE.BoxGeometry(sizeX, TABLE_HEIGHT, sizeZ),
    new THREE.MeshStandardMaterial({
      color: TABLE_COLOR, roughness: 0.55, metalness: 0.55,
    })
  );
  table.position.set(0, TABLE_TOP - TABLE_HEIGHT / 2, 0);
  group.add(table);
  markPart(table, "table");

  addTableTrim(group, halfX, halfZ, sizeX, sizeZ);
  createThreadedHoles(group, halfX, halfZ);
  addTableLegs(group, halfX, halfZ, TABLE_TOP - TABLE_HEIGHT);
  addFloor(group, sizeX, sizeZ);
}

/**
 * An ion pump on a tee port: the stub and blank flange on the chamber, the
 * vertical branch, the finned pump body, the ceramic high-voltage feedthrough
 * and its cable down to the table.
 */
function createIonPump(halfX, halfZ, angle, materials) {
  const group = new THREE.Group();
  const frame = ellipseFrame(halfX, halfZ, angle, 0);
  group.position.set(frame.x, 0, frame.z);
  group.rotation.y = -frame.normalAngle;

  const add = (geometry, material, x, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  // Neck from the flange, horizontal tee body and its blank outer flange.
  add(alongX(new THREE.CylinderGeometry(0.32, 0.32, 0.55, 20)), materials.steel, 0.275);
  add(alongX(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 24)), materials.steel, 0.72);
  const blankFlange = add(
    new THREE.TorusGeometry(0.45, 0.06, 8, 24), materials.steel, 1.0
  );
  blankFlange.rotation.y = Math.PI / 2;
  add(alongX(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 24)), materials.darkSteel, 1.015);
  const outerBoltGeometry = alongX(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 6));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(
      outerBoltGeometry, materials.darkSteel,
      1.06, Math.cos(a) * 0.4, Math.sin(a) * 0.4
    );
  }

  // Vertical branch of the tee and its horizontal flange.
  add(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 20), materials.steel, 0.75, -0.25);
  const branchFlange = add(
    new THREE.TorusGeometry(0.42, 0.055, 8, 24), materials.steel, 0.75, -0.46
  );
  branchFlange.rotation.x = Math.PI / 2;
  const branchBoltGeometry = new THREE.CylinderGeometry(0.035, 0.035, 0.07, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(
      branchBoltGeometry, materials.darkSteel,
      0.75 + Math.cos(a) * 0.36, -0.49, Math.sin(a) * 0.36
    );
  }

  // The pump body with its cooling fins, magnet collars and bottom cap.
  add(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 24), materials.darkSteel, 0.75, -0.56);
  add(new THREE.CylinderGeometry(0.4, 0.4, 1.35, 24), materials.darkSteel, 0.75, -1.28);
  for (const y of [-0.72, -1.92]) {
    add(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 24), materials.former, 0.75, y);
  }
  const finGeometry = new THREE.CylinderGeometry(0.6, 0.6, 0.045, 24);
  for (let i = 0; i < 7; i++) {
    add(finGeometry, materials.steel, 0.75, -0.98 - i * 0.16);
  }
  add(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 24), materials.darkSteel, 0.75, -2.07);

  // Ceramic high-voltage feedthrough and its cable to the table.
  add(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 16), materials.ceramic, 0.75, -2.24);
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.75, -2.34, 0),
    new THREE.Vector3(0.95, -2.58, 0.14),
    new THREE.Vector3(1.3, -2.95, 0.34),
    new THREE.Vector3(1.5, TABLE_TOP + 0.05, 0.55),
  ]);
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 36, 0.04, 8, false), materials.cable
  );
  group.add(cable);

  markPart(group, "ionPump");
  return group;
}

function createChamberMaterials() {
  return {
    steel: new THREE.MeshStandardMaterial({
      color: STEEL_COLOR, metalness: 0.88, roughness: 0.32,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: POST_COLOR, metalness: 0.85, roughness: 0.36,
    }),
    gasket: new THREE.MeshStandardMaterial({
      color: GASKET_COLOR, metalness: 0.8, roughness: 0.38,
    }),
    aperture: new THREE.MeshStandardMaterial({
      color: 0x070809, metalness: 0.3, roughness: 0.7,
    }),
    former: new THREE.MeshStandardMaterial({
      color: COIL_FORMER_COLOR, metalness: 0.55, roughness: 0.5,
    }),
    ceramic: new THREE.MeshStandardMaterial({
      color: CERAMIC_COLOR, metalness: 0.08, roughness: 0.32,
    }),
    cable: new THREE.MeshStandardMaterial({
      color: CABLE_COLOR, metalness: 0.15, roughness: 0.7,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x6d747a, metalness: 0.12, roughness: 0.12,
      clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 2.0,
      emissive: 0x0c0d0f, emissiveIntensity: 0.15,
      transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide,
    }),
  };
}

function addChamberRing(group, halfX, halfZ, materials) {
  const { steel, darkSteel, gasket } = materials;
  // The octagonal CF flange ring of the cutaway chamber, stretched along X.
  const ringGeometry = new THREE.TubeGeometry(
    new HorizontalEllipse(halfX, halfZ), 8, CHAMBER_TUBE, 6, true
  );
  const ring = new THREE.Mesh(ringGeometry, steel);
  group.add(ring);

  // A thin copper gasket seam on the inner face of the flange.
  const sealGeometry = new THREE.TubeGeometry(
    new HorizontalEllipse(
      halfX - CHAMBER_TUBE * 0.72, halfZ - CHAMBER_TUBE * 0.72
    ),
    8, 0.035, 8, true
  );
  const seal = new THREE.Mesh(sealGeometry, gasket);
  group.add(seal);

  // Bolt heads with washers on the top face of the flange, spaced by arc length.
  const washerGeometry = new THREE.CylinderGeometry(0.115, 0.115, 0.022, 12);
  const boltGeometry = new THREE.CylinderGeometry(0.082, 0.082, 0.11, 6);
  for (const point of pointsAlongEllipse(halfX, halfZ, 16)) {
    const washer = new THREE.Mesh(washerGeometry, steel);
    washer.position.set(point.x, CHAMBER_TUBE + 0.01, point.z);
    group.add(washer);
    const bolt = new THREE.Mesh(boltGeometry, darkSteel);
    bolt.position.set(point.x, CHAMBER_TUBE + 0.076, point.z);
    group.add(bolt);
  }
}

function createPortGeometries() {
  const flangeGeometry = new THREE.TorusGeometry(0.52, 0.07, 10, 24);
  flangeGeometry.rotateY(Math.PI / 2);
  const portGasketGeometry = new THREE.TorusGeometry(0.42, 0.024, 8, 24);
  portGasketGeometry.rotateY(Math.PI / 2);
  return {
    neckGeometry: alongX(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 24)),
    boreGeometry: alongX(new THREE.CylinderGeometry(0.39, 0.39, 0.015, 24)),
    glassGeometry: alongX(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 24)),
    flangeGeometry,
    portGasketGeometry,
    portBoltGeometry: alongX(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 6)),
  };
}

// A viewport port: a neck, a dark bore, a smoked glass window, a copper seal
// ring and a bolted CF flange.
function addViewportPort(group, angle, halfX, halfZ, geometries, materials) {
  const { steel, darkSteel, gasket, aperture, glass } = materials;
  const port = new THREE.Group();
  const neck = new THREE.Mesh(geometries.neckGeometry, steel);
  neck.position.x = 0.4;
  port.add(neck);
  const bore = new THREE.Mesh(geometries.boreGeometry, aperture);
  bore.position.x = 0.8;
  port.add(bore);
  const windowGlass = new THREE.Mesh(geometries.glassGeometry, glass);
  windowGlass.position.x = 0.825;
  port.add(windowGlass);
  const portGasket = new THREE.Mesh(geometries.portGasketGeometry, gasket);
  portGasket.position.x = 0.8;
  port.add(portGasket);
  const flange = new THREE.Mesh(geometries.flangeGeometry, steel);
  flange.position.x = 0.84;
  port.add(flange);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bolt = new THREE.Mesh(geometries.portBoltGeometry, darkSteel);
    bolt.position.set(0.87, Math.cos(a) * 0.47, Math.sin(a) * 0.47);
    port.add(bolt);
  }
  port.position.set(halfX * Math.cos(angle), 0, halfZ * Math.sin(angle));
  port.rotation.y = -angle;
  group.add(port);
}

function addViewportPorts(group, halfX, halfZ, materials) {
  const geometries = createPortGeometries();
  for (const angle of PORT_ANGLES) {
    addViewportPort(group, angle, halfX, halfZ, geometries, materials);
  }
}

function addChamberSupports(group, halfX, halfZ, materials) {
  const { steel, darkSteel } = materials;
  // Four support posts from the optical table to the ring, under the ports.
  const supportHeight = -CHAMBER_TUBE - TABLE_TOP;
  const supportGeometry = new THREE.CylinderGeometry(0.13, 0.13, supportHeight, 14);
  const footGeometry = new THREE.CylinderGeometry(0.3, 0.35, 0.075, 16);
  const collarGeometry = new THREE.TorusGeometry(0.155, 0.03, 8, 16);
  const supportBoltGeometry = new THREE.CylinderGeometry(0.05, 0.05, 0.05, 6);
  for (const angle of PORT_ANGLES) {
    const x = halfX * Math.cos(angle);
    const z = halfZ * Math.sin(angle);
    const post = new THREE.Mesh(supportGeometry, darkSteel);
    post.position.set(x, (TABLE_TOP - CHAMBER_TUBE) / 2, z);
    group.add(post);
    const foot = new THREE.Mesh(footGeometry, darkSteel);
    foot.position.set(x, TABLE_TOP + 0.0375, z);
    group.add(foot);
    const collar = new THREE.Mesh(collarGeometry, steel);
    collar.position.set(x, -CHAMBER_TUBE - 0.02, z);
    collar.rotation.x = Math.PI / 2;
    group.add(collar);
    for (const side of [-1, 1]) {
      const bolt = new THREE.Mesh(supportBoltGeometry, steel);
      bolt.position.set(x + side * 0.24, TABLE_TOP + 0.08, z);
      group.add(bolt);
    }
  }
}

/** Build the chamber cutaway: flange ring, bolts, viewport ports and supports. */
function createChamber(halfX, halfZ) {
  const group = new THREE.Group();
  const materials = createChamberMaterials();
  addChamberRing(group, halfX, halfZ, materials);
  addViewportPorts(group, halfX, halfZ, materials);
  group.add(createIonPump(halfX, halfZ, PUMP_ANGLE, materials));
  addChamberSupports(group, halfX, halfZ, materials);
  return group;
}

function addFieldCoils(group, coilX, coilZ) {
  // The two copper field coils: a tight winding pack on a dark former, with
  // bobbin flanges on both faces. The windings stretch along X with the chain
  // while the Z half-width stays fixed.
  const copper = new THREE.MeshStandardMaterial({
    color: COPPER_COLOR, metalness: 0.85, roughness: 0.32,
  });
  const former = new THREE.MeshStandardMaterial({
    color: COIL_FORMER_COLOR, metalness: 0.58, roughness: 0.48,
  });
  const turnGeometry = new THREE.TubeGeometry(
    new HorizontalEllipse(coilX, coilZ), 80, COIL_TUBE, 8, true
  );
  const flangeGeometry = new THREE.TubeGeometry(
    new HorizontalEllipse(coilX, coilZ), 80, 0.075, 8, true
  );
  const packHeight = (COIL_TURNS - 1) * COIL_TURN_STEP;
  const dummy = new THREE.Object3D();
  for (const y of [COIL_TOP_Y, COIL_BOTTOM_Y]) {
    const coil = new THREE.Group();
    coil.position.y = y;

    const turns = new THREE.InstancedMesh(turnGeometry, copper, COIL_TURNS);
    turns.frustumCulled = false;
    for (let turn = 0; turn < COIL_TURNS; turn++) {
      const offset = (turn - (COIL_TURNS - 1) / 2) * COIL_TURN_STEP;
      dummy.position.set(0, offset, 0);
      dummy.updateMatrix();
      turns.setMatrixAt(turn, dummy.matrix);
    }
    turns.instanceMatrix.needsUpdate = true;
    coil.add(turns);

    for (const side of [-1, 1]) {
      const flange = new THREE.Mesh(flangeGeometry, former);
      flange.position.y = side * (packHeight / 2 + 0.055);
      coil.add(flange);
    }
    markPart(coil, "coil");
    group.add(coil);
  }
  return packHeight;
}

function addCoilBracket(group, y, bracketFrame, boltFrame, geometries, materials) {
  const bracket = new THREE.Mesh(geometries.bracketGeometry, materials.postMaterial);
  bracket.position.set(bracketFrame.x, y, bracketFrame.z);
  bracket.rotation.y = -bracketFrame.normalAngle;
  group.add(bracket);
  markPart(bracket, "post");

  for (const side of [-1, 1]) {
    const bolt = new THREE.Mesh(geometries.bracketBoltGeometry, materials.steel);
    const tangent = 0.055 * side;
    bolt.position.set(
      boltFrame.x - tangent * Math.sin(bracketFrame.normalAngle),
      y + 0.085,
      boltFrame.z + tangent * Math.cos(bracketFrame.normalAngle)
    );
    group.add(bolt);
    markPart(bolt, "post");
  }
}

function addCoilPost(group, angle, coilX, coilZ, postTop, geometries, materials) {
  const postFrame = ellipseFrame(coilX, coilZ, angle, 0.34);
  const { x, z } = postFrame;
  const post = new THREE.Mesh(geometries.postGeometry, materials.postMaterial);
  post.position.set(x, (TABLE_TOP + postTop) / 2, z);
  group.add(post);
  markPart(post, "post");

  const foot = new THREE.Mesh(geometries.postFootGeometry, materials.postMaterial);
  foot.position.set(x, TABLE_TOP + 0.035, z);
  group.add(foot);
  markPart(foot, "post");

  const cap = new THREE.Mesh(geometries.postCapGeometry, materials.steel);
  cap.position.set(x, postTop + 0.04, z);
  group.add(cap);
  markPart(cap, "post");

  const bracketFrame = ellipseFrame(coilX, coilZ, angle, 0.16);
  const boltFrame = ellipseFrame(coilX, coilZ, angle, 0.23);
  for (const y of [COIL_TOP_Y, COIL_BOTTOM_Y]) {
    addCoilBracket(group, y, bracketFrame, boltFrame, geometries, materials);
  }
}

function addCoilPosts(group, coilX, coilZ, packHeight, steel) {
  // Steel posts outside the chamber, from the table up past the top coil, with
  // brackets and bolt heads to both coils.
  const postTop = COIL_TOP_Y + packHeight / 2 + 0.35;
  const postHeight = postTop - TABLE_TOP;
  const geometries = {
    postGeometry: new THREE.CylinderGeometry(POST_RADIUS, POST_RADIUS, postHeight, 12),
    postFootGeometry: new THREE.CylinderGeometry(0.28, 0.34, 0.07, 16),
    postCapGeometry: new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12),
    bracketGeometry: new THREE.BoxGeometry(0.42, 0.14, 0.16),
    bracketBoltGeometry: new THREE.CylinderGeometry(0.045, 0.045, 0.06, 6),
  };
  const materials = {
    steel,
    postMaterial: new THREE.MeshStandardMaterial({
      color: POST_COLOR, metalness: 0.9, roughness: 0.3,
    }),
  };
  for (const angle of COIL_POST_ANGLES) {
    addCoilPost(group, angle, coilX, coilZ, postTop, geometries, materials);
  }
}

/** Build the chamber environment for a chain of `n` ions. */
export function createEnvironment(n) {
  const group = new THREE.Group();
  const half = ((n - 1) * SPACING) / 2;
  const chamberX = chamberHalfX(n);
  const chamberZ = CHAMBER_HALF_Z;
  const coilX = Math.max(6.8, half + 5.0);
  const coilZ = 6.8;
  const tableHalfX = Math.max(coilX, chamberX) + 4;
  const tableHalfZ = Math.max(coilZ, chamberZ) + 4;

  createTable(group, tableHalfX, tableHalfZ);

  const chamber = createChamber(chamberX, chamberZ);
  markPart(chamber, "viewport");
  group.add(chamber);

  const steel = new THREE.MeshStandardMaterial({
    color: STEEL_COLOR, metalness: 0.9, roughness: 0.3,
  });
  const packHeight = addFieldCoils(group, coilX, coilZ);
  addCoilPosts(group, coilX, coilZ, packHeight, steel);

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
