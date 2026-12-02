function formatDeg(value) {
  const n = Number(value);
  const sign = n > 0.049 ? "+" : "";
  return `${sign}${n.toFixed(1)}°`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function createPanel(config, displays, actions) {
  const panel = el("aside");
  panel.id = "panel";

  const h1 = el("h1", null, "Three-tier stack");
  const sub = el(
    "p",
    "sub",
    `${config.screen.width} × ${config.screen.depth} × ${config.screen.thickness} mm screens · ${config.stack.spacing} mm spacing`,
  );
  panel.append(h1, sub);

  panel.append(el("p", "section", "Field"));
  const fieldRow = el("div", "camera-row");
  const realism = el("button", null, "Realism");
  const simulation = el("button", null, "Simulation");
  realism.type = "button";
  simulation.type = "button";
  realism.setAttribute("aria-pressed", "true");
  simulation.setAttribute("aria-pressed", "false");
  realism.addEventListener("click", () => actions.setField("realism"));
  simulation.addEventListener("click", () => actions.setField("simulation"));
  fieldRow.append(realism, simulation);
  panel.append(
    fieldRow,
    el("p", "note", "Realism shows only the screens. Simulation adds the spikes and rays in between."),
  );

  panel.append(el("p", "section", "Debug time"));
  const timeLabel = el("label", "slider", "Time override");
  const timeInput = el("input", "time-input");
  timeInput.type = "time";
  timeInput.step = "1";
  timeLabel.append(timeInput);
  const liveTime = el("button", null, "Live time");
  liveTime.type = "button";
  const timeNote = el("p", "note", "Using live local time.");
  function resetTime() {
    timeInput.value = "";
    actions.setTimelapse(false);
    actions.setTime("");
    timeNote.textContent = "Using live local time.";
  }
  timeInput.addEventListener("input", () => {
    if (!timeInput.validity.valid) return;
    actions.setTime(timeInput.value);
    timeNote.textContent = timeInput.value
      ? "Time held for debugging · today's date."
      : "Using live local time.";
  });
  liveTime.addEventListener("click", resetTime);
  const timeRow = el("div", "camera-row");
  timeRow.append(timeLabel, liveTime);
  panel.append(timeRow, timeNote);

  // Timelapse: runs the shown time on faster from wherever it stands.
  panel.append(el("p", "section", "Timelapse"));
  const lapseToggle = toggle("Run timelapse", false, (on) => actions.setTimelapse(on));
  const clockReadout = el("p", "clock-readout", "");
  clockReadout.setAttribute("aria-live", "off");

  // The speed slider is logarithmic: 1 shown second per second up to a week.
  const MAX_RATE = 604800;
  const speedWrap = el("label", "slider");
  const speedTop = el("span", "slider-top");
  const speedReadout = el("span", "deg", "");
  speedTop.append(el("span", null, "Speed"), speedReadout);
  const speedInput = document.createElement("input");
  speedInput.type = "range";
  speedInput.min = "0";
  speedInput.max = String(Math.log10(MAX_RATE));
  speedInput.step = "0.01";
  speedInput.addEventListener("input", () => {
    actions.setTimelapseRate(Math.round(10 ** Number(speedInput.value)));
  });
  speedWrap.append(speedTop, speedInput);

  const presetRow = el("div", "camera-row preset-row");
  const presets = new Map();
  for (const [label, rate] of [["1 min", 60], ["10 min", 600], ["1 h", 3600], ["1 day", 86400]]) {
    const button = el("button", null, label);
    button.type = "button";
    button.title = `${label} per second`;
    button.addEventListener("click", () => actions.setTimelapseRate(rate));
    presets.set(rate, button);
    presetRow.append(button);
  }

  const lapseRow = el("div", "camera-row");
  const pauseButton = el("button", null, "Pause");
  const restartButton = el("button", null, "Restart");
  pauseButton.type = restartButton.type = "button";
  pauseButton.addEventListener("click", () => {
    actions.setTimelapsePaused(pauseButton.getAttribute("aria-pressed") !== "true");
  });
  restartButton.addEventListener("click", actions.restartTimelapse);
  lapseRow.append(pauseButton, restartButton);

  panel.append(
    lapseToggle.label,
    clockReadout,
    speedWrap,
    presetRow,
    lapseRow,
    el("p", "note", "Runs on from the time showing. Set a debug time to jump; Restart goes back to where it began; Live time stops it."),
  );

  function setTimelapse({ lapse, rate, paused }) {
    lapseToggle.input.checked = lapse;
    speedInput.value = String(Math.log10(rate));
    speedReadout.textContent = formatRate(rate);
    for (const [value, button] of presets) button.setAttribute("aria-pressed", String(value === rate));
    pauseButton.setAttribute("aria-pressed", String(paused));
    pauseButton.textContent = paused ? "Play" : "Pause";
    pauseButton.disabled = restartButton.disabled = !lapse;
  }

  let clockText = "";
  function setClock(date) {
    const text = date.toLocaleString("en-GB", {
      weekday: "short", day: "numeric", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    if (text !== clockText) clockReadout.textContent = clockText = text;
  }

  panel.append(el("p", "section", "Screen previews"));
  const previewLinks = el("div", "preview-links");
  for (const [id, title] of [["top", "Top · pulsar map"], ["middle", "Middle · field"], ["bottom", "Bottom · earth"]]) {
    const link = el("a", null, title);
    link.href = `./preview.html?screen=${id}`;
    link.target = "_blank";
    link.rel = "noopener";
    previewLinks.append(link);
  }
  const directorLink = el("a", null, "Director · demo video editor");
  directorLink.href = "./director.html";
  directorLink.target = "_blank";
  directorLink.rel = "noopener";
  previewLinks.append(directorLink);
  panel.append(previewLinks, el("p", "note", "Full-screen views for individual panels. Use the same URL on your Raspberry Pi."));

  const rows = new Map();

  const ordered = [...displays].reverse();
  for (const display of ordered) {
    const block = el("section", "block");
    block.dataset.index = String(display.index);

    const head = el("div", "block-head");
    const name = el("div", "block-name");
    name.append(el("span", "idx", display.title), el("span", null, display.place));
    const reset = el("button", "text-btn", "Reset");
    reset.type = "button";
    reset.addEventListener("click", (event) => {
      event.stopPropagation();
      actions.resetDisplay(display.index);
    });
    head.append(name, reset);

    const tilt = sliderField("Tilt", config.pivot.pitch, (value) => {
      actions.setPitch(display.index, value);
    });
    block.append(head, tilt.wrap);
    block.addEventListener("click", () => actions.select(display.index));
    panel.append(block);
    rows.set(display.index, { block, tilt });
  }

  const tiltNote = el("p", "note", "Tilt + lowers the front edge.");
  panel.append(tiltNote);

  panel.append(el("p", "section", "Structure"));
  const frameToggle = toggle("Frame", true, actions.setFrame);
  const braceToggle = toggle("Cross-bracing", true, actions.setBraces);
  const screenToggle = toggle("Screens", true, actions.setScreens);
  const gridToggle = toggle("Grid · 100 mm", true, actions.setGrid);
  panel.append(frameToggle.label, braceToggle.label, screenToggle.label, gridToggle.label);

  const rodColorLabel = el("label", "toggle", "Rod color");
  const rodColor = el("input");
  rodColor.type = "color";
  rodColor.value = "#a7adb3";
  rodColor.addEventListener("input", () => actions.setRodColor(rodColor.value));
  rodColorLabel.append(rodColor);
  panel.append(rodColorLabel);

  function setRodColor(color) {
    rodColor.value = color;
  }

  panel.append(el("p", "section", "Lighting"));
  const lightingRow = el("div", "camera-row");
  const defaultLight = el("button", null, "Default");
  const studioLight = el("button", null, "Studio HDRI");
  defaultLight.type = studioLight.type = "button";
  defaultLight.setAttribute("aria-pressed", "true");
  studioLight.setAttribute("aria-pressed", "false");
  defaultLight.addEventListener("click", () => actions.setLighting("default"));
  studioLight.addEventListener("click", () => actions.setLighting("studio"));
  lightingRow.append(defaultLight, studioLight);
  const lightingNote = el("p", "note", "Soft key, fill and rim lights with studio reflections.");
  lightingNote.setAttribute("aria-live", "polite");
  panel.append(lightingRow, lightingNote);

  function setLighting(mode, message) {
    defaultLight.setAttribute("aria-pressed", String(mode === "default"));
    studioLight.setAttribute("aria-pressed", String(mode === "studio"));
    lightingNote.textContent = message || "Soft key, fill and rim lights with studio reflections.";
  }

  panel.append(el("p", "section", "Background"));
  const backgroundRow = el("div", "camera-row");
  const backgroundButtons = new Map();
  for (const [label, color] of [["Gray", "#808080"], ["Light", "#e8e8e4"], ["Dark", "#202328"]]) {
    const button = el("button", null, label);
    button.type = "button";
    button.setAttribute("aria-pressed", String(color === "#808080"));
    button.addEventListener("click", () => actions.setBackground(color));
    backgroundButtons.set(color, button);
    backgroundRow.append(button);
  }
  const backgroundLabel = el("label", "toggle", "Custom color");
  const backgroundColor = el("input");
  backgroundColor.type = "color";
  backgroundColor.value = "#808080";
  backgroundColor.addEventListener("input", () => actions.setBackground(backgroundColor.value));
  backgroundLabel.append(backgroundColor);
  panel.append(backgroundRow, backgroundLabel);

  function setBackground(color) {
    backgroundColor.value = color;
    for (const [value, button] of backgroundButtons) {
      button.setAttribute("aria-pressed", String(value === color));
    }
  }

  panel.append(el("p", "section", "Camera"));
  const cameraRow = el("div", "camera-row");
  const persp = el("button", null, "Perspective");
  const ortho = el("button", null, "Orthographic");
  persp.type = "button";
  ortho.type = "button";
  persp.setAttribute("aria-pressed", "true");
  ortho.setAttribute("aria-pressed", "false");
  persp.addEventListener("click", () => actions.setProjection("perspective"));
  ortho.addEventListener("click", () => actions.setProjection("ortho"));
  cameraRow.append(persp, ortho);

  const resetRow = el("div", "reset-row");
  const resetView = el("button", null, "Reset view");
  const resetAll = el("button", null, "Reset model");
  resetView.type = "button";
  resetAll.type = "button";
  resetView.addEventListener("click", actions.resetCamera);
  resetAll.addEventListener("click", actions.resetAll);
  resetRow.append(resetView, resetAll);

  panel.append(
    cameraRow,
    resetRow,
    el("p", "note", "WASD move · Q/E down/up · Shift faster. Mouse look button captures the cursor; Esc releases it. Right-drag look · Left-drag orbit · Scroll zoom."),
  );
  document.body.append(panel);

  function refresh() {
    for (const display of displays) {
      const row = rows.get(display.index);
      row.tilt.input.value = String(display.pitch);
      row.tilt.readout.textContent = formatDeg(display.pitch);
    }
  }

  function setSelected(index) {
    for (const [key, row] of rows) {
      row.block.classList.toggle("is-selected", key === index);
    }
  }

  function setProjection(mode) {
    const orthoOn = mode === "ortho";
    persp.setAttribute("aria-pressed", String(!orthoOn));
    ortho.setAttribute("aria-pressed", String(orthoOn));
  }

  function setToggles({ frame, braces, screens, grid }) {
    frameToggle.input.checked = frame;
    braceToggle.input.checked = braces;
    screenToggle.input.checked = screens;
    gridToggle.input.checked = grid;
  }

  function setField(mode) {
    const simulated = mode === "simulation";
    realism.setAttribute("aria-pressed", String(!simulated));
    simulation.setAttribute("aria-pressed", String(simulated));
  }

  setTimelapse({ lapse: false, rate: 3600, paused: false });

  return {
    setRodColor, setBackground, setLighting, refresh, setSelected, setProjection, setToggles, setField, resetTime,
    setTimelapse, setClock,
  };
}

// "1 h / s", "×20", "2.5 days / s": how much shown time passes each real second.
function formatRate(rate) {
  const round = (n) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
  if (rate < 60) return `${round(rate)} s / s`;
  if (rate < 3600) return `${round(rate / 60)} min / s`;
  if (rate < 86400) return `${round(rate / 3600)} h / s`;
  return `${round(rate / 86400)} ${rate < 86400 * 1.05 ? "day" : "days"} / s`;
}

function sliderField(label, range, onInput) {
  const wrap = el("label", "slider");
  const top = el("span", "slider-top");
  top.append(el("span", null, label));
  const readout = el("span", "deg", formatDeg(0));
  top.append(readout);
  const input = document.createElement("input");
  input.type = "range";
  input.min = String(range.min);
  input.max = String(range.max);
  input.step = "0.1";
  input.value = "0";
  input.addEventListener("input", () => {
    readout.textContent = formatDeg(input.value);
    onInput(Number(input.value));
  });
  wrap.append(top, input);
  return { wrap, input, readout };
}

function toggle(text, checked, onChange) {
  const label = el("label", "toggle");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  label.append(input, el("span", null, text));
  return { label, input };
}
