import * as THREE from "three";

export const TRACK_PROFILES = {
  DOWNTOWN_LOOP: {
    id: "DOWNTOWN_LOOP",
    name: "Downtown Loop",
    type: "CIRCUIT",
    biome: "CITY",
    width: 18,
    points: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(95, 0, 48),
      new THREE.Vector3(210, 0, 16),
      new THREE.Vector3(260, 0, -82),
      new THREE.Vector3(170, 0, -184),
      new THREE.Vector3(36, 0, -200),
      new THREE.Vector3(-90, 0, -120),
      new THREE.Vector3(-152, 0, -12),
      new THREE.Vector3(-98, 0, 112)
    ],
    palette: { road: 0x161c2b, roadEmissive: 0x071022, leftBarrier: 0xff5d3f, rightBarrier: 0x00ebff }
    ,
    quality: { smoothIterations: 2, samples: 1200, camberAmplitude: 0.12 }
  },
  COASTAL_RUN: {
    id: "COASTAL_RUN",
    name: "Coastal Run",
    type: "SPRINT",
    biome: "CITY",
    width: 16.5,
    points: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(110, 2, 30),
      new THREE.Vector3(230, 8, 5),
      new THREE.Vector3(290, 4, -80),
      new THREE.Vector3(260, 1, -170),
      new THREE.Vector3(165, -3, -230),
      new THREE.Vector3(40, -2, -250),
      new THREE.Vector3(-88, 0, -220),
      new THREE.Vector3(-175, 2, -132),
      new THREE.Vector3(-146, 3, -15),
      new THREE.Vector3(-80, 2, 68)
    ],
    palette: { road: 0x151c24, roadEmissive: 0x0a1a22, leftBarrier: 0xffc157, rightBarrier: 0x6ffbff },
    quality: { smoothIterations: 2, samples: 1250, camberAmplitude: 0.1 }
  },
  MID_CITY_SPIRAL: {
    id: "MID_CITY_SPIRAL",
    name: "Mid City Spiral",
    type: "CIRCUIT",
    biome: "CITY",
    width: 15.2,
    points: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(68, 4, 78),
      new THREE.Vector3(174, 14, 120),
      new THREE.Vector3(254, 20, 42),
      new THREE.Vector3(222, 12, -90),
      new THREE.Vector3(134, 2, -130),
      new THREE.Vector3(24, -10, -88),
      new THREE.Vector3(-78, -14, -34),
      new THREE.Vector3(-148, -8, 24),
      new THREE.Vector3(-92, 0, 98)
    ],
    palette: { road: 0x1a1930, roadEmissive: 0x1a0f31, leftBarrier: 0xffa23c, rightBarrier: 0x67e6ff },
    quality: { smoothIterations: 2, samples: 1250, camberAmplitude: 0.11 }
  },
  HIGHLAND_RING: {
    id: "HIGHLAND_RING",
    name: "Highland Ring",
    type: "CIRCUIT",
    biome: "FOREST",
    width: 14.2,
    points: [
      new THREE.Vector3(0, 5, 0),
      new THREE.Vector3(90, 10, 70),
      new THREE.Vector3(188, 14, 40),
      new THREE.Vector3(242, 9, -25),
      new THREE.Vector3(212, 3, -118),
      new THREE.Vector3(112, 0, -178),
      new THREE.Vector3(10, -4, -168),
      new THREE.Vector3(-92, -2, -130),
      new THREE.Vector3(-145, 4, -48),
      new THREE.Vector3(-120, 8, 46),
      new THREE.Vector3(-58, 9, 96)
    ],
    palette: { road: 0x171920, roadEmissive: 0x111721, leftBarrier: 0x99ff66, rightBarrier: 0x45d8ff },
    quality: { smoothIterations: 2, samples: 1300, camberAmplitude: 0.13 }
  },
  DEEP_LANES: {
    id: "DEEP_LANES",
    name: "Deep Lanes",
    type: "DRIFT_ZONE",
    biome: "DESERT",
    width: 12.6,
    points: [
      new THREE.Vector3(0, -3, 0),
      new THREE.Vector3(60, -4, 35),
      new THREE.Vector3(138, -6, 30),
      new THREE.Vector3(180, -10, -45),
      new THREE.Vector3(146, -12, -132),
      new THREE.Vector3(64, -14, -174),
      new THREE.Vector3(-22, -13, -154),
      new THREE.Vector3(-92, -10, -92),
      new THREE.Vector3(-124, -8, -15),
      new THREE.Vector3(-94, -7, 72),
      new THREE.Vector3(-20, -5, 98)
    ],
    palette: { road: 0x11121b, roadEmissive: 0x140b24, leftBarrier: 0xca52ff, rightBarrier: 0xffffff },
    quality: { smoothIterations: 3, samples: 1350, camberAmplitude: 0.09 }
  }
};

export const TRACK_ORDER = ["DOWNTOWN_LOOP", "COASTAL_RUN", "MID_CITY_SPIRAL", "HIGHLAND_RING", "DEEP_LANES"];
