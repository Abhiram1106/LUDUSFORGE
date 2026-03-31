export const GAME_CONFIG = {
  simulation: {
    fixedDelta: 1 / 120
  },
  race: {
    defaultLapCount: 3
  },
  ai: {
    difficulties: ["ROOKIE", "STREET", "ELITE"],
    profiles: {
      ROOKIE: {
        baseSpeed: 35,
        lookAhead: 0.015,
        cornerSlowdown: 1.6,
        recovery: 1.4
      },
      STREET: {
        baseSpeed: 42,
        lookAhead: 0.02,
        cornerSlowdown: 1.15,
        recovery: 1.8
      },
      ELITE: {
        baseSpeed: 49,
        lookAhead: 0.03,
        cornerSlowdown: 0.82,
        recovery: 2.3
      }
    }
  },
  car: {
    maxForwardSpeed: 62,
    maxReverseSpeed: 16
  },
  track: {
    width: 18,
    softBoundaryPadding: 2.4,
    hardBoundaryPadding: 8.5
  }
};
