// The parts of the scene that can be named when the user clicks them, and the
// helper that tags a three.js object with one of them.
//
// The table is plain data: the group that builds an object tags it with one id
// (`markPart`) and the inspector (`inspect.js`) reads the name and the one-line
// explanation in the language of the page. `{q}` is replaced by the label of the
// qubit (q₀) in the parts that belong to one ion.

/** The name and the role of every part, in both languages of the viewer. */
export const COMPONENTS = {
  table: {
    es: {
      name: "Mesa óptica",
      detail: "Base rígida con agujeros roscados donde se montan la cámara de vacío, las bobinas y la óptica; se alarga solo a lo largo de la cadena, con profundidad fija, y las patas aislantes la separan del piso y absorben las vibraciones.",
    },
    en: {
      name: "Optical table",
      detail: "A rigid breadboard with threaded holes that carries the vacuum chamber, the coils and the optics; it stretches only along the chain, with a fixed depth, and its isolation legs separate it from the floor and damp vibrations.",
    },
  },
  floor: {
    es: {
      name: "Piso del laboratorio",
      detail: "Superficie neutra donde apoyan las patas aislantes de la mesa; es el fondo del cuarto y da escala y profundidad a la escena.",
    },
    en: {
      name: "Laboratory floor",
      detail: "A neutral surface where the isolation legs of the table rest; it is the backdrop of the room and gives the scene scale and depth.",
    },
  },
  coil: {
    es: {
      name: "Bobinas de campo magnético",
      detail: "Par de bobinas de cobre devanadas sobre un carrete fuera de la cámara que genera el campo estático (unos pocos gauss) que fija el eje de cuantización; se estiran a lo largo de la cadena con ancho transversal fijo. El visor usa un solo par vertical como esquema (en un laboratorio hay varios pares fijos y el campo suele ir paralelo al chip).",
    },
    en: {
      name: "Magnetic field coils",
      detail: "A pair of copper coils wound on a former outside the chamber that produces the static field (a few gauss) that sets the quantisation axis; they stretch along the chain with a fixed transverse width. The viewer shows one vertical pair as a schematic (a real lab has several fixed pairs, and the field usually runs parallel to the chip surface).",
    },
  },
  post: {
    es: {
      name: "Postes de las bobinas",
      detail: "Sostienen las bobinas fuera de la cámara y las mantienen alineadas con la trampa.",
    },
    en: {
      name: "Coil posts",
      detail: "They hold the coils outside the chamber and keep them aligned with the trap.",
    },
  },
  viewport: {
    es: {
      name: "Cámara de vacío (corte)",
      detail: "Brida octogonal de acero inoxidable con puertos abridados, juntas de cobre y ventanas de vidrio de la cámara de ultraalto vacío, sostenida por postes sobre la mesa. En el visor se estira a lo largo de la cadena con ancho transversal fijo; en un equipo real la cámara no cambia de tamaño con la cantidad de iones. Se muestra como corte para dejar ver la trampa; las ópticas y los haces entran por las ventanas.",
    },
    en: {
      name: "Vacuum chamber (cutaway)",
      detail: "An octagonal stainless-steel flange with bolted ports, copper gaskets and glass viewports of the ultra-high-vacuum chamber, held by posts on the table. The viewer stretches it along the chain with a fixed transverse width; in a real setup the chamber does not grow with the number of ions. It is shown as a cutaway so the trap stays visible; the optics and beams pass through the windows.",
    },
  },
  ionPump: {
    es: {
      name: "Bomba iónica de vacío",
      detail: "Mantiene el ultraalto vacío de la cámara: un campo eléctrico y otro magnético atrapan electrones que ionizan el gas residual y lo implantan en las paredes. Cuelga de un puerto en T de la cámara; las aletas disipan el calor.",
    },
    en: {
      name: "Ion pump",
      detail: "It keeps the chamber under ultra-high vacuum: electric and magnetic fields trap electrons that ionise residual gas and bury it in the walls. It hangs from a tee port of the chamber; the fins dissipate heat.",
    },
  },
  beamLauncher: {
    es: {
      name: "Colimador de fibra con AOM y obturador",
      detail: "Acopla el haz Raman global desde una fibra óptica (el cable sale por el conector trasero) y lo lanza a través de la ventana de la cámara, a lo largo de la cadena. Sobre el cuerpo lleva una caja de modulador acusto-óptico (AOM) con indicador y una hoja de obturador que se aparta cuando el haz se enciende.",
    },
    en: {
      name: "Fiber collimator with AOM and shutter",
      detail: "It couples the global Raman beam from an optical fiber (the cable leaves through the rear connector) and launches it through the chamber window, along the chain. On the body sits an acousto-optic modulator (AOM) housing with an indicator and a shutter blade that lifts out of the beam path while the beam fires.",
    },
  },
  laserRail: {
    es: {
      name: "Riel de direccionamiento",
      detail: "Riel que sostiene las ópticas de direccionamiento individual sobre la cadena. Es una simplificación del visor: en un equipo real los haces se manejan con AOM/AOD y óptica común fuera de la cámara.",
    },
    en: {
      name: "Addressing rail",
      detail: "A rail that holds the individual-addressing optics above the chain. It is a viewer simplification: in a real setup the beams are steered with AOMs/AODs and shared optics outside the chamber.",
    },
  },
  laserHead: {
    es: {
      name: "Cabezal de direccionamiento de {q}",
      detail: "Entrega el haz enfocado sobre el ion {q}. Mientras dispara, un punto de foco y un eje de fase marcan la dirección de la compuerta sobre la esfera. En un equipo real los haces individuales suelen generarse con moduladores AOM o deflectores AOD y óptica común fuera de la cámara; el visor los dibuja como un cabezal por ion.",
    },
    en: {
      name: "Addressing head for {q}",
      detail: "It delivers the focused beam to ion {q}. While it fires, a focus spot and a phase axis mark the gate direction on the sphere. In a real setup the individual beams usually come from AOM modulators or AOD deflectors and shared optics outside the chamber; the viewer draws one head per ion.",
    },
  },
  ion: {
    es: {
      name: "Ion {q}",
      detail: "Átomo atrapado que codifica el qubit {q}. La esfera de Bloch muestra su estado cuántico; la flecha es su vector de estado reducido y su largo indica la pureza. Los tintes de arcilla y de crosstalk marcan la decoherencia por tiempo inactivo y la deriva por vecinos, y un anillo tenue gira con las VirtualZ.",
    },
    en: {
      name: "Ion {q}",
      detail: "A trapped atom that encodes qubit {q}. The Bloch sphere shows its quantum state; the arrow is its reduced state vector and its length shows purity. Clay and crosstalk tints mark decoherence from idle time and unwanted drive from neighbours, and a faint ring turns with VirtualZ rotations.",
    },
  },
  substrate: {
    es: {
      name: "Sustrato de la trampa",
      detail: "Chip de silicio microfabricado con la capa de electrodos de una trampa de Paul superficial. En cadenas de más de cuatro iones, unas juntas oscuras lo dividen en zonas de electrodos que se controlan por separado.",
    },
    en: {
      name: "Trap substrate",
      detail: "A microfabricated silicon chip that carries the electrode layer of a surface-electrode Paul trap. On chains longer than four ions, dark seams split it into separately controlled electrode zones.",
    },
  },
  rfRail: {
    es: {
      name: "Electrodos de RF",
      detail: "Dos rieles que recorren el canal central del chip; la tensión de radiofrecuencia aplicada a ellos genera el potencial dinámico que confina a los iones a una altura fija sobre la superficie. Un pulso tenue en la emisión representa esa radiofrecuencia viva, que se refuerza mientras una compuerta direcciona un ion.",
    },
    en: {
      name: "RF electrodes",
      detail: "Two rails that run along the central channel of the chip; the radio-frequency voltage applied to them creates the dynamic potential that confines the ions at a fixed height above the surface. A faint emissive pulse represents that live radio-frequency drive, which rises while a gate addresses an ion.",
    },
  },
  pad: {
    es: {
      name: "Electrodos de control DC",
      detail: "Electrodos metálicos segmentados a ambos lados de los rieles de RF; con voltajes estáticos definen el pozo axial y la posición de cada ion en la cadena. Se iluminan bajo el ion objetivo y su zona de cuatro iones toma un brillo tenue, como marca del visor.",
    },
    en: {
      name: "DC control electrodes",
      detail: "Segmented metal electrodes on both sides of the RF rails; their static voltages shape the axial potential and the position of each ion in the chain. They glow under the target ion and its four-ion zone picks up a faint shift, as a viewer cue.",
    },
  },
  trapMount: {
    es: {
      name: "Montaje de la trampa",
      detail: "Portachip cerámico con pistas y almohadillas de oro, bonos de hilo hasta el chip y tornillos de fijación, sobre un bloque de cobre que lo sostiene y lo conecta térmicamente con la mesa.",
    },
    en: {
      name: "Trap mount",
      detail: "A ceramic chip carrier with gold traces, bond pads and wire bonds to the chip, held by screws on a copper block that also connects it thermally to the table.",
    },
  },
  raman: {
    es: {
      name: "Haz Raman global y marcadores de polarización",
      detail: "Ilumina toda la cadena a lo largo de su eje; el visor lo enciende al preparar los iones y con cada compuerta. El espejo del otro extremo lo retrorefleja para formar el par de haces contrapropagantes. Una fila de flechas tenues a lo largo de la cadena marca el eje de cuantización vertical y la polarización lineal de la luz Raman.",
    },
    en: {
      name: "Global Raman beam and polarisation markers",
      detail: "It illuminates the whole chain along its axis; the viewer flashes it while the ions are prepared and with every gate. The mirror at the far end retro-reflects it to form the counter-propagating beam pair. A row of faint arrows along the chain marks the vertical quantisation axis and the linear polarisation of the Raman light.",
    },
  },
  guideRail: {
    es: {
      name: "Eje de confinamiento (guía fonónica)",
      detail: "Hilo esquemático que une los centros de los iones a lo largo del eje de la cadena. Entre dos iones marca el tramo que transporta la vibración colectiva (fonón) de una compuerta de dos qubits.",
    },
    en: {
      name: "Confinement axis (phonon guide)",
      detail: "A schematic thread that joins the ion centres along the chain axis. Between two ions it marks the stretch that carries the collective vibration (phonon) of a two-qubit gate.",
    },
  },
  phononWave: {
    es: {
      name: "Ondas fonónicas",
      detail: "Anillos que viajan por la guía mientras dura el acoplamiento entre dos iones (representación esquemática de la oscilación colectiva). Durante la compuerta, la cadena oscila a lo largo de X con la forma de un modo normal axial, con mayor amplitud en los targets.",
    },
    en: {
      name: "Phonon waves",
      detail: "Rings that travel along the guide while two ions are coupled (a schematic representation of the collective oscillation). During the gate, the chain oscillates along X with the shape of an axial normal mode, with the largest amplitude on the targets.",
    },
  },
  readoutLens: {
    es: {
      name: "Objetivo de lectura",
      detail: "Lente de alta apertura numérica que recoge la fluorescencia que emiten los iones al medirlos y la lleva a detectores (PMT o cámara). Su eje es perpendicular a la cadena para separar los iones y su distancia de trabajo queda fija aunque la cadena crezca; durante la medición un cono tenue muestra el ángulo sólido que recoge la lente. En un equipo real suele ir dentro de la cámara o junto a una ventana, mirando desde arriba o de costado.",
    },
    en: {
      name: "Readout objective",
      detail: "A high-numerical-aperture lens that collects the light the ions emit when measured and sends it to detectors (PMTs or a camera). Its axis is perpendicular to the chain so the ions are resolved, and its working distance stays fixed as the chain grows; during measurement a faint cone shows the solid angle the lens collects. In a real setup it usually sits inside the chamber or at a window, looking from above or from the side.",
    },
  },
  mirror: {
    es: {
      name: "Espejo de retroreflexión",
      detail: "Espejo de montaje cinemático que devuelve el haz Raman que atraviesa la cadena, formando el par de haces contrapropagantes; los tornillos ajustan su alineación.",
    },
    en: {
      name: "Retro-reflecting mirror",
      detail: "A kinematic-mount mirror that sends the Raman beam that crosses the chain back, forming the counter-propagating beam pair; its thumbscrews adjust the alignment.",
    },
  },
  stand: {
    es: {
      name: "Soporte de la óptica",
      detail: "Sostiene el colimador, el espejo y el objetivo a la altura de la cadena: base atornillada a la mesa, portalente negro, poste de acero inoxidable y abrazadera.",
    },
    en: {
      name: "Optics stand",
      detail: "It holds the collimator, the mirror and the objective at the height of the chain: a base bolted to the table, a black post holder, a stainless-steel post and a clamp.",
    },
  },
  bus: {
    es: {
      name: "Bus fonónico (esquema)",
      detail: "Tubo de energía entre los dos iones de una compuerta MS o ZZ: el acoplamiento viaja como vibración colectiva de la cadena, no como luz. Es una ayuda visual: la oscilación real es de nanómetros.",
    },
    en: {
      name: "Phonon bus (schematic)",
      detail: "An energy tube between the two ions of an MS or ZZ gate: the coupling travels as a collective vibration of the chain, not as light. It is a visual aid: the real oscillation is nanometres wide.",
    },
  },
};

/**
 * Tag an object of the scene with the component it belongs to, so a click on it
 * (or on any of its children) can name it.
 *
 * `qubit` is the index of the ion for the parts that belong to one ion. The
 * inspector walks up the parents, so tagging a group is enough.
 */
export function markPart(object, id, qubit) {
  object.userData.part = id;
  if (Number.isInteger(qubit)) object.userData.qubit = qubit;
  return object;
}
