function clock() {
  const t = TIME.now();
  return new Date(t.year, t.month, t.dayOfMonth, t.hour, t.minute, t.second, t.millisecond || 0);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function rgba(r, g, b, a) {
  return "rgba(" + Math.round(r) + "," + Math.round(g) + "," + Math.round(b) + "," + a + ")";
}

function ease(t) {
  return t * t * (3 - 2 * t);
}

function smoother(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function drawFish(ctx, x, y, face, scale, wag, pitch, tail) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pitch);
  ctx.scale(scale * face, scale);

  ctx.save();
  ctx.translate(-15, 0);
  ctx.rotate(Math.sin(wag) * tail);
  ctx.fillStyle = "#e07a3a";
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.quadraticCurveTo(-8, -9, -16, -6);
  ctx.quadraticCurveTo(-7, 0, -16, 7);
  ctx.quadraticCurveTo(-8, 9, 2, 0);
  ctx.fill();
  ctx.restore();

  const body = ctx.createLinearGradient(0, -9, 0, 9);
  body.addColorStop(0, "#f6b27a");
  body.addColorStop(0.42, "#e8743a");
  body.addColorStop(1, "#c24e28");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(1, 0, 16, 7.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 220, 190, 0.9)";
  ctx.beginPath();
  ctx.ellipse(2, 2.4, 9, 3, 0, 0, Math.PI);
  ctx.fill();

  ctx.fillStyle = "#ef8a48";
  ctx.beginPath();
  ctx.moveTo(-3, -5.5);
  ctx.quadraticCurveTo(3, -13, 9, -5.2);
  ctx.quadraticCurveTo(2, -6.4, -3, -5.5);
  ctx.fill();

  ctx.save();
  ctx.translate(3, 2);
  ctx.rotate(0.35 + Math.sin(wag + 0.8) * 0.1);
  ctx.fillStyle = "rgba(226, 112, 58, 0.85)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.5, 2.1, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#1c1915";
  ctx.beginPath();
  ctx.arc(9, -1.2, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fffaf4";
  ctx.beginPath();
  ctx.arc(9.5, -1.7, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

let synced = true;
let scrubMark = 0;
let shownMinute = -1;

function viewDate() {
  const real = clock();
  if (synced) return real;
  const total = Number(document.getElementById("scrub").value);
  const within = (performance.now() - scrubMark) % 60000;
  const next = new Date(real.getTime());
  next.setHours(Math.floor(total / 60), total % 60, Math.floor(within / 1000), Math.floor(within % 1000));
  return next;
}

function paintBowl() {
  const canvas = document.getElementById("bowl");
  const { ctx, w, h } = fitCanvas(canvas);
  const now = viewDate();
  const scrub = document.getElementById("scrub");
  const label = document.getElementById("scrub-label");
  const minuteOfDay = now.getHours() * 60 + now.getMinutes();
  if (synced && scrub && minuteOfDay !== shownMinute) {
    shownMinute = minuteOfDay;
    scrub.value = String(minuteOfDay);
  }
  if (label) {
    const text = pad(now.getHours()) + ":" + pad(now.getMinutes());
    if (label.textContent !== text) label.textContent = text;
  }
  const tick = now.getMilliseconds() / 1000;
  const minuteF = now.getMinutes() + now.getSeconds() / 60 + tick / 60;
  const hourF = now.getHours() + minuteF / 60;
  const sun = Math.sin((hourF / 24) * Math.PI);

  const r = Math.min(w, h) * 0.36;
  const R = r - 2;
  const cx = w * 0.5;
  const cy = h * 0.54;

  const bg = ctx.createRadialGradient(cx, cy - r * 0.2, r * 0.2, cx, cy, Math.max(w, h) * 0.72);
  bg.addColorStop(0, rgba(lerp(34, 244, sun), lerp(40, 239, sun), lerp(52, 230, sun), 1));
  bg.addColorStop(1, rgba(lerp(14, 198, sun), lerp(18, 190, sun), lerp(28, 178, sun), 1));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = rgba(20, 16, 14, lerp(0.28, 0.14, sun));
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.9, r * 0.78, r * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  const bottomLimit = cy + r * 0.86;
  const fullY = cy - r * 0.66;
  const emptyY = cy + r * 0.62;
  const pourSeconds = 18;
  const intoDay = hourF * 3600;
  const pouring = intoDay < pourSeconds;
  const pourP = pouring ? smoother(intoDay / pourSeconds) : 1;
  const drain = pouring ? 0 : (intoDay - pourSeconds) / (86400 - pourSeconds);
  const waterTop = pouring ? lerp(emptyY, fullY, pourP) : lerp(fullY, emptyY, drain);
  const dy = waterTop - cy;
  const half = Math.sqrt(Math.max(0, R * R - dy * dy));
  const left = cx - half;
  const right = cx + half;
  const column = Math.max(1, bottomLimit - waterTop);

  const bubbleStart = waterTop + column * 0.84;
  const bubbleEnd = waterTop + Math.max(4, R * 0.018);
  const bubbleY = bubbleStart + (bubbleEnd - bubbleStart) * Math.min(tick / 0.88, 1);
  const halfB = Math.sqrt(Math.max(0, R * R - Math.pow(bubbleY - cy, 2)));
  const lane = ((now.getSeconds() * 13) % 17) / 16;
  const wobble = Math.sin(tick * Math.PI * 2) * R * 0.012;
  const bubbleX = Math.max(
    cx - halfB + 8,
    Math.min(cx + halfB - 8, cx + (lane * 2 - 1) * halfB * 0.48 + wobble)
  );
  const bubbleR = R * (0.02 + tick * 0.012);
  const minute = now.getMinutes();
  const secondF = now.getSeconds() + tick;
  const held = synced && new URLSearchParams(location.search).has("freeze");
  const pool = Math.max(28, cy + r * 0.72 - waterTop);
  const fishScale = Math.min(R / 150, pool / 34);
  const wag = Date.now() / 380;
  const jumpDur = 1.8;

  function baseSurface(x) {
    const nx = half > 0 ? (x - cx) / half : 0;
    const fade = Math.max(0, 1 - nx * nx);
    const swell = Math.sin(Date.now() / 1600 + nx * 1.4) * R * 0.002;
    return waterTop + fade * (R * 0.012 + swell);
  }

  function stationX(index) {
    const laneY = waterTop + 16 * fishScale;
    const reach = Math.sqrt(Math.max(0, (R - 2) * (R - 2) - (laneY - cy) * (laneY - cy)));
    const pad = Math.max(16, 18 * fishScale);
    const x0 = cx - reach + pad;
    const x1 = cx + reach - pad;
    const t = Math.max(0, Math.min(59, index)) / 59;
    return x0 < x1 ? lerp(x0, x1, t) : cx;
  }

  function restY(x) {
    return baseSurface(x) + 15 * fishScale;
  }

  function keepInBowl(x, y) {
    const dx = x - cx;
    const dy = y - cy;
    const limit = R - 12 * fishScale;
    const dist = Math.hypot(dx, dy);
    if (dist <= limit || dist === 0) return { x: x, y: y };
    const k = limit / dist;
    return { x: cx + dx * k, y: cy + dy * k };
  }

  let fishX = stationX(minute);
  let fishY = restY(fishX);
  let face = 1;
  let pitch = 0;
  let tail = 0.07;
  const ripples = [];
  let splash = null;

  const returnDur = 5;
  const turnSpan = 0.18;

  if (!held && minute === 0 && secondF < returnDur) {
    const t = secondF / returnDur;
    const x0 = stationX(59);
    const x1 = stationX(0);
    let along = 0;
    let dip = 0;
    if (t < turnSpan) {
      const u = smoother(t / turnSpan);
      face = Math.cos(u * Math.PI);
      along = 0;
      pitch = 0;
      tail = 0.12;
    } else if (t > 1 - turnSpan) {
      const u = smoother((t - (1 - turnSpan)) / turnSpan);
      face = Math.cos((1 - u) * Math.PI);
      along = 1;
      pitch = 0;
      tail = 0.12;
    } else {
      const u = (t - turnSpan) / (1 - 2 * turnSpan);
      const eased = smoother(u);
      along = eased;
      dip = Math.sin(eased * Math.PI);
      face = -1;
      pitch = -Math.cos(eased * Math.PI) * 0.28;
      tail = 0.2;
    }
    fishX = lerp(x0, x1, along);
    fishY = lerp(restY(x0), restY(x1), along) + dip * Math.min(column * 0.7, R * 0.46);
    const sunk = keepInBowl(fishX, fishY);
    fishX = sunk.x;
    fishY = Math.max(sunk.y, baseSurface(fishX) + 12 * fishScale);
    if (t < 0.34) splash = { x: x0, k: t / 0.34, power: 0.62 };
    else if (t > 0.72) splash = { x: x1, k: (t - 0.72) / 0.28, power: 0.5 };
  } else if (!held && minute > 0 && secondF < jumpDur) {
    const t = Math.min(1, secondF / jumpDur);
    const x0 = stationX(minute - 1);
    const x1 = stationX(minute);
    const midX = (x0 + x1) / 2;
    const midRest = (restY(x0) + restY(x1)) / 2;
    const dx = midX - cx;
    const limit = R - 14 * fishScale;
    const roofRoom = limit * limit - dx * dx;
    const roof = roofRoom > 0 ? cy - Math.sqrt(roofRoom) : midRest - 8;
    const height = Math.min(Math.max(12, midRest - roof - 6), 52 * fishScale);
    function hop(at) {
      if (at < 0.18) return Math.sin((at / 0.18) * Math.PI * 0.5);
      if (at < 0.78) return 1;
      return Math.cos(((at - 0.78) / 0.22) * Math.PI * 0.5);
    }
    function jumped(at) {
      const u = smoother(at);
      return {
        x: lerp(x0, x1, u),
        y: lerp(restY(x0), restY(x1), u) - hop(at) * height,
      };
    }
    const here = jumped(t);
    const leapt = keepInBowl(here.x, here.y);
    fishX = leapt.x;
    fishY = leapt.y;
    let tilt = 0;
    if (t < 0.18) tilt = -Math.sin((t / 0.18) * Math.PI) * 0.22;
    else if (t > 0.78) tilt = Math.sin(((t - 0.78) / 0.22) * Math.PI) * 0.18;
    pitch = tilt;
    tail = 0.05 + (1 - Math.sin(smoother(t) * Math.PI)) * 0.06;
    if (t < 0.4) ripples.push({ x: x0, k: smoother(t / 0.4) * 0.45 });
  }

  if (!held && minute > 0) {
    const since = secondF - jumpDur * 0.78;
    if (since > 0 && since < 1.25) {
      splash = { x: stationX(minute), k: since / 1.25, power: 1 };
    }
  }

  function ripple(x, origin, k) {
    if (k <= 0) return 0;
    const dist = (x - origin) / Math.max(8, R * 0.07);
    return Math.sin(k * Math.PI) * Math.exp(-(dist * dist)) * Math.cos(dist * 2.1 - k * 5) * R * 0.012;
  }

  function surfaceY(x) {
    let y = baseSurface(x);
    if (tick > 0.82) y += ripple(x, bubbleX, (tick - 0.82) / 0.18);
    if (pouring) {
      const hit = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(Date.now() / 160));
      y += ripple(x, cx, hit) * (1.3 - pourP * 0.4);
    }
    for (let i = 0; i < ripples.length; i++) y += ripple(x, ripples[i].x, ripples[i].k);
    if (splash) {
      const dist = (x - splash.x) / Math.max(10, R * (0.05 + splash.k * 0.16));
      const burst = Math.sin(Math.min(1, splash.k * 1.15) * Math.PI);
      y += burst * Math.exp(-(dist * dist)) * Math.cos(dist * 2.4 - splash.k * 7) * R * 0.055 * splash.power;
    }
    return y;
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  const air = ctx.createLinearGradient(cx, cy - R, cx, waterTop);
  air.addColorStop(0, rgba(lerp(48, 248, sun), lerp(58, 246, sun), lerp(72, 238, sun), 0.55));
  air.addColorStop(1, rgba(lerp(70, 255, sun), lerp(90, 252, sun), lerp(110, 244, sun), 0.3));
  ctx.fillStyle = air;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  ctx.beginPath();
  ctx.moveTo(left, waterTop);
  for (let x = left; x <= right; x += 2) ctx.lineTo(x, surfaceY(x));
  ctx.lineTo(right, waterTop);
  const aRight = Math.atan2(waterTop - cy, right - cx);
  const aLeft = Math.atan2(waterTop - cy, left - cx);
  ctx.arc(cx, cy, R, aRight, aLeft, false);
  ctx.closePath();
  const water = ctx.createLinearGradient(cx, waterTop, cx, cy + R);
  water.addColorStop(0, rgba(lerp(86, 176, sun), lerp(140, 224, sun), lerp(158, 214, sun), 0.62));
  water.addColorStop(0.42, rgba(lerp(24, 62, sun), lerp(78, 150, sun), lerp(104, 164, sun), 0.8));
  water.addColorStop(1, rgba(lerp(8, 22, sun), lerp(36, 78, sun), lerp(58, 102, sun), 0.92));
  ctx.fillStyle = water;
  ctx.fill();

  ctx.save();
  ctx.clip();

  ctx.fillStyle = rgba(lerp(120, 196, sun), lerp(96, 168, sun), lerp(64, 122, sun), 0.55);
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.78, r * 0.32, r * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();

  const drift = Date.now() / 4200;
  for (let i = 0; i < 3; i++) {
    const px = cx + Math.sin(drift + i * 1.7) * r * 0.22;
    const py = waterTop + column * (0.42 + i * 0.16);
    const glow = ctx.createRadialGradient(px, py, 0, px, py, r * 0.14);
    glow.addColorStop(0, "rgba(230, 255, 246, 0.16)");
    glow.addColorStop(1, "rgba(230, 255, 246, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 0.14, r * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const pop = tick > 0.88 ? (tick - 0.88) / 0.12 : 0;
  ctx.save();
  ctx.globalAlpha = 1 - pop;
  ctx.translate(bubbleX, bubbleY);
  ctx.scale(1 + pop * 1.1, 1 - pop * 0.75);
  const sphere = ctx.createRadialGradient(-bubbleR * 0.3, -bubbleR * 0.35, bubbleR * 0.1, 0, 0, bubbleR);
  sphere.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  sphere.addColorStop(0.45, "rgba(210, 236, 238, 0.4)");
  sphere.addColorStop(1, "rgba(170, 210, 214, 0.16)");
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(0, 0, bubbleR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  if (pouring) {
    const fade = pourP < 0.86 ? 1 : 1 - (pourP - 0.86) / 0.14;
    const streams = [
      { x: cx, w: R * 0.034 },
      { x: cx - R * 0.12, w: R * 0.016 },
      { x: cx + R * 0.1, w: R * 0.015 },
    ];
    ctx.save();
    for (let s = 0; s < streams.length; s++) {
      const spec = streams[s];
      const dx = spec.x - cx;
      const span = Math.sqrt(Math.max(0, R * R - dx * dx));
      const top = cy - span + 3;
      const bottom = baseSurface(spec.x);
      if (bottom <= top + 6) continue;
      ctx.beginPath();
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const y = lerp(top, bottom, u);
        const wave = Math.sin(u * 9 + Date.now() / 170 + s) * spec.w * 0.4;
        const taper = lerp(0.85, 0.45, u);
        if (i === 0) ctx.moveTo(spec.x + wave + spec.w * taper, y);
        else ctx.lineTo(spec.x + wave + spec.w * taper, y);
      }
      for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const y = lerp(top, bottom, u);
        const wave = Math.sin(u * 9 + Date.now() / 170 + s) * spec.w * 0.4;
        const taper = lerp(0.85, 0.45, u);
        ctx.lineTo(spec.x + wave - spec.w * taper, y);
      }
      ctx.closePath();
      const flow = ctx.createLinearGradient(spec.x, top, spec.x, bottom);
      flow.addColorStop(0, "rgba(255, 255, 255, 0.2)");
      flow.addColorStop(0.35, "rgba(186, 228, 230, 0.55)");
      flow.addColorStop(1, "rgba(255, 255, 255, 0.9)");
      ctx.globalAlpha = 0.72 * fade;
      ctx.fillStyle = flow;
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const phase = (Date.now() / 700 + i * 0.19) % 1;
      const dropX = cx + Math.sin(i * 2.2) * R * 0.14;
      const top = cy - R * 0.72;
      const bottom = baseSurface(dropX);
      ctx.globalAlpha = (1 - phase) * fade * 0.65;
      ctx.fillStyle = "rgba(226, 246, 246, 0.95)";
      ctx.beginPath();
      ctx.ellipse(dropX, lerp(top, bottom, phase), R * 0.011, R * 0.02, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function strokeLine(x0, x1, style, width) {
    ctx.beginPath();
    ctx.moveTo(x0, surfaceY(x0));
    for (let x = x0; x <= x1; x += 2) ctx.lineTo(x, surfaceY(x));
    ctx.lineTo(x1, surfaceY(x1));
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  strokeLine(left, right, "rgba(18, 55, 68, 0.28)", 2.4);
  strokeLine(left, right, "rgba(255, 255, 255, 0.78)", 1.6);

  drawFish(ctx, fishX, fishY, face, fishScale, wag, pitch, tail);

  if (splash) {
    const sx = splash.x;
    const sy = baseSurface(sx);
    const k = splash.k;
    const power = splash.power;
    ctx.save();
    if (k < 0.4) {
      ctx.globalAlpha = (1 - k / 0.4) * 0.7 * power;
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.beginPath();
      ctx.ellipse(sx, sy, R * 0.07 * power, R * 0.045 * power, 0, Math.PI, 0);
      ctx.fill();
    }
    for (let i = 0; i < 3; i++) {
      const ring = Math.min(1, Math.max(0, k * 1.15 - i * 0.12));
      if (ring <= 0) continue;
      ctx.globalAlpha = (1 - ring) * 0.9 * power;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
      ctx.lineWidth = Math.max(1.2, (1 - ring) * 3.5);
      ctx.beginPath();
      ctx.ellipse(
        sx,
        sy,
        R * (0.04 + ring * 0.28) * (0.7 + power * 0.3),
        R * (0.016 + ring * 0.07),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const side = (i - 4) / 4;
      const life = (k - Math.abs(side) * 0.06) / 0.9;
      if (life <= 0 || life >= 1) continue;
      const arc = Math.sin(life * Math.PI);
      const dropX = sx + side * R * (0.02 + life * 0.18) * power;
      const dropY = sy - arc * R * (0.1 + (1 - Math.abs(side)) * 0.12) * power;
      ctx.globalAlpha = arc * 0.95 * power;
      ctx.fillStyle = "rgba(240, 252, 252, 0.96)";
      ctx.beginPath();
      ctx.ellipse(dropX, dropY, R * 0.015, R * 0.026, side * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const sheen = ctx.createLinearGradient(cx - r, cy - r, cx + r * 0.2, cy + r);
  sheen.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  sheen.addColorStop(0.3, "rgba(255, 255, 255, 0.02)");
  sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const glass = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  glass.addColorStop(0, "rgba(255, 255, 255, 0.9)");
  glass.addColorStop(0.35, "rgba(255, 255, 255, 0.16)");
  glass.addColorStop(0.7, "rgba(190, 206, 206, 0.28)");
  glass.addColorStop(1, "rgba(255, 255, 255, 0.72)");
  ctx.strokeStyle = glass;
  ctx.lineWidth = Math.max(3, r * 0.035);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

function loop() {
  paintBowl();
  requestAnimationFrame(loop);
}

const scrub = document.getElementById("scrub");
const scrubSync = document.getElementById("scrub-sync");

if (scrub) {
  scrub.addEventListener("input", () => {
    if (synced) {
      const real = clock();
      scrubMark = performance.now() - (real.getSeconds() * 1000 + real.getMilliseconds());
      synced = false;
    }
    paintBowl();
  });
}

if (scrubSync) {
  scrubSync.addEventListener("click", () => {
    synced = true;
    shownMinute = -1;
    paintBowl();
  });
}

studio(paintBowl);
requestAnimationFrame(loop);
