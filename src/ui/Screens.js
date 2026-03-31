import { TRACK_ORDER, TRACK_PROFILES } from "../world/trackProfiles.js";
import { CAR_ORDER, CAR_VARIANTS } from "../player/carVariants.js";
import { GaragePreview } from "./GaragePreview.js";

const fmt = (s) => {
  const m  = Math.floor(s / 60).toString().padStart(2, "0");
  const ss = Math.floor(s % 60).toString().padStart(2, "0");
  const ms = Math.floor((s % 1) * 1000).toString().padStart(3, "0");
  return `${m}:${ss}.${ms}`;
};

const RANK_COLORS = ["#ffd84b", "#c0c8d8", "#e0804a", "#aad6ff", "#aad6ff",
                     "#aad6ff", "#aad6ff", "#aad6ff", "#aad6ff", "#aad6ff"];

export class Screens {
  constructor({
    onBootFinished, onStartRace, onOpenGarage, onOpenSettings,
    onOpenModes, onOpenTracks, onOpenCareer, onOpenMultiplayer,
    onClosePanel, onSelectTrack, onSelectAI, onSelectCar, onBuyCar,
    onSelectMode, onSelectDriftAssist, onReplay, onSelectEnvironment,
    getEnvironmentOptions, onOpenLeaderboard, getLeaderboard, playUISound
  }) {
    this.callbacks = {
      onBootFinished, onStartRace, onOpenGarage, onOpenSettings,
      onOpenModes, onOpenTracks, onOpenCareer, onOpenMultiplayer,
      onClosePanel, onSelectTrack, onSelectAI, onSelectCar, onBuyCar,
      onSelectMode, onSelectDriftAssist, onReplay, onSelectEnvironment,
      getEnvironmentOptions, onOpenLeaderboard, playUISound,
      getLeaderboard: getLeaderboard ?? (() => [])
    };

    this.root = document.createElement("div");
    this.root.className = "screen-layer";
    document.body.appendChild(this.root);
    this.garagePreview = new GaragePreview();
    this.bootPlayed    = false;
    this.currentState  = {};
    this.audioCtx      = null;
    this._lbTrack      = null; // active leaderboard track tab

    this.bind();
  }

  bind() {
    this.root.addEventListener("pointerover", (e) => {
      if (e.target.closest("button, .mode-card, .track-card, .car-card")) {
        this.playUiTone(680, 0.007);
      }
    });

    this.root.addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (actionEl) {
        this.playUiTone(820, 0.016);
        this.callbacks.playUISound?.();
        const action = actionEl.getAttribute("data-action");
        if (action === "skip-boot")        this.callbacks.onBootFinished();
        if (action === "start-race")       this.callbacks.onStartRace();
        if (action === "open-garage")      this.callbacks.onOpenGarage();
        if (action === "open-settings")    this.callbacks.onOpenSettings();
        if (action === "open-modes")       this.callbacks.onOpenModes();
        if (action === "open-tracks")      this.callbacks.onOpenTracks();
        if (action === "open-career")      this.callbacks.onOpenCareer();
        if (action === "open-multiplayer") this.callbacks.onOpenMultiplayer();
        if (action === "open-leaderboard") this.callbacks.onOpenLeaderboard();
        if (action === "close-panel")      this.callbacks.onClosePanel();
        if (action === "replay")           this.callbacks.onReplay();
        if (action === "resume-race")      this.callbacks.onResume?.();
        if (action === "leave-race")       this.callbacks.onLeaveRace?.();
      }

      // Car card selection / unlock
      const carBtn = e.target.closest("[data-car]");
      if (carBtn) {
        const carId        = carBtn.getAttribute("data-car");
        const unlockedCars = this.currentState.profile?.unlockedCars ?? ["GT"];
        const variant      = CAR_VARIANTS[carId];
        if (!unlockedCars.includes(carId)) {
          this.callbacks.onBuyCar(carId, variant.unlockCost);
        } else {
          this.callbacks.onSelectCar(carId);
          this.garagePreview.setVariant(carId);
        }
      }

      // Mode card
      const modeBtn = e.target.closest("[data-mode]");
      if (modeBtn) {
        this.callbacks.onSelectMode(modeBtn.getAttribute("data-mode"));
        this.callbacks.onOpenTracks();
      }

      // Track card
      const trackCard = e.target.closest("[data-track]");
      if (trackCard) {
        this.callbacks.onSelectTrack(trackCard.getAttribute("data-track"));
      }

      // Leaderboard track tab
      const lbTab = e.target.closest("[data-lb-track]");
      if (lbTab) {
        this._lbTrack = lbTab.getAttribute("data-lb-track");
        this.renderLeaderboard(this.currentState);
      }
    });

    this.root.addEventListener("change", (e) => {
      const el = e.target;
      if (el.id === "track-select")  this.callbacks.onSelectTrack(el.value);
      if (el.id === "ai-select")     this.callbacks.onSelectAI(el.value);
      if (el.id === "mode-select")   this.callbacks.onSelectMode(el.value);
      if (el.id === "assist-select") this.callbacks.onSelectDriftAssist(el.value);
      if (el.id === "env-select")    this.callbacks.onSelectEnvironment(el.value);
    });
  }

  render(state = {}) {
    this.currentState = state;
    if (state.uiScreen === "SPLASH") {
      this.renderSplash();
      if (!this.bootPlayed) this.runBootSequence();
      return;
    }
    if (state.uiScreen === "LOADING") { this.renderLoading(); return; }
    if (state.uiScreen === "PAUSE")       { this.renderPause(state); return; }
    if (state.uiScreen === "HOME")         { this.renderHome(state); return; }
    if (state.uiScreen === "GARAGE")       { this.renderGarage(state); return; }
    if (state.uiScreen === "MODE_SELECT")  { this.renderModeSelect(state); return; }
    if (state.uiScreen === "TRACK_SELECT") { this.renderTrackSelect(state); return; }
    if (state.uiScreen === "SETTINGS")     { this.renderSettings(state); return; }
    if (state.uiScreen === "CAREER")       { this.renderCareer(state); return; }
    if (state.uiScreen === "MULTIPLAYER")  { this.renderMultiplayer(state); return; }
    if (state.uiScreen === "LEADERBOARD")  { this.renderLeaderboard(state); return; }
    if (state.uiScreen === "RESULTS")      { this.renderResults(state.resultData ?? {}); return; }
  }

  // ── Boot ──────────────────────────────────────────────────────────────────

  runBootSequence() {
    this.bootPlayed = true;
    setTimeout(() => {
      if (this.currentState.uiScreen !== "SPLASH") return;
      this.renderLoading();
      const progress = this.root.querySelector("#boot-progress");
      let p = 12;
      const id = setInterval(() => {
        p += 11 + Math.random() * 17;
        const clamped = Math.min(100, p);
        if (progress) progress.style.width = `${clamped}%`;
        const txt = this.root.querySelector("#boot-pct");
        if (txt) txt.textContent = `${Math.round(clamped)}%`;
        if (clamped >= 100) {
          clearInterval(id);
          setTimeout(() => this.callbacks.onBootFinished(), 180);
        }
      }, 140);
    }, 1100);
  }

  renderSplash() {
    this.garagePreview.stop();
    this.root.innerHTML = `
      <div class="boot-shell">
        <div class="boot-scanlines"></div>
        <div class="logo-wrap">
          <div class="logo-main">NEON<span class="logo-accent"> DRIFT</span></div>
          <div class="logo-sub">RACER · 2025</div>
        </div>
        <div class="boot-car"></div>
        <div class="boot-glow"></div>
        <button class="skip-btn" data-action="skip-boot">PRESS ANY KEY</button>
      </div>
    `;
    const handler = () => { this.callbacks.onBootFinished(); window.removeEventListener("keydown", handler); };
    window.addEventListener("keydown", handler, { once: true });
  }

  renderLoading() {
    this.garagePreview.stop();
    const tips = [
      "Drift + throttle gives cleaner corner exits",
      "Boost activates when nitro bar hits 25+",
      "ELITE AI gives 40% more coin rewards",
      "Shift to initiate drift, Space to boost",
      "Use Tab to cycle camera views mid-race"
    ];
    const tip = tips[Math.floor(Math.random() * tips.length)];
    this.root.innerHTML = `
      <div class="loading-shell">
        <div class="loading-brand">NEON DRIFT</div>
        <div class="loading-title">INITIALISING RACE SYSTEMS</div>
        <div class="loading-bar"><div id="boot-progress" class="loading-fill" style="width:8%"></div></div>
        <div class="loading-meta">
          <span id="boot-pct" class="loading-pct">8%</span>
          <span class="tip">💡 ${tip}</span>
        </div>
      </div>
    `;
  }

  // ── Home ──────────────────────────────────────────────────────────────────

  renderHome(state) {
    const profile     = state.profile ?? { coins: 0, cash: 0, level: 1, xp: 0 };
    const xpForNext   = 500;
    const xpPct       = Math.round(((profile.xp % xpForNext) / xpForNext) * 100);
    const trackName   = TRACK_PROFILES[state.selectedTrack]?.name ?? "Downtown Loop";

    this.root.innerHTML = `
      <div class="menu-shell">
        <div class="menu-topbar">
          <div class="topbar-brand">NEON DRIFT</div>
          <div class="menu-currencies">
            <div class="pill pill-level">
              <span class="pill-icon">⚡</span> LV ${profile.level}
              <div class="xp-bar"><div class="xp-fill" style="width:${xpPct}%"></div></div>
            </div>
            <div class="pill pill-coin"><span class="pill-icon">◈</span> ${Math.round(profile.coins).toLocaleString()}</div>
            <div class="pill pill-cash"><span class="pill-icon">$</span> ${Math.round(profile.cash).toLocaleString()}</div>
          </div>
        </div>

        <div class="menu-body">
          <nav class="menu-side left">
            <button class="side-btn side-btn--primary" data-action="open-modes">
              <span class="side-icon">▶</span> PLAY
            </button>
            <button class="side-btn" data-action="open-garage">
              <span class="side-icon">🚗</span> GARAGE
            </button>
            <button class="side-btn" data-action="open-career">
              <span class="side-icon">🏆</span> CAREER
            </button>
            <button class="side-btn" data-action="open-leaderboard">
              <span class="side-icon">📋</span> LEADERBOARD
            </button>
          </nav>

          <div class="menu-hero">
            <div id="home-preview" class="garage-preview home-preview"></div>
            <div class="hero-info-panel">
              <div class="hero-row"><span class="hero-label">MODE</span><strong>${this.prettyMode(state.selectedMode)}</strong></div>
              <div class="hero-row"><span class="hero-label">TRACK</span><strong>${trackName}</strong></div>
              <div class="hero-row"><span class="hero-label">AI</span>
                <span class="diff-badge diff-${(state.aiDifficulty ?? "STREET").toLowerCase()}">${state.aiDifficulty ?? "STREET"}</span>
              </div>
              <div class="hero-row"><span class="hero-label">CAR</span><strong>${CAR_VARIANTS[state.selectedCar]?.name ?? "Neon GT"}</strong></div>
            </div>
          </div>

          <nav class="menu-side right">
            <button class="side-btn" data-action="open-tracks">
              <span class="side-icon">🗺</span> TRACKS
            </button>
            <button class="side-btn" data-action="open-settings">
              <span class="side-icon">⚙</span> SETTINGS
            </button>
            <button class="side-btn" data-action="open-multiplayer">
              <span class="side-icon">🌐</span> ONLINE
            </button>
          </nav>
        </div>

        <div class="menu-bottom">
          <div class="menu-nav">
            <button class="nav-chip" data-action="open-career">MISSIONS</button>
            <button class="nav-chip" data-action="open-leaderboard">RANKINGS</button>
          </div>
          <button class="play-btn" data-action="start-race">▶ RACE</button>
        </div>
      </div>
    `;
    const previewHost = this.root.querySelector("#home-preview");
    this.garagePreview.mount(previewHost);
    this.garagePreview.setVariant(state.selectedCar ?? "GT");
  }

  // ── Garage ────────────────────────────────────────────────────────────────

  renderGarage(state) {
    const unlockedCars = state.profile?.unlockedCars ?? ["GT"];
    const coins        = state.profile?.coins ?? 0;

    const cards = CAR_ORDER.map((id) => {
      const v        = CAR_VARIANTS[id];
      const unlocked = unlockedCars.includes(id);
      const active   = state.selectedCar === id;
      const canBuy   = coins >= (v.unlockCost ?? 0);

      const statBar = (label, val) => `
        <div class="stat-row">
          <span class="stat-label">${label}</span>
          <div class="stat-track"><div class="stat-fill" style="width:${Math.round(val * 100)}%"></div></div>
          <span class="stat-num">${Math.round(val * 100)}</span>
        </div>`;

      return `
        <button class="car-card ${active ? "active" : ""} ${unlocked ? "" : "locked"}" data-car="${id}">
          <div class="car-card-header">
            <span class="car-name">${v.name}</span>
            <span class="car-class">${v.class}</span>
            ${active ? '<span class="car-equipped">EQUIPPED</span>' : ""}
          </div>
          <div class="car-stats-grid">
            ${statBar("SPD", v.maxSpeedMul)}
            ${statBar("ACC", v.accelMul)}
            ${statBar("HDL", v.gripMul)}
            ${statBar("NIT", 1 / v.dragMul)}
          </div>
          <div class="car-cta ${unlocked ? "cta-select" : canBuy ? "cta-buy" : "cta-locked"}">
            ${unlocked ? (active ? "✓ SELECTED" : "SELECT") : canBuy ? `◈ ${v.unlockCost?.toLocaleString()} UNLOCK` : "🔒 INSUFFICIENT COINS"}
          </div>
        </button>`;
    }).join("");

    this.root.innerHTML = `
      <div class="screen-card garage-card">
        <div class="card-header">
          <h2>GARAGE</h2>
          <div class="header-balance"><span class="pill pill-coin">◈ ${Math.round(coins).toLocaleString()}</span></div>
        </div>
        <p class="screen-sub">Select and customise your ride</p>
        <div id="garage-preview" class="garage-preview"></div>
        <div class="car-grid">${cards}</div>
        <div class="screen-actions two-col">
          <button class="btn-secondary" data-action="close-panel">← BACK</button>
          <button class="btn-primary" data-action="open-modes">CONTINUE →</button>
        </div>
      </div>
    `;
    this.garagePreview.mount(this.root.querySelector("#garage-preview"));
    this.garagePreview.setVariant(state.selectedCar ?? "GT");
  }

  // ── Mode Select ───────────────────────────────────────────────────────────

  renderModeSelect(state) {
    const modes = [
      { id: "AI_RACE",         icon: "🏁", title: "Quick Race",     sub: "Race AI rivals on full circuits",  color: "#16d8ff" },
      { id: "TIME_TRIAL",      icon: "⏱",  title: "Time Trial",     sub: "Beat your personal best lap time", color: "#4eff89" },
      { id: "DRIFT_CHALLENGE", icon: "🌀", title: "Drift Zone",     sub: "Chain high-angle drifts for score", color: "#ff4ca8" },
      { id: "ENDLESS",         icon: "∞",  title: "Endless Run",    sub: "Free-form long-distance flow",     color: "#ffd84b" }
    ];
    this.garagePreview.stop();
    this.root.innerHTML = `
      <div class="screen-card wide-card">
        <div class="card-header"><h2>SELECT MODE</h2></div>
        <p class="screen-sub">Choose your race experience</p>
        <div class="mode-grid">
          ${modes.map((m) => `
            <button class="mode-card ${state.selectedMode === m.id ? "active" : ""}" data-mode="${m.id}"
                    style="--mode-color:${m.color}">
              <div class="mode-icon">${m.icon}</div>
              <div class="mode-title">${m.title}</div>
              <div class="mode-sub">${m.sub}</div>
              ${state.selectedMode === m.id ? '<div class="mode-check">✓</div>' : ""}
            </button>`).join("")}
        </div>
        <div class="screen-actions two-col">
          <button class="btn-secondary" data-action="close-panel">← BACK</button>
          <button class="btn-primary"   data-action="open-tracks">TRACKS →</button>
        </div>
      </div>
    `;
  }

  // ── Track Select ──────────────────────────────────────────────────────────

  renderTrackSelect(state) {
    this.garagePreview.stop();
    const diffLabel = (w) => w < 14 ? "HARD" : w < 16 ? "MEDIUM" : "EASY";
    const diffClass = (w) => w < 14 ? "diff-elite" : w < 16 ? "diff-street" : "diff-rookie";

    this.root.innerHTML = `
      <div class="screen-card wide-card">
        <div class="card-header"><h2>SELECT TRACK</h2></div>
        <p class="screen-sub">Choose environment and circuit</p>
        <div class="track-grid">
          ${TRACK_ORDER.map((id) => {
            const t      = TRACK_PROFILES[id];
            const active = state.selectedTrack === id;
            return `
              <button class="track-card ${active ? "active" : ""}" data-track="${id}">
                <div class="track-badge ${diffClass(t.width)}">${diffLabel(t.width)}</div>
                <div class="track-name">${t.name}</div>
                <div class="track-type">${t.type}</div>
                <div class="track-biome-tag">${t.biome}</div>
                ${active ? '<div class="track-selected-mark">✓ SELECTED</div>' : ""}
              </button>`;
          }).join("")}
        </div>
        <div class="screen-actions two-col">
          <button class="btn-secondary" data-action="open-modes">← MODES</button>
          <button class="btn-start"     data-action="start-race">▶ RACE NOW</button>
        </div>
      </div>
    `;
  }

  // ── Settings ──────────────────────────────────────────────────────────────

  renderSettings(state) {
    const envOpts = this.callbacks.getEnvironmentOptions()
      .map((o) => `<option ${state.environmentPreset === o.id ? "selected" : ""} value="${o.id}">${o.name}</option>`)
      .join("");
    const assistOpts = ["OFF", "LOW", "MED", "HIGH"]
      .map((v) => `<option ${state.driftAssist === v ? "selected" : ""} value="${v}">${v}</option>`)
      .join("");
    this.garagePreview.stop();
    this.root.innerHTML = `
      <div class="screen-card wide-card settings-card">
        <div class="card-header"><h2>SETTINGS</h2></div>
        <p class="screen-sub">Gameplay, controls and graphics</p>
        <div class="settings-layout">
          <div class="settings-pane">
            <div class="settings-group">
              <div class="settings-group-title">GAMEPLAY</div>
              <div class="settings-row">
                <label>Drift Assist</label>
                <select id="assist-select" class="styled-select">${assistOpts}</select>
              </div>
              <div class="settings-row">
                <label>AI Difficulty</label>
                <select id="ai-select" class="styled-select">
                  <option ${state.aiDifficulty === "ROOKIE" ? "selected" : ""} value="ROOKIE">ROOKIE</option>
                  <option ${state.aiDifficulty === "STREET" ? "selected" : ""} value="STREET">STREET</option>
                  <option ${state.aiDifficulty === "ELITE"  ? "selected" : ""} value="ELITE">ELITE</option>
                </select>
              </div>
              <div class="settings-row">
                <label>Environment</label>
                <select id="env-select" class="styled-select">${envOpts}</select>
              </div>
            </div>
            <div class="settings-group">
              <div class="settings-group-title">CONTROLS</div>
              <div class="controls-grid">
                <div class="ctrl-row"><kbd>W / ↑</kbd><span>Throttle</span></div>
                <div class="ctrl-row"><kbd>S / ↓</kbd><span>Brake / Reverse</span></div>
                <div class="ctrl-row"><kbd>A D / ←→</kbd><span>Steer</span></div>
                <div class="ctrl-row"><kbd>Shift</kbd><span>Drift</span></div>
                <div class="ctrl-row"><kbd>Space</kbd><span>Nitro Boost</span></div>
                <div class="ctrl-row"><kbd>Tab / C</kbd><span>Cycle Camera</span></div>
                <div class="ctrl-row"><kbd>1–4</kbd><span>Direct Camera</span></div>
                <div class="ctrl-row"><kbd>R</kbd><span>Restart Race</span></div>
                <div class="ctrl-row"><kbd>P / Esc</kbd><span>Pause</span></div>
                <div class="ctrl-row"><kbd>F1–F5</kbd><span>Switch Track</span></div>
              </div>
            </div>
          </div>
        </div>
        <div class="screen-actions">
          <button class="btn-secondary" data-action="close-panel">← BACK</button>
        </div>
      </div>
    `;
  }

  // ── Career ────────────────────────────────────────────────────────────────

  renderCareer(state) {
    const missions = state.profile?.career?.missions ?? {};
    this.garagePreview.stop();
    this.root.innerHTML = `
      <div class="screen-card wide-card">
        <div class="card-header"><h2>CAREER</h2></div>
        <p class="screen-sub">Complete missions to earn coins and rewards</p>
        <div class="mission-list">
          ${Object.values(missions).map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            return `
              <div class="mission-card ${m.completed ? "done" : ""}">
                <div class="mission-left">
                  <div class="mission-icon">${m.completed ? "✓" : "◎"}</div>
                </div>
                <div class="mission-right">
                  <div class="mission-title">${m.title}</div>
                  <div class="mission-meta">${m.progress.toLocaleString()} / ${m.target.toLocaleString()} &nbsp;·&nbsp; Reward: <span class="mission-reward">◈ ${m.reward}</span></div>
                  <div class="mission-bar"><div class="mission-fill" style="width:${pct}%"></div></div>
                </div>
              </div>`;
          }).join("")}
        </div>
        <div class="screen-actions two-col">
          <button class="btn-secondary" data-action="close-panel">← BACK</button>
          <button class="btn-primary"   data-action="open-modes">RACE FOR MISSIONS →</button>
        </div>
      </div>
    `;
  }

  // ── Multiplayer ───────────────────────────────────────────────────────────

  renderMultiplayer() {
    this.garagePreview.stop();
    this.root.innerHTML = `
      <div class="screen-card wide-card">
        <div class="card-header"><h2>ONLINE LOBBY</h2><span class="coming-soon-badge">COMING SOON</span></div>
        <p class="screen-sub">Multiplayer infrastructure is ready — matchmaking in development</p>
        <div class="lobby-grid">
          <div class="lobby-panel">
            <div class="lobby-title">🏠 ROOM</div>
            <button class="btn-secondary" disabled>Create Room</button>
            <button class="btn-secondary" disabled>Join Room</button>
            <button class="btn-secondary" disabled>Invite Friends</button>
          </div>
          <div class="lobby-panel">
            <div class="lobby-title">👥 PLAYERS</div>
            <div class="lobby-player you">YOU <span class="player-status">HOST</span></div>
            <div class="lobby-player">NeoRider</div>
            <div class="lobby-player">CityGhost</div>
            <div class="lobby-player empty">Waiting…</div>
          </div>
          <div class="lobby-panel">
            <div class="lobby-title">⚡ READY</div>
            <button class="btn-ready" disabled>READY UP</button>
            <button class="btn-secondary" data-action="open-modes">Solo Practice</button>
          </div>
        </div>
        <div class="screen-actions">
          <button class="btn-secondary" data-action="close-panel">← BACK</button>
        </div>
      </div>
    `;
  }

  // ── Leaderboard ───────────────────────────────────────────────────────────

  renderLeaderboard(state) {
    this.garagePreview.stop();

    // Default to the player's currently selected track, or first track
    if (!this._lbTrack) {
      this._lbTrack = state.selectedTrack ?? TRACK_ORDER[0];
    }

    const entries     = this.callbacks.getLeaderboard(this._lbTrack);
    const playerName  = state.profile?.username ?? "Racer";

    const tabs = TRACK_ORDER.map((id) => {
      const t = TRACK_PROFILES[id];
      return `
        <button class="lb-tab ${this._lbTrack === id ? "active" : ""}" data-lb-track="${id}">
          ${t.name}
        </button>`;
    }).join("");

    const rows = entries.length === 0
      ? `<div class="lb-empty">No times recorded yet — race to set the first record!</div>`
      : entries.map((e, i) => {
          const isPlayer  = e.name === playerName;
          const rankColor = RANK_COLORS[i] ?? "#aad6ff";
          const medal     = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : "";
          return `
            <div class="lb-row ${isPlayer ? "mine" : ""}">
              <span class="lb-rank" style="color:${rankColor}">${medal || `#${i + 1}`}</span>
              <span class="lb-name">${e.name}${isPlayer ? ' <span class="lb-you">YOU</span>' : ""}</span>
              <span class="lb-time">${fmt(e.time)}</span>
              <span class="lb-car">${CAR_VARIANTS[e.car]?.name ?? e.car}</span>
              <span class="lb-diff diff-badge diff-${(e.aiDifficulty ?? "STREET").toLowerCase()}">${e.aiDifficulty}</span>
              <span class="lb-date">${e.date ?? ""}</span>
            </div>`;
        }).join("");

    this.root.innerHTML = `
      <div class="screen-card wide-card lb-shell">
        <div class="card-header">
          <h2>🏆 LEADERBOARD</h2>
        </div>
        <p class="screen-sub">Top ${Math.max(entries.length, 10)} times per track • Fastest laps on record</p>
        <div class="lb-track-tabs">${tabs}</div>
        <div class="lb-table-wrap">
          <div class="lb-header">
            <span>RANK</span><span>PLAYER</span><span>TIME</span><span>CAR</span><span>AI</span><span>DATE</span>
          </div>
          <div class="lb-body">${rows}</div>
        </div>
        <div class="screen-actions two-col">
          <button class="btn-secondary" data-action="close-panel">← BACK</button>
          <button class="btn-primary"   data-action="start-race">▶ RACE NOW</button>
        </div>
      </div>
    `;
  }

  // ── Pause ────────────────────────────────────────────────────────────────

  renderPause(state) {
    const aiCrashes = state.aiCrashes ?? 0;
    this.root.innerHTML = `
      <div class="pause-overlay">
        <div class="screen-card pause-card">
          <h2 style="font-size:32px; margin-bottom:20px; text-align:center; color:#16d8ff">GAME PAUSED</h2>
          <div style="text-align:center; margin-bottom:16px; color:#aad6ff; font-size:14px;">
            <div>Opponent Crashes: <strong style="color:#ff5da2">${aiCrashes}/5</strong></div>
          </div>
          <div class="screen-actions" style="flex-direction:column; gap:12px;">
            <button class="btn-primary" data-action="resume-race" style="width:100%; padding:14px">▶ RESUME RACE</button>
            <button class="btn-secondary" data-action="leave-race" style="width:100%; padding:14px">✕ LEAVE GAME</button>
          </div>
        </div>
      </div>
    `;
  }

  // ── Results ───────────────────────────────────────────────────────────────

  renderResults(result) {
    this.garagePreview.stop();
    const rewards       = result.rewards ?? {};
    const isWin         = result.position === "P1/2";
    const lbEntries     = result.leaderboard ?? [];
    const lbRank        = result.leaderboardRank;
    const missionUnlocks = rewards.missionUnlocks ?? [];

    const lbPreview = lbEntries.slice(0, 5).map((e, i) => {
      const isCurrent = lbRank === i + 1;
      return `
        <div class="result-lb-row ${isCurrent ? "result-lb-highlight" : ""}">
          <span class="result-lb-rank">${RANK_COLORS[i] ? `<span style="color:${RANK_COLORS[i]}">#${i+1}</span>` : `#${i+1}`}</span>
          <span class="result-lb-name">${e.name}</span>
          <span class="result-lb-time">${fmt(e.time)}</span>
        </div>`;
    }).join("");

    this.root.innerHTML = `
      <div class="screen-card results-card">
        <div class="result-banner ${isWin ? "result-banner--win" : "result-banner--loss"}">
          ${isWin ? "🏆 VICTORY" : "RACE COMPLETE"}
        </div>

        <div class="result-main">
          <div class="result-pos-block">
            <div class="result-pos ${isWin ? "pos-win" : "pos-loss"}">${result.position ?? "P2/2"}</div>
            <div class="result-pos-label">POSITION</div>
          </div>
          <div class="result-times">
            <div class="result-time-row">
              <span class="rt-label">RACE TIME</span>
              <span class="rt-value">${result.timeText ?? "00:00.000"}</span>
            </div>
            <div class="result-time-row">
              <span class="rt-label">BEST TIME</span>
              <span class="rt-value rt-best">${result.bestText ?? "N/A"}</span>
            </div>
            ${lbRank ? `
            <div class="result-time-row">
              <span class="rt-label">LEADERBOARD</span>
              <span class="rt-value rt-rank" style="color:${RANK_COLORS[(lbRank-1)] ?? "#aad6ff"}">#${lbRank} ON TRACK</span>
            </div>` : ""}
          </div>
        </div>

        <div class="result-rewards">
          <div class="reward-row"><span>◈ COINS</span><strong id="coins-count">0</strong></div>
          <div class="reward-row"><span>$ CASH</span><strong id="cash-count">0</strong></div>
          <div class="reward-row"><span>⚡ XP</span><strong id="xp-count">0</strong></div>
        </div>

        ${missionUnlocks.length ? `
        <div class="mission-unlocks">
          ${missionUnlocks.map((m) => `
            <div class="mission-unlock-row">🎯 Mission: <strong>${m.title}</strong> +◈${m.reward}</div>`).join("")}
        </div>` : ""}

        ${lbPreview ? `
        <div class="result-lb-preview">
          <div class="result-lb-title">📋 ${TRACK_PROFILES[result.trackId]?.name ?? "Track"} Top Times</div>
          ${lbPreview}
        </div>` : ""}

        <div class="result-meta">${result.trackName ?? "Track"} · ${result.aiDifficulty ?? ""}</div>

        <div class="screen-actions two-col">
          <button class="btn-secondary" data-action="replay">↺ REPLAY</button>
          <button class="btn-primary"   data-action="close-panel">MENU →</button>
        </div>
      </div>
    `;

    this.animateCounter("coins-count", rewards.coins ?? 0);
    this.animateCounter("cash-count",  rewards.cash  ?? 0);
    this.animateCounter("xp-count",    rewards.xp    ?? 0);
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  animateCounter(id, to) {
    const el = this.root.querySelector(`#${id}`);
    if (!el) return;
    const start = performance.now();
    const dur   = 700;
    const step  = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      el.textContent = `+${Math.floor(to * eased)}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  playUiTone(freq, dur) {
    try {
      if (!this.audioCtx) this.audioCtx = new window.AudioContext();
      const o = this.audioCtx.createOscillator();
      const g = this.audioCtx.createGain();
      o.type = "triangle";
      o.frequency.value = freq;
      g.gain.value = 0.012;
      o.connect(g);
      g.connect(this.audioCtx.destination);
      o.start();
      o.stop(this.audioCtx.currentTime + dur);
    } catch { /* audio not available */ }
  }

  prettyMode(id = "AI_RACE") {
    const map = { AI_RACE: "Quick Race", TIME_TRIAL: "Time Trial", DRIFT_CHALLENGE: "Drift Zone", ENDLESS: "Endless" };
    return map[id] ?? "Quick Race";
  }

  hide() { this.garagePreview.stop(); this.root.style.display = "none"; }
  show() { this.root.style.display = "grid"; }
}
