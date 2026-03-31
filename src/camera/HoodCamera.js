import * as THREE from "three";

const clamp01 = (value) => Math.max(0, Math.min(1, value));

export class HoodCamera {
  constructor(camera) {
    this.camera = camera;
    this.position = new THREE.Vector3();
    this.target = new THREE.Vector3();
  }

  update(dt, car, telemetry) {
    const forward = car.getForwardVector();
    this.position.copy(car.position).addScaledVector(forward, 1.05).add(new THREE.Vector3(0, 1.02, 0));
    this.target.copy(car.position).addScaledVector(forward, 20).add(new THREE.Vector3(0, 1.05, 0));

    this.camera.position.lerp(this.position, clamp01(0.18 * 60 * dt));
    this.camera.lookAt(this.target);

    const speedRatio = clamp01(telemetry.speed / 62);
    const targetFov = 78 + speedRatio * 17 + (telemetry.boostActive ? 2.5 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * clamp01(0.06 * 60 * dt);
    this.camera.updateProjectionMatrix();
  }
}
