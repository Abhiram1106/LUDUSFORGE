import { ChaseCamera } from "./ChaseCamera.js";
import { FirstPersonCamera } from "./FirstPersonCamera.js";
import { TopCamera } from "./TopCamera.js";
import { CinematicCamera } from "./CinematicCamera.js";

const CAMERA_MODE_ORDER = ["CHASE", "FIRST_PERSON", "TOP", "CINEMATIC"];

export class CameraRig {
  constructor(camera) {
    this.mode = "CHASE";
    this.cameras = {
      CHASE: new ChaseCamera(camera),
      FIRST_PERSON: new FirstPersonCamera(camera),
      TOP: new TopCamera(camera),
      CINEMATIC: new CinematicCamera(camera)
    };
    this.active = this.cameras[this.mode];
    this.active.syncFromCamera();
  }

  setMode(mode) {
    if (!this.cameras[mode] || mode === this.mode) return;
    this.mode = mode;
    this.active = this.cameras[this.mode];
    this.active.syncFromCamera();
  }

  cycleMode() {
    const idx = CAMERA_MODE_ORDER.indexOf(this.mode);
    const next = CAMERA_MODE_ORDER[(idx + 1) % CAMERA_MODE_ORDER.length];
    this.setMode(next);
    return next;
  }

  setModeByIndex(index) {
    const mode = CAMERA_MODE_ORDER[Math.max(0, Math.min(CAMERA_MODE_ORDER.length - 1, index))];
    this.setMode(mode);
    return mode;
  }

  onBoostStart() {
    Object.values(this.cameras).forEach((cam) => cam.onBoostStart?.());
  }

  onCollision(intensity) {
    Object.values(this.cameras).forEach((cam) => cam.onCollision?.(intensity));
  }

  update(dt, car, telemetry) {
    this.active.update(dt, car, telemetry);
  }
}
