export class RaceSession {
  constructor({ lapCount = 3 } = {}) {
    this.lapCount = lapCount;
    this.elapsed = 0;
    this.isRunning = false;
    this.currentLap = 1;
  }

  start() {
    this.elapsed = 0;
    this.currentLap = 1;
    this.isRunning = true;
  }

  pause() {
    this.isRunning = false;
  }

  resume() {
    this.isRunning = true;
  }

  reset() {
    this.start();
  }

  setLapCount(count) {
    this.lapCount = Math.max(1, count);
  }

  update(dt) {
    if (!this.isRunning) return;
    this.elapsed += dt;
  }
}
