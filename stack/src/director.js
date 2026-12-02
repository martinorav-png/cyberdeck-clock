// The director: a small shot editor for demo videos of the stack.
//
// The camera move is a list of keyframes. Each keyframe is a view, held as an
// orbit round a target (azimuth, elevation, distance, lens), and the camera glides
// through them on one smooth curve. A keyframe can ease to a stop, or be a cut.
// The screens run on a clock tied to video time, so scrubbing, playing and
// recording all show the same thing. The picture is rendered at the video's own
// size and scaled to fit the window: what you see is what records.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CONFIG } from "./config.js";
import { createMaterials } from "./materials.js";
import { createFrame } from "./frame.js?v=connected-posts-2";
import { createDisplays } from "./display.js";
import { createLighting, createEnvironment, createStage } from "./lighting.js";
import { createRadiation } from "./radiation.js";

const FORMATS = {
  "1080p": { label: "1920 × 1080 · 16:9", size: [1920, 1080] },
  "4k": { label: "3840 × 2160 · 16:9 4K", size: [3840, 2160] },
  vertical: { label: "1080 × 1920 · 9:16", size: [1080, 1920] },
  square: { label: "1080 × 1080 · 1:1", size: [1080, 1080] },
};

// The opening edit: one glide from far out, turning and sinking straight in to the
// bottom screen, then rising slowly past each screen to the top one.
// Screens are at about 72, 224 and 376 mm up.
const DEFAULT_KEYS = [
  { time: 0, label: "Establishing", stop: true, cut: false,
    pose: { target: [0, 230, 0], az: -80, el: 16, dist: 2300, fov: 28 } },
  { time: 6, label: "Bottom screen", stop: false, cut: false,
    pose: { target: [0, 74, 8], az: -8, el: 30, dist: 360, fov: 30 } },
  { time: 12, label: "Top screen", stop: true, cut: false,
    pose: { target: [0, 384, 8], az: 12, el: 30, dist: 360, fov: 30 } },
];

const DEFAULTS = {
  format: "1080p",
  fps: 60,
  duration: 13, // a one-second hold on the top screen before the end
  start: "", // the screens' time at 0 s; empty = when the page opened
  rate: 1, // screen seconds per video second
  field: "realism",
  frame: true,
  frameColor: "#a7adb3",
  grid: false,
  background: "#808080",
  lighting: "default",
  keys: DEFAULT_KEYS,
};

const STORE = "stack-director-v1";
const clone = (value) => JSON.parse(JSON.stringify(value));

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved && Array.isArray(saved.keys)) return { ...clone(DEFAULTS), ...saved };
  } catch {
    // Storage can be blocked or hold something unreadable: start fresh.
  }
  return clone(DEFAULTS);
}

const settings = load();
function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(settings));
  } catch {
    // Nothing to do: the edit still works for this visit.
  }
}

// --- Scene ------------------------------------------------------------------

const stage = document.getElementById("stage");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1); // the canvas is the video: exact pixels
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.append(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
const environment = createEnvironment(scene, renderer);
const lighting = createLighting(scene);
const floor = createStage(scene, CONFIG);
const materials = createMaterials();
const frame = createFrame(CONFIG, materials);
const displays = createDisplays(CONFIG, materials, frame.anchorFor);
scene.add(frame.group, displays.group);

const opened = Date.now();
let playhead = 0; // video seconds
function screenTime() {
  const start = settings.start ? new Date(settings.start).getTime() : opened;
  return new Date((Number.isFinite(start) ? start : opened) + playhead * settings.rate * 1000);
}
const radiation = createRadiation(scene, displays.displays, screenTime);
// Let the spikes finish growing and the wave fill the screen before the first frame.
for (let i = 0; i < 160; i += 1) radiation.update(0.05);

const maxAniso = renderer.capabilities.getMaxAnisotropy();
for (const display of displays.displays) display.texture.anisotropy = maxAniso;

const camera = new THREE.PerspectiveCamera(30, 16 / 9, 10, 9000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = false;
controls.screenSpacePanning = true;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };

// Free: the camera was moved by hand and no longer sits on the path.
let free = false;
controls.addEventListener("start", () => {
  free = true;
  stopPlaying();
});

function applyLook() {
  scene.background = new THREE.Color(settings.background);
  document.body.style.background = settings.background;
  frame.verticals.visible = frame.horizontals.visible = frame.bracing.visible = settings.frame;
  materials.metal.color.set(settings.frameColor);
  floor.grid.visible = settings.grid;
  radiation.setMode(settings.field);
}

let lightingRequest = 0;
async function applyLighting() {
  const request = ++lightingRequest;
  try {
    const apply = await environment.prepare(settings.lighting);
    if (request !== lightingRequest) return;
    apply();
    lighting.setStudio(settings.lighting === "studio");
  } catch (error) {
    console.error("Lighting could not load", error);
  }
}

function resize() {
  const [width, height] = FORMATS[settings.format].size;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  const box = stage.getBoundingClientRect();
  const margin = document.body.classList.contains("clean") ? 0 : 24;
  const scale = Math.min((box.width - margin) / width, (box.height - margin) / height);
  canvas.style.width = `${Math.max(1, width * scale)}px`;
  canvas.style.height = `${Math.max(1, height * scale)}px`;
}
new ResizeObserver(resize).observe(stage);

// --- The camera path -----------------------------------------------------------

const RAD = Math.PI / 180;

function poseToCamera(pose) {
  const [tx, ty, tz] = pose.target;
  const el = pose.el * RAD;
  const az = pose.az * RAD;
  camera.position.set(
    tx + pose.dist * Math.cos(el) * Math.sin(az),
    ty + pose.dist * Math.sin(el),
    tz + pose.dist * Math.cos(el) * Math.cos(az),
  );
  controls.target.set(tx, ty, tz);
  camera.lookAt(controls.target);
  if (camera.fov !== pose.fov) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
}

// The current view as a pose. Azimuth is unwrapped to sit nearest `near`, so the
// camera never spins the long way round to reach it.
function cameraToPose(near = 0) {
  const offset = camera.position.clone().sub(controls.target);
  const dist = offset.length();
  let az = Math.atan2(offset.x, offset.z) / RAD;
  az += Math.round((near - az) / 360) * 360;
  const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
  return {
    target: controls.target.toArray().map((n) => round(n)),
    az: round(az),
    el: round(Math.asin(THREE.MathUtils.clamp(offset.y / dist, -1, 1)) / RAD),
    dist: round(dist),
    fov: round(camera.fov),
  };
}

const sortedKeys = () => [...settings.keys].sort((a, b) => a.time - b.time);

// Pose as numbers that blend well: distance in log, so zooms feel even.
const toVector = (p) => [p.target[0], p.target[1], p.target[2], p.az, p.el, Math.log(p.dist), p.fov];
const fromVector = (v) => ({ target: [v[0], v[1], v[2]], az: v[3], el: v[4], dist: Math.exp(v[5]), fov: v[6] });

// One smooth curve through the keyframes, in two parts:
//  - Speed at each passing key comes from its neighbours (monotone, PCHIP-style),
//    weighted by how long each side lasts. Where a value turns round (the camera
//    drops to a screen, then rises) its speed there is zero, so the path never
//    overshoots a key and swings back: no dip below a screen, no zoom past it.
//    Speeds are capped at twice the slower side so the curve stays monotone.
//  - Each span is a quintic Hermite with no acceleration at its ends. Leaving and
//    reaching a stop is then soft (smootherstep), not the sudden push of a cubic,
//    and there is no jolt in acceleration as the camera passes a key.
// A stop key has no speed; a cut starts a new curve.
function keySpeeds(run, vs) {
  return run.map((key, j) => {
    if (key.stop || j === 0 || j === run.length - 1) return vs[j].map(() => 0);
    const before = key.time - run[j - 1].time;
    const after = run[j + 1].time - key.time;
    return vs[j].map((v, c) => {
      const a = (v - vs[j - 1][c]) / before;
      const b = (vs[j + 1][c] - v) / after;
      if (a * b <= 0) return 0; // turning round: rest here
      const w1 = 2 * after + before;
      const w2 = after + 2 * before;
      const m = (w1 + w2) / (w1 / a + w2 / b);
      const cap = 2 * Math.min(Math.abs(a), Math.abs(b));
      return Math.sign(m) * Math.min(Math.abs(m), cap);
    });
  });
}

function poseAt(t) {
  const keys = sortedKeys();
  if (!keys.length) return null;
  // The run of keys between the last cut at or before `t` and the next cut.
  let from = 0;
  for (let i = 1; i < keys.length; i += 1) if (keys[i].cut && keys[i].time <= t) from = i;
  let to = from + 1;
  while (to < keys.length && !keys[to].cut) to += 1;
  const run = keys.slice(from, to);
  if (t <= run[0].time || run.length === 1) return run[0].pose;
  const last = run[run.length - 1];
  if (t >= last.time) return last.pose;

  let i = 0;
  while (run[i + 1].time < t) i += 1;
  const vs = run.map((k) => toVector(k.pose));
  const speeds = keySpeeds(run, vs);
  const h = run[i + 1].time - run[i].time;
  const s = h > 0 ? (t - run[i].time) / h : 1;
  const m0 = speeds[i];
  const m1 = speeds[i + 1];
  const s3 = s * s * s;
  const s4 = s3 * s;
  const s5 = s4 * s;
  const h0 = 1 - 10 * s3 + 15 * s4 - 6 * s5;
  const h1 = s - 6 * s3 + 8 * s4 - 3 * s5;
  const h2 = -4 * s3 + 7 * s4 - 3 * s5;
  const h3 = 10 * s3 - 15 * s4 + 6 * s5;
  return fromVector(vs[i].map((p0, c) =>
    h0 * p0 + h1 * h * m0[c] + h2 * h * m1[c] + h3 * vs[i + 1][c]));
}

function followPath() {
  free = false;
  const pose = poseAt(playhead);
  if (pose) poseToCamera(pose);
}

// --- Playback and recording --------------------------------------------------

let playing = false;
let recorder = null;

function startPlaying() {
  if (playhead >= settings.duration - 1e-3) playhead = 0;
  playing = true;
  followPath();
  ui.setPlaying(true);
}

function stopPlaying() {
  if (!playing) return;
  playing = false;
  ui.setPlaying(false);
  if (recorder && recorder.state === "recording") recorder.stop();
  if (document.body.classList.contains("clean")) leaveClean();
}

function pickMime() {
  const options = [
    "video/mp4;codecs=avc1.640033",
    "video/mp4;codecs=avc1",
    "video/mp4",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  return options.find((type) => window.MediaRecorder && MediaRecorder.isTypeSupported(type));
}

function record() {
  const mimeType = pickMime();
  if (!mimeType) {
    alert("This browser cannot record a canvas. Try Chrome, or use Clean playback with a screen recorder.");
    return;
  }
  const [width, height] = FORMATS[settings.format].size;
  const stream = canvas.captureStream(settings.fps);
  const chunks = [];
  recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: Math.min(60e6, Math.round(width * height * settings.fps * 0.2)), // ≈25 Mbps at 1080p60
  });
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  recorder.onstop = () => {
    document.body.classList.remove("recording");
    stream.getTracks().forEach((track) => track.stop());
    const blob = new Blob(chunks, { type: mimeType });
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `stack-demo-${stamp}.${mimeType.startsWith("video/mp4") ? "mp4" : "webm"}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    recorder = null;
    ui.setRecording(false);
  };
  playhead = 0;
  followPath();
  document.body.classList.add("recording");
  ui.setRecording(true);
  recorder.start();
  startPlaying();
}

function enterClean() {
  document.body.classList.add("clean");
  resize();
  playhead = 0;
  startPlaying();
}

function leaveClean() {
  document.body.classList.remove("clean");
  resize();
}

window.addEventListener("keydown", (event) => {
  if (event.target.closest("input, select, textarea")) return;
  if (event.key === "Escape" && document.body.classList.contains("clean")) {
    stopPlaying();
    leaveClean();
  } else if (event.key === " ") {
    event.preventDefault();
    if (playing) stopPlaying();
    else startPlaying();
  }
});

// --- Editor -------------------------------------------------------------------

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function button(text, onClick, className) {
  const node = el("button", className, text);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

function field(label, control) {
  const wrap = el("label", "field");
  wrap.append(el("span", null, label), control);
  return wrap;
}

function check(label, value, onChange) {
  const wrap = el("label", "check");
  const input = el("input");
  input.type = "checkbox";
  input.checked = value;
  input.addEventListener("change", () => onChange(input.checked));
  wrap.append(input, el("span", null, label));
  return wrap;
}

function numberInput(value, { min, max, step }, onChange) {
  const input = el("input");
  input.type = "number";
  Object.assign(input, { min, max, step, value });
  input.addEventListener("change", () => {
    const n = Number(input.value);
    if (Number.isFinite(n)) onChange(n);
  });
  return input;
}

function formatRate(rate) {
  const round = (n) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
  if (rate < 1.05) return "real time";
  if (rate < 60) return `${round(rate)} s / s`;
  if (rate < 3600) return `${round(rate / 60)} min / s`;
  if (rate < 86400) return `${round(rate / 3600)} h / s`;
  return `${round(rate / 86400)} days / s`;
}

const ui = (() => {
  const panel = document.getElementById("panel");
  const playButton = document.getElementById("play");
  const recordButton = document.getElementById("record");
  const readout = document.getElementById("readout");
  const track = document.getElementById("track");
  const segments = document.getElementById("segments");
  const ruler = document.getElementById("ruler");
  const head = document.getElementById("playhead");

  playButton.addEventListener("click", () => (playing ? stopPlaying() : startPlaying()));
  document.getElementById("to-start").addEventListener("click", () => {
    stopPlaying();
    playhead = 0;
    followPath();
  });
  recordButton.addEventListener("click", () => {
    if (recorder) stopPlaying();
    else record();
  });

  // Scrub: drag along the track.
  const scrubTo = (event) => {
    const box = track.getBoundingClientRect();
    playhead = THREE.MathUtils.clamp((event.clientX - box.left) / box.width, 0, 1) * settings.duration;
    followPath();
  };
  track.addEventListener("pointerdown", (event) => {
    if (recorder) return;
    stopPlaying();
    track.setPointerCapture(event.pointerId);
    scrubTo(event);
    const move = (e) => scrubTo(e);
    track.addEventListener("pointermove", move);
    track.addEventListener("pointerup", () => track.removeEventListener("pointermove", move), { once: true });
  });

  panel.append(
    el("h1", null, "Stack director"),
    el("p", "note", "Orbit the view to frame a shot, then set it on a keyframe. The camera glides through the keyframes; scrub the bar below to check it. Space plays."),
  );

  // Video
  panel.append(el("p", "section", "Video"));
  const format = el("select");
  for (const [value, { label }] of Object.entries(FORMATS)) format.append(new Option(label, value));
  format.value = settings.format;
  format.addEventListener("change", () => {
    settings.format = format.value;
    save();
    resize();
  });
  const fps = el("select");
  for (const value of [30, 60]) fps.append(new Option(`${value} fps`, String(value)));
  fps.value = String(settings.fps);
  fps.addEventListener("change", () => {
    settings.fps = Number(fps.value);
    save();
  });
  const duration = numberInput(settings.duration, { min: 1, max: 120, step: 0.5 }, (n) => {
    settings.duration = Math.max(1, n);
    playhead = Math.min(playhead, settings.duration);
    save();
    renderTrack();
  });
  panel.append(field("Size", format), field("Rate", fps), field("Length s", duration));

  // Screens
  panel.append(el("p", "section", "Screens"));
  const start = el("input");
  start.type = "datetime-local";
  start.step = "1";
  start.value = settings.start;
  start.addEventListener("change", () => {
    settings.start = start.value;
    save();
  });
  const nowButton = button("Now", () => {
    settings.start = "";
    start.value = "";
    save();
  });
  const startRow = el("div", "row");
  startRow.append(start, nowButton);
  nowButton.style.flex = "0 0 auto";

  const MAX_RATE = 86400;
  const speed = el("input");
  speed.type = "range";
  speed.min = "0";
  speed.max = String(Math.log10(MAX_RATE));
  speed.step = "0.01";
  speed.value = String(Math.log10(settings.rate));
  const speedLabel = el("span", null, formatRate(settings.rate));
  speed.addEventListener("input", () => {
    settings.rate = Math.round(10 ** Number(speed.value));
    speedLabel.textContent = formatRate(settings.rate);
    save();
  });
  const speedBox = el("div");
  speedBox.append(speed, speedLabel);
  speedLabel.className = "note";
  const clockReadout = el("p", "note", "");
  panel.append(
    el("p", "note", "Clock at 0 s (empty = when the page opened):"),
    startRow,
    field("Speed", speedBox),
    clockReadout,
  );

  const realism = button("Realism", () => setField("realism"));
  const simulation = button("Simulation", () => setField("simulation"));
  function setField(mode) {
    settings.field = mode;
    realism.setAttribute("aria-pressed", String(mode === "realism"));
    simulation.setAttribute("aria-pressed", String(mode === "simulation"));
    applyLook();
    save();
  }
  const fieldRow = el("div", "row");
  fieldRow.append(realism, simulation);
  panel.append(fieldRow);
  setField(settings.field);

  // Look
  panel.append(el("p", "section", "Look"));
  const background = el("input");
  background.type = "color";
  background.value = settings.background;
  background.addEventListener("input", () => {
    settings.background = background.value;
    applyLook();
    save();
  });
  const light = el("select");
  light.append(new Option("Default", "default"), new Option("Studio HDRI", "studio"));
  light.value = settings.lighting;
  light.addEventListener("change", () => {
    settings.lighting = light.value;
    applyLighting();
    save();
  });
  const frameColor = el("input");
  frameColor.type = "color";
  frameColor.value = settings.frameColor;
  frameColor.addEventListener("input", () => {
    settings.frameColor = frameColor.value;
    applyLook();
    save();
  });
  panel.append(
    field("Backdrop", background),
    field("Frame", frameColor),
    field("Light", light),
    check("Frame", settings.frame, (on) => {
      settings.frame = on;
      applyLook();
      save();
    }),
    check("Grid", settings.grid, (on) => {
      settings.grid = on;
      applyLook();
      save();
    }),
  );

  // Keyframes
  panel.append(el("p", "section", "Camera keyframes"));
  const list = el("div");
  const addRow = el("div", "row");
  addRow.append(button("+ Keyframe here", () => {
    const keys = sortedKeys();
    const before = keys.filter((k) => k.time <= playhead).pop();
    settings.keys.push({
      time: Math.round(playhead * 10) / 10,
      label: `Shot ${settings.keys.length + 1}`,
      stop: false,
      cut: false,
      pose: cameraToPose(before ? before.pose.az : 0),
    });
    save();
    renderKeys();
    renderTrack();
  }, "primary"));
  panel.append(list, addRow);

  function renderKeys() {
    list.replaceChildren();
    const keys = sortedKeys();
    keys.forEach((key, index) => {
      const box = el("div", "shot");
      box.dataset.time = String(key.time);
      const top = el("div", "shot-head");
      const name = el("input");
      name.type = "text";
      name.value = key.label;
      name.addEventListener("change", () => {
        key.label = name.value;
        save();
        renderTrack();
      });
      const time = numberInput(key.time, { min: 0, max: 600, step: 0.1 }, (n) => {
        key.time = Math.max(0, n);
        save();
        renderKeys();
        renderTrack();
      });
      time.style.width = "7ch";
      time.title = "Time in seconds";
      const remove = button("×", () => {
        settings.keys.splice(settings.keys.indexOf(key), 1);
        save();
        renderKeys();
        renderTrack();
      });
      remove.title = "Delete keyframe";
      top.append(name, time, remove);

      const actions = el("div", "pose");
      const goTo = button("Go to", () => {
        stopPlaying();
        playhead = Math.min(key.time, settings.duration);
        followPath();
      });
      const setView = button("Set from view", () => {
        const previous = keys[index - 1];
        key.pose = cameraToPose(previous ? previous.pose.az : key.pose.az);
        save();
        free = false;
        renderKeys();
      });
      setView.title = "Store the current camera view in this keyframe";
      actions.append(el("span", null, `${key.time}s`), goTo, setView);

      const p = key.pose;
      const info = el("p", "note", `az ${p.az}° · el ${p.el}° · ${Math.round(p.dist)} mm · ${p.fov}° lens`);
      info.style.marginTop = "6px";
      const fov = numberInput(p.fov, { min: 8, max: 80, step: 1 }, (n) => {
        p.fov = THREE.MathUtils.clamp(n, 8, 80);
        save();
        if (!playing) followPath();
        renderKeys();
      });
      const options = el("div", "row");
      options.append(
        check("Ease to a stop", key.stop, (on) => {
          key.stop = on;
          save();
        }),
        check("Cut", key.cut, (on) => {
          key.cut = on;
          save();
          renderTrack();
        }),
      );
      box.append(top, actions, info, field("Lens °", fov), options);
      list.append(box);
    });
    highlight();
  }

  // Output
  panel.append(el("p", "section", "Output"));
  const outRow = el("div", "row");
  outRow.append(button("Clean playback", enterClean), button("Record", () => recordButton.click(), "rec"));
  panel.append(
    outRow,
    el("p", "note", "Record plays the edit once and saves the video (MP4 where the browser can, otherwise WebM) at the size above. Clean playback fills the window for your own screen recorder; Esc stops it."),
  );

  // Edit
  panel.append(el("p", "section", "Edit file"));
  const fileRow = el("div", "row");
  const importInput = el("input");
  importInput.type = "file";
  importInput.accept = "application/json,.json";
  importInput.hidden = true;
  importInput.addEventListener("change", async () => {
    const file = importInput.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.keys)) throw new Error("No keyframes in that file");
      Object.assign(settings, clone(DEFAULTS), data);
      save();
      location.reload();
    } catch (error) {
      alert(`Could not read that edit: ${error.message}`);
    }
  });
  fileRow.append(
    button("Export", () => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([JSON.stringify(settings, null, 2)], { type: "application/json" }));
      link.download = "stack-demo-edit.json";
      link.click();
    }),
    button("Import", () => importInput.click()),
    button("Reset", () => {
      if (!confirm("Replace this edit with the default one?")) return;
      Object.assign(settings, clone(DEFAULTS));
      save();
      location.reload();
    }),
  );
  panel.append(fileRow, importInput, el("p", "note", "The edit saves itself in this browser."));

  // The bar: one segment per shot, with a handle on every keyframe and at the end.
  // `scale` is how many seconds the bar spans; it only differs from the length
  // while the end is being dragged out.
  const handles = el("div", "handles");
  track.append(handles);

  function renderTrack(scale = settings.duration) {
    segments.replaceChildren();
    handles.replaceChildren();
    const keys = sortedKeys().filter((k) => k.time < settings.duration);
    const edges = [0, ...keys.map((k) => k.time), settings.duration];
    const names = ["", ...keys.map((k) => (k.cut ? `✂ ${k.label}` : k.label))];
    for (let i = 0; i < edges.length - 1; i += 1) {
      const width = edges[i + 1] - edges[i];
      if (width <= 0) continue;
      const seg = el("div", "segment", names[i]);
      seg.style.flex = `${width} 0 0`;
      seg.dataset.from = String(edges[i]);
      seg.dataset.to = String(edges[i + 1]);
      segments.append(seg);
    }
    if (scale > settings.duration) {
      const spare = el("div");
      spare.style.flex = `${scale - settings.duration} 0 0`;
      segments.append(spare);
    }

    for (const key of keys) {
      if (key.time <= 0) continue;
      addHandle(key.time / scale, `Drag to move “${key.label}”. Shift pushes the later shots along.`, (event) => dragKey(event, key));
    }
    addHandle(settings.duration / scale, "Drag to change the video length", dragEnd).classList.add("is-end");

    ruler.replaceChildren();
    const step = scale > 40 ? 5 : 1;
    for (let s = 0; s <= scale; s += step) {
      const tick = el("span", null, String(s));
      Object.assign(tick.style, { position: "absolute", left: `${(s / scale) * 100}%`, transform: "translateX(-50%)" });
      if (s === 0) tick.style.transform = "none";
      ruler.append(tick);
    }
  }

  function addHandle(at, title, onDown) {
    const handle = el("div", "handle");
    handle.style.left = `${at * 100}%`;
    handle.title = title;
    handle.addEventListener("pointerdown", (event) => {
      event.stopPropagation(); // not a scrub
      event.preventDefault();
      if (recorder) return;
      stopPlaying();
      onDown(event);
    });
    handles.append(handle);
    return handle;
  }

  // Follow the pointer until it is let go. The bar is rebuilt as it moves, so the
  // listeners sit on the window rather than on the handle.
  function drag(event, onMove) {
    const pxPerSecond = track.getBoundingClientRect().width / settings.duration;
    const x0 = event.clientX;
    document.body.style.cursor = "col-resize";
    const move = (e) => onMove(Math.round(((e.clientX - x0) / pxPerSecond) * 10) / 10, e.shiftKey);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.cursor = "";
      duration.value = String(settings.duration);
      playhead = Math.min(playhead, settings.duration);
      save();
      renderTrack();
      renderKeys();
      followPath();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const GAP = 0.1; // the shortest a shot can be, in seconds

  function dragKey(event, key) {
    const keys = sortedKeys();
    const index = keys.indexOf(key);
    const previous = keys[index - 1];
    const later = keys.slice(index + 1);
    const start = { time: key.time, later: later.map((k) => k.time), duration: settings.duration };
    const scale = settings.duration;
    drag(event, (delta, ripple) => {
      const low = (previous ? previous.time : 0) + GAP;
      if (ripple) {
        // Push everything after along with it, so later shots keep their lengths.
        const shift = Math.max(low, start.time + delta) - start.time;
        key.time = round1(start.time + shift);
        later.forEach((k, i) => (k.time = round1(start.later[i] + shift)));
        settings.duration = round1(Math.max(1, start.duration + shift));
      } else {
        const high = (later[0] ? later[0].time : start.duration) - GAP;
        key.time = round1(THREE.MathUtils.clamp(start.time + delta, low, high));
        later.forEach((k, i) => (k.time = start.later[i]));
        settings.duration = start.duration;
      }
      playhead = key.time;
      followPath();
      renderTrack(Math.max(scale, settings.duration));
    });
  }

  function dragEnd(event) {
    const lastKey = sortedKeys().filter((k) => k.time < settings.duration).pop();
    const start = settings.duration;
    drag(event, (delta) => {
      settings.duration = round1(Math.max(1, (lastKey ? lastKey.time : 0) + GAP, start + delta));
      renderTrack(Math.max(start, settings.duration));
    });
  }

  const round1 = (n) => Math.round(n * 10) / 10;

  let lastHighlight = "";
  function highlight() {
    const keys = sortedKeys();
    const current = keys.filter((k) => k.time <= playhead + 1e-6).pop();
    const key = current ? String(current.time) : "";
    for (const seg of segments.children) {
      seg.classList.toggle("is-current", playhead >= Number(seg.dataset.from) && playhead < Number(seg.dataset.to));
    }
    if (key === lastHighlight && list.querySelector(".is-current")) return;
    lastHighlight = key;
    for (const box of list.children) box.classList.toggle("is-current", box.dataset.time === key);
  }

  let clockText = "";
  function tick() {
    head.style.left = `${(playhead / settings.duration) * 100}%`;
    readout.textContent = `${playhead.toFixed(1)} / ${settings.duration.toFixed(1)} s`;
    const text = screenTime().toLocaleString("en-GB", {
      weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    if (text !== clockText) clockReadout.textContent = `Screens show ${(clockText = text)}`;
    highlight();
  }

  function setPlaying(on) {
    playButton.textContent = on ? "Pause" : "Play";
  }

  function setRecording(on) {
    recordButton.textContent = on ? "Stop" : "Record";
    playButton.disabled = on;
  }

  renderKeys();
  renderTrack();
  return { tick, setPlaying, setRecording };
})();

// --- Run ------------------------------------------------------------------------

applyLook();
applyLighting();
resize();
followPath();

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (playing) {
    playhead += dt;
    if (playhead >= settings.duration) {
      playhead = settings.duration;
      followPath();
      stopPlaying();
    } else {
      followPath();
    }
  } else if (free) {
    controls.update();
  }
  radiation.update(Math.min(dt, 0.05));
  ui.tick();
  renderer.render(scene, camera);
});
