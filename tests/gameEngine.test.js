import { describe, it, expect } from 'vitest';
import { GameEngine } from '../src/engine/gameEngine.js';
import { TILE_SIZE } from '../src/data/maps.js';

function seededRng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('GameEngine core mechanics', () => {
  it('initializes Gem Grab 3v3 with 6 brawlers and spawns gems', () => {
    const engine = new GameEngine({ modeId: 'gem_grab', playerBrawlerId: 'shella', rng: seededRng(1) });
    expect(engine.brawlers.length).toBe(6);
    expect(engine.brawlers.filter((b) => b.team === 0).length).toBe(3);
    expect(engine.brawlers.filter((b) => b.team === 1).length).toBe(3);

    // Advance 3 seconds to trigger first gem spawn
    for (let i = 0; i < 180; i++) {
      engine.update(1 / 60);
    }
    expect(engine.pickups.some((p) => p.type === 'gem') || engine.brawlers.some((b) => b.gems > 0)).toBe(true);
  });

  it('triggers 15s countdown when a team reaches 10 gems and wins after countdown', () => {
    const engine = new GameEngine({ modeId: 'gem_grab', playerBrawlerId: 'shella', rng: seededRng(2) });
    engine.player.gems = 10;
    engine.update(1 / 60);
    expect(engine.countdownTeam).toBe(0);
    expect(engine.countdownTimer).toBeGreaterThan(14);

    // Fast-forward countdown directly
    engine.countdownTimer = 0.02;
    engine.update(0.05);
    expect(engine.status).toBe('ended');
    expect(engine.winnerTeam).toBe(0);
  });

  it('handles ammo consumption, reload, super charge, and auto-regeneration', () => {
    const engine = new GameEngine({ modeId: 'gem_grab', playerBrawlerId: 'shella', rng: seededRng(3) });
    const player = engine.player;
    player.invulnTimer = 0;

    // Fire attack consumes 1 ammo
    expect(engine.fireAttack(player, 0)).toBe(true);
    expect(player.ammo).toBe(2);
    expect(engine.projectiles.length).toBe(5); // Shella fires 5 pellets

    // Reloads over time
    for (let i = 0; i < 100; i++) engine.update(1 / 60);
    expect(player.ammo).toBeGreaterThan(2.5);

    // Take damage then wait > 4s out of combat for auto-regen
    const startHp = player.maxHp;
    engine.damageBrawler(player, 1000, null);
    expect(player.hp).toBe(startHp - 1000);
    player.outOfCombatTimer = 3.1;
    player.regenTickTimer = 0.99;
    engine.update(0.02);
    expect(player.hp).toBeGreaterThan(startHp - 1000);
  });

  it('runs Solo Showdown with 10 brawlers, power cubes, and poison elimination', () => {
    const engine = new GameEngine({ modeId: 'showdown', playerBrawlerId: 'el_temo', rng: seededRng(4) });
    expect(engine.brawlers.length).toBe(10);
    expect(engine.crates.length).toBeGreaterThan(0);

    // Place a power cube right on player to test pickup scaling
    const baseHp = engine.player.maxHp;
    engine.pickups.push({
      id: 9999,
      type: 'power_cube',
      x: engine.player.x,
      y: engine.player.y,
      vx: 0,
      vy: 0,
      radius: 14,
      bob: 0,
    });
    engine.update(1 / 60);
    expect(engine.player.powerCubes).toBe(1);
    expect(engine.player.maxHp).toBe(baseHp + 400);

    // Eliminate all bots -> player wins #1
    for (const b of engine.brawlers) {
      if (!b.isPlayer) {
        b.invulnTimer = 0;
        engine.damageBrawler(b, 99999, engine.player);
      }
    }
    expect(engine.status).toBe('ended');
    expect(engine.playerRank).toBe(1);
    expect(engine.getMatchRewards().trophyDelta).toBe(10);
  });

  it('handles Brawl Ball goal scoring and 2-goal victory', () => {
    const engine = new GameEngine({ modeId: 'brawl_ball', playerBrawlerId: 'bolto', rng: seededRng(5) });
    expect(engine.ball).toBeTruthy();

    // Move ball into Red's bottom goal ('2' tiles on last row)
    engine.ball.carrierId = null;
    engine.ball.x = engine.map.width / 2;
    engine.ball.y = engine.map.height - TILE_SIZE * 0.5;
    engine.update(1 / 60);
    expect(engine.scores[0]).toBe(1);
    expect(engine.goalPauseTimer).toBeGreaterThan(0);

    // Clear goal pause and score 2nd goal
    engine.goalPauseTimer = 0;
    engine.ball.carrierId = null;
    engine.ball.x = engine.map.width / 2;
    engine.ball.y = engine.map.height - TILE_SIZE * 0.5;
    engine.update(1 / 60);
    expect(engine.scores[0]).toBe(2);
    expect(engine.status).toBe('ended');
    expect(engine.winnerTeam).toBe(0);
  });

  it('scores Bounty stars on enemy elimination', () => {
    const engine = new GameEngine({ modeId: 'bounty', playerBrawlerId: 'snipa', rng: seededRng(6) });
    const enemy = engine.brawlers.find((b) => b.team === 1);
    enemy.invulnTimer = 0;
    engine.damageBrawler(enemy, 99999, engine.player);
    expect(engine.scores[0]).toBe(2);
    expect(engine.player.bountyStars).toBe(3);
  });
});
