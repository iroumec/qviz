// Load the laser model and its materials. If the model or its MTL file cannot be
// read, a warning is logged and the viewer continues without the laser meshes.

import * as THREE from "three";
import { BufferGeometryUtils, OBJLoader } from "./three-addons.js";
import {
  HOST,
  MTL_URL,
  OBJ_URL,
  LASER_BOX,
  LASER_MIN_Y,
  LENS_Y as LASER_MAX_Y,
  LASER_PULSE_MS,
  LASER_ENTANGLER_COLOR,
  LASER_GATE_STYLES,
  GATE_DURATION_US,
  gateDurationUs,
  laserTintFor,
  timingProfileFor,
} from "./config.js";
import { state } from "./state.js";

/** Map every material name of the MTL file to plastic, metal or laser. */
function parseMaterialDictionary(mtlText) {
  const dictionary = {};
  let currentName = "";
  for (const rawLine of mtlText.split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith("newmtl ")) {
      currentName = line.substring(7).trim();
    } else if (line.startsWith("map_Kd ")) {
      const texture = line.substring(7).toLowerCase();
      if (texture.includes("plastic")) dictionary[currentName] = "plastic";
      else if (texture.includes("metal")) dictionary[currentName] = "metal";
      else if (texture.includes("laser")) dictionary[currentName] = "laser";
    }
  }
  return dictionary;
}

/** Build the three materials used by the meshes of the laser. */
function buildMaterials() {
  state.laser.plasticMaterial = new THREE.MeshStandardMaterial({
    color: 0x121315, roughness: 0.5, metalness: 0.3, flatShading: false,
  });
  state.laser.metalMaterial = new THREE.MeshStandardMaterial({
    color: 0x9a9b9d, roughness: 0.35, metalness: 0.9, envMapIntensity: 1.2,
    flatShading: false,
  });
  state.laser.customLensMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uLightPos: { value: state.laser.movingLight.position },
      uLocalCenter: { value: new THREE.Vector3() },
    },
    vertexShader: state.shaders.lensVert,
    fragmentShader: state.shaders.lensFrag,
    transparent: true,
    depthWrite: false,
  });
}

/** Give one mesh the material that its name asks for. */
function prepareMesh(mesh, dictionary) {
  mesh.geometry.deleteAttribute("uv");
  mesh.geometry.deleteAttribute("normal");
  mesh.geometry = BufferGeometryUtils.mergeVertices(mesh.geometry, 1e-4);
  mesh.geometry.computeVertexNormals();

  const kind = dictionary[mesh.material.name.trim()];
  if (kind === "laser") {
    mesh.geometry.computeBoundingBox();
    mesh.geometry.boundingBox.getCenter(
      state.laser.customLensMaterial.uniforms.uLocalCenter.value
    );
    mesh.material = state.laser.customLensMaterial;
  } else if (kind === "metal") {
    mesh.geometry = BufferGeometryUtils.toCreasedNormals(mesh.geometry, Math.PI / 2.0);
    mesh.material = state.laser.metalMaterial;
  } else {
    mesh.geometry = BufferGeometryUtils.toCreasedNormals(mesh.geometry, Math.PI / 6.0);
    mesh.material = state.laser.plasticMaterial;
  }
}

/**
 * A detailed laser head for one ion: a fiber connector, a mounting flange with
 * bolts, a body with a focusing ring, a front barrel and a glass aperture. It
 * points down, so the beam leaves the aperture at the bottom.
 *
 * The viewer draws one head per ion so the targeted ions can be told apart. In
 * a real trapped-ion setup the addressing beams are usually shaped and steered
 * by shared acousto-optic modulators outside the chamber.
 */
export function createLaserHead() {
  const group = new THREE.Group();
  const anodized = new THREE.MeshStandardMaterial({ color: 0x151618, metalness: 0.85, roughness: 0.4 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa3a4a6, metalness: 1.0, roughness: 0.25 });
  const brass = new THREE.MeshStandardMaterial({ color: 0x9b8d74, metalness: 1.0, roughness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x14161a, metalness: 0.6, roughness: 0.05, emissive: 0x0a0b0d, emissiveIntensity: 0.3,
  });
  const add = (mesh, y) => { mesh.position.y = y; group.add(mesh); return mesh; };

  add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 0.34, 20), anodized), 1.5);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 20), steel), 1.08);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 32), steel), 0.76);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 1.0, 32), anodized), 0.22);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.28, 32), steel), 0.32);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.5, 32), anodized), -0.5);

  const aperture = add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 12, 32), brass), -0.76);
  aperture.rotation.x = Math.PI / 2;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 32), glass), -0.78);

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const bolt = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 8), steel), 0.76);
    bolt.position.x = 0.42 * Math.cos(angle);
    bolt.position.z = 0.42 * Math.sin(angle);
  }
  return group;
}

export async function loadLaserModel() {
  buildMaterials();
  try {
    // The host gives the model as text; on its own the viewer reads the files.
    const mtlText = HOST.laser ? HOST.laser.mtl : await (await fetch(MTL_URL)).text();
    const dictionary = parseMaterialDictionary(mtlText);
    const loader = new OBJLoader();
    const template = HOST.laser
      ? loader.parse(HOST.laser.obj)
      : await new Promise((resolve, reject) => {
          loader.load(OBJ_URL, resolve, undefined, reject);
        });
    template.scale.set(0.25, 0.25, 0.25);
    template.traverse((child) => {
      if (child.isMesh && child.material) prepareMesh(child, dictionary);
    });
    state.laser.template = template;
  } catch (error) {
    console.warn(
      "No se pudo leer el modelo de láser o su MTL (ignorando instancia visual).",
      error
    );
  }
}

/** The colour of the laser, from the trapped-ion species of the backend. */
function laserColorFor(backend) {
  return new THREE.Color(...laserTintFor(backend));
}

// The uniforms that carry the colour and the gate-specific wave of a pulse.
function applyPulseUniforms(uniforms, pulse) {
  const style = pulse ? pulse.style : LASER_GATE_STYLES.gpi2;
  uniforms.uLaserColor.value.copy(pulse ? pulse.color : laserColorFor(state.data.backend));
  uniforms.uLaserRadius.value = style.radius;
  uniforms.uLaserEnergy.value = style.energy;
  uniforms.uLaserForm.value = style.form;
  uniforms.uLaserBeat.value = style.beat;
  uniforms.uPulseSpeed.value = style.speed;
  uniforms.uLaserStrength.value = style.strength;
}

/** Apply the colour and wave of the pulse of the current step to the beams. */
export function applyLaserPulse(pulse) {
  if (!state.three.laserMesh) return;
  applyPulseUniforms(state.three.laserMesh.material.uniforms, pulse);
}

/**
 * The pulse of one native operation, or ``null`` when it fires no laser.
 *
 * The colour is the species tint of the backend for the single-qubit gates and
 * the muted sand of the entangler for the two-qubit gates. Each gate also has
 * its own waveform (see ``LASER_GATE_STYLES``): a focused carrier for GPI/GPI2,
 * a beating bichromatic wave for MS and an amplitude-modulated wave for ZZ.
 * ``durationUs`` is the estimated physical duration of the backend timing
 * profile. The visual length keeps the didactic proportions of
 * ``GATE_DURATION_US`` (GPI2 is ``LASER_PULSE_MS``, GPI twice, MS/ZZ three
 * times for a quarter-turn angle, scaled by ``angle``) so the animation stays
 * usable for every profile. ``timeScale`` multiplies the animation length
 * only. VirtualZ fires nothing.
 */
export function laserPulseFor(operation, backend, angle, timeScale = 1) {
  const scale = Number.isFinite(timeScale) && timeScale > 0 ? timeScale : 1;
  const style = LASER_GATE_STYLES[operation];
  if (style) {
    const reference = GATE_DURATION_US.gpi2;
    const visualUs = gateDurationUs(operation, angle);
    const durationUs = gateDurationUs(operation, angle, timingProfileFor(backend));
    const color = operation === "ms" || operation === "zz"
      ? new THREE.Color(...LASER_ENTANGLER_COLOR)
      : laserColorFor(backend);
    return {
      color,
      durationUs,
      ms: (LASER_PULSE_MS * visualUs / reference) * scale,
      style,
    };
  }
  return null;
}

/**
 * The envelope of a pulse at this time: a flat top that rises and falls in the
 * first and last 15 % of the window, and is zero outside it.
 */
export function pulseIntensity(start, end, time) {
  const span = end - start;
  if (span <= 0 || time >= end) return 0;
  const progress = Math.min(1, Math.max(0, (time - start) / span));
  const ramp = 0.15;
  return Math.min(1, progress / ramp, (1 - progress) / ramp);
}

/**
 * Build the volumetric laser beams as one instanced mesh, one box per ion.
 *
 * The box spans the segment between the ion (``LASER_MIN_Y``) and the lens
 * (``LASER_MAX_Y``); the instances are placed by the caller, with the same
 * ``dummy.matrix`` that places the Bloch spheres. Each instance carries its own
 * intensity in the ``instanceActive`` attribute, so a beam is shown only while
 * its ion is fired (see ``scene.js``). ``null`` is returned when the host did
 * not provide the laser shaders, so the viewer still runs.
 */
export function createLaserBeams(n) {
  if (!state.shaders.laserVert || !state.shaders.laserFrag) return null;

  const height = LASER_MAX_Y - LASER_MIN_Y;
  const geometry = new THREE.BoxGeometry(LASER_BOX, height, LASER_BOX);
  geometry.translate(0, LASER_MIN_Y + height / 2, 0);
  geometry.setAttribute(
    "instanceActive",
    new THREE.InstancedBufferAttribute(new Float32Array(n), 1)
  );

  const style = LASER_GATE_STYLES.gpi2;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      iTime: { value: 0 },
      uLaserColor: { value: laserColorFor(state.data ? state.data.backend : "") },
      uPulseSpeed: { value: style.speed },
      uLaserMinY: { value: LASER_MIN_Y },
      uLaserMaxY: { value: LASER_MAX_Y },
      uLaserActive: { value: 1.0 },
      uLaserGain: { value: 1.0 },
      uLaserRadius: { value: style.radius },
      uLaserEnergy: { value: style.energy },
      uLaserForm: { value: style.form },
      uLaserBeat: { value: style.beat },
      uLaserStrength: { value: style.strength },
    },
    vertexShader: state.shaders.laserVert,
    fragmentShader: state.shaders.laserFrag,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, n);
  mesh.frustumCulled = false;
  return mesh;
}
