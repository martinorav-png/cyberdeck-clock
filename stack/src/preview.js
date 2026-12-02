// The flat preview: the three screens as they would look, without the 3D model.
//
//   preview.html                      all three screens with what they mean, and
//                                     buttons to run time faster
//   preview.html?screen=bottom        one screen filling the whole display, to try
//                                     on a real 1024 x 600 panel (top, middle, bottom)
//   preview.html?screen=top&tilt=0    the same, for a screen tilted another way

import { CONFIG } from "./config.js";
import { createDisplays } from "./display.js";
import { createMaterials } from "./materials.js";
import { createRadiation } from "./radiation.js";

// What each screen shows. Top first, as the screens stand.
const LEGEND = [
  {
    title: "FIG. 1  Top: pulsar map",
    place: "Black space. Lines after the pulsar map on the Pioneer plaque.",
    items: [
      "White lines: hours. At 13:xx, 13 whole lines; the 14th grows from nothing at 13:00 to whole at 14:00",
      "Each finished line carries its hour in binary past its spike: cross tick 1, thick dash 0. The growing line has none yet",
      "Grain: the tips of the month spikes, radiating. Colour up close, grey from a step away",
      "A line keeps going through a spike, but breaks into dots inside it; thicker spike, sparser dots",
    ],
  },
  {
    title: "FIG. 2  Middle: field",
    place: "The air in between: one slow wave, running round the spikes like sea round rocks.",
    items: [
      "The wave rises from the bottom left and bends, reflects and breaks round every spike",
      "White rings round the spikes, like foam round rocks: they join round close spikes and swell as each wave passes",
      "Colours build up through every ten minutes: two dim blue steps at :x0, more steps, colour and light each minute, a washy oil-spill rainbow at :x9",
      "Every ten minutes the colours bleed further apart; they reset at the hour",
    ],
  },
  {
    title: "FIG. 3  Bottom: earth",
    place: "Inverted: pale spikes on black, nothing behind them.",
    items: [
      "Shadows follow the sun, typed out of the current second: 07070707…",
      "Subtle shadows soften and fade with distance; they widen as the minute fills",
      "Pale spikes: months",
    ],
  },
];

const SPEEDS = [
  { label: "Live", rate: 1 },
  { label: "1 min / s", rate: 60 },
  { label: "1 hour / s", rate: 3600 },
  { label: "1 day / s", rate: 86400 },
];

const params = new URLSearchParams(location.search);
const only = ["bottom", "middle", "top"].indexOf(params.get("screen")); // -1 = all three
const tilt = params.has("tilt") ? Number(params.get("tilt")) : CONFIG.pivot.pitch.rest;

// The time shown. At speed 1 it is the real time; faster speeds run on from it.
let rate = 1;
let startReal = Date.now();
let startShown = Date.now();
function clock() {
  return new Date(startShown + (Date.now() - startReal) * rate);
}
function setRate(next) {
  startShown = next === 1 ? Date.now() : clock().getTime(); // Live jumps back to now
  startReal = Date.now();
  rate = next;
}

// The same screens as in the 3D model, so the pictures match it exactly.
// They are never put in a scene: only their pose and canvases are used.
const built = createDisplays(CONFIG, createMaterials(), (side, y) => [side === "left" ? -130 : 130, y, 0]);
built.displays.forEach((d) => d.setPitch(tilt));
const field = createRadiation({ add() {} }, built.displays, clock);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

const page = document.getElementById("page");

if (only >= 0) {
  document.title = `${["Bottom · earth", "Middle · field", "Top · pulsar map"][only]} — Stack preview`;
  document.body.classList.add("panel");
  page.append(built.displays[only].canvas);
} else {
  const controls = el("div", "controls");
  const buttons = SPEEDS.map((speed) => {
    const button = el("button", speed.rate === 1 ? "on" : "", speed.label);
    button.addEventListener("click", () => {
      setRate(speed.rate);
      buttons.forEach((b) => b.classList.toggle("on", b === button));
    });
    return button;
  });
  const readout = el("span");
  readout.id = "clock";
  controls.append(...buttons, readout);
  page.append(controls);

  [2, 1, 0].forEach((index, row) => {
    const legend = el("div", "legend");
    legend.append(el("h2", "", LEGEND[row].title), el("p", "place", LEGEND[row].place));
    const list = el("ul");
    LEGEND[row].items.forEach((item) => list.append(el("li", "", item)));
    const fullScreen = el("a", "full-screen-link", "Open full-screen preview ↗");
    fullScreen.href = `?screen=${["bottom", "middle", "top"][index]}`;
    fullScreen.target = "_blank";
    fullScreen.rel = "noopener";
    legend.append(list, fullScreen);
    const screen = el("section", "screen");
    screen.append(built.displays[index].canvas, legend);
    page.append(screen);
  });

  // The time in numbers, only here on the preview page, so it can be checked.
  setInterval(() => {
    readout.textContent = clock().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium" });
  }, 200);
}

let last = performance.now();
function frame(t) {
  field.update(Math.min((t - last) / 1000, 0.05));
  last = t;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
