import * as THREE from "three";

const clamp01 = (value) => Math.max(0, Math.min(1, value));

const SHOTS = [
  { name: "rear", offset: new THREE.Vector3(0, 3.8, -13), look: new THREE.Vector3(0, 1.2, 9), duration: 2.8 },
  { name: "side", offset: new THREE.Vector3(8.5, 2.8, -4.5), look: new THREE.Vector3(-2.2, 1.1, 6), duration: 2.2 },
  { name: "front", offset: new THREE.Vector3(0, 2.6, 11), look: new THREE.Vector3(0, 1.1, -7), duration: 2.4 },
  { name: "high", offset: new THREE.Vector3(-7.6, 8.2, -1.5), look: new THREE.Vector3(1.5, 0.6, 1.5), duration: 2.1 }
];

export class CinematicCamera {
  constructor(camera) {
    this.camera = camera;
    this.mode = "CINEMATIC";
    this.currentPosition = new THREE.Vector3().copy(camera.position);
    this.lookTarget = new THREE.Vector3();
    this.tempForward = new THREE.Vector3();
    this.tempRight = new THREE.Vector3();
    this.shotIndex = 0;
    this.shotTime = 0;
    this.impactShake = 0;
    this.boostHold = 0;
    this.shakeTime = 0;
  }

  onBoostStart() {
    this.boostHold = 0.9;
    this.impactShake = Math.max(this.impactShake, 0.12);
  }

  onCollision(intensity = 0) {
    this.impactShake = Math.max(this.impactShake, Math.min(0.38, intensity * 0.1));
  }

  syncFromCamera() {
    this.currentPosition.copy(this.camera.position);
  }

  update(dt, car, telemetry) {
    const speedRatio = clamp01((telemetry.speed ?? 0) / 62);
    this.shakeTime += dt;
    this.shotTime += dt;
    this.boostHold = Math.max(0, this.boostHold - dt);

    const currentShot = SHOTS[this.shotIndex];
    if (this.shotTime > currentShot.duration || speedRatio > 0.92 || Math.abs(telemetry.slipAngle ?? 0) > 0.42) {
      this.shotTime = 0;
      this.shotIndex = (this.shotIndex + 1) % SHOTS.length;
    }
    const shot = SHOTS[this.shotIndex];

    this.tempForward.copy(car.getForwardVector()).normalize();
    this.tempRight.set(this.tempForward.z, 0, -this.tempForward.x).normalize();

    const desired = car.position
      .clone()
      .addScaledVector(this.tempRight, shot.offset.x)
      .addScaledVector(this.tempForward, shot.offset.z - speedRatio * 2.8)
      .add(new THREE.Vector3(0, shot.offset.y + speedRatio * 0.4, 0));
    this.currentPosition.lerp(desired, clamp01(0.085 * 60 * dt));

    this.lookTarget
      .copy(car.position)
      .addScaledVector(this.tempRight, shot.look.x)
      .addScaledVector(this.tempForward, shot.look.z + speedRatio * 3.4)
      .add(new THREE.Vector3(0, shot.look.y, 0));

    const shakeIntensity = this.impactShake + (this.boostHold > 0 ? 0.06 : 0.02);
    const shake = new THREE.Vector3(
      Math.sin(this.shakeTime * 53) * shakeIntensity,
      Math.sin(this.shakeTime * 37 + 1.2) * shakeIntensity * 0.72,
      Math.sin(this.shakeTime * 24 + 0.6) * shakeIntensity * 0.28
    );

    this.camera.position.copy(this.currentPosition).add(shake);
    this.camera.lookAt(this.lookTarget);

    const targetFov = 72 + speedRatio * 15 + (this.boostHold > 0 ? 4 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * clamp01(0.05 * 60 * dt);
    this.camera.updateProjectionMatrix();

    this.impactShake = Math.max(0, this.impactShake - dt * 2.2);
  }
}
