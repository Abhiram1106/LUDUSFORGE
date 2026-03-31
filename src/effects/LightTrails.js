import * as THREE from "three";

// Scratch vectors — allocated once, reused every frame
const _forward    = new THREE.Vector3();
const _side       = new THREE.Vector3();
const _rearCenter = new THREE.Vector3();
const _leftPos    = new THREE.Vector3();
const _rightPos   = new THREE.Vector3();

const makeTrailLine = (colorHex, maxPoints) => {
  const positions = new Float32Array(maxPoints * 3);
  const geometry  = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setDrawRange(0, maxPoints);
  const material = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const line = new THREE.Line(geometry, material);
  return { line, positions };
};

export class LightTrails {
  constructor(scene, maxPoints = 64) {
    this.maxPoints    = maxPoints;
    this.leftHistory  = [];
    this.rightHistory = [];

    const left  = makeTrailLine(0x00dcff, maxPoints);
    const right = makeTrailLine(0xff4ca8, maxPoints);
    this.left  = left;
    this.right = right;
    scene.add(left.line);
    scene.add(right.line);
  }

  update(car, telemetry) {
    _forward.copy(car.getForwardVector()).normalize();
    _side.set(_forward.z, 0, -_forward.x).normalize();

    _rearCenter.copy(car.position).addScaledVector(_forward, -1.9);
    _rearCenter.y = 0.42;

    _leftPos.copy(_rearCenter).addScaledVector(_side,  0.72);
    _rightPos.copy(_rearCenter).addScaledVector(_side, -0.72);

    // Store cloned points in history (clone only once per frame per trail)
    this.leftHistory.unshift(_leftPos.clone());
    this.rightHistory.unshift(_rightPos.clone());

    if (this.leftHistory.length  > this.maxPoints) this.leftHistory.length  = this.maxPoints;
    if (this.rightHistory.length > this.maxPoints) this.rightHistory.length = this.maxPoints;

    this.writeTrail(this.left.positions,  this.leftHistory);
    this.writeTrail(this.right.positions, this.rightHistory);

    this.left.line.geometry.attributes.position.needsUpdate  = true;
    this.right.line.geometry.attributes.position.needsUpdate = true;

    const intensity = 0.2 + telemetry.driftVisual * 0.62 + (telemetry.boostActive ? 0.35 : 0);
    this.left.line.material.opacity  = intensity;
    this.right.line.material.opacity = intensity;
  }

  writeTrail(buffer, history) {
    const n = history.length;
    for (let i = 0; i < this.maxPoints; i++) {
      const idx = i * 3;
      if (i < n) {
        buffer[idx]     = history[i].x;
        buffer[idx + 1] = history[i].y;
        buffer[idx + 2] = history[i].z;
      } else if (n > 0) {
        buffer[idx]     = history[n - 1].x;
        buffer[idx + 1] = history[n - 1].y;
        buffer[idx + 2] = history[n - 1].z;
      } else {
        buffer[idx] = 0; buffer[idx + 1] = -1000; buffer[idx + 2] = 0;
      }
    }
  }
}
