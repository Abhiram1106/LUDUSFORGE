import * as THREE from "three";

const ENV_PRESETS = {
  CITY_DAY_SUNNY: {
    name: "City Day Sunny",
    biome: "CITY",
    season: "neutral",
    weather: "SUNNY",
    skyTop: 0x8fd3ff,
    skyMid: 0x68b6f0,
    skyBottom: 0xd6efff,
    fogColor: 0xcde8ff,
    fogDensity: 0.0018,
    ambient: 0.95,
    hemi: 1.2,
    key: 2.2,
    fillMagenta: 12,
    fillCyan: 12,
    cityEmissive: 0x255299,
    cityEmissiveIntensity: 0.2,
    driving: { gripMul: 1, dragMul: 1, roadWetness: 0, visibility: 1 }
  },
  CITY_NIGHT_NEON: {
    name: "City Night Neon",
    biome: "CITY",
    season: "neutral",
    weather: "NIGHT",
    skyTop: 0x1b2d58,
    skyMid: 0x0d1a3a,
    skyBottom: 0x050911,
    fogColor: 0x071021,
    fogDensity: 0.0038,
    ambient: 0.62,
    hemi: 0.95,
    key: 1.75,
    fillMagenta: 56,
    fillCyan: 52,
    cityEmissive: 0x3d74ff,
    cityEmissiveIntensity: 0.62,
    driving: { gripMul: 0.98, dragMul: 1.02, roadWetness: 0.1, visibility: 0.82 }
  },
  CITY_RAIN_STORM: {
    name: "City Rain",
    biome: "CITY",
    season: "neutral",
    weather: "RAIN",
    skyTop: 0x3f5f89,
    skyMid: 0x243d5f,
    skyBottom: 0x111c2e,
    fogColor: 0x243b57,
    fogDensity: 0.0052,
    ambient: 0.74,
    hemi: 0.82,
    key: 1.3,
    fillMagenta: 8,
    fillCyan: 28,
    cityEmissive: 0x3678bf,
    cityEmissiveIntensity: 0.44,
    driving: { gripMul: 0.88, dragMul: 1.08, roadWetness: 0.92, visibility: 0.72 }
  },
  FOREST_SPRING_DAY: {
    name: "Forest Spring",
    biome: "FOREST",
    season: "spring",
    weather: "SUNNY",
    skyTop: 0x93c9ff,
    skyMid: 0x7fb4f2,
    skyBottom: 0xd3ecff,
    fogColor: 0xc7e3ff,
    fogDensity: 0.0022,
    ambient: 1.02,
    hemi: 1.28,
    key: 2.1,
    fillMagenta: 6,
    fillCyan: 18,
    cityEmissive: 0x27476f,
    cityEmissiveIntensity: 0.12,
    driving: { gripMul: 0.96, dragMul: 1.03, roadWetness: 0.15, visibility: 0.95 }
  },
  FOREST_FOG_DUSK: {
    name: "Forest Fog",
    biome: "FOREST",
    season: "autumn",
    weather: "FOG",
    skyTop: 0x65758c,
    skyMid: 0x516279,
    skyBottom: 0x394455,
    fogColor: 0x606f81,
    fogDensity: 0.0082,
    ambient: 0.72,
    hemi: 0.82,
    key: 1.15,
    fillMagenta: 4,
    fillCyan: 8,
    cityEmissive: 0x3f4f64,
    cityEmissiveIntensity: 0.08,
    driving: { gripMul: 0.92, dragMul: 1.06, roadWetness: 0.35, visibility: 0.55 }
  },
  DESERT_SUNNY_HEAT: {
    name: "Desert Sunny",
    biome: "DESERT",
    season: "neutral",
    weather: "SUNNY",
    skyTop: 0xffd39b,
    skyMid: 0xffbc74,
    skyBottom: 0xf7e2b6,
    fogColor: 0xd5b07c,
    fogDensity: 0.0026,
    ambient: 1.06,
    hemi: 1.05,
    key: 2.35,
    fillMagenta: 2,
    fillCyan: 7,
    cityEmissive: 0x5c4f43,
    cityEmissiveIntensity: 0.05,
    driving: { gripMul: 0.9, dragMul: 1.05, roadWetness: 0, visibility: 0.96 }
  },
  DESERT_NIGHT_COOL: {
    name: "Desert Night",
    biome: "DESERT",
    season: "neutral",
    weather: "NIGHT",
    skyTop: 0x19253c,
    skyMid: 0x10192b,
    skyBottom: 0x060a12,
    fogColor: 0x101824,
    fogDensity: 0.0038,
    ambient: 0.62,
    hemi: 0.74,
    key: 1.35,
    fillMagenta: 6,
    fillCyan: 14,
    cityEmissive: 0x374c70,
    cityEmissiveIntensity: 0.2,
    driving: { gripMul: 0.95, dragMul: 1.02, roadWetness: 0.05, visibility: 0.76 }
  },
  AUTUMN_GLOW: {
    name: "Autumn Glow",
    biome: "FOREST",
    season: "autumn",
    weather: "SUNNY",
    skyTop: 0xffc084,
    skyMid: 0xf0945c,
    skyBottom: 0x5c2f22,
    fogColor: 0x764438,
    fogDensity: 0.0034,
    ambient: 0.9,
    hemi: 0.9,
    key: 1.8,
    fillMagenta: 8,
    fillCyan: 8,
    cityEmissive: 0x7b5c47,
    cityEmissiveIntensity: 0.14,
    driving: { gripMul: 0.95, dragMul: 1.03, roadWetness: 0.12, visibility: 0.86 }
  }
};

const LEGACY_ALIAS = {
  DAY_SUNNY: "CITY_DAY_SUNNY",
  NIGHT_NEON: "CITY_NIGHT_NEON",
  FOGGY_DUSK: "FOREST_FOG_DUSK",
  RAINY_BLUE: "CITY_RAIN_STORM",
  SPRING_BLOOM: "FOREST_SPRING_DAY"
};

class SkyDome {
  constructor(scene) {
    const geometry = new THREE.SphereGeometry(1000, 36, 28);
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(0x1b2d58) },
        midColor: { value: new THREE.Color(0x0d1a3a) },
        bottomColor: { value: new THREE.Color(0x050911) }
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorld = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorld;
        void main() {
          float h = normalize(vWorld).y * 0.5 + 0.5;
          vec3 c1 = mix(bottomColor, midColor, smoothstep(0.0, 0.62, h));
          vec3 c2 = mix(c1, topColor, smoothstep(0.55, 1.0, h));
          gl_FragColor = vec4(c2, 1.0);
        }
      `
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    scene.add(this.mesh);
  }
}

export class Environment {
  constructor(scene) {
    this.scene = scene;
    this.currentPresetId = "CITY_NIGHT_NEON";
    this.runtimeModifiers = { gripMul: 1, dragMul: 1, roadWetness: 0, visibility: 1, weather: "NIGHT" };

    this.scene.background = new THREE.Color(0x050911);
    this.scene.fog = new THREE.FogExp2(0x071021, 0.0038);
    this.sky = new SkyDome(scene);

    this.ambient = new THREE.AmbientLight(0x6bb6ff, 0.62);
    this.hemi = new THREE.HemisphereLight(0x86d3ff, 0x0a1020, 0.95);
    this.key = new THREE.DirectionalLight(0x9ae8ff, 1.9);
    this.key.position.set(30, 35, 20);

    // Shadow config — 1024² map, tight frustum to keep texels sharp near the car
    this.key.castShadow                         = true;
    this.key.shadow.mapSize.width               = 1024;
    this.key.shadow.mapSize.height              = 1024;
    this.key.shadow.camera.near                 = 1;
    this.key.shadow.camera.far                  = 200;
    this.key.shadow.camera.left                 = -60;
    this.key.shadow.camera.right                = 60;
    this.key.shadow.camera.top                  = 60;
    this.key.shadow.camera.bottom               = -60;
    this.key.shadow.bias                        = -0.0005;

    this.magentaFill = new THREE.PointLight(0xff4ac7, 56, 300, 1.6);
    this.magentaFill.position.set(-60, 16, -40);
    this.cyanFill = new THREE.PointLight(0x45eeff, 52, 300, 1.6);
    this.cyanFill.position.set(50, 14, 50);
    scene.add(this.ambient, this.hemi, this.key, this.magentaFill, this.cyanFill);

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 2400),
      new THREE.MeshStandardMaterial({
        color: 0x0a1422,
        metalness: 0.24,
        roughness: 0.78,
        emissive: 0x0c1f34,
        emissiveIntensity: 0.24
      })
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.08;
    this.ground.receiveShadow = true;
    scene.add(this.ground);

    this.cityGroup = new THREE.Group();
    this.forestGroup = new THREE.Group();
    this.desertGroup = new THREE.Group();
    this.weatherGroup = new THREE.Group();
    this.scene.add(this.cityGroup, this.forestGroup, this.desertGroup, this.weatherGroup);

    this.cityMesh = this.buildCityBiomes();
    this.forestItems = this.buildForestBiome();
    this.desertItems = this.buildDesertBiome();
    this.rainPoints = this.buildRain();
    this.hazePlane = this.buildHeatHaze();
    this.fogPlanes = this.buildFogPlanes();

    this.applyPreset(this.currentPresetId);
  }

  getPresetOptions() {
    return Object.entries(ENV_PRESETS).map(([id, data]) => ({ id, name: data.name }));
  }

  getRuntimeModifiers() {
    return this.runtimeModifiers;
  }

  update(dt, carPosition) {
    if (this.rainPoints.visible) {
      const pos = this.rainPoints.geometry.attributes.position;
      for (let i = 1; i < pos.count * 3; i += 3) {
        pos.array[i] -= 38 * dt;
        if (pos.array[i] < 0) pos.array[i] = 56;
      }
      pos.needsUpdate = true;
      if (carPosition) {
        this.rainPoints.position.set(carPosition.x, 0, carPosition.z);
      }
    }

    if (this.hazePlane.visible) {
      this.hazePlane.material.opacity = 0.2 + Math.sin(performance.now() * 0.0018) * 0.05;
      if (carPosition) {
        this.hazePlane.position.x = carPosition.x;
        this.hazePlane.position.z = carPosition.z;
      }
    }

    if (this.fogPlanes.visible && carPosition) {
      this.fogPlanes.position.x += Math.sin(performance.now() * 0.0003) * 0.008;
      this.fogPlanes.position.z += Math.cos(performance.now() * 0.00024) * 0.008;
      this.fogPlanes.position.x = THREE.MathUtils.lerp(this.fogPlanes.position.x, carPosition.x, 0.008);
      this.fogPlanes.position.z = THREE.MathUtils.lerp(this.fogPlanes.position.z, carPosition.z, 0.008);
    }
  }

  applyPreset(presetId) {
    const resolvedId = ENV_PRESETS[presetId] ? presetId : LEGACY_ALIAS[presetId] ?? "CITY_NIGHT_NEON";
    const preset = ENV_PRESETS[resolvedId];
    this.currentPresetId = resolvedId;
    this.runtimeModifiers = { ...preset.driving, weather: preset.weather };

    this.scene.background.setHex(preset.skyBottom);
    this.scene.fog.color.setHex(preset.fogColor);
    this.scene.fog.density = preset.fogDensity;

    this.sky.material.uniforms.topColor.value.setHex(preset.skyTop);
    this.sky.material.uniforms.midColor.value.setHex(preset.skyMid);
    this.sky.material.uniforms.bottomColor.value.setHex(preset.skyBottom);

    this.ambient.intensity = preset.ambient;
    this.hemi.intensity = preset.hemi;
    this.key.intensity = preset.key;
    this.magentaFill.intensity = preset.fillMagenta;
    this.cyanFill.intensity = preset.fillCyan;

    this.ground.material.metalness = 0.22 + preset.driving.roadWetness * 0.46;
    this.ground.material.roughness = 0.82 - preset.driving.roadWetness * 0.5;
    this.ground.material.emissiveIntensity = 0.12 + preset.driving.roadWetness * 0.25;

    this.cityMesh.material.emissive.setHex(preset.cityEmissive);
    this.cityMesh.material.emissiveIntensity = preset.cityEmissiveIntensity;

    this.setBiomeVisibility(preset.biome, preset.season);
    this.setWeatherVisibility(preset.weather, preset.biome);
  }

  setBiomeVisibility(biome, season) {
    this.cityGroup.visible = biome === "CITY";
    this.forestGroup.visible = biome === "FOREST";
    this.desertGroup.visible = biome === "DESERT";

    const springVisible = season === "spring";
    const autumnVisible = season === "autumn";
    this.forestItems.springLeaves.visible = springVisible || (!springVisible && !autumnVisible);
    this.forestItems.autumnLeaves.visible = autumnVisible;
  }

  setWeatherVisibility(weather, biome) {
    this.rainPoints.visible = weather === "RAIN";
    this.fogPlanes.visible = weather === "FOG";
    this.hazePlane.visible = biome === "DESERT" && weather === "SUNNY";
  }

  buildCityBiomes() {
    const count = 360;
    const geom = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1a2233,
      emissive: 0x3d74ff,
      emissiveIntensity: 0.6,
      roughness: 0.7,
      metalness: 0.2
    });
    const mesh = new THREE.InstancedMesh(geom, mat, count);
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const pos = new THREE.Vector3();

    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 420 + (i % 26) * 7.2;
      pos.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      const h = 12 + (i * 17) % 105;
      scale.set(8 + (i % 7) * 1.5, h, 8 + (i % 9) * 1.2);
      pos.y = h * 0.5;
      matrix.compose(pos, quat, scale);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.cityGroup.add(mesh);

    // Single shared billboard material — no per-instance clones needed
    const adGeo = new THREE.PlaneGeometry(5, 2.2);
    const adMat = new THREE.MeshBasicMaterial({
      color: 0x65e9ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide
    });
    for (let i = 0; i < 28; i += 1) {
      const ad     = new THREE.Mesh(adGeo, adMat);
      const angle  = (i / 28) * Math.PI * 2;
      const radius = 320 + (i % 5) * 22;
      ad.position.set(Math.cos(angle) * radius, 8 + (i % 4) * 3, Math.sin(angle) * radius);
      ad.lookAt(0, ad.position.y, 0);
      this.cityGroup.add(ad);
    }
    return mesh;
  }

  buildForestBiome() {
    const TREE_COUNT = 180;
    const ROCK_COUNT = 75;

    // --- Shared geometries & materials ---
    const trunkGeo  = new THREE.CylinderGeometry(0.28, 0.34, 3.4, 7);
    const crownGeo  = new THREE.SphereGeometry(2.1, 9, 9); // uniform radius; scale via matrix
    const rockGeo   = new THREE.DodecahedronGeometry(1.0, 0);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4d3727, roughness: 0.9 });
    const springLeafMat = new THREE.MeshStandardMaterial({
      color: 0x8dffb0, emissive: 0x2d8f51, emissiveIntensity: 0.18, roughness: 0.82
    });
    const autumnLeafMat = new THREE.MeshStandardMaterial({
      color: 0xffb36b, emissive: 0x8b4a22, emissiveIntensity: 0.16, roughness: 0.84
    });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5e6d73, roughness: 0.88 });

    // --- Instanced meshes (1 draw call each) ---
    const trunkInst        = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_COUNT);
    const springLeavesInst = new THREE.InstancedMesh(crownGeo, springLeafMat, TREE_COUNT);
    const autumnLeavesInst = new THREE.InstancedMesh(crownGeo, autumnLeafMat, TREE_COUNT);
    const rockInst         = new THREE.InstancedMesh(rockGeo,  rockMat, ROCK_COUNT);

    trunkInst.castShadow  = true;
    springLeavesInst.castShadow = true;
    autumnLeavesInst.castShadow = true;

    const mtx   = new THREE.Matrix4();
    const pos   = new THREE.Vector3();
    const quat  = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    // Seed a simple deterministic RNG so layout is stable across presets
    let rng = 0.5;
    const rand = () => { rng = (rng * 9301 + 49297) % 233280; return rng / 233280; };

    for (let i = 0; i < TREE_COUNT; i++) {
      const angle  = (i / TREE_COUNT) * Math.PI * 2 + rand() * 0.06;
      const radius = 190 + rand() * 360;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const crownR = 0.8 + rand() * 0.55; // scale factor applied via matrix

      // Trunk
      pos.set(x, 1.7, z);
      scale.setScalar(1);
      mtx.compose(pos, quat, scale);
      trunkInst.setMatrixAt(i, mtx);

      // Crown (spring)
      pos.set(x, 4.2 + rand() * 1.2, z);
      scale.setScalar(crownR);
      mtx.compose(pos, quat, scale);
      springLeavesInst.setMatrixAt(i, mtx);

      // Crown (autumn) — same position, same scale
      autumnLeavesInst.setMatrixAt(i, mtx);
    }

    for (let i = 0; i < ROCK_COUNT; i++) {
      const angle  = rand() * Math.PI * 2;
      const radius = 150 + rand() * 420;
      const s      = 0.8 + rand() * 1.2;
      pos.set(Math.cos(angle) * radius, 0.4, Math.sin(angle) * radius);
      scale.setScalar(s);
      mtx.compose(pos, quat, scale);
      rockInst.setMatrixAt(i, mtx);
    }

    trunkInst.instanceMatrix.needsUpdate        = true;
    springLeavesInst.instanceMatrix.needsUpdate = true;
    autumnLeavesInst.instanceMatrix.needsUpdate = true;
    rockInst.instanceMatrix.needsUpdate         = true;

    // Wrap crown variants in Groups so setBiomeVisibility can toggle them
    const springLeaves = new THREE.Group();
    const autumnLeaves = new THREE.Group();
    springLeaves.add(springLeavesInst);
    autumnLeaves.add(autumnLeavesInst);

    this.forestGroup.add(trunkInst, springLeaves, autumnLeaves, rockInst);
    return { springLeaves, autumnLeaves };
  }

  buildDesertBiome() {
    const DUNE_COUNT   = 72;
    const CACTUS_COUNT = 55;

    const duneGeo   = new THREE.SphereGeometry(9, 10, 8);   // uniform; scaled per instance
    const cactusGeo = new THREE.CylinderGeometry(0.35, 0.45, 2.8, 8);

    const duneMat   = new THREE.MeshStandardMaterial({
      color: 0xcf9b57, emissive: 0x4f2e12, emissiveIntensity: 0.08, roughness: 0.9
    });
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x6fa264, roughness: 0.84 });

    const duneInst   = new THREE.InstancedMesh(duneGeo,   duneMat,   DUNE_COUNT);
    const cactusInst = new THREE.InstancedMesh(cactusGeo, cactusMat, CACTUS_COUNT);

    const mtx   = new THREE.Matrix4();
    const pos   = new THREE.Vector3();
    const quat  = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    let rng = 0.31;
    const rand = () => { rng = (rng * 9301 + 49297) % 233280; return rng / 233280; };

    for (let i = 0; i < DUNE_COUNT; i++) {
      const angle  = rand() * Math.PI * 2;
      const radius = 180 + rand() * 420;
      const sx = 0.5 + rand() * 1.0;
      const sy = (0.24 + rand() * 0.25) * sx;
      pos.set(Math.cos(angle) * radius, -0.4, Math.sin(angle) * radius);
      scale.set(sx, sy, sx);
      mtx.compose(pos, quat, scale);
      duneInst.setMatrixAt(i, mtx);
    }

    for (let i = 0; i < CACTUS_COUNT; i++) {
      const angle  = rand() * Math.PI * 2;
      const radius = 170 + rand() * 450;
      pos.set(Math.cos(angle) * radius, 1.4, Math.sin(angle) * radius);
      scale.setScalar(1);
      mtx.compose(pos, quat, scale);
      cactusInst.setMatrixAt(i, mtx);
    }

    duneInst.instanceMatrix.needsUpdate   = true;
    cactusInst.instanceMatrix.needsUpdate = true;

    this.desertGroup.add(duneInst, cactusInst);
    return [duneInst, cactusInst];
  }

  buildRain() {
    const count = 1800;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 180;
      positions[i * 3 + 1] = Math.random() * 60;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0x9dd9ff, size: 0.22, transparent: true, opacity: 0.58 });
    const points = new THREE.Points(geo, mat);
    points.visible = false;
    this.weatherGroup.add(points);
    return points;
  }

  buildHeatHaze() {
    const haze = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshBasicMaterial({ color: 0xffc485, transparent: true, opacity: 0.2 })
    );
    haze.rotation.x = -Math.PI / 2;
    haze.position.y = 0.05;
    haze.visible = false;
    this.weatherGroup.add(haze);
    return haze;
  }

  buildFogPlanes() {
    const group = new THREE.Group();
    const fogMat = new THREE.MeshBasicMaterial({ color: 0x9db2c9, transparent: true, opacity: 0.08, depthWrite: false });
    for (let i = 0; i < 26; i += 1) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(120 + Math.random() * 180, 32 + Math.random() * 28), fogMat.clone());
      plane.position.set((Math.random() - 0.5) * 550, 4 + Math.random() * 8, (Math.random() - 0.5) * 550);
      plane.rotation.y = Math.random() * Math.PI * 2;
      group.add(plane);
    }
    group.visible = false;
    this.weatherGroup.add(group);
    return group;
  }
}
