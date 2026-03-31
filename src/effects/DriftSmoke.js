import * as THREE from "three";

const randRange = (a, b) => a + Math.random() * (b - a);

export class DriftSmoke {
  constructor(scene, maxParticles = 420) {
    this.maxParticles = maxParticles;
    this.particles = [];

    this.positions = new Float32Array(maxParticles * 3);
    this.colors = new Float32Array(maxParticles * 3);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.PointsMaterial({
      size: 0.65,
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.NormalBlending
    });

    this.points = new THREE.Points(this.geometry, this.material);
    scene.add(this.points);

    this.spawnAccumulator = 0;
  }

  update(dt, car, telemetry) {
    const speedRatio = Math.min(1, telemetry.speed / 62);
    if (telemetry.driftVisual > 0.15 && telemetry.speed > 7) {
      const spawnRate = 90 + telemetry.driftVisual * 160 + speedRatio * 55;
      this.spawnAccumulator += dt * spawnRate;
      while (this.spawnAccumulator >= 1) {
        this.spawnAccumulator -= 1;
        this.spawn(car, telemetry);
      }
    }

    // Swap-remove dead particles — O(1) removal instead of O(N) splice
    let i = this.particles.length - 1;
    while (i >= 0) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.length -= 1;
      } else {
        p.position.addScaledVector(p.velocity, dt);
        p.velocity.y += 0.65 * dt;
        p.velocity.multiplyScalar(0.985);
      }
      i -= 1;
    }

    this.writeBuffers();
  }

  spawn(car, telemetry) {
    if (this.particles.length >= this.maxParticles) return;

    const forward = car.getForwardVector();
    const side = new THREE.Vector3(forward.z, 0, -forward.x).normalize();
    const rearCenter = car.position.clone().addScaledVector(forward, -1.85).setY(0.28);
    const isLeft = Math.random() > 0.5;
    const wheelPos = rearCenter.addScaledVector(side, isLeft ? 0.78 : -0.78);

    const life = randRange(0.55, 1.15);
    const driftPush = side.clone().multiplyScalar(isLeft ? 1 : -1).multiplyScalar(telemetry.driftVisual * 2.2);
    const velocity = new THREE.Vector3(
      randRange(-0.18, 0.18),
      randRange(0.35, 0.9),
      randRange(-0.18, 0.18)
    );
    velocity.add(driftPush);

    this.particles.push({
      position: wheelPos.clone(),
      velocity,
      life,
      maxLife: life
    });
  }

  writeBuffers() {
    const count = this.particles.length;
    for (let i = 0; i < count; i += 1) {
      const p = this.particles[i];
      const fade = p.life / p.maxLife;
      const idx = i * 3;

      this.positions[idx] = p.position.x;
      this.positions[idx + 1] = p.position.y;
      this.positions[idx + 2] = p.position.z;

      const gray = 0.5 + fade * 0.35;
      this.colors[idx] = gray;
      this.colors[idx + 1] = gray;
      this.colors[idx + 2] = gray + 0.05;
    }

    this.geometry.setDrawRange(0, count);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}
