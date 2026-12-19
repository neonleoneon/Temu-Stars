import * as THREE from 'three';
import { getOutlineMat, toonMat } from './brawlerModels3d.js';

export const BIOME_CONFIGS = {
  gem_grab: {
    id: 'gem_grab',
    style: 'crystal_mine',
    skyColor: 0x261a47,
    fogColor: 0x2d1f54,
    fogNear: 28,
    fogFar: 68,
    surroundColor: 0x5c3d35,
    sunColor: 0xffe8cc,
    sunIntensity: 1.55,
    hemiSky: 0xd8c8ff,
    hemiGround: 0x4b2e5e,
    hemiIntensity: 1.15,
    rimColor: 0xc56cf0,
    rimIntensity: 0.55,
    ambientParticleColor: 0xe056fd,
    shoreColor: 0x7d563c,
    borderTop: '#6b5378',
    borderSide: '#3f304d',
  },
  showdown: {
    id: 'showdown',
    style: 'wild_west',
    skyColor: 0x457b9d,
    fogColor: 0xc9965c,
    fogNear: 30,
    fogFar: 74,
    surroundColor: 0xa66a38,
    sunColor: 0xfff1c1,
    sunIntensity: 1.65,
    hemiSky: 0xfff6dd,
    hemiGround: 0x804b24,
    hemiIntensity: 1.2,
    rimColor: 0xffbe76,
    rimIntensity: 0.45,
    ambientParticleColor: 0xffeaa7,
    shoreColor: 0xa37340,
    borderTop: '#8f5830',
    borderSide: '#59341a',
  },
  brawl_ball: {
    id: 'brawl_ball',
    style: 'stadium',
    skyColor: 0x2980b9,
    fogColor: 0x3b93cc,
    fogNear: 32,
    fogFar: 78,
    surroundColor: 0x245e35,
    sunColor: 0xffffff,
    sunIntensity: 1.7,
    hemiSky: 0xdff6ff,
    hemiGround: 0x2a6637,
    hemiIntensity: 1.25,
    rimColor: 0x70a1ff,
    rimIntensity: 0.4,
    ambientParticleColor: 0xffffff,
    shoreColor: 0x4a708a,
    borderTop: '#4e677a',
    borderSide: '#2c3e50',
  },
  bounty: {
    id: 'bounty',
    style: 'oasis_saloon',
    skyColor: 0x1b4f72,
    fogColor: 0x5c85a6,
    fogNear: 30,
    fogFar: 70,
    surroundColor: 0x997343,
    sunColor: 0xfff0c8,
    sunIntensity: 1.6,
    hemiSky: 0xe8f6ff,
    hemiGround: 0x6e4e2a,
    hemiIntensity: 1.2,
    rimColor: 0xfbc531,
    rimIntensity: 0.45,
    ambientParticleColor: 0xfbc531,
    shoreColor: 0xb08a54,
    borderTop: '#7a5a3a',
    borderSide: '#4a3520',
  },
  heist: {
    id: 'heist',
    style: 'bank_canyon',
    skyColor: 0x34244a,
    fogColor: 0x6b435c,
    fogNear: 28,
    fogFar: 68,
    surroundColor: 0x855031,
    sunColor: 0xffdfb8,
    sunIntensity: 1.6,
    hemiSky: 0xffead6,
    hemiGround: 0x593424,
    hemiIntensity: 1.15,
    rimColor: 0xff6b81,
    rimIntensity: 0.45,
    ambientParticleColor: 0xffdd59,
    shoreColor: 0x8a5b36,
    borderTop: '#6e4e3a',
    borderSide: '#3d281d',
  },
  knockout: {
    id: 'knockout',
    style: 'red_gulch',
    skyColor: 0x5e2c26,
    fogColor: 0xb86b42,
    fogNear: 28,
    fogFar: 68,
    surroundColor: 0x9e532b,
    sunColor: 0xffe2a8,
    sunIntensity: 1.7,
    hemiSky: 0xffe8c7,
    hemiGround: 0x733219,
    hemiIntensity: 1.18,
    rimColor: 0xff9f43,
    rimIntensity: 0.5,
    ambientParticleColor: 0xffa502,
    shoreColor: 0x9e5d2c,
    borderTop: '#8c4420',
    borderSide: '#542510',
  },
};

export function getBiomeConfig(modeId) {
  return BIOME_CONFIGS[modeId] || BIOME_CONFIGS.gem_grab;
}

function makeCanvas(width, height) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function addOutline(mesh, scale = 1.055) {
  const out = new THREE.Mesh(mesh.geometry, getOutlineMat());
  out.scale.setScalar(scale);
  mesh.add(out);
  return out;
}

/**
 * High-resolution 512x512 hand-painted cartoon ground tile texture tailored per mode.
 */
export function createRichGroundTexture(theme, modeId) {
  const c = makeCanvas(512, 512);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const size = 512;
  const half = size / 2;
  const isBrawlBall = modeId === 'brawl_ball';
  const isMine = modeId === 'gem_grab';

  ctx.fillStyle = theme.groundA;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = theme.groundB;

  if (isBrawlBall) {
    // Mowed soccer stadium stripes with subtle sunlit gradient
    ctx.fillRect(0, half, size, half);
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.04)');
    grad.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Fine stylized grass tufts
    for (let i = 0; i < 160; i++) {
      const gx = ((i * 83 + 17) % 496) + 8;
      const gy = ((i * 137 + 29) % 496) + 8;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(22,82,36,0.16)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 3, gy - 7);
      ctx.stroke();
    }
  } else {
    // Stylized checkerboard desert/canyon flagstones
    ctx.fillRect(half, 0, half, half);
    ctx.fillRect(0, half, half, half);

    // Warm sunlit bevels on each flagstone tile
    const tiles = [
      [0, 0],
      [half, 0],
      [0, half],
      [half, half],
    ];
    for (const [tx, ty] of tiles) {
      ctx.fillStyle = 'rgba(255,244,214,0.14)';
      ctx.fillRect(tx + 8, ty + 8, half - 16, 14);
      ctx.fillStyle = 'rgba(65,30,8,0.12)';
      ctx.fillRect(tx + 8, ty + half - 20, half - 16, 12);

      // Subtle rounded tile seam
      ctx.strokeStyle = 'rgba(72,38,14,0.2)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(tx + 5, ty + 5, half - 10, half - 10, 14);
      ctx.stroke();
    }

    // Organic canyon pebbles, sand speckles, and hairline cracks
    for (let i = 0; i < 110; i++) {
      const px = ((i * 97 + 19) % 490) + 11;
      const py = ((i * 151 + 31) % 490) + 11;
      const rad = 2.5 + (i % 5);
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(90,45,14,0.16)'
          : i % 3 === 1
            ? 'rgba(255,238,198,0.19)'
            : 'rgba(130,72,28,0.13)';
      ctx.beginPath();
      ctx.ellipse(px, py, rad * 1.3, rad * 0.85, (i % 6) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Occasional cartoon desert crack lines
    ctx.strokeStyle = 'rgba(75,38,12,0.18)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 173 + 60) % 420) + 40;
      const cy = ((i * 211 + 50) % 420) + 40;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 16, cy + 8);
      ctx.lineTo(cx + 28, cy + 3);
      ctx.stroke();
    }

    // Tiny purple amethyst crystal flecks embedded in Gem Grab ground
    if (isMine) {
      for (let i = 0; i < 14; i++) {
        const mx = ((i * 127 + 44) % 460) + 26;
        const my = ((i * 193 + 38) % 460) + 26;
        ctx.fillStyle = 'rgba(224,86,253,0.34)';
        ctx.beginPath();
        ctx.moveTo(mx, my - 5);
        ctx.lineTo(mx + 4, my);
        ctx.lineTo(mx, my + 5);
        ctx.lineTo(mx - 4, my);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createRichCrateTexture(baseHex = '#cf944e', trimHex = '#8c5624') {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle wood plank variations
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,190,0.09)' : 'rgba(60,30,5,0.09)';
    ctx.fillRect(20, i * 64, 216, 64);
    ctx.strokeStyle = 'rgba(42,22,8,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(16, i * 64);
    ctx.lineTo(240, i * 64);
    ctx.stroke();
  }

  // Diagonal wooden brace plank
  ctx.save();
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(28, 228);
  ctx.lineTo(228, 28);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(25,14,6,0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(18, 216);
  ctx.lineTo(216, 18);
  ctx.moveTo(40, 238);
  ctx.lineTo(238, 40);
  ctx.stroke();
  ctx.restore();

  // Thick beveled border frame
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, 230, 230);

  // Top sunlight bevel + bottom shadow inside frame
  ctx.fillStyle = 'rgba(255,244,210,0.22)';
  ctx.fillRect(10, 8, 236, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(10, 236, 236, 12);

  // Chunky cartoon black outline
  ctx.strokeStyle = '#181414';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  // Iron corner rivets
  for (const [rx, ry] of [
    [26, 26],
    [230, 26],
    [26, 230],
    [230, 230],
  ]) {
    ctx.fillStyle = '#2d3436';
    ctx.beginPath();
    ctx.arc(rx, ry, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b2bec3';
    ctx.beginPath();
    ctx.arc(rx - 2, ry - 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRichStoneTexture(baseHex = '#966338', mortarHex = '#3a2210') {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Brick rows with subtle tone variety
  const bricks = [
    [0, 0, 128, 86, 'rgba(255,245,220,0.12)'],
    [128, 0, 128, 86, 'rgba(0,0,0,0.06)'],
    [0, 86, 64, 84, 'rgba(0,0,0,0.08)'],
    [64, 86, 128, 84, 'rgba(255,240,210,0.09)'],
    [192, 86, 64, 84, 'rgba(0,0,0,0.05)'],
    [0, 170, 148, 86, 'rgba(0,0,0,0.1)'],
    [148, 170, 108, 86, 'rgba(255,240,210,0.06)'],
  ];
  for (const [x, y, w, h, tint] of bricks) {
    ctx.fillStyle = tint;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(x + 4, y + 4, w - 8, 10);
    ctx.strokeStyle = mortarHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  }

  // Cartoon edge highlight & black ink outline
  ctx.strokeStyle = '#18141a';
  ctx.lineWidth = 9;
  ctx.strokeRect(4, 4, 248, 248);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBumperTexture(baseHex = '#546e7a', stripeHex = '#f1c40f') {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Sporty center stripe
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 104, 256, 48);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(10, 14, 236, 28);
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.fillRect(10, 214, 236, 30);

  // Metallic bolts
  for (const [bx, by] of [
    [32, 48],
    [224, 48],
    [32, 208],
    [224, 208],
  ]) {
    ctx.fillStyle = '#dce6f0';
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b2631';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.strokeStyle = '#141820';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRichWaterTexture(waterHex = '#29b6f6') {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, waterHex);
  grad.addColorStop(0.5, '#1fa8eb');
  grad.addColorStop(1, waterHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Stylized cartoon caustic bands
  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  for (let i = 0; i < 8; i++) {
    const y = i * 32 + 10;
    const x = (i * 57) % 190;
    ctx.beginPath();
    ctx.roundRect(x, y, 64, 10, 5);
    ctx.fill();
  }

  // Sparkling water glints
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 12; i++) {
    const sx = ((i * 73 + 22) % 230) + 12;
    const sy = ((i * 109 + 18) % 230) + 12;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPowerCubeCrateTexture() {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#c99044';
  ctx.fillRect(0, 0, 256, 256);

  // Chunky wooden planks
  ctx.strokeStyle = 'rgba(55,28,8,0.42)';
  ctx.lineWidth = 5;
  for (let y = 64; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(242, y);
    ctx.stroke();
  }

  // Thick dark brown border
  ctx.strokeStyle = '#6e4118';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, 230, 230);

  // Glowing neon-green Power Cube badge in center
  ctx.fillStyle = '#1b2620';
  ctx.beginPath();
  ctx.roundRect(74, 74, 108, 108, 18);
  ctx.fill();
  ctx.fillStyle = '#55ff3d';
  ctx.beginPath();
  ctx.roundRect(84, 84, 88, 88, 13);
  ctx.fill();

  // Inner bright lightning / cube highlight
  ctx.fillStyle = '#d4ff9e';
  ctx.beginPath();
  ctx.moveTo(136, 94);
  ctx.lineTo(104, 132);
  ctx.lineTo(126, 132);
  ctx.lineTo(118, 164);
  ctx.lineTo(152, 124);
  ctx.lineTo(130, 124);
  ctx.closePath();
  ctx.fill();

  // Comic black outline
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoccerBallTexture() {
  const c = makeCanvas(256, 128);
  if (!c) return null;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(0, 0, 256, 128);

  // Classic black soccer pentagons
  ctx.fillStyle = '#1e272e';
  const centers = [
    [32, 34],
    [96, 34],
    [160, 34],
    [224, 34],
    [64, 92],
    [128, 92],
    [192, 92],
    [0, 92],
    [256, 92],
  ];
  for (const [cx, cy] of centers) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const px = cx + Math.cos(a) * 18;
      const py = cy + Math.sin(a) * 18;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Shared geometry & material cache per arena build for smooth 60fps performance.
 */
export function createSharedArenaAssets(theme, modeId) {
  const biome = getBiomeConfig(modeId);
  const crateTex = createRichCrateTexture('#cf944e', '#8c5624');
  const stoneTex = createRichStoneTexture(theme.wallTop, '#331e0e');
  const borderTex = createRichStoneTexture(biome.borderTop, '#1f1a24');
  const bumperTex = createBumperTexture('#4e677a', '#f1c40f');
  const waterTex = createRichWaterTexture(theme.water);
  const powerCrateTex = createPowerCubeCrateTexture();
  const ballTex = createSoccerBallTexture();

  return {
    biome,
    waterTex,
    mats: {
      crate: crateTex ? new THREE.MeshToonMaterial({ map: crateTex }) : toonMat(0xcf944e),
      crateCap: toonMat(0xe0aa63),
      stone: stoneTex ? new THREE.MeshToonMaterial({ map: stoneTex }) : toonMat(theme.wallTop),
      stoneCap: toonMat(theme.groundA),
      border: borderTex ? new THREE.MeshToonMaterial({ map: borderTex }) : toonMat(biome.borderTop),
      borderCap: toonMat(biome.borderSide),
      bumper: bumperTex ? new THREE.MeshToonMaterial({ map: bumperTex }) : toonMat(0x546e7a),
      bumperCap: toonMat(0x3498db),
      barrelWood: toonMat(0x9e5e2b),
      barrelTop: toonMat(0xbf7d43),
      iron: toonMat(0x3b444f),
      crystal: new THREE.MeshStandardMaterial({
        color: 0xe056fd,
        emissive: 0x9b59b6,
        emissiveIntensity: 0.65,
        roughness: 0.2,
      }),
      shore: toonMat(biome.shoreColor),
      water: new THREE.MeshStandardMaterial({
        map: waterTex,
        color: waterTex ? 0xffffff : theme.water,
        roughness: 0.16,
        metalness: 0.18,
        transparent: true,
        opacity: 0.9,
      }),
      powerCrate: powerCrateTex ? new THREE.MeshToonMaterial({ map: powerCrateTex }) : toonMat(0xc99044),
      powerGlow: new THREE.MeshBasicMaterial({ color: 0x55ff3d }),
      ball: ballTex ? new THREE.MeshToonMaterial({ map: ballTex }) : toonMat(0xffffff),
      flowerA: toonMat(0xffdd59),
      flowerB: toonMat(0xff6b81),
    },
    geos: {
      wallBase: new THREE.BoxGeometry(0.94, 0.98, 0.94),
      wallCap: new THREE.BoxGeometry(0.99, 0.16, 0.99),
      borderBase: new THREE.BoxGeometry(0.98, 1.24, 0.98),
      borderCap: new THREE.BoxGeometry(1.04, 0.18, 1.04),
      barrelBody: new THREE.CylinderGeometry(0.41, 0.39, 0.96, 12),
      barrelRing: new THREE.TorusGeometry(0.415, 0.036, 6, 14),
      crystalShard: new THREE.ConeGeometry(0.14, 0.42, 5),
      waterPlane: new THREE.PlaneGeometry(1.02, 1.02),
      shoreBarH: new THREE.BoxGeometry(1.06, 0.14, 0.13),
      shoreBarV: new THREE.BoxGeometry(0.13, 0.14, 1.06),
      bushBase: new THREE.CylinderGeometry(0.48, 0.52, 0.22, 8),
      bushLobe: new THREE.DodecahedronGeometry(0.32, 1),
      bushCrown: new THREE.DodecahedronGeometry(0.25, 1),
      flowerDot: new THREE.SphereGeometry(0.06, 6, 6),
    },
  };
}

/**
 * Stylized multi-part destructible obstacle (#) with comic outlines & visual variety.
 */
export function buildDestructibleObstacle(modeId, r, c, shared) {
  const g = new THREE.Group();
  const hash = (r * 7 + c * 13) % 5;

  if (modeId === 'brawl_ball') {
    const body = new THREE.Mesh(shared.geos.wallBase, shared.mats.bumper);
    body.position.y = 0.49;
    body.castShadow = true;
    body.receiveShadow = true;
    addOutline(body, 1.04);

    const cap = new THREE.Mesh(shared.geos.wallCap, shared.mats.bumperCap);
    cap.position.y = 1.02;
    cap.castShadow = true;
    g.add(body, cap);
    return g;
  }

  if (hash === 0 || hash === 2) {
    // Wooden Crate with raised cap & outline
    const body = new THREE.Mesh(shared.geos.wallBase, shared.mats.crate);
    body.position.y = 0.49;
    body.castShadow = true;
    body.receiveShadow = true;
    addOutline(body, 1.04);

    const cap = new THREE.Mesh(shared.geos.wallCap, shared.mats.crateCap);
    cap.position.y = 1.02;
    cap.castShadow = true;
    g.add(body, cap);
  } else if (hash === 4) {
    // Wooden Barrel with iron hoops
    const barrel = new THREE.Mesh(shared.geos.barrelBody, shared.mats.barrelWood);
    barrel.position.y = 0.48;
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    addOutline(barrel, 1.05);

    const r1 = new THREE.Mesh(shared.geos.barrelRing, shared.mats.iron);
    r1.rotation.x = Math.PI / 2;
    r1.position.y = 0.26;
    const r2 = new THREE.Mesh(shared.geos.barrelRing, shared.mats.iron);
    r2.rotation.x = Math.PI / 2;
    r2.position.y = 0.72;
    g.add(barrel, r1, r2);
  } else {
    // Carved Canyon Stone Block with beveled cap (+ crystal shard in Gem Grab!)
    const body = new THREE.Mesh(shared.geos.wallBase, shared.mats.stone);
    body.position.y = 0.49;
    body.castShadow = true;
    body.receiveShadow = true;
    addOutline(body, 1.04);

    const cap = new THREE.Mesh(shared.geos.wallCap, shared.mats.stoneCap);
    cap.position.y = 1.02;
    cap.castShadow = true;
    g.add(body, cap);

    if (modeId === 'gem_grab' && hash === 1) {
      const shard = new THREE.Mesh(shared.geos.crystalShard, shared.mats.crystal);
      shard.position.set(0.14, 1.24, -0.08);
      shard.rotation.set(0.2, 0.4, -0.25);
      g.add(shard);
    }
  }

  return g;
}

/**
 * Layered perimeter wall block (X) with beveled capstone & subtle height rhythm.
 */
export function buildBorderWallBlock(modeId, r, c, shared) {
  const g = new THREE.Group();
  const isCornerPillar = (r + c) % 4 === 0;
  const body = new THREE.Mesh(shared.geos.borderBase, shared.mats.border);
  body.position.y = 0.62;
  body.castShadow = true;
  body.receiveShadow = true;

  const cap = new THREE.Mesh(shared.geos.borderCap, shared.mats.borderCap);
  cap.position.y = isCornerPillar ? 1.34 : 1.27;
  cap.castShadow = true;
  if (isCornerPillar) {
    body.scale.y = 1.08;
    body.position.y = 0.67;
  }

  g.add(body, cap);
  return g;
}

/**
 * Lush, multi-layered Brawl Stars bush with dark base, bright crown & tiny blossoms/spores.
 */
export function buildLushBush(theme, modeId, r, c, shared) {
  const baseMat = toonMat(theme.bush, { transparent: true, opacity: 0.97 });
  const hiMat = toonMat(theme.bushLight || theme.bush, { transparent: true, opacity: 0.97 });
  const g = new THREE.Group();

  const skirt = new THREE.Mesh(shared.geos.bushBase, baseMat);
  skirt.position.y = 0.12;
  skirt.receiveShadow = true;
  g.add(skirt);

  const lobes = [
    [-0.22, 0.34, -0.18, 1.02, baseMat],
    [0.22, 0.35, -0.16, 1.05, baseMat],
    [-0.18, 0.36, 0.2, 0.98, baseMat],
    [0.2, 0.38, 0.18, 1.04, baseMat],
    [0.0, 0.56, 0.0, 1.0, hiMat],
  ];
  for (const [ox, oy, oz, sc, mat] of lobes) {
    const geo = mat === hiMat ? shared.geos.bushCrown : shared.geos.bushLobe;
    const tuft = new THREE.Mesh(geo, mat);
    tuft.position.set(ox, oy, oz);
    tuft.scale.setScalar(sc);
    tuft.rotation.set((r + ox) * 1.1, (c + oz) * 1.3, 0);
    tuft.castShadow = true;
    tuft.receiveShadow = true;
    g.add(tuft);
  }

  // Tiny wildflower or glowing crystal spore accent on selected bushes
  if ((r * 3 + c * 5) % 3 === 0) {
    const dotMat =
      modeId === 'gem_grab' ? shared.mats.crystal : (r + c) % 2 === 0 ? shared.mats.flowerA : shared.mats.flowerB;
    const dot = new THREE.Mesh(shared.geos.flowerDot, dotMat);
    dot.position.set(0.14, 0.68, 0.1);
    g.add(dot);
  }

  return { group: g, mats: [baseMat, hiMat] };
}

/**
 * Water tile with shimmering surface and raised stone/sand shoreline edges where bordering land.
 */
export function buildWaterTile(map, r, c, shared) {
  const g = new THREE.Group();
  const wm = new THREE.Mesh(shared.geos.waterPlane, shared.mats.water);
  wm.rotation.x = -Math.PI / 2;
  wm.position.y = 0.035;
  wm.receiveShadow = true;
  g.add(wm);

  const isWater = (rr, cc) =>
    rr >= 0 && rr < map.rows && cc >= 0 && cc < map.cols && map.tiles[rr][cc] === 'W';

  if (!isWater(r - 1, c)) {
    const edge = new THREE.Mesh(shared.geos.shoreBarH, shared.mats.shore);
    edge.position.set(0, 0.07, -0.47);
    edge.receiveShadow = true;
    g.add(edge);
  }
  if (!isWater(r + 1, c)) {
    const edge = new THREE.Mesh(shared.geos.shoreBarH, shared.mats.shore);
    edge.position.set(0, 0.07, 0.47);
    edge.receiveShadow = true;
    g.add(edge);
  }
  if (!isWater(r, c - 1)) {
    const edge = new THREE.Mesh(shared.geos.shoreBarV, shared.mats.shore);
    edge.position.set(-0.47, 0.07, 0);
    edge.receiveShadow = true;
    g.add(edge);
  }
  if (!isWater(r, c + 1)) {
    const edge = new THREE.Mesh(shared.geos.shoreBarV, shared.mats.shore);
    edge.position.set(0.47, 0.07, 0);
    edge.receiveShadow = true;
    g.add(edge);
  }

  return g;
}

/**
 * Upgraded 3D Gem Mine with stone rim, crystal spires, spinning magenta vortex & glowing light shaft.
 */
export function buildGemMine3D() {
  const g = new THREE.Group();
  const stoneMat = toonMat(0x5b3c6e);
  const darkPitMat = new THREE.MeshBasicMaterial({ color: 0x240b36 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xe056fd,
    emissive: 0xbe2edd,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.18, 10, 8), stoneMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.12;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 16), darkPitMat);
  pit.position.y = 0.05;
  g.add(pit);

  const spinRing = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.54, 18),
    new THREE.MeshBasicMaterial({ color: 0xf368e0, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  spinRing.rotation.x = -Math.PI / 2;
  spinRing.position.y = 0.11;
  g.add(spinRing);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.25, 2.2, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xe056fd,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 1.15;
  g.add(beam);

  const crystals = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 5), crystalMat);
    shard.position.set(Math.cos(a) * 0.78, 0.3, Math.sin(a) * 0.78);
    shard.rotation.z = -Math.cos(a) * 0.35;
    shard.rotation.x = Math.sin(a) * 0.35;
    g.add(shard);
    crystals.push(shard);
  }

  return { group: g, spinRing, beam, crystals };
}

/**
 * Authentic 3D Brawl Ball Goal Net with posts, angled supports, team caps, and woven net.
 */
export function buildGoalNet3D(widthTiles, team) {
  const g = new THREE.Group();
  const postMat = toonMat(0xffffff);
  const accentMat = toonMat(team === 0 ? 0x2e86de : 0xff4757);
  const netMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.34,
    wireframe: true,
  });

  const halfW = widthTiles / 2;
  const h = 1.75;
  const depth = 1.18;
  const dirZ = team === 0 ? -1 : 1;

  const postGeo = new THREE.CylinderGeometry(0.12, 0.12, h, 10);
  const lp = new THREE.Mesh(postGeo, postMat);
  lp.position.set(-halfW, h / 2, 0);
  lp.castShadow = true;
  const rp = new THREE.Mesh(postGeo, postMat);
  rp.position.set(halfW, h / 2, 0);
  rp.castShadow = true;

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, widthTiles + 0.24, 10), postMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, h, 0);
  bar.castShadow = true;

  // Team-colored corner joints
  const jointGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const lj = new THREE.Mesh(jointGeo, accentMat);
  lj.position.set(-halfW, h, 0);
  const rj = new THREE.Mesh(jointGeo, accentMat);
  rj.position.set(halfW, h, 0);

  // Back frame stanchions
  const backBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, widthTiles, 8), accentMat);
  backBar.rotation.z = Math.PI / 2;
  backBar.position.set(0, 0.1, dirZ * depth);

  const net = new THREE.Mesh(new THREE.BoxGeometry(widthTiles, h, depth, 10, 4, 3), netMat);
  net.position.set(0, h / 2, (dirZ * depth) / 2);

  g.add(lp, rp, bar, lj, rj, backBar, net);
  return g;
}

/**
 * Armored 3D Heist Bank Vault Safe with gold dial, bolts, team trim & flag.
 */
export function buildSafeModel3D(team) {
  const g = new THREE.Group();
  const bodyColor = team === 0 ? 0x2e86de : 0xd63031;
  const metalMat = toonMat(0x576574);
  const darkMetal = toonMat(0x2f3640);
  const goldMat = toonMat(0xffdd00);
  const teamMat = toonMat(bodyColor);

  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 1.44), darkMetal);
  basePlinth.position.y = 0.09;
  basePlinth.receiveShadow = true;
  g.add(basePlinth);

  const vault = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.38, 1.28), metalMat);
  vault.position.y = 0.84;
  vault.castShadow = true;
  vault.receiveShadow = true;
  addOutline(vault, 1.045);
  g.add(vault);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.3, 1.34), teamMat);
  stripe.position.y = 1.4;
  stripe.castShadow = true;
  g.add(stripe);

  // Gold circular vault door + wheel spokes
  const dial = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 18), goldMat);
  dial.position.set(0, 0.82, 0.67);
  g.add(dial);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12), goldMat);
  hub.rotation.x = Math.PI / 2;
  hub.position.set(0, 0.82, 0.68);
  g.add(hub);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.05), goldMat);
    spoke.position.set(0, 0.82, 0.69);
    spoke.rotation.z = (i * Math.PI) / 4;
    g.add(spoke);
  }

  return g;
}

/**
 * Showdown Power Cube Crate with textured faces, glowing green energy cap & comic outline.
 */
export function buildPowerCubeBox3D(shared) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.88), shared.mats.powerCrate);
  box.position.y = 0.44;
  box.castShadow = true;
  box.receiveShadow = true;
  addOutline(box, 1.05);
  g.add(box);

  const glowCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.36), shared.mats.powerGlow);
  glowCap.position.y = 0.9;
  g.add(glowCap);
  return g;
}

function buildSaguaroCactus() {
  const g = new THREE.Group();
  const cMat = toonMat(0x27ae60);
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.25, 6, 10), cMat);
  trunk.position.y = 0.88;
  trunk.castShadow = true;
  addOutline(trunk, 1.06);
  g.add(trunk);

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 5, 8), cMat);
  armL.position.set(-0.38, 1.02, 0);
  armL.rotation.z = 0.38;
  armL.castShadow = true;
  g.add(armL);

  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.48, 5, 8), cMat);
  armR.position.set(0.36, 0.84, 0);
  armR.rotation.z = -0.42;
  armR.castShadow = true;
  g.add(armR);

  // Cute pink cactus flower on top
  const blossom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), toonMat(0xff6b81));
  blossom.position.set(0, 1.72, 0);
  g.add(blossom);
  return g;
}

function buildCanyonMesa(scale = 1, color = 0xb5653b) {
  const g = new THREE.Group();
  const mat = toonMat(color);
  const capMat = toonMat(0xd48455);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3 * scale, 2.0 * scale, 1.8 * scale, 7), mat);
  base.position.y = 0.9 * scale;
  base.castShadow = true;
  base.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.1 * scale, 1.35 * scale, 0.45 * scale, 7), capMat);
  top.position.y = 2.0 * scale;
  g.add(base, top);
  return g;
}

function buildCrystalCluster(scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe056fd,
    emissive: 0x8e44ad,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const specs = [
    [0, 0.75, 0, 0.34, 1.5, 0.08, -0.08],
    [0.36, 0.5, 0.18, 0.22, 1.0, 0.25, -0.35],
    [-0.32, 0.48, -0.14, 0.24, 0.95, -0.22, 0.32],
  ];
  for (const [x, y, z, r, h, rx, rz] of specs) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r * scale, h * scale, 5), mat);
    m.position.set(x * scale, y * scale, z * scale);
    m.rotation.set(rx, 0.5, rz);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

function buildStadiumGrandstand(length, sideSign) {
  const g = new THREE.Group();
  const concreteMat = toonMat(0x576574);
  const railMat = toonMat(0x2e86de);
  const crowdColors = [0xff4757, 0xffdd59, 0x2ecc71, 0x54a0ff, 0xff6b81, 0xffffff];
  const crowdMeshes = [];

  for (let tier = 0; tier < 3; tier++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, length), concreteMat);
    step.position.set(sideSign * (tier * 1.05), 0.32 + tier * 0.58, 0);
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);

    // Cheering spectators seated along each tier
    const count = Math.floor(length / 1.15);
    for (let i = 0; i < count; i++) {
      const z = -length / 2 + 0.6 + i * 1.12;
      const fanMat = toonMat(crowdColors[(i * 3 + tier * 5) % crowdColors.length]);
      const fan = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.26, 4, 6), fanMat);
      const baseY = 0.82 + tier * 0.58;
      fan.position.set(sideSign * (tier * 1.05), baseY, z);
      fan.userData = { baseY, phase: i * 0.7 + tier * 1.3 };
      g.add(fan);
      crowdMeshes.push(fan);
    }
  }

  // Front stadium ad board
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, length), railMat);
  board.position.set(-sideSign * 0.62, 0.34, 0);
  g.add(board);

  return { group: g, crowdMeshes };
}

function buildFloodlightTower() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 4.4, 8), toonMat(0x576574));
  pole.position.y = 2.2;
  pole.castShadow = true;
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.55, 0.45), toonMat(0x2f3640));
  housing.position.y = 4.5;
  const glow = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.36, 0.12), new THREE.MeshBasicMaterial({ color: 0xfff8c9 }));
  glow.position.set(0, 4.5, 0.22);
  g.add(pole, housing, glow);
  return g;
}

/**
 * Builds rich outer scenery surrounding the arena based on biome style.
 */
export function buildOuterEnvironment(map, modeId) {
  const biome = getBiomeConfig(modeId);
  const group = new THREE.Group();
  const animatedCrowd = [];
  const animatedCrystals = [];

  if (biome.style === 'stadium') {
    // Left & Right 3-tier Stadium Bleachers with animated cheering crowd!
    const standLen = Math.max(8, map.rows - 4);
    const leftStand = buildStadiumGrandstand(standLen, -1);
    leftStand.group.position.set(-2.2, 0, map.rows / 2);
    group.add(leftStand.group);
    animatedCrowd.push(...leftStand.crowdMeshes);

    const rightStand = buildStadiumGrandstand(standLen, 1);
    rightStand.group.position.set(map.cols + 2.2, 0, map.rows / 2);
    group.add(rightStand.group);
    animatedCrowd.push(...rightStand.crowdMeshes);

    // 4 Corner Floodlight Towers angled toward center pitch
    const corners = [
      [-1.8, 1.5, 0.7],
      [map.cols + 1.8, 1.5, -0.7],
      [-1.8, map.rows - 1.5, 2.4],
      [map.cols + 1.8, map.rows - 1.5, -2.4],
    ];
    for (const [cx, cz, ry] of corners) {
      const tower = buildFloodlightTower();
      tower.position.set(cx, 0, cz);
      tower.rotation.y = ry;
      group.add(tower);
    }
  } else if (biome.style === 'crystal_mine') {
    // Purple Canyon Cliffs & Giant Glowing Amethyst Crystal Clusters!
    const sideSpots = [
      [-2.4, 3.5],
      [-2.8, map.rows * 0.5],
      [-2.4, map.rows - 3.5],
      [map.cols + 2.4, 3.5],
      [map.cols + 2.8, map.rows * 0.5],
      [map.cols + 2.4, map.rows - 3.5],
    ];
    for (let i = 0; i < sideSpots.length; i++) {
      const [sx, sz] = sideSpots[i];
      const cliff = buildCanyonMesa(1.1 + (i % 2) * 0.35, 0x5c3c5c);
      cliff.position.set(sx + (sx < 0 ? -1.4 : 1.4), 0, sz);
      group.add(cliff);

      const cluster = buildCrystalCluster(1.0 + (i % 2) * 0.3);
      cluster.position.set(sx, 0, sz + (i % 2 === 0 ? 1.6 : -1.6));
      group.add(cluster);
      animatedCrystals.push(cluster);
    }
  } else {
    // Wild West / Canyon / Oasis / Gulch: Red-Rock Mesas, Saguaro Cacti, Lantern Posts & Boulders
    const mesaColor = biome.style === 'red_gulch' ? 0xa84826 : 0xb56d3d;
    const spots = [
      [-2.2, 2.5],
      [-2.6, map.rows * 0.34],
      [-2.4, map.rows * 0.66],
      [-2.2, map.rows - 2.5],
      [map.cols + 2.2, 2.5],
      [map.cols + 2.6, map.rows * 0.34],
      [map.cols + 2.4, map.rows * 0.66],
      [map.cols + 2.2, map.rows - 2.5],
    ];
    for (let i = 0; i < spots.length; i++) {
      const [sx, sz] = spots[i];
      if (i % 2 === 0) {
        const cactus = buildSaguaroCactus();
        cactus.position.set(sx, 0, sz);
        cactus.rotation.y = i * 1.1;
        group.add(cactus);
      } else {
        const mesa = buildCanyonMesa(0.95 + (i % 3) * 0.25, mesaColor);
        mesa.position.set(sx + (sx < 0 ? -1.2 : 1.2), 0, sz);
        group.add(mesa);
      }
    }
  }

  return { group, animatedCrowd, animatedCrystals };
}

/**
 * Subtle ambient floating dust motes / crystal sparkles drifting across the arena.
 */
export function buildAmbientParticles(map, colorHex, count = 34) {
  const group = new THREE.Group();
  const geo = new THREE.OctahedronGeometry(0.08, 0);
  const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.62 });
  const motes = [];

  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    const bx = ((i * 5.7) % Math.max(1, map.cols - 2)) + 1;
    const bz = ((i * 7.3) % Math.max(1, map.rows - 2)) + 1;
    const by = 0.8 + (i % 5) * 0.55;
    m.position.set(bx, by, bz);
    m.userData = { bx, by, bz, speed: 0.6 + (i % 4) * 0.25, phase: i * 0.9 };
    group.add(m);
    motes.push(m);
  }

  return { group, motes };
}
