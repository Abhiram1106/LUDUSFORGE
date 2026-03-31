const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = Math.floor(seconds % 60).toString().padStart(2, "0");
  const ms   = Math.floor((seconds % 1) * 1000).toString().padStart(3, "0");
  return `${mins}:${secs}.${ms}`;
};

export class DebugHUD {
  constructor() {
    this.root = document.createElement("div");
    this.root.className = "hud-shell race-hud";
    this.root.innerHTML = `
      <div class="hud-rank">
        <div class="pos-main"><span id="hud-pos-num">1</span><span class="pos-total">/2</span></div>
        <div id="hud-lap" class="lap-small">LAP 1/3</div>
        <div id="hud-board" class="board-list">
          <div class="board-row" id="board-row-0"><span class="br-rank">1</span><span class="br-name">YOU</span><span class="br-gap">LEAD</span></div>
          <div class="board-row" id="board-row-1"><span class="br-rank">2</span><span class="br-name">AI</span><span class="br-gap">+0.0s</span></div>
        </div>
      </div>

      <div class="hud-top-right">
        <div id="hud-time" class="time-main">00:00.000</div>
        <div id="hud-progress" class="progress-main">0%</div>
      </div>

      <div class="hud-bottom">
        <div class="nitro-wrap">
          <div class="nitro-label">NITRO</div>
          <div class="nitro-bar"><div id="hud-nitro-fill" class="nitro-fill"></div></div>
        </div>
      </div>

      <div class="hud-speedo">
        <div id="speed-ring" class="speed-ring large">
          <div class="speed-core">
            <div id="debug-speed" class="speed-value">0</div>
            <div class="speed-unit">km/h</div>
            <div id="debug-gear" class="gear-mini">G1</div>
          </div>
        </div>
      </div>

      <div id="result-card" class="result-card hidden">
        <div class="result-title">RACE COMPLETE</div>
        <div id="result-pos" class="result-pos">P1/2</div>
        <div id="result-time" class="result-time">TIME 00:00.000</div>
        <div id="result-track" class="result-track">TRACK Downtown Loop</div>
        <div class="result-hint">Press R to restart</div>
      </div>
    `;
    document.body.appendChild(this.root);

    // Cache every DOM ref once — zero querySelector calls at runtime
    this._posNum     = this.root.querySelector("#hud-pos-num");
    this._posTotal   = this.root.querySelector(".pos-total");
    this._lap        = this.root.querySelector("#hud-lap");
    this._time       = this.root.querySelector("#hud-time");
    this._progress   = this.root.querySelector("#hud-progress");
    this._speedRing  = this.root.querySelector("#speed-ring");
    this._speedVal   = this.root.querySelector("#debug-speed");
    this._gearVal    = this.root.querySelector("#debug-gear");
    this._nitroFill  = this.root.querySelector("#hud-nitro-fill");
    this._resultCard = this.root.querySelector("#result-card");
    this._resultPos  = this.root.querySelector("#result-pos");
    this._resultTime = this.root.querySelector("#result-time");
    this._resultTrack= this.root.querySelector("#result-track");

    // Fixed 2 leaderboard rows — no innerHTML rebuilds each frame
    this._boardRows = [
      {
        rank: this.root.querySelector("#board-row-0 .br-rank"),
        name: this.root.querySelector("#board-row-0 .br-name"),
        gap:  this.root.querySelector("#board-row-0 .br-gap")
      },
      {
        rank: this.root.querySelector("#board-row-1 .br-rank"),
        name: this.root.querySelector("#board-row-1 .br-name"),
        gap:  this.root.querySelector("#board-row-1 .br-gap")
      }
    ];

    // Previous-value cache to skip redundant DOM writes
    this._prev = {
      posNum: "", lap: "", time: "", progress: "",
      speed: -1, gear: -1, nitro: -1, showResult: null
    };
  }

  update(telemetry) {
    const p = this._prev;

    // Position number
    const posNum = (telemetry.positionLabel ?? "P1/2").replace("P", "").split("/")[0] ?? "1";
    if (posNum !== p.posNum) { this._posNum.textContent = posNum; p.posNum = posNum; }

    // Lap
    const lapText = `LAP ${telemetry.currentLap}/${telemetry.totalLaps}`;
    if (lapText !== p.lap) { this._lap.textContent = lapText; p.lap = lapText; }

    // Race time
    const timeText = formatTime(telemetry.raceTime);
    if (timeText !== p.time) { this._time.textContent = timeText; p.time = timeText; }

    // Progress
    const progressText = `${telemetry.raceProgressPct ?? 0}%`;
    if (progressText !== p.progress) { this._progress.textContent = progressText; p.progress = progressText; }

    // Speedometer ring + numeric speed
    const speedPct = Math.max(0, Math.min(100, (telemetry.speedKmh ?? 0) / 3.2));
    this._speedRing.style.setProperty("--speed-pct", `${speedPct.toFixed(1)}%`);
    if (telemetry.speedKmh !== p.speed) {
      this._speedVal.textContent = `${telemetry.speedKmh}`;
      p.speed = telemetry.speedKmh;
    }

    // Gear
    if (telemetry.gear !== p.gear) {
      this._gearVal.textContent = `G${telemetry.gear}`;
      p.gear = telemetry.gear;
    }

    // Nitro bar (only update when change > 0.5%)
    const nitro = Math.max(0, Math.min(100, telemetry.boostCharge ?? 0));
    if (Math.abs(nitro - p.nitro) > 0.5) {
      this._nitroFill.style.width = `${nitro.toFixed(1)}%`;
      p.nitro = nitro;
    }

    // Leaderboard — targeted text node writes, no innerHTML
    const rows = telemetry.leaderboardRows ?? [];
    for (let i = 0; i < 2; i++) {
      const row = rows[i];
      const el  = this._boardRows[i];
      if (!row || !el) continue;
      const rankStr = String(i + 1);
      if (el.rank.textContent !== rankStr) el.rank.textContent = rankStr;
      if (el.name.textContent !== row.name) el.name.textContent = row.name;
      if (el.gap.textContent  !== row.gap)  el.gap.textContent  = row.gap;
    }

    // Result card
    const showResult = Boolean(telemetry.showResult);
    if (showResult !== p.showResult) {
      this._resultCard.classList.toggle("hidden", !showResult);
      p.showResult = showResult;
    }
    if (showResult) {
      this._resultPos.textContent   = telemetry.finalPosition;
      this._resultTime.textContent  = `TIME ${formatTime(telemetry.finalTime)}`;
      this._resultTrack.textContent = `TRACK ${telemetry.trackName} | AI ${telemetry.aiDifficulty}`;
    }
  }
}
