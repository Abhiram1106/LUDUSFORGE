import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    intensity: { value: 0.2 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float intensity;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec2 centered = vUv - vec2(0.5);
      float vig = smoothstep(0.15, 0.95, length(centered) * 1.4);
      color.rgb *= (1.0 - vig * intensity);
      gl_FragColor = color;
    }
  `
};

const BoostFlashShader = {
  uniforms: {
    tDiffuse: { value: null },
    flash: { value: 0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float flash;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 flashColor = vec3(0.2, 0.9, 1.0) * flash;
      vec3 result = base.rgb + flashColor;
      gl_FragColor = vec4(result, base.a);
    }
  `
};

const ChromaticAberrationShader = {
  uniforms: {
    tDiffuse: { value: null },
    amount: { value: 0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float amount;
    varying vec2 vUv;
    void main() {
      vec2 dir = (vUv - vec2(0.5)) * amount;
      float r = texture2D(tDiffuse, vUv + dir).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - dir).b;
      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `
};

export class PostProcessing {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.4, 0.62, 0.42);
    this.composer.addPass(this.bloomPass);

    this.vignettePass = new ShaderPass(VignetteShader);
    this.composer.addPass(this.vignettePass);

    this.chromaticPass = new ShaderPass(ChromaticAberrationShader);
    this.composer.addPass(this.chromaticPass);

    this.boostFlashPass = new ShaderPass(BoostFlashShader);
    this.composer.addPass(this.boostFlashPass);

    this.flash = 0;

    this.onResize = () => {
      this.composer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", this.onResize);
  }

  triggerBoostFlash() {
    this.flash = 1.0;
  }

  update(dt, telemetry, environment = { weather: "SUNNY", visibility: 1 }) {
    const speedRatio = Math.min(1, telemetry.speed / 62);
    const visibilityPenalty = 1 - (environment.visibility ?? 1);
    const rainyBoost = environment.weather === "RAIN" ? 0.18 : 0;
    this.bloomPass.strength = 0.95 + speedRatio * 0.95 + (telemetry.boostActive ? 0.38 : 0) + rainyBoost;
    this.vignettePass.uniforms.intensity.value = 0.14 + speedRatio * 0.1 + visibilityPenalty * 0.22;
    this.chromaticPass.uniforms.amount.value = speedRatio * 0.005 + (telemetry.boostActive ? 0.002 : 0) + visibilityPenalty * 0.003;

    this.flash = Math.max(0, this.flash - dt * 6.5);
    this.boostFlashPass.uniforms.flash.value = this.flash;
  }

  render() {
    this.composer.render();
  }
}
