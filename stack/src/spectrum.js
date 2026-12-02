// The middle screen: the air in between, as a live wave, like the sea round rocks.
//
// A source low on the left sends out one radial wave. The wave is solved on a
// coarse grid (the 2D wave equation, stepped in time), and every spike that pierces
// this screen is a solid rock in it: the wave bends round each spike, reflects
// off it and leaves a shadow and broken interference behind it.
//
// Two layers:
//   lines   thin black hairlines along every wavefront (where the wave crosses
//           zero), and thin white rings round the spikes, like foam lines round a
//           rock: they merge round spikes standing close together and swell in
//           and out as each wave passes. These are exact.
//   colour  the wave's strength in colour. This layer is deliberately wrong
//           ("ebakorrektne"): stepped, warped, smeared, out of register.
//
//   minutes, ones -> colour builds up through every ten minutes:
//                    :x0  two dim, greyed blue steps, almost no colour
//                    each minute two more steps, more saturated and brighter, and
//                    the hues reach further round the rainbow
//                    :x9  the steps have melted into a washy oil-spill rainbow:
//                    the hues run round twice, swirl and smear
//   minutes, tens -> spread: every ten minutes the colours bleed further apart
//                    (the channels slip out of register, warp and blur), up to
//                    :50-:59, then everything resets at the hour
//   motion        -> the wave travels slowly, about 20 px a second

import { hash } from "./elements.js";

const CELL = 3; // px per grid cell
const COURANT = 0.5; // grid cells the wave moves per step (must stay below 0.7)
const WAVELENGTH = 66; // px
const SPEED = 20; // px per second
const SOURCE = { x: 0.2, y: 0.9 }; // fractions of the screen: bottom left
const LOBE = -0.87; // radians: the strongest direction, up and to the right
const SPONGE = 12; // cells round the edge that soak the wave up, so it never bounces back
const WARM_UP = 70; // seconds solved before the first frame, so the screen starts full
const OUTLINES = [7, 15, 25, 37, 51]; // px from a spike's edge: the rings drawn round it
const SWELL = 6; // px: how far the passing wave pushes those rings in and out
const FAR = OUTLINES[OUTLINES.length - 1] + SWELL * 2; // px: past this, no rings
const FPS = 30; // the wave is slow, so the screen is repainted at most this often

// A spike's footprint in the water: wide enough that the wave has to go round it.
function rockRadius(h) {
  return Math.max(9, h.size * 1.1);
}

// How far through the current ten minutes: 0 at :x0, 1 at :x9.
export function buildUp(now) {
  return (now.getMinutes() % 10) / 9;
}

// How many separate colour steps this minute: 2 at :x0, two more every minute.
export function colourCount(now) {
  return 2 + 2 * (now.getMinutes() % 10);
}

export function spreadLevel(now) {
  return Math.floor(now.getMinutes() / 10); // 0..5
}

function hslToRgb(h, s, l) {
  const f = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
  };
  return [f(0), f(8), f(4)];
}

// The colours for one minute, 256 of them from calm water (0) to the wave's crest
// (1). Early in the ten minutes the scale is a few dim steps of blue. Every minute
// adds steps, saturation, light and hue range; by :x9 the steps have melted
// together and the hue runs round the wheel twice, like light on an oil film.
function makePalette(minute) {
  const ones = minute % 10;
  const p = ones / 9;
  const count = 2 + 2 * ones;
  const span = 0.06 + p * 1.35; // turns of the hue wheel
  const melt = p ** 1.5; // 0 = hard steps, 1 = continuous wash
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i += 1) {
    const v = i / 255;
    const stepped = Math.min(count - 1, Math.floor(v * count)) / (count - 1);
    const t = stepped + (v - stepped) * melt;
    const hue = (((0.64 - t * span) % 1) + 1) % 1; // from blue, through cyan, green, yellow, red, magenta
    const sat = 0.18 + 0.67 * p;
    const light = 0.16 + t * (0.22 + 0.1 * p) + 0.16 * p;
    const [r, g, b] = hslToRgb(hue, sat, light);
    lut[i * 3] = r;
    lut[i * 3 + 1] = g;
    lut[i * 3 + 2] = b;
  }
  return lut;
}

export function createSpectrum(width, height) {
  const cols = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  const n = cols * rows;
  let prev = new Float32Array(n);
  let cur = new Float32Array(n);
  let next = new Float32Array(n);
  const shown = new Float32Array(n); // between two steps, for smooth motion
  const band = new Uint8Array(n);
  const water = new Uint8Array(n).fill(1);
  const damp = new Float32Array(n);
  const gain = new Float32Array(n);
  const dist = new Float32Array(n); // px from the nearest spike's edge
  const swell = new Float32Array(n); // that distance, pushed by the wave

  const si = Math.round((width * SOURCE.x) / CELL);
  const sj = Math.round((height * SOURCE.y) / CELL);
  const ux = Math.cos(LOBE);
  const uy = Math.sin(LOBE);
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i;
      const edge = Math.min(i, j, cols - 1 - i, rows - 1 - j);
      if (edge < SPONGE) damp[k] = 0.25 * ((SPONGE - edge) / SPONGE) ** 2;
      // Brighter in the main direction, and lifted with distance, since the
      // wave itself thins out as it spreads.
      const dx = i - si;
      const dy = j - sj;
      const r = Math.sqrt(dx * dx + dy * dy) || 1;
      const c = (dx * ux + dy * uy) / r;
      gain[k] = (0.4 + 0.3 * (1 + c)) * Math.sqrt(1 + r / 12);
    }
  }

  const C2 = COURANT * COURANT;
  const cyclesPerStep = (COURANT * CELL) / WAVELENGTH;
  const stepsPerSecond = SPEED / (COURANT * CELL);
  let step = 0;

  function advance() {
    for (let j = 1; j < rows - 1; j += 1) {
      for (let i = 1; i < cols - 1; i += 1) {
        const k = j * cols + i;
        if (!water[k]) {
          next[k] = 0;
          continue;
        }
        const lap = cur[k - 1] + cur[k + 1] + cur[k - cols] + cur[k + cols] - 4 * cur[k];
        const d = damp[k];
        next[k] = (2 * cur[k] - (1 - d) * prev[k] + C2 * lap) / (1 + d);
      }
    }
    const push = Math.sin(Math.PI * 2 * cyclesPerStep * step);
    for (let dj = -1; dj <= 1; dj += 1) {
      for (let di = -1; di <= 1; di += 1) {
        next[(sj + dj) * cols + si + di] += push * (di || dj ? 0.25 : 0.5);
      }
    }
    [prev, cur, next] = [cur, next, prev];
    step += 1;
  }

  // The spikes in this screen become rock: no wave inside them. Only redone when
  // the spikes move (a tilt, a new day, the field growing).
  let rocksKey = "";
  // Every grid square (by its top-left point), and just those near a spike, where
  // the rings can be. Contours only look at these.
  const allSquares = new Int32Array((cols - 1) * (rows - 1));
  for (let j = 0, q = 0; j < rows - 1; j += 1) for (let i = 0; i < cols - 1; i += 1) allSquares[q++] = j * cols + i;
  let nearSquares = new Int32Array(0);
  function setRocks(holes) {
    const key = holes.map((h) => `${Math.round(h.x)},${Math.round(h.y)},${Math.round(h.size)}`).join(";");
    if (key === rocksKey) return;
    rocksKey = key;
    water.fill(1);
    dist.fill(1e4);
    for (const h of holes) {
      const Rpx = rockRadius(h);
      const R = Rpx / CELL;
      const ci = h.x / CELL;
      const cj = h.y / CELL;
      if (Math.hypot(ci - si, cj - sj) < R + 3) continue; // never bury the source
      const reach = (Rpx + OUTLINES[OUTLINES.length - 1] + SWELL * 2) / CELL;
      for (let j = Math.max(0, Math.floor(cj - reach)); j <= Math.min(rows - 1, Math.ceil(cj + reach)); j += 1) {
        for (let i = Math.max(0, Math.floor(ci - reach)); i <= Math.min(cols - 1, Math.ceil(ci + reach)); i += 1) {
          const d = Math.hypot(i - ci, j - cj) * CELL - Rpx;
          const k = j * cols + i;
          if (d < dist[k]) dist[k] = Math.max(0, d);
        }
      }
      for (let j = Math.max(1, Math.floor(cj - R)); j <= Math.min(rows - 2, Math.ceil(cj + R)); j += 1) {
        for (let i = Math.max(1, Math.floor(ci - R)); i <= Math.min(cols - 2, Math.ceil(ci + R)); i += 1) {
          if ((i - ci) ** 2 + (j - cj) ** 2 <= R * R) water[j * cols + i] = 0;
        }
      }
    }
    nearSquares = allSquares.filter((a) => Math.min(dist[a], dist[a + 1], dist[a + cols], dist[a + cols + 1]) <= FAR);
  }

  const mesh = document.createElement("canvas");
  mesh.width = cols;
  mesh.height = rows;
  const meshCtx = mesh.getContext("2d");
  const image = meshCtx.createImageData(cols, rows);
  // The bleed: the colour is shrunk into this and stretched back, which softens it
  // far more cheaply than a blur filter.
  const soft = document.createElement("canvas");
  const softCtx = soft.getContext("2d");
  let softW = 0;
  let softH = 0;
  const readR = new Int32Array(n);
  const readG = new Int32Array(n);
  const readB = new Int32Array(n);
  const swirl = new Int16Array(n);
  let readAt = -Infinity;
  let readSpread = -1;
  let readFluid = -1;
  let warm = false;
  let last = 0;
  let owed = 0;
  let peak = 1;
  let paletteMinute = -1;
  let palette = [];
  let shownAt = -Infinity;

  // Returns false when it is too soon to repaint, so the screen keeps its picture.
  return function draw(ctx, holes, now) {
    setRocks(holes);
    const clock = performance.now();
    if (warm && clock - shownAt < 1000 / FPS - 2) return false;
    shownAt = clock;
    if (!warm) {
      for (let s = 0; s < WARM_UP * stepsPerSecond; s += 1) advance();
      warm = true;
      last = clock;
    }
    owed += Math.min(0.25, (clock - last) / 1000) * stepsPerSecond;
    last = clock;
    while (owed >= 1) {
      advance();
      owed -= 1;
    }

    const minute = now.getMinutes();
    if (minute !== paletteMinute) {
      paletteMinute = minute;
      palette = makePalette(minute);
    }
    const spread = spreadLevel(now);
    const fluid = buildUp(now) ** 2; // how much the oil film swirls

    // Strength of the wave in each cell, as a colour step.
    let most = 1e-6;
    for (let k = 0; k < n; k += 1) {
      const u = prev[k] + (cur[k] - prev[k]) * owed;
      shown[k] = u;
      const v = Math.abs(u) * gain[k];
      if (v > most && water[k] && damp[k] === 0) most = v;
    }
    peak += (most * 0.85 - peak) * 0.05;
    for (let k = 0; k < n; k += 1) {
      const v = Math.min(0.9999, (Math.abs(shown[k]) * gain[k]) / peak);
      band[k] = Math.floor(v * 255);
    }

    // The colour, read a little in the wrong place: warped, and each channel from
    // its own offset. Both grow with every ten minutes.
    // Where each pixel reads its red, green and blue from (warped, and slipped apart
    // every ten minutes), and how far the oil film shifts its colour. These drift
    // slowly, so they are only worked out again five times a second.
    if (clock - readAt > 200 || readSpread !== spread || readFluid !== fluid) {
      readAt = clock;
      readSpread = spread;
      readFluid = fluid;
      const t = clock / 1000;
      const warp = 0.8 + spread * 1.6;
      const slip = spread * 1.2;
      const cell = (x, y) =>
        Math.min(rows - 1, Math.max(0, Math.round(y))) * cols + Math.min(cols - 1, Math.max(0, Math.round(x)));
      let k = 0;
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          const wx = i + warp * Math.sin(j * 0.11 + t * 0.21 + Math.sin(i * 0.043));
          const wy = j + warp * Math.cos(i * 0.087 - t * 0.17);
          readR[k] = cell(wx + slip, wy);
          readG[k] = cell(wx, wy);
          readB[k] = cell(wx - slip, wy + slip * 0.6);
          swirl[k] = fluid
            ? Math.round(fluid * 110 * Math.sin(i * 0.028 + j * 0.022 + t * 0.12 + 2.4 * Math.sin(j * 0.019 - i * 0.011 + t * 0.07)))
            : 0;
          k += 1;
        }
      }
    }
    const data = image.data;
    for (let k = 0, p = 0; k < n; k += 1, p += 4) {
      const shift = swirl[k];
      data[p] = palette[Math.min(255, Math.max(0, band[readR[k]] + shift)) * 3];
      data[p + 1] = palette[Math.min(255, Math.max(0, band[readG[k]] + shift)) * 3 + 1];
      data[p + 2] = palette[Math.min(255, Math.max(0, band[readB[k]] + shift)) * 3 + 2];
      data[p + 3] = 255;
    }
    meshCtx.putImageData(image, 0, 0);
    // Washed: smeared more as the colours build up, and more again every ten minutes.
    // It is shrunk in halves, never more than 2x at once, so it softens instead of
    // breaking into blocks.
    let colour = mesh;
    const shrink = 1 + fluid * 1.4 + spread * 0.45;
    if (shrink > 1.05) {
      let w = cols;
      let h = rows;
      soft.width = cols;
      soft.height = rows;
      softCtx.drawImage(mesh, 0, 0);
      while (w > cols / shrink + 0.5) {
        const nw = Math.max(Math.round(cols / shrink), Math.round(w / 2));
        const nh = Math.max(Math.round(rows / shrink), Math.round(h / 2));
        softCtx.drawImage(soft, 0, 0, w, h, 0, 0, nw, nh);
        w = nw;
        h = nh;
      }
      softW = w;
      softH = h;
      colour = soft;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (colour === soft) ctx.drawImage(soft, 0, 0, softW, softH, 0, 0, cols * CELL, rows * CELL);
    else ctx.drawImage(colour, 0, 0, cols * CELL, rows * CELL);
    ctx.restore();

    // The rings round the spikes: distance from the rock, pushed by the wave.
    for (let k = 0; k < n; k += 1) {
      const push = Math.max(-1, Math.min(1, (shown[k] * gain[k]) / peak));
      swell[k] = dist[k] - SWELL * push;
    }
    drawWavefronts(ctx, cols, allSquares, shown, water, gain, peak);
    drawOutlines(ctx, cols, nearSquares, swell);
    drawRocks(ctx, holes, `rgb(${palette[0]}, ${palette[1]}, ${palette[2]})`);
    return true;
  };
}

// Marching squares: adds to the current path the line where `f` crosses `level`,
// over the given squares (each named by its top-left grid point), skipping any
// `skip` rejects. Grid point (i, j) sits at the centre of its cell.
function contour(ctx, cols, squares, f, level, skip) {
  const at = (k1, k2) => (level - f[k1]) / (f[k2] - f[k1]);
  const points = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let q = 0; q < squares.length; q += 1) {
    const a = squares[q]; // top left, then clockwise
    const b = a + 1;
    const c = a + cols + 1;
    const d = a + cols;
    const la = f[a] < level;
    const lb = f[b] < level;
    const lc = f[c] < level;
    const ld = f[d] < level;
    if (la === lb && lb === lc && lc === ld) continue;
    if (skip && skip(a, b, c, d)) continue;
    const x = ((a % cols) + 0.5) * CELL;
    const y = (((a / cols) | 0) + 0.5) * CELL;
    let m = 0;
    if (la !== lb) { points[m++] = x + at(a, b) * CELL; points[m++] = y; }
    if (lb !== lc) { points[m++] = x + CELL; points[m++] = y + at(b, c) * CELL; }
    if (ld !== lc) { points[m++] = x + at(d, c) * CELL; points[m++] = y + CELL; }
    if (la !== ld) { points[m++] = x; points[m++] = y + at(a, d) * CELL; }
    for (let k = 0; k + 3 < m; k += 4) {
      ctx.moveTo(points[k], points[k + 1]);
      ctx.lineTo(points[k + 2], points[k + 3]);
    }
  }
}

// Hairlines where the wave crosses zero: the exact wavefronts, bending round the
// rocks.
function drawWavefronts(ctx, cols, squares, u, water, gain, peak) {
  const quiet = peak * 0.04;
  ctx.save();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  contour(ctx, cols, squares, u, 0, (a, b, c, d) =>
    !water[a] || !water[b] || !water[c] || !water[d] ||
    Math.max(Math.abs(u[a]) * gain[a], Math.abs(u[c]) * gain[c]) < quiet);
  ctx.stroke();
  ctx.restore();
}

// The rings round the spikes, nearest first, fading outwards. Where two spikes
// stand close their rings join into one line round both.
function drawOutlines(ctx, cols, squares, swell) {
  ctx.save();
  OUTLINES.forEach((level, index) => {
    ctx.lineWidth = index === 0 ? 1.6 : 1.2;
    ctx.strokeStyle = `rgba(255, 255, 255, ${1 - index * 0.12})`;
    ctx.beginPath();
    contour(ctx, cols, squares, swell, level, null);
    ctx.stroke();
  });
  ctx.restore();
}

// Each spike where it pierces the screen: a plain disc of the calm-water colour
// (no wave lives inside rock), with a dark edge.
function drawRocks(ctx, holes, calm) {
  ctx.save();
  ctx.fillStyle = calm;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.9)";
  ctx.lineWidth = 1.25;
  for (const h of holes) {
    ctx.beginPath();
    ctx.arc(h.x, h.y, rockRadius(h), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
