import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);
const unitRod = new THREE.CylinderGeometry(1, 1, 1, 16, 1, false);

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();

function read(v, target) {
  if (v && v.isVector3) return target.copy(v);
  return target.set(v[0], v[1], v[2]);
}

export function placeRod(mesh, start, end, radius) {
  read(start, _a);
  read(end, _b);
  _dir.subVectors(_b, _a);
  const length = _dir.length();
  if (length < 0.05) {
    mesh.visible = false;
    return mesh;
  }
  mesh.visible = true;
  mesh.position.copy(_a).add(_b).multiplyScalar(0.5);
  _dir.multiplyScalar(1 / length);
  mesh.quaternion.setFromUnitVectors(UP, _dir);
  mesh.scale.set(radius, length, radius);
  return mesh;
}

export function createRod(start, end, radius, material) {
  const mesh = new THREE.Mesh(unitRod, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return placeRod(mesh, start, end, radius);
}

export function pointOnPostAtY(post, y) {
  const y0 = post.bottom[1];
  const y1 = post.top[1];
  const span = y1 - y0 || 1;
  const t = THREE.MathUtils.clamp((y - y0) / span, 0, 1);
  return [
    THREE.MathUtils.lerp(post.bottom[0], post.top[0], t),
    THREE.MathUtils.lerp(y0, y1, t),
    THREE.MathUtils.lerp(post.bottom[2], post.top[2], t),
  ];
}
