// The three.js addon the viewer needs. It is loaded with a fallback, so that
// the viewer still starts without the environment light when it cannot be
// resolved.

import * as THREE from "three";

async function load(importer, fallback) {
  try {
    return await importer();
  } catch (error) {
    console.warn("QViz: a three.js addon could not be loaded", error);
    return fallback;
  }
}

export const { RoomEnvironment } = await load(
  () => import("three/addons/environments/RoomEnvironment.js"),
  { RoomEnvironment: class extends THREE.Scene { dispose() {} } }
);
