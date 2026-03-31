const clamp01 = (value) => Math.max(0, Math.min(1, value));

export class DriftSystem {
  constructor() {
    this.isDrifting = false;
    this.grip = 1;
    this.boostCharge = 0;
    this.boostActive = false;
    this.boostCooldown = 0;
    this.driftVisual = 0;
    this.boostStarted = false;

    this.params = {
      minBoostToActivate: 25,
      boostDrainPerSecond: 40,
      boostCooldownSeconds: 0.8,
      driftGrip: 0.42,
      normalGrip: 1.0,
      gripDropSpeed: 7.2,
      gripRecoverSpeed: 7.8,
      chargeRate: 0.14
    };
    this.assistLevel = "MED";
    this.assistFactor = 0.3;
  }

  setAssist(level) {
    const map = { OFF: 0, LOW: 0.15, MED: 0.3, HIGH: 0.5 };
    this.assistLevel = level in map ? level : "MED";
    this.assistFactor = map[this.assistLevel];
  }

  update(dt, { driftHeld, boostPressed, speed, slipAngle }) {
    this.boostStarted = false;
    this.isDrifting = driftHeld;
    this.boostCooldown = Math.max(0, this.boostCooldown - dt);

    const assistedDriftGrip = this.params.driftGrip + this.assistFactor * 0.22;
    const assistedRecover = this.params.gripRecoverSpeed + this.assistFactor * 2.8;
    const targetGrip = this.isDrifting ? assistedDriftGrip : this.params.normalGrip;
    const gripResponse = this.isDrifting ? this.params.gripDropSpeed : assistedRecover;
    const gripLerp = clamp01(gripResponse * dt);
    this.grip += (targetGrip - this.grip) * gripLerp;

    const speedFactor = clamp01(speed / 62);
    const slipFactor = clamp01(Math.abs(slipAngle) / 0.65);
    const desiredDriftVisual = this.isDrifting ? (slipFactor * (0.75 - this.assistFactor * 0.15) + speedFactor * 0.2) : 0;
    this.driftVisual += (desiredDriftVisual - this.driftVisual) * clamp01(9 * dt);

    if (!this.boostActive && this.boostCooldown <= 0 && this.isDrifting && speed > 8) {
      const chargeGain = this.params.chargeRate * speed * slipFactor * dt * 35;
      this.boostCharge = Math.min(100, this.boostCharge + chargeGain);
    }

    if (
      boostPressed &&
      !this.boostActive &&
      this.boostCharge >= this.params.minBoostToActivate &&
      this.boostCooldown <= 0
    ) {
      this.boostActive = true;
      this.boostStarted = true;
    }

    if (this.boostActive) {
      this.boostCharge = Math.max(0, this.boostCharge - this.params.boostDrainPerSecond * dt);
      if (this.boostCharge <= 0) {
        this.boostActive = false;
        this.boostCooldown = this.params.boostCooldownSeconds;
      }
    }
  }

  getBoostMultiplier() {
    if (!this.boostActive) return 1.0;
    // Gradual acceleration boost - not instant max speed
    return 1.2 + Math.sin(Date.now() * 0.01) * 0.15;
  }

  reset() {
    this.boostCharge  = 0;
    this.boostActive  = false;
    this.boostCooldown = 0;
    this.boostStarted = false;
    this.isDrifting   = false;
    this.driftVisual  = 0;
    this.grip         = 1;
  }
}
