import * as THREE from "three";
import { CAR_VARIANTS } from "./carVariants.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const clamp01 = (value) => clamp(value, 0, 1);
const shortestAngleDelta = (from, to) => {
  let delta = to - from;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
};

export class CarController {
  constructor({ driftSystem }) {
    this.driftSystem = driftSystem;
    this.variant = CAR_VARIANTS.GT;

    this.params = {
      maxForwardSpeed: 85,
      maxReverseSpeed: 20,
      acceleration: 45,
      brakeForce: 120,
      coastDamping: 0.92,
      reverseAcceleration: 35,
      steerSmooth: 0.22,
      wheelBase: 2.65,
      maxSteerLowSpeedDeg: 35,
      maxSteerHighSpeedDeg: 8.5,
      lateralFrictionBase: 14.5,
      headingStability: 3.8,
      throttleRampUp: 1.2,
      throttleRampDown: 3.2,
      shiftDelay: 0.15,
      gearRatios: [3.2, 2.4, 1.8, 1.4, 1.0],
      gearSpeedThresholds: [12, 26, 40, 55],
      dragCoefficient: 0.018,
      downforceFactor: 0.65,
      steerResponseExponent: 1.25
    };
    this.baseParams = { ...this.params };
    this.applyVariantTuning();
    this.surfaceModifiers = {
      gripMul: 1,
      dragMul: 1
    };

    this.group = this.createCarMesh();

    this.position = new THREE.Vector3(0, 0.65, 0);
    this.velocity = new THREE.Vector3();
    this.heading = Math.PI * 0.5;
    this.steerInput = 0;
    this.speed = 0;
    this.slipAngle = 0;
    this.forwardVector = new THREE.Vector3();
    this.throttleState = 0;
    this.currentGear = 1;
    this.engineRpmNorm = 0;
    this.shiftCooldown = 0;
  }

  createCarMesh() {
    const car = new THREE.Group();
    this.shell = this.buildShell();
    this.shell.rotation.y = Math.PI;
    car.add(this.shell);
    return car;
  }

  update(dt, input) {
    const throttle = input.throttle;
    const brake = input.brake;
    const rawSteer = input.steer;
    const targetSteer = Math.sign(rawSteer) * Math.pow(Math.abs(rawSteer), this.params.steerResponseExponent);
    this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);

    if (throttle > 0) {
      this.throttleState = clamp01(this.throttleState + this.params.throttleRampUp * dt);
    } else {
      this.throttleState = clamp01(this.throttleState - this.params.throttleRampDown * dt);
    }

    this.steerInput += (targetSteer - this.steerInput) * clamp01(this.params.steerSmooth * 60 * dt);
    if (Math.abs(targetSteer) < 0.01) {
      this.steerInput *= Math.pow(0.88, 60 * dt);
    }

    const boostMultiplier = this.driftSystem.getBoostMultiplier();
    const maxForwardSpeed = this.params.maxForwardSpeed * boostMultiplier;
    this.updateGearState();

    if (throttle > 0) {
      if (this.speed < 0) this.speed += this.params.brakeForce * dt;
      else {
        const speedRatio = clamp01(Math.abs(this.speed) / maxForwardSpeed);
        const launchFactor = 0.35 + clamp01(Math.abs(this.speed) / 14) * 0.65;
        const gearBoost = this.params.gearRatios[this.currentGear - 1];
        const accelCurve = 1 - Math.pow(speedRatio, 1.35);
        // Boost provides additional acceleration force
        const boostForce = this.driftSystem.boostActive ? 12 : 0;
        const power = (this.params.acceleration + boostForce) * launchFactor * this.throttleState * gearBoost * 0.45;
        this.speed += power * accelCurve * dt;
      }
    } else if (brake > 0) {
      if (this.speed > 0) this.speed -= this.params.brakeForce * dt;
      else this.speed -= this.params.reverseAcceleration * dt;
    } else {
      this.speed *= Math.pow(this.params.coastDamping, 60 * dt);
      if (Math.abs(this.speed) < 0.02) this.speed = 0;
    }
    this.speed = clamp(this.speed, -this.params.maxReverseSpeed, maxForwardSpeed);

    const absSpeed = Math.abs(this.speed);
    const drag = this.params.dragCoefficient * this.surfaceModifiers.dragMul * absSpeed * absSpeed;
    if (this.speed > 0) this.speed = Math.max(0, this.speed - drag * dt);
    else if (this.speed < 0) this.speed = Math.min(0, this.speed + drag * dt * 0.65);

    const speedRatio = clamp01(Math.abs(this.speed) / maxForwardSpeed);
    const aeroDownforce = 1 + speedRatio * this.params.downforceFactor;
    const steerFalloff = Math.pow(speedRatio, 1.45);
    const maxSteerDeg =
      this.params.maxSteerLowSpeedDeg +
      (this.params.maxSteerHighSpeedDeg - this.params.maxSteerLowSpeedDeg) * steerFalloff;
    const steerAngle = THREE.MathUtils.degToRad(maxSteerDeg) * this.steerInput;
    const driftYawBoost = this.driftSystem.isDrifting ? 1.18 : 1;
    const yawRate = -(this.speed / this.params.wheelBase) * Math.tan(steerAngle) * this.driftSystem.grip * driftYawBoost;
    this.heading += yawRate * dt;

    const forward = this.forwardVector.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    const desiredVelocity = forward.multiplyScalar(this.speed);
    this.velocity.lerp(desiredVelocity, clamp01((2.2 + this.driftSystem.grip * 5.3) * dt));

    const forwardAxis = new THREE.Vector2(Math.sin(this.heading), Math.cos(this.heading));
    const vel2 = new THREE.Vector2(this.velocity.x, this.velocity.z);
    const forwardSpeed = vel2.dot(forwardAxis);
    const lateral = vel2.sub(forwardAxis.clone().multiplyScalar(forwardSpeed));
    const lateralDamp = clamp01(
      this.params.lateralFrictionBase *
        this.surfaceModifiers.gripMul *
        this.driftSystem.grip *
        aeroDownforce *
        dt
    );
    lateral.multiplyScalar(1 - lateralDamp);
    const corrected = forwardAxis.multiplyScalar(forwardSpeed).add(lateral);
    this.velocity.set(corrected.x, 0, corrected.y);

    const velocityHeading = Math.atan2(this.velocity.x, this.velocity.z);
    const alignment = shortestAngleDelta(velocityHeading, this.heading);
    const stability = this.driftSystem.isDrifting ? this.params.headingStability * 0.58 : this.params.headingStability;
    this.heading -= alignment * clamp01(stability * this.driftSystem.grip * aeroDownforce * dt);

    this.position.addScaledVector(this.velocity, dt);
    const newVelocityHeading = Math.atan2(this.velocity.x, this.velocity.z);
    this.slipAngle = shortestAngleDelta(this.heading, newVelocityHeading);

    this.group.position.copy(this.position);
    this.group.rotation.y = this.heading;
    this.shell.rotation.z = -this.driftSystem.driftVisual * this.steerInput * 0.08;
    this.shell.rotation.x = clamp(this.speed / maxForwardSpeed, -1, 1) * 0.018;

    const wheelSpin = this.speed * dt * 2.5;
    for (const wheel of this.wheels) wheel.rotation.x += wheelSpin;
    const steerVisual = steerAngle * 0.7;
    this.frontLeftWheel.rotation.y = steerVisual;
    this.frontRightWheel.rotation.y = steerVisual;

    const boostPulse = this.driftSystem.boostActive ? 1 + Math.sin(performance.now() * 0.02) * 0.12 : 0;
    this.rearGlow.material.color.setHex(this.driftSystem.boostActive ? 0x84ffff : 0x00e6ff);
    this.rearGlow.scale.x = 1 + this.driftSystem.driftVisual * 0.3 + boostPulse * 0.22;
    this.rearGlow.scale.y = 1 + this.driftSystem.driftVisual * 0.2 + boostPulse * 0.12;

    this.updateEngineRpm(maxForwardSpeed);

    return {
      speed: Math.abs(this.velocity.length()),
      signedSpeed: this.speed,
      heading: this.heading,
      steerInput: this.steerInput,
      slipAngle: this.slipAngle,
      boostStarted: this.driftSystem.boostStarted,
      boostActive: this.driftSystem.boostActive,
      boostCharge: this.driftSystem.boostCharge,
      driftVisual: this.driftSystem.driftVisual,
      rpmNorm: this.engineRpmNorm,
      gear: this.currentGear,
      throttleState: this.throttleState
    };
  }

  updateGearState() {
    if (this.speed <= 0) {
      this.currentGear = 1;
      return;
    }
    const t = this.params.gearSpeedThresholds;
    if (this.shiftCooldown <= 0 && this.currentGear < 5 && this.speed > t[this.currentGear - 1]) {
      this.currentGear += 1;
      this.shiftCooldown = this.params.shiftDelay;
      return;
    }
    if (this.shiftCooldown <= 0 && this.currentGear > 1 && this.speed < (t[this.currentGear - 2] - 4)) {
      this.currentGear -= 1;
      this.shiftCooldown = this.params.shiftDelay;
    }
  }

  updateEngineRpm(maxForwardSpeed) {
    const gearMin = this.currentGear === 1 ? 0 : this.params.gearSpeedThresholds[this.currentGear - 2];
    const gearMax =
      this.currentGear === 5 ? maxForwardSpeed : this.params.gearSpeedThresholds[this.currentGear - 1];
    const gearBand = Math.max(1, gearMax - gearMin);
    const local = clamp01((this.speed - gearMin) / gearBand);
    this.engineRpmNorm = 0.35 + local * 0.65;
  }

  setTransform(position, heading) {
    this.position.copy(position);
    this.heading = heading;
    this.speed = 0;
    this.velocity.set(0, 0, 0);
    this.slipAngle = 0;
    this.group.position.copy(this.position);
    this.group.rotation.set(0, this.heading, 0);
  }

  setVariant(variantId) {
    const next = CAR_VARIANTS[variantId] ?? CAR_VARIANTS.GT;
    this.variant = next;
    this.applyVariantTuning();

    this.group.remove(this.shell);
    this.shell = this.buildShell();
    this.shell.rotation.y = Math.PI;
    this.group.add(this.shell);
  }

  setSurfaceModifiers(mods = {}) {
    this.surfaceModifiers.gripMul = mods.gripMul ?? 1;
    this.surfaceModifiers.dragMul = mods.dragMul ?? 1;
  }

  applyVariantTuning() {
    const b = this.baseParams;
    this.params.acceleration = b.acceleration * this.variant.accelMul;
    this.params.maxForwardSpeed = b.maxForwardSpeed * this.variant.maxSpeedMul;
    this.params.lateralFrictionBase = b.lateralFrictionBase * this.variant.gripMul;
    this.params.dragCoefficient = b.dragCoefficient * this.variant.dragMul;
  }

  buildShell() {
    const shell = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: this.variant.color,
      emissive: this.variant.emissive,
      emissiveIntensity: 0.3,
      metalness: 0.55,
      roughness: 0.28
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x0d1320,
      emissive: 0x0f2238,
      emissiveIntensity: 0.16,
      metalness: 0.5,
      roughness: 0.38
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.52, 4.25), bodyMat);
    body.position.y = 0.56;
    body.castShadow    = true;
    body.receiveShadow = true;
    shell.add(body);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 1.78), bodyMat);
    hood.position.set(0, 0.72, -1.1);
    shell.add(hood);

    const cockpit = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.5, 1.6),
      new THREE.MeshStandardMaterial({
        color: 0x8cbcff,
        emissive: 0x244874,
        emissiveIntensity: 0.4,
        metalness: 0.15,
        roughness: 0.18
      })
    );
    cockpit.position.set(0, 0.95, 0.2);
    shell.add(cockpit);

    const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.07, 0.42), trimMat);
    frontSplitter.position.set(0, 0.27, -2.18);
    shell.add(frontSplitter);

    const sideSkirtL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 2.45), trimMat);
    sideSkirtL.position.set(-0.98, 0.34, -0.05);
    shell.add(sideSkirtL);
    const sideSkirtR = sideSkirtL.clone();
    sideSkirtR.position.x = 0.98;
    shell.add(sideSkirtR);

    const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.1, 0.48), trimMat);
    rearDiffuser.position.set(0, 0.27, 2.1);
    shell.add(rearDiffuser);

    const spoilerPosts = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), trimMat);
    spoilerPosts.position.set(-0.5, 1.08, 1.84);
    shell.add(spoilerPosts);
    const spoilerPostsR = spoilerPosts.clone();
    spoilerPostsR.position.x = 0.5;
    shell.add(spoilerPostsR);

    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(1.6 * this.variant.wingScale, 0.08, 0.32), trimMat);
    rearWing.position.set(0, 1.24, 1.82);
    shell.add(rearWing);

    const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.2), trimMat);
    mirrorL.position.set(-0.82, 0.92, -0.55);
    shell.add(mirrorL);
    const mirrorR = mirrorL.clone();
    mirrorR.position.x = 0.82;
    shell.add(mirrorR);

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.8, metalness: 0.2 });
    this.wheels = [];
    const wheelPos = [
      [-0.86, 0.35, -1.25],
      [0.86, 0.35, -1.25],
      [-0.86, 0.35, 1.3],
      [0.86, 0.35, 1.3]
    ];
    for (const [x, y, z] of wheelPos) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.z  = Math.PI * 0.5;
      wheel.position.set(x, y, z);
      wheel.castShadow  = true;
      shell.add(wheel);
      this.wheels.push(wheel);
    }
    this.frontLeftWheel = this.wheels[0];
    this.frontRightWheel = this.wheels[1];

    const rearGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.08, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x00e7ff })
    );
    rearGlow.position.set(0, 0.5, 2.05);
    shell.add(rearGlow);
    this.rearGlow = rearGlow;

    return shell;
  }

  getForwardVector() {
    return this.forwardVector.set(Math.sin(this.heading), 0, Math.cos(this.heading)).normalize();
  }
}
