import * as THREE from "three";

const clamp01 = (value) => Math.max(0, Math.min(1, value));

// Module-level scratch objects — allocated once, reused every frame
const _desiredPos  = new THREE.Vector3();
const _yOffset     = new THREE.Vector3();
const _lookAhead   = new THREE.Vector3();
const _shake       = new THREE.Vector3();

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.mode = "CHASE";
    this.baseOffset = new THREE.Vector3(0, 4.8, -10.5);
    this.currentPosition = new THREE.Vector3().copy(camera.position);
    this.lookTarget = new THREE.Vector3();
    this.tempForward = new THREE.Vector3();
    this.tempRight = new THREE.Vector3();
    this.tempOffset = new THREE.Vector3();
    this.boostKick = 0;
    this.impactShake = 0;
    this.shakeTime = 0;
    this.lastLookAhead = new THREE.Vector3();
  }

  onBoostStart() {
    this.boostKick = 1.9;
    this.impactShake = Math.max(this.impactShake, 0.16);
  }

  onCollision(intensity = 0) {
    this.impactShake = Math.max(this.impactShake, Math.min(0.58, intensity * 0.12));
  }

  syncFromCamera() {
    this.currentPosition.copy(this.camera.position);
  }

  update(dt, car, telemetry) {
    const speedRatio = clamp01((telemetry.speed ?? 0) / 62);
    this.shakeTime += dt;

    this.tempForward.copy(car.getForwardVector()).normalize();
    this.tempRight.set(this.tempForward.z, 0, -this.tempForward.x).normalize();
    const driftOffset = THREE.MathUtils.clamp(-(telemetry.slipAngle ?? 0) * 2.4, -2.2, 2.2);

    this.tempOffset.copy(this.baseOffset);
    this.tempOffset.z -= speedRatio * 3.2 + this.boostKick;
    this.tempOffset.y += speedRatio * 0.45;
    this.tempOffset.addScaledVector(this.tempRight, driftOffset);

    // Build desired position without heap allocations
    _yOffset.set(0, this.tempOffset.y, 0);
    _desiredPos
      .copy(car.position)
      .addScaledVector(this.tempForward, this.tempOffset.z)
      .addScaledVector(this.tempRight, this.tempOffset.x)
      .add(_yOffset);

    this.currentPosition.lerp(_desiredPos, clamp01(0.095 * 60 * dt));

    const steerTilt = THREE.MathUtils.clamp(-(telemetry.steerInput ?? 0) * 0.065, -0.09, 0.09);
    const dynamicLookDistance = 9 + speedRatio * 16;

    // Look-ahead target — reuse scratch
    _lookAhead
      .copy(car.position)
      .addScaledVector(this.tempForward, dynamicLookDistance);
    _lookAhead.y += 1.35;
    this.lastLookAhead.lerp(_lookAhead, clamp01(0.11 * 60 * dt));

    // Camera shake
    const speedShake = Math.max(0, speedRatio - 0.52) * 0.12;
    const boostShake = telemetry.boostActive ? 0.08 : 0;
    const shakeIntensity = speedShake + boostShake + this.impactShake;
    _shake.set(
      Math.sin(this.shakeTime * 62)        * shakeIntensity,
      Math.sin(this.shakeTime * 44 + 1.3)  * shakeIntensity * 0.72,
      Math.sin(this.shakeTime * 28 + 0.7)  * shakeIntensity * 0.42
    );

    this.camera.position.copy(this.currentPosition).add(_shake);
    this.camera.lookAt(this.lastLookAhead);
    this.camera.rotation.z += (steerTilt - this.camera.rotation.z) * clamp01(0.08 * 60 * dt);

    const targetFov = 68 + speedRatio * 17 + (telemetry.boostActive ? 3.5 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * clamp01(0.05 * 60 * dt);
    this.camera.updateProjectionMatrix();

    this.boostKick    = Math.max(0, this.boostKick    - dt * 4.8);
    this.impactShake  = Math.max(0, this.impactShake  - dt * 2.6);
  }
}
