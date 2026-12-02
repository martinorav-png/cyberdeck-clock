import * as THREE from "three";
import { drawAsciiShadow, hash, minuteFill, shadowAngle } from "./elements.js";
import { drawCosmosReadouts, drawMoon, drawStars, drawSun, drawYear, makeStars, paintSpace } from "./cosmos.js";
import { ageAt, createRayMesh, drawRayHit, FALL, makeRay } from "./rays.js";
import { createSpectrum } from "./spectrum.js";
import { createPulsarMap } from "./pulsar.js";

// The stack is one journey, from the ground up into space:
//
//   bottom  EARTH    inverted: pale spikes on black, nothing behind them. A spike
//                    field after the WIPP nuclear warning designs (Michael Brill,
//                    drawn by Safdar Abidi). The shadows are typed out of the
//                    current second.
//   middle  FIELD    the air in between: one radial wave from the bottom left,
//                    solved live so it runs round the spikes like sea round rocks.
//                    White rings trace the spikes; the colour is deliberately
//                    off (spectrum.js).
//   top     COSMOS   a pulsar map after the Pioneer plaque (pulsar.js): one white
//                    line per hour, aimed through the month spike tips, which show
//                    only as colour grain radiating over the black screen.
//
// The top two screens are set as technical plates: millimetre rulers measured on
// the real glass and typed readouts (technical.js).
//
// One spike field runs through all three:
//   black spikes      months  thick, scattered, through every screen
//   red-brown spikes  days    thin, scattered between them, stopping under the top screen
//
// Every spike and every ray is a single 3D object. A screen shows where it passes.

const UP = new THREE.Vector3(0, 1, 0);
const DUMMY = new THREE.Object3D();
const TINT = new THREE.Color();
const SOLID = { month: 0x2c2722, day: 0x7c2210 }; // colours in the 3D view

// How each screen draws a spike and the hole it breaks through, bottom to top.
// The colours change with the ground, so the spikes stay easy to see.
const STYLE = [
  {
    rim: "#3d140e",
    pit: "#1c0a07",
    month: { dark: "#080a0c", lit: "#63665a" },
    day: { dark: "#5c1408", lit: "#b04a2e" },
  },
  {
    rim: "#0d0403",
    pit: "#000000",
    month: { dark: "#0b0706", lit: "#9a8e7c" },
    day: { dark: "#1d0805", lit: "#cf7048" },
  },
  {
    rim: "#4d453b",
    pit: "#000000",
    month: { dark: "#2d2822", lit: "#e6dcc6" },
    day: { dark: "#5c1408", lit: "#b04a2e" },
  },
];

const MOST_SPIKES = 12 + 31;

// Show a short section above each panel, keeping the view focused on tips and bases.
const SLICE_HEIGHT = 12;
const THICKNESS = [0.75, 1, 1.4]; // keeps the thin tops of the spikes visible

// Seconds. The field grows once and then stays.
const GROW = 4.2; // floor to tip
const GROWN_BY = 6; // every spike has finished, including the late starters

function clamp01(x) {
  return Math.min(1, Math.max(0, x));
}

function fillTriangle(ctx, ax, ay, bx, by, cx, cy) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();
}

// A small, repeatable mineral grain shared by every spike face.
let stoneTile;
const stonePatterns = new WeakMap();
function stonePattern(ctx) {
  if (!stoneTile) {
    stoneTile = document.createElement("canvas");
    stoneTile.width = stoneTile.height = 64;
    const grain = stoneTile.getContext("2d");
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const value = hash(x + 71, y + 31);
        grain.fillStyle = value < 0.5 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.18)";
        grain.fillRect(x, y, 1, 1);
      }
    }
  }
  if (!stonePatterns.has(ctx)) stonePatterns.set(ctx, ctx.createPattern(stoneTile, "repeat"));
  return stonePatterns.get(ctx);
}

// The lower slice has chamfered corners and a narrow bevel around its cut face.
function drawSpike(ctx, x, y, angle, length, radius, look, { sliced } = {}) {
  const tipX = x + Math.cos(angle) * length;
  const tipY = y + Math.sin(angle) * length;
  const square = [[x, y - radius], [x + radius, y], [x, y + radius], [x - radius, y]];
  const shade = (amount) => new THREE.Color(look.dark).lerp(new THREE.Color(look.lit), amount).getStyle();
  const polygon = (points, color) => {
    ctx.beginPath();
    points.forEach(([px, py], i) => i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (sliced) {
      // The same fine grain covers sides and cap; clipping keeps the silhouette clean.
      ctx.save();
      ctx.clip();
      ctx.fillStyle = stonePattern(ctx);
      ctx.fillRect(x - radius - 2, Math.min(y, tipY) - radius - 2,
        radius * 2 + Math.abs(tipX - x) + 4, length + radius * 2 + 4);
      ctx.restore();
    }
  };
  if (!sliced) {
    for (let i = 0; i < square.length; i += 1) {
      ctx.fillStyle = i < 2 ? look.dark : look.lit;
      const a = square[i];
      const b = square[(i + 1) % square.length];
      fillTriangle(ctx, tipX, tipY, a[0], a[1], b[0], b[1]);
    }
    return;
  }

  // Replace each diamond corner with a short face, rather than a hard crease.
  const corners = square.flatMap((point, i) =>
    [square[(i + 3) % 4], square[(i + 1) % 4]].map((neighbor) => [
      point[0] + (neighbor[0] - point[0]) * 0.14,
      point[1] + (neighbor[1] - point[1]) * 0.14,
    ]));
  const cap = corners.map(([cx, cy]) => [tipX + (cx - x) * 0.72, tipY + (cy - y) * 0.72]);
  const faceLight = [0.18, 0.05, 0.2, 0.38, 0.7, 0.95, 0.72, 0.45];
  // Paint rear faces first, then the front faces that occlude them.
  const faceOrder = corners.map((_, i) => i).sort((a, b) => {
    const depth = (i) => corners[i][1] + corners[(i + 1) % corners.length][1];
    return depth(a) - depth(b);
  });
  for (const i of faceOrder) {
    const next = (i + 1) % corners.length;
    polygon([corners[i], corners[next], cap[next], cap[i]], shade(faceLight[i]));
  }

  // Inset the flat cut surface, leaving a slim sloping rim with directional light.
  const inset = cap.map(([cx, cy]) => [tipX + (cx - tipX) * 0.86, tipY + (cy - tipY) * 0.86]);
  for (let i = 0; i < cap.length; i += 1) {
    const next = (i + 1) % cap.length;
    polygon([cap[i], cap[next], inset[next], inset[i]], shade(0.35 + faceLight[i] * 0.55));
  }
  polygon(inset, shade(0.62));
}

// EARTH: one flat ground and nothing else. The whole screen is inverted after it
// is drawn (see paint), so white here becomes a pure black background.
function paintGround(ctx, width, height) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
}

// FIELD: the spectrum is solved every frame and covers this completely.
function paintAir(ctx, width, height) {
  ctx.fillStyle = "#1a0a63";
  ctx.fillRect(0, 0, width, height);
}

// The jagged hole where a spike breaks through.
function drawJagged(ctx, x, y, radiusX, radiusY, seed) {
  const points = 15;
  ctx.beginPath();
  for (let i = 0; i < points; i += 1) {
    const angle = ((i + hash(seed, i + 40) * 0.7) / points) * Math.PI * 2;
    const reach = (i % 2 ? 0.55 : 0.8) + hash(seed, i) ** 2 * 0.7;
    ctx.lineTo(x + Math.cos(angle) * radiusX * reach, y + Math.sin(angle) * radiusY * reach);
  }
  ctx.closePath();
  ctx.fill();
}

// Where every spike stands on the floor, in millimetres, worked out once. Each
// new spike goes to the best of many candidate spots: the one farthest from the
// spikes already placed and from the screen edge. Months go first, so twelve months
// alone already cover the screen; days then fill the biggest gaps between them.
// The order never changes, so the field still grows by one spike at midnight.
const FIELD_HALF = { x: 72, z: 38 };
const ROOTS = (() => {
  const roots = [];
  for (let n = 0; n < 12 + 31; n += 1) {
    let best = null;
    let bestScore = -1;
    for (let c = 0; c < 60; c += 1) {
      const x = (hash(500 + n, c) * 2 - 1) * FIELD_HALF.x;
      const z = (hash(900 + n, c) * 2 - 1) * FIELD_HALF.z;
      // The edge counts as a neighbour at double distance, so spikes use the
      // corners without crowding the bezel.
      let score = 2 * Math.min(FIELD_HALF.x - Math.abs(x), FIELD_HALF.z - Math.abs(z)) + 6;
      for (const r of roots) score = Math.min(score, Math.hypot(x - r.x, z - r.z));
      if (score > bestScore) {
        bestScore = score;
        best = { x, z };
      }
    }
    roots.push(best);
  }
  return roots;
})();

// One spike, in millimetres. y is height above the floor. Each month and each day
// always gets the same spike, so the field grows by one at midnight.
function makeSpike(kind, i) {
  const isMonth = kind === "month";
  const seed = (isMonth ? 0 : 100) + i + 1;
  const { x, z } = ROOTS[isMonth ? i : 12 + i];
  // The top screen is about 360 mm up: months pass through it, days stop short.
  const height = isMonth ? 430 + hash(seed, 3) * 60 : 285 + hash(seed, 3) * 55;

  return {
    kind,
    root: new THREE.Vector3(x, 0, z),
    tip: new THREE.Vector3(
      x * 0.7 + (hash(seed, 4) - 0.5) * 28,
      height,
      z * 0.7 + (hash(seed, 5) - 0.5) * 18,
    ),
    radius: isMonth ? 8 + hash(seed, 6) * 2 : 3.2 + hash(seed, 6) * 0.8,
    delay: hash(seed, 8) * 0.9,
  };
}

function makeField(date) {
  const field = [];
  for (let i = 0; i <= date.getMonth(); i += 1) field.push(makeSpike("month", i));
  for (let i = 0; i < date.getDate(); i += 1) field.push(makeSpike("day", i));
  return field;
}

// Where a straight 3D line from `low` to `high` passes through one screen, in that
// screen's pixels. Null if it misses. Tilting a screen moves the crossing, because
// it is worked out from the screen's pose.
function crossing(screen, low, high, sliceHeight, rise = 0.35) {
  const { surface, activeWidth, activeDepth } = screen;
  const { width, height } = screen.canvas;
  // In the screen's own space, z is the distance above the glass.
  const a = surface.worldToLocal(low.clone());
  const b = surface.worldToLocal(high.clone());
  if (!(a.z < 0 && b.z > 0)) return null;

  const along = -a.z / (b.z - a.z);
  const point = a.clone().lerp(b, along);
  if (Math.abs(point.x) > activeWidth / 2 || Math.abs(point.y) > activeDepth / 2) return null;

  // Project the part above the glass onto its plane. Rays retain their drawn trail;
  // spikes use zero rise so vertical height does not become a false side view.
  const above = b.sub(point);
  if (above.z > sliceHeight) above.multiplyScalar(sliceHeight / above.z);
  const scaleX = width / activeWidth; // pixels per millimetre
  const scaleY = height / activeDepth;
  const dx = above.x * scaleX;
  const dy = -(above.y + above.z * rise) * scaleY;

  return {
    along,
    x: (point.x / activeWidth + 0.5) * width,
    y: (0.5 - point.y / activeDepth) * height,
    angle: Math.atan2(dy, dx),
    length: Math.hypot(dx, dy),
    scaleX,
  };
}

// `clock` gives the time to show. It is the real time unless the preview page
// passes its own, to run time faster.
export function createRadiation(scene, screens, clock = () => new Date()) {
  let today = clock().toDateString();
  let field = makeField(clock());
  const { width, height } = screens[0].canvas;
  const pxPerMm = width / screens[0].activeWidth;

  // The still part of each screen, painted once: ground, air, space.
  const bases = [paintGround, paintAir, paintSpace].map((paint) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"), width, height, pxPerMm);
    return canvas;
  });
  const spectrum = createSpectrum(width, height);
  const pulsars = createPulsarMap(width, height);
  const stars = makeStars();

  // A four-sided cone with its base at the origin, so scaling grows it from the root.
  const geometry = new THREE.ConeGeometry(1, 1, 4);
  geometry.translate(0, 0.5, 0);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff, // each spike is tinted by its kind
    roughness: 0.95,
    flatShading: true,
  });
  const thorns = new THREE.InstancedMesh(geometry, material, MOST_SPIKES);
  thorns.name = "SpikeField";
  thorns.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  thorns.frustumCulled = false;
  scene.add(thorns);

  // The falling ray. It hangs off the spike field so it shows and hides with it.
  const rayMesh = createRayMesh();
  thorns.add(rayMesh);

  let time = 0;

  // Every spike as it stands right now: a start, an end and a base radius.
  // Both the 3D view and the three screens are drawn from this one list.
  function pieces() {
    return field.map((spike) => {
      const p = clamp01((time - spike.delay) / GROW);
      const grown = 1 - (1 - p) ** 1.6;
      return {
        kind: spike.kind,
        start: spike.root,
        end: spike.root.clone().lerp(spike.tip, grown),
        radius: grown > 0.001 ? spike.radius : 0,
      };
    });
  }

  // The 3D field. Only shown in Simulation.
  function placeAir(list) {
    thorns.count = list.length;
    list.forEach((piece, index) => {
      const way = piece.end.clone().sub(piece.start);
      const length = way.length();
      DUMMY.position.copy(piece.start);
      DUMMY.scale.set(piece.radius, length, piece.radius);
      if (length > 0.001) DUMMY.quaternion.setFromUnitVectors(UP, way.normalize());
      DUMMY.updateMatrix();
      thorns.setMatrixAt(index, DUMMY.matrix);
      thorns.setColorAt(index, TINT.setHex(SOLID[piece.kind]));
    });
    thorns.instanceMatrix.needsUpdate = true;
    thorns.instanceColor.needsUpdate = true;
  }

  // Where the spikes pass through one screen.
  function cut(screen, list, level) {
    const holes = [];
    list.forEach((piece, id) => {
      if (piece.radius === 0) return;
      const hit = crossing(screen, piece.start, piece.end, SLICE_HEIGHT, 0);
      if (!hit) return;
      // A spike is thinner higher up.
      const size = piece.radius * (1 - hit.along) * hit.scaleX * THICKNESS[level];
      holes.push({ ...hit, id, kind: piece.kind, size });
    });
    return holes.sort((p, q) => p.y - q.y); // far ones first, so near ones overlap
  }

  // The rays of this minute so far, plus the last two before it (still fading).
  // A second's ray sets off late in that second, so it lands just as the next
  // second begins. `since` is how long ago it set off.
  function rays(now, second) {
    const list = [];
    const into = now.getMilliseconds() / 1000 - (1 - FALL);
    for (let s = second - now.getSeconds() - 2; s <= second; s += 1) {
      list.push({ ray: makeRay(s), since: second - s + into });
    }
    return list;
  }

  // The top screen is plain black and the ground only changes once a second (or
  // when a spike moves), so neither is repainted, or sent to the GPU again, until
  // then. Only the middle screen's wave moves every frame.
  const painted = ["", "", ""];

  // What the real screens would show.
  function paint(list, now) {
    const second = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const falling = rays(now, second);

    screens.forEach((screen, level) => {
      const ctx = screen.ctx;
      const style = STYLE[level];
      screen.surface.updateWorldMatrix(true, false);
      // The top screen is the pulsar map: hour lines and the grain off the spike tips.
      if (screen.id === "top") {
        if (pulsars(ctx, cut(screen, list, level), now)) screen.texture.needsUpdate = true;
        return;
      }
      const holes = cut(screen, list, level).filter((h) => level !== 0 || h.kind !== "day");
      if (level === 0) {
        const key = `${now.getTime() / 1000 | 0}|${holes.map((h) => `${h.x | 0},${h.y | 0},${h.size | 0}`).join(";")}`;
        if (painted[level] === key) return;
        painted[level] = key;
      }
      // The middle screen is the wave, running round the spikes like sea round rocks.
      if (level === 1) {
        if (spectrum(ctx, holes, now)) screen.texture.needsUpdate = true;
        return;
      }
      const hits = falling
        .map((r) => ({ ...r, hit: crossing(screen, r.ray.floor, r.ray.sky, 120) }))
        .filter((r) => r.hit);

      ctx.drawImage(bases[level], 0, 0);

      if (level === 2) {
        drawStars(ctx, width, height, stars, now);
        drawYear(ctx, width, height, now);
      }

      if (level === 2) {
        ctx.fillStyle = style.rim;
        for (const h of holes) drawJagged(ctx, h.x, h.y, h.size * 1.7, h.size * 1.2, h.id);
        ctx.fillStyle = style.pit;
        for (const h of holes) drawJagged(ctx, h.x, h.y, h.size, h.size * 0.7, h.id + 50);
      }

      const spikeRadius = (h) => Math.max(4.5, h.size * (level === 0 ? 0.9 : 0.65));

      // Ground shadows point away from the sun and lengthen as the minute fills.
      // Each starts exactly as wide as its spike's diamond base, seen across the
      // shadow's direction, so shadow and spike meet cleanly.
      if (level === 0) {
        const grow = 0.85 + 0.15 * minuteFill(now);
        const sun = shadowAngle(now) + Math.PI;
        const angle = Math.atan2(-Math.sin(sun) * height * 0.34, -Math.cos(sun) * width * 0.38);
        const across = Math.max(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle)));
        for (const h of holes) {
          drawAsciiShadow(ctx, h.x, h.y, angle, (260 + h.size * 9) * grow, 2 * spikeRadius(h) * across, now);
        }
      }

      for (const h of holes) {
        const radius = spikeRadius(h);
        // Ground spikes share consistent proportions with their tops cut through.
        drawSpike(ctx, h.x, h.y, level === 0 ? -Math.PI / 2 : h.angle,
          level === 0 ? radius * 2 : h.length, radius, style[h.kind], {
            sliced: level === 0,
          });
      }
      // Sun and moon over the spikes, so a spike never hides them.
      if (level === 2) {
        drawMoon(ctx, width, height, now);
        drawSun(ctx, width, height, now);
        drawCosmosReadouts(ctx, width, height, now, holes.length);
      }

      // Ray hits belong to the cosmos; the ground shows only spikes and shadows.
      if (level === 2) {
        for (const { ray, since, hit } of hits) {
          const age = ageAt(hit.along, since);
          drawRayHit(ctx, level, hit, age, ray);
        }
      }

      // The ground is drawn as ink on pale, then inverted: pale on black.
      if (level === 0) {
        ctx.save();
        ctx.globalCompositeOperation = "difference";
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      screen.texture.needsUpdate = true;
    });

    const newest = falling[falling.length - 1];
    rayMesh.place(newest.ray, newest.since);
  }

  function update(dt) {
    const now = clock();
    if (now.toDateString() !== today) {
      today = now.toDateString();
      field = makeField(now);
    }
    time = Math.min(time + dt, GROWN_BY);
    const list = pieces();
    placeAir(list);
    paint(list, now);
  }

  function setMode(next) {
    thorns.visible = next !== "realism";
  }

  update(0);
  return { update, setMode, group: thorns };
}
