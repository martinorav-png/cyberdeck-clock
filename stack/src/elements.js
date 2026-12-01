// Earth and air: the time marks on the bottom and middle screens. No words, no numbers.
//
//   spike shadows -> hours: they turn once a day. Midnight points to the front,
//                    06:00 left, noon back, 18:00 right. Carved marks round the
//                    edge of the ground read them like a sundial.
//   darkness      -> night
//   wave rings    -> minutes (middle): a thick ring is ten minutes, a thin ring one
//   wave field    -> the month spikes give off waves; they move out one step a second
//   trails        -> seconds (bottom): each second a ray from space lands and leaves
//                    one trail. They are wiped when the minute is full.

export const FLATTEN = 0.65; // the ground is seen at an angle, so circles become ovals
export const BONE = "#ece3cc";
export const INK = "#160b07";

// A repeatable "random" number from 0 to 1.
export function hash(seed, index) {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function hourOfDay(now) {
  return now.getHours() + now.getMinutes() / 60;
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

// --- Hours --------------------------------------------------------------

// The shadow thrown along the ground by one spike standing at (x, y).
export function drawSunShadow(ctx, x, y, baseLength, width, now, alpha) {
  const hour = hourOfDay(now);
  const angle = shadowAngle(now);
  const length = baseLength * (0.75 + 0.55 * Math.abs(Math.sin(((hour - 12) / 12) * Math.PI)));
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);

  ctx.fillStyle = `rgba(14, 8, 5, ${alpha})`;
  fillTriangle(
    ctx,
    x + dx * length,
    y + dy * length * FLATTEN,
    x - (dy * width) / 2,
    y + (dx * width * FLATTEN) / 2,
    x + (dy * width) / 2,
    y - (dx * width * FLATTEN) / 2,
  );
}

// The size of the sundial ring, in pixels.
function dialSize(width, height) {
  return { rx: width * 0.465, ry: height * 0.44 };
}

// The shadow of the whole field, cast from its middle out to the carved ring.
// It is the hand that is read against the marks.
export function drawFieldShadow(ctx, width, height, now) {
  const { rx, ry } = dialSize(width, height);
  const angle = shadowAngle(now);
  const cx = width / 2;
  const cy = height / 2;
  const tipX = cx + Math.cos(angle) * rx * 0.97;
  const tipY = cy + Math.sin(angle) * ry * 0.97;
  const side = 22;
  ctx.fillStyle = "rgba(14, 8, 5, 0.62)";
  fillTriangle(
    ctx,
    tipX,
    tipY,
    cx - Math.sin(angle) * side,
    cy + Math.cos(angle) * side,
    cx + Math.sin(angle) * side,
    cy - Math.cos(angle) * side,
  );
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

// --- Minutes ------------------------------------------------------------

// One rippled ring round the middle of the screen. Where a spike stands close to
// the ring, the ring is pushed out round it, as a wave bends round a post.
function drawWave(ctx, width, height, radius, thickness, seed, posts) {
  ctx.beginPath();
  for (let i = 0; i <= 140; i += 1) {
    const angle = (i / 140) * Math.PI * 2;
    let r = radius * (1 + 0.02 * Math.sin(angle * 14 + seed));
    let x = width / 2 + Math.cos(angle) * r;
    let y = height / 2 + Math.sin(angle) * r * 0.56;
    for (const p of posts) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < 55) r += (55 - d) * 0.45;
    }
    x = width / 2 + Math.cos(angle) * r;
    y = height / 2 + Math.sin(angle) * r * 0.56;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = "rgba(10, 4, 3, 0.85)";
  ctx.lineWidth = thickness + 5;
  ctx.stroke();
  ctx.strokeStyle = BONE;
  ctx.lineWidth = thickness;
  ctx.stroke();
}

// Minutes: thick rings for the tens (inside), thin rings for the rest (outside).
export function drawMinuteWaves(ctx, width, height, now, posts) {
  const minutes = now.getMinutes();
  const tens = Math.floor(minutes / 10);
  const ones = minutes % 10;
  const drift = now.getTime() / 350; // the ripples creep round

  for (let i = 0; i < tens; i += 1) {
    drawWave(ctx, width, height, 80 + i * 40, 11, drift + i, posts);
  }
  for (let i = 0; i < ones; i += 1) {
    drawWave(ctx, width, height, 80 + tens * 40 + i * 22, 3.5, drift + tens + i, posts);
  }
}

// The waves the month spikes give off, crossing each other on the middle screen:
// every spike sends out its own rings, which fade as they spread. The rings move
// out by one step each second.
const WAVE_STEP = 44; // pixels between two rings

export function drawWaveField(ctx, sources, now) {
  const step = (now.getMilliseconds() / 1000) * WAVE_STEP;
  ctx.lineWidth = 3;
  for (const s of sources) {
    for (let n = 0; n < 16; n += 1) {
      const r = 14 + n * WAVE_STEP + step;
      const a = 0.85 / (1 + r * 0.012);
      ctx.strokeStyle = `rgba(190, 86, 54, ${a})`;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, r, r * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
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
