export class AudioManager {
  constructor() {
    this.audioContext = null;
    this.masterVolume = 0.50;
    this.initialized = false;
  }

  ensureContext() {
    if (!this.audioContext) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.audioContext = new AudioContext();
        this.initialized = true;
      } catch (e) {
        console.warn("AudioContext not available");
        return false;
      }
    }
    return this.initialized;
  }

  playTone(freq, duration, volume = 0.15, waveType = "sine") {
    if (!this.ensureContext()) return;
    try {
      const now = this.audioContext.currentTime;
      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();

      osc.type = waveType;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume * this.masterVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

      osc.connect(gain);
      gain.connect(this.audioContext.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (e) {
      // Audio not available
    }
  }

  // Engine sound - pitched based on RPM
  playEngineSound(rpmNorm) {
    if (!this.ensureContext() || rpmNorm <= 0) return;
    const freq = 200 + rpmNorm * 400;
    this.playTone(freq, 0.05, 0.25, "triangle");
  }

  // Lap completion beep
  playLapComplete() {
    if (!this.ensureContext()) return;
    this.playTone(800, 0.15, 0.50);
    setTimeout(() => this.playTone(1000, 0.1, 0.50), 100);
  }

  // Finish line fanfare
  playFinishFanfare() {
    if (!this.ensureContext()) return;
    const freqs = [523, 659, 784, 1047];
    freqs.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.3, 0.60), i * 200);
    });
  }

  // Drift sound whoosh
  playDriftSound(intensity) {
    if (!this.ensureContext() || intensity <= 0.3) return;
    const freq = 150 + intensity * 200;
    this.playTone(freq, 0.08, Math.min(0.40, intensity * 0.6), "sawtooth");
  }

  // Collision impact sound
  playImpactSound(intensity) {
    if (!this.ensureContext() || intensity <= 0.1) return;
    const freq = 200 - intensity * 150;
    this.playTone(freq, 0.1, Math.min(0.60, intensity * 0.8));
  }

  // Boost activation
  playBoostSound() {
    if (!this.ensureContext()) return;
    this.playTone(400, 0.05, 0.35);
    setTimeout(() => this.playTone(550, 0.08, 0.35), 50);
  }

  // UI click sound
  playUIClick() {
    if (!this.ensureContext()) return;
    this.playTone(700, 0.05, 0.30);
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
  }

  getMasterVolume() {
    return this.masterVolume;
  }
}
