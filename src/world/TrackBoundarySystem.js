import * as THREE from "three";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const tmpOffset = new THREE.Vector3();
const tmpNormal = new THREE.Vector3();

export class TrackBoundarySystem {
  constructor(track) {
    this.track = track;
    this.lastIndex = 0;
  }

  enforce(car) {
    let nearest = this.track.getNearestCenterPoint(car.position, this.lastIndex, 220);
    const fallbackThreshold = (this.track.halfWidth + 20) * (this.track.halfWidth + 20);
    if (nearest.distanceSq > fallbackThreshold) {
      nearest = this.track.getNearestCenterPoint(car.position, null, 0);
    }
    this.lastIndex = nearest.index;
    const side = nearest.side;

    tmpOffset.copy(car.position).sub(nearest.point);
    const lateral = tmpOffset.dot(side);
    const maxInside = this.track.halfWidth - 0.55;
    const penetration = Math.abs(lateral) - maxInside;
    const hitWall = penetration > 0;

    let collisionImpact = 0;
    if (hitWall) {
      const clamped = clamp(lateral, -maxInside, maxInside);
      const correction = lateral - clamped;
      car.position.addScaledVector(side, -correction);
    }

    car.position.y = nearest.point.y + 0.65;
    if (hitWall) {
      tmpNormal.copy(side).multiplyScalar(Math.sign(lateral));
      const vn = car.velocity.dot(tmpNormal);
      collisionImpact = Math.max(0, vn);
      if (vn > 0) {
        car.velocity.addScaledVector(tmpNormal, -vn * 1.9);
      }
      // Keep tangent motion so wall hits feel like a scrape, not sticky glue.
      const tangentVx = car.velocity.x - tmpNormal.x * car.velocity.dot(tmpNormal);
      const tangentVz = car.velocity.z - tmpNormal.z * car.velocity.dot(tmpNormal);
      car.velocity.x = tangentVx * 0.985;
      car.velocity.z = tangentVz * 0.985;
      car.speed *= Math.max(0.9, 1 - penetration * 0.08);
    }
    car.group.position.copy(car.position);
    return {
      hitWall,
      impact: collisionImpact
    };
  }

  reset() {
    this.lastIndex = 0;
  }
}
