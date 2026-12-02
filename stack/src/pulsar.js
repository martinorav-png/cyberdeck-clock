// The top screen: a pulsar map, after the one on the Pioneer plaque.
//
//   spike tips  -> the pulsars. The month spikes that reach the top screen are
//                  never drawn. They show only as radiation: a smooth light tone on
//                  each tip that thins out over the whole screen, under film grain.
//                  As on film, the grain is heaviest in the shadows and fades
//                  through the midtones to almost none in the highlights. Each
//                  grain is a strong colour, so from a step away it reads as grey.
//   lines       -> hours. One white line from the centre for every hour of the
//                  day so far, aimed through a spike and out the other side. At 13:xx
//                  there are 13 whole lines; the 14th grows evenly from nothing at
//                  13:00 to whole at 14:00. A finished line carries its hour in
//                  binary past its spike, like the plaque: a cross tick is 1, a
//                  short thick dash is 0. The growing line has none yet.
//   thick stuff -> a line keeps going through a spike, but the material hides
//                  most of it: inside, it breaks into dots, sparser where the
//                  spike is thicker.
//
// Background black, lines white, grain in colour.

import { hash } from "./elements.js";

const CENTRE = { x: 0.44, y: 0.52 }; // where the lines meet, as a share of the screen
const GRAIN_FPS = 24; // the grain changes like film, not every frame
const PEAK = 0.9; // the most radiation a pixel can take
const BITS = 5; // 0 to 23 fits in five binary digits
const LINE = 1.6; // px

// --- Grain ------------------------------------------------------------------
//
// Like film: a smooth tone underneath (the radiation), and grain on top whose
// strength depends on that tone. Shadows carry the most grain, midtones less,
// highlights almost none, so the hot tips are smooth and the dark field round
// them is the grainiest part of the screen.

// The tone scale. Black sits a little below zero, like the base fog of a print:
// in the empty dark only the brightest grains break through, so it stays black.
const BLACK = -0.16;
const WHITE = 0.7; // a tip is light grey, so the white lines still read on it
const SHOULDER = 2.4; // how softly the tone rolls into the highlights, like film
const GRAIN = { shadow: 0.5, highlight: 0.05, knee: 0.6, curve: 1.6 };
const CLUMP = 0.55; // share of the grain that comes in 2 x 2 clumps, not single pixels

// For each of 256 dose levels: the tone under it and how strong its grain is,
// both in 0..255 units.
const TONE = new Int16Array(256);
const AMP = new Int16Array(256);
for (let i = 0; i < 256; i += 1) {
  const curve = (1 - Math.exp((-SHOULDER * i) / 255)) / (1 - Math.exp(-SHOULDER));
  const tone = BLACK + curve * (WHITE - BLACK);
  // Grain falls off along a curve from the shadows to the highlights.
  const lit = Math.min(1, Math.max(0, tone) / GRAIN.knee);
  const fall = (1 - lit * lit * (3 - 2 * lit)) ** GRAIN.curve;
  TONE[i] = Math.round(tone * 255);
  AMP[i] = Math.round((GRAIN.highlight + (GRAIN.shadow - GRAIN.highlight) * fall) * 255);
}

// Bell-shaped noise from -128 to 127 (three dice added), built once. Each grain
// frame reads it at a new scrambled offset, one draw per colour channel, so a
// single grain is a strong colour while a patch of them averages to grey.
const NOISE_BITS = 20;
const NOISE_MASK = (1 << NOISE_BITS) - 1;
const NOISE = (() => {
  const values = new Int8Array(1 << NOISE_BITS);
  let s = 0x9e3779b9;
  const roll = () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return s & 255;
  };
  for (let i = 0; i < values.length; i += 1) {
    values[i] = Math.round((roll() + roll() + roll()) / 3) - 128;
  }
  return values;
})();

// --- Where the spikes are ---------------------------------------------------

// A spike on this screen, in pixels, seen from above as the four-sided pyramid it
// is: the square cut through it at the glass (a diamond, corners up, right, down
// and left, as on the ground screen), drawn out to a sharp point along its lean.
// Its outline is the hull of those five points, all straight edges and corners.
const TIP = 2.6; // how far the point reaches, in widths of the cut

function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half(p.reverse())];
}

function bodyOf(hole) {
  const size = Math.max(6, hole.size);
  const tx = hole.x + Math.cos(hole.angle) * size * TIP;
  const ty = hole.y + Math.sin(hole.angle) * size * TIP;
  const outline = hull([
    [hole.x, hole.y - size], [hole.x + size, hole.y], [hole.x, hole.y + size], [hole.x - size, hole.y],
    [tx, ty],
  ]);
  return {
    x: hole.x,
    y: hole.y,
    tx,
    ty,
    size,
    outline,
    reach: size * (TIP + 1),
    heat: 0.8 + hash(hole.id, 21) * 0.4,
  };
}

// Signed distance from (px, py) to the spike's outline: negative inside. Far away
// the exact outline hardly matters, so the centre stands in for it.
function distanceTo(b, px, py) {
  const cx = px - b.x;
  const cy = py - b.y;
  const far = Math.sqrt(cx * cx + cy * cy);
  if (far > b.reach * 2.5) return far - b.reach * 0.6;
  const v = b.outline;
  let best = Infinity;
  let inside = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i, i += 1) {
    const ex = v[j][0] - v[i][0];
    const ey = v[j][1] - v[i][1];
    const wx = px - v[i][0];
    const wy = py - v[i][1];
    const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    const dx = wx - ex * t;
    const dy = wy - ey * t;
    best = Math.min(best, dx * dx + dy * dy);
    if ((v[i][1] > py) !== (v[j][1] > py) && px < v[i][0] + ((py - v[i][1]) * ex) / ey) inside = !inside;
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}

// The ridge from the point back through the middle splits a spike into a lit face
// and a shaded one, like the spikes on the ground screen.
function faceOf(b, px, py) {
  const side = (b.tx - b.x) * (py - b.y) - (b.ty - b.y) * (px - b.x);
  return side < 0 ? 1 : 0.74;
}

// Two maps over the screen, worked out only when a spike moves:
//   dose      how much radiation reaches a pixel (0..255), which sets its tone
//   material  how much spike a line has to get through there (0..1)
function mapField(bodies, width, height) {
  const dose = new Uint8Array(width * height);
  const material = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let d = 0;
      let m = 0;
      for (const b of bodies) {
        const out = distanceTo(b, x, y);
        if (out <= 0) {
          d += PEAK * b.heat * faceOf(b, x, y) * (0.8 + 0.2 * Math.min(1, -out / b.size));
          m = Math.max(m, Math.min(1, 0.55 + (-out / b.size) * 0.9 + b.size / 60));
          continue;
        }
        // A hot core that falls off as an inverse square, then a long thin tail
        // that reaches the far side of the screen: radiation, not a glow with an edge.
        const r = out / (b.size * 0.16 + 2); // tight, so the corners stay sharp
        d += (PEAK * 0.75 * b.heat) / (1 + r * r) + (0.025 * b.heat) / (1 + out / 40);
        const halo = b.size * 1.4 + 6;
        if (out < halo) m = Math.max(m, 0.55 * (1 - out / halo) ** 1.5);
      }
      const i = y * width + x;
      dose[i] = (Math.min(PEAK, d) / PEAK) * 255;
      material[i] = m;
    }
  }
  return { dose, material };
}

// One frame of grain over the whole screen: tone plus noise, per channel. Part
// of the noise is single pixels and part comes in 2 x 2 clumps, so it reads as
// grains of different sizes rather than as sensor noise.
function paintGrain(image, dose, width) {
  const px = image.data; // clamps to 0..255 by itself
  const key = (Math.random() * NOISE_MASK) | 0;
  const shift = (Math.random() * NOISE_MASK) | 0;
  const half = width >> 1;
  const fine = Math.round((1 - CLUMP) * 256);
  const coarse = Math.round(CLUMP * 256);
  for (let i = 0, j = 0; i < dose.length; i += 1, j += 4) {
    const x = i % width;
    const y = (i - x) / width;
    const at = ((i ^ key) + shift) & NOISE_MASK;
    const clump = (((((y >> 1) * half + (x >> 1)) ^ shift) + key) | 0x80000) & NOISE_MASK;
    const d = dose[i];
    const base = TONE[d];
    const amp = AMP[d];
    // amp * (fine + coarse) / 256 / 128: noise of -128..127 scaled to the tone's grain.
    const r = NOISE[at] * fine + NOISE[clump] * coarse;
    const g = NOISE[(at + 0x5a5a5) & NOISE_MASK] * fine + NOISE[(clump + 0x5a5a5) & NOISE_MASK] * coarse;
    const bl = NOISE[(at ^ 0x33333) & NOISE_MASK] * fine + NOISE[(clump ^ 0x33333) & NOISE_MASK] * coarse;
    px[j] = base + ((r * amp) >> 15);
    px[j + 1] = base + ((g * amp) >> 15);
    px[j + 2] = base + ((bl * amp) >> 15);
    px[j + 3] = 255;
  }
}

// --- Hour lines -------------------------------------------------------------

// The line for hour `h` (0 = midnight). Hours take the spikes in turn; once every
// spike has a line, the next round passes beside them, alternately left and right,
// so a spike can carry a pair of near-parallel lines as on the plaque.
function aimLine(h, bodies, cx, cy, width, height) {
  let tx;
  let ty;
  if (bodies.length) {
    const b = bodies[h % bodies.length];
    const round = Math.floor(h / bodies.length);
    const side = round === 0 ? 0 : (round % 2 ? 1 : -1) * Math.ceil(round / 2);
    const dx = b.x - cx;
    const dy = b.y - cy;
    const far = Math.hypot(dx, dy);
    if (far > 24) {
      const gap = Math.max(5, b.size * 0.45);
      tx = b.x + (-dy / far) * side * gap;
      ty = b.y + (dx / far) * side * gap;
    }
  }
  if (tx === undefined) {
    // No spike to aim at (or it sits on the centre): a fixed direction instead.
    const a = hash(h, 31) * Math.PI * 2;
    tx = cx + Math.cos(a) * 120;
    ty = cy + Math.sin(a) * 120;
  }
  const reach = Math.hypot(tx - cx, ty - cy);
  const angle = Math.atan2(ty - cy, tx - cx);
  // Past the spike the line runs on a different way each time: some stop short,
  // some leave the screen.
  const length = reach + 90 + hash(h, 32) * Math.max(width, height) * 0.45;
  return { hour: h, angle, reach, length };
}

// How much spike is under (x, y). Off the screen there is none.
function materialAt(material, width, height, x, y) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= width || iy >= height) return 0;
  return material[iy * width + ix];
}

// One hour line: solid in the open, dots inside a spike, its hour in binary.
function drawLine(ctx, line, drawn, cx, cy, material, width, height, complete) {
  const ux = Math.cos(line.angle);
  const uy = Math.sin(line.angle);
  const step = 0.75;
  let runFrom = -1;
  let phase = 0;

  ctx.beginPath();
  const flush = (to) => {
    if (runFrom < 0) return;
    ctx.moveTo(cx + ux * runFrom, cy + uy * runFrom);
    ctx.lineTo(cx + ux * to, cy + uy * to);
    runFrom = -1;
  };
  const dots = [];
  for (let d = 4; d <= drawn; d += step) {
    const x = cx + ux * d;
    const y = cy + uy * d;
    const m = materialAt(material, width, height, x, y);
    if (m < 0.06) {
      if (runFrom < 0) runFrom = d;
      phase = 0;
      continue;
    }
    flush(d);
    // Thicker material: the dots are further apart.
    const period = 4 + m * 6;
    if (phase <= 0) {
      dots.push(x, y);
      phase = period;
    }
    phase -= step;
  }
  flush(drawn);
  ctx.stroke();
  for (let i = 0; i < dots.length; i += 2) {
    ctx.fillRect(dots[i] - 1, dots[i + 1] - 1, 2, 2);
  }

  // A line still growing has no hour written on it yet: that is how it reads as
  // unfinished.
  if (!complete) return;

  // The hour in binary, most significant digit nearest the centre, just past the
  // spike, as far as the line has grown.
  const first = line.reach + 26;
  const spacing = 9;
  const px = -uy;
  const py = ux;
  ctx.beginPath();
  for (let i = 0; i < BITS; i += 1) {
    const d = first + i * spacing;
    if (d > drawn) break;
    const x = cx + ux * d;
    const y = cy + uy * d;
    if (materialAt(material, width, height, x, y) > 0.3) continue;
    if ((line.hour >> (BITS - 1 - i)) & 1) {
      ctx.moveTo(x - px * 4, y - py * 4);
      ctx.lineTo(x + px * 4, y + py * 4);
    } else {
      // A zero: a short, thicker stretch of the line itself.
      ctx.moveTo(x - ux * 2.5 - px * 0.9, y - uy * 2.5 - py * 0.9);
      ctx.lineTo(x + ux * 2.5 - px * 0.9, y + uy * 2.5 - py * 0.9);
      ctx.moveTo(x - ux * 2.5 + px * 0.9, y - uy * 2.5 + py * 0.9);
      ctx.lineTo(x + ux * 2.5 + px * 0.9, y + uy * 2.5 + py * 0.9);
    }
  }
  ctx.stroke();
}

// --- The screen -------------------------------------------------------------

export function createPulsarMap(width, height) {
  const lines = document.createElement("canvas");
  lines.width = width;
  lines.height = height;
  const lc = lines.getContext("2d");
  let image = null;
  let field = null;
  let spikeKey = "";
  let lineKey = "";
  let lastGrain = -Infinity;

  // Draws the screen if it is due. True when the picture changed.
  return function paint(ctx, holes, now) {
    if (!image) image = ctx.createImageData(width, height);
    const bodies = holes.map(bodyOf);
    const cx = CENTRE.x * width;
    const cy = CENTRE.y * height;

    const nextSpikes = bodies.map((b) => `${b.x | 0},${b.y | 0},${b.size | 0}`).join(";");
    const spikesMoved = nextSpikes !== spikeKey || !field;
    if (spikesMoved) {
      spikeKey = nextSpikes;
      field = mapField(bodies, width, height);
    }

    // The current hour's line grows smoothly, so redraw it a few times a minute.
    const hour = now.getHours();
    const into = (now.getMinutes() * 60 + now.getSeconds()) / 3600;
    const nextLines = `${hour}|${Math.floor(into * 720)}`;
    if (spikesMoved || nextLines !== lineKey) {
      lineKey = nextLines;
      lc.clearRect(0, 0, width, height);
      lc.strokeStyle = "#ffffff";
      lc.fillStyle = "#ffffff";
      lc.lineWidth = LINE;
      lc.lineCap = "butt";
      for (let h = 0; h <= hour; h += 1) {
        const line = aimLine(h, bodies, cx, cy, width, height);
        // Hours already gone are whole lines. This hour's line grows evenly from
        // nothing at :00 to whole at the next hour, so at 13:30 there are 13 whole
        // lines and a 14th at half length.
        const complete = h < hour;
        const drawn = complete ? line.length : line.length * into;
        drawLine(lc, line, drawn, cx, cy, field.material, width, height, complete);
      }
      // The centre, where every line starts.
      lc.beginPath();
      lc.arc(cx, cy, 2.4, 0, Math.PI * 2);
      lc.fill();
    }

    const t = performance.now();
    if (!spikesMoved && t - lastGrain < 1000 / GRAIN_FPS) return false;
    lastGrain = t;
    paintGrain(image, field.dose, width);
    ctx.putImageData(image, 0, 0);
    ctx.drawImage(lines, 0, 0);
    return true;
  };
}
