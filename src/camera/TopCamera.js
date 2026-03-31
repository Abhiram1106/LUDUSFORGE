import * as THREE from "three";

const clamp01 = (value) => Math.max(0, Math.min(1, value));

export class TopCamera {
  constructor(camera) {
    this.camera = camera;
    this.mode = "TOP";
    this.currentPosition = new THREE.Vector3().copy(camera.position);
    this.lookTarget = new THREE.Vector3();
    this.impactShake = 0;
    this.shakeTime = 0;
  }

  onBoostStart() {
    this.impactShake = Math.max(this.impactShake, 0.05);
  }

  onCollision(intensity = 0) {
    this.impactShake = Math.max(this.impactShake, Math.min(0.2, intensity * 0.06));
  }

  syncFromCamera() {
    this.currentPosition.copy(this.camera.position);
  }

  update(dt, car, telemetry) {
    const speedRatio = clamp01((telemetry.speed ?? 0) / 62);
    this.shakeTime += dt;
    const height = 20 + speedRatio * 8;
    const chaseOffset = 0.6 + speedRatio * 3;
    const forward = car.getForwardVector();
    const desired = car.position.clone().addScaledVector(forward, chaseOffset).add(new THREE.Vector3(0, height, 0));
    this.currentPosition.lerp(desired, clamp01(0.12 * 60 * dt));

    const shake = new THREE.Vector3(
      Math.sin(this.shakeTime * 45) * this.impactShake,
      Math.sin(this.shakeTime * 35 + 1) * this.impactShake * 0.8,
      0
    );
    this.camera.position.copy(this.currentPosition).add(shake);
    this.lookTarget.copy(car.position).add(new THREE.Vector3(0, 0.2, 0));
    this.camera.lookAt(this.lookTarget);

    const targetFov = 57 + speedRatio * 7;
    this.camera.fov += (targetFov - this.camera.fov) * clamp01(0.06 * 60 * dt);
    this.camera.updateProjectionMatrix();
    this.impactShake = Math.max(0, this.impactShake - dt * 2.3);
  }
}
