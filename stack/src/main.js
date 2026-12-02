import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createNavigation } from "./navigation.js";
import { CONFIG } from "./config.js";
import { createMaterials } from "./materials.js";
import { createFrame } from "./frame.js?v=connected-posts-2";
import { createDisplays } from "./display.js";
import { createLighting, createEnvironment, createStage } from "./lighting.js";
import { createPanel } from "./ui.js";
import { createRadiation } from "./radiation.js";

const HOME = {
  position: [-760, 620, 980],
  target: [0, 210, 0],
};

const mount = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x808080, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
mount.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const environment = createEnvironment(scene, renderer);
const lighting = createLighting(scene);
const stage = createStage(scene, CONFIG);

const materials = createMaterials();
const frame = createFrame(CONFIG, materials);
const displays = createDisplays(CONFIG, materials, frame.anchorFor);
scene.add(frame.group, displays.group);
// The time the screens show. Live by default. A debug time holds the clock at
// that time of day. A timelapse runs on from wherever the clock stood, `rate`
// shown seconds per real second, until it is switched off.
const time = {
  hold: null, // [h, m, s] or null
  lapse: false,
  rate: 3600,
  paused: false,
  baseReal: 0, // real ms when the timelapse last changed pace
  baseShown: 0, // shown ms at that moment
  startShown: 0, // shown ms when the timelapse began, for Restart
};
function shownTime() {
  if (time.lapse) {
    const run = time.paused ? 0 : (Date.now() - time.baseReal) * time.rate;
    return new Date(time.baseShown + run);
  }
  const now = new Date();
  if (time.hold) now.setHours(...time.hold, 0);
  return now;
}
// Pin the timelapse to the time showing now, before its pace changes.
function rebase(shown = shownTime().getTime()) {
  time.baseShown = shown;
  time.baseReal = Date.now();
}
const radiation = createRadiation(scene, displays.displays, shownTime);

const maxAniso = renderer.capabilities.getMaxAnisotropy();
for (const display of displays.displays) {
  display.texture.anisotropy = maxAniso;
}

const aspect = () => mount.clientWidth / Math.max(mount.clientHeight, 1);
const cameraP = new THREE.PerspectiveCamera(34, aspect(), 20, 8000);
const cameraO = new THREE.OrthographicCamera(-1, 1, 1, -1, 20, 8000);
let activeCamera = cameraP;

cameraP.position.set(HOME.position[0], HOME.position[1], HOME.position[2]);

const controls = new OrbitControls(activeCamera, renderer.domElement);
controls.target.set(HOME.target[0], HOME.target[1], HOME.target[2]);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.screenSpacePanning = true;
controls.minDistance = 160;
controls.maxDistance = 2400;
controls.maxPolarAngle = Math.PI;
controls.mouseButtons = {
  LEFT: THREE.MOUSE.ROTATE,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.PAN,
};
controls.update();
const navigation = createNavigation(renderer.domElement, controls);

const state = {
  frame: true,
  braces: true,
  screens: true,
  grid: true,
  background: "#808080",
  lighting: "default",
  projection: "perspective",
  field: "realism", // the site opens on what the real screens show
  selected: null,
};

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let drag = null;

function applyVisibility() {
  frame.verticals.visible = state.frame;
  frame.horizontals.visible = state.frame;
  frame.bracing.visible = state.frame && state.braces;
  displays.group.visible = state.screens;
  stage.grid.visible = state.grid;
}

function select(index) {
  state.selected = index;
  displays.displays.forEach((display) => display.setSelected(display.index === index));
  panel.setSelected(index);
}

function setProjection(mode) {
  if (mode === state.projection) return;
  if (mode === "ortho") {
    fitOrthoFromPerspective();
    activeCamera = cameraO;
  } else {
    fitPerspectiveFromOrtho();
    activeCamera = cameraP;
  }
  state.projection = mode;
  controls.object = activeCamera;
  panel.setProjection(mode);
  controls.update();
}

function setRodColor(color) {
  materials.metal.color.set(color);
  panel.setRodColor(color);
}

function setBackground(color) {
  state.background = color;
  renderer.setClearColor(color, 1);
  panel.setBackground(color);
}

let lightingRequest = 0;
async function setLighting(mode) {
  const request = ++lightingRequest;
  panel.setLighting(state.lighting, mode === "studio" ? "Loading HDRI…" : "");
  try {
    const apply = await environment.prepare(mode);
    if (request !== lightingRequest) return;
    apply();
    lighting.setStudio(mode === "studio");
    state.lighting = mode;
    panel.setLighting(mode);
  } catch (error) {
    if (request !== lightingRequest) return;
    console.error("Studio HDRI could not load", error);
    panel.setLighting(state.lighting, "HDRI could not load. Try again.");
  }
}

function fitOrthoFromPerspective() {
  cameraO.position.copy(cameraP.position);
  cameraO.quaternion.copy(cameraP.quaternion);
  const dist = Math.max(cameraP.position.distanceTo(controls.target), 1);
  const height = 2 * Math.tan(THREE.MathUtils.degToRad(cameraP.fov) / 2) * dist;
  const width = height * aspect();
  cameraO.left = -width / 2;
  cameraO.right = width / 2;
  cameraO.top = height / 2;
  cameraO.bottom = -height / 2;
  cameraO.zoom = 1;
  cameraO.updateProjectionMatrix();
  cameraO.lookAt(controls.target);
}

function fitPerspectiveFromOrtho() {
  const visibleHeight = (cameraO.top - cameraO.bottom) / cameraO.zoom;
  const halfFov = THREE.MathUtils.degToRad(cameraP.fov) / 2;
  const dist = visibleHeight / (2 * Math.tan(halfFov));
  const dir = cameraO.position.clone().sub(controls.target);
  if (dir.lengthSq() < 1) dir.set(0, 0, 1);
  dir.normalize().multiplyScalar(dist);
  cameraP.position.copy(controls.target).add(dir);
  cameraP.lookAt(controls.target);
  cameraP.updateProjectionMatrix();
}

function resetCamera() {
  navigation.reset();
  if (state.projection !== "perspective") setProjection("perspective");
  cameraP.position.set(HOME.position[0], HOME.position[1], HOME.position[2]);
  controls.target.set(HOME.target[0], HOME.target[1], HOME.target[2]);
  controls.update();
}

function resize() {
  const width = mount.clientWidth;
  const height = mount.clientHeight;
  renderer.setSize(width, height, false);
  cameraP.aspect = aspect();
  cameraP.updateProjectionMatrix();
  if (activeCamera === cameraO) {
    const frustumHeight = cameraO.top - cameraO.bottom;
    const frustumWidth = frustumHeight * aspect();
    cameraO.left = -frustumWidth / 2;
    cameraO.right = frustumWidth / 2;
    cameraO.updateProjectionMatrix();
  }
}

function ndc(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function pick(event) {
  if (!displays.group.visible) return null;
  ndc(event);
  raycaster.setFromCamera(pointer, activeCamera);
  const hits = raycaster.intersectObjects(displays.pickables, false);
  if (!hits.length) return null;
  return hits[0].object.userData.displayIndex;
}

function onPointerDown(event) {
  if (event.button !== 0) return;
  const index = pick(event);
  if (index == null) return;
  event.stopImmediatePropagation();
  event.preventDefault();
  const display = displays.displays[index];
  drag = {
    pointerId: event.pointerId,
    index,
    x: event.clientX,
    y: event.clientY,
    pitch: display.pitch,
  };
  renderer.domElement.setPointerCapture(event.pointerId);
  renderer.domElement.classList.add("is-dragging");
  select(index);
}

function onPointerMove(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const display = displays.displays[drag.index];
  const dy = event.clientY - drag.y;
  display.setPitch(drag.pitch + dy * 0.12);
  panel.refresh();
}

function onPointerUp(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  drag = null;
  renderer.domElement.classList.remove("is-dragging");
}

renderer.domElement.addEventListener("pointerdown", onPointerDown, { capture: true });
renderer.domElement.addEventListener("pointermove", onPointerMove);
renderer.domElement.addEventListener("pointerup", onPointerUp);
renderer.domElement.addEventListener("pointercancel", onPointerUp);
renderer.domElement.addEventListener("contextmenu", (event) => event.preventDefault());

const clock = new THREE.Clock();

const panel = createPanel(CONFIG, displays.displays, {
  setPitch(index, value) {
    displays.displays[index].setPitch(value);
    select(index);
    panel.refresh();
  },
  resetDisplay(index) {
    displays.displays[index].reset();
    select(index);
    panel.refresh();
  },
  select,
  setFrame(on) {
    state.frame = on;
    applyVisibility();
  },
  setBraces(on) {
    state.braces = on;
    applyVisibility();
  },
  setScreens(on) {
    state.screens = on;
    applyVisibility();
  },
  setGrid(on) {
    state.grid = on;
    applyVisibility();
  },
  setField(mode) {
    state.field = mode === "realism" ? "realism" : "simulation";
    radiation.setMode(state.field);
    panel.setField(state.field);
  },
  setTime(value) {
    const parts = value ? value.split(":").map(Number) : null;
    if (time.lapse && parts) {
      // Jump the running timelapse to that time of day, on the day it has reached.
      const jump = shownTime();
      jump.setHours(parts[0], parts[1], parts[2] || 0, 0);
      rebase(jump.getTime());
      time.startShown = jump.getTime();
      return;
    }
    time.hold = parts;
  },
  setTimelapse(on) {
    if (on === time.lapse) return;
    if (on) {
      rebase();
      time.startShown = time.baseShown;
      time.paused = false;
    }
    time.lapse = on;
    panel.setTimelapse(time);
  },
  setTimelapseRate(rate) {
    if (time.lapse) rebase();
    time.rate = rate;
    panel.setTimelapse(time);
  },
  setTimelapsePaused(paused) {
    if (time.lapse) rebase();
    time.paused = paused;
    panel.setTimelapse(time);
  },
  restartTimelapse() {
    rebase(time.lapse ? time.startShown : undefined);
    if (!time.lapse) time.startShown = time.baseShown;
  },
  setRodColor,
  setBackground,
  setLighting,
  setProjection,
  resetCamera,
  resetAll() {
    setRodColor("#a7adb3");
    setBackground("#808080");
    setLighting("default");
    time.hold = null;
    time.lapse = false;
    time.paused = false;
    time.rate = 3600;
    panel.resetTime();
    panel.setTimelapse(time);
    for (const display of displays.displays) display.reset();
    state.frame = true;
    state.braces = true;
    state.screens = true;
    state.grid = true;
    state.field = "realism";
    radiation.setMode("realism");
    applyVisibility();
    panel.setToggles(state);
    panel.setField("realism");
    setProjection("perspective");
    resetCamera();
    select(null);
    panel.refresh();
  },
});

// A small button in the corner of the view hides the sidebar, so the model gets
// the whole window. The view resizes itself (see the ResizeObserver below).
const panelToggle = document.createElement("button");
panelToggle.id = "panel-toggle";
panelToggle.type = "button";
function showPanel(on) {
  document.body.classList.toggle("panel-hidden", !on);
  panelToggle.textContent = on ? "Hide panel" : "Show panel";
  panelToggle.setAttribute("aria-expanded", String(on));
}
panelToggle.addEventListener("click", () => {
  showPanel(document.body.classList.contains("panel-hidden"));
});
mount.append(panelToggle);
showPanel(true);

applyVisibility();
radiation.setMode(state.field);
panel.setField(state.field);
panel.refresh();
resize();
new ResizeObserver(resize).observe(mount);

renderer.setAnimationLoop(() => {
  const delta = Math.min(clock.getDelta(), 0.05);
  radiation.update(delta);
  panel.setClock(shownTime());
  navigation.update(delta);
  controls.update();
  renderer.render(scene, activeCamera);
});
