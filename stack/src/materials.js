import * as THREE from "three";

export function createMaterials() {
  const metal = new THREE.MeshStandardMaterial({
    color: 0xa7adb3,
    metalness: 0.82,
    roughness: 0.38,
    envMapIntensity: 0.65,
  });

  const hinge = new THREE.MeshStandardMaterial({
    color: 0x5c636a,
    metalness: 0.9,
    roughness: 0.3,
    envMapIntensity: 0.8,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xf4f7f8,
    metalness: 0,
    roughness: 0.1,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
  });

  function housing() {
    return new THREE.MeshStandardMaterial({
      color: 0x141618,
      roughness: 0.76,
      metalness: 0.06,
    });
  }

  function screen(texture) {
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texture,
      roughness: 0.9,
      metalness: 0,
      emissive: 0xffffff,
      emissiveMap: texture,
      emissiveIntensity: 1,
    });
  }

  return { metal, hinge, glass, housing, screen };
}
