import { describe, it, expect } from 'vitest';
import { GAME_MODES, getModeById, parseMap, TILE_SIZE } from '../src/data/maps.js';

describe('Game modes and maps', () => {
  it('defines 6 classic Brawl Stars modes with rectangular grids', () => {
    expect(GAME_MODES.length).toBe(6);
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

  it('parses mode-specific objectives including Heist Safes and Knockout spawns', () => {
    expect(parseMap(getModeById('gem_grab')).gemMine).toBeTruthy();
    expect(parseMap(getModeById('showdown')).crates.length).toBeGreaterThan(5);
    expect(parseMap(getModeById('brawl_ball')).centerObj).toBeTruthy();
    expect(parseMap(getModeById('bounty')).centerObj).toBeTruthy();

    const heist = parseMap(getModeById('heist'));
    expect(heist.blueSafe).toBeTruthy();
    expect(heist.redSafe).toBeTruthy();
    expect(heist.blueSafe.y).toBeGreaterThan(heist.height / 2);
    expect(heist.redSafe.y).toBeLessThan(heist.height / 2);

    const ko = parseMap(getModeById('knockout'));
    expect(ko.blueSpawns.length).toBe(3);
    expect(ko.redSpawns.length).toBe(3);

    // Every mode spawns the player's team (Blue) at the bottom half, just like real Brawl Stars
    for (const mode of GAME_MODES) {
      const parsed = parseMap(mode);
      for (const sp of parsed.blueSpawns) {
        expect(sp.y).toBeGreaterThan(parsed.height / 2);
      }
      if (!mode.isSolo) {
        for (const sp of parsed.redSpawns) {
          expect(sp.y).toBeLessThan(parsed.height / 2);
        }
      }
    }
  });
});
