// The top screen: space, where the radiation comes from, plotted on a polar
// graticule like a star chart: rings every 64 px, a spoke for every hour of turn,
// degree ticks, and a typed readout beside the sun and moon.
//
//   stars  -> hours: the whole sky turns once a day round the middle of the screen
//   sun    -> hours: it circles the screen opposite the shadows on the ground,
//             and wears one spike for every hour gone today (every sixth is longer)
//   moon   -> days: it fills from a thin crescent on the 1st to full on the last day
//   year   -> years: the number of the year, written faintly in stars low on the
//             screen. Unlike the other stars it never turns: the slowest unit is
//             the stillest thing in the sky.
//
// The month spikes come through this screen too; see radiation.js.

import { BONE, INK, hash, hourOfDay, shadowAngle } from "./elements.js";
import { drawCaption, drawGraticule, drawReadout, drawRuler, MONO } from "./technical.js";

// Each digit as strokes on a grid 1 wide and 2 tall, like a seven-segment display.
// Only the stars along the strokes are drawn, never the strokes themselves.
const DIGITS = {
  0: [[[0, 0], [1, 0], [1, 2], [0, 2], [0, 0]]],
  1: [[[0.25, 0.35], [0.6, 0], [0.6, 2]]],
  2: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 2], [1, 2]]],
  3: [[[0, 0], [1, 0], [1, 2], [0, 2]], [[0.2, 1], [1, 1]]],
  4: [[[0, 0], [0, 1], [1, 1]], [[1, 0], [1, 2]]],
  5: [[[1, 0], [0, 0], [0, 1], [1, 1], [1, 2], [0, 2]]],
  6: [[[1, 0], [0, 0], [0, 2], [1, 2], [1, 1], [0, 1]]],
  7: [[[0, 0], [1, 0], [1, 2]]],
  8: [[[0, 0], [1, 0], [1, 2], [0, 2], [0, 0]], [[0, 1], [1, 1]]],
  9: [[[1, 1], [0, 1], [0, 0], [1, 0], [1, 2], [0, 2]]],
};

const DIGIT = 50; // pixels: one grid step, so a digit is 50 wide and 100 tall
const SPACE = 38; // pixels between digits
const SPACING = 0.2; // grid steps between two stars along a stroke

// The stars that spell one year, scattered a little so the digits are only just
// there. Positions are relative to the top left of the first digit.
function makeYearStars(year) {
  const stars = [];
  let seed = year * 1000;
  const add = (x, y) => {
    seed += 1;
    stars.push({
      x: x * DIGIT + (hash(seed, 1) - 0.5) * 9,
      y: y * DIGIT + (hash(seed, 2) - 0.5) * 9,
      size: 1 + hash(seed, 3) * 1.3,
      light: 0.4 + hash(seed, 4) * 0.4,
      twin: hash(seed, 5) < 0.3, // some are small clusters of two
      twinAngle: hash(seed, 6) * Math.PI * 2,
    });
  };

  String(year)
    .split("")
    .forEach((ch, d) => {
      const left = d * (1 + SPACE / DIGIT);
      for (const stroke of DIGITS[ch]) {
        for (let s = 0; s < stroke.length - 1; s += 1) {
          const [ax, ay] = stroke[s];
          const [bx, by] = stroke[s + 1];
          const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / SPACING));
          for (let k = 0; k < steps; k += 1) {
            const t = k / steps;
            add(left + ax + (bx - ax) * t, ay + (by - ay) * t);
          }
        }
        const [ex, ey] = stroke[stroke.length - 1];
        add(left + ex, ey);
      }
    });
  return stars;
}

let shownYear = null;
let yearStars = [];

// The year in stars, low in the middle of the screen and turned a little.
export function drawYear(ctx, width, height, now) {
  if (now.getFullYear() !== shownYear) {
    shownYear = now.getFullYear();
    yearStars = makeYearStars(shownYear);
  }
  const digits = String(shownYear).length;
  const wide = digits * DIGIT + (digits - 1) * SPACE;

  ctx.save();
  ctx.translate(width * 0.5, height * 0.84);
  ctx.rotate(-0.09);
  ctx.translate(-wide / 2, -DIGIT);
  for (const s of yearStars) {
    ctx.fillStyle = `rgba(236, 227, 204, ${s.light})`;
    ctx.fillRect(s.x - s.size, s.y - s.size, s.size * 2, s.size * 2);
    if (s.twin) {
      const x = s.x + Math.cos(s.twinAngle) * 5;
      const y = s.y + Math.sin(s.twinAngle) * 5;
      ctx.fillStyle = `rgba(236, 227, 204, ${s.light * 0.6})`;
      ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    }
  }
  ctx.restore();
}

// Black space with a faint band of rust dust, painted once.
export function paintSpace(ctx, width, height, pxPerMm) {
  ctx.fillStyle = "#060404";
  ctx.fillRect(0, 0, width, height);

  // The dust band runs corner to corner: fine rust grit, thickest along its middle.
  for (let i = 0; i < 26000; i += 1) {
    const t = hash(i, 1);
    const spread = (hash(i, 2) - 0.5) * (hash(i, 3) * 300);
    // Snapped to a 4 px lattice, so the dust reads as plotted points.
    const x = Math.round((t * width) / 4) * 4;
    const y = Math.round((height * 0.85 - t * height * 0.7 + spread) / 4) * 4;
    ctx.fillStyle = `rgba(130, 46, 28, ${0.1 + hash(i, 4) * 0.3})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  drawGraticule(ctx, width, height, "rgba(236, 227, 204, 0.22)");
  drawRuler(ctx, width, height, pxPerMm, "rgba(236, 227, 204, 0.7)");
  drawCaption(ctx, 40, height - 50, ["FIG. 1   COSMOS   POLAR PROJECTION", "GRATICULE 64 PX / 15° = 1 H"], "rgba(236, 227, 204, 0.7)");
}

// The stars never change, only turn, so they are made once.
export function makeStars() {
  const stars = [];
  for (let i = 0; i < 260; i += 1) {
    stars.push({
      reach: Math.sqrt(hash(i, 11)) * 620, // far enough to fill the corners when turned
      angle: hash(i, 12) * Math.PI * 2,
      size: hash(i, 13) < 0.06 ? 3 : hash(i, 13) < 0.35 ? 2 : 1,
      light: 0.35 + hash(i, 14) * 0.65,
    });
  }
  return stars;
}

export function drawStars(ctx, width, height, stars, now) {
  const turn = (hourOfDay(now) / 24) * Math.PI * 2;
  for (const s of stars) {
    const x = width / 2 + Math.cos(s.angle + turn) * s.reach;
    const y = height / 2 + Math.sin(s.angle + turn) * s.reach;
    if (x < -10 || y < -10 || x > width + 10 || y > height + 10) continue;
    ctx.fillStyle = `rgba(236, 227, 204, ${s.light})`;
    const r = s.size * 1.4;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    if (s.size === 3) {
      // The brightest stars get four thin points.
      ctx.fillRect(x - 11, y - 0.8, 22, 1.6);
      ctx.fillRect(x - 0.8, y - 11, 1.6, 22);
    }
  }
}

// Where the sun and moon travel: an oval round the middle of the screen.
function orbit(width, height, angle) {
  return {
    x: width / 2 + Math.cos(angle) * width * 0.38,
    y: height / 2 + Math.sin(angle) * height * 0.34,
  };
}

// The sun, a hard pale disc. One spike for each hour that has passed today.
export function drawSun(ctx, width, height, now) {
  const { x, y } = orbit(width, height, shadowAngle(now) + Math.PI);
  const hours = now.getHours();
  const r = 26;
  for (let i = 0; i < hours; i += 1) {
    const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
    const long = (i + 1) % 6 === 0;
    const l = r + (long ? 46 : 26);
    const w = long ? 6 : 4;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    ctx.fillStyle = BONE;
    ctx.beginPath();
    ctx.moveTo(x + dx * l, y + dy * l);
    ctx.lineTo(x + dx * r * 0.8 - dy * w, y + dy * r * 0.8 + dx * w);
    ctx.lineTo(x + dx * r * 0.8 + dy * w, y + dy * r * 0.8 - dx * w);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = BONE;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
}

// The moon, opposite the sun. It fills up as the month goes by.
export function drawMoon(ctx, width, height, now) {
  const { x, y } = orbit(width, height, shadowAngle(now));
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const lit = now.getDate() / daysInMonth; // 0 = new, 1 = full
  const r = 24;

  ctx.fillStyle = "#2a221b";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // The lit part: the right half, closed off by the line between light and dark.
  const edge = r * (1 - 2 * lit); // positive while it is still a crescent
  ctx.fillStyle = BONE;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, Math.PI / 2);
  ctx.ellipse(x, y, Math.abs(edge), r, 0, Math.PI / 2, -Math.PI / 2, edge > 0);
  ctx.fill();
}

// Typed measurements beside the sun and the moon, and the sky's turn.
export function drawCosmosReadouts(ctx, width, height, now, spikes) {
  const ink = "rgba(236, 227, 204, 0.85)";
  const sunAngle = shadowAngle(now) + Math.PI;
  const sun = orbit(width, height, sunAngle);
  const moon = orbit(width, height, shadowAngle(now));
  const deg = (a) => ((((a * 180) / Math.PI) % 360) + 360) % 360;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const side = (p) => (p.x > width / 2 ? -1 : 1);
  drawReadout(ctx, sun.x, sun.y, [
    "SOL",
    `θ=${deg(sunAngle).toFixed(2).padStart(6, "0")}°`,
    `H=${String(now.getHours()).padStart(2, "0")}/24`,
  ], ink, side(sun) * 70, -58);
  drawReadout(ctx, moon.x, moon.y, [
    "LUNA",
    `φ=${(now.getDate() / daysInMonth).toFixed(3)}`,
    `D=${String(now.getDate()).padStart(2, "0")}/${daysInMonth}`,
  ], ink, side(moon) * 60, 48);
  ctx.save();
  ctx.fillStyle = ink;
  ctx.font = `10px ${MONO}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(`ROT ${deg((hourOfDay(now) / 24) * Math.PI * 2).toFixed(3)}°`, width - 40, 30);
  ctx.fillText(`M=${String(spikes).padStart(2, "0")}  Y=${now.getFullYear()}`, width - 40, 42);
  ctx.restore();
}
