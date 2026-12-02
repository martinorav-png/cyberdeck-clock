import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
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

  const rim = new THREE.DirectionalLight(0xe6efff, 1.8);
  rim.position.set(260, 600, -500);
  rim.target.position.set(0, 220, 0);
  rim.visible = false;
  scene.add(rim, rim.target);

  function setStudio(on) {
    hemi.intensity = on ? 0.18 : 0.72;
    key.intensity = on ? 3.2 : 2.5;
    key.position.set(...(on ? [-420, 780, 500] : [420, 980, 520]));
    fill.intensity = on ? 0.8 : 0.55;
    fill.position.set(...(on ? [500, 400, 200] : [-480, 320, -260]));
    rim.visible = on;
  }

  return { setStudio };
}

export function createEnvironment(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const original = pmrem.fromScene(room, 0.04);
  room.dispose();
  scene.environment = original.texture;
  scene.environmentIntensity = 0.45;
  let studioPromise;

  function loadStudio() {
    if (!studioPromise) {
      studioPromise = new RGBELoader().loadAsync(
        new URL("../assets/studio_small_09_1k.hdr", import.meta.url).href,
      ).then((hdr) => {
        const target = pmrem.fromEquirectangular(hdr);
        hdr.dispose();
        return target;
      }).catch((error) => {
        studioPromise = null;
        throw error;
      });
    }
    return studioPromise;
  }

  async function prepare(mode) {
    const target = mode === "studio" ? await loadStudio() : original;
    return () => {
      scene.environment = target.texture;
      scene.environmentIntensity = mode === "studio" ? 0.65 : 0.45;
      scene.environmentRotation.y = mode === "studio" ? Math.PI / 4 : 0;
    };
  }
  return { prepare };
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
