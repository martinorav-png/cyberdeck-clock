// Seconds: once a second a ray falls out of space, straight down through the stack.
// It is one 3D line, so it crosses each screen at a real place, top first:
//
//   top     a pale streak and a small burst, where it enters
//   middle  a ring spreads out from where it passed: the particle becomes a wave
//   bottom  it lands and leaves a track (elements.js). The tracks of this minute
//           stay, so their number is the seconds.

import * as THREE from "three";
import { BONE, hash } from "./elements.js";

export const SKY = 640; // millimetres: where a ray starts, well above the top screen
export const FALL = 0.8; // seconds from the sky to the floor

// The ray for one second of the day. The same second always gets the same ray.
export function makeRay(second) {
  // Spread over the whole screen, nearly straight down, so it crosses all three.
  const x = (hash(second, 1) - 0.5) * 136;
  const z = (hash(second, 2) - 0.5) * 70;
  const landX = Math.max(-68, Math.min(68, x + (hash(second, 3) - 0.5) * 30));
  const landZ = Math.max(-35, Math.min(35, z + (hash(second, 4) - 0.5) * 16));
  return {
    second,
    heavy: (second % 60) % 10 === 9, // the 10th, 20th, ... second of a minute
    sky: new THREE.Vector3(x, SKY, z),
    floor: new THREE.Vector3(landX, 0, landZ),
  };
}

// How long ago (seconds) the ray's head went through a screen. Negative = not yet.
// `along` is how far up the ray the screen is, from the floor (0) to the sky (1).
export function ageAt(along, sinceSecondStarted) {
  return sinceSecondStarted - (1 - along) * FALL;
}

function fade(age, life) {
  return Math.max(0, 1 - age / life);
}

// The streak of the ray just above the glass, coming in. `hit` is its crossing.
function drawStreak(ctx, hit, age, life, width) {
  const a = age < 0 ? 1 + age / 0.15 : fade(age, life); // grows in, then fades
  if (a <= 0) return;
  const reach = age < 0 ? Math.max(0, -age / 0.15) : 0; // head still above the glass
  const headX = hit.x + Math.cos(hit.angle) * hit.length * reach;
  const headY = hit.y + Math.sin(hit.angle) * hit.length * reach;
  ctx.strokeStyle = `rgba(236, 227, 204, ${0.9 * a})`;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(hit.x + Math.cos(hit.angle) * hit.length, hit.y + Math.sin(hit.angle) * hit.length);
  ctx.lineTo(headX, headY);
  ctx.stroke();
  ctx.lineCap = "butt";
}

// A small burst of splinters where the ray breaks into the screen.
function drawBurst(ctx, hit, age, seed, size) {
  if (age < 0) return;
  const a = fade(age, 0.7);
  if (a <= 0) return;
  ctx.strokeStyle = `rgba(236, 227, 204, ${a})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    const angle = hash(seed, 30 + i) * Math.PI * 2;
    const l = (8 + hash(seed, 40 + i) * size) * (0.4 + age * 1.6);
    ctx.beginPath();
    ctx.moveTo(hit.x, hit.y);
    ctx.lineTo(hit.x + Math.cos(angle) * l, hit.y + Math.sin(angle) * l);
    ctx.stroke();
  }
}

// A ring that spreads out from where the ray passed.
function drawRipple(ctx, hit, age, reach, life) {
  if (age < 0) return;
  const a = fade(age, life);
  if (a <= 0) return;
  const r = 8 + (age / life) * reach;
  ctx.strokeStyle = `rgba(236, 227, 204, ${0.85 * a})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(hit.x, hit.y, r, r * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();
}

// What one ray looks like on one screen, `age` seconds after it passed.
export function drawRayHit(ctx, level, hit, age, ray) {
  if (level === 2) {
    drawStreak(ctx, hit, age, 1.6, ray.heavy ? 5 : 3);
    drawBurst(ctx, hit, age, ray.second, ray.heavy ? 40 : 22);
  } else if (level === 1) {
    drawStreak(ctx, hit, age, 0.6, ray.heavy ? 5 : 3);
    drawRipple(ctx, hit, age, ray.heavy ? 260 : 170, 1.4);
  } else {
    drawStreak(ctx, hit, age, 0.3, ray.heavy ? 5 : 3);
    drawRipple(ctx, hit, age, 50, 0.5);
  }
}

// The falling ray in the 3D view (Simulation only): a thin pale rod.
export function createRayMesh() {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 6);
  geometry.translate(0, 0.5, 0);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ color: BONE, toneMapped: false }),
  );
  mesh.name = "CosmicRay";
  mesh.frustumCulled = false;
  const up = new THREE.Vector3(0, 1, 0);

  // Show the head of `ray`, `t` seconds after it set off, with a tail behind it.
  mesh.place = (ray, t) => {
    const f = t / FALL;
    mesh.visible = f >= 0 && f < 1;
    if (!mesh.visible) return;
    const way = ray.sky.clone().sub(ray.floor);
    const head = ray.sky.clone().lerp(ray.floor, f);
    const tail = Math.min(140, way.length() * f);
    mesh.position.copy(head);
    mesh.quaternion.setFromUnitVectors(up, way.normalize());
    mesh.scale.set(0.9, tail, 0.9);
  };
  return mesh;
}
