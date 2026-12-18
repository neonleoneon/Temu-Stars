import * as THREE from 'three';
import { TILE_SIZE } from '../data/maps.js';
import { isEntityVisibleTo } from '../engine/collision.js';
import { animateBrawlerModel, buildBrawlerModel, toonMat } from './brawlerModels3d.js';

const S = 1 / TILE_SIZE; // 1 Three.js world unit = 1 map tile (48px)

function createGroundTexture(theme, isBrawlBall) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // 2x2 subtle paver / turf checkerboard
  const half = size / 2;
  ctx.fillStyle = theme.groundA;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = theme.groundB;
  ctx.fillRect(half, 0, half, half);
  ctx.fillRect(0, half, half, half);

  // Subtle tile border lines & organic speckles
  ctx.strokeStyle = isBrawlBall ? 'rgba(255,255,255,0.08)' : 'rgba(90,50,15,0.12)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, half - 4, half - 4);
  ctx.strokeRect(half + 2, 2, half - 4, half - 4);
  ctx.strokeRect(2, half + 2, half - 4, half - 4);
  ctx.strokeRect(half + 2, half + 2, half - 4, half - 4);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class GameRenderer3D {
  constructor(canvas, overlayCanvas) {
    this.canvas = canvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x16243a);

    // Authentic Brawl Stars tilted 3/4 overhead Perspective Camera
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.5, 120);
    this.camTarget = new THREE.Vector3();
    this.shake = 0;

    // Raycaster for exact mouse -> ground-plane aiming
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.rayHit = new THREE.Vector3();

    // Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x3b4d70, 1.05);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 1.45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 55;
    const d = 16;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Dynamic registries
    this.mapBuilt = false;
    this.wallMeshes = new Map(); // "r,c" -> Mesh/Group
    this.bushMeshes = []; // { r, c, wx, wz, group, mat }
    this.brawlerEntries = new Map(); // brawler.id -> { rig, ringMesh, superRingMesh, invulnMesh }
    this.crateMeshes = new Map(); // crate.id -> Group
    this.pickupMeshes = new Map(); // pickup.id -> Group
    this.projectileMeshes = new Map(); // proj.id -> Mesh
    this.lobbedMeshes = new Map(); // lob.id -> { proj, ring }
    this.puddleMeshes = new Map(); // puddle.id -> Mesh
    this.particleMeshes = [];
    this.ballMesh = null;
    this.gemMineMesh = null;
    this.poisonGroup = null;
    this.aimGroup = new THREE.Group();
    this.scene.add(this.aimGroup);
    this._aimMesh = null;
    this._aimKey = '';
  }

  triggerShake(amount = 0.25) {
    this.shake = Math.max(this.shake, amount * 0.04);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    if (this.overlayCanvas.width !== Math.floor(w * dpr) || this.overlayCanvas.height !== Math.floor(h * dpr)) {
      this.overlayCanvas.width = Math.floor(w * dpr);
      this.overlayCanvas.height = Math.floor(h * dpr);
    }
    this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  /**
   * Projects a screen pixel (clientX, clientY) onto the 3D arena floor (y=0)
   * and returns simulation pixel coordinates { x, y }.
   */
  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    if (this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit)) {
      return { x: this.rayHit.x * TILE_SIZE, y: this.rayHit.z * TILE_SIZE };
    }
    return null;
  }

  _buildArena(engine) {
    this.mapBuilt = true;
    const map = engine.map;
    const theme = engine.mode.theme;
    const isBrawlBall = engine.mode.id === 'brawl_ball';

    // 1. Arena Floor
    const tex = createGroundTexture(theme, isBrawlBall);
    tex.repeat.set(map.cols / 2, map.rows / 2);
    const floorGeo = new THREE.PlaneGeometry(map.cols, map.rows);
    const floorMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.0 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(map.cols / 2, 0, map.rows / 2);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Brawl Ball Pitch White Lines & 3D Goals
    if (isBrawlBall) {
      const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
      const midLine = new THREE.Mesh(new THREE.PlaneGeometry(map.cols - 2, 0.1), lineMat);
      midLine.rotation.x = -Math.PI / 2;
      midLine.position.set(map.cols / 2, 0.02, map.rows / 2);
      this.scene.add(midLine);

      const circle = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.52, 36), lineMat);
      circle.rotation.x = -Math.PI / 2;
      circle.position.set(map.cols / 2, 0.02, map.rows / 2);
      this.scene.add(circle);
    }

    // Shared materials
    const wallTopMat = toonMat(theme.wallTop);
    const borderMat = toonMat(0x4b5c6b);
    const crateWoodMat = toonMat(0xb07d4b);
    const waterMat = new THREE.MeshStandardMaterial({
      color: theme.water,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
    });
    const blueGoalMat = toonMat(0x2e86de);
    const redGoalMat = toonMat(0xee5253);

    const wallGeo = new THREE.BoxGeometry(0.96, 1.05, 0.96);
    const borderGeo = new THREE.BoxGeometry(0.98, 1.25, 0.98);
    const waterGeo = new THREE.PlaneGeometry(1, 1);

    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const ch = map.tiles[r][c];
        const wx = c + 0.5;
        const wz = r + 0.5;

        if (ch === 'X') {
          const m = new THREE.Mesh(borderGeo, borderMat);
          m.position.set(wx, 0.625, wz);
          m.castShadow = true;
          m.receiveShadow = true;
          this.scene.add(m);
        } else if (ch === '#') {
          const g = new THREE.Group();
          const useCrate = (r + c) % 2 === 0;
          const base = new THREE.Mesh(wallGeo, useCrate ? crateWoodMat : wallTopMat);
          base.position.y = 0.525;
          base.castShadow = true;
          base.receiveShadow = true;
          g.add(base);

          // Decorative bevel cap on top of cover
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(0.84, 0.14, 0.84),
            toonMat(useCrate ? 0xd29c64 : 0xa67648)
          );
          cap.position.y = 1.08;
          cap.castShadow = true;
          g.add(cap);

          g.position.set(wx, 0, wz);
          this.scene.add(g);
          this.wallMeshes.set(`${r},${c}`, g);
        } else if (ch === 'B') {
          const bMat = toonMat(theme.bush, { transparent: true, opacity: 0.96 });
          const g = new THREE.Group();
          const offsets = [
            [-0.2, 0.34, -0.18, 0.34],
            [0.2, 0.36, -0.15, 0.36],
            [0.0, 0.42, 0.18, 0.38],
            [0.0, 0.52, -0.02, 0.3],
          ];
          for (const [ox, oy, oz, rad] of offsets) {
            const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), bMat);
            tuft.position.set(ox, oy, oz);
            tuft.castShadow = true;
            tuft.receiveShadow = true;
            g.add(tuft);
          }
          g.position.set(wx, 0, wz);
          this.scene.add(g);
          this.bushMeshes.push({ r, c, wx, wz, group: g, mat: bMat });
        } else if (ch === 'W') {
          const wm = new THREE.Mesh(waterGeo, waterMat);
          wm.rotation.x = -Math.PI / 2;
          wm.position.set(wx, 0.03, wz);
          this.scene.add(wm);
        } else if (ch === '1' || ch === '2') {
          const gm = new THREE.Mesh(new THREE.BoxGeometry(1, 0.12, 1), ch === '1' ? blueGoalMat : redGoalMat);
          gm.position.set(wx, 0.06, wz);
          this.scene.add(gm);
        }
      }
    }

    // Gem Mine 3D pit
    if (map.gemMine) {
      const g = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.14, 10, 20), toonMat(0x6c3483));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.08;
      g.add(rim);
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.56, 0.06, 20),
        new THREE.MeshBasicMaterial({ color: 0xe056fd })
      );
      core.position.y = 0.04;
      g.add(core);
      g.position.set(map.gemMine.x * S, 0, map.gemMine.y * S);
      this.scene.add(g);
      this.gemMineMesh = g;
    }

    // Brawl Ball 3D Ball
    if (engine.ball) {
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), toonMat(0xffffff));
      ball.castShadow = true;
      this.scene.add(ball);
      this.ballMesh = ball;
    }

    // Showdown Poison Cloud walls
    if (engine.mode.isSolo) {
      this.poisonGroup = new THREE.Group();
      const pMat = new THREE.MeshBasicMaterial({ color: 0x20bf6b, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
      this.poisonStrips = [];
      for (let i = 0; i < 4; i++) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1.4, 1), pMat);
        mesh.position.y = 0.7;
        this.poisonGroup.add(mesh);
        this.poisonStrips.push(mesh);
      }
      this.poisonGroup.visible = false;
      this.scene.add(this.poisonGroup);
    }

    // Center camera initially on player
    this.camTarget.set(engine.player.x * S, 0, engine.player.y * S);
  }

  _ensureBrawlerEntry(b, playerTeam) {
    if (this.brawlerEntries.has(b.id)) return this.brawlerEntries.get(b.id);

    const rig = buildBrawlerModel(b.brawlerId);
    rig.root.scale.setScalar(0.72);
    this.scene.add(rig.root);

    const isAlly = b.team === playerTeam;
    const ringColor = b.isPlayer ? 0x45aaf2 : isAlly ? 0x2ecc71 : 0xff4757;
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.58, 28),
      new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.04;
    this.scene.add(ringMesh);

    const superRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.75, 28),
      new THREE.MeshBasicMaterial({ color: 0xffdd00, side: THREE.DoubleSide })
    );
    superRingMesh.rotation.x = -Math.PI / 2;
    superRingMesh.position.y = 0.05;
    superRingMesh.visible = false;
    this.scene.add(superRingMesh);

    const invulnMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.82, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x82ccdd, transparent: true, opacity: 0.28, wireframe: false })
    );
    invulnMesh.visible = false;
    this.scene.add(invulnMesh);

    const entry = { rig, ringMesh, superRingMesh, invulnMesh };
    this.brawlerEntries.set(b.id, entry);
    return entry;
  }

  _syncDynamicEntities(engine, aimInfo) {
    const map = engine.map;
    const player = engine.player;

    // 1. Sync destroyed walls & bushes
    for (const [key, mesh] of this.wallMeshes.entries()) {
      const [r, c] = key.split(',').map(Number);
      if (map.tiles[r][c] !== '#') {
        this.scene.remove(mesh);
        this.wallMeshes.delete(key);
      }
    }

    const px = player.x * S;
    const pz = player.y * S;
    for (let i = this.bushMeshes.length - 1; i >= 0; i--) {
      const bm = this.bushMeshes[i];
      if (map.tiles[bm.r][bm.c] !== 'B') {
        this.scene.remove(bm.group);
        this.bushMeshes.splice(i, 1);
        continue;
      }
      const d = Math.hypot(px - bm.wx, pz - bm.wz);
      bm.mat.opacity = d < 2.5 ? 0.35 : 0.96;
      bm.group.scale.y = 1 + Math.sin(engine.time * 2.5 + bm.c + bm.r) * 0.04;
    }

    // 2. Sync Brawlers
    for (const b of engine.brawlers) {
      const entry = this._ensureBrawlerEntry(b, player.team);
      const visible = b.alive && isEntityVisibleTo(map, player, b);
      entry.rig.root.visible = visible;
      entry.ringMesh.visible = visible && !b.leapState;
      entry.superRingMesh.visible = visible && !b.leapState && b.superCharge >= 1;
      entry.invulnMesh.visible = visible && b.invulnTimer > 0;

      if (!visible) continue;

      const wx = b.x * S;
      const wz = b.y * S;
      let jumpY = 0;
      if (b.leapState) {
        const p = b.leapState.t / b.leapState.duration;
        jumpY = Math.sin(p * Math.PI) * 2.6;
      }

      entry.rig.root.position.set(wx, jumpY, wz);
      // Map 2D angle (0 = +X, PI/2 = +Z) to Three.js Y rotation (model faces +Z)
      entry.rig.root.rotation.y = Math.atan2(Math.cos(b.angle), Math.sin(b.angle));

      const speedRatio = Math.hypot(b.vx, b.vy) / (b.def.speed || 240);
      animateBrawlerModel(entry.rig, {
        time: engine.time,
        speedRatio,
        hitFlash: b.hitFlash > 0,
        isLobby: false,
      });

      entry.ringMesh.position.set(wx, 0.04, wz);
      if (entry.superRingMesh.visible) {
        entry.superRingMesh.position.set(wx, 0.05, wz);
        const pulse = 1 + Math.sin(engine.time * 10) * 0.08;
        entry.superRingMesh.scale.setScalar(pulse);
      }
      if (entry.invulnMesh.visible) {
        entry.invulnMesh.position.set(wx, jumpY + 0.65, wz);
      }
    }

    // 3. Sync Crates (Showdown)
    const activeCrateIds = new Set();
    for (const crate of engine.crates) {
      if (crate.hp <= 0) continue;
      activeCrateIds.add(crate.id);
      let g = this.crateMeshes.get(crate.id);
      if (!g) {
        g = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.84, 0.84), toonMat(0xc89b52));
        box.position.y = 0.42;
        box.castShadow = true;
        box.receiveShadow = true;
        g.add(box);
        const gem = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.88), toonMat(0x68ff4d));
        gem.position.y = 0.42;
        g.add(gem);
        g.position.set(crate.x * S, 0, crate.y * S);
        this.scene.add(g);
        this.crateMeshes.set(crate.id, g);
      }
      g.scale.setScalar(crate.hitFlash > 0 ? 1.09 : 1.0);
    }
    for (const [id, g] of this.crateMeshes.entries()) {
      if (!activeCrateIds.has(id)) {
        this.scene.remove(g);
        this.crateMeshes.delete(id);
      }
    }

    // 4. Sync Pickups (Gems, Power Cubes, Bounty Star)
    const activePickupIds = new Set();
    for (const pk of engine.pickups) {
      activePickupIds.add(pk.id);
      let mesh = this.pickupMeshes.get(pk.id);
      if (!mesh) {
        if (pk.type === 'gem') {
          mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), toonMat(0xe056fd));
        } else if (pk.type === 'power_cube') {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), toonMat(0x2ecc71));
        } else {
          mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), toonMat(0x00d2ff));
        }
        mesh.castShadow = true;
        this.scene.add(mesh);
        this.pickupMeshes.set(pk.id, mesh);
      }
      mesh.position.set(pk.x * S, 0.36 + Math.sin(pk.bob + engine.time * 3) * 0.1, pk.y * S);
      mesh.rotation.y = engine.time * 2.4;
    }
    for (const [id, m] of this.pickupMeshes.entries()) {
      if (!activePickupIds.has(id)) {
        this.scene.remove(m);
        this.pickupMeshes.delete(id);
      }
    }

    // 5. Sync Projectiles
    const activeProjIds = new Set();
    for (const p of engine.projectiles) {
      activeProjIds.add(p.id);
      let m = this.projectileMeshes.get(p.id);
      if (!m) {
        const rad = Math.max(0.11, p.radius * S);
        m = new THREE.Mesh(
          new THREE.SphereGeometry(rad, 10, 8),
          new THREE.MeshBasicMaterial({ color: p.color })
        );
        m.scale.set(1.4, 0.9, 0.9);
        this.scene.add(m);
        this.projectileMeshes.set(p.id, m);
      }
      m.position.set(p.x * S, 0.55, p.y * S);
      m.rotation.y = -p.angle;
    }
    for (const [id, m] of this.projectileMeshes.entries()) {
      if (!activeProjIds.has(id)) {
        this.scene.remove(m);
        this.projectileMeshes.delete(id);
      }
    }

    // 6. Sync Lobbed Attacks
    const activeLobIds = new Set();
    for (const l of engine.lobbed) {
      activeLobIds.add(l.id);
      let obj = this.lobbedMeshes.get(l.id);
      if (!obj) {
        const proj = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 8),
          toonMat(l.cfg.projectileColor || 0x2ecc71)
        );
        const rRad = (l.cfg.aoeRadius || 60) * S;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(rRad - 0.1, rRad, 28),
          new THREE.MeshBasicMaterial({
            color: l.team === 0 ? 0x54a0ff : 0xff4757,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.75,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(l.targetX * S, 0.05, l.targetY * S);
        this.scene.add(proj, ring);
        obj = { proj, ring };
        this.lobbedMeshes.set(l.id, obj);
      }
      const p = Math.min(1, l.t / l.duration);
      const arcY = 0.5 + Math.sin(p * Math.PI) * 2.8;
      obj.proj.position.set(l.x * S, arcY, l.y * S);
      obj.proj.rotation.x += 0.2;
    }
    for (const [id, obj] of this.lobbedMeshes.entries()) {
      if (!activeLobIds.has(id)) {
        this.scene.remove(obj.proj, obj.ring);
        this.lobbedMeshes.delete(id);
      }
    }

    // 7. Sync Puddles
    const activePuddleIds = new Set();
    for (const pd of engine.puddles) {
      activePuddleIds.add(pd.id);
      let m = this.puddleMeshes.get(pd.id);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.CircleGeometry(pd.radius * S, 24),
          new THREE.MeshBasicMaterial({ color: pd.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(pd.x * S, 0.04, pd.y * S);
        this.scene.add(m);
        this.puddleMeshes.set(pd.id, m);
      }
      m.material.opacity = Math.min(0.6, (pd.remaining / pd.duration) * 0.85);
    }
    for (const [id, m] of this.puddleMeshes.entries()) {
      if (!activePuddleIds.has(id)) {
        this.scene.remove(m);
        this.puddleMeshes.delete(id);
      }
    }

    // 8. Sync Brawl Ball
    if (engine.ball && this.ballMesh) {
      this.ballMesh.position.set(engine.ball.x * S, 0.34, engine.ball.y * S);
      this.ballMesh.rotation.x += engine.ball.vy * 0.0008;
      this.ballMesh.rotation.z -= engine.ball.vx * 0.0008;
    }

    // 9. Sync Showdown Poison Cloud
    if (this.poisonGroup && engine.mode.isSolo) {
      if (engine.poisonInset > 0) {
        this.poisonGroup.visible = true;
        const inset = engine.poisonInset + 1;
        const w = map.cols;
        const h = map.rows;
        // Top, Bottom, Left, Right slabs
        this.poisonStrips[0].scale.set(w, 1, inset);
        this.poisonStrips[0].position.set(w / 2, 0.7, inset / 2);
        this.poisonStrips[1].scale.set(w, 1, inset);
        this.poisonStrips[1].position.set(w / 2, 0.7, h - inset / 2);
        this.poisonStrips[2].scale.set(inset, 1, Math.max(0.1, h - inset * 2));
        this.poisonStrips[2].position.set(inset / 2, 0.7, h / 2);
        this.poisonStrips[3].scale.set(inset, 1, Math.max(0.1, h - inset * 2));
        this.poisonStrips[3].position.set(w - inset / 2, 0.7, h / 2);
      } else {
        this.poisonGroup.visible = false;
      }
    }

    // 10. Sync 3D Aim Reticle
    this._syncAimReticle(player, aimInfo);
  }

  _syncAimReticle(player, aimInfo) {
    if (!player.alive || !aimInfo || !aimInfo.active) {
      this.aimGroup.visible = false;
      return;
    }
    this.aimGroup.visible = true;
    const cfg = aimInfo.isSuper ? player.def.superAbility : player.def.attack;
    const key = `${player.brawlerId}_${aimInfo.isSuper ? 's' : 'a'}`;
    if (this._aimKey !== key) {
      this._aimKey = key;
      if (this._aimMesh) this.aimGroup.remove(this._aimMesh);

      const range = (cfg.range || 300) * S;
      const color = aimInfo.isSuper ? 0xffdd00 : 0xffffff;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.34, side: THREE.DoubleSide });

      if (cfg.type === 'spread' || cfg.type === 'heal_wave') {
        const spread = cfg.spreadAngle || 0.5;
        const geo = new THREE.CircleGeometry(range, 20, -spread / 2, spread);
        this._aimMesh = new THREE.Mesh(geo, mat);
        this._aimMesh.rotation.x = -Math.PI / 2;
      } else if (cfg.type === 'lob' || cfg.type === 'lob_barrage' || cfg.type === 'leap' || cfg.type === 'leap_bombs') {
        const aoe = (cfg.aoeRadius || 72) * S;
        const geo = new THREE.CircleGeometry(aoe, 24);
        this._aimMesh = new THREE.Mesh(geo, mat);
        this._aimMesh.rotation.x = -Math.PI / 2;
      } else {
        const halfW = ((cfg.projectileRadius || 8) + 8) * S;
        const geo = new THREE.PlaneGeometry(range, halfW * 2);
        geo.translate(range / 2, 0, 0);
        this._aimMesh = new THREE.Mesh(geo, mat);
        this._aimMesh.rotation.x = -Math.PI / 2;
      }
      this.aimGroup.add(this._aimMesh);
    }

    const cfgType = cfg.type;
    if (cfgType === 'lob' || cfgType === 'lob_barrage' || cfgType === 'leap' || cfgType === 'leap_bombs') {
      const dist = Math.min(cfg.range, Math.max(50, aimInfo.dist || cfg.range * 0.75)) * S;
      this.aimGroup.position.set(
        player.x * S + Math.cos(aimInfo.angle) * dist,
        0.06,
        player.y * S + Math.sin(aimInfo.angle) * dist
      );
      this.aimGroup.rotation.y = 0;
    } else {
      this.aimGroup.position.set(player.x * S, 0.06, player.y * S);
      this.aimGroup.rotation.y = -aimInfo.angle;
    }
  }

  _project(wx, wy, wz, w, h) {
    const v = new THREE.Vector3(wx, wy, wz).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      inFront: v.z < 1,
    };
  }

  _renderOverlayHUD(engine, w, h) {
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, w, h);
    const player = engine.player;

    // 1. Brawler Nameplates, HP Bars, 3-Slot Ammo Bars, Item Badges
    for (const b of engine.brawlers) {
      if (!b.alive || !isEntityVisibleTo(engine.map, player, b)) continue;

      let jumpY = 0;
      if (b.leapState) {
        jumpY = Math.sin((b.leapState.t / b.leapState.duration) * Math.PI) * 2.6;
      }

      const pos = this._project(b.x * S, 1.85 + jumpY, b.y * S, w, h);
      if (!pos.inFront) continue;

      const isAlly = b.team === player.team;
      const barW = 54;
      const barY = pos.y;

      // Nameplate
      ctx.font = '800 12px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#111';
      ctx.strokeText(b.name, pos.x, barY - 5);
      ctx.fillStyle = b.isPlayer ? '#ffe135' : isAlly ? '#a2ff96' : '#ff9f9f';
      ctx.fillText(b.name, pos.x, barY - 5);

      // HP Bar
      const hpRatio = Math.max(0, b.hp / b.maxHp);
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.roundRect(pos.x - barW / 2 - 1, barY, barW + 2, 11, 4);
      ctx.fill();
      ctx.fillStyle = b.isPlayer ? '#2ecc71' : isAlly ? '#26de81' : '#ff4757';
      ctx.beginPath();
      ctx.roundRect(pos.x - barW / 2, barY + 1, barW * hpRatio, 9, 3);
      ctx.fill();

      ctx.font = '900 9.5px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2.5;
      ctx.strokeText(`${b.hp}`, pos.x, barY + 9);
      ctx.fillText(`${b.hp}`, pos.x, barY + 9);

      // 3-Slot Orange Ammo Bar under HP (player)
      if (b.isPlayer) {
        const slotW = (barW - 4) / 3;
        for (let s = 0; s < 3; s++) {
          const sx = pos.x - barW / 2 + s * (slotW + 2);
          const sy = barY + 13;
          const fill = Math.max(0, Math.min(1, b.ammo - s));
          ctx.fillStyle = '#111';
          ctx.fillRect(sx - 0.5, sy - 0.5, slotW + 1, 6);
          ctx.fillStyle = fill >= 1 ? '#ff9f1a' : '#b86b00';
          ctx.fillRect(sx, sy, slotW * fill, 5);
        }
      }

      // Mode badges (Gems / Power Cubes / Bounty Stars)
      let badge = '';
      let badgeColor = '#fff';
      if (b.gems > 0) {
        badge = `💎 ${b.gems}`;
        badgeColor = '#e056fd';
      } else if (b.powerCubes > 0) {
        badge = `⚡ ${b.powerCubes}`;
        badgeColor = '#68ff4d';
      } else if (engine.mode.id === 'bounty') {
        badge = `⭐ ${b.bountyStars}`;
        badgeColor = '#fbc531';
      }
      if (badge) {
        ctx.font = '900 13px sans-serif';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 3.5;
        ctx.strokeText(badge, pos.x, barY - 20);
        ctx.fillStyle = badgeColor;
        ctx.fillText(badge, pos.x, barY - 20);
      }
    }

    // 2. Crate HP bars (Showdown)
    for (const crate of engine.crates) {
      if (crate.hp <= 0 || crate.hp >= crate.maxHp) continue;
      const pos = this._project(crate.x * S, 1.15, crate.y * S, w, h);
      if (!pos.inFront) continue;
      const bw = 42;
      ctx.fillStyle = '#111';
      ctx.fillRect(pos.x - bw / 2, pos.y, bw, 7);
      ctx.fillStyle = '#f1c40f';
      ctx.fillRect(pos.x - bw / 2 + 1, pos.y + 1, (bw - 2) * (crate.hp / crate.maxHp), 5);
    }

    // 3. Floating Damage / Heal Numbers
    for (const ft of engine.floatingTexts) {
      const pos = this._project(ft.x * S, 1.9, ft.y * S, w, h);
      if (!pos.inFront) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = '900 19px "Lilita One", "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#111';
      ctx.strokeText(ft.text, pos.x, pos.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pos.x, pos.y);
      ctx.restore();
    }
  }

  render(engine, aimInfo = null) {
    if (!this.mapBuilt) {
      this._buildArena(engine);
    }

    const { w, h } = this.resize();
    const player = engine.player;

    // Smoothly track player with authentic Brawl Stars tilted 3D camera
    const targetX = player.x * S;
    const targetZ = player.y * S;
    this.camTarget.x += (targetX - this.camTarget.x) * 0.14;
    this.camTarget.z += (targetZ - this.camTarget.z) * 0.14;

    let shakeX = 0;
    let shakeZ = 0;
    if (this.shake > 0.01) {
      shakeX = (Math.random() - 0.5) * this.shake * 2;
      shakeZ = (Math.random() - 0.5) * this.shake * 2;
      this.shake *= 0.84;
    } else {
      this.shake = 0;
    }

    // Slightly closer camera on landscape phones for chunky visibility
    const camHeight = h < 500 ? 12.2 : 14.5;
    const camBack = h < 500 ? 7.6 : 9.2;
    this.camera.position.set(this.camTarget.x + shakeX, camHeight, this.camTarget.z + camBack + shakeZ);
    this.camera.lookAt(this.camTarget.x, 0.2, this.camTarget.z);

    // Move directional sunlight with camera so shadows stay sharp around player
    this.sunLight.position.set(this.camTarget.x + 8, 18, this.camTarget.z + 10);
    this.sunLight.target.position.set(this.camTarget.x, 0, this.camTarget.z);

    this._syncDynamicEntities(engine, aimInfo);
    this.renderer.render(this.scene, this.camera);
    this._renderOverlayHUD(engine, w, h);
  }

  dispose() {
    this.renderer.dispose();
  }
}
