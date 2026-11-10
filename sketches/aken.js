function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(from, to, amount) {
  return from + (to - from) * amount;
}

function smootherstep(amount) {
  const t = clamp(amount, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function mix(from, to, amount) {
  return from.map((channel, index) => channel + (to[index] - channel) * amount);
}

function channel(value) {
  return value < 0 ? 0 : value > 255 ? 255 : value | 0;
}

function rgba(color, alpha) {
  return "rgba(" + channel(color[0]) + "," + channel(color[1]) + "," + channel(color[2]) + "," + alpha + ")";
}

function hash(n) {
  let x = Math.imul(n | 0, 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 4294967296;
}

function noise(t) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i), hash(i + 1), u);
}

function luminance(color) {
  return (color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722) / 255;
}

function pulse(local, at, width) {
  const distance = Math.abs(local - at);
  if (distance > width) return 0;
  return Math.cos((distance / width) * Math.PI * 0.5);
}

const ATMOSPHERE = [
  { t: 0, zenith: [9, 14, 28], horizon: [22, 30, 48], sun: [255, 206, 164], wall: [34, 36, 44], wood: [22, 24, 30], intensity: 0.07, warmth: 0.04, stars: 1 },
  { t: 0.16, zenith: [10, 16, 32], horizon: [32, 36, 58], sun: [255, 196, 154], wall: [36, 38, 48], wood: [24, 26, 32], intensity: 0.08, warmth: 0.06, stars: 0.92 },
  { t: 0.21, zenith: [20, 30, 58], horizon: [120, 86, 92], sun: [255, 168, 112], wall: [58, 50, 54], wood: [32, 28, 32], intensity: 0.16, warmth: 0.48, stars: 0.45 },
  { t: 0.25, zenith: [58, 86, 132], horizon: [214, 156, 122], sun: [255, 178, 116], wall: [142, 112, 98], wood: [58, 42, 36], intensity: 0.42, warmth: 0.82, stars: 0.05 },
  { t: 0.3, zenith: [78, 122, 168], horizon: [226, 186, 156], sun: [255, 206, 150], wall: [176, 150, 132], wood: [64, 50, 42], intensity: 0.62, warmth: 0.64, stars: 0 },
  { t: 0.38, zenith: [92, 146, 186], horizon: [208, 206, 190], sun: [255, 228, 186], wall: [200, 190, 176], wood: [68, 54, 46], intensity: 0.8, warmth: 0.38, stars: 0 },
  { t: 0.5, zenith: [74, 138, 184], horizon: [168, 198, 208], sun: [255, 248, 236], wall: [212, 206, 196], wood: [72, 60, 52], intensity: 1, warmth: 0.1, stars: 0 },
  { t: 0.64, zenith: [82, 140, 182], horizon: [198, 190, 168], sun: [255, 224, 176], wall: [206, 192, 172], wood: [70, 56, 46], intensity: 0.88, warmth: 0.36, stars: 0 },
  { t: 0.72, zenith: [70, 112, 164], horizon: [220, 170, 124], sun: [255, 186, 112], wall: [196, 158, 124], wood: [66, 48, 38], intensity: 0.7, warmth: 0.7, stars: 0 },
  { t: 0.77, zenith: [52, 74, 128], horizon: [206, 122, 84], sun: [255, 154, 78], wall: [168, 112, 82], wood: [54, 38, 32], intensity: 0.5, warmth: 0.9, stars: 0.02 },
  { t: 0.81, zenith: [28, 40, 78], horizon: [148, 72, 68], sun: [255, 132, 72], wall: [96, 62, 58], wood: [36, 28, 30], intensity: 0.28, warmth: 0.78, stars: 0.18 },
  { t: 0.86, zenith: [14, 20, 42], horizon: [52, 40, 64], sun: [196, 140, 128], wall: [46, 42, 54], wood: [26, 26, 34], intensity: 0.12, warmth: 0.32, stars: 0.62 },
  { t: 0.92, zenith: [9, 14, 28], horizon: [24, 30, 50], sun: [255, 206, 164], wall: [34, 36, 44], wood: [22, 24, 30], intensity: 0.07, warmth: 0.06, stars: 0.95 },
  { t: 1, zenith: [9, 14, 28], horizon: [22, 30, 48], sun: [255, 206, 164], wall: [34, 36, 44], wood: [22, 24, 30], intensity: 0.07, warmth: 0.04, stars: 1 },
];

const COLOR_KEYS = ["zenith", "horizon", "sun", "wall", "wood"];
const NUMBER_KEYS = ["intensity", "warmth", "stars"];

function sampleAtmosphere(day) {
  let index = 0;
  while (index < ATMOSPHERE.length - 2 && ATMOSPHERE[index + 1].t <= day) index += 1;
  const from = ATMOSPHERE[index];
  const to = ATMOSPHERE[index + 1];
  const span = to.t - from.t || 1;
  const amount = smootherstep((day - from.t) / span);
  const sample = {};
  for (const key of COLOR_KEYS) sample[key] = mix(from[key], to[key], amount);
  for (const key of NUMBER_KEYS) sample[key] = lerp(from[key], to[key], amount);
  return sample;
}

function sunElevation(day) {
  const rise = 0.23;
  const set = 0.8;
  if (day < rise) return -0.34 * (1 - smootherstep(day / rise));
  if (day > set) return -0.34 * smootherstep((day - set) / (1 - set));
  return Math.sin(((day - rise) / (set - rise)) * Math.PI);
}

function layoutOf(w, h) {
  const top = Math.max(14, h * 0.07);
  const bottom = Math.max(18, h * 0.08);
  const side = Math.max(16, w * 0.07);
  const frame = {
    x: side,
    y: top,
    w: Math.max(40, w - side * 2),
    h: Math.max(48, h - top - bottom),
  };
  const outer = clamp(Math.min(w, h) * 0.017, 5, 22);
  const mullion = outer * 0.64;
  const inner = {
    x: frame.x + outer,
    y: frame.y + outer,
    w: frame.w - outer * 2,
    h: frame.h - outer * 2,
  };
  const pane = (inner.w - mullion * 2) / 3;

  return {
    frame,
    outer,
    mullion,
    inner,
    mullions: [inner.x + pane, inner.x + pane * 2 + mullion],
  };
}

function heldAngle(nowSec, scale) {
  const span = 6.6;
  const bucket = Math.floor(nowSec / span);
  const local = (nowSec % span) / span;
  const from = (hash(bucket + 4) - 0.5) * scale;
  const to = (hash(bucket + 5) - 0.5) * scale;
  return lerp(from, to, smootherstep(clamp((local - 0.86) / 0.14, 0, 1)));
}

function blinkOf(nowSec) {
  const span = 4.15;
  const bucket = Math.floor(nowSec / span);
  const local = nowSec % span;
  const at = 0.4 + hash(bucket + 8) * 2.5;
  let amount = pulse(local, at, 0.13);
  if (hash(bucket + 9) > 0.78) amount = Math.max(amount, pulse(local, at + 0.28, 0.1));
  return amount;
}

function wingFlickOf(nowSec, reduce) {
  if (reduce) return 0;
  const span = 9.4;
  const bucket = Math.floor(nowSec / span);
  if (hash(bucket + 15) < 0.7) return 0;
  return pulse(nowSec % span, 1 + hash(bucket + 16) * 6, 0.32);
}

function stepFeet(from, to, phase, half, scale, swingRight) {
  const startLeft = from - half;
  const startRight = from + half;
  const endLeft = to - half;
  const endRight = to + half;
  if (phase >= 1) {
    return { leftX: endLeft, rightX: endRight, leftLift: 0, rightLift: 0, bodyX: to };
  }

  let leftX;
  let rightX;
  let leftLift;
  let rightLift;
  if (swingRight) {
    const swing = smootherstep(clamp((phase - 0.08) / 0.56, 0, 1));
    rightX = lerp(startRight, endRight, swing);
    rightLift = Math.sin(clamp((phase - 0.05) / 0.66, 0, 1) * Math.PI) * scale * 0.3;
    const drag = smootherstep(clamp((phase - 0.5) / 0.46, 0, 1));
    leftX = lerp(startLeft, endLeft, drag);
    leftLift = Math.sin(clamp((phase - 0.5) / 0.42, 0, 1) * Math.PI) * scale * 0.09;
  } else {
    const swing = smootherstep(clamp((phase - 0.08) / 0.56, 0, 1));
    leftX = lerp(startLeft, endLeft, swing);
    leftLift = Math.sin(clamp((phase - 0.05) / 0.66, 0, 1) * Math.PI) * scale * 0.3;
    const drag = smootherstep(clamp((phase - 0.5) / 0.46, 0, 1));
    rightX = lerp(startRight, endRight, drag);
    rightLift = Math.sin(clamp((phase - 0.5) / 0.42, 0, 1) * Math.PI) * scale * 0.09;
  }

  const leftWeight = 0.35 + (1 - clamp(leftLift / (scale * 0.3), 0, 1));
  const rightWeight = 0.35 + (1 - clamp(rightLift / (scale * 0.3), 0, 1));
  return {
    leftX,
    rightX,
    leftLift,
    rightLift,
    bodyX: (leftX * leftWeight + rightX * rightWeight) / (leftWeight + rightWeight),
  };
}

function buildScene(t, w, h) {
  const ms = t.millisecond || 0;
  const day = (t.hour * 3600 + t.minute * 60 + t.second + ms / 1000) / 86400;
  const nowSec = t.dayOfYear * 86400 + t.hour * 3600 + t.minute * 60 + t.second + ms / 1000;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const atmo = sampleAtmosphere(day);
  const elev = sunElevation(day);
  const box = layoutOf(w, h);
  const { frame, inner } = box;
  if (inner.w < 24 || inner.h < 24) return null;

  const scale = clamp(Math.min(w, h) * 0.058, 16, 56);
  const sunX = inner.x + day * inner.w;
  const sunY = inner.y + inner.h - elev * inner.h * 0.9;
  const sunR = clamp(Math.min(w, h) * (0.03 + 0.012 * clamp(1 - elev, 0, 1)), 8, 48);
  const glow = clamp((elev + 0.11) / 0.2, 0, 1) * (0.28 + 0.72 * atmo.intensity);
  const disc = clamp((elev + 0.015) / 0.07, 0, 1);
  const skyLum = luminance(mix(atmo.zenith, atmo.horizon, 0.62));

  const secs = t.second + ms / 1000;
  const stepDur = reduce ? 0.38 : 0.96;
  const flightDur = reduce ? 0.42 : 1.28;
  const flying = t.minute === 0 && secs < flightDur;
  const flightBlend = flying ? Math.sin((secs / flightDur) * Math.PI) : 0;
  const pad = Math.min(scale * 1.15, inner.w * 0.18);
  const slot = (minute) => inner.x + pad + (minute / 59) * (inner.w - pad * 2);
  const half = scale * 0.16;
  const swingRight = t.minute % 2 === 1;

  let bodyX;
  let leftX;
  let rightX;
  let leftLift;
  let rightLift;
  let stepPhase = 1;

  if (flying) {
    const progress = smootherstep(secs / flightDur);
    bodyX = lerp(slot(59), slot(0), progress);
    leftX = lerp(bodyX - half, bodyX - half * 0.4, flightBlend);
    rightX = lerp(bodyX + half, bodyX + half * 0.4, flightBlend);
    leftLift = flightBlend * scale * 0.22;
    rightLift = flightBlend * scale * 0.22;
  } else {
    const from = slot(t.minute === 0 ? 0 : t.minute - 1);
    const to = slot(t.minute);
    stepPhase = t.minute === 0 ? 1 : clamp(secs / stepDur, 0, 1);
    const feet = stepFeet(from, to, stepPhase, half, scale, swingRight);
    bodyX = feet.bodyX;
    if (stepPhase < 0.16) bodyX -= scale * 0.055 * Math.sin((stepPhase / 0.16) * Math.PI);
    leftX = feet.leftX;
    rightX = feet.rightX;
    leftLift = feet.leftLift;
    rightLift = feet.rightLift;
  }

  const weight = 1 - flightBlend * 0.85;
  let oscillation = 0;
  if (!flying && t.minute !== 0) {
    oscillation = Math.sin(secs * 15.5) * Math.exp(-secs * 2.65) * scale * 0.17;
  } else if (flying) {
    const land = secs - flightDur * 0.68;
    if (land > 0) oscillation = Math.sin(land * 16) * Math.exp(-land * 3) * scale * 0.15;
  }

  const wireBase = inner.y + inner.h * 0.66;
  function wireAt(x) {
    const along = clamp((x - inner.x) / inner.w, 0, 1);
    const dx = (x - bodyX) / Math.max(scale * 1.7, 24);
    const bell = Math.exp(-dx * dx * 1.4);
    return wireBase + Math.sin(along * Math.PI) * inner.h * 0.016 + bell * (scale * 0.11 * weight + oscillation);
  }

  let rise = flightBlend * scale * (reduce ? 0.28 : 1.02);
  if (!flying && stepPhase < 1) {
    rise += Math.sin(clamp((stepPhase - 0.12) / 0.55, 0, 1) * Math.PI) * scale * 0.055;
    if (stepPhase < 0.16) rise -= Math.sin((stepPhase / 0.16) * Math.PI) * scale * 0.03;
    if (stepPhase > 0.68) rise -= Math.sin(((stepPhase - 0.68) / 0.32) * Math.PI) * scale * 0.04;
  }

  const slope = (wireAt(bodyX + 6) - wireAt(bodyX - 6)) / 12;
  let lean = clamp(-slope * 1.35, -0.16, 0.16);
  if (flying) lean = -0.2 * flightBlend;
  else if (stepPhase < 1) {
    const antic = Math.sin(clamp(stepPhase / 0.2, 0, 1) * Math.PI);
    const travel = smootherstep(clamp((stepPhase - 0.18) / 0.55, 0, 1));
    const dir = swingRight ? 1 : -1;
    const settle = 1 - smootherstep(clamp((stepPhase - 0.75) / 0.25, 0, 1));
    lean += dir * (-0.12 * antic * (1 - travel) + 0.08 * travel * settle);
  } else {
    lean += (noise(nowSec * 0.35) - 0.5) * (reduce ? 0.01 : 0.03);
  }

  const idle = reduce ? 0.28 : 1;
  const pass = ms / 1000;
  const forward = t.second % 2 === 0;
  const lane = 0.36 + Math.sin(nowSec * 0.37) * 0.12 + Math.sin(nowSec * 0.13 + 1.1) * 0.07;

  function flyAt(amount) {
    const p = clamp(amount, 0, 1);
    const eased = reduce ? p : smootherstep(p);
    const across = forward ? eased : 1 - eased;
    const lift = Math.sin(p * Math.PI) * inner.h * (reduce ? 0.03 : 0.11);
    return {
      x: inner.x - box.outer * 0.65 + across * (inner.w + box.outer * 1.3),
      y: inner.y + lane * inner.h - lift,
    };
  }

  const here = flyAt(pass);
  const ahead = flyAt(Math.min(1, pass + 0.04));
  const trail = [];
  if (!reduce) {
    for (let i = 1; i <= 7; i += 1) {
      const earlier = pass - i * 0.028;
      if (earlier <= 0) break;
      const point = flyAt(earlier);
      trail.push({ x: point.x, y: point.y, alpha: 0.22 * (1 - i / 8) });
    }
  }
  const birdBody = mix([24, 20, 18], [62, 68, 80], clamp(1 - atmo.intensity * 1.45, 0, 1) * 0.9);
  const rim = mix(atmo.sun, [186, 198, 214], clamp(1 - atmo.warmth, 0, 1));

  return {
    w,
    h,
    t,
    day,
    nowSec,
    reduce,
    atmo,
    elev,
    frame,
    inner,
    outer: box.outer,
    mullion: box.mullion,
    mullions: box.mullions,
    scale,
    sunX,
    sunY,
    sunR,
    glow: glow * (1 + Math.sin(nowSec * 0.31) * 0.015),
    disc,
    skyLum,
    wireAt,
    bird: {
      bodyX,
      bodyY: wireAt(bodyX) - scale * 0.52 - rise,
      leftX,
      rightX,
      leftY: wireAt(leftX) - leftLift,
      rightY: wireAt(rightX) - rightLift,
      lean,
      head: heldAngle(nowSec, 0.46 * idle) + Math.sin(nowSec * 1.65) * 0.025 * idle - lean * 0.35,
      tail: Math.sin(nowSec * 1.15 + 0.7) * 0.07 * idle - lean * 0.55,
      breath: 1 + Math.sin(nowSec * 1.65) * 0.014 * idle,
      blink: reduce ? 0 : blinkOf(nowSec),
      wingFlick: stepPhase < 1 || flying ? 0 : wingFlickOf(nowSec, reduce),
      spread: flightBlend,
      secs,
    },
    bug: {
      x: here.x,
      y: here.y,
      angle: Math.atan2(ahead.y - here.y, ahead.x - here.x),
      size: clamp(Math.min(w, h) * 0.012, 3.2, 9) * (0.78 + Math.sin(pass * Math.PI) * 0.45),
      trail,
      forward,
    },
    colors: {
      body: birdBody,
      wing: mix(birdBody, [0, 0, 0], 0.22),
      beak: mix(birdBody, [146, 88, 48], 0.72),
      eye: skyLum > 0.4 ? [236, 230, 216] : [220, 226, 232],
      pupil: [18, 16, 14],
      rim,
      rimA: Math.max(skyLum < 0.35 ? 0.72 : 0.16, glow * 0.45),
      leg: mix(birdBody, [0, 0, 0], 0.08),
    },
  };
}

function clipped(ctx, box, draw) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  draw();
  ctx.restore();
}

function drawWall(ctx, scene) {
  const wall = mix(scene.atmo.wall, scene.atmo.sun, scene.atmo.warmth * scene.atmo.intensity * 0.16);
  const gradient = ctx.createLinearGradient(0, 0, 0, scene.h);
  gradient.addColorStop(0, rgba(mix(wall, [255, 255, 255], 0.04 * scene.atmo.intensity), 1));
  gradient.addColorStop(1, rgba(mix(wall, [0, 0, 0], 0.1), 1));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, scene.w, scene.h);

  const vignette = ctx.createRadialGradient(
    scene.w * 0.5,
    scene.frame.y + scene.frame.h * 0.42,
    Math.min(scene.w, scene.h) * 0.18,
    scene.w * 0.5,
    scene.h * 0.46,
    Math.max(scene.w, scene.h) * 0.72,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, rgba([0, 0, 0], 0.14 + (1 - scene.atmo.intensity) * 0.14));
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, scene.w, scene.h);
}

function drawSky(ctx, scene) {
  const { inner, atmo } = scene;
  const mid = mix(mix(atmo.zenith, atmo.horizon, 0.46), atmo.sun, 0.05 * atmo.intensity);
  const gradient = ctx.createLinearGradient(0, inner.y, 0, inner.y + inner.h);
  gradient.addColorStop(0, rgba(atmo.zenith, 1));
  gradient.addColorStop(0.58, rgba(mid, 1));
  gradient.addColorStop(1, rgba(atmo.horizon, 1));
  ctx.fillStyle = gradient;
  ctx.fillRect(inner.x, inner.y, inner.w, inner.h);

  if (scene.glow > 0.02) {
    const scatter = ctx.createRadialGradient(scene.sunX, scene.sunY, scene.sunR * 0.2, scene.sunX, scene.sunY, inner.w * 0.72);
    scatter.addColorStop(0, rgba(atmo.sun, 0.42 * scene.glow));
    scatter.addColorStop(0.18, rgba(mix(atmo.horizon, atmo.sun, 0.55), 0.16 * scene.glow));
    scatter.addColorStop(0.48, rgba(atmo.sun, 0.05 * scene.glow));
    scatter.addColorStop(1, rgba(atmo.sun, 0));
    ctx.fillStyle = scatter;
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
  }

  const earth = mix(atmo.horizon, [42, 40, 38], 0.42);
  const ground = ctx.createLinearGradient(0, inner.y + inner.h * 0.76, 0, inner.y + inner.h);
  ground.addColorStop(0, rgba(earth, 0));
  ground.addColorStop(1, rgba(earth, 0.3));
  ctx.fillStyle = ground;
  ctx.fillRect(inner.x, inner.y + inner.h * 0.76, inner.w, inner.h * 0.24);
}

function drawStars(ctx, scene) {
  if (scene.atmo.stars < 0.04) return;
  for (let i = 0; i < 28; i += 1) {
    const x = scene.inner.x + hash(i * 3 + 1) * scene.inner.w;
    const y = scene.inner.y + hash(i * 3 + 2) * scene.inner.h * 0.72;
    const magnitude = 0.35 + hash(i * 3 + 3) * 0.65;
    const twinkle = 0.72 + 0.28 * Math.sin(scene.nowSec * (0.45 + hash(i) * 0.7) + i);
    const distance = Math.hypot(x - scene.sunX, y - scene.sunY);
    const sunFade = clamp(distance / (scene.sunR * 6), 0, 1);
    const alpha = scene.atmo.stars * magnitude * twinkle * sunFade * 0.55;
    if (alpha < 0.03) continue;
    ctx.fillStyle = rgba([232, 236, 244], alpha);
    const size = magnitude > 0.82 ? 1.5 : 1;
    ctx.fillRect(x, y, size, size);
  }
}

function drawMoon(ctx, scene) {
  const alpha = scene.atmo.stars * 0.7;
  if (alpha < 0.08) return;
  const x = scene.inner.x + ((scene.day + 0.5) % 1) * scene.inner.w;
  const y = scene.inner.y + scene.inner.h * (0.16 + 0.05 * Math.cos(scene.day * Math.PI * 2));
  const radius = scene.sunR * 0.42;
  const glow = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius * 3.4);
  glow.addColorStop(0, rgba([214, 222, 232], 0.22 * alpha));
  glow.addColorStop(1, rgba([214, 222, 232], 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, radius * 3.4, 0, Math.PI * 2);
  ctx.fill();
  const disc = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.35, radius * 0.1, x, y, radius);
  disc.addColorStop(0, rgba([244, 246, 250], 0.9 * alpha));
  disc.addColorStop(1, rgba([176, 186, 204], 0.2 * alpha));
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx, scene) {
  const alpha = (1 - scene.atmo.stars) * (0.045 + 0.03 * (1 - scene.atmo.warmth));
  if (alpha < 0.015) return;
  const clouds = [
    { seed: 2.2, y: 0.14, size: 0.2, speed: 0.7 },
    { seed: 8.4, y: 0.24, size: 0.13, speed: 0.45 },
  ];
  const color = mix([232, 236, 240], scene.atmo.sun, scene.atmo.warmth * 0.55);
  for (const cloud of clouds) {
    const travel = scene.reduce ? cloud.seed : cloud.seed + scene.nowSec * cloud.speed * 0.00001;
    const x = scene.inner.x + ((travel % 1.4) - 0.18) * scene.inner.w;
    const y = scene.inner.y + cloud.y * scene.inner.h;
    const size = cloud.size * scene.inner.w;
    const fade = clamp(Math.hypot(x - scene.sunX, y - scene.sunY) / (scene.inner.w * 0.5), 0.2, 1);
    const puffs = [
      [0, 0, 1.2, 0.42],
      [0.55, 0.06, 0.72, 0.3],
      [-0.5, 0.08, 0.64, 0.26],
    ];
    for (const puff of puffs) {
      const px = x + puff[0] * size;
      const py = y + puff[1] * size;
      const radius = size * puff[2];
      const gradient = ctx.createRadialGradient(px, py - radius * 0.2, radius * 0.08, px, py, radius);
      gradient.addColorStop(0, rgba(color, alpha * fade));
      gradient.addColorStop(0.55, rgba(color, alpha * fade * 0.28));
      gradient.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(px, py, radius, size * puff[3], 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSun(ctx, scene) {
  if (scene.glow < 0.02 && scene.disc < 0.02) return;
  const limb = mix(scene.atmo.sun, [255, 104, 54], clamp(0.85 - scene.elev, 0, 1) * 0.75);

  if (scene.disc > 0.03) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const bloom = ctx.createRadialGradient(scene.sunX, scene.sunY, scene.sunR * 0.3, scene.sunX, scene.sunY, scene.sunR * 3.3);
    bloom.addColorStop(0, rgba(scene.atmo.sun, 0.55 * scene.disc));
    bloom.addColorStop(1, rgba(scene.atmo.sun, 0));
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(scene.sunX, scene.sunY, scene.sunR * 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (scene.disc > 0.01) {
    const core = ctx.createRadialGradient(
      scene.sunX - scene.sunR * 0.24,
      scene.sunY - scene.sunR * 0.28,
      scene.sunR * 0.08,
      scene.sunX,
      scene.sunY,
      scene.sunR,
    );
    core.addColorStop(0, rgba([255, 253, 248], scene.disc));
    core.addColorStop(0.45, rgba(mix([255, 250, 240], scene.atmo.sun, 0.4), 0.96 * scene.disc));
    core.addColorStop(0.78, rgba(limb, 0.5 * scene.disc));
    core.addColorStop(1, rgba(limb, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(scene.sunX, scene.sunY, scene.sunR, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAir(ctx, scene) {
  if (scene.glow < 0.22) return;
  for (let i = 0; i < 4; i += 1) {
    const drift = scene.reduce ? 0 : scene.nowSec * (0.008 + hash(i + 30) * 0.012);
    const x = scene.inner.x + ((hash(i + 31) + drift * 0.04) % 1) * scene.inner.w;
    const y = scene.inner.y + ((hash(i + 32) + drift) % 1) * scene.inner.h * 0.88;
    const near = clamp(1 - Math.hypot(x - scene.sunX, y - scene.sunY) / (scene.inner.w * 0.55), 0, 1);
    if (near < 0.08) continue;
    ctx.fillStyle = rgba(scene.atmo.sun, 0.16 * near * scene.glow);
    ctx.beginPath();
    ctx.arc(x, y, 0.55 + hash(i + 33) * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWire(ctx, scene) {
  const main = scene.skyLum > 0.42 ? [42, 34, 28] : [168, 176, 188];
  const lite = scene.skyLum > 0.42 ? [132, 114, 92] : [220, 226, 232];
  ctx.beginPath();
  const step = Math.max(4, scene.inner.w / 180);
  for (let x = scene.inner.x; x <= scene.inner.x + scene.inner.w + 0.1; x += step) {
    const y = scene.wireAt(Math.min(x, scene.inner.x + scene.inner.w));
    if (x === scene.inner.x) ctx.moveTo(x, y);
    else ctx.lineTo(Math.min(x, scene.inner.x + scene.inner.w), y);
  }
  ctx.strokeStyle = rgba(main, 0.95);
  ctx.lineWidth = Math.max(1.05, scene.scale * 0.026);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, -0.7);
  ctx.strokeStyle = rgba(lite, scene.skyLum > 0.42 ? 0.35 : 0.55);
  ctx.lineWidth = Math.max(0.6, scene.scale * 0.012);
  ctx.stroke();
  ctx.restore();
}

function drawLeg(ctx, hipX, hipY, footX, footY, scale, color) {
  ctx.strokeStyle = rgba(color, 1);
  ctx.lineWidth = Math.max(1, scale * 0.032);
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.quadraticCurveTo((hipX + footX) / 2 - scale * 0.045, (hipY + footY) / 2, footX, footY);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.7, scale * 0.02);
  ctx.beginPath();
  ctx.moveTo(footX - scale * 0.05, footY);
  ctx.quadraticCurveTo(footX, footY + scale * 0.028, footX + scale * 0.07, footY);
  ctx.moveTo(footX + scale * 0.01, footY);
  ctx.lineTo(footX + scale * 0.012, footY + scale * 0.03);
  ctx.stroke();
}

function drawBird(ctx, scene) {
  const { bird, scale, colors, wireAt } = scene;
  const tuck = bird.spread;
  if (tuck < 0.45) {
    ctx.fillStyle = rgba([20, 16, 12], 0.18 * (1 - tuck));
    ctx.beginPath();
    ctx.ellipse(bird.bodyX, wireAt(bird.bodyX) + 1.2, scale * 0.16, scale * 0.028, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(bird.bodyX, bird.bodyY);
  ctx.rotate(bird.lean);

  if (tuck > 0.05) {
    const flap = Math.sin(bird.secs * (scene.reduce ? 6 : 13)) * tuck;
    ctx.fillStyle = rgba(colors.body, 0.82);
    ctx.beginPath();
    ctx.ellipse(-scale * 0.08, -scale * 0.02, scale * (0.22 + tuck * 0.46), scale * 0.055, -0.65 - flap * 0.7, 0, Math.PI * 2);
    ctx.ellipse(-scale * 0.08, -scale * 0.02, scale * (0.22 + tuck * 0.46), scale * 0.055, 0.5 + flap * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = rgba(colors.body, 1);
  ctx.save();
  ctx.rotate(bird.tail);
  ctx.beginPath();
  ctx.moveTo(-scale * 0.22, 0);
  ctx.quadraticCurveTo(-scale * 0.58, -scale * 0.14, -scale * 0.84, scale * 0.01);
  ctx.quadraticCurveTo(-scale * 0.52, scale * 0.08, -scale * 0.24, scale * 0.07);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.scale(1, bird.breath);
  ctx.beginPath();
  ctx.ellipse(-scale * 0.02, scale * 0.02, scale * 0.38, scale * 0.19, -0.22, 0, Math.PI * 2);
  ctx.fill();
  if (tuck < 0.8) {
    ctx.globalAlpha = 1 - tuck;
    ctx.fillStyle = rgba(colors.wing, 1);
    ctx.beginPath();
    ctx.ellipse(-scale * 0.05, scale * 0.035, scale * 0.2, scale * 0.075, -0.6 - bird.wingFlick * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgba(colors.body, 1);
  }
  ctx.restore();

  ctx.save();
  ctx.translate(scale * 0.24, -scale * 0.12);
  ctx.rotate(bird.head);
  ctx.beginPath();
  ctx.ellipse(0, 0, scale * 0.132, scale * 0.112, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba(colors.beak, 1);
  ctx.beginPath();
  ctx.moveTo(scale * 0.07, -scale * 0.008);
  ctx.lineTo(scale * 0.22, scale * 0.018);
  ctx.lineTo(scale * 0.06, scale * 0.04);
  ctx.closePath();
  ctx.fill();
  const open = 1 - bird.blink;
  if (open > 0.12) {
    ctx.fillStyle = rgba(colors.eye, 0.95);
    ctx.beginPath();
    ctx.ellipse(scale * 0.035, -scale * 0.012, Math.max(0.7, scale * 0.022), Math.max(0.45, scale * 0.024 * open), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(colors.pupil, 1);
    ctx.beginPath();
    ctx.arc(scale * 0.042, -scale * 0.01, Math.max(0.35, scale * 0.009), 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = rgba(colors.eye, 0.75);
    ctx.lineWidth = Math.max(0.6, scale * 0.012);
    ctx.beginPath();
    ctx.moveTo(scale * 0.01, -scale * 0.01);
    ctx.lineTo(scale * 0.07, -scale * 0.01);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  const cos = Math.cos(bird.lean);
  const sin = Math.sin(bird.lean);
  const hipYOffset = scale * 0.14;
  const hips = [
    [-scale * 0.06, bird.leftX, bird.leftY],
    [scale * 0.08, bird.rightX, bird.rightY],
  ];
  for (const hip of hips) {
    drawLeg(
      ctx,
      bird.bodyX + hip[0] * cos - hipYOffset * sin,
      bird.bodyY + hip[0] * sin + hipYOffset * cos,
      hip[1],
      hip[2],
      scale,
      colors.leg,
    );
  }
}

function drawBug(ctx, scene) {
  const bug = scene.bug;
  const size = bug.size;
  const inDay = scene.skyLum > 0.42;
  const body = inDay ? [32, 24, 20] : [186, 192, 202];
  const wing = inDay ? [255, 236, 210] : [210, 216, 224];
  for (let i = bug.trail.length - 1; i >= 0; i -= 1) {
    const ghost = bug.trail[i];
    ctx.save();
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate(bug.angle);
    ctx.globalAlpha = ghost.alpha * (inDay ? 0.85 : 0.55);
    ctx.fillStyle = rgba(wing, 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * (1.1 + i * 0.35), size * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(bug.x, bug.y);
  ctx.rotate(bug.angle);
  ctx.globalAlpha = inDay ? 0.28 : 0.16;
  ctx.fillStyle = rgba(wing, 1);
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.02, size * 1.35, size * 0.28, -0.5, 0, Math.PI * 2);
  ctx.ellipse(0, -size * 0.02, size * 1.35, size * 0.28, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = rgba(body, 1);
  ctx.beginPath();
  ctx.ellipse(size * 0.15, 0, size * 0.42, size * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(size * 0.48, 0, size * 0.2, size * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGlass(ctx, scene) {
  const { inner, atmo, glow } = scene;
  const sheen = ctx.createLinearGradient(0, inner.y, 0, inner.y + inner.h);
  sheen.addColorStop(0, rgba([255, 255, 255], 0.04 + glow * 0.025));
  sheen.addColorStop(0.2, rgba([255, 255, 255], 0));
  sheen.addColorStop(0.82, rgba(atmo.wall, 0));
  sheen.addColorStop(1, rgba(atmo.wall, 0.04));
  ctx.fillStyle = sheen;
  ctx.fillRect(inner.x, inner.y, inner.w, inner.h);

  if (glow > 0.18) {
    ctx.fillStyle = rgba(atmo.sun, 0.045 * glow);
    ctx.beginPath();
    ctx.ellipse(scene.sunX + inner.w * 0.03, inner.y + inner.h * 0.16, scene.sunR * 1.3, scene.sunR * 0.28, -0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPaneShadows(ctx, scene) {
  if (scene.elev < 0.02) return;
  const { inner, mullions, mullion, outer, sunX, atmo } = scene;
  const sunOnLeft = sunX < inner.x + inner.w * 0.5;
  const shift = (sunOnLeft ? 1 : -1) * outer * 0.85;
  const alpha = 0.13 * atmo.intensity;
  ctx.save();
  for (const x of mullions) {
    const gradient = ctx.createLinearGradient(x + shift, 0, x + shift + (sunOnLeft ? outer * 1.8 : -outer * 1.8), 0);
    gradient.addColorStop(0, rgba([20, 16, 14], alpha));
    gradient.addColorStop(1, rgba([20, 16, 14], 0));
    ctx.fillStyle = gradient;
    const left = sunOnLeft ? x + mullion : x - outer * 1.8;
    ctx.fillRect(left, inner.y, outer * 1.8, inner.h);
  }
  ctx.restore();
}

function cornerShade(ctx, x, y, radius, alpha) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, rgba([0, 0, 0], alpha));
  gradient.addColorStop(1, rgba([0, 0, 0], 0));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawFrame(ctx, scene) {
  const { frame, inner, outer, mullion, mullions, atmo, sunX, glow } = scene;
  const sunOnLeft = sunX < frame.x + frame.w * 0.5;
  const lit = mix(atmo.wood, atmo.sun, 0.24 * atmo.intensity * (0.35 + atmo.warmth));
  const shade = mix(atmo.wood, [8, 7, 8], 0.48);
  const wood = ctx.createLinearGradient(frame.x, frame.y, frame.x + frame.w, frame.y + frame.h * 0.15);
  wood.addColorStop(0, rgba(sunOnLeft ? lit : shade, 1));
  wood.addColorStop(1, rgba(sunOnLeft ? shade : lit, 1));
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.rect(frame.x, frame.y, frame.w, frame.h);
  ctx.rect(inner.x, inner.y, inner.w, inner.h);
  ctx.fill("evenodd");

  ctx.fillStyle = rgba(mix(atmo.wood, lit, 0.4), 1);
  for (const x of mullions) {
    ctx.fillRect(x, inner.y, mullion, inner.h);
    ctx.fillStyle = rgba([255, 244, 228], 0.16 * atmo.intensity);
    ctx.fillRect(sunOnLeft ? x : x + mullion - 1.2, inner.y, 1.2, inner.h);
    ctx.fillStyle = rgba([0, 0, 0], 0.18);
    ctx.fillRect(sunOnLeft ? x + mullion - 1.1 : x, inner.y, 1.1, inner.h);
    ctx.fillStyle = rgba(mix(atmo.wood, lit, 0.4), 1);
  }

  const reveal = Math.max(4, outer * 0.5);
  const top = ctx.createLinearGradient(0, inner.y, 0, inner.y + reveal);
  top.addColorStop(0, rgba([0, 0, 0], 0.32));
  top.addColorStop(1, rgba([0, 0, 0], 0));
  ctx.fillStyle = top;
  ctx.fillRect(inner.x, inner.y, inner.w, reveal);

  const leftAlpha = sunOnLeft ? 0.1 : 0.26;
  const rightAlpha = sunOnLeft ? 0.26 : 0.1;
  const left = ctx.createLinearGradient(inner.x, 0, inner.x + reveal, 0);
  left.addColorStop(0, rgba([0, 0, 0], leftAlpha));
  left.addColorStop(1, rgba([0, 0, 0], 0));
  ctx.fillStyle = left;
  ctx.fillRect(inner.x, inner.y, reveal, inner.h);
  const right = ctx.createLinearGradient(inner.x + inner.w, 0, inner.x + inner.w - reveal, 0);
  right.addColorStop(0, rgba([0, 0, 0], rightAlpha));
  right.addColorStop(1, rgba([0, 0, 0], 0));
  ctx.fillStyle = right;
  ctx.fillRect(inner.x + inner.w - reveal, inner.y, reveal, inner.h);

  cornerShade(ctx, inner.x, inner.y, outer * 1.55, 0.34);
  cornerShade(ctx, inner.x + inner.w, inner.y, outer * 1.55, 0.34);
  cornerShade(ctx, inner.x, inner.y + inner.h, outer * 1.1, 0.18);
  cornerShade(ctx, inner.x + inner.w, inner.y + inner.h, outer * 1.1, 0.18);

  ctx.fillStyle = rgba([255, 244, 230], 0.16 * atmo.intensity);
  ctx.fillRect(frame.x, frame.y, frame.w, 1.3);

  const sillH = Math.max(4, outer * 0.42);
  const sillY = frame.y + frame.h - 1;
  ctx.fillStyle = rgba(mix(atmo.wood, lit, 0.55 * atmo.intensity), 1);
  ctx.fillRect(frame.x - outer * 0.16, sillY, frame.w + outer * 0.32, sillH);
  const sillLight = ctx.createRadialGradient(sunX, sillY, 2, sunX, sillY, inner.w * 0.42);
  sillLight.addColorStop(0, rgba(atmo.sun, 0.32 * glow));
  sillLight.addColorStop(1, rgba(atmo.sun, 0));
  ctx.fillStyle = sillLight;
  ctx.fillRect(frame.x - outer * 0.16, sillY, frame.w + outer * 0.32, sillH);
  ctx.fillStyle = rgba(mix([255, 236, 214], atmo.sun, atmo.warmth), 0.18 + 0.28 * atmo.intensity);
  ctx.fillRect(frame.x - outer * 0.16, sillY, frame.w + outer * 0.32, 1.4);
}

function drawWash(ctx, scene) {
  const { frame, sunX, atmo, glow, h, w } = scene;
  const ambient = ctx.createLinearGradient(0, frame.y + frame.h, 0, h);
  ambient.addColorStop(0, rgba(atmo.sun, 0.1 * atmo.intensity));
  ambient.addColorStop(1, rgba(atmo.sun, 0));
  ctx.fillStyle = ambient;
  ctx.fillRect(0, frame.y + frame.h, w, h - frame.y - frame.h);

  const pool = ctx.createRadialGradient(sunX, frame.y + frame.h, 6, sunX, h, Math.max(90, frame.w * 0.28));
  pool.addColorStop(0, rgba(atmo.sun, 0.28 * glow));
  pool.addColorStop(1, rgba(atmo.sun, 0));
  ctx.fillStyle = pool;
  ctx.fillRect(frame.x - 24, frame.y + frame.h, frame.w + 48, h - frame.y - frame.h);

  const contact = ctx.createLinearGradient(0, frame.y + frame.h, 0, frame.y + frame.h + 18);
  contact.addColorStop(0, rgba([18, 14, 12], 0.16));
  contact.addColorStop(1, rgba([18, 14, 12], 0));
  ctx.fillStyle = contact;
  ctx.fillRect(frame.x, frame.y + frame.h, frame.w, 18);
}

function drawMotes(ctx, scene) {
  if (scene.atmo.intensity < 0.22) return;
  const top = scene.frame.y + scene.frame.h + 8;
  const span = Math.max(8, scene.h - top - 8);
  for (let i = 0; i < 6; i += 1) {
    const speed = scene.reduce ? 0 : scene.nowSec * (0.01 + hash(i + 50) * 0.016);
    const x = scene.frame.x + ((hash(i + 51) + speed * 0.04) % 1) * scene.frame.w;
    const y = top + ((hash(i + 52) + speed) % 1) * span * 0.72;
    const near = 1 - clamp(Math.abs(x - scene.sunX) / (scene.frame.w * 0.45), 0, 1);
    const alpha = scene.atmo.intensity * (0.04 + 0.14 * near) * (0.45 + hash(i + 53));
    ctx.fillStyle = rgba(mix([255, 246, 226], scene.atmo.sun, 0.45), alpha);
    ctx.beginPath();
    ctx.arc(x, y, 0.6 + hash(i + 54) * 1.05, 0, Math.PI * 2);
    ctx.fill();
  }
}

function render(ctx, scene) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  drawWall(ctx, scene);
  clipped(ctx, scene.inner, () => {
    drawSky(ctx, scene);
    drawStars(ctx, scene);
    drawMoon(ctx, scene);
    drawClouds(ctx, scene);
    drawSun(ctx, scene);
    drawAir(ctx, scene);
    drawPaneShadows(ctx, scene);
    drawWire(ctx, scene);
    drawBug(ctx, scene);
    drawBird(ctx, scene);
    drawGlass(ctx, scene);
  });
  drawFrame(ctx, scene);
  drawWash(ctx, scene);
  drawMotes(ctx, scene);
}

let synced = true;
let scrubMark = 0;
let shownMinute = -1;

function viewTime(real) {
  if (synced) return real;
  const total = Number(document.getElementById("scrub").value);
  const within = (performance.now() - scrubMark) % 60000;
  return {
    hour: Math.floor(total / 60),
    minute: total % 60,
    second: Math.floor(within / 1000),
    millisecond: Math.floor(within % 1000),
    dayOfYear: real.dayOfYear,
  };
}

function paint() {
  const canvas = document.getElementById("scene");
  if (!canvas) return;
  const real = TIME.now();
  const t = viewTime(real);
  const scrub = document.getElementById("scrub");
  const label = document.getElementById("scrub-label");
  const minuteOfDay = t.hour * 60 + t.minute;
  if (synced && scrub && minuteOfDay !== shownMinute) {
    shownMinute = minuteOfDay;
    scrub.value = String(minuteOfDay);
  }
  if (label) {
    const text = pad(t.hour) + ":" + pad(t.minute);
    if (label.textContent !== text) label.textContent = text;
  }
  const fitted = fitCanvas(canvas);
  if (fitted.w < 8 || fitted.h < 8) return;
  const scene = buildScene(t, fitted.w, fitted.h);
  if (!scene) return;
  fitted.ctx.save();
  try {
    render(fitted.ctx, scene);
  } finally {
    fitted.ctx.restore();
  }
}

function loop() {
  paint();
  requestAnimationFrame(loop);
}

const scrub = document.getElementById("scrub");
const scrubSync = document.getElementById("scrub-sync");

if (scrub) {
  scrub.addEventListener("input", () => {
    if (synced) {
      const real = TIME.now();
      scrubMark = performance.now() - (real.second * 1000 + (real.millisecond || 0));
      synced = false;
    }
    paint();
  });
}

if (scrubSync) {
  scrubSync.addEventListener("click", () => {
    synced = true;
    shownMinute = -1;
    paint();
  });
}

studio(paint);
requestAnimationFrame(loop);
