export const GAME_FLOW_STATE = {
  BOOT: "BOOT",
  RACE_ACTIVE: "RACE_ACTIVE",
  RACE_PAUSED: "RACE_PAUSED",
  RACE_FINISHED: "RACE_FINISHED"
};

export class GameStateStore {
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.state = {
      flow: GAME_FLOW_STATE.BOOT,
      uiScreen: "SPLASH",
      selectedMode: "TIME_TRIAL",
      selectedTrack: "DOWNTOWN_LOOP",
      cameraMode: "CHASE",
      aiDifficulty: "STREET",
      selectedCar: "GT",
      driftAssist: "MED",
      environmentPreset: "CITY_NIGHT_NEON"
    };
  }

  getState() {
    return this.state;
  }

  setFlow(nextFlow) {
    this.state = { ...this.state, flow: nextFlow };
    this.eventBus.emit("flow:changed", this.state);
  }

  togglePause() {
    if (this.state.flow === GAME_FLOW_STATE.RACE_ACTIVE) {
      this.setFlow(GAME_FLOW_STATE.RACE_PAUSED);
      return;
    }
    if (this.state.flow === GAME_FLOW_STATE.RACE_PAUSED) {
      this.setFlow(GAME_FLOW_STATE.RACE_ACTIVE);
    }
  }

  toggleCameraMode() {
    const modes = ["CHASE", "FIRST_PERSON", "TOP", "CINEMATIC"];
    const idx = modes.indexOf(this.state.cameraMode);
    const nextMode = modes[(idx + 1) % modes.length];
    this.state = { ...this.state, cameraMode: nextMode };
    this.eventBus.emit("camera:changed", this.state);
  }

  setCameraMode(mode) {
    this.state = { ...this.state, cameraMode: mode };
    this.eventBus.emit("camera:changed", this.state);
  }

  setSelectedTrack(trackId) {
    this.state = { ...this.state, selectedTrack: trackId };
    this.eventBus.emit("track:changed", this.state);
  }

  setSelectedMode(modeId) {
    this.state = { ...this.state, selectedMode: modeId };
    this.eventBus.emit("mode:changed", this.state);
  }

  setAIDifficulty(difficulty) {
    this.state = { ...this.state, aiDifficulty: difficulty };
    this.eventBus.emit("ai:changed", this.state);
  }

  setSelectedCar(carId) {
    this.state = { ...this.state, selectedCar: carId };
    this.eventBus.emit("car:changed", this.state);
  }

  setUIScreen(screenName) {
    this.state = { ...this.state, uiScreen: screenName };
    this.eventBus.emit("ui:changed", this.state);
  }

  setDriftAssist(level) {
    this.state = { ...this.state, driftAssist: level };
    this.eventBus.emit("drift-assist:changed", this.state);
  }

  setEnvironmentPreset(presetId) {
    this.state = { ...this.state, environmentPreset: presetId };
    this.eventBus.emit("environment:changed", this.state);
  }

  setAICrashes(count) {
    this.state = { ...this.state, aiCrashes: count };
    this.eventBus.emit("ai-crashes:changed", this.state);
  }
}
