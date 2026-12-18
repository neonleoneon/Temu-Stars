import * as THREE from 'three';
import { getSkinById } from '../data/skins.js';

let cachedGradientMap = null;
let cachedOutlineMat = null;

/**
 * Creates a crisp 4-step toon gradient texture for authentic Brawl Stars cel-shading.
 */
export function getToonGradientMap() {
  if (cachedGradientMap) return cachedGradientMap;
  const data = new Uint8Array([
    105, 105, 105, 255,
    170, 170, 170, 255,
    225, 225, 225, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  cachedGradientMap = tex;
  return tex;
}

export function getOutlineMat() {
  if (cachedOutlineMat) return cachedOutlineMat;
  cachedOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x0e1320,
    side: THREE.BackSide,
  });
  return cachedOutlineMat;
}

export function toonMat(color, opts = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(),
    ...opts,
  });
}

function addMesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addEyes(headGroup, eyeY = 0.04, eyeZ = 0.34, style = 'normal') {
  const whiteMat = toonMat(0xffffff);
  const darkMat = toonMat(0x111520);

  if (style === 'hollow') {
    // Poco / Spike hollow dark cartoon eyes
    addMesh(headGroup, new THREE.SphereGeometry(0.085, 12, 10), darkMat, [-0.14, eyeY, eyeZ], [0, 0, 0], [1, 1.15, 0.5]);
    addMesh(headGroup, new THREE.SphereGeometry(0.085, 12, 10), darkMat, [0.14, eyeY, eyeZ], [0, 0, 0], [1, 1.15, 0.5]);
    return;
  }

  if (style === 'cyclops') {
    // Barley glowing yellow eye
    const rimMat = toonMat(0x222a35);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe44d });
    addMesh(headGroup, new THREE.CylinderGeometry(0.13, 0.13, 0.08, 16), rimMat, [0, eyeY, eyeZ], [Math.PI / 2, 0, 0]);
    addMesh(headGroup, new THREE.SphereGeometry(0.1, 12, 10), glowMat, [0, eyeY, eyeZ + 0.02], [0, 0, 0], [1, 1, 0.55]);
    return;
  }

  // Standard expressive Brawl Stars eyes
  for (const sx of [-0.13, 0.13]) {
    addMesh(headGroup, new THREE.SphereGeometry(0.075, 12, 10), whiteMat, [sx, eyeY, eyeZ], [0, 0, 0], [1, 1.15, 0.55]);
    addMesh(headGroup, new THREE.SphereGeometry(0.045, 10, 8), darkMat, [sx, eyeY, eyeZ + 0.032], [0, 0, 0], [1, 1.1, 0.5]);
    // Eye highlight
    addMesh(headGroup, new THREE.SphereGeometry(0.018, 8, 8), whiteMat, [sx - 0.015, eyeY + 0.025, eyeZ + 0.052]);
  }
}

function buildShotgun(colorBarrel = 0x5d6d7e, colorStock = 0x8b4513, doubleBarrel = false) {
  const g = new THREE.Group();
  const metal = toonMat(colorBarrel);
  const darkMetal = toonMat(0x2c3e50);
  const wood = toonMat(colorStock);

  // Wooden stock
  addMesh(g, new THREE.BoxGeometry(0.14, 0.16, 0.34), wood, [0, -0.02, -0.14]);
  // Receiver
  addMesh(g, new THREE.BoxGeometry(0.16, 0.15, 0.26), darkMetal, [0, 0.02, 0.1]);
  // Barrel(s)
  if (doubleBarrel) {
    addMesh(g, new THREE.CylinderGeometry(0.055, 0.055, 0.58, 10), metal, [-0.05, 0.05, 0.45], [Math.PI / 2, 0, 0]);
    addMesh(g, new THREE.CylinderGeometry(0.055, 0.055, 0.58, 10), metal, [0.05, 0.05, 0.45], [Math.PI / 2, 0, 0]);
  } else {
    addMesh(g, new THREE.CylinderGeometry(0.065, 0.065, 0.62, 12), metal, [0, 0.05, 0.45], [Math.PI / 2, 0, 0]);
    // Pump grip
    addMesh(g, new THREE.BoxGeometry(0.14, 0.1, 0.2), wood, [0, -0.02, 0.4]);
  }
  return g;
}

function buildRevolver() {
  const g = new THREE.Group();
  const silver = toonMat(0xd5dbdb);
  const gold = toonMat(0xf1c40f);
  const grip = toonMat(0x6e2c00);

  addMesh(g, new THREE.BoxGeometry(0.08, 0.18, 0.11), grip, [0, -0.08, -0.04], [0.28, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.065, 0.065, 0.12, 10), gold, [0, 0.03, 0.06], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.04, 0.045, 0.32, 10), silver, [0, 0.05, 0.26], [Math.PI / 2, 0, 0]);
  return g;
}

function buildGuitar() {
  const g = new THREE.Group();
  const yellow = toonMat(0xf4d03f);
  const red = toonMat(0xe74c3c);
  const dark = toonMat(0x2c1e16);

  // Body (two overlapping cylinders)
  addMesh(g, new THREE.CylinderGeometry(0.24, 0.24, 0.11, 16), yellow, [0, 0, 0], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.18, 0.18, 0.11, 16), yellow, [0, 0.22, 0], [Math.PI / 2, 0, 0]);
  // Soundhole
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.08, 0.125, 12), dark, [0, 0.06, 0], [Math.PI / 2, 0, 0]);
  // Decorative trim
  addMesh(g, new THREE.TorusGeometry(0.11, 0.02, 8, 16), red, [0, 0.06, 0.06]);
  // Neck & headstock
  addMesh(g, new THREE.BoxGeometry(0.09, 0.45, 0.06), dark, [0, 0.52, 0]);
  addMesh(g, new THREE.BoxGeometry(0.13, 0.15, 0.07), red, [0, 0.78, 0]);
  return g;
}

function buildGunbrella() {
  const g = new THREE.Group();
  const pink = toonMat(0xff6b81);
  const gold = toonMat(0xf7dc6f);
  const white = toonMat(0xffffff);

  // Handle & shaft
  addMesh(g, new THREE.CylinderGeometry(0.035, 0.035, 0.95, 10), gold, [0, 0.02, 0.35], [Math.PI / 2, 0, 0]);
  // Closed parasol cone
  addMesh(g, new THREE.ConeGeometry(0.18, 0.52, 12), pink, [0, 0.02, 0.48], [Math.PI / 2, 0, 0]);
  // Lace ring
  addMesh(g, new THREE.TorusGeometry(0.17, 0.03, 8, 14), white, [0, 0.02, 0.24]);
  return g;
}

function buildBottle() {
  const g = new THREE.Group();
  const green = toonMat(0x2ecc71);
  const cork = toonMat(0xd35400);
  const label = toonMat(0xf9e79f);

  addMesh(g, new THREE.CylinderGeometry(0.11, 0.12, 0.28, 12), green, [0, 0.08, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.115, 0.115, 0.11, 12), label, [0, 0.07, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.045, 0.07, 0.14, 10), green, [0, 0.28, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8), cork, [0, 0.37, 0]);
  return g;
}

function buildCactusBall() {
  const g = new THREE.Group();
  const green = toonMat(0x2ecc71);
  const spikeMat = toonMat(0xffeaa7);
  addMesh(g, new THREE.SphereGeometry(0.16, 12, 10), green, [0, 0, 0]);
  const dirs = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (const [dx, dy, dz] of dirs) {
    const spike = addMesh(g, new THREE.ConeGeometry(0.035, 0.12, 6), spikeMat, [dx * 0.16, dy * 0.16, dz * 0.16]);
    spike.lookAt(dx * 2, dy * 2, dz * 2);
    spike.rotateX(Math.PI / 2);
  }
  return g;
}

/**
 * Builds a complete, articulated 3D Brawl Stars character rig for the given brawler ID.
 * Returns { root, bodyGroup, headGroup, leftArm, rightArm, leftLeg, rightLeg, weaponPivot, materials }.
 */
export function buildBrawlerModel(brawlerId, skinId = null) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const headGroup = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const weaponPivot = new THREE.Group();

  bodyGroup.add(headGroup, leftArm, rightArm, leftLeg, rightLeg);

  const bootMat = toonMat(0x222633);
  const darkMat = toonMat(0x161922);

  if (brawlerId === 'shelly') {
    const skin = toonMat(0xd99b66);
    const shirt = toonMat(0x2e86de);
    const bandana = toonMat(0xffdd00);
    const shorts = toonMat(0x7d3c98);
    const hair = toonMat(0x8e44ad);

    // Legs & Boots
    leftLeg.position.set(-0.18, 0.42, 0);
    rightLeg.position.set(0.18, 0.42, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.1, 0.09, 0.28, 10), shorts, [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.2, 0.18, 0.28), bootMat, [0, -0.32, 0.04]);
    }

    // Torso & Yellow Bandana
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.28, 0.34, 0.52, 14), shirt, [0, 0.68, 0]);
    addMesh(bodyGroup, new THREE.TorusGeometry(0.26, 0.075, 10, 18), bandana, [0, 0.94, 0.02], [Math.PI / 2, 0, 0]);
    addMesh(bodyGroup, new THREE.ConeGeometry(0.16, 0.24, 4), bandana, [0, 0.82, 0.26], [Math.PI, 0, 0]);

    // Head + Purple Spiky Hair & Ponytail
    headGroup.position.set(0, 1.24, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.38, 18, 16), skin, [0, 0, 0]);
    addEyes(headGroup, 0.02, 0.34);
    // Cheek band-aid
    addMesh(headGroup, new THREE.BoxGeometry(0.12, 0.055, 0.03), toonMat(0xf5cba7), [0.22, -0.06, 0.29], [0, 0.5, -0.2]);
    // Hair cap + spikes + ponytail
    addMesh(headGroup, new THREE.SphereGeometry(0.41, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hair, [0, 0.04, -0.03]);
    addMesh(headGroup, new THREE.ConeGeometry(0.15, 0.36, 8), hair, [-0.14, 0.38, 0.16], [0.4, 0, 0.3]);
    addMesh(headGroup, new THREE.ConeGeometry(0.16, 0.4, 8), hair, [0.1, 0.42, 0.1], [0.2, 0, -0.25]);
    addMesh(headGroup, new THREE.SphereGeometry(0.22, 12, 10), hair, [0, 0.12, -0.45], [0, 0, 0], [0.85, 1.2, 1.1]);

    // Arms & Shotgun
    leftArm.position.set(-0.38, 0.84, 0);
    rightArm.position.set(0.38, 0.84, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.09, 0.26, 6, 10), skin, [0, -0.14, 0.1], [-0.6, 0, 0.2]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.09, 0.26, 6, 10), skin, [0, -0.14, 0.12], [-0.9, 0, -0.1]);
    weaponPivot.position.set(0, -0.2, 0.22);
    weaponPivot.add(buildShotgun(0x636e72, 0xa0522d, false));
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'colt') {
    const skin = toonMat(0xf2c29b);
    const vest = toonMat(0x2471a3);
    const white = toonMat(0xf8f9fa);
    const redHair = toonMat(0xe74c3c);
    const gold = toonMat(0xf4d03f);
    const jeans = toonMat(0x1b4f72);

    leftLeg.position.set(-0.17, 0.42, 0);
    rightLeg.position.set(0.17, 0.42, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.095, 0.085, 0.3, 10), jeans, [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.19, 0.17, 0.27), toonMat(0x6e2c00), [0, -0.32, 0.04]);
    }

    // Sheriff vest + gold star
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.27, 0.3, 0.54, 14), vest, [0, 0.69, 0]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.16, 0.44, 0.08), white, [0, 0.7, 0.26]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.56, 0.09, 0.56), toonMat(0x5d4037), [0, 0.45, 0]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.14, 0.12, 0.08), gold, [0, 0.45, 0.29]);
    addMesh(bodyGroup, new THREE.OctahedronGeometry(0.075, 0), gold, [-0.15, 0.82, 0.28]);

    // Head + Giant Red Pompadour
    headGroup.position.set(0, 1.24, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.36, 18, 16), skin, [0, 0, 0]);
    addEyes(headGroup, 0.02, 0.33);
    // Red pompadour wave
    addMesh(headGroup, new THREE.SphereGeometry(0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), redHair, [0, 0.06, -0.02]);
    addMesh(headGroup, new THREE.CapsuleGeometry(0.17, 0.34, 8, 12), redHair, [0, 0.35, 0.14], [1.2, 0, 0]);
    // Sideburns
    addMesh(headGroup, new THREE.BoxGeometry(0.08, 0.2, 0.12), redHair, [-0.34, -0.04, 0.08]);
    addMesh(headGroup, new THREE.BoxGeometry(0.08, 0.2, 0.12), redHair, [0.34, -0.04, 0.08]);

    // Dual Revolvers!
    leftArm.position.set(-0.37, 0.84, 0);
    rightArm.position.set(0.37, 0.84, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.085, 0.26, 6, 10), vest, [0, -0.14, 0.12], [-0.95, 0, 0.1]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.085, 0.26, 6, 10), vest, [0, -0.14, 0.12], [-0.95, 0, -0.1]);
    const leftGun = buildRevolver();
    leftGun.position.set(0, -0.18, 0.24);
    leftArm.add(leftGun);
    weaponPivot.position.set(0, -0.18, 0.24);
    weaponPivot.add(buildRevolver());
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'el_primo') {
    const skin = toonMat(0xc68642);
    const maskBlue = toonMat(0x1f75fe);
    const red = toonMat(0xe74c3c);
    const gold = toonMat(0xf1c40f);

    // Thick legs & red wrestling boots
    leftLeg.position.set(-0.22, 0.42, 0);
    rightLeg.position.set(0.22, 0.42, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.13, 0.12, 0.28, 12), skin, [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.24, 0.22, 0.32), red, [0, -0.32, 0.04]);
    }

    // Broad muscular torso + championship belt
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.42, 0.34, 0.62, 14), skin, [0, 0.74, 0]);
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.36, 0.36, 0.2, 14), maskBlue, [0, 0.46, 0]);
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.38, 0.38, 0.12, 14), red, [0, 0.54, 0]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.2, 0.16, 0.1), gold, [0, 0.54, 0.36]);

    // Luchador masked head
    headGroup.position.set(0, 1.32, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.4, 18, 16), maskBlue, [0, 0, 0]);
    // Mouth opening
    addMesh(headGroup, new THREE.SphereGeometry(0.18, 12, 10), skin, [0, -0.16, 0.29], [0, 0, 0], [1.1, 0.75, 0.5]);
    // Red eye patches + glowing white eyes
    addMesh(headGroup, new THREE.BoxGeometry(0.42, 0.16, 0.12), red, [0, 0.05, 0.33]);
    addEyes(headGroup, 0.05, 0.37);
    // Golden forehead crest
    addMesh(headGroup, new THREE.ConeGeometry(0.11, 0.26, 5), gold, [0, 0.28, 0.32], [0.3, 0, 0]);

    // Huge muscular arms & fists
    leftArm.position.set(-0.5, 0.9, 0);
    rightArm.position.set(0.5, 0.9, 0);
    for (const arm of [leftArm, rightArm]) {
      addMesh(arm, new THREE.CapsuleGeometry(0.14, 0.32, 8, 10), skin, [0, -0.16, 0.12], [-0.7, 0, 0]);
      addMesh(arm, new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12), red, [0, -0.26, 0.22], [-0.7, 0, 0]);
      addMesh(arm, new THREE.SphereGeometry(0.18, 12, 10), skin, [0, -0.34, 0.3]);
    }
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'barley') {
    const metal = toonMat(0x95a5a6);
    const vest = toonMat(0x2980b9);
    const white = toonMat(0xf8f9fa);
    const hatMat = toonMat(0x1e272e);
    const red = toonMat(0xe74c3c);

    leftLeg.position.set(-0.16, 0.42, 0);
    rightLeg.position.set(0.16, 0.42, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.08, 0.08, 0.3, 10), metal, [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.18, 0.16, 0.26), bootMat, [0, -0.32, 0.04]);
    }

    // Robot torso + bartender apron + red bow tie
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.28, 0.32, 0.56, 14), vest, [0, 0.7, 0]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.32, 0.46, 0.08), white, [0, 0.64, 0.27]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.2, 0.09, 0.08), red, [0, 0.94, 0.28]);

    // Cylindrical robot head + cyclops eye + bowler hat + mustache
    headGroup.position.set(0, 1.24, 0);
    addMesh(headGroup, new THREE.CylinderGeometry(0.33, 0.33, 0.52, 16), metal, [0, 0, 0]);
    addEyes(headGroup, 0.04, 0.31, 'cyclops');
    // White mustache
    addMesh(headGroup, new THREE.CapsuleGeometry(0.055, 0.26, 6, 10), white, [0, -0.13, 0.33], [0, 0, Math.PI / 2]);
    // Bowler hat
    addMesh(headGroup, new THREE.CylinderGeometry(0.44, 0.44, 0.06, 16), hatMat, [0, 0.27, 0]);
    addMesh(headGroup, new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), hatMat, [0, 0.28, 0]);
    addMesh(headGroup, new THREE.CylinderGeometry(0.285, 0.285, 0.06, 14), red, [0, 0.31, 0]);

    // Arms + Green Glass Bottle
    leftArm.position.set(-0.37, 0.84, 0);
    rightArm.position.set(0.37, 0.84, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.08, 0.28, 6, 10), vest, [0, -0.14, 0.06], [-0.3, 0, 0.15]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.08, 0.28, 6, 10), vest, [0, -0.14, 0.12], [-0.9, 0, -0.1]);
    weaponPivot.position.set(0, -0.16, 0.28);
    weaponPivot.add(buildBottle());
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'poco') {
    const bone = toonMat(0xfdfefe);
    const suit = toonMat(0x7d3c98);
    const gold = toonMat(0xf1c40f);
    const pink = toonMat(0xff4757);

    leftLeg.position.set(-0.16, 0.42, 0);
    rightLeg.position.set(0.16, 0.42, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.085, 0.08, 0.28, 10), suit, [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.19, 0.17, 0.26), bootMat, [0, -0.32, 0.04]);
    }

    // Purple mariachi jacket + pink bow tie
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.26, 0.32, 0.54, 14), suit, [0, 0.69, 0]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.22, 0.1, 0.09), pink, [0, 0.94, 0.26]);

    // Skeleton head + huge golden Sombrero!
    headGroup.position.set(0, 1.24, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.36, 18, 16), bone, [0, 0, 0]);
    addEyes(headGroup, 0.04, 0.33, 'hollow');
    // Smile
    addMesh(headGroup, new THREE.BoxGeometry(0.22, 0.06, 0.05), darkMat, [0, -0.15, 0.33]);
    // Giant Sombrero
    addMesh(headGroup, new THREE.CylinderGeometry(0.72, 0.78, 0.09, 20), gold, [0, 0.22, -0.02], [-0.08, 0, 0]);
    addMesh(headGroup, new THREE.TorusGeometry(0.75, 0.045, 8, 22), pink, [0, 0.2, -0.02], [Math.PI / 2 - 0.08, 0, 0]);
    addMesh(headGroup, new THREE.ConeGeometry(0.35, 0.38, 16), gold, [0, 0.42, -0.03], [-0.08, 0, 0]);

    // Arms + Yellow Acoustic Guitar!
    leftArm.position.set(-0.36, 0.84, 0);
    rightArm.position.set(0.36, 0.84, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), suit, [0, -0.14, 0.12], [-0.8, 0.3, 0.1]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), suit, [0, -0.14, 0.12], [-0.8, -0.2, -0.1]);
    weaponPivot.position.set(-0.12, -0.14, 0.32);
    weaponPivot.rotation.set(0.2, 0.1, 0.95);
    weaponPivot.add(buildGuitar());
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'bull') {
    const skin = toonMat(0xe0a978);
    const leather = toonMat(0x222630);
    const shirt = toonMat(0xc0392b);
    const gold = toonMat(0xf1c40f);
    const hair = toonMat(0x14161f);

    leftLeg.position.set(-0.22, 0.42, 0);
    rightLeg.position.set(0.22, 0.42, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.13, 0.12, 0.28, 12), toonMat(0x2c3e50), [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.24, 0.2, 0.32), bootMat, [0, -0.32, 0.04]);
    }

    // Broad leather biker jacket + skull shoulder pad
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.42, 0.35, 0.62, 14), leather, [0, 0.74, 0]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.22, 0.48, 0.09), shirt, [0, 0.74, 0.34]);
    addMesh(bodyGroup, new THREE.SphereGeometry(0.16, 10, 8), toonMat(0xdfe6e9), [-0.42, 0.98, 0]);

    // Head + Giant Black Pompadour + Gold Nose Ring
    headGroup.position.set(0, 1.3, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.39, 18, 16), skin, [0, 0, 0]);
    addEyes(headGroup, 0.04, 0.35);
    // Angry eyebrows
    addMesh(headGroup, new THREE.BoxGeometry(0.16, 0.05, 0.06), hair, [-0.14, 0.15, 0.36], [0, 0, -0.25]);
    addMesh(headGroup, new THREE.BoxGeometry(0.16, 0.05, 0.06), hair, [0.14, 0.15, 0.36], [0, 0, 0.25]);
    // Gold nose ring
    addMesh(headGroup, new THREE.TorusGeometry(0.06, 0.018, 8, 14), gold, [0, -0.08, 0.38]);
    // Towering black pompadour
    addMesh(headGroup, new THREE.CapsuleGeometry(0.22, 0.44, 8, 12), hair, [0, 0.38, 0.16], [1.15, 0, 0]);

    // Heavy arms + Double-Barrel Shotgun
    leftArm.position.set(-0.48, 0.88, 0);
    rightArm.position.set(0.48, 0.88, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.12, 0.28, 6, 10), leather, [0, -0.14, 0.1], [-0.5, 0, 0.15]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.12, 0.28, 6, 10), leather, [0, -0.14, 0.14], [-0.9, 0, -0.1]);
    weaponPivot.position.set(0, -0.2, 0.28);
    weaponPivot.add(buildShotgun(0x7f8c8d, 0x4a235a, true));
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'piper') {
    const skin = toonMat(0xfdebd0);
    const dress = toonMat(0x5dade2);
    const white = toonMat(0xffffff);
    const blonde = toonMat(0xf4d03f);
    const ribbon = toonMat(0x2e86de);

    leftLeg.position.set(-0.14, 0.38, 0);
    rightLeg.position.set(0.14, 0.38, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.BoxGeometry(0.16, 0.15, 0.24), white, [0, -0.28, 0.04]);
    }

    // Iconic flared sky-blue Victorian princess dress
    addMesh(bodyGroup, new THREE.ConeGeometry(0.48, 0.65, 18), dress, [0, 0.56, 0]);
    addMesh(bodyGroup, new THREE.TorusGeometry(0.47, 0.04, 8, 20), white, [0, 0.25, 0], [Math.PI / 2, 0, 0]);
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.22, 0.26, 0.34, 14), dress, [0, 0.9, 0]);

    // Blonde hair + bun + blue bow
    headGroup.position.set(0, 1.28, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.35, 18, 16), skin, [0, 0, 0]);
    addEyes(headGroup, 0.02, 0.32);
    addMesh(headGroup, new THREE.SphereGeometry(0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), blonde, [0, 0.04, -0.02]);
    addMesh(headGroup, new THREE.SphereGeometry(0.18, 12, 10), blonde, [0, 0.42, -0.06]);
    addMesh(headGroup, new THREE.BoxGeometry(0.28, 0.09, 0.08), ribbon, [0, 0.36, 0.12]);

    // White-gloved arms + Pink Gunbrella
    leftArm.position.set(-0.32, 0.9, 0);
    rightArm.position.set(0.32, 0.9, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.075, 0.26, 6, 10), white, [0, -0.14, 0.06], [-0.4, 0, 0.2]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.075, 0.26, 6, 10), white, [0, -0.14, 0.12], [-0.95, 0, -0.1]);
    weaponPivot.position.set(0, -0.18, 0.22);
    weaponPivot.add(buildGunbrella());
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'nita') {
    const skin = toonMat(0xd99b66);
    const redHood = toonMat(0xc0392b);
    const darkRed = toonMat(0x7b241c);
    const cyan = toonMat(0x1abc9c);
    const gold = toonMat(0xf1c40f);
    const white = toonMat(0xffffff);

    leftLeg.position.set(-0.17, 0.38, 0);
    rightLeg.position.set(0.17, 0.38, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.1, 0.09, 0.24, 10), skin, [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.19, 0.16, 0.26), darkRed, [0, -0.28, 0.04]);
    }

    // Shaman tunic + cyan belt + golden pendant
    addMesh(bodyGroup, new THREE.ConeGeometry(0.4, 0.56, 16), redHood, [0, 0.62, 0]);
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.32, 0.35, 0.1, 14), cyan, [0, 0.48, 0]);
    addMesh(bodyGroup, new THREE.OctahedronGeometry(0.09, 0), gold, [0, 0.78, 0.29]);

    // Iconic Red Bear-Head Hood!
    headGroup.position.set(0, 1.2, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.35, 16, 14), skin, [0, -0.05, 0.04]);
    addMesh(headGroup, new THREE.SphereGeometry(0.44, 18, 14), redHood, [0, 0.06, -0.03]);
    // Bear hood snout & yellow bear eyes on top of hood
    addMesh(headGroup, new THREE.SphereGeometry(0.17, 12, 10), darkRed, [0, 0.16, 0.35]);
    addMesh(headGroup, new THREE.SphereGeometry(0.06, 8, 8), darkMat, [0, 0.2, 0.49]);
    addMesh(headGroup, new THREE.SphereGeometry(0.065, 10, 8), gold, [-0.15, 0.25, 0.36]);
    addMesh(headGroup, new THREE.SphereGeometry(0.065, 10, 8), gold, [0.15, 0.25, 0.36]);
    // Round bear ears
    addMesh(headGroup, new THREE.SphereGeometry(0.14, 12, 10), redHood, [-0.34, 0.38, 0.02]);
    addMesh(headGroup, new THREE.SphereGeometry(0.14, 12, 10), redHood, [0.34, 0.38, 0.02]);
    // Bear teeth rim
    for (const tx of [-0.12, 0, 0.12]) {
      addMesh(headGroup, new THREE.ConeGeometry(0.04, 0.09, 5), white, [tx, -0.06, 0.37], [Math.PI, 0, 0]);
    }

    // Bear-claw hands
    leftArm.position.set(-0.38, 0.8, 0);
    rightArm.position.set(0.38, 0.8, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.095, 0.26, 6, 10), skin, [0, -0.14, 0.12], [-0.7, 0, 0.2]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.095, 0.26, 6, 10), skin, [0, -0.14, 0.12], [-0.7, 0, -0.2]);
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'mortis') {
    const pale = toonMat(0xdfe6e9);
    const coat = toonMat(0x5b2c6f);
    const hatMat = toonMat(0x1b1e26);
    const magenta = toonMat(0xe84393);
    const gold = toonMat(0xf1c40f);
    const metal = toonMat(0x95a5a6);

    leftLeg.position.set(-0.15, 0.42, 0);
    rightLeg.position.set(0.15, 0.42, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.08, 0.075, 0.3, 10), hatMat, [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.17, 0.16, 0.28), hatMat, [0, -0.32, 0.05]);
    }

    // Long Victorian purple vampire coat + high collar + bat cape
    addMesh(bodyGroup, new THREE.ConeGeometry(0.36, 0.68, 14), coat, [0, 0.68, 0]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.28, 0.22, 0.12), magenta, [0, 0.96, -0.16]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.56, 0.56, 0.06), coat, [0, 0.68, -0.28], [0.22, 0, 0]);

    // Pale face + Iconic Tall Black Top Hat!
    headGroup.position.set(0, 1.28, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.34, 16, 14), pale, [0, 0, 0]);
    addEyes(headGroup, 0.03, 0.31);
    // Top hat brim + tall crown + magenta band
    addMesh(headGroup, new THREE.CylinderGeometry(0.5, 0.5, 0.06, 18), hatMat, [0, 0.26, 0]);
    addMesh(headGroup, new THREE.CylinderGeometry(0.3, 0.26, 0.52, 16), hatMat, [0, 0.52, 0]);
    addMesh(headGroup, new THREE.CylinderGeometry(0.28, 0.27, 0.1, 16), magenta, [0, 0.33, 0]);

    // Arms + Signature Shovel with Golden Lantern!
    leftArm.position.set(-0.35, 0.86, 0);
    rightArm.position.set(0.35, 0.86, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.075, 0.28, 6, 10), coat, [0, -0.14, 0.08], [-0.4, 0, 0.15]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.075, 0.28, 6, 10), coat, [0, -0.14, 0.14], [-0.95, 0, -0.1]);
    weaponPivot.position.set(0, -0.18, 0.24);
    const shovel = new THREE.Group();
    addMesh(shovel, new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8), toonMat(0x784212), [0, 0, 0.22], [Math.PI / 2, 0, 0]);
    addMesh(shovel, new THREE.BoxGeometry(0.26, 0.06, 0.32), metal, [0, 0, 0.84]);
    addMesh(shovel, new THREE.SphereGeometry(0.085, 10, 8), gold, [0, -0.1, 0.55]);
    weaponPivot.add(shovel);
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'crow') {
    const feathers = toonMat(0x222f3e);
    const jacket = toonMat(0x161c24);
    const beak = toonMat(0xf1c40f);
    const poisonGreen = new THREE.MeshBasicMaterial({ color: 0x2ecc71 });
    const white = toonMat(0xecf0f1);

    leftLeg.position.set(-0.15, 0.42, 0);
    rightLeg.position.set(0.15, 0.42, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.08, 0.07, 0.3, 10), toonMat(0x34495e), [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.18, 0.15, 0.26), bootMat, [0, -0.32, 0.04]);
    }

    // Sleek black leather biker jacket + white zipper X
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.28, 0.26, 0.52, 14), jacket, [0, 0.69, 0]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.32, 0.05, 0.06), white, [0, 0.72, 0.26], [0, 0, 0.65]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.32, 0.05, 0.06), white, [0, 0.72, 0.26], [0, 0, -0.65]);

    // Crow bird head + sharp golden beak + head tuft!
    headGroup.position.set(0, 1.24, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.35, 16, 14), feathers, [0, 0, 0]);
    addEyes(headGroup, 0.06, 0.32);
    // Golden beak
    addMesh(headGroup, new THREE.ConeGeometry(0.14, 0.36, 8), beak, [0, -0.04, 0.42], [Math.PI / 2 + 0.15, 0, 0]);
    // Spiky feather mohawk
    addMesh(headGroup, new THREE.ConeGeometry(0.12, 0.32, 6), feathers, [0, 0.36, -0.05], [-0.4, 0, 0]);
    addMesh(headGroup, new THREE.ConeGeometry(0.1, 0.28, 6), feathers, [0, 0.28, -0.22], [-0.85, 0, 0]);

    // Arms + Dual Glowing Green Poison Daggers!
    leftArm.position.set(-0.36, 0.84, 0);
    rightArm.position.set(0.36, 0.84, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), jacket, [0, -0.14, 0.12], [-0.85, 0, 0.15]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.08, 0.26, 6, 10), jacket, [0, -0.14, 0.12], [-0.85, 0, -0.15]);
    addMesh(leftArm, new THREE.ConeGeometry(0.055, 0.36, 6), poisonGreen, [0, -0.18, 0.36], [Math.PI / 2, 0, 0]);
    weaponPivot.position.set(0, -0.18, 0.28);
    addMesh(weaponPivot, new THREE.ConeGeometry(0.055, 0.38, 6), poisonGreen, [0, 0, 0.12], [Math.PI / 2, 0, 0]);
    rightArm.add(weaponPivot);
  } else if (brawlerId === 'leon') {
    const hoodie = toonMat(0x2ecc71);
    const darkGreen = toonMat(0x1e8449);
    const skin = toonMat(0xc68642);
    const shorts = toonMat(0x2980b9);
    const yellow = toonMat(0xffdd00);
    const red = toonMat(0xff4757);
    const bladeMat = new THREE.MeshBasicMaterial({ color: 0x55efc4 });

    leftLeg.position.set(-0.16, 0.4, 0);
    rightLeg.position.set(0.16, 0.4, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.09, 0.085, 0.26, 10), shorts, [0, -0.1, 0]);
      addMesh(leg, new THREE.BoxGeometry(0.18, 0.14, 0.24), skin, [0, -0.3, 0.03]);
    }

    // Green Chameleon Hoodie + red zipper tongue + dorsal spikes
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.32, 0.36, 0.56, 14), hoodie, [0, 0.68, 0]);
    addMesh(bodyGroup, new THREE.BoxGeometry(0.07, 0.46, 0.08), darkGreen, [0, 0.68, 0.34]);
    addMesh(bodyGroup, new THREE.SphereGeometry(0.08, 10, 8), red, [0, 0.88, 0.36], [0, 0, 0], [0.9, 1.4, 0.5]);

    // Iconic Chameleon Hood covering upper face + big yellow hood eyes + red lollipop!
    headGroup.position.set(0, 1.24, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.35, 16, 14), skin, [0, -0.05, 0.04]);
    addMesh(headGroup, new THREE.SphereGeometry(0.43, 18, 14), hoodie, [0, 0.05, -0.02]);
    // Big goofy yellow chameleon eyes on top of hood
    addMesh(headGroup, new THREE.SphereGeometry(0.11, 12, 10), yellow, [-0.24, 0.28, 0.24]);
    addMesh(headGroup, new THREE.SphereGeometry(0.11, 12, 10), yellow, [0.24, 0.28, 0.24]);
    addMesh(headGroup, new THREE.SphereGeometry(0.05, 8, 8), darkMat, [-0.24, 0.28, 0.34]);
    addMesh(headGroup, new THREE.SphereGeometry(0.05, 8, 8), darkMat, [0.24, 0.28, 0.34]);
    // Lollipop stick sticking out!
    addMesh(headGroup, new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), toonMat(0xffffff), [0.14, -0.14, 0.42], [Math.PI / 2, 0, -0.3]);

    // Arms + Spinning Shuriken Blade!
    leftArm.position.set(-0.4, 0.82, 0);
    rightArm.position.set(0.4, 0.82, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.1, 0.26, 6, 10), hoodie, [0, -0.14, 0.08], [-0.4, 0, 0.15]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.1, 0.26, 6, 10), hoodie, [0, -0.14, 0.14], [-0.9, 0, -0.1]);
    weaponPivot.position.set(0, -0.18, 0.32);
    addMesh(weaponPivot, new THREE.OctahedronGeometry(0.16, 0), bladeMat, [0, 0, 0], [0, 0, 0], [1, 0.25, 1]);
    rightArm.add(weaponPivot);
  } else {
    // SPIKE (Legendary Cactus!)
    const green = toonMat(0x2ecc71);
    const vest = toonMat(0x8e44ad);
    const shorts = toonMat(0x8b5a2b);
    const flowerPink = toonMat(0xff4757);
    const flowerCenter = toonMat(0xffdd00);

    leftLeg.position.set(-0.18, 0.36, 0);
    rightLeg.position.set(0.18, 0.36, 0);
    for (const leg of [leftLeg, rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.11, 0.1, 0.26, 10), green, [0, -0.14, 0]);
    }

    addMesh(bodyGroup, new THREE.SphereGeometry(0.42, 18, 16), green, [0, 0.72, 0], [0, 0, 0], [1, 1.05, 0.95]);
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.4, 0.42, 0.34, 16), vest, [0, 0.72, -0.02]);
    addMesh(bodyGroup, new THREE.CylinderGeometry(0.38, 0.34, 0.2, 14), shorts, [0, 0.45, 0]);

    headGroup.position.set(0, 1.24, 0);
    addMesh(headGroup, new THREE.SphereGeometry(0.4, 18, 16), green, [0, 0, 0]);
    addEyes(headGroup, 0.05, 0.36, 'hollow');
    addMesh(headGroup, new THREE.SphereGeometry(0.09, 10, 8), darkMat, [0, -0.14, 0.36], [0, 0, 0], [1.2, 0.9, 0.45]);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      addMesh(headGroup, new THREE.SphereGeometry(0.095, 10, 8), flowerPink, [Math.cos(a) * 0.12, 0.43, Math.sin(a) * 0.12], [0, 0, 0], [1, 0.55, 1]);
    }
    addMesh(headGroup, new THREE.SphereGeometry(0.075, 10, 8), flowerCenter, [0, 0.45, 0]);

    leftArm.position.set(-0.46, 0.84, 0);
    rightArm.position.set(0.46, 0.84, 0);
    addMesh(leftArm, new THREE.CapsuleGeometry(0.12, 0.28, 6, 10), green, [0, -0.12, 0.08], [-0.45, 0, 0.3]);
    addMesh(rightArm, new THREE.CapsuleGeometry(0.12, 0.28, 6, 10), green, [0, -0.12, 0.12], [-0.85, 0, -0.2]);
    weaponPivot.position.set(0, -0.16, 0.3);
    weaponPivot.add(buildCactusBall());
    rightArm.add(weaponPivot);
  }

  // Collect toon materials, apply equipped Skin palette overrides, and attach crisp Brawl Stars comic outlines
  const skin = skinId ? getSkinById(skinId) : null;
  const materials = [];
  const outlineTargets = [];
  const matIndexMap = new Map();

  root.traverse((obj) => {
    if (obj.isMesh && obj.material && obj.material.isMeshToonMaterial) {
      if (!matIndexMap.has(obj.material)) {
        matIndexMap.set(obj.material, matIndexMap.size);
        // Apply Skin palette to non-white/non-dark outfit materials
        if (skin && skin.palette) {
          const hex = obj.material.color.getHex();
          const isEyeOrBlack = hex === 0xffffff || hex === 0x111520 || hex === 0x161922 || hex === 0x222633;
          if (!isEyeOrBlack) {
            const idx = matIndexMap.get(obj.material);
            const keys = ['primary', 'accent', 'hair', 'secondary'];
            const chosen = skin.palette[keys[idx % keys.length]];
            if (chosen !== undefined) obj.material.color.setHex(chosen);
          }
        }
        materials.push({
          mat: obj.material,
          origEmissive: obj.material.emissive ? obj.material.emissive.clone() : new THREE.Color(0),
        });
      }
      // Add subtle comic outline on main silhouette pieces (skip tiny eye highlights)
      if (obj.geometry && obj.geometry.boundingSphere === null) {
        obj.geometry.computeBoundingSphere();
      }
      const rad = obj.geometry?.boundingSphere?.radius || 0;
      if (rad >= 0.14) {
        outlineTargets.push(obj);
      }
    }
  });

  const outlineMat = getOutlineMat();
  const outlines = [];
  for (const mesh of outlineTargets) {
    const out = new THREE.Mesh(mesh.geometry, outlineMat);
    out.scale.setScalar(1.065);
    out.userData.isOutline = true;
    mesh.add(out);
    outlines.push(out);
  }

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponPivot,
    materials,
    outlines,
  };
}

/**
 * Builds Nita's 3D summoned Bear companion ("Bruce") with crisp comic outlines.
 */
export function buildBearModel(isAlly = true) {
  const root = new THREE.Group();
  const fur = toonMat(0x8b4513);
  const snoutMat = toonMat(0xd29c64);
  const scarf = toonMat(isAlly ? 0x2e86de : 0xee5253);
  const dark = toonMat(0x111520);

  const parts = [];
  parts.push(addMesh(root, new THREE.SphereGeometry(0.54, 16, 14), fur, [0, 0.68, 0], [0, 0, 0], [1.05, 1.05, 0.95]));
  parts.push(addMesh(root, new THREE.TorusGeometry(0.42, 0.09, 8, 16), scarf, [0, 1.05, 0.04], [Math.PI / 2, 0, 0]));
  parts.push(addMesh(root, new THREE.SphereGeometry(0.4, 16, 14), fur, [0, 1.32, 0.08]));
  addMesh(root, new THREE.SphereGeometry(0.13, 10, 8), fur, [-0.3, 1.62, 0.05]);
  addMesh(root, new THREE.SphereGeometry(0.13, 10, 8), fur, [0.3, 1.62, 0.05]);
  addMesh(root, new THREE.SphereGeometry(0.19, 12, 10), snoutMat, [0, 1.24, 0.42]);
  addMesh(root, new THREE.SphereGeometry(0.06, 8, 8), dark, [0, 1.3, 0.58]);
  addMesh(root, new THREE.SphereGeometry(0.05, 8, 8), dark, [-0.14, 1.4, 0.42]);
  addMesh(root, new THREE.SphereGeometry(0.05, 8, 8), dark, [0.14, 1.4, 0.42]);
  parts.push(addMesh(root, new THREE.CapsuleGeometry(0.15, 0.34, 6, 8), fur, [-0.54, 0.78, 0.14], [-0.7, 0, 0.2]));
  parts.push(addMesh(root, new THREE.CapsuleGeometry(0.15, 0.34, 6, 8), fur, [0.54, 0.78, 0.14], [-0.7, 0, -0.2]));
  addMesh(root, new THREE.CylinderGeometry(0.16, 0.15, 0.32, 10), fur, [-0.24, 0.18, 0]);
  addMesh(root, new THREE.CylinderGeometry(0.16, 0.15, 0.32, 10), fur, [0.24, 0.18, 0]);

  const outlineMat = getOutlineMat();
  for (const m of parts) {
    const out = new THREE.Mesh(m.geometry, outlineMat);
    out.scale.setScalar(1.06);
    m.add(out);
  }

  root.scale.setScalar(0.75);
  return root;
}

/**
 * Animates walking, idle bounce, lobby celebrate hop, attack recoil, hit-flash, poison tint, and invisibility fade.
 */
export function animateBrawlerModel(
  rig,
  {
    time = 0,
    speedRatio = 0,
    hitFlash = false,
    poisoned = false,
    invisible = false,
    attackRecoil = 0,
    celebrate = 0,
    isLobby = false,
  } = {}
) {
  const walkCycle = time * 12;
  const swing = Math.min(1, speedRatio) * 0.65;

  if (isLobby) {
    const hop = celebrate > 0 ? Math.sin(celebrate * Math.PI) * 0.42 : 0;
    rig.bodyGroup.position.y = Math.sin(time * 3.0) * 0.04 + hop;
    rig.headGroup.rotation.y = Math.sin(time * 1.4) * 0.16;
    rig.leftArm.rotation.x = celebrate > 0 ? -1.4 : Math.sin(time * 2.4) * 0.08;
    rig.rightArm.rotation.x = celebrate > 0 ? -1.4 : -Math.sin(time * 2.4) * 0.08;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
  } else {
    rig.leftLeg.rotation.x = Math.sin(walkCycle) * swing;
    rig.rightLeg.rotation.x = -Math.sin(walkCycle) * swing;
    rig.leftArm.rotation.x = -Math.sin(walkCycle) * swing * 0.5;
    rig.rightArm.rotation.x = attackRecoil > 0 ? -0.55 * (attackRecoil / 0.16) : Math.sin(walkCycle) * swing * 0.25;
    rig.bodyGroup.position.y = Math.abs(Math.sin(walkCycle)) * swing * 0.14;
  }

  if (rig.outlines) {
    for (const o of rig.outlines) o.visible = !invisible;
  }

  for (const entry of rig.materials) {
    entry.mat.transparent = invisible;
    entry.mat.opacity = invisible ? 0.36 : 1.0;

    if (entry.mat.emissive) {
      if (hitFlash) {
        entry.mat.emissive.setHex(0xffffff);
        entry.mat.emissiveIntensity = 0.85;
      } else if (poisoned) {
        entry.mat.emissive.setHex(0x2ecc71);
        entry.mat.emissiveIntensity = 0.45;
      } else {
        entry.mat.emissive.copy(entry.origEmissive);
        entry.mat.emissiveIntensity = 0;
      }
    }
  }
}

