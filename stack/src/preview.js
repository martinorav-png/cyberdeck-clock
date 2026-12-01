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
    title: "01 Top: cosmos",
    place: "Black space, where the radiation comes from.",
    items: [
      "Sun: one spike for each hour gone today; every sixth is longer",
      "Sun and stars circle once a day",
      "Moon: thin on the 1st of the month, full on the last day",
      "Low in the sky, faint clusters of stars spell the year; unlike the rest they never turn",
      "Pale spikes: one for each month of the year so far",
      "Each second a ray arrives: a pale streak and a burst",
    ],
  },
  {
    title: "02 Middle: waves",
    place: "The dark red-brown air in between.",
    items: [
      "Thick bone rings: tens of minutes",
      "Thin bone rings: single minutes",
      "Each month spike sends out rings; they move out one step a second",
      "Each second's ray leaves a ring spreading from where it passed",
      "Thin red spikes: one for each day of the month so far",
    ],
  },
  {
    title: "03 Bottom: earth",
    place: "Dust and buried danger. The spike field comes out of it.",
    items: [
      "Spike shadows: the hour, read against the 24 carved marks",
      "Thorn signs mark 00, 06, 12 and 18 (midnight points to the front)",
      "Trails: one for each second of this minute; every tenth is heavy",
      "The ground darkens towards midnight",
      "Black spikes: months; red spikes: days",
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
    legend.append(list);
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
