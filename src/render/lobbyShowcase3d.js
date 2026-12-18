import * as THREE from 'three';
import { animateBrawlerModel, buildBrawlerModel, toonMat } from './brawlerModels3d.js';

export class LobbyShowcase3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.currentKey = null;
    this.rig = null;
    this.userYaw = 0.22;
    this.isDragging = false;
    this.dragDist = 0;
    this.lastPointerX = 0;
    this.celebrate = 0;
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
    this.camera.position.set(0, 1.9, 4.35);
    this.camera.lookAt(0, 0.92, 0);

    // Rich Brawl Stars 3-Point Studio Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x224488, 1.25);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5dc, 1.55);
    keyLight.position.set(3.4, 6.0, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x45e8ff, 1.0);
    rimLight.position.set(-3.8, 2.8, -3.2);
    this.scene.add(rimLight);

    const warmFill = new THREE.PointLight(0xffdd55, 0.65, 8);
    warmFill.position.set(0, 0.35, 1.5);
    this.scene.add(warmFill);

    // Multi-Tiered Glowing Brawl Stars 3D Podium
    this.podiumGroup = new THREE.Group();
    const outerRim = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.48, 0.24, 32), toonMat(0x10275e));
    outerRim.position.y = -0.15;
    outerRim.receiveShadow = true;
    this.podiumGroup.add(outerRim);

    const midTier = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.24, 0.14, 32), toonMat(0x2857c7));
    midTier.position.y = -0.02;
    midTier.receiveShadow = true;
    this.podiumGroup.add(midTier);

    const topPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.05, 0.06, 32), toonMat(0x4d88ff));
    topPlate.position.y = 0.04;
    topPlate.receiveShadow = true;
    this.podiumGroup.add(topPlate);

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.14, 0.055, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xffdd33 })
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.04;
    this.podiumGroup.add(goldRing);

    // Rotating cyan holographic outer halo
    this.haloRing = new THREE.Mesh(
      new THREE.RingGeometry(1.32, 1.46, 32),
      new THREE.MeshBasicMaterial({ color: 0x55e6ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    this.haloRing.rotation.x = -Math.PI / 2;
    this.haloRing.position.y = -0.02;
    this.podiumGroup.add(this.haloRing);

    this.scene.add(this.podiumGroup);

    // Floating 3D golden studio sparkles around the brawler!
    this.sparkles = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xffe135 : 0x70f8ff,
          transparent: true,
          opacity: 0.75,
        })
      );
      const angle = (i / 14) * Math.PI * 2;
      const radius = 0.85 + (i % 3) * 0.25;
      m.userData = { angle, radius, speed: 0.45 + (i % 4) * 0.18, phase: i * 0.9 };
      this.scene.add(m);
      this.sparkles.push(m);
    }

    this._bindDragSpin();
  }

  _bindDragSpin() {
    const onDown = (clientX) => {
      this.isDragging = true;
      this.dragDist = 0;
      this.lastPointerX = clientX;
    };
    const onMove = (clientX) => {
      if (!this.isDragging) return;
      const dx = clientX - this.lastPointerX;
      this.lastPointerX = clientX;
      this.dragDist += Math.abs(dx);
      this.userYaw += dx * 0.015;
    };
    const onUp = () => {
      if (this.isDragging && this.dragDist < 8) {
        // Quick tap on brawler triggers victory hop!
        this.celebrate = 1.0;
      }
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

  setBrawler(brawlerId, skinId = null) {
    const key = `${brawlerId}:${skinId || 'default'}`;
    if (!this.available || this.currentKey === key) return;
    if (this.rig) {
      this.scene.remove(this.rig.root);
    }
    this.currentKey = key;
    this.rig = buildBrawlerModel(brawlerId, skinId);
    this.rig.root.position.set(0, 0.07, 0);
    this.rig.root.scale.setScalar(1.1);
    this.celebrate = 0.7;
    this.scene.add(this.rig.root);
  }

  render(brawlerId, time, skinId = null) {
    if (!this.available) return;
    this.setBrawler(brawlerId, skinId);

    const w = this.canvas.clientWidth || 320;
    const h = this.canvas.clientHeight || 270;
    if (w > 0 && h > 0) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    if (this.celebrate > 0) {
      this.celebrate = Math.max(0, this.celebrate - 0.03);
    }

    if (this.rig) {
      if (!this.isDragging) {
        this.userYaw += 0.0045;
      }
      this.rig.root.rotation.y = this.userYaw;
      animateBrawlerModel(this.rig, { time, celebrate: this.celebrate, isLobby: true });
    }

    this.haloRing.scale.setScalar(1 + Math.sin(time * 2.5) * 0.04);

    for (const sp of this.sparkles) {
      const u = sp.userData;
      const a = u.angle + time * u.speed;
      const y = ((time * 0.45 + u.phase) % 2.1) + 0.1;
      sp.position.set(Math.cos(a) * u.radius, y, Math.sin(a) * u.radius);
      sp.rotation.y = time * 3;
      sp.scale.setScalar(Math.sin((y / 2.2) * Math.PI) * 1.1);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
