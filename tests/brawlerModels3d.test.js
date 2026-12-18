import { describe, it, expect } from 'vitest';
import { BRAWLERS } from '../src/data/brawlers.js';
import { animateBrawlerModel, buildBrawlerModel } from '../src/render/brawlerModels3d.js';

describe('3D Brawler Models (Three.js)', () => {
  it('constructs articulated 3D mesh rigs for all 8 real Brawl Stars brawlers', () => {
    for (const b of BRAWLERS) {
      const rig = buildBrawlerModel(b.id);
      expect(rig.root).toBeTruthy();
      expect(rig.materials.length).toBeGreaterThan(5);

      let meshCount = 0;
      rig.root.traverse((obj) => {
        if (obj.isMesh) meshCount++;
      });
      expect(meshCount).toBeGreaterThanOrEqual(10);

      // Ensure animation and hitFlash run cleanly without throwing
      animateBrawlerModel(rig, { time: 1.5, speedRatio: 0.8, hitFlash: true, isLobby: false });
      animateBrawlerModel(rig, { time: 2.0, speedRatio: 0, hitFlash: false, isLobby: true });
    }
  });
});
