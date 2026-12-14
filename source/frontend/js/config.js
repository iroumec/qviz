// Configuration of the viewer: the sizes, the URLs of the resources, and the
// hooks that a host page may define before the viewer runs.
//
// A host page may define `window.QVIZ_HOST`; every field is optional. Without a
// host, the viewer fetches the shaders and the JSON over HTTP and samples the
// measurement itself.
//   shaders  {vert, frag, lensVert, lensFrag, laserVert, laserFrag, busVert, busFrag}  shader sources
//   circuits [{file, label}]                   what the selector lists
//   load     async (file) -> object            the JSON of a selector entry
//   sample   async (data, step, shots) -> [[bitstring, count], ...]
//   compileQasm async (text) -> object        compiles a circuit written in OpenQASM;
//            it is how the user loads a circuit
//
// The viewer needs Python for `compileQasm` and `sample`. Without a host that gives
// them, host.js asks the local server of resources/scripts/server.py (`make server`).

export const HOST = window.QVIZ_HOST || {};

export const BOX = 2.6;
export const SPACING = 3.0;

// The speed of the keyboard movement (WASD, space and left control), as a
// fraction of the camera distance per second.
export const MOVE_SPEED = 1.0;

// The surface-trap chip under the ion chain. The ions float at y = 0, so the
// top of the substrate sits below them. Two radio-frequency rails flank the
// central channel, and segmented direct-current electrodes sit outside them.
export const TRAP_TOP = -1.6;
export const TRAP_THICKNESS = 0.4;
export const TRAP_DEPTH = 5.0;
export const TRAP_MARGIN = 2.4;
export const TRAP_PAD_SPACING = SPACING / 4;
export const TRAP_PAD_WIDTH = 0.48;
export const TRAP_PAD_LENGTH = 1.0;
export const TRAP_PAD_HEIGHT = 0.07;
export const TRAP_PAD_Z = 1.5;
export const TRAP_RAIL_Z = 0.42;
export const TRAP_RAIL_WIDTH = 0.28;
export const TRAP_RAIL_HEIGHT = 0.055;
export const TRAP_RAIL_MARGIN = 0.65;
export const TRAP_CARRIER_MARGIN = 0.7;
export const TRAP_CARRIER_THICKNESS = 0.32;

// The cutaway vacuum chamber: an octagonal flange around the trapping zone. Its
// radius leaves room for the chip and keeps the optics outside the chamber.
export function chamberRadius(n) {
  const half = ((n - 1) * SPACING) / 2;
  return Math.max(5.0, half + TRAP_MARGIN + 1.0);
}

// The distance from the centre of the chain to the side optics (beam launcher
// and mirror) and to the readout objective, beyond the chamber viewports.
export function opticsDistance(n) {
  return chamberRadius(n) + 1.8;
}

// The horizontal optical layer: the global Raman beam (a cylinder through the
// ions), the phonon guide rail, and the optics around the chain.
export const GLOBAL_BEAM_RADIUS = 0.4;
export const GLOBAL_BEAM_OPACITY = 0.18;
export const RAIL_RADIUS = 0.03;
export const RAIL_EXTRA = 4.0;
export const WAVE_RING_COUNT = 5;
export const WAVE_RING_RADIUS = 0.45;
export const WAVE_RING_TUBE = 0.02;

// At the start of the simulation the global beam is emitted once to prepare the
// ions; INTRO_MS is how long that preparation pulse lasts.
export const INTRO_MS = 1500;

// The decoherence heat of a qubit grows with the steps it has spent idle (not
// addressed by any gate): an ion that nobody uses keeps decohering while the
// others are driven, so it turns red. Coherence decays as exp(-t / T2) with the
// idle time itself, not with the length of the circuit, so the heat is
// 1 - exp(-idle / DECOHERENCE_IDLE_STEPS): the same idle count gives the same
// colour in a short and in a long circuit. DECOHERENCE_IDLE_STEPS is the idle
// count at which the ion is 63 % red; it is exaggerated on purpose, because the
// real idle error of the profiles (1e-4 per step) would not be visible. It
// comes from the step `inactivity` and only grows.
export const DECOHERENCE_IDLE_STEPS = 30;

// A qubit whose Bloch vector is shorter than this is entangled with the rest of
// the register (the register is in a pure state, so the reduced state of one
// qubit is mixed exactly when it is entangled). Its halo is shown, and the shader
// fades the vector and the angle sweeps, which only make sense for a pure state.
export const ENTANGLED_R = 0.98;

// How long a Bloch vector takes to move when the step has no laser pulse that
// sets the time (a VirtualZ, a jump, or a step back), in milliseconds.
export const MOTION_MS = 350;

// The height of the individual laser lens above each ion, and of the ion label.
export const LENS_Y = 3.4;
export const LABEL_Y = 4.9;

// The top of the optical breadboard. The environment and the supports use it.
export const TABLE_TOP = -3.35;

export const VERT_URL = "../shaders/bloch.vert";
export const FRAG_URL = "../shaders/bloch.frag";
export const LENS_VERT_URL = "../shaders/lens.vert";
export const LENS_FRAG_URL = "../shaders/lens.frag";
export const LASER_VERT_URL = "../shaders/laser.vert";
export const LASER_FRAG_URL = "../shaders/laser.frag";
export const BUS_VERT_URL = "../shaders/bus.vert";
export const BUS_FRAG_URL = "../shaders/bus.frag";
export const RAIL_VERT_URL = "../shaders/rail.vert";
export const RAIL_FRAG_URL = "../shaders/rail.frag";

// The volumetric laser beam, one instance per ion. The box spans the segment
// between the ion (LASER_MIN_Y) and the lens (LASER_MAX_Y); it is wide enough
// to contain the glow around the thin core. These are the values to calibrate
// by hand so that the beam meets the lens exactly.
//
// The beam is off by default. It is fired only for the target ions of a native
// gate, and only while the step is applied, so that the gate is seen as a laser
// pulse. The length of the pulse depends on the gate: a GPI2 pulse lasts
// LASER_PULSE_MS, a GPI pulse lasts LASER_GPI_FACTOR times that, and the
// two-qubit entanglers (MS and ZZ) last LASER_ENTANGLER_FACTOR times that.
export const LASER_MIN_Y = 0.0;
export const LASER_MAX_Y = LENS_Y; // the beam leaves the lens of the device
export const LASER_BOX = 0.6;
export const LASER_PULSE_SPEED = 0.0;
export const LASER_PULSE_MS = 650;
export const LASER_GPI_FACTOR = 2;
export const LASER_ENTANGLER_FACTOR = 3;

// The colour of the two-qubit entangler laser (MS and ZZ), in linear RGB: a
// muted sand, so a two-qubit gate is told apart from the cooler white of the
// single-qubit gates without breaking the grey scale of the scene.
export const LASER_ENTANGLER_COLOR = [0.95, 0.84, 0.66];

// The phonon bus: the energy tube that joins the two ions of a two-qubit gate
// while it runs. It passes through the ions in between, because the whole chain
// is one elastic spring.
export const BUS_RADIUS = 0.14;
export const BUS_OPACITY = 0.7;

// The mechanical jiggle of the ions while a two-qubit gate runs. The targets
// swing more than the ions in between (which resonate with the chain), and the
// whole chain settles when the pulse ends.
export const JIGGLE_STRONG = 0.22;
export const JIGGLE_FAINT = 0.08;
export const JIGGLE_SPEED = 0.05;

// The automatic play. It waits at least PLAY_INTERVAL_MS between steps, and
// waits for the laser pulse of the step to finish (plus PLAY_MARGIN_MS) when
// the gate fires one, so a long pulse (MS or ZZ) is never cut in the middle.
export const PLAY_INTERVAL_MS = 700;
export const PLAY_MARGIN_MS = 150;

export const MANIFEST_URL = "../../out/manifest.json";
export const OUT_URL = "../../out/";

export const COMPILE_URL = "../../api/compile";
export const SAMPLE_URL = "../../api/sample";

export const OBJ_URL = "../../resources/models/laser_lens.obj";
export const MTL_URL = "../../resources/models/laser_lens.mtl";

// The readable name, the short label (for the timeline boxes) and the family of
// each native operation.
export const OPERATIONS = {
  gpi: { name: "GPI", short: "GPI", kind: "1q" },
  gpi2: { name: "GPI2", short: "GPI2", kind: "1q" },
  ms: { name: "MS", short: "MS", kind: "2q" },
  zz: { name: "ZZ", short: "ZZ", kind: "2q" },
  virtual_z: { name: "VirtualZ", short: "Z", kind: "vz" },
};

// The selection marker that appears around the ions of a gate when the pointer
// is over it in the timeline: four thin arcs, subtle but visible.
export const SELECTION_COLOR = 0xe6e2d9; // warm white, the colour of a target
export const SELECTION_RADIUS = 1.7;
export const SELECTION_OPACITY = 0.6;
export const SELECTION_FADE_MS = 90; // time constant of the fade

// The strength of the environment light (RoomEnvironment). three.js 0.163 and
// later light the scene with it much more than 0.160 did, which is the version
// that the scene was tuned with; 0.35 gives the same brightness with the 0.186
// that Qollab runs. Older versions ignore it.
export const ENVIRONMENT_INTENSITY = 0.35;
