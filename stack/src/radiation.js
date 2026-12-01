import * as THREE from "three";
import {
  drawWaveField,
  drawDial,
  drawFieldShadow,
  drawMinuteWaves,
  drawNight,
  drawSunShadow,
  drawTrack,
  hash,
} from "./elements.js";
import { drawMoon, drawStars, drawSun, drawYear, makeStars, paintSpace } from "./cosmos.js";
import { ageAt, createRayMesh, drawRayHit, FALL, makeRay } from "./rays.js";

// The stack is one journey, from the ground up into space:
//
//   bottom  EARTH   dust and buried danger. A spike field breaks out of it, after the
//                   WIPP nuclear warning designs (Michael Brill, drawn by Safdar Abidi).
//                   The spikes' shadows tell the hour against carved warning marks.
//                   Rays from space land here; their tracks count the seconds.
//   middle  WAVES   the air in between, dark red-brown. The spikes give off waves
//                   that cross each other. Rings count the minutes.
//   top     COSMOS  black space. The sun (hours), the moon (days), turning stars,
//                   the year written faintly in stars,
//                   and the ray of each second arriving.
//
// One spike field runs through all three:
//   black spikes      months  thick, in the middle, through every screen
//   red-brown spikes  days    thin, round the outside, stopping under the top screen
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
    month: { dark: "#0e0a08", lit: "#5d554a" },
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

const RISE = 0.35; // how far height "stands up" in a screen picture
const MOST_SPIKES = 12 + 31;

// For the bottom, middle and top screen.
// Millimetres of a spike drawn above a screen. On the bottom and middle screens it only sets the
// spike's direction: the spike itself runs off the picture (see pastTheEdge).
const SLICE_HEIGHT = [55, 90, 110];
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

// A spike on a screen: one long triangle, split into a dark and a lit side.
function drawSpike(ctx, x, y, angle, length, width, look) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const tipX = x + dx * length;
  const tipY = y + dy * length;
  const sideX = (-dy * width) / 2;
  const sideY = (dx * width) / 2;
  ctx.fillStyle = look.dark;
  fillTriangle(ctx, tipX, tipY, x + sideX, y + sideY, x - sideX, y - sideY);
  ctx.fillStyle = look.lit;
  fillTriangle(ctx, tipX, tipY, x - sideX * 0.8, y - sideY * 0.8, x - sideX * 0.1, y - sideY * 0.1);
}

// How long a spike starting at (x, y) has to be for its tip to lie well outside the
// screen. At the edge it is still a good part of its full width, so it reads as
// cut off by the frame, not as about to end.
function pastTheEdge(x, y, angle, width, height) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const toSide = dx > 0 ? (width - x) / dx : dx < 0 ? -x / dx : Infinity;
  const toEnd = dy > 0 ? (height - y) / dy : dy < 0 ? -y / dy : Infinity;
  const edge = Math.min(toSide, toEnd); // distance to where it leaves the screen
  return edge * 1.4 + 60;
}

function addGrain(ctx, width, height, count, rgb, most) {
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = `rgba(${rgb}, ${hash(i, 1) * most})`;
    ctx.fillRect(hash(i, 2) * width, hash(i, 3) * height, 2, 2);
  }
}

// EARTH: plain dust with fine grain, and the carved hour marks.
function paintGround(ctx, width, height) {
  const dust = ctx.createRadialGradient(width / 2, height / 2, width * 0.1, width / 2, height / 2, width * 0.7);
  dust.addColorStop(0, "#c8bda7");
  dust.addColorStop(1, "#7a6e5b");
  ctx.fillStyle = dust;
  ctx.fillRect(0, 0, width, height);
  addGrain(ctx, width, height, 7000, "28, 20, 14", 0.28);
  drawDial(ctx, width, height);
}

// WAVES: the dark red-brown from the moodboard.
function paintAir(ctx, width, height) {
  const air = ctx.createRadialGradient(width / 2, height / 2, width * 0.05, width / 2, height / 2, width * 0.65);
  air.addColorStop(0, "#4a1a11");
  air.addColorStop(1, "#160705");
  ctx.fillStyle = air;
  ctx.fillRect(0, 0, width, height);
  addGrain(ctx, width, height, 6000, "236, 227, 204", 0.05);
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

// One spike, in millimetres. y is height above the floor. Each month and each day
// always gets the same spike, so the field grows by one at midnight.
function makeSpike(kind, i) {
  const isMonth = kind === "month";
  const seed = (isMonth ? 0 : 100) + i + 1;
  // Spikes keep apart so they can be counted. Months turn by the golden angle; days
  // fill 31 places round the ring in a jumbled order.
  const around = isMonth
    ? i * 2.39996 + (hash(seed, 1) - 0.5) * 0.35
    : (((i * 12) % 31) / 31) * Math.PI * 2 + (hash(seed, 1) - 0.5) * 0.06;
  // Months cluster in the middle; days stand round the outside of them.
  const out = isMonth ? 0.12 + 0.62 * Math.sqrt((i + 0.5) / 12) : 0.98 + hash(seed, 2) * 0.17;
  const x = Math.cos(around) * out * 62;
  const z = Math.sin(around) * out * 34;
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
function crossing(screen, low, high, sliceHeight) {
  const { surface, activeWidth, activeDepth } = screen;
  const { width, height } = screen.canvas;
  // In the screen's own space, z is the distance above the glass.
  const a = surface.worldToLocal(low.clone());
  const b = surface.worldToLocal(high.clone());
  if (!(a.z < 0 && b.z > 0)) return null;

  const along = -a.z / (b.z - a.z);
  const point = a.clone().lerp(b, along);
  if (Math.abs(point.x) > activeWidth / 2 || Math.abs(point.y) > activeDepth / 2) return null;

  // The part just above the glass, drawn as if standing up out of the picture.
  const above = b.sub(point);
  if (above.z > sliceHeight) above.multiplyScalar(sliceHeight / above.z);
  const scaleX = width / activeWidth; // pixels per millimetre
  const scaleY = height / activeDepth;
  const dx = above.x * scaleX;
  const dy = -(above.y + above.z * RISE) * scaleY;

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

  // The still part of each screen, painted once: ground, air, space.
  const bases = [paintGround, paintAir, paintSpace].map((paint) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"), width, height);
    return canvas;
  });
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
      const hit = crossing(screen, piece.start, piece.end, SLICE_HEIGHT[level]);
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

  // What the real screens would show.
  function paint(list, now) {
    const minuteStart = now.getHours() * 3600 + now.getMinutes() * 60;
    const second = minuteStart + now.getSeconds();
    const falling = rays(now, second);

    screens.forEach((screen, level) => {
      const ctx = screen.ctx;
      const style = STYLE[level];
      screen.surface.updateWorldMatrix(true, false);
      const holes = cut(screen, list, level);
      const hits = falling
        .map((r) => ({ ...r, hit: crossing(screen, r.ray.floor, r.ray.sky, 120) }))
        .filter((r) => r.hit);

      ctx.drawImage(bases[level], 0, 0);

      if (level === 1) {
        drawWaveField(ctx, holes.filter((h) => h.kind === "month"), now);
      }
      if (level === 2) {
        drawStars(ctx, width, height, stars, now);
        drawYear(ctx, width, height, now);
      } else {
        drawNight(ctx, width, height, now, level === 0 ? 0.5 : 0.3);
      }

      ctx.fillStyle = style.rim;
      for (const h of holes) drawJagged(ctx, h.x, h.y, h.size * 1.7, h.size * 1.2, h.id);
      ctx.fillStyle = style.pit;
      for (const h of holes) drawJagged(ctx, h.x, h.y, h.size, h.size * 0.7, h.id + 50);

      // Shadows fall on the ground and in the air, not in space.
      if (level === 0) drawFieldShadow(ctx, width, height, now);
      if (level < 2) {
        for (const h of holes) {
          drawSunShadow(ctx, h.x, h.y, 120 + h.size * 4, Math.max(10, h.size * 1.3), now, level === 0 ? 0.56 : 0.7);
        }
      }
      if (level === 1) drawMinuteWaves(ctx, width, height, now, holes);

      for (const h of holes) {
        // On the bottom and middle screens every spike is still far from its tip, so
        // it runs on out of the picture instead of coming to a point.
        const length = level < 2 ? pastTheEdge(h.x, h.y, h.angle, width, height) : h.length;
        drawSpike(ctx, h.x, h.y, h.angle, length, Math.max(9, h.size * 1.3), style[h.kind]);
      }
      // Sun and moon over the spikes, so a spike never hides them.
      if (level === 2) {
        drawMoon(ctx, width, height, now);
        drawSun(ctx, width, height, now);
      }

      // The rays. On the ground, the track of every finished second of this minute
      // stays, so there are as many tracks as seconds.
      for (const { ray, since, hit } of hits) {
        const age = ageAt(hit.along, since);
        if (level === 0 && ray.second >= minuteStart && ray.second < second) {
          drawTrack(ctx, hit.x, hit.y, hit.angle + Math.PI, ray.second, ray.heavy);
        }
        drawRayHit(ctx, level, hit, age, ray);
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
