import * as THREE from "three";

const clamp01 = (value) => Math.max(0, Math.min(1, value));

export class FirstPersonCamera {
  constructor(camera) {
    this.camera = camera;
    this.mode = "FIRST_PERSON";
    this.currentPosition = new THREE.Vector3().copy(camera.position);
    this.lookTarget = new THREE.Vector3();
    this.tempForward = new THREE.Vector3();
    this.tempRight = new THREE.Vector3();
    this.impactShake = 0;
    this.shakeTime = 0;
  }

  onBoostStart() {
    this.impactShake = Math.max(this.impactShake, 0.08);
  }

  onCollision(intensity = 0) {
    this.impactShake = Math.max(this.impactShake, Math.min(0.25, intensity * 0.08));
  }

  syncFromCamera() {
    this.currentPosition.copy(this.camera.position);
  }

  update(dt, car, telemetry) {
    const speedRatio = clamp01((telemetry.speed ?? 0) / 62);
    this.shakeTime += dt;

    this.tempForward.copy(car.getForwardVector()).normalize();
    this.tempRight.set(this.tempForward.z, 0, -this.tempForward.x).normalize();

    const seatPos = car.position
      .clone()
      .addScaledVector(this.tempForward, 1.06)
      .addScaledVector(this.tempRight, 0.02)
      .add(new THREE.Vector3(0, 1.08, 0));
    this.currentPosition.lerp(seatPos, clamp01(0.16 * 60 * dt));

    const lookDistance = 22 + speedRatio * 8;
    this.lookTarget
      .copy(car.position)
      .addScaledVector(this.tempForward, lookDistance)
      .addScaledVector(this.tempRight, THREE.MathUtils.clamp((telemetry.slipAngle ?? 0) * 3.6, -1.5, 1.5))
      .add(new THREE.Vector3(0, 1.12, 0));

    const shakeIntensity = (telemetry.boostActive ? 0.035 : 0.02) + this.impactShake;
    const shake = new THREE.Vector3(
      Math.sin(this.shakeTime * 72) * shakeIntensity,
      Math.sin(this.shakeTime * 51 + 0.8) * shakeIntensity * 0.72,
      0
    );
    this.camera.position.copy(this.currentPosition).add(shake);
    this.camera.lookAt(this.lookTarget);

    const targetFov = 79 + speedRatio * 13 + (telemetry.boostActive ? 2.4 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * clamp01(0.07 * 60 * dt);
    this.camera.updateProjectionMatrix();

    this.impactShake = Math.max(0, this.impactShake - dt * 2.8);
  }
}
