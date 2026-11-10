let synced = true;
let paintedHour = -1;

// The day is one full turn, spread evenly from 00:30 to 23:30.
// The first 30 minutes and the last 30 minutes are the same colour, so the loop joins there.
const JOIN = { l: 46, c: 0.1, h: 230 };

function clockLabel(hour, minute) {
  return pad(hour) + ":" + pad(minute);
}

function scrubbedTime() {
  const total = Number(document.getElementById("scrub").value);
  return {
    hour: Math.floor(total / 60),
    minute: total % 60,
    second: 0,
  };
}

function sample(hours) {
  let t = hours;
  if (t < 0) t = ((t % 24) + 24) % 24;
  else if (t > 24) t = 24;

  if (t <= 0.5 || t >= 23.5) {
    return { l: JOIN.l, c: JOIN.c, h: t >= 23.5 ? JOIN.h + 360 : JOIN.h };
  }

  const u = (t - 0.5) / 23;
  const wave = Math.sin(Math.PI * u);
  return {
    l: JOIN.l + 22 * wave,
    c: JOIN.c + 0.05 * wave,
    h: JOIN.h + u * 360,
  };
}

function cssColor(color) {
  const hue = ((color.h % 360) + 360) % 360;
  return "oklch(" + color.l.toFixed(2) + "% " + color.c.toFixed(3) + " " + hue.toFixed(2) + ")";
}

function gradient(start, end, steps) {
  const stops = [];
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const at = (u * 100).toFixed(3) + "%";
    stops.push(cssColor(sample(start + (end - start) * u)) + " " + at);
  }
  return "linear-gradient(to bottom, " + stops.join(", ") + ")";
}

function markTop(progress) {
  const p = Math.min(1, Math.max(0, progress));
  return "clamp(0px, calc(" + (p * 100).toFixed(4) + "% - 2px), calc(100% - 4px))";
}

const dayField = document.getElementById("day-field");
const dayMark = document.getElementById("day-mark");
const nowField = document.getElementById("now-field");

dayField.style.background = gradient(0, 24, 288);

function paintColor(t) {
  const slider = document.getElementById("scrub");
  const label = document.getElementById("scrub-label");
  const view = synced ? t : scrubbedTime();

  if (synced && slider) slider.value = String(view.hour * 60 + view.minute);
  if (label) label.textContent = clockLabel(view.hour, view.minute);

  if (view.hour !== paintedHour) {
    nowField.style.background = gradient(view.hour, view.hour + 1, 12);
    paintedHour = view.hour;
  }

  const throughDay = (view.hour * 3600 + view.minute * 60 + view.second) / 86400;
  dayMark.style.top = markTop(throughDay);
}

studio(paintColor);

const scrub = document.getElementById("scrub");
const scrubSync = document.getElementById("scrub-sync");

scrub.addEventListener("input", () => {
  synced = false;
  paintColor(TIME.now());
});

scrubSync.addEventListener("click", () => {
  synced = true;
  paintColor(TIME.now());
});
