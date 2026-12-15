// The guided lesson card: the objective, milestones, what to watch and the
// prediction of the preloaded circuit that is selected. The Guide button turns
// the mode on and off; the metadata comes from tours.js and the milestone jumps
// go through the controls' callback.

import { runMeasurement } from "./panels.js";
import { resolveTour } from "./tours.js";
import { t } from "./utils.js";

let current = null;
let open = false;
let jumpTo = () => {};

function milestoneNode(item) {
  const li = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "tour-step";
  button.dataset.step = String(item.step);

  const head = document.createElement("span");
  head.className = "tour-step-head";
  const title = document.createElement("b");
  title.textContent = item.title;
  const number = document.createElement("span");
  number.className = "tour-step-num";
  number.textContent = `${t("Paso", "Step")} ${item.step}`;
  head.append(title, number);

  const body = document.createElement("span");
  body.className = "tour-step-body";
  body.textContent = item.body;
  button.append(head, body);
  li.append(button);
  return li;
}

function showGateWhy(why) {
  document.getElementById("tourWhyIntro").textContent = why.intro;
  const list = document.getElementById("tourWhyGates");
  list.innerHTML = "";
  for (const gate of why.gates) {
    const item = document.createElement("li");
    const name = document.createElement("b");
    name.textContent = gate.name + " · ";
    item.append(name, document.createTextNode(gate.text));
    list.appendChild(item);
  }
}

function showTourText(tour) {
  document.getElementById("tourObjective").textContent = tour.objective;
  document.getElementById("tourWatch").textContent = tour.watch;
  showGateWhy(tour.why);

  const list = document.getElementById("tourSteps");
  list.innerHTML = "";
  for (const item of tour.milestones) list.appendChild(milestoneNode(item));

  const prediction = document.getElementById("tourPrediction");
  prediction.hidden = !tour.prediction;
  if (tour.prediction) {
    document.getElementById("tourPredictionText").textContent = tour.prediction.text;
  }
}

/** Keep the tour's measure button in step with the main Measure button. */
export function syncTourMeasure() {
  const measure = document.getElementById("measure");
  const tourMeasure = document.getElementById("tourMeasure");
  if (!measure || !tourMeasure) return;
  tourMeasure.disabled = measure.disabled;
  tourMeasure.title = measure.title;
  tourMeasure.setAttribute("aria-disabled", String(measure.disabled));
}

/** Show the card only while the mode is active, and keep the Guide button in step. */
function syncGuide() {
  const panel = document.getElementById("tourPanel");
  const toggle = document.getElementById("guideToggle");
  const available = Boolean(current);
  const active = open && available;
  if (panel) panel.hidden = !active;
  if (toggle) {
    toggle.disabled = !available;
    toggle.setAttribute("aria-expanded", String(active));
    toggle.title = available
      ? t("Activar o desactivar el recorrido guiado", "Turn the guided tour on or off")
      : t("Este circuito no tiene recorrido guiado", "This circuit has no guided tour");
  }
  syncTourMeasure();
}

/** Build the lesson card for the preloaded circuit whose selector key is `name`. */
export function renderTour(data, name) {
  current = resolveTour(data, name);
  if (!current) {
    document.getElementById("tourSteps").innerHTML = "";
    syncGuide();
    return;
  }
  current.total = data.steps.length;
  showTourText(current);
  updateTourStep(0);
  syncGuide();
}

/** Highlight the milestone reached by the current step. */
export function updateTourStep(stepIndex) {
  if (!current) return;
  const buttons = document.querySelectorAll("#tourSteps .tour-step");
  let active = -1;
  for (let index = 0; index < current.milestones.length; index++) {
    if (current.milestones[index].step <= stepIndex) active = index;
  }
  buttons.forEach((button, index) => {
    button.classList.toggle("done", index < active);
    button.classList.toggle("active", index === active);
    if (index === active) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
}

/** Wire the Guide button, the card controls and the milestone jumps. */
export function initTourPanel(select) {
  jumpTo = select;
  const list = document.getElementById("tourSteps");
  if (!list) return;
  list.addEventListener("click", (event) => {
    const button = event.target.closest(".tour-step");
    if (!button) return;
    jumpTo(Number(button.dataset.step));
  });
  const toggle = document.getElementById("guideToggle");
  if (toggle) {
    toggle.addEventListener("click", () => {
      if (!current) return;
      open = !open;
      syncGuide();
    });
  }
  const close = document.getElementById("tourClose");
  if (close) {
    close.addEventListener("click", () => {
      open = false;
      syncGuide();
      if (toggle) toggle.focus();
    });
  }
  const measure = document.getElementById("tourMeasure");
  if (measure) {
    measure.addEventListener("click", () => {
      if (!current) return;
      jumpTo(current.total);
      runMeasurement();
    });
  }
  syncGuide();
}
