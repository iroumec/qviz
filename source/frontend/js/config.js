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

// The speed of the keyboard movement (WASD, space up and Q down), as a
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
export const TRAP_ZONE_SIZE = 4;

// Optical cue constants: collection cone and polarization/quantization markers.
export const COLLECTION_CONE_OPACITY = 0.08;
export const POLARIZATION_MARKERS = 9;

// The cutaway vacuum chamber: an octagonal flange stretched along the trap
// axis so that the schematic chain fits, with a fixed half-width on Z. In a
// real apparatus the chamber does not grow with the number of trapped ions:
// it stays the same centimetre-scale vessel around a microscopic chain. The
// viewer stretches the enclosure only along X, so the transverse clearance and
// the readout objective keep a realistic working distance.
export const CHAMBER_HALF_Z = 5.0;
export function chamberHalfX(n) {
  const half = ((n - 1) * SPACING) / 2;
  return Math.max(CHAMBER_HALF_Z, half + TRAP_MARGIN + 1.0);
}

// The beam launcher and mirror sit just beyond the chamber ends along X. The
// readout objective sits at a fixed distance on the -Z side.
export function beamDistance(n) {
  return chamberHalfX(n) + 1.8;
}
export const READOUT_DISTANCE = CHAMBER_HALF_Z + 1.8;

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

// The decoherence heat of a qubit grows with the time it has spent idle (not
// addressed by any gate): an ion that nobody uses keeps decohering while the
// others are driven, so it turns red. Coherence decays as exp(-t / T2) with the
// idle time itself; the viewer combines the step count of the JSON `inactivity`
// with the didactic physical idle time (`DECOHERENCE_IDLE_US`), so an ion left
// idle while other gates run degrades faster than one in a circuit of only
// VirtualZ steps. DECOHERENCE_IDLE_STEPS is the idle count at which the step
// term gives 63 % of the decay; it is exaggerated on purpose, because the real
// idle error of the profiles (1e-4 per step) would not be visible.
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
// between the ion (LASER_MIN_Y) and the lens (LENS_Y); it is wide enough
// to contain the glow around the thin core. These are the values to calibrate
// by hand so that the beam meets the lens exactly.
//
// The beam is off by default. It is fired only for the target ions of a native
// gate, and only while the step is applied, so that the gate is seen as a laser
// pulse. The visual length is proportional to the didactic gate duration in
// `GATE_DURATION_US`: LASER_PULSE_MS is the GPI2 reference, doubled for GPI
// and tripled for a quarter-turn MS/ZZ, then scaled by the playback speed.
export const LASER_MIN_Y = 0.0;
export const LASER_BOX = 0.6;
export const LASER_PULSE_MS = 650;

// The colour of the two-qubit entangler laser (MS and ZZ), in linear RGB: a
// muted sand, so a two-qubit gate is told apart from the cooler white of the
// single-qubit gates without breaking the grey scale of the scene.
export const LASER_ENTANGLER_COLOR = [0.95, 0.84, 0.66];

// The monochrome species tints of the single-qubit beams, in linear RGB. The
// current IonQ systems (Aria, Harmony and Forte) are ytterbium, so they share
// the faint violet tint; an unknown backend stays neutral. Barium is a future
// platform and has no tint here.
const LASER_YTTERBIUM_TINT = [0.9, 0.86, 0.93];
const LASER_NEUTRAL_TINT = [0.88, 0.88, 0.88];

/** The linear RGB tint of the laser for the species of a backend name. */
export function laserTintFor(backend) {
  const name = String(backend || "").toLowerCase();
  const ytterbium = name.includes("aria") || name.includes("harmony") || name.includes("forte");
  return ytterbium ? LASER_YTTERBIUM_TINT : LASER_NEUTRAL_TINT;
}

// The visual signature of each native gate in the volumetric beam shader. They
// are schematic: the real pulses differ by pulse area, detuning and modulation
// rather than by colour. A single-qubit carrier (GPI and GPI2, form 0) is a
// focused beam with a fine Rabi ripple; GPI is wider, brighter and twice as long
// as GPI2. MS (form 1) is a wide beam whose envelope beats along the optical
// axis, echoing the bichromatic red/blue sideband drive. ZZ (form 2) is an
// amplitude-modulated, phase-insensitive pulse with a slower crossed beat. The
// radius and energy are in scene units; beat is radians per scene unit and
// speed is radians per second of the shader clock. VirtualZ fires no laser.
export const LASER_GATE_STYLES = {
  gpi: {
    form: 0, radius: 0.026, energy: 0.012, beat: 7.0, speed: 4.2, strength: 1.15,
  },
  gpi2: {
    form: 0, radius: 0.015, energy: 0.006, beat: 10.0, speed: 2.8, strength: 0.85,
  },
  ms: {
    form: 1, radius: 0.034, energy: 0.032, beat: 5.0, speed: 6.0, strength: 1.0,
  },
  zz: {
    form: 2, radius: 0.030, energy: 0.026, beat: 3.2, speed: 3.6, strength: 0.95,
  },
};

// Didactic physical duration of every native gate, in microseconds. The
// default profile keeps the same proportions as the hardware: a GPI is twice
// a GPI2 and an MS/ZZ gate is three times a GPI2 for a quarter-turn entangling
// angle. These are order-of-magnitude values for the viewer, not a calibration
// of a particular machine.
export const GATE_DURATION_US = {
  gpi2: 20, gpi: 40, ms: 60, zz: 60, virtual_z: 0,
};
const MS_REFERENCE_ANGLE = 0.25;

// Estimated timing profiles of the reference machines, in microseconds. Every
// profile is a didactic estimate, not a calibration: IonQ publishes roughly
// 135 us for an Aria single-qubit gate and 600 us for a two-qubit gate, while
// Quantinuum examples fall in 1-10 us (single) and 100-200 us (two-qubit)
// ranges and its official documentation does not publish exact gate times.
// The `didactic` profile is the fallback for unknown or local backends.
export const TIMING_PROFILES = {
  didactic: {
    id: "didactic",
    estimated: true,
    gates: { ...GATE_DURATION_US },
    singleQRangeUs: { min: 20, max: 40 },
    twoQRangeUs: { min: 60, max: 60 },
    source: "Didactic order-of-magnitude proportions (not a calibration)",
  },
  ionq: {
    id: "ionq",
    estimated: true,
    gates: { gpi2: 135, gpi: 135, ms: 600, zz: 600, virtual_z: 0 },
    singleQRangeUs: { min: 135, max: 135 },
    twoQRangeUs: { min: 600, max: 600 },
    source: "IonQ Aria/Harmony/Forte published system timing (approx. 135 us 1Q, 600 us 2Q)",
  },
  quantinuum: {
    id: "quantinuum",
    estimated: true,
    gates: { gpi2: 5.5, gpi: 5.5, ms: 150, zz: 150, virtual_z: 0 },
    singleQRangeUs: { min: 1, max: 10 },
    twoQRangeUs: { min: 100, max: 200 },
    source: "Quantinuum published examples (about 1-10 us 1Q, 100-200 us 2Q); exact gate times are not published",
  },
};

/** The estimate timing profile of a backend display name. */
export function timingProfileFor(backend) {
  const name = String(backend || "").toLowerCase();
  if (name.includes("quantinuum")) return TIMING_PROFILES.quantinuum;
  const ionq = name.includes("ionq") || name.includes("aria")
    || name.includes("harmony") || name.includes("forte");
  return ionq ? TIMING_PROFILES.ionq : TIMING_PROFILES.didactic;
}

/**
 * Estimated physical duration of a native operation in microseconds, using a
 * timing profile, a backend display name, or the didactic fallback.
 */
export function gateDurationUs(operation, angle, profileOrBackend = null) {
  const profile = typeof profileOrBackend === "string"
    ? timingProfileFor(profileOrBackend)
    : profileOrBackend || TIMING_PROFILES.didactic;
  const base = (profile.gates && profile.gates[operation]) ?? GATE_DURATION_US[operation] ?? 0;
  if ((operation === "ms" || operation === "zz") && typeof angle === "number") {
    return base * Math.max(0.25, Math.abs(angle) / MS_REFERENCE_ANGLE);
  }
  return base;
}

/**
 * Physical laser phase of a logical native phase, in radians.
 *
 * A VirtualZ rotation advances the phase reference of the later gates, so the
 * hardware pulse uses `phi_logical - virtual_z[q]` (spec.md §6.1). The sign
 * is verified against the native gate matrices.
 */
export function physicalPhase(logicalPhase, virtualZ) {
  const logical = Number.isFinite(logicalPhase) ? logicalPhase : 0;
  const accumulated = Number.isFinite(virtualZ) ? virtualZ : 0;
  return logical - accumulated;
}

// Playback speed choices. They scale the visual pulse and the time bar without
// changing the physical duration that the panels show.
export const TIME_SCALES = [0.25, 0.5, 1, 2];
export const VIRTUAL_Z_MS = 360;

// Phase/axis cues drawn around a target ion while its gate runs.
export const PHASE_CUE_RADIUS = 1.18;
export const PHASE_CUE_OPACITY = 0.85;
export const VIRTUAL_Z_RADIUS = 1.32;

// Crosstalk and heating cues derived from the existing JSON fields. A neighbor
// ion picks up a small amount of drive while an adjacent ion is addressed, and
// idle physical time adds to the step-count decoherence.
export const CROSSTALK_RANGE = 1.7;
export const CROSSTALK_STRENGTH = 0.32;
export const DECOHERENCE_IDLE_US = 360;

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

// The axial normal-mode motion of an MS/ZZ gate. The chain oscillates along X
// with a standing-wave shape (a normal mode of the chain), not with a generic
// vertical jiggle; the targets move according to their amplitude in that mode.
export const PHONON_MODE_AMPLITUDE = 0.2;
export const PHONON_MODE_SPEED = 0.045;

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
