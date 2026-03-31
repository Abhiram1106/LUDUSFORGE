import * as THREE from "three";

export class SpeedLines {
  constructor(camera, count = 240) {
    this.camera = camera;
    this.count = count;
    this.time = 0;

    this.randoms = Array.from({ length: count }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: 0.05 + Math.random() * 0.45,
      depth: 2 + Math.random() * 11,
      speed: 0.8 + Math.random() * 1.8
    }));

    this.positions = new Float32Array(count * 2 * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));

    this.material = new THREE.LineBasicMaterial({
      color: 0x8cf7ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.mesh = new THREE.LineSegments(geometry, this.material);
    this.mesh.position.set(0, 0, -0.8);
    this.camera.add(this.mesh);
  }

  update(dt, speedRatio, boostActive) {
    this.time += dt;
    const visible = Math.max(0, (speedRatio - 0.45) / 0.55);
    this.material.opacity = visible * (boostActive ? 0.95 : 0.72);

    const lengthBase = 0.08 + speedRatio * 0.85 + (boostActive ? 0.45 : 0);

    for (let i = 0; i < this.count; i += 1) {
      const line = this.randoms[i];
      const zAnim = ((this.time * line.speed * (2.8 + speedRatio * 6.5)) + line.depth) % 13;
      const z = -(2 + zAnim);

      const x = Math.cos(line.angle) * line.radius * (1.2 + speedRatio * 1.7);
      const y = Math.sin(line.angle) * line.radius * (0.65 + speedRatio * 1.1);

      const idx = i * 6;
      this.positions[idx] = x;
      this.positions[idx + 1] = y;
      this.positions[idx + 2] = z;

      this.positions[idx + 3] = x;
      this.positions[idx + 4] = y;
      this.positions[idx + 5] = z - lengthBase;
    }

    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}
