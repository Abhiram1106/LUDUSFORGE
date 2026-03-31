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

    this.mesh = this.createMesh(color);
    this.setDifficulty(difficulty);
    this.updateTransform();
  }

  createMesh(color) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.75, 4.0),
      new THREE.MeshStandardMaterial({
        color: 0x111a30,
        emissive: color,
        emissiveIntensity: 1.1,
        roughness: 0.28,
        metalness: 0.18
      })
    );
    body.position.y = 0.36;
    group.add(body);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.5, 1.45),
      new THREE.MeshStandardMaterial({ color: 0xaed9ff, emissive: 0x25466f, emissiveIntensity: 0.4 })
    );
    cabin.position.set(0, 0.86, -0.14);
    group.add(cabin);
    const rearBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color })
    );
    rearBar.position.set(0, 0.32, 1.96);
    group.add(rearBar);
    return group;
  }

  setDifficulty(difficulty) {
    this.difficulty = difficulty;
    this.profile = GAME_CONFIG.ai.profiles[difficulty] ?? GAME_CONFIG.ai.profiles.STREET;
    this.currentSpeed = this.profile.baseSpeed * 0.85;
  }

  reset() {
    this.t = 0.04;
    this.prevT = this.t;
    this.lap = 1;
    this.finished = false;
    this.currentSpeed = this.profile.baseSpeed * 0.85;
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
    const targetSpeed = this.profile.baseSpeed * (1 - curveFactor);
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
