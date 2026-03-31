export class GameLoop {
  constructor({ fixedDelta = 1 / 120, maxSubSteps = 8 } = {}) {
    this.fixedDelta = fixedDelta;
    this.maxSubSteps = maxSubSteps;
    this.accumulator = 0;
    this.lastTime = 0;
  }

  tick(timeSeconds, step, render) {
    if (this.lastTime === 0) {
      this.lastTime = timeSeconds;
      render(1);
      return;
    }

    let frameDelta = timeSeconds - this.lastTime;
    this.lastTime = timeSeconds;
    frameDelta = Math.min(frameDelta, 0.25);
    this.accumulator += frameDelta;

    let subSteps = 0;
    while (this.accumulator >= this.fixedDelta && subSteps < this.maxSubSteps) {
      step(this.fixedDelta);
      this.accumulator -= this.fixedDelta;
      subSteps += 1;
    }

    const alpha = this.accumulator / this.fixedDelta;
    render(alpha);
  }
}
