// Guided tours for the preloaded circuits. Each tour is plain metadata: an
// objective, a few milestones that point into the compiled sequence, what to
// watch and an optional prediction. It never changes the JSON contract.

import { isEnglish } from "./utils.js";

const text = (es, en) => ({ es, en });

const milestone = (id, target, titleEs, titleEn, bodyEs, bodyEn) => ({
  id,
  target,
  title: text(titleEs, titleEn),
  body: text(bodyEs, bodyEn),
});

const START = { kind: "start" };
const END = { kind: "end" };
const QUEUE = ["ms", "zz"];
const first = { kind: "nth-operation", operations: QUEUE, n: 1 };
const second = { kind: "nth-operation", operations: QUEUE, n: 2 };
const last = { kind: "last-operation", operations: QUEUE };
const fraction = (at) => ({ kind: "fraction", at });

// Why the processor uses this small native gate set, shared by every tour.
const GATE_WHY = {
  intro: text(
    "El procesador no ejecuta h ni cx tal cual: los traduce a unas pocas compuertas nativas, que son lo que el hardware puede hacer con láseres y con la vibración de la cadena.",
    "The processor does not run h or cx as such: it lowers them to a few native gates that match what the hardware can do with lasers and with the vibration of the chain."
  ),
  gates: [
    {
      name: "GPI / GPI2",
      text: text(
        "Un pulso de láser sobre un ion gira su estado alrededor de un eje del ecuador. GPI es un medio giro (π) y GPI2 un cuarto de giro (π/2); la fase φ elige el eje, no el ángulo.",
        "A laser pulse on one ion rotates its state about an equatorial axis. GPI is a half turn (π) and GPI2 a quarter turn (π/2); the phase φ chooses the axis, not the angle."
      ),
    },
    {
      name: "VirtualZ",
      text: text(
        "No lleva pulso: se corre la fase de las compuertas siguientes de ese mismo ion. Por eso dura 0 µs y casi no agrega error.",
        "It has no pulse: it shifts the phase of the later gates on that same ion. That is why it lasts 0 µs and adds almost no error."
      ),
    },
    {
      name: "MS / ZZ",
      text: text(
        "Dos iones se acoplan a través de un modo colectivo de vibración de la cadena. El ángulo θ dice cuánto entrelazan (0 = nada, 0.25 = máximo); Aria usa MS y Forte, ZZ.",
        "Two ions couple through a collective motional mode of the chain. The angle θ sets how much they entangle (0 = none, 0.25 = maximum); Aria uses MS and Forte uses ZZ."
      ),
    },
  ],
};

const TOURS = {
  bell: {
    objective: text(
      "Ver cómo una compuerta de dos iones convierte |00⟩ en un par de Bell entrelazado.",
      "Watch a two-ion gate turn |00⟩ into an entangled Bell pair."
    ),
    watch: text(
      "La esfera de cada ion se encoge hasta desaparecer durante el entangler: un vector de Bloch nulo indica entrelazamiento. Al final, cada qubit marca 50 % de probabilidad de medir 1.",
      "Each ion's sphere shrinks to nothing during the entangler: a zero Bloch vector means entanglement. At the end both qubits read a 50 % chance of measuring 1."
    ),
    prediction: text(
      "Al medir el estado final salen 00 y 11 con ~50 % cada uno; las correlaciones se conservan y 01 o 10 son muy raros.",
      "Measuring the final state gives 00 and 11 with ~50 % each; the correlations are kept and 01 or 10 are very rare."
    ),
    milestones: [
      milestone("start", START,
        "Estado inicial |00⟩",
        "Initial state |00⟩",
        "Los dos iones apuntan a |0⟩, arriba en sus esferas de Bloch.",
        "Both ions point to |0⟩, up on their Bloch spheres."),
      milestone("entangler", first,
        "Entrelazamiento",
        "Entanglement",
        "La compuerta MS actúa sobre q0 y q1; los vectores se acortan y la información pasa al estado conjunto.",
        "The MS gate acts on q0 and q1; the vectors shorten and the information moves into the joint state."),
      milestone("end", END,
        "Par de Bell",
        "Bell pair",
        "El estado final es un par de Bell: medir un qubit determina el resultado del otro.",
        "The final state is a Bell pair: measuring one qubit determines the other's result."),
    ],
  },
  bell_distant: {
    objective: text(
      "Ver un entrelazador de dos iones que conecta q0 y q2 saltando el ion intermedio.",
      "Watch a two-ion entangler connect q0 and q2 while skipping the ion in between."
    ),
    watch: text(
      "El bus fonónico y la oscilación de la cadena cruzan q1 aunque no sea target. q1 conserva su vector de Bloch: el entrelazamiento queda entre los extremos.",
      "The phonon bus and the chain oscillation cross q1 even though it is not a target. q1 keeps its Bloch vector: the entanglement lives between the ends."
    ),
    prediction: text(
      "Al medir, q0 y q2 coinciden (00 o 11 en los extremos, ~50 % cada caso) y q1 permanece en 0.",
      "When measured, q0 and q2 agree (00 or 11 at the ends, ~50 % each) while q1 stays in 0."
    ),
    milestones: [
      milestone("start", START,
        "Estado inicial |000⟩",
        "Initial state |000⟩",
        "Los tres iones empiezan en |0⟩; q1 quedará como espectador.",
        "All three ions start in |0⟩; q1 will stay as a spectator."),
      milestone("entangler", first,
        "Entrelazador no local",
        "Non-local entangler",
        "La compuerta de dos qubits une q0 y q2 directamente; el ion central no recibe el láser pero sí siente el modo colectivo.",
        "The two-qubit gate links q0 and q2 directly; the middle ion gets no laser light but feels the collective mode."),
      milestone("end", END,
        "Extremos correlacionados",
        "Correlated ends",
        "El estado final entrelaza los extremos de la cadena sin tocar la compuerta sobre q1.",
        "The final state entangles the ends of the chain without acting on q1."),
    ],
  },
  ghz3: {
    objective: text(
      "Construir el estado GHZ (|000⟩ + |111⟩)/√2 encadenando dos compuertas entrelazadoras.",
      "Build the GHZ state (|000⟩ + |111⟩)/√2 with a chain of two entanglers."
    ),
    watch: text(
      "Tras el primer MS, q0 y q1 quedan entrelazados; el segundo suma a q2. Los tres vectores se acortan a medida que crece el entrelazamiento global.",
      "After the first MS, q0 and q1 are entangled; the second one joins q2. All three vectors shorten as the global entanglement grows."
    ),
    prediction: text(
      "Al medir, los tres qubits coinciden: 000 o 111 con ~50 % cada uno.",
      "When measured, all three qubits agree: 000 or 111 with ~50 % each."
    ),
    milestones: [
      milestone("start", START,
        "Estado inicial |000⟩",
        "Initial state |000⟩",
        "Tres iones en |0⟩, listos para compartir un solo estado entrelazado.",
        "Three ions in |0⟩, ready to share one entangled state."),
      milestone("first", first,
        "Primer par entrelazado",
        "First entangled pair",
        "La primera MS entrelaza q0 y q1; sus esferas pierden longitud.",
        "The first MS entangles q0 and q1; their spheres lose length."),
      milestone("second", second,
        "GHZ completo",
        "Full GHZ",
        "La segunda MS incorpora a q2 al estado colectivo.",
        "The second MS brings q2 into the collective state."),
      milestone("end", END,
        "Tres qubits correlacionados",
        "Three correlated qubits",
        "Cualquier medición individual coincide con las otras dos.",
        "Any individual measurement agrees with the other two."),
    ],
  },
  qft3: {
    objective: text(
      "Ver la transformada cuántica de Fourier de 3 qubits aplicada al estado base |101⟩.",
      "Watch the 3-qubit quantum Fourier transform applied to the basis state |101⟩."
    ),
    watch: text(
      "Los primeros pasos preparan |101⟩ con compuertas GPI. Después, las Hadamard, las fases VirtualZ y las MS entre pares acumulan la interferencia de la QFT; las fases relativas se ven en las amplitudes, no en las probabilidades marginales.",
      "The first steps prepare |101⟩ with GPI gates. Then Hadamards, VirtualZ phases and pairwise MS gates build the QFT interference; relative phases live in the amplitudes, not in the marginal probabilities."
    ),
    prediction: text(
      "Al medir la base computacional, los 8 bitstrings aparecen con ~12,5 % cada uno. El histograma uniforme no muestra las fases, que distinguen a la QFT de una mezcla clásica.",
      "Measuring in the computational basis gives all 8 bitstrings with ~12.5 % each. The uniform histogram hides the phases that separate the QFT from a classical mixture."
    ),
    milestones: [
      milestone("start", START,
        "Entrada |000⟩",
        "Input |000⟩",
        "Los pasos iniciales preparan el estado base |101⟩ antes de transformarlo.",
        "The opening steps prepare the basis state |101⟩ before transforming it."),
      milestone("pairs", first,
        "Primera fase controlada",
        "First controlled phase",
        "Hadamards y fases controladas empiezan a mezclar los qubits par a par.",
        "Hadamards and controlled phases start mixing the qubits pair by pair."),
      milestone("closing", last,
        "Cierre de fases",
        "Closing phases",
        "Las últimas rotaciones controladas y VirtualZ completan la interferencia.",
        "The final controlled rotations and VirtualZ finish the interference."),
      milestone("end", END,
        "Salida uniforme",
        "Uniform output",
        "La QFT de un estado base reparte la probabilidad por igual entre las ocho salidas.",
        "The QFT of a basis state spreads the probability evenly over the eight outcomes."),
    ],
  },
  grover2: {
    objective: text(
      "Ver una iteración de Grover amplificar el estado marcado |11⟩ hasta probabilidad 1.",
      "Watch one Grover iteration amplify the marked state |11⟩ to probability 1."
    ),
    watch: text(
      "Primero se prepara la superposición uniforme. El oráculo invierte la fase de |11⟩ sin cambiar las probabilidades; la difusión convierte esa fase en probabilidad y los dos qubits terminan en 1.",
      "First the uniform superposition is prepared. The oracle flips the phase of |11⟩ without changing probabilities; diffusion turns that phase into probability and both qubits end in 1."
    ),
    prediction: text(
      "El estado final es exactamente |11⟩: al medir sale 11 con probabilidad 1, salvo los errores del modelo.",
      "The final state is exactly |11⟩: measuring gives 11 with probability 1, apart from the noise model."
    ),
    milestones: [
      milestone("start", START,
        "Estado inicial |00⟩",
        "Initial state |00⟩",
        "Los dos iones parten de |0⟩ antes de crear la superposición.",
        "Both ions start in |0⟩ before the superposition is created."),
      milestone("oracle", first,
        "Oráculo de fase",
        "Phase oracle",
        "La compuerta de dos qubits implementa el oráculo que marca |11⟩ con un signo negativo.",
        "The two-qubit gate implements the oracle that marks |11⟩ with a minus sign."),
      milestone("diffusion", second,
        "Difusión",
        "Diffusion",
        "La segunda compuerta de dos qubits refleja el estado y convierte la fase en población.",
        "The second two-qubit gate reflects the state and turns the phase into population."),
      milestone("end", END,
        "Estado marcado |11⟩",
        "Marked state |11⟩",
        "Las rotaciones finales alinean los dos qubits con |1⟩.",
        "The final rotations align both qubits with |1⟩."),
    ],
  },
  grover3: {
    objective: text(
      "Ver dos iteraciones de Grover llevar el estado marcado |101⟩ de 1/8 a 0,945.",
      "Watch two Grover iterations raise the marked state |101⟩ from 1/8 to 0.945."
    ),
    watch: text(
      "Cada iteración alterna el oráculo (una fase que no cambia las probabilidades) con la difusión (que la transforma en amplitud). Mirá cómo p(|1⟩) de cada qubit se separa del 0,5 y converge hacia 1, 0 y 1.",
      "Each iteration alternates the oracle (a phase that leaves probabilities unchanged) with diffusion (which turns it into amplitude). Watch each qubit's p(|1⟩) leave 0.5 and converge toward 1, 0 and 1."
    ),
    prediction: text(
      "Al medir sale 101 con probabilidad ~94,5 %; los otros siete bitstrings comparten ~5,5 %, ~0,78 % cada uno.",
      "Measuring gives 101 with ~94.5 % probability; the other seven bitstrings share ~5.5 %, ~0.78 % each."
    ),
    milestones: [
      milestone("start", START,
        "Superposición uniforme",
        "Uniform superposition",
        "Los tres qubits se preparan en una superposición de las ocho cadenas.",
        "The three qubits are prepared in a superposition of all eight strings."),
      milestone("oracle", first,
        "Primer oráculo",
        "First oracle",
        "La primera MS aplica la fase del oráculo al estado |101⟩.",
        "The first MS applies the oracle phase to |101⟩."),
      milestone("iteration", { kind: "nth-operation", operations: QUEUE, n: 12 },
        "Fin de la primera iteración",
        "End of the first iteration",
        "La difusión completó la primera vuelta y la probabilidad de |101⟩ ya es mayor que la de los demás.",
        "Diffusion closes the first pass and |101⟩ already outweighs the other states."),
      milestone("end", END,
        "Amplificación final",
        "Final amplification",
        "La segunda iteración concentra casi toda la probabilidad en |101⟩.",
        "The second iteration concentrates almost all probability on |101⟩."),
    ],
  },
  shor: {
    objective: text(
      "Ver el orden de 2 módulo 15 con el registro de conteo de 3 qubits y el de trabajo de 4.",
      "Watch the order of 2 modulo 15 with a 3-qubit counting register and a 4-qubit work register."
    ),
    watch: text(
      "El registro de trabajo arranca en |1⟩ y el de conteo en superposición. Los cswaps controlados multiplican por 2 y por 4 módulo 15. La QFT inversa sobre q0..q2 convierte las fases acumuladas en picos de probabilidad.",
      "The work register starts in |1⟩ and the counting register in superposition. Controlled cswaps multiply by 2 and by 4 modulo 15. The inverse QFT on q0..q2 turns the accumulated phases into probability peaks."
    ),
    prediction: text(
      "Al medir, los tres qubits de conteo (q0..q2) dan 0, 2, 4 o 6, 25 % cada uno. El registro de trabajo puede variar; lo que importa es la distribución del conteo.",
      "When measured, the three counting qubits (q0..q2) give 0, 2, 4 or 6, 25 % each. The work register can vary; the counting distribution is what matters."
    ),
    milestones: [
      milestone("start", START,
        "Preparación de registros",
        "Preparing the registers",
        "El registro de trabajo se inicializa en |1⟩ y el de conteo en superposición.",
        "The work register is set to |1⟩ and the counting register to a superposition."),
      milestone("multiply", fraction(0.75),
        "Exponenciación modular",
        "Modular exponentiation",
        "Las multiplicaciones controladas por 2 y por 4 actúan sobre el registro de trabajo.",
        "The controlled multiplications by 2 and by 4 act on the work register."),
      milestone("iqft", last,
        "QFT inversa",
        "Inverse QFT",
        "Las compuertas finales sobre q0..q2 interfieren las fases y dejan los picos del orden.",
        "The final gates on q0..q2 interfere the phases and leave the order peaks."),
      milestone("end", END,
        "Picos 0, 2, 4 y 6",
        "Peaks 0, 2, 4 and 6",
        "El registro de conteo marca los múltiplos que revelan el orden 4.",
        "The counting register marks the multiples that reveal the order 4."),
    ],
  },
  deutsch_jozsa: {
    objective: text(
      "Distinguir en una sola consulta si una función es constante o balanceada.",
      "Tell in a single query whether a function is constant or balanced."
    ),
    watch: text(
      "Las Hadamard dejan las entradas en superposición y la ancilla en |−⟩. Cada CNOT del oráculo balanceado deja una fase (−1) en la amplitud; las Hadamard finales la convierten en un patrón de probabilidad.",
      "Hadamards put the inputs in superposition and the ancilla in |−⟩. Each CNOT of the balanced oracle leaves a phase (−1) in the amplitude; the final Hadamards turn it into a probability pattern."
    ),
    prediction: text(
      "Al medir el estado final, las entradas q0..q2 dan 111 con certeza; la ancilla q3 puede aparecer 0 o 1 con 50 % cada uno.",
      "Measuring the final state gives 111 on inputs q0..q2 with certainty; the ancilla q3 may read 0 or 1 with 50 % each."
    ),
    milestones: [
      milestone("start", START,
        "Superposición y ancilla",
        "Superposition and ancilla",
        "Las Hadamard preparan las entradas y dejan la ancilla en |−⟩.",
        "Hadamards prepare the inputs and leave the ancilla in |−⟩."),
      milestone("oracle", first,
        "Consulta al oráculo",
        "Oracle query",
        "El primer CNOT del oráculo de paridad deja una fase en la superposición.",
        "The first CNOT of the parity oracle leaves a phase on the superposition."),
      milestone("last", last,
        "Última consulta",
        "Last query",
        "El tercer CNOT completa la paridad de las tres entradas.",
        "The third CNOT completes the parity of the three inputs."),
      milestone("end", END,
        "Resultado balanceado",
        "Balanced result",
        "Las Hadamard finales alinean las entradas con 111.",
        "The final Hadamards align the inputs with 111."),
    ],
  },
  bernstein_vazirani: {
    objective: text(
      "Leer la cadena secreta 101 con una sola consulta al oráculo.",
      "Read the secret string 101 with a single oracle query."
    ),
    watch: text(
      "El oráculo conecta solo las entradas cuyo bit del secreto es 1 (q0 y q2) a la ancilla. Las Hadamard finales convierten esas fases en un patrón de bits que coincide con el secreto.",
      "The oracle connects only the inputs whose secret bit is 1 (q0 and q2) to the ancilla. The final Hadamards turn those phases into a bit pattern that matches the secret."
    ),
    prediction: text(
      "Al medir, las entradas q0..q2 dan 101 con certeza (q2=1, q1=0, q0=1); la ancilla q3 puede aparecer 0 o 1 con 50 % cada uno.",
      "Measuring gives 101 on inputs q0..q2 with certainty (q2=1, q1=0, q0=1); the ancilla q3 may read 0 or 1 with 50 % each."
    ),
    milestones: [
      milestone("start", START,
        "Superposición y ancilla",
        "Superposition and ancilla",
        "Las Hadamard preparan las tres entradas y la ancilla en |−⟩.",
        "Hadamards prepare the three inputs and the ancilla in |−⟩."),
      milestone("oracle", first,
        "Primer bit del secreto",
        "First secret bit",
        "El CNOT con q0 marca el bit menos significativo del secreto.",
        "The CNOT with q0 marks the least significant secret bit."),
      milestone("last", last,
        "Último bit del secreto",
        "Last secret bit",
        "El CNOT con q2 marca el bit más significativo; q1 no se conecta porque su bit es 0.",
        "The CNOT with q2 marks the most significant bit; q1 stays unconnected because its bit is 0."),
      milestone("end", END,
        "Secreto 101",
        "Secret 101",
        "Las Hadamard finales dejan el registro de entrada en |101⟩.",
        "The final Hadamards leave the input register in |101⟩."),
    ],
  },
  adder_n2_1_1: {
    objective: text(
      "Sumar 1 + 1 en un registro de 2 qubits con la QFT de Draper.",
      "Add 1 + 1 on a 2-qubit register with the Draper QFT adder."
    ),
    watch: text(
      "La QFT pasa el registro a=q0,q1 al dominio de fases; las rotaciones controladas con b=q2,q3 suman la fase; la QFT inversa devuelve el resultado a la base computacional. El registro b no se modifica.",
      "The QFT moves register a=q0,q1 into the phase domain; controlled rotations with b=q2,q3 add the phase; the inverse QFT returns the result to the computational basis. Register b is left unchanged."
    ),
    prediction: text(
      "Al medir el estado final sale 0110 con probabilidad 1 (lectura q3q2q1q0): a=2 en q0,q1 y b=1 en q2,q3.",
      "Measuring the final state gives 0110 with probability 1 (q3q2q1q0 order): a=2 on q0,q1 and b=1 on q2,q3."
    ),
    milestones: [
      milestone("start", START,
        "Preparar 1 + 1",
        "Preparing 1 + 1",
        "Las primeras compuertas preparan a=1 en q0 y b=1 en q2.",
        "The opening gates prepare a=1 on q0 and b=1 on q2."),
      milestone("qft", first,
        "QFT del registro a",
        "QFT of register a",
        "Las compuertas de dos qubits implementan las fases controladas de la transformada.",
        "The two-qubit gates implement the controlled phases of the transform."),
      milestone("sum", fraction(0.5),
        "Suma en el dominio de fases",
        "Addition in the phase domain",
        "Las rotaciones controladas entre a y b acumulan la fase que representa a + b.",
        "The controlled rotations between a and b accumulate the phase that represents a + b."),
      milestone("iqft", last,
        "QFT inversa",
        "Inverse QFT",
        "La transformada inversa devuelve el registro a a la base computacional.",
        "The inverse transform returns register a to the computational basis."),
      milestone("end", END,
        "Resultado 0110",
        "Result 0110",
        "El registro a vale 2 (10 en q1q0) y b sigue valiendo 1 (01 en q3q2).",
        "Register a holds 2 (10 in q1q0) and b still holds 1 (01 in q3q2)."),
    ],
  },
};

function localized(value) {
  return value && isEnglish() ? value.en : value && value.es;
}

function isQueueStep(step, operations) {
  return Boolean(step) && operations.includes(step.operation);
}

function nthQueue(steps, operations, wanted) {
  if (!Number.isInteger(wanted) || wanted < 1) return null;
  let count = 0;
  for (let index = 0; index < steps.length; index++) {
    if (!isQueueStep(steps[index], operations)) continue;
    count += 1;
    if (count === wanted) return index + 1;
  }
  return null;
}

function lastQueue(steps, operations) {
  for (let index = steps.length - 1; index >= 0; index--) {
    if (isQueueStep(steps[index], operations)) return index + 1;
  }
  return null;
}

function fractionStep(steps, at) {
  if (!steps.length) return null;
  const value = Number.isFinite(at) ? at : 0;
  const clamped = Math.max(0, Math.min(1, value));
  return Math.max(0, Math.min(steps.length, Math.round(steps.length * clamped)));
}

function operationStep(steps, target) {
  const operations = target.operations || [];
  if (target.kind === "nth-operation") return nthQueue(steps, operations, target.n);
  return lastQueue(steps, operations);
}

function resolveStepTarget(data, target) {
  if (!target || !data || !Array.isArray(data.steps)) return null;
  const steps = data.steps;
  if (target.kind === "start") return 0;
  if (target.kind === "end") return steps.length ? steps.length : null;
  if (target.kind === "fraction") return fractionStep(steps, target.at);
  if (target.kind === "nth-operation" || target.kind === "last-operation") {
    return operationStep(steps, target);
  }
  return null;
}

function circuitKey(name) {
  const raw = String(name || "").trim();
  if (!raw || raw.startsWith("file:")) return "";
  const base = raw.split(/[\\/]/).pop().toLowerCase();
  return base.endsWith(".json") ? base.slice(0, -5) : base;
}

function resolvedPrediction(tour) {
  if (!tour.prediction) return null;
  return { text: localized(tour.prediction) };
}

function resolvedMilestones(data, tour) {
  const milestones = [];
  for (const item of tour.milestones) {
    const step = resolveStepTarget(data, item.target);
    if (step === null) continue;
    milestones.push({
      id: item.id,
      step,
      title: localized(item.title),
      body: localized(item.body),
    });
  }
  return milestones;
}

/**
 * Resolve the guided tour of a preloaded circuit for the loaded visualization.
 * Candidate keys come from the selector (`bell.json`, Qollab's `bell`); files
 * loaded by hand (`file:...`) have no guided tour. Returns null when there is
 * no tour or none of its milestones can be placed in the sequence.
 */
export function resolveTour(data, name) {
  const key = circuitKey(name);
  const source = key ? TOURS[key] : null;
  if (!source) return null;
  const milestones = resolvedMilestones(data, source);
  if (!milestones.length) return null;
  return {
    key,
    objective: localized(source.objective),
    watch: localized(source.watch),
    why: {
      intro: localized(GATE_WHY.intro),
      gates: GATE_WHY.gates.map((gate) => ({
        name: gate.name,
        text: localized(gate.text),
      })),
    },
    prediction: resolvedPrediction(source),
    milestones,
  };
}
