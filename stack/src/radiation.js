import * as THREE from "three";
import { CONFIG } from "./config.js";

const UP = new THREE.Vector3(0, 1, 0);
const STATIONS = [0, 0.5, 1];
const COLOR = new THREE.Color();
const DUMMY = new THREE.Object3D();

function hash(seed, index) {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function paintBase(ctx, width, height) {
  ctx.fillStyle = "#0c0e11";
  ctx.fillRect(0, 0, width, height);
  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    width * 0.1,
    width / 2,
    height / 2,
    width * 0.75,
  );
  vignette.addColorStop(0, "rgba(28, 26, 22, 0.18)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.5)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 90; i += 1) {
    ctx.fillStyle = `rgba(186, 176, 150, ${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.5, 1.5);
  }
}

function drawSpeck(ctx, x, y, alpha, seed) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 46);
  glow.addColorStop(0, `rgba(255, 244, 214, ${0.95 * alpha})`);
  glow.addColorStop(0.28, `rgba(230, 196, 120, ${0.45 * alpha})`);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 248, 230, ${alpha})`;
  ctx.lineWidth = 2.4;
  const tilt = -Math.PI / 2 + (hash(seed, 2) - 0.5) * 0.9;
  for (let i = 0; i < 4; i += 1) {
    const angle = tilt + (i - 1.5) * 0.42;
    const len = 18 + hash(seed, i) * 28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }
}

function makeParticle(progress) {
  const seed = Math.random() * 1000;
  return {
    u: 0.1 + Math.random() * 0.8,
    v: 0.12 + Math.random() * 0.76,
    p: progress,
    speed: (0.82 + hash(seed, 1) * 0.5) / CONFIG.radiation.fallSeconds,
    seed,
    len: 14 + hash(seed, 3) * 26,
    thick: 3.2 + hash(seed, 4) * 2.6,
    shade: hash(seed, 5),
  };
}

function worldOnScreen(display, u, v) {
  return display.surface.localToWorld(
    new THREE.Vector3((u - 0.5) * display.activeWidth, (v - 0.5) * display.activeDepth, 1.8),
  );
}

export function createRadiation(scene, screens) {
  const count = CONFIG.radiation.count;
  const bases = screens.map((screen) => {
    const base = document.createElement("canvas");
    base.width = screen.canvas.width;
    base.height = screen.canvas.height;
    paintBase(base.getContext("2d"), base.width, base.height);
    return base;
  });

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const needles = new THREE.InstancedMesh(geometry, material, count);
  needles.name = "ParticleRain";
  needles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  needles.frustumCulled = false;
  scene.add(needles);

  const particles = [];
  for (let i = 0; i < count; i += 1) particles.push(makeParticle(Math.random()));

  let mode = "simulation";
  let time = 0;

  function place(particle, index) {
    const wobbleU = Math.sin(time * 1.6 + particle.seed) * 0.008;
    const wobbleV = Math.cos(time * 1.25 + particle.seed) * 0.008;
    const u = particle.u + wobbleU;
    const v = particle.v + wobbleV;
    const p = particle.p;

    let from = null;
    let to = null;
    let along = 0;
    if (p < 0.965 && p > 0.535) {
      from = worldOnScreen(screens[1], u, v);
      to = worldOnScreen(screens[2], u, v);
      along = (p - 0.5) / 0.5;
    } else if (p < 0.465 && p > 0.035) {
      from = worldOnScreen(screens[0], u, v);
      to = worldOnScreen(screens[1], u, v);
      along = p / 0.5;
    }

    if (!from || mode !== "simulation") {
      DUMMY.position.set(0, -9999, 0);
      DUMMY.scale.set(0, 0, 0);
      DUMMY.updateMatrix();
      needles.setMatrixAt(index, DUMMY.matrix);
      return { u, v };
    }

    const tip = from.clone().lerp(to, along);
    const fall = from.clone().sub(to);
    if (fall.lengthSq() < 1) fall.set(0, -1, 0);
    fall.normalize();
    DUMMY.position.copy(tip);
    if (fall.dot(UP) < -0.999) DUMMY.quaternion.set(1, 0, 0, 0);
    else DUMMY.quaternion.setFromUnitVectors(UP, fall);
    DUMMY.scale.set(particle.thick, particle.len, particle.thick);
    DUMMY.updateMatrix();
    needles.setMatrixAt(index, DUMMY.matrix);
    COLOR.setHSL(0.09, 0.08, 0.1 + particle.shade * 0.28);
    needles.setColorAt(index, COLOR);
    return { u, v };
  }

  function paint(samples) {
    screens.forEach((screen, index) => {
      const ctx = screen.ctx;
      const { width, height } = screen.canvas;
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(bases[index], 0, 0);
      ctx.globalCompositeOperation = "lighter";
      const station = STATIONS[index];
      for (let i = 0; i < particles.length; i += 1) {
        const particle = particles[i];
        const dist = Math.abs(particle.p - station);
        if (dist > 0.085) continue;
        const sample = samples[i];
        drawSpeck(
          ctx,
          sample.u * width,
          (1 - sample.v) * height,
          Math.max(0.55, 1 - dist / 0.085),
          particle.seed,
        );
      }
      ctx.globalCompositeOperation = "source-over";
      screen.texture.needsUpdate = true;
    });
  }

  function update(dt) {
    time += dt;
    const samples = new Array(particles.length);
    for (let i = 0; i < particles.length; i += 1) {
      const particle = particles[i];
      particle.p -= particle.speed * dt;
      if (particle.p < -0.04) {
        const next = makeParticle(1 + Math.random() * 0.08);
        particles[i] = next;
      }
      samples[i] = place(particles[i], i);
    }
    needles.instanceMatrix.needsUpdate = true;
    if (needles.instanceColor) needles.instanceColor.needsUpdate = true;
    needles.visible = mode === "simulation";
    paint(samples);
  }

  function setMode(next) {
    mode = next === "realism" ? "realism" : "simulation";
    needles.visible = mode === "simulation";
  }

  update(0);
  return { update, setMode, group: needles };
}
