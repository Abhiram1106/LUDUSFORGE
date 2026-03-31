const SETTINGS_KEY    = "neon_drift_settings_v1";
const BEST_KEY        = "neon_drift_best_v1";
const PROFILE_KEY     = "neon_drift_profile_v1";
const LEADERBOARD_KEY = "neon_drift_leaderboard_v1";
const MAX_LB_ENTRIES  = 10;

const DEFAULT_PROFILE = {
  username: "Racer",
  coins: 5800,
  cash: 10500,
  xp: 0,
  level: 1,
  unlockedCars: ["GT"],
  trackHistory: [],
  career: {
    missions: {
      FIRST_WIN: { title: "Win 1 Race", target: 1, progress: 0, reward: 400, completed: false },
      DRIFT_ACE: { title: "Score 1200 Drift", target: 1200, progress: 0, reward: 700, completed: false },
      TRACK_SCOUT: { title: "Race on 3 Tracks", target: 3, progress: 0, reward: 500, completed: false }
    }
  }
};

export class SaveManager {
  loadSettings() {
    try {
      return JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}");
    } catch {
      return {};
    }
  }

  saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  loadBestTimes() {
    try {
      return JSON.parse(localStorage.getItem(BEST_KEY) ?? "{}");
    } catch {
      return {};
    }
  }

  saveBestTime(trackId, seconds) {
    const existing = this.loadBestTimes();
    const prev = existing[trackId];
    if (typeof prev === "number" && prev <= seconds) return prev;
    existing[trackId] = seconds;
    localStorage.setItem(BEST_KEY, JSON.stringify(existing));
    return seconds;
  }

  loadProfile() {
    try {
      const raw = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}");
      const unlocked = Array.isArray(raw.unlockedCars) ? raw.unlockedCars : DEFAULT_PROFILE.unlockedCars;
      const merged = {
        ...DEFAULT_PROFILE,
        ...raw,
        unlockedCars: Array.from(new Set(["GT", ...unlocked]))
      };
      merged.career = merged.career ?? structuredClone(DEFAULT_PROFILE.career);
      merged.career.missions = { ...structuredClone(DEFAULT_PROFILE.career.missions), ...(merged.career.missions ?? {}) };
      return merged;
    } catch {
      return structuredClone(DEFAULT_PROFILE);
    }
  }

  saveProfile(profile) {
    const safe = {
      ...DEFAULT_PROFILE,
      ...profile,
      unlockedCars: Array.from(new Set(["GT", ...(profile.unlockedCars ?? [])]))
    };
    safe.career = safe.career ?? structuredClone(DEFAULT_PROFILE.career);
    safe.career.missions = { ...structuredClone(DEFAULT_PROFILE.career.missions), ...(safe.career.missions ?? {}) };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(safe));
    return safe;
  }

  canAfford(profile, amount) {
    return (profile.coins ?? 0) >= amount;
  }

  tryUnlockCar(profile, carId, cost) {
    const next = { ...profile, unlockedCars: [...(profile.unlockedCars ?? [])] };
    if (next.unlockedCars.includes(carId)) return { ok: true, profile: next };
    if (!this.canAfford(next, cost)) return { ok: false, profile: next };
    next.coins = Math.max(0, (next.coins ?? 0) - cost);
    next.unlockedCars.push(carId);
    return { ok: true, profile: this.saveProfile(next) };
  }

  // ── Leaderboard ──────────────────────────────────────────────────────────
  loadLeaderboard() {
    try { return JSON.parse(localStorage.getItem(LEADERBOARD_KEY) ?? "{}"); }
    catch { return {}; }
  }

  /** Returns the final sorted top-10 list for the track after inserting entry. */
  saveLeaderboardEntry(trackId, entry) {
    // entry: { name, time, car, aiDifficulty, date }
    const board = this.loadLeaderboard();
    if (!Array.isArray(board[trackId])) board[trackId] = [];
    board[trackId].push(entry);
    board[trackId].sort((a, b) => a.time - b.time);
    if (board[trackId].length > MAX_LB_ENTRIES) board[trackId].length = MAX_LB_ENTRIES;
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(board));
    return board[trackId];
  }

  getTrackLeaderboard(trackId) {
    const board = this.loadLeaderboard();
    return board[trackId] ?? [];
  }

  // ── Race rewards ─────────────────────────────────────────────────────────
  applyRaceRewards(profile, { position, aiDifficulty, mode, finished, driftPoints = 0, trackId = "DOWNTOWN_LOOP" }) {
    const diffMul = aiDifficulty === "ELITE" ? 1.4 : aiDifficulty === "STREET" ? 1.15 : 1;
    const placeMul = position === "P1/2" ? 1.3 : position === "P2/2" ? 1 : 0.8;
    const modeMul = mode === "DRIFT_CHALLENGE" ? 1.2 : mode === "TIME_TRIAL" ? 1.1 : 1;
    const finishMul = finished ? 1 : 0.6;

    const coins = Math.round(380 * diffMul * placeMul * modeMul * finishMul);
    const cash = Math.round(220 * diffMul * placeMul * finishMul);
    const xp = Math.round(140 * diffMul * placeMul * modeMul);

    const next = {
      ...profile,
      career: {
        ...profile.career,
        missions: { ...(profile.career?.missions ?? DEFAULT_PROFILE.career.missions) }
      },
      trackHistory: Array.from(new Set([...(profile.trackHistory ?? []), trackId]))
    };
    next.coins = (next.coins ?? 0) + coins;
    next.cash = (next.cash ?? 0) + cash;
    next.xp = (next.xp ?? 0) + xp;
    next.level = 1 + Math.floor((next.xp ?? 0) / 500);

    const missions = next.career.missions;
    missions.FIRST_WIN.progress = Math.min(missions.FIRST_WIN.target, missions.FIRST_WIN.progress + (position === "P1/2" ? 1 : 0));
    missions.DRIFT_ACE.progress = Math.min(missions.DRIFT_ACE.target, missions.DRIFT_ACE.progress + Math.round(driftPoints));
    missions.TRACK_SCOUT.progress = Math.min(missions.TRACK_SCOUT.target, next.trackHistory.length);

    const missionUnlocks = [];
    Object.entries(missions).forEach(([id, mission]) => {
      if (!mission.completed && mission.progress >= mission.target) {
        mission.completed = true;
        next.coins += mission.reward;
        missionUnlocks.push({ id, title: mission.title, reward: mission.reward });
      }
    });

    return {
      profile: this.saveProfile(next),
      reward: { coins, cash, xp, missionUnlocks }
    };
  }
}
