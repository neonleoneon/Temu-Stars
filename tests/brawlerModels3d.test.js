import { describe, it, expect } from 'vitest';
import { BRAWLERS } from '../src/data/brawlers.js';
import { animateBrawlerModel, buildBearModel, buildBrawlerModel } from '../src/render/brawlerModels3d.js';

describe('3D Brawler & Pet Models (Three.js)', () => {
  it('constructs articulated 3D mesh rigs for all 12 real Brawl Stars brawlers + Bruce the Bear', () => {
    expect(BRAWLERS.length).toBe(12);
    for (const b of BRAWLERS) {
      const rig = buildBrawlerModel(b.id);
      expect(rig.root).toBeTruthy();
      expect(rig.materials.length).toBeGreaterThan(5);

      let meshCount = 0;
      rig.root.traverse((obj) => {
        if (obj.isMesh) meshCount++;
      });
      expect(meshCount).toBeGreaterThanOrEqual(10);

      animateBrawlerModel(rig, {
        time: 1.5,
        speedRatio: 0.8,
        hitFlash: true,
        poisoned: false,
        invisible: false,
        attackRecoil: 0.1,
        isLobby: false,
      });
      animateBrawlerModel(rig, {
        time: 2.0,
        speedRatio: 0,
        hitFlash: false,
        poisoned: true,
        invisible: true,
        isLobby: false,
      });
    }

    const bear = buildBearModel(true);
    let bearMeshes = 0;
    bear.traverse((o) => {
      if (o.isMesh) bearMeshes++;
    });
    expect(bearMeshes).toBeGreaterThanOrEqual(10);
  });
});

describe('3D Comic Outlines & Skin Restyling', () => {
  it('attaches comic outline meshes and applies Skin palettes cleanly', () => {
    const classic = buildBrawlerModel('shelly');
    const starShelly = buildBrawlerModel('shelly', 'star_shelly');
    expect(classic.outlines.length).toBeGreaterThan(2);
    expect(starShelly.outlines.length).toBeGreaterThan(2);
    expect(starShelly.materials.length).toBe(classic.materials.length);
  });
});
