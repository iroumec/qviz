// The inspector: click or tap a part of the scene and the viewer names it, so
// the scene doubles as a map of a trapped-ion experiment.
//
// Every part is tagged where it is built (`markPart` in components.js). A click
// casts a ray through the pointer, picks the nearest tagged surface and shows
// the name and the one-line explanation of that part in the card of the stage.
// The ions are not meshes: their sphere is raymarched inside a box, so the
// inspector tests the sphere of every ion by hand instead of the box.

import * as THREE from "three";
import { COMPONENTS } from "./components.js";
import { state } from "./state.js";
import { isEnglish, qubitLabel, t } from "./utils.js";

// The radius of the sphere that the shader draws (RADIUS_SPHERE in bloch.frag).
const ION_RADIUS = 1.02;
// A pointer that moves less than this many pixels did not drag the camera.
const DRAG_TOLERANCE = 6;
// The least time between two hover checks, in milliseconds: the scene has a
// hundred meshes and the pointer moves faster than that.
const HOVER_INTERVAL = 60;
// A transparent part below this opacity is faded out and cannot be clicked.
const MIN_OPACITY = 0.05;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const sphere = new THREE.Sphere();
const point = new THREE.Vector3();

let card = null;
let nameNode = null;
let detailNode = null;
let closeNode = null;

/** True when the object and all its parents are visible. */
function isShown(object) {
  for (let node = object; node; node = node.parent) {
    if (node.visible === false) return false;
  }
  return true;
}

/** True when the material of the object is opaque enough to be clicked. */
function isSolid(object) {
  const material = object.material;
  if (!material) return false;
  const materials = Array.isArray(material) ? material : [material];
  if (materials.every((item) => item.visible === false)) return false;
  return materials.some((item) => !item.transparent || item.opacity >= MIN_OPACITY);
}

/** The tag of the nearest tagged parent of the object, if any. */
function partOf(object) {
  for (let node = object; node; node = node.parent) {
    if (node.userData && node.userData.part) return node.userData;
  }
  return null;
}

/**
 * The part of the scene under a point of the page, or null. The ion that the
 * ray touches first (within the sphere that the shader draws) competes with the
 * nearest tagged surface.
 */
function pickIon() {
  let nearest = null;
  for (let i = 0; i < state.qubits.length; i++) {
    sphere.center.set(state.qubits[i].x, 0, 0);
    sphere.radius = ION_RADIUS;
    if (!raycaster.ray.intersectSphere(sphere, point)) continue;
    const distance = raycaster.ray.origin.distanceTo(point);
    if (!nearest || distance < nearest.distance) {
      nearest = { distance, part: "ion", qubit: i };
    }
  }
  return nearest;
}

function pickableTag(object) {
  if (!isShown(object) || !isSolid(object)) return null;
  return partOf(object);
}

function pickMesh() {
  const meshes = [];
  state.three.world.traverse((object) => {
    if (object.isMesh) meshes.push(object);
  });
  for (const hit of raycaster.intersectObjects(meshes, false)) {
    const tag = pickableTag(hit.object);
    if (!tag) continue;
    return { distance: hit.distance, part: tag.part, qubit: tag.qubit };
  }
  return null;
}

function closer(ion, surface) {
  if (!surface) return ion;
  if (!ion) return surface;
  return surface.distance < ion.distance ? surface : ion;
}

function pick(clientX, clientY) {
  const canvas = state.three.renderer.domElement;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  pointer.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(pointer, state.three.camera);
  return closer(pickIon(), pickMesh());
}

/** The name and the explanation of a picked part, in the language of the page. */
function describe(target) {
  const entry = COMPONENTS[target.part];
  if (!entry) return null;
  const text = entry[isEnglish() ? "en" : "es"];
  const label = Number.isInteger(target.qubit) ? qubitLabel(target.qubit) : null;
  const fill = (value) => (label === null ? value : value.split("{q}").join(label));
  return { name: fill(text.name), detail: fill(text.detail) };
}

/** Drop the card: nothing picked, or the scene changed. */
export function clearPart() {
  if (card) card.hidden = true;
}

function showPart(target) {
  const text = describe(target);
  if (!text) {
    clearPart();
    return;
  }
  nameNode.textContent = text.name;
  detailNode.textContent = text.detail;
  card.hidden = false;
}

/** Wire the click, the tap, the hover cursor and the close button. */
export function initInspector() {
  card = document.getElementById("partCard");
  if (!state.three.renderer || !card) return;
  nameNode = document.getElementById("partName");
  detailNode = document.getElementById("partDetail");
  closeNode = document.getElementById("partClose");

  document.getElementById("partKicker").textContent =
    t("Componente de la escena", "Scene component");
  closeNode.setAttribute("aria-label", t("Cerrar", "Close"));
  closeNode.addEventListener("click", clearPart);

  const canvas = state.three.renderer.domElement;
  let start = null;
  let lastHover = 0;

  canvas.addEventListener("pointerdown", (event) => {
    start = { x: event.clientX, y: event.clientY, button: event.button };
  });
  window.addEventListener("pointerup", (event) => {
    const from = start;
    start = null;
    // Only a left click (or a tap) that did not drag the camera selects a part.
    if (!from || from.button !== 0 || event.button !== 0) return;
    if (event.target !== canvas) return;
    const moved = Math.hypot(event.clientX - from.x, event.clientY - from.y);
    if (moved > DRAG_TOLERANCE) return;
    const target = pick(event.clientX, event.clientY);
    if (target) showPart(target);
    else clearPart();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || start) return;
    const now = performance.now();
    if (now - lastHover < HOVER_INTERVAL) return;
    lastHover = now;
    canvas.style.cursor = pick(event.clientX, event.clientY) ? "pointer" : "";
  });
  canvas.addEventListener("pointerleave", () => {
    canvas.style.cursor = "";
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !card.hidden) clearPart();
  });
}
