// The three.js scene: the chain of raymarched Bloch spheres, the camera, the
// render loop and the frame-rate counter.

import * as THREE from "three";
import { RoomEnvironment } from "./three-addons.js";
import { BOX, ENVIRONMENT_INTENSITY, LABEL_Y, LENS_Y, MOVE_SPEED, SPACING, TABLE_TOP } from "./config.js";
import { animatedVector } from "./motion.js";
import { state } from "./state.js";
import { PALETTES, hexToRgb } from "./settings.js";
import { isEditing, qubitLabel, showStageMessage, t } from "./utils.js";
import { loadShaders } from "./shaders.js";
import { createLaserBeams, createLaserHead, pulseIntensity } from "./laser.js";
import { createPhononBus, updatePhonon } from "./phonon.js";
import { createIonTrap, updateTrap } from "./trap.js";
import { createHorizontalLayer, updateHorizontal } from "./horizontal.js";
import { createMeasurement, updateMeasurement } from "./measurement.js";
import { createSelection, updateSelection } from "./selection.js";
import { createPhaseCues, updatePhaseCues } from "./phase.js";
import { updateTimeBar } from "./timing.js";
import { applyAtmosphere, createEnvironment } from "./environment.js";
import { markPart } from "./components.js";

/** A small text sprite, used as the label above an ion. */
function makeLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  context.fillStyle = "#e9e6df";
  context.font = "bold 40px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 64, 34);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false })
  );
  sprite.scale.set(0.95, 0.48, 1);
  return sprite;
}

// The exposure of the renderer when the brightness of the view is 1.
const BASE_EXPOSURE = 1.2;

/** The text sprite under an ion with the (x, y, z) of its vector. */
function makeValueLabel() {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 64;
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false })
  );
  sprite.scale.set(3.0, 0.5, 1);
  sprite.userData.canvas = canvas;
  return sprite;
}

/** Write the vector of an ion under its sphere, when it changed. */
function updateValueLabel(qubit) {
  const [x, y, z] = qubit.target;
  const text = `(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`;
  if (qubit.valueText === text) return;
  qubit.valueText = text;
  const canvas = qubit.valueLabel.userData.canvas;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#e9e6df";
  context.font = "600 30px ui-monospace, monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 6;
  context.strokeStyle = "rgba(14, 15, 17, 0.9)";
  context.strokeText(text, canvas.width / 2, canvas.height / 2);
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  qubit.valueLabel.material.map.needsUpdate = true;
}

/** The uniforms of the sphere shader, with the values of the default view. */
function blochUniforms() {
  const colour = () => ({ value: new THREE.Vector3() });
  return {
    iTime: { value: 0 },
    iResolution: { value: new THREE.Vector3(1, 1, 1) },
    uAxisX: colour(), uAxisY: colour(), uAxisZ: colour(),
    uVecColor: colour(), uTipColor: colour(),
    uSphereColor: colour(), uLinesColor: colour(),
    uDotsStart: colour(), uDotsEnd: colour(),
    uSweepAzimuth: colour(), uSweepPolar: colour(),
    uSphereGain: { value: 1 }, uVectorGain: { value: 1 }, uVectorWidth: { value: 1 },
    uDetail: { value: 2 }, uMotion: { value: 1 }, uHalo: { value: 1 },
  };
}

const DETAIL_LEVELS = { outline: 0, simple: 1, full: 2 };

function applyGroupVisibility(view) {
  const shown = {
    environment: view.showEnvironment, trap: view.showTrap,
    horizontal: view.showHorizontal, lasers: view.showLasers, bus: view.showBus,
    labels: view.showLabels, values: view.valueLabels,
  };
  for (const [name, visible] of Object.entries(shown)) {
    if (state.three.groups[name]) state.three.groups[name].visible = visible;
  }
}

function applyShaderView(instMesh, view) {
  const palette = PALETTES[view.palette];
  const u = instMesh.material.uniforms;
  const colours = {
    // The vertical axis of the shader is the Bloch z (blue in the legend) and the
    // depth axis is the Bloch y (green), see the mapping in `animate`.
    uAxisX: "axisX", uAxisY: "axisZ", uAxisZ: "axisY", uVecColor: "vector",
    uTipColor: "tip", uSphereColor: "sphere", uLinesColor: "lines",
    uDotsStart: "dotsStart", uDotsEnd: "dotsEnd",
    uSweepAzimuth: "sweepAzimuth", uSweepPolar: "sweepPolar",
  };
  for (const [uniform, key] of Object.entries(colours)) {
    u[uniform].value.set(...hexToRgb(palette[key]));
  }
  u.uSphereGain.value = view.sphereGlow;
  u.uVectorGain.value = view.vectorGain;
  u.uVectorWidth.value = view.vectorWidth;
  u.uDetail.value = DETAIL_LEVELS[view.sphereDetail];
  u.uMotion.value = view.reducedMotion ? 0 : 1;
  u.uHalo.value = view.halo ? 1 : 0;
}

function applyBlendMode(instMesh, view) {
  const material = instMesh.material;
  const blending = view.sphereBlend === "glow" ? THREE.AdditiveBlending : THREE.NormalBlending;
  const depthTest = !view.vectorOnTop;
  if (material.blending !== blending || material.depthTest !== depthTest) {
    material.blending = blending;
    material.depthTest = depthTest;
    material.needsUpdate = true;
  }
  instMesh.renderOrder = view.vectorOnTop ? 10 : 0;
}

/**
 * Apply the view options (state.view) to the scene: the palette and the shape of
 * the spheres, the groups that are shown, the lights and the motion. It is safe to
 * call it before the scene exists, and again after every rebuild.
 */
export function applyViewToScene() {
  const view = state.view;
  // The theme is a class on the document, so it applies before the renderer
  // exists and does not need the 3D scene.
  document.documentElement.classList.toggle("theme-light", view.theme === "light");
  const { renderer, scene, instMesh } = state.three;
  if (!renderer || !view.palette) return;

  renderer.toneMappingExposure = BASE_EXPOSURE * view.brightness;
  scene.environmentIntensity = ENVIRONMENT_INTENSITY * view.lights;
  for (const light of [...state.three.lights, ...state.three.ionLights]) {
    light.intensity = light.userData.base * view.lights;
  }
  applyGroupVisibility(view);

  if (state.three.laserMesh) {
    state.three.laserMesh.material.uniforms.uLaserGain.value = view.laserGain;
  }

  if (!instMesh) return;
  applyShaderView(instMesh, view);
  applyBlendMode(instMesh, view);
}

function resetOrbitTarget() {
  state.orbit.target = { x: 0, y: 0, z: 0 };
}

/** Release the GPU buffers and textures of a material. */
function disposeMaterial(material) {
  for (const value of Object.values(material)) {
    if (value && value.isTexture) value.dispose();
  }
  material.dispose();
}

/** Release the resources of the scene before rebuilding it. */
function disposeWorld() {
  const geometries = new Set();
  const materials = new Set();
  state.three.world.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (Array.isArray(object.material)) {
      for (const material of object.material) materials.add(material);
    } else if (object.material) {
      materials.add(object.material);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) disposeMaterial(material);
}

function clearScene() {
  disposeWorld();
  while (state.three.world.children.length) {
    state.three.world.remove(state.three.world.children[0]);
  }
  state.qubits.length = 0;
  state.three.phaseCues = [];
  state.three.trapGlow = [];
  state.three.trapPads = [];
  state.three.trapRails = [];
  resetOrbitTarget();
}

function setupSphereMesh(n) {
  const geometry = new THREE.BoxGeometry(BOX, BOX, BOX);
  state.three.psiAttribute = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  geometry.setAttribute("instancePsi", state.three.psiAttribute);
  state.three.entangledAttribute = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geometry.setAttribute("instanceEntangled", state.three.entangledAttribute);
  state.three.decoherenceAttribute = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geometry.setAttribute("instanceDecoherence", state.three.decoherenceAttribute);
  state.three.crosstalkAttribute = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  geometry.setAttribute("instanceCrosstalk", state.three.crosstalkAttribute);

  const material = new THREE.ShaderMaterial({
    uniforms: blochUniforms(),
    vertexShader: state.shaders.vert,
    fragmentShader: state.shaders.frag,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });

  state.three.instMesh = new THREE.InstancedMesh(geometry, material, n);
  state.three.instMesh.frustumCulled = false;

  // One volumetric beam per ion, placed with the same instance matrix as the
  // spheres. `null` when the host gave no laser shaders.
  state.three.laserMesh = createLaserBeams(n);
  state.three.laserActive = state.three.laserMesh
    ? state.three.laserMesh.geometry.getAttribute("instanceActive")
    : null;
}

function addIon(n, i, groups, dummy) {
  const x = (i - (n - 1) / 2) * SPACING;
  dummy.position.set(x, 0, 0);
  dummy.updateMatrix();
  state.three.instMesh.setMatrixAt(i, dummy.matrix);
  if (state.three.laserMesh) state.three.laserMesh.setMatrixAt(i, dummy.matrix);

  const label = makeLabel(qubitLabel(i));
  label.position.set(x, LABEL_Y, 0);
  groups.labels.add(label);

  const valueLabel = makeValueLabel();
  valueLabel.position.set(x, -1.45, 0);
  groups.values.add(valueLabel);

  const device = createLaserHead();
  device.position.set(x, LENS_Y, 0);
  markPart(device, "laserHead", i);
  groups.lasers.add(device);

  // The soft pool of light under every ion is neutral: it lifts the
  // electrodes without adding a second colour to the scene.
  const pointLight = new THREE.PointLight(0xfff3e6, 1.1, 5.5);
  pointLight.userData.base = 1.1;
  pointLight.position.set(x, 0, 0);
  state.three.world.add(pointLight);
  state.three.ionLights.push(pointLight);

  state.qubits.push({
    x, label, valueLabel, valueText: "", current: [0, 0, 1], target: [0, 0, 1], motion: null,
    vibration: 0, isTarget: false, laserStart: 0, laserEnd: 0, entangled: false,
    decoherence: 0, crosstalk: 0, purity: 1, idleUs: 0,
    phase: 0, logicalPhase: 0, physicalPhase: null,
    phaseStart: 0, phaseEnd: 0, focusActive: false,
    virtualZ: 0, virtualZFrom: 0, virtualZTo: 0, virtualZStart: 0, virtualZEnd: 0,
  });
}

function createChain(n) {
  // What the "Vista" panel can hide goes in its own group.
  const groups = {
    labels: new THREE.Group(), values: new THREE.Group(),
    lasers: new THREE.Group(), bus: new THREE.Group(),
  };
  state.three.ionLights = [];

  const dummy = new THREE.Object3D();
  for (let i = 0; i < n; i++) addIon(n, i, groups, dummy);
  state.three.instMesh.instanceMatrix.needsUpdate = true;
  state.three.world.add(state.three.instMesh);

  if (state.three.laserMesh) {
    state.three.laserMesh.instanceMatrix.needsUpdate = true;
    groups.lasers.add(state.three.laserMesh);
  }
  // The phase/axis cues and focus spots of the addressing beams live with the
  // lasers, so hiding the lasers also hides its cues.
  groups.lasers.add(createPhaseCues(n));
  state.three.world.add(groups.labels, groups.values, groups.lasers, groups.bus);
  return groups;
}

function addLaserRail(n) {
  // A rail above the chain holds every laser head. It sits behind the chain, on
  // a post at each end, so its posts never cross the ions from the front view;
  // a short arm reaches forward over every head.
  const railY = LENS_Y + 1.7;
  const railZ = -1.4;
  const railWidth = (n - 1) * SPACING + 10;
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0.85, roughness: 0.4 });
  const rail = new THREE.Mesh(new THREE.BoxGeometry(railWidth, 0.2, 0.3), railMaterial);
  rail.position.set(0, railY, railZ);
  state.three.world.add(rail);
  markPart(rail, "laserRail");
  const armGeometry = new THREE.BoxGeometry(0.1, 0.1, -railZ);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * SPACING;
    const arm = new THREE.Mesh(armGeometry, railMaterial);
    arm.position.set(x, railY - 0.1, railZ / 2);
    state.three.world.add(arm);
    markPart(arm, "laserRail");
  }
  const railPostGeometry = new THREE.CylinderGeometry(0.08, 0.1, railY - TABLE_TOP, 12);
  for (const x of [-railWidth / 2 + 0.35, railWidth / 2 - 0.35]) {
    const post = new THREE.Mesh(railPostGeometry, railMaterial);
    post.position.set(x, (railY + TABLE_TOP) / 2, railZ);
    state.three.world.add(post);
    markPart(post, "laserRail");
  }
}

function addSceneObjects(n, groups) {
  // The phonon bus of a two-qubit gate (hidden until one runs).
  state.three.busMesh = createPhononBus();
  if (state.three.busMesh) groups.bus.add(state.three.busMesh);

  // The surface-trap chip under the chain: substrate, RF rails, segmented DC
  // electrodes, carrier and mount.
  const trap = createIonTrap(n);
  state.three.world.add(trap);

  // The horizontal optical layer: the global beam, the phonon guide rail and
  // the side optics around the chain.
  const horizontal = createHorizontalLayer(n);
  state.three.world.add(horizontal);

  // The measurement animation (flares, photons and state badges).
  state.three.world.add(createMeasurement(n));

  // The selection markers of the ions (shown while a gate is hovered).
  state.hovered = [];
  state.three.world.add(createSelection(n));

  // The laboratory environment: the vacuum chamber and the optical table.
  const environment = createEnvironment(n);
  state.three.world.add(environment);

  state.three.groups = {
    labels: groups.labels, values: groups.values, lasers: groups.lasers,
    bus: groups.bus, trap, horizontal, environment,
  };
  applyViewToScene();
  computeFitRadius();
}

/** Build the chain of ions, one sphere per qubit, as one instanced mesh. */
export function buildScene(n) {
  if (!state.three.renderer) {
    state.qubits.length = 0;
    return;
  }

  // Loading another circuit with the same number of ions reuses the whole
  // scene: the labels, the laser heads, the trap and the environment do not
  // change, and rebuilding them is the most expensive part of a load.
  if (state.three.instMesh && state.qubits.length === n) {
    resetOrbitTarget();
    state.hovered = [];
    return;
  }

  clearScene();
  setupSphereMesh(n);
  const groups = createChain(n);
  addLaserRail(n);
  addSceneObjects(n, groups);
}

/** Fit the camera distance to the length of the chain. */
function computeFitRadius() {
  if (!state.three.camera || state.qubits.length === 0) return;
  const halfX = ((state.qubits.length - 1) / 2) * SPACING + 7.0;
  const halfY = 5.4;
  const vFov = (state.three.camera.fov * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * state.three.camera.aspect);
  state.orbit.fitRadius = Math.max(
    halfX / Math.tan(hFov / 2), halfY / Math.tan(vFov / 2)
  ) + 1;
  updateCamera();
}

/** Place the camera on its orbit around the target. */
function updateCamera() {
  if (!state.three.camera) return;
  const { azimuth, elevation, target } = state.orbit;
  const radius = state.orbit.fitRadius * state.orbit.zoom;
  state.three.camera.position.set(
    target.x + radius * Math.sin(azimuth) * Math.cos(elevation),
    target.y + radius * Math.sin(elevation),
    target.z + radius * Math.cos(azimuth) * Math.cos(elevation)
  );
  state.three.camera.lookAt(target.x, target.y, target.z);
}

// The keys that move the camera: WASD on the horizontal plane, space up and Q
// down. No modifier key is used, so browser shortcuts such as Ctrl+W stay free.
const MOVE_KEYS = {
  KeyW: "forward",
  KeyS: "back",
  KeyA: "left",
  KeyD: "right",
  Space: "up",
  KeyQ: "down",
};

// The same keys by the character, for the events that carry no physical key
// code (some embedded frames and input methods).
const MOVE_CHARS = { w: "forward", s: "back", a: "left", d: "right", " ": "up", q: "down" };

/** The movement of a keyboard event, or undefined when it is not a movement key. */
function moveAction(event) {
  if (MOVE_KEYS[event.code]) return MOVE_KEYS[event.code];
  const noCode = !event.code || event.code === "Unidentified";
  return noCode && event.key ? MOVE_CHARS[event.key.toLowerCase()] : undefined;
}

/**
 * Move the orbit target with the held keys. The step grows with the distance of
 * the camera, so the movement feels the same at every zoom.
 */
function moveCamera(dt) {
  const { keys, orbit } = state;
  const step = orbit.fitRadius * orbit.zoom * MOVE_SPEED * dt;
  if (step <= 0) return;

  const camera = state.three.camera;
  const forward = {
    x: orbit.target.x - camera.position.x,
    z: orbit.target.z - camera.position.z,
  };
  const length = Math.hypot(forward.x, forward.z);
  if (length > 1e-4) {
    forward.x /= length;
    forward.z /= length;
  } else {
    forward.x = 0;
    forward.z = -1;
  }
  const right = { x: -forward.z, z: forward.x };

  let moved = false;
  const shift = (key, dx, dy, dz) => {
    if (!keys[key]) return;
    orbit.target.x += dx;
    orbit.target.y += dy;
    orbit.target.z += dz;
    moved = true;
  };
  shift("forward", forward.x * step, 0, forward.z * step);
  shift("back", -forward.x * step, 0, -forward.z * step);
  shift("right", right.x * step, 0, right.z * step);
  shift("left", -right.x * step, 0, -right.z * step);
  shift("up", 0, step, 0);
  shift("down", 0, -step, 0);

  if (moved) updateCamera();
}

// The speed of the on-screen camera buttons: rotation in radians per second and
// zoom as a factor per second.
const PAD_TURN_SPEED = 1.3;
const PAD_ZOOM_SPEED = 1.1;

/** Turn, tilt or zoom the camera while an on-screen button is held. */
function padCamera(dt) {
  const { keys, orbit } = state;
  const turn = (keys.rotateRight ? 1 : 0) - (keys.rotateLeft ? 1 : 0);
  const tilt = (keys.tiltUp ? 1 : 0) - (keys.tiltDown ? 1 : 0);
  const zoom = (keys.zoomOut ? 1 : 0) - (keys.zoomIn ? 1 : 0);
  if (!turn && !tilt && !zoom) return;
  orbit.azimuth += turn * PAD_TURN_SPEED * dt;
  orbit.elevation = Math.max(-1.4, Math.min(1.4, orbit.elevation + tilt * PAD_TURN_SPEED * dt));
  orbit.zoom = Math.max(0.25, Math.min(4, orbit.zoom * Math.exp(zoom * PAD_ZOOM_SPEED * dt)));
  updateCamera();
}

/** Hold (or release) one of the camera flags: the buttons of the camera pad use it. */
export function holdCamera(action, down) {
  if (action in state.keys) state.keys[action] = down;
}

/** Return the camera to the framing of a new circuit. */
export function resetCamera() {
  Object.assign(state.orbit, { azimuth: 0.7, elevation: 0.32, zoom: 1 });
  state.orbit.target = { x: 0, y: 0, z: 0 };
  updateCamera();
}

// How far the target moves for each pixel of a right-button drag, as a fraction of
// the distance of the camera (about one pixel of the scene).
const PAN_PER_PIXEL = 0.0016;

/** Slide the orbit target in the plane of the screen by a drag of (dx, dy) pixels. */
function panCamera(dx, dy) {
  const camera = state.three.camera;
  camera.updateMatrixWorld();
  const scale = state.orbit.fitRadius * state.orbit.zoom * PAN_PER_PIXEL;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const target = state.orbit.target;
  // The scene follows the pointer: dragging to the right moves the target left.
  target.x += (-right.x * dx + up.x * dy) * scale;
  target.y += (-right.y * dx + up.y * dy) * scale;
  target.z += (-right.z * dx + up.z * dy) * scale;
  updateCamera();
}

/**
 * Drag with the left button to rotate the chain and with the right button to move
 * it, the wheel to zoom, and the keyboard or the camera pad to do the same.
 */
function addCameraControls() {
  const canvas = state.three.renderer.domElement;
  let dragging = null; // "rotate", "pan" or null
  let previous = { x: 0, y: 0 };

  canvas.addEventListener("pointerdown", (event) => {
    dragging = event.button === 2 ? "pan" : "rotate";
    previous = { x: event.clientX, y: event.clientY };
  });
  // The right button moves the camera: the menu of the browser would be in the way.
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  window.addEventListener("pointerup", () => { dragging = null; });
  window.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previous = { x: event.clientX, y: event.clientY };
    if (dragging === "pan") {
      panCamera(dx, dy);
      return;
    }
    state.orbit.azimuth -= dx * 0.008;
    state.orbit.elevation = Math.max(-1.4, Math.min(1.4, state.orbit.elevation + dy * 0.008));
    updateCamera();
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    state.orbit.zoom = Math.max(
      0.25, Math.min(4, state.orbit.zoom * (1 + event.deltaY * 0.001))
    );
    updateCamera();
  }, { passive: false });

  window.addEventListener("keydown", (event) => {
    if (isEditing() || event.isComposing) return;
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const action = moveAction(event);
    if (!action) return;
    // Space presses a button when one has keyboard focus: it must not move the camera.
    if (action === "up" && event.target.closest && event.target.closest("button, summary, a")) return;
    state.keys[action] = true;
    event.preventDefault();
  });
  window.addEventListener("keyup", (event) => {
    const action = moveAction(event);
    if (action) state.keys[action] = false;
  });
  // A key that is held while the window loses the focus would stay down.
  window.addEventListener("blur", () => {
    for (const action of Object.keys(state.keys)) state.keys[action] = false;
  });
}

export async function initThree() {
  try {
    await loadShaders();
  } catch (error) {
    showStageMessage(
      t(
        "No se pudieron cargar los shaders de <code>shaders/</code>. " +
          "Serví el proyecto por HTTP (<code>python -m http.server</code>).",
        "The shaders in <code>shaders/</code> could not be loaded. " +
          "Serve the project over HTTP (<code>python -m http.server</code>)."
      )
    );
    return false;
  }

  const stage = document.getElementById("stage");
  state.three.renderer = new THREE.WebGLRenderer({ antialias: true });
  state.three.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  state.three.renderer.setClearColor(0x0e0f11, 1);
  state.three.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  state.three.renderer.toneMappingExposure = BASE_EXPOSURE;
  stage.appendChild(state.three.renderer.domElement);

  state.three.scene = new THREE.Scene();
  state.three.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  state.three.world = new THREE.Group();
  state.three.scene.add(state.three.world);

  const pmremGenerator = new THREE.PMREMGenerator(state.three.renderer);
  const roomEnvironment = new RoomEnvironment();
  state.three.scene.environment = pmremGenerator.fromScene(roomEnvironment).texture;
  state.three.scene.environmentIntensity = ENVIRONMENT_INTENSITY;
  roomEnvironment.dispose();

  const chamberLights = applyAtmosphere(state.three.scene);

  const directionalLight = new THREE.DirectionalLight(0xf3f0e9, 1.1);
  directionalLight.position.set(5, 12, 7);
  state.three.scene.add(directionalLight);

  // A cool rim light from behind separates the metal edges from the dark room.
  const rimLight = new THREE.DirectionalLight(0xc8d0da, 0.45);
  rimLight.position.set(-9, 7, -10);
  state.three.scene.add(rimLight);

  state.laser.movingLight = new THREE.PointLight(0xffffff, 14.0, 20);
  state.three.scene.add(state.laser.movingLight);

  // The lights that the brightness of the view scales, with their base values.
  state.three.lights = [
    ...chamberLights, directionalLight, rimLight, state.laser.movingLight,
  ];
  for (const light of state.three.lights) light.userData.base = light.intensity;
  applyViewToScene();

  addCameraControls();
  window.addEventListener("resize", onResize);
  // The stage also changes size when a strip around it opens or closes.
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(onResize).observe(document.getElementById("stage"));
  }
  onResize();
  return true;
}

function onResize() {
  if (!state.three.renderer) return;
  const stage = document.getElementById("stage");
  const width = stage.clientWidth || 1;
  const height = stage.clientHeight || 1;
  state.three.renderer.setSize(width, height, false);
  state.three.camera.aspect = width / height;
  state.three.camera.updateProjectionMatrix();
  if (state.three.instMesh) {
    state.three.instMesh.material.uniforms.iResolution.value.set(width, height, 1);
  }
  computeFitRadius();
}

/**
 * The intensity of the laser of one ion at this time: a flat-top pulse that
 * starts when the step fired it (``laserStart``) and returns to zero at
 * ``laserEnd``. It rises and falls in the first and last 15 % of the pulse, and
 * is zero when the ion was not fired, so the beam is dark at rest.
 */
function laserIntensity(qubit, time) {
  return pulseIntensity(qubit.laserStart, qubit.laserEnd, time);
}

// The timestamp of the previous frame, for the keyboard movement.
let previousFrame = 0;

function updateMovingLight(time) {
  if (!state.laser.movingLight) return;
  // The light that sweeps along the chain stands still with reduced motion.
  const sweep = state.view.reducedMotion ? 0 : Math.sin(time * 0.0005);
  state.laser.movingLight.position.x = sweep * 30.0;
  state.laser.movingLight.position.y = 4.0;
  state.laser.movingLight.position.z = 3.0;
}

function currentQubitVector(qubit, time) {
  let moving = false;
  if (qubit.motion) {
    const motion = animatedVector(qubit.motion, time);
    moving = motion.moving;
    qubit.current = motion.vector;
    if (!moving) qubit.motion = null;
  } else {
    // The same array, not a copy: nothing mutates it, and idle frames stay
    // allocation-free even with sixteen ions.
    qubit.current = qubit.target;
  }

  let vector = qubit.current;
  // The wobble is shown only while the ion moves, so the chain settles when a
  // step is reached.
  if (moving && qubit.vibration > 0 && !state.view.reducedMotion) {
    const wobble = qubit.vibration * 0.25 * Math.sin(time * 0.006);
    vector = vector.slice();
    vector[0] += wobble;
    vector[1] += wobble * 0.5;
  }
  return vector;
}

function updateQubitAttribute(qubit, i, time, array) {
  const vector = currentQubitVector(qubit, time);
  // Backend Bloch (x, y, z) -> shader (x, z, -y): |0> points up (+y).
  array[i * 3 + 0] = vector[0];
  array[i * 3 + 1] = vector[2];
  array[i * 3 + 2] = -vector[1];
  qubit.label.material.color.setHex(qubit.isTarget ? 0xffffff : 0xd6d3cc);
  if (state.view.valueLabels) updateValueLabel(qubit);
  if (state.three.laserActive) {
    state.three.laserActive.array[i] = laserIntensity(qubit, time);
  }
  if (state.three.decoherenceAttribute) {
    state.three.decoherenceAttribute.array[i] = qubit.decoherence || 0;
  }
  if (state.three.crosstalkAttribute) {
    state.three.crosstalkAttribute.array[i] = qubit.crosstalk || 0;
  }
}

function updateChain(time) {
  const array = state.three.psiAttribute.array;
  for (let i = 0; i < state.qubits.length; i++) {
    updateQubitAttribute(state.qubits[i], i, time, array);
  }
  state.three.psiAttribute.needsUpdate = true;
  if (state.three.laserActive) state.three.laserActive.needsUpdate = true;
  if (state.three.decoherenceAttribute) state.three.decoherenceAttribute.needsUpdate = true;
  if (state.three.crosstalkAttribute) state.three.crosstalkAttribute.needsUpdate = true;
  state.three.instMesh.material.uniforms.iTime.value = time * 0.001;
  if (state.three.laserMesh) {
    state.three.laserMesh.material.uniforms.iTime.value = time * 0.001;
  }
}

function updateWorld(time) {
  updatePhonon(time);
  updateTrap(time);
  updateHorizontal(time);
  updatePhaseCues(time);
  updateMeasurement(time);
  updateSelection(time);
  updateTimeBar(time);
}

function updateFps(time) {
  state.fps.frames += 1;
  if (time - state.fps.last >= 500) {
    state.fps.value = (state.fps.frames * 1000) / (time - state.fps.last);
    state.fps.frames = 0;
    state.fps.last = time;
    updatePerf();
  }
}

export function animate(time) {
  requestAnimationFrame(animate);
  if (!state.three.renderer || !state.three.psiAttribute) return;

  // The time since the last frame, for the keyboard movement.
  const dt = previousFrame ? Math.min(0.1, (time - previousFrame) / 1000) : 0;
  previousFrame = time;
  moveCamera(dt);
  padCamera(dt);
  updateMovingLight(time);
  updateChain(time);
  updateWorld(time);

  state.three.renderer.render(state.three.scene, state.three.camera);
  updateFps(time);
}

export function updatePerf() {
  if (!state.data) return;
  document.getElementById("perfMeta").textContent =
    `${state.data.total_qubits} qubits · ${state.data.steps.length} ${t("pasos", "steps")} · ` +
    `${state.fps.value.toFixed(0)} fps`;
}
