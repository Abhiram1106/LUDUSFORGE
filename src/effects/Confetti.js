import * as THREE from "three";

export class Confetti {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);
    this.isActive = false;
  }

  trigger(position) {
    if (this.isActive) return;
    this.isActive = true;
    this.particles = [];
    this.particleGroup.clear();

    const confettiCount = 120;
    const colors = [0xff00ff, 0x00ffff, 0xffff00, 0x00ff00, 0xff0080, 0x00ff80];

    for (let i = 0; i < confettiCount; i++) {
      const geo = new THREE.BoxGeometry(
        0.15 + Math.random() * 0.15,
        0.05 + Math.random() * 0.08,
        0.02
      );
      const color = colors[Math.floor(Math.random() * colors.length)];
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.8,
        metalness: 0.6,
        roughness: 0.2
      });
      const mesh = new THREE.Mesh(geo, mat);

      const angle = (Math.PI * 2 * i) / confettiCount;
      const speed = 12 + Math.random() * 15;
      mesh.position.copy(position);
      mesh.position.y += 1.5;

      mesh.userData = {
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          8 + Math.random() * 6,
          Math.sin(angle) * speed
        ),
        angularVelocity: new THREE.Vector3(
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 20
        ),
        lifetime: 3.2,
        age: 0
      };

      this.particleGroup.add(mesh);
      this.particles.push(mesh);
    }
  }

  update(dt) {
    if (!this.isActive || this.particles.length === 0) return;

    const gravity = new THREE.Vector3(0, -9.8, 0);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const mesh = this.particles[i];
      const data = mesh.userData;

      data.age += dt;
      const progress = data.age / data.lifetime;

      if (progress >= 1) {
        this.particleGroup.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      // Apply gravity
      data.velocity.addScaledVector(gravity, dt);
      data.velocity.multiplyScalar(0.98);

      // Update position
      mesh.position.addScaledVector(data.velocity, dt);

      // Update rotation
      const euler = new THREE.Euler();
      euler.x += data.angularVelocity.x * dt;
      euler.y += data.angularVelocity.y * dt;
      euler.z += data.angularVelocity.z * dt;
      mesh.rotation.order = "XYZ";
      mesh.rotation.setFromVector3(euler.toVector3());

      // Fade out near end
      const fade = Math.max(0, 1 - progress * 1.5);
      mesh.material.emissiveIntensity = 0.8 * fade;
      mesh.material.opacity = fade;
    }

    if (this.particles.length === 0) {
      this.isActive = false;
    }
  }

  dispose() {
    this.particleGroup.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
    this.scene.remove(this.particleGroup);
  }
}
