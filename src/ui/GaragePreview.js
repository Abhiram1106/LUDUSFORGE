import * as THREE from "three";
import { DriftSystem } from "../player/DriftSystem.js";
import { CarController } from "../player/CarController.js";

export class GaragePreview {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    this.camera.position.set(3.8, 1.9, 4.3);
    this.camera.lookAt(0, 0.8, 0);

    this.root = null;
    this.raf = 0;
    this.active = false;
    this.time = 0;

    this.initScene();
  }

  initScene() {
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.8, 0.16, 48),
      new THREE.MeshStandardMaterial({
        color: 0x111b2f,
        emissive: 0x173d69,
        emissiveIntensity: 0.35,
        roughness: 0.5,
        metalness: 0.25
      })
    );
    floor.position.y = 0.08;
    this.scene.add(floor);

    this.scene.add(new THREE.AmbientLight(0x7bbfff, 0.72));
    const key = new THREE.DirectionalLight(0xb2edff, 1.4);
    key.position.set(6, 8, 5);
    this.scene.add(key);
    const rim = new THREE.PointLight(0xff5cd5, 18, 14, 1.8);
    rim.position.set(-3, 2, -3);
    this.scene.add(rim);

    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);

    this.car = new CarController({ driftSystem: new DriftSystem() });
    this.car.setTransform(new THREE.Vector3(0, 0.65, 0), 0);
    this.turntable.add(this.car.group);
  }

  mount(element) {
    this.root = element;
    this.root.innerHTML = "";
    this.root.appendChild(this.renderer.domElement);
    this.resize();
    this.start();
  }

  setVariant(variantId) {
    this.car.setVariant(variantId);
    this.car.setTransform(new THREE.Vector3(0, 0.65, 0), 0);
  }

  resize() {
    if (!this.root) return;
    const w = this.root.clientWidth || 320;
    const h = this.root.clientHeight || 220;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (this.active) return;
    this.active = true;
    const loop = () => {
      if (!this.active) return;
      this.time += 0.016;
      this.turntable.rotation.y += 0.005;
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.active = false;
    cancelAnimationFrame(this.raf);
  }
}
