import { MONO } from "./technical.js";

// Earth: the time marks on the bottom screen. The middle screen's field is in
// spectrum.js.
//
//   spike shadows -> seconds: each shadow is typed out of the current second,
//                    "37373737", like a SYMAP density map. They widen and the type
//                    gets heavier as the minute fills, then reset at :00.
//   carved marks  -> the 24-hour dial round the edge of the ground
//   darkness      -> night
//   trails        -> seconds: each second a ray from space lands and leaves one
//                    trail. They are wiped when the minute is full.

export const BONE = "#ece3cc";
export const INK = "#160b07";

// A repeatable "random" number from 0 to 1.
export function hash(seed, index) {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function hourOfDay(now) {
  return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600 + now.getMilliseconds() / 3600000;
}

// Which way the shadows point on a screen, as an angle. The sun is the other way.
export function shadowAngle(now) {
  return (hourOfDay(now) / 24 + 0.5) * Math.PI * 2 - Math.PI / 2;
}

// The ground darkens towards midnight.
export function drawNight(ctx, width, height, now, strength) {
  const darkness = (1 + Math.cos((hourOfDay(now) / 24) * Math.PI * 2)) / 2; // 1 at midnight
  ctx.fillStyle = `rgba(20, 8, 6, ${strength * darkness})`;
  ctx.fillRect(0, 0, width, height);
}

function fillTriangle(ctx, ax, ay, bx, by, cx, cy) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();
}

// --- Seconds as type -----------------------------------------------------

// How far through the minute we are, 0 at :00 to 1 at :59.999.
export function minuteFill(now) {
  return (now.getSeconds() + now.getMilliseconds() / 1000) / 60;
}

// The type for the shadows, set once per second instead of once per frame: a
// small tile holding two rows of the current second (the second row shifted by
// one character), pre-blurred at a few strengths. Shadows are filled with it as
// a repeating pattern, so no text is drawn while the clock runs.
const BLURS = [0.15, 0.4, 0.7, 1.0, 1.3, 1.6, 1.95]; // px, sharp at the root to soft at the tip
let typeKey = "";
let typeSet = null;

function setType(ctx, text, weight, size) {
  const key = `${text}|${weight}|${size}`;
  if (key === typeKey) return typeSet;
  typeKey = key;
  const font = `${weight} ${size}px ${MONO}`;
  ctx.save();
  ctx.font = font;
  const charW = ctx.measureText(text).width / text.length;
  ctx.restore();
  const lead = size * 0.96;
  const w = Math.max(1, Math.round(charW * text.length));
  const h = Math.max(1, Math.round(lead * 2));

  const sharp = document.createElement("canvas");
  sharp.width = w;
  sharp.height = h;
  const s = sharp.getContext("2d");
  s.font = font;
  s.fillStyle = "rgb(22, 11, 7)";
  s.textBaseline = "middle";
  for (let c = 0; c < text.length; c += 1) {
    s.fillText(text[c], c * charW, lead * 0.5); // even rows
    s.fillText(text[(c + 1) % text.length], c * charW, lead * 1.5); // odd rows, one character on
  }

  // Blur a 3 x 3 repeat and keep the middle, so the tile still joins up seamlessly.
  const repeat = document.createElement("canvas");
  repeat.width = w * 3;
  repeat.height = h * 3;
  const r = repeat.getContext("2d");
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) r.drawImage(sharp, i * w, j * h);
  const soft = document.createElement("canvas");
  soft.width = w * 3;
  soft.height = h * 3;
  const sc = soft.getContext("2d");
  const offset = new DOMMatrix([1, 0, 0, 1, 0, -lead * 0.5]); // row centres on y = 0, lead, ...
  const patterns = BLURS.map((blur) => {
    sc.clearRect(0, 0, w * 3, h * 3);
    sc.filter = `blur(${blur}px)`;
    sc.drawImage(repeat, 0, 0);
    sc.filter = "none";
    const tile = document.createElement("canvas");
    tile.width = w;
    tile.height = h;
    tile.getContext("2d").drawImage(soft, w, h, w, h, 0, 0, w, h);
    const pattern = ctx.createPattern(tile, "repeat");
    pattern.setTransform(offset);
    return pattern;
  });
  typeSet = { charW, patterns };
  return typeSet;
}

// How dark the type is at `d` (0 at the spike, 1 at the tip).
function inkAt(d, fill) {
  const stops = [[0, 0.88 + fill * 0.1], [0.5, 0.8], [0.82, 0.48], [1, 0]];
  for (let i = 1; i < stops.length; i += 1) {
    if (d <= stops[i][0]) {
      const [d0, a0] = stops[i - 1];
      const [d1, a1] = stops[i];
      return a0 + ((a1 - a0) * (d - d0)) / (d1 - d0);
    }
  }
  return 0;
}

// A shadow set in type: a broad truncated silhouette along `angle`, `length` long and
// `width` wide at the root, filled with rows of the current second, repeated.
// The ink fades and diffuses with distance from the spike. It is filled in bands a
// few characters long; band edges fall between characters, never through a digit.
export function drawAsciiShadow(ctx, x, y, angle, length, width, now, size = 10) {
  const fill = minuteFill(now);
  const text = String(now.getSeconds()).padStart(2, "0");
  const weight = 700 + Math.round(fill * 2) * 100; // 700 .. 900
  const { charW, patterns } = setType(ctx, text, weight, size);
  const half = (at) => (width / 2) * (1 - 0.35 * Math.min(1, at / length));

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -half(0));
  ctx.lineTo(length, -half(length));
  ctx.lineTo(length, half(length));
  ctx.lineTo(0, half(0));
  ctx.closePath();
  const wash = ctx.createLinearGradient(0, 0, length, 0);
  wash.addColorStop(0, "rgba(14, 8, 5, 0.19)");
  wash.addColorStop(0.55, "rgba(14, 8, 5, 0.12)");
  wash.addColorStop(1, "rgba(14, 8, 5, 0)");
  ctx.fillStyle = wash;
  ctx.fill();

  const band = charW * 3;
  for (let x0 = 0; x0 < length; x0 += band) {
    const x1 = Math.min(length, x0 + band);
    const d = (x0 + x1) / 2 / length;
    const alpha = inkAt(d, fill);
    if (alpha <= 0.005) break;
    const blur = 0.15 + 1.8 * d * d;
    let pick = 0;
    for (let i = 1; i < BLURS.length; i += 1) if (Math.abs(BLURS[i] - blur) < Math.abs(BLURS[pick] - blur)) pick = i;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = patterns[pick];
    ctx.beginPath();
    ctx.moveTo(x0, -half(x0));
    ctx.lineTo(x1, -half(x1));
    ctx.lineTo(x1, half(x1));
    ctx.lineTo(x0, half(x0));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// --- Hours --------------------------------------------------------------

// The size of the sundial ring, in pixels.
function dialSize(width, height) {
  return { rx: width * 0.465, ry: height * 0.44 };
}

// A warning sign without words: three thorns bursting out of one point.
function drawThornGlyph(ctx, x, y, size, turn) {
  for (let i = 0; i < 3; i += 1) {
    const a = turn + (i / 3) * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const w = size * 0.28;
    // A pale edge under a dark cut, so it looks carved into the dust.
    ctx.fillStyle = "rgba(240, 230, 205, 0.55)";
    fillTriangle(ctx, x + dx * size + 1.5, y + dy * size + 1.5, x - dy * w + 1.5, y + dx * w + 1.5, x + dy * w + 1.5, y - dx * w + 1.5);
    ctx.fillStyle = INK;
    fillTriangle(ctx, x + dx * size, y + dy * size, x - dy * w, y + dx * w, x + dy * w, y - dx * w);
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

// The 24 carved hour marks round the edge of the ground. They never move, so they
// are painted once, into the ground picture. The four quarter marks are signs.
export function drawDial(ctx, width, height) {
  const { rx, ry } = dialSize(width, height);
  const cx = width / 2;
  const cy = height / 2;
  for (let hour = 0; hour < 24; hour += 1) {
    const a = (hour / 24 + 0.5) * Math.PI * 2 - Math.PI / 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const x = cx + dx * rx;
    const y = cy + dy * ry;
    if (hour % 6 === 0) {
      drawThornGlyph(ctx, x, y, 20, a);
      continue;
    }
    // A notch pointing inwards: long every three hours, short otherwise.
    const length = hour % 3 === 0 ? 30 : 15;
    const w = hour % 3 === 0 ? 5 : 3.5;
    ctx.fillStyle = INK;
    fillTriangle(ctx, x - dx * length, y - dy * length, x - dy * w, y + dx * w, x + dy * w, y - dx * w);
  }
}

// --- Seconds ------------------------------------------------------------

// A trail that runs almost straight for `straight` steps, then winds into a tight
// spiral, like a particle losing speed in a magnetic field. Drawn as short steps.
function drawCurl(ctx, x, y, heading, steps, stepLength, turn, width, straight = 0) {
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < steps; i += 1) {
    if (i < straight) {
      heading += turn * 0.15;
    } else {
      // Slowing down: it turns harder and moves less each step, so it spirals in.
      heading += turn * (1 + (i - straight) * 0.5);
      stepLength *= 0.94;
    }
    x += Math.cos(heading) * stepLength;
    y += Math.sin(heading) * stepLength;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// Where a ray from space lands: a trail like the ones in a cloud chamber. It runs
// on the way the ray was falling and curls up at the end. Every tenth second
// leaves a heavy trail instead: thick and straight, with a ring where it landed
// and two small curls knocked out sideways.
export function drawTrack(ctx, x, y, angle, seed, heavy) {
  const side = hash(seed, 3) < 0.5 ? -1 : 1; // which way it curls
  ctx.strokeStyle = INK;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (!heavy) {
    const straight = 3 + Math.floor(hash(seed, 5) * 14); // each trail runs a different length
    const heading = angle + (hash(seed, 6) - 0.5) * 2.2; // knocked off course on landing
    drawCurl(ctx, x, y, heading, straight + 26, 5, side * (0.09 + hash(seed, 4) * 0.05), 3, straight);
  } else {
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * 80, y + Math.sin(angle) * 80);
    ctx.stroke();
    for (const at of [0.35, 0.7]) {
      const bx = x + Math.cos(angle) * 80 * at;
      const by = y + Math.sin(angle) * 80 * at;
      drawCurl(ctx, bx, by, angle + side * 1.3, 12, 3.5, -side * 0.12, 2);
    }
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
}
