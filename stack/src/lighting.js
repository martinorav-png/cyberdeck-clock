import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function createLighting(scene) {
  const hemi = new THREE.HemisphereLight(0xf7f7f4, 0xb7b7b1, 0.72);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff6ec, 2.5);
  key.position.set(420, 980, 520);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 2.5;
  const shadow = key.shadow.camera;
  shadow.near = 80;
  shadow.far = 2400;
  shadow.left = -620;
  shadow.right = 620;
  shadow.top = 620;
  shadow.bottom = -620;
  key.target.position.set(0, 240, 0);
  scene.add(key, key.target);

  const fill = new THREE.DirectionalLight(0xe7eeef, 0.55);
  fill.position.set(-480, 320, -260);
  scene.add(fill);

  return { hemi, key, fill };
}

export function createEnvironment(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();
}

export function createStage(scene, config) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 2600),
    new THREE.ShadowMaterial({ opacity: 0.28 }),
  );
  ground.name = "GroundShadow";
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.4;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(
    config.grid.size,
    config.grid.divisions,
    0xb3b3ae,
    0xc9c9c4,
  );
  grid.name = "Grid";
  grid.position.y = 0;
  scene.add(grid);

  return { ground, grid };
}
