import { describe, it, expect } from 'vitest';
import { getModeById, parseMap, TILE_SIZE } from '../src/data/maps.js';
import {
  destroyWallsInRadius,
  getTileAt,
  isEntityInBush,
  isEntityVisibleTo,
  resolveCircleMapCollision,
} from '../src/engine/collision.js';

describe('Collision and bush stealth', () => {
  it('pushes brawlers out of solid walls', () => {
    const map = parseMap(getModeById('gem_grab'));
    const entity = { x: TILE_SIZE + 5, y: TILE_SIZE * 1.5, radius: 20 };
    const hit = resolveCircleMapCollision(map, entity);
    expect(hit).toBe(true);
    expect(entity.x).toBeGreaterThanOrEqual(TILE_SIZE + entity.radius - 0.01);
  });

  it('destroys destructible walls (#) while preserving indestructible borders (X)', () => {
    const map = parseMap(getModeById('gem_grab'));
    // Find a '#' tile
    let wallPos = null;
    for (let r = 1; r < map.rows - 1; r++) {
      for (let c = 1; c < map.cols - 1; c++) {
        if (map.tiles[r][c] === '#') {
          wallPos = { r, c, x: (c + 0.5) * TILE_SIZE, y: (r + 0.5) * TILE_SIZE };
          break;
        }
      }
      if (wallPos) break;
    }
    expect(wallPos).toBeTruthy();

    const broken = destroyWallsInRadius(map, wallPos.x, wallPos.y, 40);
    expect(broken.length).toBeGreaterThan(0);
    expect(map.tiles[wallPos.r][wallPos.c]).toBe('.');

    // Border X remains intact
    destroyWallsInRadius(map, 0, 0, 120);
    expect(map.tiles[0][0]).toBe('X');
  });

  it('hides enemies in bushes beyond 2.5 tiles unless revealed or close', () => {
    const map = parseMap(getModeById('gem_grab'));
    // Locate a bush tile
    let bushPos = null;
    for (let r = 1; r < map.rows - 1; r++) {
      for (let c = 1; c < map.cols - 1; c++) {
        if (map.tiles[r][c] === 'B') {
          bushPos = { x: (c + 0.5) * TILE_SIZE, y: (r + 0.5) * TILE_SIZE };
          break;
        }
      }
      if (bushPos) break;
    }
    expect(bushPos).toBeTruthy();

    const hiddenEnemy = { x: bushPos.x, y: bushPos.y, team: 1, alive: true, revealTimer: 0, hasBall: false };
    const farObserver = { x: bushPos.x + TILE_SIZE * 5, y: bushPos.y, team: 0, alive: true };
    const closeObserver = { x: bushPos.x + TILE_SIZE * 1.5, y: bushPos.y, team: 0, alive: true };
    const allyObserver = { x: bushPos.x + TILE_SIZE * 8, y: bushPos.y, team: 1, alive: true };

    expect(isEntityInBush(map, hiddenEnemy)).toBe(true);
    expect(isEntityVisibleTo(map, farObserver, hiddenEnemy)).toBe(false);
    expect(isEntityVisibleTo(map, closeObserver, hiddenEnemy)).toBe(true);
    expect(isEntityVisibleTo(map, allyObserver, hiddenEnemy)).toBe(true);

    hiddenEnemy.revealTimer = 1.0;
    expect(isEntityVisibleTo(map, farObserver, hiddenEnemy)).toBe(true);
  });

  it('returns X for out-of-bounds coordinates', () => {
    const map = parseMap(getModeById('gem_grab'));
    expect(getTileAt(map, -50, -50)).toBe('X');
    expect(getTileAt(map, map.width + 100, map.height + 100)).toBe('X');
  });
});
