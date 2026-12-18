import * as THREE from 'three';
import { animateBrawlerModel, buildBrawlerModel, toonMat } from './brawlerModels3d.js';

export class LobbyShowcase3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.currentBrawlerId = null;
    this.rig = null;
    this.userYaw = 0.25;
    this.isDragging = false;
    this.lastPointerX = 0;
    this.available = true;

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } catch {
      this.available = false;
      return;
    }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 320 / 270, 0.1, 40);
    this.camera.position.set(0, 1.95, 4.4);
    this.camera.lookAt(0, 0.92, 0);

    // Bright cartoon Brawl Stars studio lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x2c4a8a, 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff6e0, 1.45);
    keyLight.position.set(3.2, 5.5, 4.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x55d6ff, 0.85);
    rimLight.position.set(-3.5, 2.5, -3.5);
    this.scene.add(rimLight);

    // Glowing Brawl Stars 3D Podium
    this.podiumGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(1.18, 1.32, 0.26, 28);
    const baseMat = toonMat(0x1b3a8a);
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.14;
    baseMesh.receiveShadow = true;
    this.podiumGroup.add(baseMesh);

    const topGeo = new THREE.CylinderGeometry(1.06, 1.08, 0.08, 28);
    const topMat = toonMat(0x3b6ee8);
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = 0.01;
    topMesh.receiveShadow = true;
    this.podiumGroup.add(topMesh);

    const ringGeo = new THREE.TorusGeometry(1.12, 0.055, 10, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffdd33 });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.02;
    this.podiumGroup.add(ringMesh);

    this.scene.add(this.podiumGroup);
    this._bindDragSpin();
  }

  _bindDragSpin() {
    const onDown = (clientX) => {
      this.isDragging = true;
      this.lastPointerX = clientX;
    };
    const onMove = (clientX) => {
      if (!this.isDragging) return;
      const dx = clientX - this.lastPointerX;
      this.lastPointerX = clientX;
      this.userYaw += dx * 0.014;
    };
    const onUp = () => {
      this.isDragging = false;
    };

    this.canvas.addEventListener('mousedown', (e) => onDown(e.clientX));
    window.addEventListener('mousemove', (e) => onMove(e.clientX));
    window.addEventListener('mouseup', onUp);

    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches[0]) onDown(e.touches[0].clientX);
      },
      { passive: true }
    );
    this.canvas.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches[0]) onMove(e.touches[0].clientX);
      },
      { passive: true }
    );
    window.addEventListener('touchend', onUp);
  }

  setBrawler(brawlerId) {
    if (!this.available || this.currentBrawlerId === brawlerId) return;
    if (this.rig) {
      this.scene.remove(this.rig.root);
    }
    this.currentBrawlerId = brawlerId;
    this.rig = buildBrawlerModel(brawlerId);
    this.rig.root.position.set(0, 0.05, 0);
    this.rig.root.scale.setScalar(1.08);
    this.scene.add(this.rig.root);
  }

  render(brawlerId, time) {
    if (!this.available) return;
    this.setBrawler(brawlerId);

    const w = this.canvas.clientWidth || 320;
    const h = this.canvas.clientHeight || 270;
    if (w > 0 && h > 0) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    if (this.rig) {
      if (!this.isDragging) {
        this.userYaw += 0.005;
      }
      this.rig.root.rotation.y = this.userYaw;
      animateBrawlerModel(this.rig, { time, isLobby: true });
    }

    this.renderer.render(this.scene, this.camera);
  }
}
