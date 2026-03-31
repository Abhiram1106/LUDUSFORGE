import * as THREE from "three";
import { GameLoop } from "./GameLoop.js";

export class Engine {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();
    this.loop = new GameLoop();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    // PCF soft shadows — single shadow-casting light keeps cost low
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 8000);

    this.update = () => {};
    this.render = () => {};

    this.onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", this.onResize);

    this.isRunning = false;
    this.animationFrame = 0;
  }

  setCallbacks({ update, render }) {
    this.update = update;
    this.render = render;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.clock.start();

    const frame = () => {
      if (!this.isRunning) return;
      const timeSeconds = this.clock.getElapsedTime();
      this.loop.tick(
        timeSeconds,
        (dt) => this.update(dt),
        (alpha) => this.render(alpha)
      );
      this.animationFrame = requestAnimationFrame(frame);
    };

    this.animationFrame = requestAnimationFrame(frame);
  }

  stop() {
    this.isRunning = false;
    cancelAnimationFrame(this.animationFrame);
  }

  dispose() {
    this.stop();
    window.removeEventListener("resize", this.onResize);
    this.renderer.dispose();
  }
}
