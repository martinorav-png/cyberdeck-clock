import * as THREE from "three";
import { stackLevels } from "./config.js";
import { createRod, pointOnPostAtY } from "./rods.js";

const SIDES = {
  fl: { x: -1, z: 1 },
  fr: { x: 1, z: 1 },
  bl: { x: -1, z: -1 },
  br: { x: 1, z: -1 },
};

// Left and right only. The screens hinge on these faces.
const FACES = [
  { name: "left", a: "fl", b: "bl", normal: [-1, 0, 0] },
  { name: "right", a: "fr", b: "br", normal: [1, 0, 0] },
];

const SIDE_RAILS = [
  ["fl", "bl"],
  ["fr", "br"],
];

function namedGroup(name) {
  const group = new THREE.Group();
  group.name = name;
  return group;
}

function buildPosts(config) {
  const { width, depth } = config.screen;
  const { clearanceX, clearanceZ, posts } = config.frame;
  const yA = config.stack.baseY;
  const halfW = width / 2;
  const halfD = depth / 2;
  const resolved = {};

  for (const [id, def] of Object.entries(posts)) {
    const side = SIDES[id];
    const xA = side.x * (halfW + clearanceX) + def.dx;
    const zA = side.z * (halfD + clearanceZ) + def.dz;
    const yB = def.top;
    const xB = xA + def.leanX;
    const zB = zA + def.leanZ;
    const t0 = (0 - yA) / (yB - yA);
    resolved[id] = {
      id,
      footScale: def.footScale ?? 1,
      bottom: [xA + (xB - xA) * t0, 0, zA + (zB - zA) * t0],
      top: [xB, yB, zB],
    };
  }

  return resolved;
}

function shift(point, normal, amount) {
  return [
    point[0] + normal[0] * amount,
    point[1],
    point[2] + normal[2] * amount,
  ];
}

function addBrace(group, posts, face, idA, yA, idB, yB, radius, outset, material) {
  const a = shift(pointOnPostAtY(posts[idA], yA), face.normal, outset);
  const b = shift(pointOnPostAtY(posts[idB], yB), face.normal, outset);
  group.add(createRod(a, b, radius, material));
}

function addX(group, posts, face, y0, y1, radius, config, material) {
  const stagger = config.frame.braceStagger[face.name] ?? 0;
  const outset = config.frame.braceOutset;
  addBrace(group, posts, face, face.a, y0, face.b, y1 + stagger, radius, outset, material);
  addBrace(group, posts, face, face.b, y0, face.a, y1 - stagger, radius, outset + 7, material);
}

function addOne(group, posts, face, y0, y1, radius, config, material, upward) {
  const stagger = config.frame.braceStagger[face.name] ?? 0;
  const outset = config.frame.braceOutset + 4;
  if (upward) {
    addBrace(group, posts, face, face.a, y0, face.b, y1 + stagger, radius, outset, material);
  } else {
    addBrace(group, posts, face, face.b, y0, face.a, y1 - stagger, radius, outset, material);
  }
}

function addFeet(group, posts, config, material, radius) {
  const { dropFrom, outX, outZ } = config.frame.feet;
  for (const post of Object.values(posts)) {
    const at = pointOnPostAtY(post, dropFrom);
    const sx = Math.sign(at[0]) || 1;
    const sz = Math.sign(at[2]) || 1;
    const scale = post.footScale ?? 1;
    const end = [at[0] + sx * outX * scale, 0, at[2] + sz * outZ * scale];
    group.add(createRod(at, end, radius, material));
  }
}

export function createFrame(config, materials) {
  const posts = buildPosts(config);
  const radius = config.frame.mainDiameter / 2;
  const braceRadius = config.frame.braceDiameter / 2;

  const group = namedGroup("MainFrame");
  const verticals = namedGroup("VerticalSupports");
  const horizontals = namedGroup("HorizontalSupports");
  const bracing = namedGroup("CrossBracing");
  group.add(verticals, horizontals, bracing);

  for (const post of Object.values(posts)) {
    verticals.add(createRod(post.bottom, post.top, radius, materials.metal));
  }
  addFeet(verticals, posts, config, materials.metal, radius);

  const levels = stackLevels(config);
  for (const y of [config.frame.footY, ...levels]) {
    for (const [idA, idB] of SIDE_RAILS) {
      const a = pointOnPostAtY(posts[idA], y);
      const b = pointOnPostAtY(posts[idB], y);
      horizontals.add(createRod(a, b, radius, materials.metal));
    }
  }

  const stations = [config.frame.footY, ...levels];
  for (let bay = 0; bay < stations.length - 1; bay += 1) {
    const y0 = stations[bay];
    const y1 = stations[bay + 1];
    const betweenTrays = bay === 1 || bay === 2;
    for (const face of FACES) {
      if (betweenTrays) addX(bracing, posts, face, y0, y1, braceRadius, config, materials.metal);
      else addOne(bracing, posts, face, y0, y1, braceRadius, config, materials.metal, bay === 0);
    }
  }

  function anchorFor(side, y) {
    const [a, b] = side === "left" ? ["fl", "bl"] : ["fr", "br"];
    const p = pointOnPostAtY(posts[a], y);
    const q = pointOnPostAtY(posts[b], y);
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  }

  return { group, verticals, horizontals, bracing, posts, anchorFor };
}
