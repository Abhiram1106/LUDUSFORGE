export class ProgressTracker {
  constructor(track, totalLaps) {
    this.track = track;
    this.totalLaps = totalLaps;
    this.reset();
  }

  reset() {
    this.currentLap = 1;
    this.progress = 0;
    this.lastIndex = 0;
    this.finished = false;
    this.justFinished = false;
    this.bestProgressValue = 0;
    this.checkpointIndices = this.track.getCheckpointIndices();
    this.nextCheckpoint = 0;
    this.passedInLap = 0;
  }

  update(position, speed) {
    this.justFinished = false;
    const nearest = this.track.getNearestCenterPoint(position, this.lastIndex, 220);
    const index = nearest.index;
    this.progress = index / this.track.samples;

    const checkpointTarget = this.checkpointIndices[this.nextCheckpoint];
    if (checkpointTarget !== undefined && this.track.isNearCheckpoint(index, checkpointTarget)) {
      this.nextCheckpoint += 1;
      this.passedInLap += 1;
    }

    // Detect crossing the start line at the beginning of track (not finish line at 88%)
    const crossedStart = this.lastIndex > this.track.samples * 0.92 && index < this.track.samples * 0.08;
    const checkpointGateValid = this.passedInLap >= this.checkpointIndices.length;
    if (!this.finished && speed > 3 && crossedStart && checkpointGateValid) {
      this.currentLap += 1;
      this.nextCheckpoint = 0;
      this.passedInLap = 0;
      if (this.currentLap > this.totalLaps) {
        this.finished = true;
        this.justFinished = true;
        this.currentLap = this.totalLaps;
      }
    }

    this.lastIndex = index;
    this.bestProgressValue = Math.max(this.bestProgressValue, this.getProgressValue());
  }

  getProgressValue() {
    return (this.currentLap - 1) + this.progress;
  }
}
