import { describe, it, expect } from 'vitest';
import { GAME_MODES, parseMap } from '../src/data/maps.js';
import {
  buildAmbientParticles,
  buildBorderWallBlock,
  buildDestructibleObstacle,
  buildGemMine3D,
  buildGoalNet3D,
  buildLushBush,
  buildOuterEnvironment,
  buildPowerCubeBox3D,
  buildSafeModel3D,
  buildWaterTile,
  createSharedArenaAssets,
  getBiomeConfig,
} from '../src/render/mapAssets3d.js';

function countMeshes(root) {
  let n = 0;
  root.traverse((o) => {
    if (o.isMesh) n++;
  });
  return n;
}

describe('3D Map & Arena Environment Assets', () => {
  it('provides distinct biome configurations and builds outer environments for all 6 modes', () => {
    const styles = new Set();
    for (const mode of GAME_MODES) {
      const biome = getBiomeConfig(mode.id);
      expect(biome.id).toBe(mode.id);
      styles.add(biome.style);

      const map = parseMap(mode);
      const env = buildOuterEnvironment(map, mode.id);
      expect(countMeshes(env.group)).toBeGreaterThanOrEqual(8);

      if (mode.id === 'brawl_ball') {
        expect(env.animatedCrowd.length).toBeGreaterThan(20);
      }
      if (mode.id === 'gem_grab') {
        expect(env.animatedCrystals.length).toBeGreaterThanOrEqual(4);
      }

      const ambient = buildAmbientParticles(map, biome.ambientParticleColor, 20);
      expect(ambient.motes.length).toBe(20);
    }
    expect(styles.size).toBe(6);
  });

  it('constructs multi-part 3D obstacles, lush bushes, shorelines, and mode props cleanly', () => {
    const mode = GAME_MODES[0]; // gem_grab
    const map = parseMap(mode);
    const shared = createSharedArenaAssets(mode.theme, mode.id);

    // Destructible obstacle variants (crate, stone+crystal, barrel)
    for (let i = 0; i < 5; i++) {
      const obs = buildDestructibleObstacle('gem_grab', 2, i, shared);
      expect(countMeshes(obs)).toBeGreaterThanOrEqual(2);
    }
    const bbObs = buildDestructibleObstacle('brawl_ball', 2, 2, shared);
    expect(countMeshes(bbObs)).toBeGreaterThanOrEqual(3);

    const border = buildBorderWallBlock('gem_grab', 0, 0, shared);
    expect(countMeshes(border)).toBe(2);

    const bush = buildLushBush(mode.theme, 'gem_grab', 3, 3, shared);
    expect(countMeshes(bush.group)).toBeGreaterThanOrEqual(6);
    expect(bush.mats.length).toBe(2);

    // Water tile with shoreline rims on non-water sides
    const water = buildWaterTile(map, 8, 3, shared);
    expect(countMeshes(water)).toBeGreaterThanOrEqual(3);

    // Mode centerpiece 3D models
    const mine = buildGemMine3D();
    expect(countMeshes(mine.group)).toBeGreaterThanOrEqual(8);
    expect(mine.crystals.length).toBe(4);

    const goal = buildGoalNet3D(7, 0);
    expect(countMeshes(goal)).toBeGreaterThanOrEqual(6);

    const safe = buildSafeModel3D(0);
    expect(countMeshes(safe)).toBeGreaterThanOrEqual(9);

    const powerBox = buildPowerCubeBox3D(shared);
    expect(countMeshes(powerBox)).toBeGreaterThanOrEqual(3);
  });
});
