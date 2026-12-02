// The instrument layer: rulers, graticules, captions and readouts in a monospace
// face for the top screen, and the jet spectrum for the middle one.

export const MONO = '"JetBrains Mono", "SF Mono", Menlo, Consolas, monospace';

// The jet spectrum of a field solver: blue (cold) through cyan, green and yellow
// to red (hot). It stops at red, short of jet's dark maroon end.
function jet(x) {
  const ch = (c) => Math.round(Math.min(1, Math.max(0, 1.5 - Math.abs(4 * x - c))) * 255);
  return [ch(3), ch(2), ch(1)];
}

const SPECTRUM_FROM = 0.1; // blue
const SPECTRUM_TO = 0.88; // red

// 256 smooth colours from 0 (cold) to 1 (hot).
export const SPECTRUM = (() => {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i += 1) {
    const [r, g, b] = jet(SPECTRUM_FROM + (i / 255) * (SPECTRUM_TO - SPECTRUM_FROM));
    lut[i * 3] = r;
    lut[i * 3 + 1] = g;
    lut[i * 3 + 2] = b;
  }
  return lut;
})();

// Millimetre ticks round the edge of a screen, measured on the real glass: minor
// every 5 mm, major and numbered every 10 mm. Registration crosses in the corners.
export function drawRuler(ctx, width, height, pxPerMm, ink, numbers = true) {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const tick = (along, l, vertical) => {
    const p = Math.round(along * pxPerMm) + 0.5;
    if (vertical) {
      ctx.moveTo(0, p); ctx.lineTo(l, p);
      ctx.moveTo(width, p); ctx.lineTo(width - l, p);
    } else {
      ctx.moveTo(p, 0); ctx.lineTo(p, l);
      ctx.moveTo(p, height); ctx.lineTo(p, height - l);
    }
  };
  for (let mm = 0; mm * pxPerMm <= width; mm += 1) tick(mm, mm % 10 === 0 ? 11 : mm % 5 === 0 ? 6 : 2.5, false);
  for (let mm = 0; mm * pxPerMm <= height; mm += 1) tick(mm, mm % 10 === 0 ? 11 : mm % 5 === 0 ? 6 : 2.5, true);
  for (const [cx, cy] of [[24, 24], [width - 24, 24], [24, height - 24], [width - 24, height - 24]]) {
    ctx.moveTo(cx - 7, cy + 0.5);
    ctx.lineTo(cx + 8, cy + 0.5);
    ctx.moveTo(cx + 0.5, cy - 7);
    ctx.lineTo(cx + 0.5, cy + 8);
  }
  ctx.stroke();
  if (numbers) {
    ctx.font = `9px ${MONO}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "center";
    for (let mm = 20; mm * pxPerMm < width - 20; mm += 20) ctx.fillText(String(mm), mm * pxPerMm, 13);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let mm = 20; mm * pxPerMm < height - 20; mm += 20) ctx.fillText(String(mm), 14, mm * pxPerMm);
  }
  ctx.restore();
}

// A figure caption, set like a typed plate: "FIG. 3   EARTH ...".
export function drawCaption(ctx, x, y, lines, ink, paper) {
  ctx.save();
  ctx.font = `10px ${MONO}`;
  if (paper) {
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
    ctx.fillStyle = paper;
    ctx.fillRect(x - 6, y - 5, w + 12, lines.length * 12 + 8);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 5.5, y - 4.5, w + 11, lines.length * 12 + 7);
  }
  ctx.fillStyle = ink;
  ctx.textBaseline = "top";
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * 12));
  ctx.restore();
}

// Polar graticule round the middle of the screen: rings every `ring` px, a spoke
// every 15 degrees (one hour of turn), degree ticks on the outer ring.
export function drawGraticule(ctx, width, height, ink, ring = 64) {
  const cx = width / 2;
  const cy = height / 2;
  const outer = Math.hypot(cx, cy);
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 4]);
  ctx.beginPath();
  for (let r = ring; r < outer; r += ring) {
    ctx.moveTo(cx + r, cy);
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  for (let a = 0; a < 360; a += 15) {
    const t = (a * Math.PI) / 180;
    ctx.moveTo(cx + Math.cos(t) * ring * 0.5, cy + Math.sin(t) * ring * 0.5);
    ctx.lineTo(cx + Math.cos(t) * outer, cy + Math.sin(t) * outer);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const r = ring * 4;
  ctx.beginPath();
  for (let a = 0; a < 360; a += 1) {
    const t = (a * Math.PI) / 180;
    const l = a % 15 === 0 ? 9 : a % 5 === 0 ? 5 : 2;
    ctx.moveTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r);
    ctx.lineTo(cx + Math.cos(t) * (r + l), cy + Math.sin(t) * (r + l));
  }
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.font = `9px ${MONO}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let a = 0; a < 360; a += 30) {
    const t = (a * Math.PI) / 180;
    ctx.fillText(String(a).padStart(3, "0"), cx + Math.cos(t) * (r + 20), cy + Math.sin(t) * (r + 20));
  }
  ctx.restore();
}

// A thin leader from a point to a small readout block of monospace lines.
export function drawReadout(ctx, x, y, lines, ink, dx = 34, dy = -34) {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 1;
  const tx = x + dx;
  const ty = y + dy;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.lineTo(tx + Math.sign(dx || 1) * 10, ty);
  ctx.stroke();
  ctx.font = `10px ${MONO}`;
  ctx.textAlign = dx < 0 ? "right" : "left";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => ctx.fillText(line, tx + Math.sign(dx || 1) * 14, ty + (i - (lines.length - 1) / 2) * 12));
  ctx.restore();
}
