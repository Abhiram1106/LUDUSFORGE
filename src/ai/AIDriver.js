import * as THREE from "three";
import { GAME_CONFIG } from "../config/gameConfig.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export class AIDriver {
  constructor(track, { difficulty = "STREET", color = 0xff5da2 } = {}) {
    this.track = track;
    this.t = 0.04;
    this.prevT = this.t;
    this.lap = 1;
    this.totalLaps = 3;
    this.finished = false;
    this.currentSpeed = 0;
    this.crashes = 0;
    this.lastCollisionTime = 0;
    this.collisionCooldown = 0.5; // Cooldown between collision detections
    this.isCrashed = false;
    this.crashRecoveryTime = 0;

    this.mesh = this.createMesh(color);
    this.setDifficulty(difficulty);
    this.updateTransform();
  }

  createMesh(color) {
    const group = new THREE.Group();
    
    // Main body - longer and more realistic proportions
    const bodyGeo = new THREE.BoxGeometry(1.85, 0.71, 4.4);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f1620,
      emissive: color,
      emissiveIntensity: 0.95,
      roughness: 0.32,
      metalness: 0.25,
      flatShading: false
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.42;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    
    // Front bumper - distinct from body
    const bumperFrontGeo = new THREE.BoxGeometry(1.95, 0.32, 0.35);
    const bumperMat = new THREE.MeshStandardMaterial({
      color: 0x1a2538,
      emissive: color,
      emissiveIntensity: 0.7,
      roughness: 0.45,
      metalness: 0.15
    });
    const bumperFront = new THREE.Mesh(bumperFrontGeo, bumperMat);
    bumperFront.position.set(0, 0.36, -2.15);
    group.add(bumperFront);
    
    // Cabin - realistic shape and position
    const cabinGeo = new THREE.BoxGeometry(1.35, 0.58, 1.68);
    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      emissive: 0x3a6ba8,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.08,
      flatShading: false
    });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.set(0, 0.92, -0.22);
    cabin.castShadow = true;
    group.add(cabin);
    
    // Spoiler/rear wing
    const spoilerGeo = new THREE.BoxGeometry(1.5, 0.42, 0.12);
    const spoilerMat = new THREE.MeshStandardMaterial({
      color: 0x0a0f1a,
      emissive: color,
      emissiveIntensity: 0.8,
      roughness: 0.5,
      metalness: 0.2
    });
    const spoiler = new THREE.Mesh(spoilerGeo, spoilerMat);
    spoiler.position.set(0, 0.65, 2.08);
    group.add(spoiler);
    
    // Headlights
    const headlightGeo = new THREE.BoxGeometry(0.35, 0.24, 0.18);
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xffeb3b,
      emissive: 0xffd700,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.6
    });
    const headlightLeft = new THREE.Mesh(headlightGeo, lightMat);
    headlightLeft.position.set(-0.68, 0.52, -2.1);
    group.add(headlightLeft);
    const headlightRight = new THREE.Mesh(headlightGeo, lightMat);
    headlightRight.position.set(0.68, 0.52, -2.1);
    group.add(headlightRight);
    
    // Side reflectors
    const sideReflectorGeo = new THREE.BoxGeometry(0.08, 0.22, 0.28);
    const reflectorMat = new THREE.MeshStandardMaterial({
      color: 0xff6b00,
      emissive: 0xff8c00,
      emissiveIntensity: 0.7,
      roughness: 0.3,
      metalness: 0.4
    });
    const reflectorLeft = new THREE.Mesh(sideReflectorGeo, reflectorMat);
    reflectorLeft.position.set(-0.96, 0.42, 0.4);
    group.add(reflectorLeft);
    const reflectorRight = new THREE.Mesh(sideReflectorGeo, reflectorMat);
    reflectorRight.position.set(0.96, 0.42, 0.4);
    group.add(reflectorRight);
    
    // Taillights
    const taillightGeo = new THREE.BoxGeometry(0.28, 0.28, 0.12);
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xff3333,
      emissive: 0xff0000,
      emissiveIntensity: 0.8,
      roughness: 0.25,
      metalness: 0.4
    });
    const tailLightLeft = new THREE.Mesh(taillightGeo, tailLightMat);
    tailLightLeft.position.set(-0.72, 0.42, 2.15);
    group.add(tailLightLeft);
    const tailLightRight = new THREE.Mesh(taillightGeo, tailLightMat);
    tailLightRight.position.set(0.72, 0.42, 2.15);
    group.add(tailLightRight);
    
    return group;
  }

  setDifficulty(difficulty) {
    this.difficulty = difficulty;
    this.profile = GAME_CONFIG.ai.profiles[difficulty] ?? GAME_CONFIG.ai.profiles.STREET;
    this.currentSpeed = this.profile.baseSpeed * 0.85;
    this.velocity = new THREE.Vector3();
    this.heading = Math.PI * 0.5;
    this.driftCharge = 0;
    this.boostActive = false;
  }

  reset() {
    this.t = 0.04;
    this.prevT = this.t;
    this.lap = 1;
    this.finished = false;
    this.updateTransform();
  }

  setStartLineOffset(offsetDistance = 1.2) {
    // Position AI car slightly behind/offset at the start
    const startT = 0.04 + (offsetDistance / this.track.length);
    this.t = Math.max(0.04, startT);
    this.prevT = this.t;
    this.updateTransform();
  }

  estimateCurvature(t, lookAhead) {
    const t1 = (t + lookAhead) % 1;
    const t2 = (t + lookAhead * 2) % 1;
    const tan1 = this.track.spline.getTangentAt(t1).normalize();
    const tan2 = this.track.spline.getTangentAt(t2).normalize();
    const dot = clamp(tan1.dot(tan2), -1, 1);
    const angle = Math.acos(dot);
    return angle;
  }

  update(dt, lapTarget) {
    if (this.finished) return;
    this.totalLaps = lapTarget;
    this.prevT = this.t;

    const curve = this.estimateCurvature(this.t, this.profile.lookAhead);
    const curveFactor = clamp(curve * this.profile.cornerSlowdown * 3.1, 0, 0.55);
    
    // Build drift charge while cornering hard
    if (curveFactor > 0.35 && this.currentSpeed > 25) {
      this.driftCharge = Math.min(100, this.driftCharge + curveFactor * 45 * dt);
    } else {
      this.driftCharge = Math.max(0, this.driftCharge - 30 * dt);
    }
    
    // Activate boost on tight corners if charged enough
    if (!this.boostActive && this.driftCharge >= 60 && curveFactor > 0.45) {
      this.boostActive = true;
      this.driftCharge = 0;
    }
    
    // Handle crash recovery
    if (this.isCrashed) {
      this.crashRecoveryTime -= dt;
      if (this.crashRecoveryTime <= 0) {
        this.isCrashed = false;
      }
    }

    // Deactivate boost after duration
    if (this.boostActive) {
      this.profile.boostDuration = (this.profile.boostDuration || 0) + dt;
      if (this.profile.boostDuration > 0.8) {
        this.boostActive = false;
        this.profile.boostDuration = 0;
      }
    }
    
    const boostMul = this.boostActive ? 1.35 : 1.0;
    const targetSpeed = this.profile.baseSpeed * boostMul * (1 - curveFactor);
    this.currentSpeed += (targetSpeed - this.currentSpeed) * clamp(this.profile.recovery * dt, 0, 1);

    this.t += (this.currentSpeed / this.track.length) * dt;
    if (this.t >= 1) {
      this.t -= 1;
      this.lap += 1;
      if (this.lap > this.totalLaps) {
        this.lap = this.totalLaps;
        this.finished = true;
      }
    }
    
    this.updateTransform();
  }

  recordCrash() {
    const now = Date.now() / 1000;
    if (now - this.lastCollisionTime < this.collisionCooldown) return; // Ignore rapid collisions
    this.lastCollisionTime = now;
    this.crashes += 1;
    this.isCrashed = true;
    this.crashRecoveryTime = 0.6; // 0.6 second recovery
    this.currentSpeed *= 0.3; // Slow down on crash
  }

  updateTransform() {
    const point = this.track.spline.getPointAt(this.t);
    const tangent = this.track.spline.getTangentAt(this.t).normalize();
    const heading = Math.atan2(tangent.x, tangent.z);
    this.mesh.position.copy(point).setY(point.y + 0.65);
    this.mesh.rotation.set(0, heading, 0);
  }

  getProgressValue() {
    return (this.lap - 1) + this.t;
  }
}
