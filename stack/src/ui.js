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
  realism.setAttribute("aria-pressed", "false");
  simulation.setAttribute("aria-pressed", "true");
  realism.addEventListener("click", () => actions.setField("realism"));
  simulation.addEventListener("click", () => actions.setField("simulation"));
  fieldRow.append(realism, simulation);
  panel.append(
    fieldRow,
    el("p", "note", "Realism stays on the glass. Simulation also draws the spikes and the falling ray between the screens."),
  );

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
    const roll = sliderField("Side", config.pivot.roll, (value) => {
      actions.setRoll(display.index, value);
    });

    block.append(head, tilt.wrap, roll.wrap);
    block.addEventListener("click", () => actions.select(display.index));
    panel.append(block);
    rows.set(display.index, { block, tilt, roll });
  }

  const tiltNote = el("p", "note", "Tilt + lowers the front edge. Side is the small roll, ±5°.");
  panel.append(tiltNote);

  panel.append(el("p", "section", "Structure"));
  const frameToggle = toggle("Frame", true, actions.setFrame);
  const braceToggle = toggle("Cross-bracing", true, actions.setBraces);
  const screenToggle = toggle("Screens", true, actions.setScreens);
  const gridToggle = toggle("Grid · 100 mm", true, actions.setGrid);
  panel.append(frameToggle.label, braceToggle.label, screenToggle.label, gridToggle.label);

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

  const hint = el(
    "p",
    "note",
    "Drag a screen to tilt it. Drag empty space to orbit, right-drag to pan, scroll to zoom.",
  );
  panel.append(cameraRow, resetRow, hint);
  document.body.append(panel);

  function refresh() {
    for (const display of displays) {
      const row = rows.get(display.index);
      row.tilt.input.value = String(display.pitch);
      row.roll.input.value = String(display.roll);
      row.tilt.readout.textContent = formatDeg(display.pitch);
      row.roll.readout.textContent = formatDeg(display.roll);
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

  return { refresh, setSelected, setProjection, setToggles, setField };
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
