# Neon Drift Racer - System Architecture & Delivery Roadmap

## System Architecture

### 1) Rendering Layer
- `core/Engine.js`: Three.js renderer, scene, camera, lifecycle.
- `world/Environment.js`: Lighting, fog, base world ambience.
- `world/Track.js`: Spline-driven road geometry and barriers.
- `camera/CameraRig.js`: Camera mode abstraction (chase/hood).

### 2) Gameplay Simulation Layer
- `core/GameLoop.js`: Fixed-step simulation loop for deterministic feel.
- `player/CarController.js`: Arcade handling and movement model.
- `player/DriftSystem.js`: Drift grip + boost economy.
- `world/TrackBoundarySystem.js`: Track containment and off-track penalty.
- `race/RaceSession.js`: Session runtime and race lifecycle.

### 3) Input Layer
- `core/InputManager.js`: Keyboard abstraction with edge-triggered actions.

### 4) State & Event Layer
- `state/GameStateStore.js`: Flow state (active/paused) and camera mode state.
- `core/EventBus.js`: Decoupled communication between systems.

### 5) UI Layer (Scalable)
- `ui/DebugHUD.js`: Phase-1 telemetry overlay.
- Future phase: full panel/HUD framework with animated views and garage.

### 6) Economy/Profile/Social Layer (Planned)
- Currency ledger, reward resolver, mission tracker.
- Player profile, XP progression, car ownership + upgrade tree.
- Friend graph + leaderboard adapters.

### 7) Multiplayer Layer (Planned)
- Phase A: async ghost runs (local persistence with backend-ready schema).
- Phase B: WebSocket-ready realtime race service contracts and prediction hooks.

## Phased Delivery Plan

1. **Phase 1 - Core Feel Foundation (Now)**
- Driving loop, drift/boost, camera modes, race state, boundary logic.

2. **Phase 2 - Visual Energy**
- Bloom stack, speed lines, drift trails/smoke, boost flash, camera shake.

3. **Phase 3 - Race Content Systems**
- Multiple tracks, lap/checkpoint logic, AI opponents, race results flow.

4. **Phase 4 - Product UI/UX**
- Neon polished menus, mode/track selection, pause/settings, HUD production pass.
- Garage scene with car preview, stat bars, unlock indicators.

5. **Phase 5 - Economy & Progression**
- Coins/cash, reward payouts, daily rewards, missions, car unlocks/upgrades, XP.

6. **Phase 6 - Social + Multiplayer**
- Friends + leaderboard + ranking panels.
- Async ghost multiplayer with storage/API boundaries.
- Realtime PVP-ready network architecture and protocol layer.
