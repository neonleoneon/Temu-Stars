import { describe, it, expect } from 'vitest';
import { GAME_MODES, getModeById, parseMap, TILE_SIZE } from '../src/data/maps.js';

describe('Game modes and maps', () => {
  it('defines 4 distinct modes with rectangular grids', () => {
    expect(GAME_MODES.length).toBe(4);
    for (const mode of GAME_MODES) {
      const cols = mode.grid[0].length;
      for (const row of mode.grid) {
        expect(row.length).toBe(cols);
      }
      const parsed = parseMap(mode);
      expect(parsed.width).toBe(cols * TILE_SIZE);
      expect(parsed.height).toBe(mode.grid.length * TILE_SIZE);
    }
  });

  it('parses mode-specific objectives and spawns', () => {
    const gemMap = parseMap(getModeById('gem_grab'));
    expect(gemMap.gemMine).toBeTruthy();
    expect(gemMap.blueSpawns.length).toBe(3);
    expect(gemMap.redSpawns.length).toBe(3);

    const sdMap = parseMap(getModeById('showdown'));
    expect(sdMap.blueSpawns.length + sdMap.redSpawns.length).toBeGreaterThanOrEqual(10);
    expect(sdMap.crates.length).toBeGreaterThan(5);

    const bbMap = parseMap(getModeById('brawl_ball'));
    expect(bbMap.centerObj).toBeTruthy();
    expect(bbMap.blueSpawns.length).toBe(3);
    expect(bbMap.redSpawns.length).toBe(3);

    const bountyMap = parseMap(getModeById('bounty'));
    expect(bountyMap.centerObj).toBeTruthy();
  });
});
