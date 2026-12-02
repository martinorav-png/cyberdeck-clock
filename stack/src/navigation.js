import * as THREE from "three";

// Translate the camera and its orbit target together so switching between
// flying and orbiting never snaps the view back to the model.
export function createNavigation(canvas, controls) {
  const keys = new Set();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const movement = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const rotation = new THREE.Euler(0, 0, 0, "YXZ");
  const codes = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ShiftLeft", "ShiftRight"]);
  let looking = null;
  const lookButton = document.createElement("button");
  lookButton.type = "button";
  lookButton.textContent = "Mouse look";
  Object.assign(lookButton.style, { position: "absolute", left: "16px", bottom: "16px", zIndex: "2" });
  canvas.parentElement.append(lookButton);
  lookButton.addEventListener("click", () => {
    const request = canvas.requestPointerLock();
    if (request?.catch) request.catch(() => { lookButton.textContent = "Use right-drag to look"; });
  });
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvas) {
      stopLooking();
      damping = controls.enableDamping;
      controls.enableDamping = false;
      controls.update();
      controls.enabled = false;
      canvas.focus({ preventScroll: true });
      lookButton.textContent = "Esc to release mouse";
    } else {
      keys.clear();
      controls.enabled = true;
      controls.enableDamping = damping;
      lookButton.textContent = "Mouse look";
    }
  });
  let damping = controls.enableDamping;

  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "3D view. WASD to move, Q/E down/up, Shift to move faster. Right-drag to look, left-drag to orbit, scroll to zoom.");

  function stopLooking() {
    if (looking === null) return;
    const pointerId = looking;
    looking = null;
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    controls.enabled = true;
    controls.enableDamping = damping;
    canvas.style.cursor = "";
  }

  canvas.addEventListener("pointerdown", (event) => {
    canvas.focus({ preventScroll: true });
    if (document.pointerLockElement === canvas) {
      event.stopImmediatePropagation();
      return;
    }
    if (event.button !== 2) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    // Drain any orbit inertia before taking over the orientation.
    damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enabled = false;
    looking = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  }, { capture: true });

  document.addEventListener("pointermove", (event) => {
    if (document.pointerLockElement !== canvas && event.pointerId !== looking) return;
    const camera = controls.object;
    const distance = Math.max(camera.position.distanceTo(controls.target), 1);
    rotation.setFromQuaternion(camera.quaternion, "YXZ");
    rotation.y -= event.movementX * 0.003;
    rotation.x = THREE.MathUtils.clamp(rotation.x - event.movementY * 0.003, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
    rotation.z = 0;
    camera.quaternion.setFromEuler(rotation);
    camera.getWorldDirection(direction);
    controls.target.copy(camera.position).addScaledVector(direction, distance);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (event.pointerId === looking) stopLooking();
  });
  canvas.addEventListener("pointercancel", stopLooking);
  canvas.addEventListener("lostpointercapture", stopLooking);
  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape" && document.pointerLockElement === canvas) {
      document.exitPointerLock();
      return;
    }
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
    if (!codes.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  function clear() {
    keys.clear();
    stopLooking();
  }
  canvas.addEventListener("blur", clear);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clear();
  });

  return {
    update(delta) {
      const camera = controls.object;
      camera.getWorldDirection(forward);
      right.setFromMatrixColumn(camera.matrix, 0).normalize();
      movement.set(0, 0, 0);
      movement.addScaledVector(forward, Number(keys.has("KeyW")) - Number(keys.has("KeyS")));
      movement.addScaledVector(right, Number(keys.has("KeyD")) - Number(keys.has("KeyA")));
      movement.y += Number(keys.has("KeyE")) - Number(keys.has("KeyQ"));
      if (!movement.lengthSq()) return;
      const speed = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 1500 : 500;
      movement.normalize().multiplyScalar(speed * delta);
      camera.position.add(movement);
      controls.target.add(movement);
    },
    reset() {
      clear();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    },
  };
}
