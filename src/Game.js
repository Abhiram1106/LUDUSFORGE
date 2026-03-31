import * as THREE from "three";
import { Engine } from "./core/Engine.js";
import { EventBus } from "./core/EventBus.js";
import { InputManager } from "./core/InputManager.js";
import { SaveManager } from "./core/SaveManager.js";
import { GameStateStore, GAME_FLOW_STATE } from "./state/GameStateStore.js";
import { RaceSession } from "./race/RaceSession.js";
import { ProgressTracker } from "./race/ProgressTracker.js";
import { DriftSystem } from "./player/DriftSystem.js";
import { CarController } from "./player/CarController.js";
import { AIDriver } from "./ai/AIDriver.js";
import { Environment } from "./world/Environment.js";
import { Track } from "./world/Track.js";
import { TRACK_ORDER } from "./world/trackProfiles.js";
import { TrackBoundarySystem } from "./world/TrackBoundarySystem.js";
import { CameraRig } from "./camera/CameraRig.js";
import { DebugHUD } from "./ui/DebugHUD.js";
import { Minimap } from "./ui/Minimap.js";
import { Screens } from "./ui/Screens.js";
import { GAME_CONFIG } from "./config/gameConfig.js";
import { PostProcessing } from "./effects/PostProcessing.js";
import { SpeedLines } from "./effects/SpeedLines.js";
import { LightTrails } from "./effects/LightTrails.js";
import { DriftSmoke } from "./effects/DriftSmoke.js";
import { Confetti } from "./effects/Confetti.js";
import { AudioManager } from "./core/AudioManager.js";
import { CAR_VARIANTS } from "./player/carVariants.js";

const KMH_PER_MPS = 3.6;
const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = Math.floor(seconds % 60).toString().padStart(2, "0");
  const ms   = Math.floor((seconds % 1) * 1000).toString().padStart(3, "0");
  return `${mins}:${secs}.${ms}`;
};

// Scratch vectors for updateHeadlights — allocated once, never recreated
const _hlSide = new THREE.Vector3();
const _hlBase = new THREE.Vector3();

export class Game {
  constructor(container) {
    this.engine = new Engine(container);
    this.eventBus = new EventBus();
    this.saveManager = new SaveManager();
    this.stateStore = new GameStateStore(this.eventBus);
    Object.assign(this.stateStore.state, this.saveManager.loadSettings());
    this.profile = this.saveManager.loadProfile();
    if (!this.profile.unlockedCars.includes(this.stateStore.getState().selectedCar)) {
      this.stateStore.state.selectedCar = "GT";
    }
    this.input = new InputManager(window);
    this.raceSession = new RaceSession({ lapCount: GAME_CONFIG.race.defaultLapCount });
    this.bestTimes = this.saveManager.loadBestTimes();

    this.environment = new Environment(this.engine.scene);
    this.track = new Track(this.engine.scene, this.stateStore.getState().selectedTrack);
    this.boundarySystem = new TrackBoundarySystem(this.track);

    this.driftSystem = new DriftSystem();
    this.car = new CarController({ driftSystem: this.driftSystem });
    this.car.setVariant(this.stateStore.getState().selectedCar);
    this.engine.scene.add(this.car.group);

    this.aiDriver = new AIDriver(this.track, { difficulty: this.stateStore.getState().aiDifficulty });
    this.engine.scene.add(this.aiDriver.mesh);

    this.playerProgress = new ProgressTracker(this.track, this.raceSession.lapCount);
    this.finalResult = null;
    this.driftPointsRun = 0;

    this.cameraRig = new CameraRig(this.engine.camera);
    this.engine.camera.position.set(0, 6, -12);
    this.spawnCarAtTrackStart();
    this.createHeadlights();

    this.postProcessing = new PostProcessing(this.engine.renderer, this.engine.scene, this.engine.camera);
    this.speedLines = new SpeedLines(this.engine.camera);
    this.lightTrails = new LightTrails(this.engine.scene);
    this.driftSmoke = new DriftSmoke(this.engine.scene);
    this.confetti = new Confetti(this.engine.scene);
    this.audio = new AudioManager();

    this.debugHUD = new DebugHUD();
    this.minimap = new Minimap(this.track);
    this.screens = new Screens({
      onBootFinished: () => this.stateStore.setUIScreen("HOME"),
      onStartRace: () => this.startRaceFromMenu(),
      onOpenGarage: () => this.stateStore.setUIScreen("GARAGE"),
      onOpenModes: () => this.stateStore.setUIScreen("MODE_SELECT"),
      onOpenTracks: () => this.stateStore.setUIScreen("TRACK_SELECT"),
      onOpenCareer: () => this.stateStore.setUIScreen("CAREER"),
      onOpenMultiplayer: () => this.stateStore.setUIScreen("MULTIPLAYER"),
      onOpenSettings: () => this.stateStore.setUIScreen("SETTINGS"),
      onClosePanel: () => this.stateStore.setUIScreen("HOME"),
      onSelectTrack: (id) => this.stateStore.setSelectedTrack(id),
      onSelectAI: (d) => this.stateStore.setAIDifficulty(d),
      onSelectCar: (id) => this.stateStore.setSelectedCar(id),
      onBuyCar: (id, cost) => this.tryUnlockCar(id, cost),
      onSelectMode: (mode) => this.stateStore.setSelectedMode(mode),
      onSelectDriftAssist: (a) => this.stateStore.setDriftAssist(a),
      onReplay: () => this.startRaceFromMenu(),
      onSelectEnvironment: (id) => this.stateStore.setEnvironmentPreset(id),
      getEnvironmentOptions: () => this.environment.getPresetOptions(),
      onOpenLeaderboard: () => this.stateStore.setUIScreen("LEADERBOARD"),
      getLeaderboard: (trackId) => this.saveManager.getTrackLeaderboard(trackId),
      onResume: () => {
        this.stateStore.togglePause();
        this.audio.playUIClick();
      },
      onLeaveRace: () => {
        this.audio.playUIClick();
        this.leaveRace();
      },
      playUISound: () => this.audio.playUIClick()
    });
    this.setupEvents();
    this.driftSystem.setAssist(this.stateStore.getState().driftAssist);
    this.environment.applyPreset(this.stateStore.getState().environmentPreset);
    this.applyEnvironmentModifiers();

    this.engine.setCallbacks({
      update: (dt) => this.update(dt),
      render: () => this.render()
    });

    this.stateStore.setFlow(GAME_FLOW_STATE.BOOT);
    this.applyModeRules();
    this.stateStore.setUIScreen("SPLASH");
  }

  readInput() {
    const steer = this.input.getAxis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]);
    const throttle = this.input.getAxis([], ["KeyW", "ArrowUp"]) > 0 ? 1 : 0;
    const brake = this.input.getAxis([], ["KeyS", "ArrowDown"]) > 0 ? 1 : 0;
    const drift = this.input.isDown("ShiftLeft") || this.input.isDown("ShiftRight");
    const boostPressed = this.input.isPressed("Space");

    return {
      steer,
      throttle,
      brake,
      drift,
      boostPressed,
      togglePausePressed: this.input.isPressed("KeyP") || this.input.isPressed("Escape"),
      toggleCameraPressed: this.input.isPressed("Tab") || this.input.isPressed("KeyC"),
      camera1Pressed: this.input.isPressed("Digit1"),
      camera2Pressed: this.input.isPressed("Digit2"),
      camera3Pressed: this.input.isPressed("Digit3"),
      camera4Pressed: this.input.isPressed("Digit4"),
      resetPressed: this.input.isPressed("KeyR"),
      track1Pressed: this.input.isPressed("F1"),
      track2Pressed: this.input.isPressed("F2"),
      track3Pressed: this.input.isPressed("F3"),
      track4Pressed: this.input.isPressed("F4"),
      track5Pressed: this.input.isPressed("F5"),
      cycleAIPressed: this.input.isPressed("KeyQ"),
      menuPressed: this.input.isPressed("KeyM")
    };
  }

  setupEvents() {
    this.eventBus.on("flow:changed", (state) => {
      if (state.flow === GAME_FLOW_STATE.RACE_ACTIVE) {
        this.raceSession.resume();
        this.screens.hide();
      } else if (state.flow === GAME_FLOW_STATE.RACE_PAUSED) {
        this.raceSession.pause();
        this.stateStore.setUIScreen("PAUSE");
      } else if (state.flow === GAME_FLOW_STATE.RACE_FINISHED) {
        this.raceSession.pause();
        this.screens.show();
      }
    });

    this.eventBus.on("camera:changed", (state) => {
      this.cameraRig.setMode(state.cameraMode);
    });

    this.eventBus.on("track:changed", (state) => {
      this.loadTrack(state.selectedTrack);
      if (this.stateStore.getState().flow === GAME_FLOW_STATE.RACE_ACTIVE) {
        this.restartRun();
      } else {
        this.spawnCarAtTrackStart();
        this.aiDriver.reset();
      }
    });

    this.eventBus.on("ai:changed", (state) => {
      this.aiDriver.setDifficulty(state.aiDifficulty);
      if (this.stateStore.getState().flow === GAME_FLOW_STATE.RACE_ACTIVE) this.restartRun();
    });

    this.eventBus.on("car:changed", (state) => {
      if (CAR_VARIANTS[state.selectedCar]) this.car.setVariant(state.selectedCar);
    });

    this.eventBus.on("drift-assist:changed", (state) => {
      this.driftSystem.setAssist(state.driftAssist);
    });

    this.eventBus.on("environment:changed", (state) => {
      this.environment.applyPreset(state.environmentPreset);
      this.applyEnvironmentModifiers();
    });

    this.eventBus.on("mode:changed", () => {
      this.applyModeRules();
    });

    this.eventBus.on("ui:changed", (state) => {
      this.screens.show();
      const best = this.bestTimes[state.selectedTrack];
      const uiState = {
        ...state,
        profile: this.profile,
        aiCrashes: this.aiDriver.crashes,
        resultData: {
          trackName:       this.track.name,
          trackId:         state.selectedTrack,
          aiDifficulty:    state.aiDifficulty,
          position:        this.finalResult?.position ?? "P2/2",
          timeText:        formatTime(this.finalResult?.time ?? 0),
          bestText:        typeof best === "number" ? formatTime(best) : "N/A",
          rewards:         this.finalResult?.rewards ?? { coins: 0, cash: 0, xp: 0 },
          leaderboard:     this.finalResult?.leaderboard ?? [],
          leaderboardRank: this.finalResult?.leaderboardRank ?? null
        }
      };
      this.screens.render(uiState);
      this.saveManager.saveSettings({
        selectedTrack: state.selectedTrack,
        selectedMode: state.selectedMode,
        aiDifficulty: state.aiDifficulty,
        selectedCar: state.selectedCar,
        driftAssist: state.driftAssist,
        environmentPreset: state.environmentPreset
      });
    });
  }

  loadTrack(trackId) {
    const prevTrack = this.track;
    this.track = new Track(this.engine.scene, trackId);
    prevTrack.dispose();

    this.boundarySystem = new TrackBoundarySystem(this.track);
    this.playerProgress = new ProgressTracker(this.track, this.raceSession.lapCount);
    this.minimap.setTrack(this.track);

    this.engine.scene.remove(this.aiDriver.mesh);
    this.aiDriver = new AIDriver(this.track, { difficulty: this.stateStore.getState().aiDifficulty });
    this.engine.scene.add(this.aiDriver.mesh);
    this.applyEnvironmentModifiers();
  }

  spawnCarAtTrackStart() {
    const spawn = this.track.getSpawnTransform();
    this.car.setTransform(spawn.point.clone().setY(spawn.point.y + 0.65), spawn.heading);
  }

  restartRun() {
    this.applyModeRules();
    this.spawnCarAtTrackStart();
    this.aiDriver.reset();
    this.aiDriver.setStartLineOffset(1.2);
    this.playerProgress.reset();
    this.finalResult = null;
    this.driftPointsRun = 0;

    this.driftSystem.reset();

    this.raceSession.reset();
    this.boundarySystem.reset();
    this.stateStore.setFlow(GAME_FLOW_STATE.RACE_ACTIVE);
  }

  finalizeRace() {
    if (this.finalResult) return;
    const trackId    = this.stateStore.getState().selectedTrack;
    const position   = this.getRacePositionLabel();

    if (position === "P1/2") {
      this.bestTimes[trackId] = this.saveManager.saveBestTime(trackId, this.raceSession.elapsed);
    }

    // Save leaderboard entry for every completed race
    const lbEntry = {
      name:         this.profile.username ?? "Racer",
      time:         this.raceSession.elapsed,
      car:          this.stateStore.getState().selectedCar,
      aiDifficulty: this.stateStore.getState().aiDifficulty,
      date:         new Date().toLocaleDateString()
    };
    const leaderboard     = this.saveManager.saveLeaderboardEntry(trackId, lbEntry);
    const leaderboardRank = leaderboard.findIndex(
      (e) => e.time === lbEntry.time && e.name === lbEntry.name
    ) + 1;

    this.finalResult = { position, time: this.raceSession.elapsed, leaderboard, leaderboardRank };

    const rewardState = this.saveManager.applyRaceRewards(this.profile, {
      position,
      aiDifficulty: this.stateStore.getState().aiDifficulty,
      mode:         this.stateStore.getState().selectedMode,
      finished:     true,
      driftPoints:  this.driftPointsRun,
      trackId
    });
    this.profile = rewardState.profile;
    this.finalResult.rewards = rewardState.reward;
    
    // Trigger confetti and celebratory sounds on finish
    this.confetti.trigger(this.car.position);
    if (position === "P1/2") {
      this.audio.playFinishFanfare();
    } else {
      this.audio.playLapComplete();
    }
    
    this.stateStore.setFlow(GAME_FLOW_STATE.RACE_FINISHED);
    this.stateStore.setUIScreen("RESULTS");
  }

  getRacePositionLabel() {
    const playerValue = this.playerProgress.getProgressValue();
    const aiValue = this.aiDriver.getProgressValue();
    const playerFinished = this.playerProgress.finished;
    const aiFinished = this.aiDriver.finished;

    // If both finished, whoever finished first wins
    if (playerFinished && aiFinished) {
      return playerValue >= aiValue ? "P1/2" : "P2/2";
    }
    // If only player finished, player is first
    if (playerFinished) return "P1/2";
    // If only AI finished, player is second
    if (aiFinished) return "P2/2";
    // During race, higher progress wins
    return playerValue >= aiValue ? "P1/2" : "P2/2";
  }

  applyModeRules() {
    const mode = this.stateStore.getState().selectedMode;
    if (mode === "TIME_TRIAL") this.raceSession.setLapCount(2);
    else if (mode === "DRIFT_CHALLENGE") this.raceSession.setLapCount(2);
    else if (mode === "ENDLESS") this.raceSession.setLapCount(99);
    else this.raceSession.setLapCount(GAME_CONFIG.race.defaultLapCount);
  }

  cycleAIDifficulty() {
    const current = this.stateStore.getState().aiDifficulty;
    const list = GAME_CONFIG.ai.difficulties;
    const idx = list.indexOf(current);
    const next = list[(idx + 1) % list.length];
    this.stateStore.setAIDifficulty(next);
  }

  handleTrackShortcuts(controls) {
    if (controls.track1Pressed) this.stateStore.setSelectedTrack(TRACK_ORDER[0]);
    if (controls.track2Pressed) this.stateStore.setSelectedTrack(TRACK_ORDER[1]);
    if (controls.track3Pressed) this.stateStore.setSelectedTrack(TRACK_ORDER[2]);
    if (controls.track4Pressed) this.stateStore.setSelectedTrack(TRACK_ORDER[3]);
    if (controls.track5Pressed) this.stateStore.setSelectedTrack(TRACK_ORDER[4]);
  }

  update(dt) {
    const controls = this.readInput();
    const state = this.stateStore.getState();

    if (controls.menuPressed) {
      this.stateStore.setFlow(GAME_FLOW_STATE.BOOT);
      this.stateStore.setUIScreen("SPLASH");
    }

    if (state.flow === GAME_FLOW_STATE.BOOT) {
      this.environment.update(dt, this.car.position);
      this.postProcessing.update(dt, { speed: 0, boostActive: false }, this.environment.getRuntimeModifiers());
      this.updateHUD({
        speed: 0,
        boostCharge: 0,
        driftVisual: 0,
        flow: "MENU",
        rpmNorm: 0,
        gear: 1,
        throttle: 0,
        brake: 0,
        steerAbs: 0
      });
      this.input.endFrame();
      return;
    }

    this.handleTrackShortcuts(controls);
    if (controls.cycleAIPressed) this.cycleAIDifficulty();

    if (controls.togglePausePressed && state.flow !== GAME_FLOW_STATE.RACE_FINISHED) {
      this.stateStore.togglePause();
    }
    if (controls.toggleCameraPressed) {
      const mode = this.cameraRig.cycleMode();
      this.stateStore.setCameraMode(mode);
    }
    if (controls.camera1Pressed) {
      this.cameraRig.setMode("CHASE");
      this.stateStore.setCameraMode("CHASE");
    }
    if (controls.camera2Pressed) {
      this.cameraRig.setMode("FIRST_PERSON");
      this.stateStore.setCameraMode("FIRST_PERSON");
    }
    if (controls.camera3Pressed) {
      this.cameraRig.setMode("TOP");
      this.stateStore.setCameraMode("TOP");
    }
    if (controls.camera4Pressed) {
      this.cameraRig.setMode("CINEMATIC");
      this.stateStore.setCameraMode("CINEMATIC");
    }
    if (controls.resetPressed) {
      this.restartRun();
    }

    const latestState = this.stateStore.getState();
    this.raceSession.update(dt);
    this.environment.update(dt, this.car.position);

    if (latestState.flow === GAME_FLOW_STATE.RACE_PAUSED) {
      // Show pause menu but keep updating visuals
      this.stateStore.setUIScreen("PAUSE");
      this.environment.update(dt, this.car.position);
      this.updateHeadlights();
      this.postProcessing.update(dt, { speed: 0, boostActive: false }, this.environment.getRuntimeModifiers());
      this.minimap.update(this.car.position, this.aiDriver.mesh.position);
      this.input.endFrame();
      return;
    }

    if (latestState.flow === GAME_FLOW_STATE.RACE_ACTIVE) {
      this.driftSystem.update(dt, {
        driftHeld: controls.drift,
        boostPressed: controls.boostPressed,
        speed: this.car.velocity.length(),
        slipAngle: this.car.slipAngle
      });

      const telemetry = this.car.update(dt, controls);
      if (telemetry.boostStarted) {
        this.cameraRig.onBoostStart();
        this.postProcessing.triggerBoostFlash();
        this.audio.playBoostSound();
      }

      // Play engine sound based on RPM
      if (telemetry.speed > 1) {
        this.audio.playEngineSound(telemetry.rpmNorm ?? 0);
      }

      // Play drift sound
      if (telemetry.driftVisual && telemetry.driftVisual > 0.3) {
        this.audio.playDriftSound(telemetry.driftVisual);
      }

      const boundaryInfo = this.boundarySystem.enforce(this.car);
      if (boundaryInfo.hitWall && boundaryInfo.impact > 0.1) {
        this.cameraRig.onCollision(boundaryInfo.impact);
        this.audio.playImpactSound(boundaryInfo.impact);
      }
      this.updateHeadlights();
      this.aiDriver.update(dt, this.raceSession.lapCount);
      
      // Check for AI crash detection
      this.checkCollisions();
      
      this.playerProgress.update(this.car.position, telemetry.speed);
      this.driftPointsRun += Math.abs(telemetry.slipAngle ?? 0) * telemetry.speed * dt * 22;

      // Play sound for lap completion
      if (this.playerProgress.justFinished && !this.finalResult) {
        this.audio.playLapComplete();
      }

      if (this.playerProgress.justFinished || this.aiDriver.finished) {
        this.finalizeRace();
      }

      this.cameraRig.update(dt, this.car, telemetry);
      this.speedLines.update(dt, Math.min(1, telemetry.speed / 62), telemetry.boostActive);
      this.lightTrails.update(this.car, telemetry);
      this.driftSmoke.update(dt, this.car, telemetry);
      this.confetti.update(dt);
      this.postProcessing.update(dt, telemetry, this.environment.getRuntimeModifiers());

      this.updateHUD({
        ...telemetry,
        flow: latestState.flow,
        throttle: controls.throttle,
        brake: controls.brake,
        steerAbs: Math.abs(controls.steer)
      });
      this.minimap.update(this.car.position, this.aiDriver.mesh.position);
    } else {
      this.updateHeadlights();
      this.confetti.update(dt);
      this.postProcessing.update(dt, {
        speed: 0,
        boostActive: false
      }, this.environment.getRuntimeModifiers());
      this.updateHUD({
        speed: 0,
        boostCharge: this.driftSystem.boostCharge,
        driftVisual: this.driftSystem.driftVisual,
        flow: latestState.flow,
        rpmNorm: 0,
        gear: 1,
        throttle: controls.throttle,
        brake: controls.brake,
        steerAbs: Math.abs(controls.steer)
      });
      this.minimap.update(this.car.position, this.aiDriver.mesh.position);
    }

    this.input.endFrame();
  }

  updateHUD(telemetry) {
    const state = this.stateStore.getState();
    const playerProgressValue = this.playerProgress.getProgressValue();
    const lapTotal = Math.max(1, this.raceSession.lapCount);
    const raceProgress = Math.round(
      Math.max(0, Math.min(100, (playerProgressValue / lapTotal) * 100))
    );
    this.debugHUD.update({
      speedKmh: Math.round((telemetry.speed ?? 0) * KMH_PER_MPS),
      boostCharge: Math.round(telemetry.boostCharge ?? 0),
      driftVisual: telemetry.driftVisual ?? 0,
      raceTime: this.raceSession.elapsed,
      raceProgressPct: raceProgress,
      flow: telemetry.flow,
      cameraMode: state.cameraMode,
      currentLap: this.playerProgress.currentLap,
      totalLaps: this.raceSession.lapCount,
      positionLabel: this.getRacePositionLabel(),
      leaderboardRows: this.buildLeaderboardRows(),
      showResult: Boolean(this.finalResult),
      finalPosition: this.finalResult?.position ?? "P1/2",
      finalTime: this.finalResult?.time ?? 0,
      trackName: this.track.name,
      aiDifficulty: state.aiDifficulty,
      carName: CAR_VARIANTS[state.selectedCar]?.name ?? "Neon GT",
      rpmNorm: telemetry.rpmNorm ?? 0,
      gear: telemetry.gear ?? 1,
      throttle: telemetry.throttle ?? 0,
      brake: telemetry.brake ?? 0,
      steerAbs: telemetry.steerAbs ?? 0
    });
  }

  buildLeaderboardRows() {
    const playerValue = this.playerProgress.getProgressValue();
    const aiValue = this.aiDriver.getProgressValue();
    const gapSeconds = Math.abs(playerValue - aiValue) * 7.2;
    const gapText = `+${gapSeconds.toFixed(1)}s`;

    const rows = [
      { id: "YOU", name: "YOU", value: playerValue },
      { id: "AI", name: "AI", value: aiValue }
    ].sort((a, b) => b.value - a.value);

    return rows.map((row, index) => {
      if (index === 0) return { name: row.name, gap: "LEAD" };
      return { name: row.name, gap: gapText };
    });
  }

  tryUnlockCar(carId, cost) {
    const result = this.saveManager.tryUnlockCar(this.profile, carId, cost);
    this.profile = result.profile;
    if (result.ok) {
      this.stateStore.setSelectedCar(carId);
    }
    this.stateStore.setUIScreen("GARAGE");
  }

  checkCollisions() {
    // Check distance between player and AI cars
    const playerPos = this.car.position;
    const aiPos = this.aiDriver.mesh.position;
    const distance = playerPos.distanceTo(aiPos);
    const minDistance = 2.5; // Combined car radius
    
    if (distance < minDistance) {
      // Collision detected!
      this.aiDriver.recordCrash();
      this.audio.playImpactSound(0.8); // Loud crash
      
      // Check if AI crashed 5 times = game over
      if (this.aiDriver.crashes >= 5) {
        this.handleGameOver(); // Player wins by crashing AI
      }
    }
  }

  handleGameOver() {
    // AI crashed 5+ times, player wins
    this.finalResult = {
      position: "P1/2",
      time: this.raceSession.elapsedTime,
      rewards: { coins: 500, cash: 250, xp: 300 },
      leaderboard: [
        { name: "Player", time: this.raceSession.elapsedTime }
      ],
      leaderboardRank: 1
    };
    this.finalResult.rewards = this.finalResult.rewards || { coins: 0, cash: 0, xp: 0 };
    this.confetti.trigger(this.car.position);
    this.audio.playFinishFanfare();
    this.stateStore.setFlow(GAME_FLOW_STATE.RACE_FINISHED);
    this.stateStore.setUIScreen("RESULTS");
  }

  applyEnvironmentModifiers() {
    const mods = this.environment.getRuntimeModifiers();
    this.car.setSurfaceModifiers(mods);
    this.track.applyEnvironmentModifiers(mods);
  }

  leaveRace() {
    this.stateStore.setFlow(GAME_FLOW_STATE.BOOT);
    this.stateStore.setUIScreen("HOME");
  }

  render() {
    this.postProcessing.render();
  }

  startRaceFromMenu() {
    this.screens.hide();
    this.restartRun();
    this.stateStore.setFlow(GAME_FLOW_STATE.RACE_ACTIVE);
  }

  createHeadlights() {
    this.headlightLeft = new THREE.SpotLight(0xb8f6ff, 22, 52, 0.46, 0.45, 1.1);
    this.headlightRight = new THREE.SpotLight(0xb8f6ff, 22, 52, 0.46, 0.45, 1.1);
    this.headTargetL = new THREE.Object3D();
    this.headTargetR = new THREE.Object3D();
    this.engine.scene.add(this.headlightLeft, this.headlightRight, this.headTargetL, this.headTargetR);
    this.headlightLeft.target = this.headTargetL;
    this.headlightRight.target = this.headTargetR;
  }

  updateHeadlights() {
    const env = this.stateStore.getState().environmentPreset;
    const dayLike = env.includes("DAY") || env.includes("SPRING") || env.includes("SUNNY");
    const intensity = dayLike ? 8 : 22;
    this.headlightLeft.intensity = intensity;
    this.headlightRight.intensity = intensity;

    const f = this.car.getForwardVector();
    _hlSide.set(f.z, 0, -f.x).normalize();
    _hlBase.copy(this.car.position).addScaledVector(f, 1.72);
    _hlBase.y += 0.48;

    this.headlightLeft.position.copy(_hlBase).addScaledVector(_hlSide, -0.52);
    this.headlightRight.position.copy(_hlBase).addScaledVector(_hlSide,  0.52);
    this.headTargetL.position.copy(_hlBase).addScaledVector(f, 16).addScaledVector(_hlSide, -0.52);
    this.headTargetR.position.copy(_hlBase).addScaledVector(f, 16).addScaledVector(_hlSide,  0.52);
  }

  start() {
    this.engine.start();
  }
}
