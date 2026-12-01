import * as THREE from "three";
import { stackLevels } from "./config.js";
import { createRod, placeRod } from "./rods.js";

const AXIS_Z = new THREE.Vector3(0, 0, 1);

function namedGroup(name) {
  const group = new THREE.Group();
  group.name = name;
  return group;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// The canvas has the same pixel size as the real panel.
function makeScreenTexture({ width: w, height: h }) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#0b0e12";
  ctx.fillRect(0, 0, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, canvas, ctx };
}

function createDisplay(config, materials, level, index, y, anchorFor) {
  const { width, depth, thickness, bezel, pixels, lip } = config.screen;
  const halfW = width / 2;
  const activeW = width - bezel * 2;
  const activeD = depth - bezel * 2;
  const pinRadius = config.frame.pinDiameter / 2;
  const linkRadius = config.frame.linkDiameter / 2;

  const platform = namedGroup("DisplayPlatform");
  platform.position.y = y;
  platform.name = `DisplayPlatform-${level.id}`;

  const pivot = namedGroup("PivotMechanism");
  const pitch = namedGroup("Pitch");
  const housingGroup = namedGroup("DisplayHousing");
  platform.add(pivot);
  pivot.add(pitch);
  pitch.add(housingGroup);

  const housingMat = materials.housing();
  const housing = new THREE.Mesh(new THREE.BoxGeometry(width, thickness, depth), housingMat);
  housing.name = "Bezel";
  housing.castShadow = true;
  housing.receiveShadow = true;
  housingGroup.add(housing);

  const lipMesh = new THREE.Mesh(
    new THREE.BoxGeometry(lip.width, lip.thickness, lip.depth),
    housingMat,
  );
  lipMesh.name = "DriverLip";
  lipMesh.castShadow = true;
  lipMesh.position.set(0, -thickness / 2 + lip.thickness / 2, -depth / 2 - lip.depth / 2 + 2);
  housingGroup.add(lipMesh);

  const screen = makeScreenTexture(pixels);
  const texture = screen.texture;
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(activeW, activeD), materials.screen(texture));
  surface.name = "ScreenSurface";
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = thickness / 2 + 0.35;
  surface.receiveShadow = true;
  housingGroup.add(surface);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(activeW, 0.7, activeD), materials.glass);
  glass.name = "Glass";
  glass.position.y = thickness / 2 + 1.15;
  housingGroup.add(glass);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(housing.geometry),
    new THREE.LineBasicMaterial({ color: 0xfff6e8, toneMapped: false }),
  );
  edges.name = "Selection";
  edges.visible = false;
  edges.scale.set(1.012, 1.2, 1.018);
  edges.raycast = () => {};
  housing.add(edges);

  // The hinge is kept as small as it can be, so each screen sits right at the
  // side rails: a short pin, a small ring round it, and a little bracket that
  // grips the rail. Millimetres out from the screen's side edge:
  //   pin -2..+6 (its inner end sits in the bezel), ring at +3, bracket +3..+9,
  //   then a short stub from +9 into the rail.
  const pinGeo = new THREE.CylinderGeometry(pinRadius, pinRadius, config.frame.pinLength, 16);
  const pinCenter = halfW + 2;
  for (const side of [-1, 1]) {
    const pin = new THREE.Mesh(pinGeo, materials.hinge);
    pin.rotation.z = Math.PI / 2;
    pin.position.x = side * pinCenter;
    pin.castShadow = true;
    pin.name = "HingePin";
    housingGroup.add(pin);
  }

  const bearingGeo = new THREE.TorusGeometry(2.4, 0.8, 10, 18);
  const lugGeo = new THREE.BoxGeometry(6, 6, 5);
  const bearingX = halfW + 3;
  const lugX = halfW + 6;
  const armStartX = halfW + 9;

  for (const side of [-1, 1]) {
    const bearing = new THREE.Mesh(bearingGeo, materials.hinge);
    bearing.rotation.y = Math.PI / 2;
    bearing.position.x = side * bearingX;
    bearing.name = "Bearing";
    pivot.add(bearing);

    const lug = new THREE.Mesh(lugGeo, materials.hinge);
    lug.position.x = side * lugX;
    lug.castShadow = true;
    lug.name = "MountingBracket";
    pivot.add(lug);
  }

  const leftArm = createRod([-armStartX, 0, 0], anchorLocal(anchorFor, "left", y), linkRadius, materials.metal);
  const rightArm = createRod([armStartX, 0, 0], anchorLocal(anchorFor, "right", y), linkRadius, materials.metal);
  leftArm.name = "MountingArm";
  rightArm.name = "MountingArm";
  platform.add(leftArm, rightArm);

  const api = {
    index,
    id: level.id,
    title: level.title,
    place: level.place,
    pitch: 0,
    roll: 0,
    texture,
    canvas: screen.canvas,
    ctx: screen.ctx,
    surface,
    activeWidth: activeW,
    activeDepth: activeD,
    setPitch(degrees) {
      api.pitch = clamp(degrees, config.pivot.pitch.min, config.pivot.pitch.max);
      apply();
    },
    setRoll(degrees) {
      api.roll = clamp(degrees, config.pivot.roll.min, config.pivot.roll.max);
      apply();
    },
    reset() {
      api.pitch = config.pivot.pitch.rest;
      api.roll = 0;
      apply();
    },
    setSelected(on) {
      edges.visible = on;
    },
  };

  function apply() {
    pivot.rotation.z = THREE.MathUtils.degToRad(api.roll);
    pitch.rotation.x = THREE.MathUtils.degToRad(api.pitch);
    updateArms();
  }

  function rolled(x) {
    return new THREE.Vector3(x, 0, 0).applyAxisAngle(AXIS_Z, pivot.rotation.z);
  }

  function updateArms() {
    const left = rolled(-armStartX);
    const right = rolled(armStartX);
    placeRod(leftArm, [left.x, left.y, left.z], anchorLocal(anchorFor, "left", y), linkRadius);
    placeRod(rightArm, [right.x, right.y, right.z], anchorLocal(anchorFor, "right", y), linkRadius);
  }

  api.reset(); // start in the rest position

  const pickables = [housing, surface, glass, lipMesh];
  for (const mesh of pickables) mesh.userData.displayIndex = index;

  return { platform, api, pickables };
}

function anchorLocal(anchorFor, side, y) {
  const world = anchorFor(side, y);
  return [world[0], world[1] - y, world[2]];
}

export function createDisplays(config, materials, anchorFor) {
  const group = namedGroup("Displays");
  const levels = stackLevels(config);
  const displays = [];
  const pickables = [];

  config.stack.levels.forEach((level, index) => {
    const built = createDisplay(config, materials, level, index, levels[index], anchorFor);
    group.add(built.platform);
    displays.push(built.api);
    pickables.push(...built.pickables);
  });

  return { group, displays, pickables };
}
