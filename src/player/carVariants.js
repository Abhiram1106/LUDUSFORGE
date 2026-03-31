export const CAR_VARIANTS = {
  GT: {
    id: "GT",
    name: "Neon GT",
    class: "SPORTS",
    color: 0x1f2e47,
    emissive: 0x2052cf,
    accelMul: 1,
    maxSpeedMul: 1,
    gripMul: 1,
    dragMul: 1,
    wingScale: 1,
    unlockCost: 0
  },
  MUSCLE: {
    id: "MUSCLE",
    name: "Vortex Muscle",
    class: "MUSCLE",
    color: 0x3a2a2a,
    emissive: 0xff6a40,
    accelMul: 1.04,
    maxSpeedMul: 1.02,
    gripMul: 0.9,
    dragMul: 1.03,
    wingScale: 0.9,
    unlockCost: 1800
  },
  HYPER: {
    id: "HYPER",
    name: "Hyper Flux",
    class: "HYPERCAR",
    color: 0x293535,
    emissive: 0x21d2d9,
    accelMul: 1.08,
    maxSpeedMul: 1.12,
    gripMul: 0.95,
    dragMul: 0.92,
    wingScale: 0.85,
    unlockCost: 4200
  },
  DRIFT: {
    id: "DRIFT",
    name: "Drift Spectre",
    class: "DRIFT",
    color: 0x35274d,
    emissive: 0xc15dff,
    accelMul: 0.95,
    maxSpeedMul: 0.94,
    gripMul: 1.15,
    dragMul: 1.08,
    wingScale: 1.2,
    unlockCost: 2600
  },
  TRUCK: {
    id: "TRUCK",
    name: "Titan Hauler",
    class: "TRUCK",
    color: 0x2d3642,
    emissive: 0x2f9bff,
    accelMul: 0.8,
    maxSpeedMul: 0.86,
    gripMul: 1.06,
    dragMul: 1.2,
    wingScale: 0.6,
    unlockCost: 3200
  }
};

export const CAR_ORDER = ["GT", "MUSCLE", "DRIFT", "HYPER", "TRUCK"];
