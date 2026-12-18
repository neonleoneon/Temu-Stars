import { describe, it, expect } from 'vitest';
import { GameEngine } from '../src/engine/gameEngine.js';
import { isEntityVisibleTo } from '../src/engine/collision.js';
import { TILE_SIZE } from '../src/data/maps.js';

function seededRng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('GameEngine full Brawl Stars mechanics', () => {
  it('supports simultaneous walking AND shooting on the exact same tick', () => {
    const engine = new GameEngine({ modeId: 'gem_grab', playerBrawlerId: 'shelly', rng: seededRng(10) });
    const p = engine.player;
    const startX = p.x;

    // Walk right (+X) while simultaneously firing straight down (+Y)
    engine.update(1 / 60, {
      moveX: 1,
      moveY: 0,
      aimAngle: Math.PI / 2,
      aimDist: 200,
      hasAim: true,
      attack: true,
    });

    expect(p.x).toBeGreaterThan(startX);
    expect(p.ammo).toBeLessThan(3);
    expect(engine.projectiles.length).toBe(5);
  });

  it('activates Gadgets, Hypercharge, Super, and Emote Pins while moving', () => {
    const engine = new GameEngine({ modeId: 'gem_grab', playerBrawlerId: 'colt', rng: seededRng(11) });
    const p = engine.player;
    const startX = p.x;
    p.ammo = 0.5;
    p.superCharge = 1.0;
    p.hypercharge = 1.0;

    engine.triggerPin(p, '😄');
    expect(p.activePin.emoji).toBe('😄');

    engine.update(1 / 60, {
      moveX: 1,
      moveY: 0,
      aimAngle: Math.PI / 2,
      aimDist: 220,
      hasAim: true,
      gadget: true,
      hypercharge: true,
      superAttack: true,
    });

    // Player kept walking right while Gadget, Hypercharge, and Super all fired on the same tick
    expect(p.x).toBeGreaterThan(startX);
    expect(p.ammo).toBeGreaterThanOrEqual(2.5);
    expect(p.gadgetCharges).toBe(2);
    expect(p.hyperchargeTimer).toBeGreaterThan(4.5);
    expect(p.superCharge).toBe(0);

    // Continue walking while Colt's Bullet Storm Super burst fires its projectiles
    const midX = p.x;
    for (let i = 0; i < 4; i++) {
      engine.update(1 / 60, { moveX: 1, moveY: 0 });
    }
    expect(p.x).toBeGreaterThan(midX);
    expect(engine.projectiles.length).toBeGreaterThan(0);
  });

  it('summons Nita Bear Bruce, applies Crow Poison DoT, and turns Leon invisible', () => {
    // 1. Nita summons Bruce
    const nitaEngine = new GameEngine({ modeId: 'gem_grab', playerBrawlerId: 'nita', rng: seededRng(12) });
    nitaEngine.player.superCharge = 1;
    expect(nitaEngine.fireSuper(nitaEngine.player, Math.PI / 2, 120)).toBe(true);
    expect(nitaEngine.pets.length).toBe(1);
    expect(nitaEngine.pets[0].name).toBe('BRUCE');

    // 2. Leon turns invisible and enemies far away cannot see him
    const leonEngine = new GameEngine({ modeId: 'gem_grab', playerBrawlerId: 'leon', rng: seededRng(13) });
    leonEngine.player.superCharge = 1;
    leonEngine.fireSuper(leonEngine.player, 0);
    expect(leonEngine.player.invisibleTimer).toBeGreaterThan(5);
    const farEnemy = leonEngine.brawlers.find((b) => b.team === 1);
    expect(isEntityVisibleTo(leonEngine.map, farEnemy, leonEngine.player)).toBe(false);

    // 3. Crow poison stops enemy auto-heal and deals DoT ticks
    const crowEngine = new GameEngine({ modeId: 'gem_grab', playerBrawlerId: 'crow', rng: seededRng(14) });
    const enemy = crowEngine.brawlers.find((b) => b.team === 1);
    enemy.invulnTimer = 0;
    const hpBefore = enemy.hp;
    crowEngine._applyPoison(enemy, 150, 4, crowEngine.player, true);
    for (let i = 0; i < 65; i++) crowEngine.update(1 / 60);
    expect(enemy.hp).toBeLessThan(hpBefore);
  });

  it('runs Heist mode and ends in victory when enemy Safe is destroyed', () => {
    const engine = new GameEngine({ modeId: 'heist', playerBrawlerId: 'bull', rng: seededRng(15) });
    expect(engine.safes[0].hp).toBe(40000);
    expect(engine.safes[1].hp).toBe(40000);

    engine._damageSafe(engine.safes[1], 45000, engine.player);
    expect(engine.status).toBe('ended');
    expect(engine.winnerTeam).toBe(0);
    expect(engine.endReason).toBe('SAFE DESTROYED!');
  });

  it('runs Knockout Best-of-3 rounds without respawning inside a round', () => {
    const engine = new GameEngine({ modeId: 'knockout', playerBrawlerId: 'mortis', rng: seededRng(16) });
    const enemies = engine.brawlers.filter((b) => b.team === 1);

    // Eliminate all 3 enemies -> Blue wins Round 1
    for (const e of enemies) {
      e.invulnTimer = 0;
      engine.damageBrawler(e, 99999, engine.player);
    }
    expect(engine.scores[0]).toBe(1);
    expect(engine.status).toBe('playing');

    // Reset after round pause and eliminate enemies again -> Blue wins Match 2-0!
    engine.goalPauseTimer = 0.01;
    engine.update(0.05);
    for (const e of enemies) {
      e.invulnTimer = 0;
      engine.damageBrawler(e, 99999, engine.player);
    }
    expect(engine.scores[0]).toBe(2);
    expect(engine.status).toBe('ended');
    expect(engine.winnerTeam).toBe(0);
  });

  it('handles Gem Grab 10-gem countdown, Showdown rank #1, and Brawl Ball 2-goal victory', () => {
    const gg = new GameEngine({ modeId: 'gem_grab', playerBrawlerId: 'shelly', rng: seededRng(1) });
    gg.player.gems = 10;
    gg.update(1 / 60);
    expect(gg.countdownTeam).toBe(0);
    gg.countdownTimer = 0.01;
    gg.update(0.05);
    expect(gg.winnerTeam).toBe(0);

    const sd = new GameEngine({ modeId: 'showdown', playerBrawlerId: 'el_primo', rng: seededRng(2) });
    for (const b of sd.brawlers) {
      if (!b.isPlayer) {
        b.invulnTimer = 0;
        sd.damageBrawler(b, 99999, sd.player);
      }
    }
    expect(sd.status).toBe('ended');
    expect(sd.playerRank).toBe(1);

    const bb = new GameEngine({ modeId: 'brawl_ball', playerBrawlerId: 'colt', rng: seededRng(3) });
    bb.ball.carrierId = null;
    bb.ball.x = bb.map.width / 2;
    bb.ball.y = bb.map.height - TILE_SIZE * 0.5;
    bb.update(1 / 60);
    bb.goalPauseTimer = 0;
    bb.ball.carrierId = null;
    bb.ball.x = bb.map.width / 2;
    bb.ball.y = bb.map.height - TILE_SIZE * 0.5;
    bb.update(1 / 60);
    expect(bb.scores[0]).toBe(2);
    expect(bb.status).toBe('ended');
  });
});
