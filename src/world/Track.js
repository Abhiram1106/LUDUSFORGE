import * as THREE from "three";
import { TRACK_PROFILES } from "./trackProfiles.js";

const WORLD_UP = new THREE.Vector3(0, 1, 0);

const circleDistance = (a, b, max) => {
  const d = Math.abs(a - b);
  return Math.min(d, max - d);
};

const makeRibbon = (lineA, lineB, yOffset = 0) => {
  const positions = [];
  const indices = [];
  for (let i = 0; i < lineA.length; i += 1) {
    const a = lineA[i];
    const b = lineB[i];
    positions.push(a.x, a.y + yOffset, a.z);
    positions.push(b.x, b.y + yOffset, b.z);
  }
  for (let i = 0; i < lineA.length - 1; i += 1) {
    const p = i * 2;
    indices.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
};

export class Track {
  constructor(scene, profileId = "DOWNTOWN_LOOP") {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.loadProfile(profileId);
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    });
  }

  loadProfile(profileId) {
    this.profile = TRACK_PROFILES[profileId] ?? TRACK_PROFILES.DOWNTOWN_LOOP;
    this.quality = this.profile.quality ?? {};
    this.id = this.profile.id;
    this.name = this.profile.name;
    this.width = this.profile.width;
    this.halfWidth = this.width * 0.5;
    this.samples = this.quality.samples ?? 1100;
    this.placedProps = [];
    const smoothPoints = this.buildSmoothedPoints(this.profile.points, this.quality.smoothIterations ?? 1);
    this.spline = new THREE.CatmullRomCurve3(smoothPoints, true, "centripetal");
    this.length = this.spline.getLength();

    this.group.clear();
    this.buildBaseData();
    this.buildRoad();
    this.buildKerbs();
    this.buildCenterLine();
    this.buildStartFinishLines();
    this.buildWalls();
    this.buildCheckpointMarkers();
    this.buildTrackArchitecture();
    this.buildTracksideProps();
  }

  buildSmoothedPoints(points, iterations = 1) {
    let current = points.map((p) => p.clone());
    for (let iter = 0; iter < iterations; iter += 1) {
      const next = [];
      const n = current.length;
      for (let i = 0; i < n; i += 1) {
        const a = current[i];
        const b = current[(i + 1) % n];
        const q = new THREE.Vector3(
          0.75 * a.x + 0.25 * b.x,
          0.75 * a.y + 0.25 * b.y,
          0.75 * a.z + 0.25 * b.z
        );
        const r = new THREE.Vector3(
          0.25 * a.x + 0.75 * b.x,
          0.25 * a.y + 0.75 * b.y,
          0.25 * a.z + 0.75 * b.z
        );
        next.push(q, r);
      }
      current = next;
    }
    return current;
  }

  buildBaseData() {
    this.leftEdge = [];
    this.rightEdge = [];
    this.leftOuter = [];
    this.rightOuter = [];
    this.centerline = [];
    this.tangents = [];
    this.sides = [];

    const point = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();

    for (let i = 0; i <= this.samples; i += 1) {
      const t = i / this.samples;
      this.spline.getPointAt(t, point);
      this.spline.getTangentAt(t, tangent).normalize();
      side.crossVectors(WORLD_UP, tangent).normalize();

      const camber = Math.sin(t * Math.PI * 16) * (this.quality.camberAmplitude ?? 0.16);
      const left = point.clone().addScaledVector(side, this.halfWidth).setY(point.y + camber);
      const right = point.clone().addScaledVector(side, -this.halfWidth).setY(point.y - camber);
      const leftOuter = left.clone().addScaledVector(side, 1.9);
      const rightOuter = right.clone().addScaledVector(side, -1.9);

      this.leftEdge.push(left);
      this.rightEdge.push(right);
      this.leftOuter.push(leftOuter);
      this.rightOuter.push(rightOuter);
      this.centerline.push(point.clone());
      this.tangents.push(tangent.clone());
      this.sides.push(side.clone());
    }
  }

  buildRoad() {
    const roadGeo = makeRibbon(this.leftEdge, this.rightEdge);
    this.roadMat = new THREE.MeshStandardMaterial({
      color: this.profile.palette.road,
      emissive: this.profile.palette.roadEmissive,
      emissiveIntensity: 0.72,
      roughness: 0.56,
      metalness: 0.1
    });
    const roadMesh = new THREE.Mesh(roadGeo, this.roadMat);
    roadMesh.receiveShadow = true;
    roadMesh.castShadow = false;
    roadMesh.frustumCulled = false;
    this.group.add(roadMesh);
  }

  buildKerbs() {
    const leftInner = [];
    const leftOuter = [];
    const rightInner = [];
    const rightOuter = [];

    for (let i = 0; i < this.centerline.length; i += 1) {
      const side = this.sides[i];
      leftInner.push(this.leftEdge[i].clone().addScaledVector(side, 0.05));
      leftOuter.push(this.leftEdge[i].clone().addScaledVector(side, 0.95));
      rightInner.push(this.rightEdge[i].clone().addScaledVector(side, -0.05));
      rightOuter.push(this.rightEdge[i].clone().addScaledVector(side, -0.95));
    }

    const leftKerb = new THREE.Mesh(
      makeRibbon(leftInner, leftOuter, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0xdc5146,
        emissive: 0x9a3124,
        emissiveIntensity: 0.55,
        roughness: 0.45,
        metalness: 0.1
      })
    );
    leftKerb.frustumCulled = false;
    const rightKerb = new THREE.Mesh(
      makeRibbon(rightOuter, rightInner, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0xeef5ff,
        emissive: 0x61759f,
        emissiveIntensity: 0.25,
        roughness: 0.45,
        metalness: 0.1
      })
    );
    rightKerb.frustumCulled = false;
    this.group.add(leftKerb);
    this.group.add(rightKerb);
  }

  buildCenterLine() {
    const dashGeo = new THREE.BoxGeometry(0.17, 0.03, 2.2);
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0xeff6ff, emissive: 0x6c89b9, emissiveIntensity: 0.35
    });

    // Count dashes first so InstancedMesh has exact capacity
    const indices = [];
    for (let i = 0; i < this.centerline.length; i += 24) indices.push(i);

    const instMesh = new THREE.InstancedMesh(dashGeo, dashMat, indices.length);
    instMesh.receiveShadow = true;
    instMesh.frustumCulled = false;

    const mtx  = new THREE.Matrix4();
    const pos  = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl  = new THREE.Vector3(1, 1, 1);

    for (let d = 0; d < indices.length; d++) {
      const i = indices[d];
      const point   = this.centerline[i];
      const heading = Math.atan2(this.tangents[i].x, this.tangents[i].z);
      pos.copy(point).setY(point.y + 0.03);
      quat.setFromAxisAngle(WORLD_UP, heading);
      mtx.compose(pos, quat, scl);
      instMesh.setMatrixAt(d, mtx);
    }

    instMesh.instanceMatrix.needsUpdate = true;
    this.group.add(instMesh);
  }

  buildStartFinishLines() {
    // START LINE (at index 0)
    const startIdx = 0;
    const startPoint = this.centerline[startIdx];
    const startTangent = this.tangents[startIdx];
    const startSide = this.sides[startIdx];
    const startHeading = Math.atan2(startTangent.x, startTangent.z);

    const startLineGeo = new THREE.BoxGeometry(this.width + 2.2, 0.08, 0.35);
    const startLineMat = new THREE.MeshStandardMaterial({
      color: 0x00ff00,
      emissive: 0x00ff00,
      emissiveIntensity: 1.4,
      roughness: 0.1,
      metalness: 0.8
    });
    const startLine = new THREE.Mesh(startLineGeo, startLineMat);
    startLine.position.copy(startPoint).setY(startPoint.y + 0.05);
    startLine.rotation.y = startHeading;
    this.group.add(startLine);

    // FINISH LINE (at index ~90% around the track)
    const finishIdx = Math.floor(this.samples * 0.88);
    const finishPoint = this.centerline[finishIdx];
    const finishTangent = this.tangents[finishIdx];
    const finishHeading = Math.atan2(finishTangent.x, finishTangent.z);

    const finishLineGeo = new THREE.BoxGeometry(this.width + 2.2, 0.08, 0.35);
    const finishLineMat = new THREE.MeshStandardMaterial({
      color: 0xff0000,
      emissive: 0xff0000,
      emissiveIntensity: 1.4,
      roughness: 0.1,
      metalness: 0.8
    });
    const finishLine = new THREE.Mesh(finishLineGeo, finishLineMat);
    finishLine.position.copy(finishPoint).setY(finishPoint.y + 0.05);
    finishLine.rotation.y = finishHeading;
    this.group.add(finishLine);
  }

  buildWalls() {
    const wallHeight = 2.2;
    const leftTop = this.leftOuter.map((p) => p.clone().setY(p.y + wallHeight));
    const rightTop = this.rightOuter.map((p) => p.clone().setY(p.y + wallHeight));

    const leftWallGeo = makeRibbon(this.leftOuter, leftTop);
    const rightWallGeo = makeRibbon(rightTop, this.rightOuter);

    this.wallBaseMat = new THREE.MeshStandardMaterial({
      color: 0x2a3348,
      emissive: 0x1a273d,
      emissiveIntensity: 0.3,
      roughness: 0.35,
      metalness: 0.32,
      side: THREE.DoubleSide
    });
    const leftWallMesh = new THREE.Mesh(leftWallGeo, this.wallBaseMat);
    leftWallMesh.frustumCulled = false;
    this.group.add(leftWallMesh);
    const rightWallMesh = new THREE.Mesh(rightWallGeo, this.wallBaseMat.clone());
    rightWallMesh.frustumCulled = false;
    this.group.add(rightWallMesh);

    // Neon guard strips on both sides with wrap-around for continuity
    const stripH = 0.2;
    const leftStripA = this.leftOuter.map((p) => p.clone().setY(p.y + 1.3));
    const leftStripB = this.leftOuter.map((p) => p.clone().setY(p.y + 1.3 + stripH));
    const rightStripA = this.rightOuter.map((p) => p.clone().setY(p.y + 1.3));
    const rightStripB = this.rightOuter.map((p) => p.clone().setY(p.y + 1.3 + stripH));

    // Add wrap-around point for continuity
    leftStripA.push(leftStripA[0].clone());
    leftStripB.push(leftStripB[0].clone());
    rightStripA.push(rightStripA[0].clone());
    rightStripB.push(rightStripB[0].clone());

    const leftStrip = new THREE.Mesh(
      makeRibbon(leftStripA, leftStripB),
      new THREE.MeshStandardMaterial({
        color: this.profile.palette.leftBarrier,
        emissive: this.profile.palette.leftBarrier,
        emissiveIntensity: 1.2,
        roughness: 0.25,
        metalness: 0.15,
        side: THREE.DoubleSide
      })
    );
    const rightStrip = new THREE.Mesh(
      makeRibbon(rightStripB, rightStripA),
      new THREE.MeshStandardMaterial({
        color: this.profile.palette.rightBarrier,
        emissive: this.profile.palette.rightBarrier,
        emissiveIntensity: 1.2,
        roughness: 0.25,
        metalness: 0.15,
        side: THREE.DoubleSide
      })
    );
    this.group.add(leftStrip);
    this.group.add(rightStrip);
  }

  buildCheckpointMarkers() {
    this.checkpointIndices = [0.2, 0.4, 0.6, 0.8].map((t) => Math.floor(t * this.samples));
    const gateGeo = new THREE.BoxGeometry(this.width + 1.8, 0.2, 0.2);
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x89eaff, emissive: 0x4bcfff, emissiveIntensity: 0.9 });
    for (const idx of this.checkpointIndices) {
      const p = this.centerline[idx];
      const heading = Math.atan2(this.tangents[idx].x, this.tangents[idx].z);
      const gate = new THREE.Mesh(gateGeo, gateMat);
      gate.position.copy(p).setY(p.y + 2.6);
      gate.rotation.y = heading;
      this.group.add(gate);
    }
  }

  buildTrackArchitecture() {
    const archMat = new THREE.MeshStandardMaterial({ color: 0x20293a, emissive: 0x5f77b9, emissiveIntensity: 0.55 });
    const beamGeo = new THREE.BoxGeometry(this.width + 6, 0.42, 0.65);
    const legGeo = new THREE.BoxGeometry(0.5, 4.6, 0.7);
    for (let i = 0; i < this.centerline.length; i += 130) {
      const p = this.centerline[i];
      const heading = Math.atan2(this.tangents[i].x, this.tangents[i].z);
      const side = this.sides[i];

      if (!this.isPlacementFree(p, this.halfWidth + 4, 14)) {
        continue;
      }

      const beam = new THREE.Mesh(beamGeo, archMat);
      beam.position.copy(p).setY(p.y + 4.3);
      beam.rotation.y = heading;
      this.group.add(beam);

      const l = new THREE.Mesh(legGeo, archMat);
      l.position.copy(p).addScaledVector(side, this.halfWidth + 1.6).setY(p.y + 2.2);
      l.rotation.y = heading;
      this.group.add(l);

      const r = new THREE.Mesh(legGeo, archMat);
      r.position.copy(p).addScaledVector(side, -(this.halfWidth + 1.6)).setY(p.y + 2.2);
      r.rotation.y = heading;
      this.group.add(r);

      this.placedProps.push(p.clone());
    }
  }

  buildTracksideProps() {
    const standGeo = new THREE.BoxGeometry(14, 5, 8);
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e2432, emissive: 0x213764, emissiveIntensity: 0.38 });
    const lightPoleGeo = new THREE.CylinderGeometry(0.16, 0.2, 6, 7);
    const lightPoleMat = new THREE.MeshStandardMaterial({ color: 0x4c5b72, emissive: 0x1f2d46, emissiveIntensity: 0.3 });
    const lampGeo = new THREE.SphereGeometry(0.34, 10, 10);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0x7eeeff });

    for (let i = 0; i < this.centerline.length; i += 75) {
      const p = this.centerline[i];
      const side = this.sides[i];
      const heading = Math.atan2(this.tangents[i].x, this.tangents[i].z);
      const minClearance = this.halfWidth + 16;

      const leftPos = p.clone().addScaledVector(side, this.halfWidth + 15).setY(p.y + 2.6);
      if (this.isPlacementFree(leftPos, minClearance, 12)) {
        const stand = new THREE.Mesh(standGeo, standMat);
        stand.position.copy(leftPos);
        stand.rotation.y = heading + Math.PI * 0.35;
        this.group.add(stand);
        this.placedProps.push(leftPos.clone());
      }

      const rightPos = p.clone().addScaledVector(side, -(this.halfWidth + 15)).setY(p.y + 2.6);
      if (this.isPlacementFree(rightPos, minClearance, 12)) {
        const stand2 = new THREE.Mesh(standGeo, standMat);
        stand2.position.copy(rightPos);
        stand2.rotation.y = heading - Math.PI * 0.35;
        this.group.add(stand2);
        this.placedProps.push(rightPos.clone());
      }
    }

    for (let i = 0; i < this.centerline.length; i += 40) {
      const p = this.centerline[i];
      const side = this.sides[i];
      const minClearance = this.halfWidth + 10;

      const lPolePos = p.clone().addScaledVector(side, this.halfWidth + 7.2).setY(p.y + 3);
      if (this.isPlacementFree(lPolePos, minClearance, 7)) {
        const lPole = new THREE.Mesh(lightPoleGeo, lightPoleMat);
        lPole.position.copy(lPolePos);
        this.group.add(lPole);
        const lLamp = new THREE.Mesh(lampGeo, lampMat);
        lLamp.position.copy(lPole.position).setY(lPole.position.y + 3);
        this.group.add(lLamp);
        this.placedProps.push(lPolePos.clone());
      }

      const rPolePos = p.clone().addScaledVector(side, -(this.halfWidth + 7.2)).setY(p.y + 3);
      if (this.isPlacementFree(rPolePos, minClearance, 7)) {
        const rPole = new THREE.Mesh(lightPoleGeo, lightPoleMat);
        rPole.position.copy(rPolePos);
        this.group.add(rPole);
        const rLamp = new THREE.Mesh(lampGeo, lampMat);
        rLamp.position.copy(rPole.position).setY(rPole.position.y + 3);
        this.group.add(rLamp);
        this.placedProps.push(rPolePos.clone());
      }
    }
  }

  isTracksideSafe(candidatePos, minClearance) {
    const clearSq = minClearance * minClearance;
    for (let i = 0; i < this.centerline.length; i += 10) {
      const c = this.centerline[i];
      const dx = candidatePos.x - c.x;
      const dz = candidatePos.z - c.z;
      if (dx * dx + dz * dz < clearSq) return false;
    }
    return true;
  }

  isPropSafe(candidatePos, minPropDistance) {
    const sq = minPropDistance * minPropDistance;
    for (let i = 0; i < this.placedProps.length; i += 1) {
      const p = this.placedProps[i];
      const dx = p.x - candidatePos.x;
      const dz = p.z - candidatePos.z;
      if (dx * dx + dz * dz < sq) return false;
    }
    return true;
  }

  isPlacementFree(candidatePos, minTrackClearance, minPropDistance) {
    return this.isTracksideSafe(candidatePos, minTrackClearance) && this.isPropSafe(candidatePos, minPropDistance);
  }

  getCheckpointIndices() {
    return this.checkpointIndices;
  }

  isNearCheckpoint(index, checkpointIndex, radius = 22) {
    return circleDistance(index, checkpointIndex, this.samples) <= radius;
  }

  getSpawnTransform() {
    const point = this.spline.getPointAt(0);
    const tangent = this.spline.getTangentAt(0).normalize();
    const heading = Math.atan2(tangent.x, tangent.z);
    return { point, heading };
  }

  getNearestCenterPoint(position, hintIndex = null, window = 180) {
    let bestIndex = 0;
    let bestDistanceSq = Infinity;
    const len = this.centerline.length;

    if (typeof hintIndex === "number") {
      const base = ((hintIndex % len) + len) % len;
      for (let d = -window; d <= window; d += 1) {
        const i = (base + d + len) % len;
        const center = this.centerline[i];
        const dx = position.x - center.x;
        const dz = position.z - center.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < bestDistanceSq) {
          bestDistanceSq = distSq;
          bestIndex = i;
        }
      }
    } else {
      for (let i = 0; i < this.centerline.length; i += 1) {
        const center = this.centerline[i];
        const dx = position.x - center.x;
        const dz = position.z - center.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < bestDistanceSq) {
          bestDistanceSq = distSq;
          bestIndex = i;
        }
      }
    }

    return {
      point: this.centerline[bestIndex],
      tangent: this.tangents[bestIndex],
      side: this.sides[bestIndex],
      index: bestIndex,
      distanceSq: bestDistanceSq
    };
  }

  applyEnvironmentModifiers(mods = {}) {
    const wetness = mods.roadWetness ?? 0;
    if (this.roadMat) {
      this.roadMat.metalness = 0.1 + wetness * 0.55;
      this.roadMat.roughness = 0.58 - wetness * 0.42;
      this.roadMat.emissiveIntensity = 0.72 + wetness * 0.35;
    }
    if (this.wallBaseMat) {
      this.wallBaseMat.metalness = 0.32 + wetness * 0.26;
      this.wallBaseMat.roughness = 0.35 - wetness * 0.12;
    }
  }
}
