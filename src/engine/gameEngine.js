import { BRAWLERS, getBrawlerById, getScaledStats } from '../data/brawlers.js';
import { getModeById, parseMap, TILE_SIZE } from '../data/maps.js';
import {
  destroyWallsInRadius,
  distance,
  getTileAt,
  isEntityVisibleTo,
  isSolidForProjectile,
  resolveCircleMapCollision,
} from './collision.js';

const BOT_NAMES = [
  'BrawlKing',
  'TemuLegend',
  'CactusJoe',
  'StarHunter',
  'NoobMaster',
  'MegaBox',
  'PixelPro',
  'TurboBot',
  'Shadow99',
  'GemThief',
  'SuperMax',
  'BossLeon',
];

let nextId = 1;
function uid() {
  return nextId++;
}

export class GameEngine {
  constructor({ modeId = 'gem_grab', playerBrawlerId = 'shella', playerPowerLevel = 1, playerName = 'TEMU PRO', rng = Math.random } = {}) {
    this.rng = rng;
    this.mode = getModeById(modeId);
    this.map = parseMap(this.mode);
    this.time = 0;
    this.timeRemaining = this.mode.matchDuration;
    this.status = 'playing'; // 'playing' | 'ended'
    this.winnerTeam = null; // 0 (blue/player), 1 (red), or 'draw'
    this.playerRank = 1;
    this.endReason = '';
    this.goalPauseTimer = 0;
    this.goalBannerText = '';

    this.brawlers = [];
    this.projectiles = [];
    this.lobbed = [];
    this.puddles = [];
    this.pickups = []; // gems, power_cubes, bounty_star
    this.crates = []; // showdown power cube boxes
    this.particles = [];
    this.floatingTexts = [];
    this.killFeed = [];
    this.events = []; // audio / screen-shake events consumed by renderer/audio

    // Mode-specific state
    this.gemSpawnTimer = 2.0;
    this.countdownTeam = null; // 0 or 1
    this.countdownTimer = 0;

    this.poisonInset = 0; // tiles closed from each edge in Showdown
    this.poisonTimer = 0;

    this.scores = { 0: 0, 1: 0 }; // Brawl Ball goals or Bounty stars
    this.ball = null;

    this.player = null;
    this._setupMatch(playerBrawlerId, playerPowerLevel, playerName);
  }

  _rand() {
    return this.rng();
  }

  _setupMatch(playerBrawlerId, playerPowerLevel, playerName) {
    const usedBotNames = [...BOT_NAMES].sort(() => this._rand() - 0.5);
    let nameIdx = 0;

    const pickBotBrawler = () => BRAWLERS[Math.floor(this._rand() * BRAWLERS.length)].id;

    if (this.mode.isSolo) {
      // Solo Showdown: 10 brawlers, each on their own team (0..9)
      const allSpawns = [...this.map.blueSpawns, ...this.map.redSpawns];
      const playerSpawn = allSpawns[0] || { x: TILE_SIZE * 2, y: TILE_SIZE * 2 };
      this.player = this._createBrawler({
        brawlerId: playerBrawlerId,
        powerLevel: playerPowerLevel,
        team: 0,
        isPlayer: true,
        name: playerName,
        x: playerSpawn.x,
        y: playerSpawn.y,
      });
      this.brawlers.push(this.player);

      const total = Math.min(this.mode.totalPlayers || 10, allSpawns.length);
      for (let i = 1; i < total; i++) {
        const sp = allSpawns[i];
        const botLevel = Math.max(1, Math.min(11, playerPowerLevel + Math.floor(this._rand() * 3) - 1));
        this.brawlers.push(
          this._createBrawler({
            brawlerId: pickBotBrawler(),
            powerLevel: botLevel,
            team: i,
            isPlayer: false,
            name: usedBotNames[nameIdx++ % usedBotNames.length],
            x: sp.x,
            y: sp.y,
          })
        );
      }

      // Spawn Power Cube crates
      for (const c of this.map.crates) {
        this.crates.push({
          id: uid(),
          x: c.x,
          y: c.y,
          radius: 20,
          hp: 4500,
          maxHp: 4500,
          hitFlash: 0,
        });
      }
    } else {
      // 3v3 modes: team 0 (Blue - player's team) vs team 1 (Red - enemies)
      const blueSpawns = this.map.blueSpawns;
      const redSpawns = this.map.redSpawns;

      this.player = this._createBrawler({
        brawlerId: playerBrawlerId,
        powerLevel: playerPowerLevel,
        team: 0,
        isPlayer: true,
        name: playerName,
        x: blueSpawns[1]?.x ?? blueSpawns[0].x,
        y: blueSpawns[1]?.y ?? blueSpawns[0].y,
      });
      this.brawlers.push(this.player);

      // 2 blue allies
      const allyIndices = [0, 2];
      for (const idx of allyIndices) {
        const sp = blueSpawns[idx] || blueSpawns[0];
        this.brawlers.push(
          this._createBrawler({
            brawlerId: pickBotBrawler(),
            powerLevel: playerPowerLevel,
            team: 0,
            isPlayer: false,
            name: usedBotNames[nameIdx++ % usedBotNames.length],
            x: sp.x,
            y: sp.y,
          })
        );
      }

      // 3 red enemies
      for (let i = 0; i < 3; i++) {
        const sp = redSpawns[i] || redSpawns[0];
        this.brawlers.push(
          this._createBrawler({
            brawlerId: pickBotBrawler(),
            powerLevel: playerPowerLevel,
            team: 1,
            isPlayer: false,
            name: usedBotNames[nameIdx++ % usedBotNames.length],
            x: sp.x,
            y: sp.y,
          })
        );
      }

      if (this.mode.id === 'brawl_ball' && this.map.centerObj) {
        this.ball = {
          x: this.map.centerObj.x,
          y: this.map.centerObj.y,
          vx: 0,
          vy: 0,
          radius: 14,
          carrierId: null,
          superKicked: false,
          pickupCooldown: 0,
        };
      }

      if (this.mode.id === 'bounty' && this.map.centerObj) {
        this.pickups.push({
          id: uid(),
          type: 'bounty_star',
          x: this.map.centerObj.x,
          y: this.map.centerObj.y,
          vx: 0,
          vy: 0,
          radius: 16,
          bob: 0,
        });
      }
    }
  }

  _createBrawler({ brawlerId, powerLevel, team, isPlayer, name, x, y }) {
    const def = getBrawlerById(brawlerId);
    const stats = getScaledStats(def, powerLevel);
    return {
      id: uid(),
      brawlerId: def.id,
      def,
      powerLevel: stats.level,
      statMult: stats.multiplier,
      team,
      isPlayer,
      name,
      spawnX: x,
      spawnY: y,
      x,
      y,
      vx: 0,
      vy: 0,
      knockVx: 0,
      knockVy: 0,
      radius: def.radius,
      angle: team === 0 ? Math.PI / 2 : -Math.PI / 2,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      baseMaxHp: stats.maxHp,
      ammo: def.maxAmmo,
      maxAmmo: def.maxAmmo,
      reloadTime: def.reloadTime,
      superCharge: 0, // 0..1
      alive: true,
      respawnTimer: 0,
      invulnTimer: 1.5,
      outOfCombatTimer: 0,
      regenTickTimer: 0,
      revealTimer: 0,
      hitFlash: 0,
      slowTimer: 0,
      slowFactor: 1,
      attackCooldown: 0,
      burstQueue: [],
      // Movement abilities
      leapState: null, // { startX, startY, targetX, targetY, t, duration, superDef }
      chargeState: null, // { vx, vy, remainingDist, superDef, hitIds }
      // Mode items
      gems: 0,
      powerCubes: 0,
      bountyStars: 2,
      hasBall: false,
      // Stats for Star Player
      kills: 0,
      deaths: 0,
      damageDealt: 0,
      // AI state
      ai: {
        strafeDir: this._rand() < 0.5 ? -1 : 1,
        strafeTimer: 1 + this._rand() * 1.5,
        wanderAngle: this._rand() * Math.PI * 2,
        wanderTimer: 1.0,
        shootCooldown: 0.35 + this._rand() * 0.4,
      },
    };
  }

  pushEvent(type, payload = {}) {
    this.events.push({ type, ...payload });
  }

  consumeEvents() {
    const ev = this.events;
    this.events = [];
    return ev;
  }

  /**
   * Computes effective damage multiplier from Power Level + Showdown Power Cubes.
   */
  getDamageMultiplier(brawler) {
    return brawler.statMult * (1 + brawler.powerCubes * 0.1);
  }

  /**
   * Auto-aim angle toward nearest visible enemy (or Showdown crate).
   */
  getAutoAimAngle(brawler) {
    let bestTarget = null;
    let bestDist = Infinity;

    for (const other of this.brawlers) {
      if (other.id === brawler.id || !other.alive) continue;
      if (other.team === brawler.team) continue;
      if (!isEntityVisibleTo(this.map, brawler, other)) continue;
      const d = distance(brawler, other);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = other;
      }
    }

    if (!bestTarget && this.mode.isSolo) {
      for (const crate of this.crates) {
        if (crate.hp <= 0) continue;
        const d = distance(brawler, crate);
        if (d < bestDist && d < brawler.def.attack.range * 1.25) {
          bestDist = d;
          bestTarget = crate;
        }
      }
    }

    if (bestTarget) {
      return Math.atan2(bestTarget.y - brawler.y, bestTarget.x - brawler.x);
    }
    return brawler.angle;
  }

  /**
   * Main simulation step (dt in seconds, typically 1/60).
   */
  update(dt, playerInput = null) {
    if (this.status !== 'playing') return;

    const clampedDt = Math.min(dt, 0.05);
    this.time += clampedDt;

    // Brawl Ball goal celebration pause
    if (this.goalPauseTimer > 0) {
      this.goalPauseTimer -= clampedDt;
      this._updateParticles(clampedDt);
      if (this.goalPauseTimer <= 0) {
        this._resetAfterGoal();
      }
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);

    // Update brawlers (input / AI / timers / movement)
    for (const b of this.brawlers) {
      this._updateBrawler(b, clampedDt, b.isPlayer ? playerInput : null);
    }

    // Update projectiles, lobbed attacks, puddles
    this._updateProjectiles(clampedDt);
    this._updateLobbed(clampedDt);
    this._updatePuddles(clampedDt);
    this._updatePickups(clampedDt);
    this._updateModeLogic(clampedDt);
    this._updateParticles(clampedDt);

    // Decay crate hit flash
    for (const c of this.crates) {
      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - clampedDt);
    }

    // Decay kill feed
    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].timer -= clampedDt;
      if (this.killFeed[i].timer <= 0) this.killFeed.splice(i, 1);
    }

    // Check match time expiry
    if (this.timeRemaining <= 0) {
      this._finishOnTimeExpired();
    }
  }

  _updateBrawler(b, dt, playerInput) {
    if (!b.alive) {
      if (!this.mode.isSolo) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          this._respawnBrawler(b);
        }
      }
      return;
    }

    // Timers
    if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);
    if (b.revealTimer > 0) b.revealTimer = Math.max(0, b.revealTimer - dt);
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    if (b.attackCooldown > 0) b.attackCooldown = Math.max(0, b.attackCooldown - dt);
    if (b.slowTimer > 0) {
      b.slowTimer = Math.max(0, b.slowTimer - dt);
      if (b.slowTimer <= 0) b.slowFactor = 1;
    }

    // Ammo reload (3 slots)
    if (b.ammo < b.maxAmmo) {
      b.ammo = Math.min(b.maxAmmo, b.ammo + dt / b.reloadTime);
    }

    // Auto-health regeneration (after 3.0s out of combat -> 13% max HP per second)
    b.outOfCombatTimer += dt;
    if (b.outOfCombatTimer >= 3.0 && b.hp < b.maxHp) {
      b.regenTickTimer += dt;
      if (b.regenTickTimer >= 1.0) {
        b.regenTickTimer -= 1.0;
        const healAmt = Math.round(b.maxHp * 0.13);
        this.healBrawler(b, healAmt);
      }
    } else {
      b.regenTickTimer = 0;
    }

    // Process queued burst shots (Bolto / El Temo)
    if (b.burstQueue.length > 0) {
      b.burstQueue[0].delay -= dt;
      while (b.burstQueue.length > 0 && b.burstQueue[0].delay <= 0) {
        const shot = b.burstQueue.shift();
        this._spawnProjectile(b, shot.angle, shot.cfg, shot.isSuper);
      }
    }

    // Active Leap Super (El Temo / Snipa)
    if (b.leapState) {
      const ls = b.leapState;
      ls.t += dt;
      const p = Math.min(1, ls.t / ls.duration);
      b.x = ls.startX + (ls.targetX - ls.startX) * p;
      b.y = ls.startY + (ls.targetY - ls.startY) * p;
      if (p >= 1) {
        b.leapState = null;
        resolveCircleMapCollision(this.map, b);
        this._onLeapLand(b, ls.superDef);
      }
      return;
    }

    // Active Charge Super (Bully)
    if (b.chargeState) {
      const cs = b.chargeState;
      const stepDist = cs.speed * dt;
      b.x += cs.dirX * stepDist;
      b.y += cs.dirY * stepDist;
      cs.remainingDist -= stepDist;

      // Destroy walls in path
      const broken = destroyWallsInRadius(this.map, b.x, b.y, b.radius + 14);
      for (const tile of broken) {
        this._spawnWallDebris(tile.x, tile.y);
      }

      // Hit enemies along charge path
      const dmg = Math.round(cs.superDef.damage * this.getDamageMultiplier(b));
      for (const other of this.brawlers) {
        if (other.id === b.id || !other.alive || other.team === b.team) continue;
        if (cs.hitIds.has(other.id)) continue;
        if (distance(b, other) <= b.radius + other.radius + 10) {
          cs.hitIds.add(other.id);
          this.damageBrawler(other, dmg, b, {
            knockback: cs.superDef.knockback,
            angle: Math.atan2(other.y - b.y, other.x - b.x),
            superCharge: cs.superDef.superChargePerHit,
          });
        }
      }

      // Stop if reached edge or distance complete
      const hitBorder =
        b.x <= TILE_SIZE + b.radius ||
        b.x >= this.map.width - TILE_SIZE - b.radius ||
        b.y <= TILE_SIZE + b.radius ||
        b.y >= this.map.height - TILE_SIZE - b.radius;

      if (cs.remainingDist <= 0 || hitBorder) {
        b.chargeState = null;
        resolveCircleMapCollision(this.map, b);
      }
      return;
    }

    // Gather movement + action input
    let moveX = 0;
    let moveY = 0;
    let aimAngle = b.angle;
    let wantAttack = false;
    let wantSuper = false;
    let aimDist = 0;

    if (b.isPlayer && playerInput) {
      moveX = playerInput.moveX || 0;
      moveY = playerInput.moveY || 0;
      if (typeof playerInput.aimAngle === 'number') {
        aimAngle = playerInput.aimAngle;
      }
      aimDist = playerInput.aimDist || 0;
      wantAttack = Boolean(playerInput.attack);
      wantSuper = Boolean(playerInput.superAttack);
      if (playerInput.autoAim) {
        aimAngle = this.getAutoAimAngle(b);
        wantAttack = true;
      }
    } else if (!b.isPlayer) {
      const botAct = this._computeBotAI(b, dt);
      moveX = botAct.moveX;
      moveY = botAct.moveY;
      aimAngle = botAct.aimAngle;
      aimDist = botAct.aimDist;
      wantAttack = botAct.attack;
      wantSuper = botAct.superAttack;
    }

    // Normalize movement
    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    const effSpeed = b.def.speed * b.slowFactor;
    b.vx = moveX * effSpeed;
    b.vy = moveY * effSpeed;

    // Apply movement + knockback decay
    b.x += (b.vx + b.knockVx) * dt;
    b.y += (b.vy + b.knockVy) * dt;
    b.knockVx *= Math.pow(0.05, dt);
    b.knockVy *= Math.pow(0.05, dt);
    if (Math.abs(b.knockVx) < 5) b.knockVx = 0;
    if (Math.abs(b.knockVy) < 5) b.knockVy = 0;

    resolveCircleMapCollision(this.map, b);

    // Update facing angle
    if (wantAttack || wantSuper || (b.isPlayer && playerInput?.hasAim)) {
      b.angle = aimAngle;
    } else if (mag > 0.1) {
      b.angle = Math.atan2(moveY, moveX);
    }

    // Execute Super or Primary Attack (or Brawl Ball kick!)
    if (wantSuper && b.superCharge >= 1) {
      if (b.hasBall) {
        this._kickBall(b, aimAngle, true);
        b.superCharge = 0;
      } else {
        this.fireSuper(b, aimAngle, aimDist);
      }
    } else if (wantAttack && b.attackCooldown <= 0 && b.ammo >= 1) {
      if (b.hasBall) {
        this._kickBall(b, aimAngle, false);
        b.ammo -= 1;
        b.attackCooldown = 0.25;
      } else {
        this.fireAttack(b, aimAngle, aimDist);
      }
    }
  }

  fireAttack(b, angle, aimDist = 0) {
    if (!b.alive || b.ammo < 1 || b.attackCooldown > 0) return false;
    const cfg = b.def.attack;
    b.ammo -= 1;
    b.attackCooldown = 0.28;
    b.outOfCombatTimer = 0;
    b.revealTimer = 1.5;
    b.angle = angle;

    this._executeWeapon(b, angle, aimDist, cfg, false);
    this.pushEvent('shoot', { brawlerId: b.brawlerId, isSuper: false, isPlayer: b.isPlayer });
    return true;
  }

  fireSuper(b, angle, aimDist = 0) {
    if (!b.alive || b.superCharge < 1) return false;
    const cfg = b.def.superAbility;
    b.superCharge = 0;
    b.outOfCombatTimer = 0;
    b.revealTimer = 1.8;
    b.angle = angle;

    this._executeWeapon(b, angle, aimDist, cfg, true);
    this.pushEvent('super', { brawlerId: b.brawlerId, isPlayer: b.isPlayer });
    return true;
  }

  _executeWeapon(b, angle, aimDist, cfg, isSuper) {
    const volleyId = uid();

    if (cfg.type === 'spread') {
      const count = cfg.pellets || 5;
      const spread = cfg.spreadAngle || 0.5;
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : i / (count - 1) - 0.5;
        this._spawnProjectile(b, angle + t * spread, cfg, isSuper, volleyId);
      }
    } else if (cfg.type === 'burst') {
      const count = cfg.count || 4;
      const interval = cfg.burstInterval || 0.06;
      this._spawnProjectile(b, angle, cfg, isSuper, volleyId);
      for (let i = 1; i < count; i++) {
        b.burstQueue.push({ delay: i * interval, angle, cfg, isSuper });
      }
    } else if (cfg.type === 'sniper' || cfg.type === 'split') {
      this._spawnProjectile(b, angle, cfg, isSuper, volleyId);
    } else if (cfg.type === 'lob') {
      const dist = aimDist > 40 ? Math.min(cfg.range, aimDist) : cfg.range * 0.78;
      this._spawnLobbed(b, b.x + Math.cos(angle) * dist, b.y + Math.sin(angle) * dist, cfg, isSuper);
    } else if (cfg.type === 'lob_barrage') {
      const baseDist = aimDist > 40 ? Math.min(cfg.range, aimDist) : cfg.range * 0.72;
      const cx = b.x + Math.cos(angle) * baseDist;
      const cy = b.y + Math.sin(angle) * baseDist;
      const offsets = [
        [0, 0],
        [75, 0],
        [-75, 0],
        [0, 75],
        [0, -75],
      ];
      for (const [ox, oy] of offsets) {
        this._spawnLobbed(b, cx + ox, cy + oy, cfg, isSuper);
      }
    } else if (cfg.type === 'heal_wave') {
      const healAmt = Math.round(cfg.healAmount * this.getDamageMultiplier(b));
      this.healBrawler(b, healAmt);
      for (const ally of this.brawlers) {
        if (ally.id === b.id || !ally.alive || ally.team !== b.team) continue;
        if (distance(b, ally) <= cfg.range) {
          this.healBrawler(ally, healAmt);
        }
      }
      // Visual healing wave particles
      for (let i = 0; i < 18; i++) {
        const a = angle + (i / 17 - 0.5) * (cfg.spreadAngle || 1.0);
        this.particles.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * 320,
          vy: Math.sin(a) * 320,
          radius: 10,
          color: '#2ecc71',
          life: 0.55,
          maxLife: 0.55,
        });
      }
    } else if (cfg.type === 'leap' || cfg.type === 'leap_bombs') {
      const dist = aimDist > 40 ? Math.min(cfg.range, aimDist) : cfg.range * 0.85;
      const tx = Math.max(TILE_SIZE * 1.5, Math.min(this.map.width - TILE_SIZE * 1.5, b.x + Math.cos(angle) * dist));
      const ty = Math.max(TILE_SIZE * 1.5, Math.min(this.map.height - TILE_SIZE * 1.5, b.y + Math.sin(angle) * dist));

      if (cfg.type === 'leap_bombs') {
        // Snipa drops 4 bombs at take-off point
        const bombDmg = Math.round(cfg.damage * this.getDamageMultiplier(b));
        for (let i = 0; i < (cfg.bombCount || 4); i++) {
          const ba = (i / (cfg.bombCount || 4)) * Math.PI * 2;
          const bx = b.x + Math.cos(ba) * 36;
          const by = b.y + Math.sin(ba) * 36;
          this._spawnLobbed(
            b,
            bx,
            by,
            {
              damage: cfg.damage,
              aoeRadius: cfg.aoeRadius,
              flightTime: 0.45,
              breaksWalls: true,
              knockback: cfg.knockback,
              projectileColor: '#ff6b81',
              superChargePerHit: cfg.superChargePerHit,
            },
            true
          );
        }
      }

      b.leapState = {
        startX: b.x,
        startY: b.y,
        targetX: tx,
        targetY: ty,
        t: 0,
        duration: 0.5,
        superDef: cfg,
      };
    } else if (cfg.type === 'charge') {
      b.chargeState = {
        dirX: Math.cos(angle),
        dirY: Math.sin(angle),
        speed: cfg.speed || 620,
        remainingDist: cfg.range || 460,
        superDef: cfg,
        hitIds: new Set(),
      };
    }
  }

  _onLeapLand(b, superDef) {
    if (superDef.type === 'leap') {
      const dmg = Math.round(superDef.damage * this.getDamageMultiplier(b));
      if (superDef.breaksWalls) {
        const broken = destroyWallsInRadius(this.map, b.x, b.y, superDef.aoeRadius);
        for (const t of broken) this._spawnWallDebris(t.x, t.y);
      }
      for (const other of this.brawlers) {
        if (other.id === b.id || !other.alive || other.team === b.team) continue;
        if (distance(b, other) <= superDef.aoeRadius + other.radius) {
          this.damageBrawler(other, dmg, b, {
            knockback: superDef.knockback,
            angle: Math.atan2(other.y - b.y, other.x - b.x),
            superCharge: superDef.superChargePerHit,
          });
        }
      }
      for (const crate of this.crates) {
        if (crate.hp > 0 && distance(b, crate) <= superDef.aoeRadius + crate.radius) {
          this._damageCrate(crate, dmg, b);
        }
      }
      this._spawnExplosion(b.x, b.y, superDef.aoeRadius, '#ff9f43');
      this.pushEvent('explosion', { isPlayer: b.isPlayer });
    }
  }

  _spawnProjectile(owner, angle, cfg, isSuper, volleyId = null) {
    const mult = this.getDamageMultiplier(owner);
    this.projectiles.push({
      id: uid(),
      ownerId: owner.id,
      team: owner.team,
      x: owner.x + Math.cos(angle) * (owner.radius + 4),
      y: owner.y + Math.sin(angle) * (owner.radius + 4),
      startX: owner.x,
      startY: owner.y,
      vx: Math.cos(angle) * cfg.speed,
      vy: Math.sin(angle) * cfg.speed,
      angle,
      radius: cfg.projectileRadius || 6,
      color: cfg.projectileColor || '#ffe066',
      damage: Math.round(cfg.damage * mult),
      minDamage: cfg.minDamage ? Math.round(cfg.minDamage * mult) : null,
      range: cfg.range,
      traveled: 0,
      isSuper,
      breaksWalls: Boolean(cfg.breaksWalls),
      piercing: Boolean(cfg.piercing),
      knockback: cfg.knockback || 0,
      superChargePerHit: cfg.superChargePerHit || 0.1,
      splitCount: cfg.type === 'split' ? cfg.splitCount : 0,
      splitDamage: cfg.type === 'split' ? Math.round((cfg.splitDamage || cfg.damage) * mult) : 0,
      splitRange: cfg.splitRange || 160,
      singleHitPerVolley: Boolean(cfg.singleHitPerVolley),
      volleyId,
      hitIds: new Set(),
    });
  }

  _spawnLobbed(owner, targetX, targetY, cfg, isSuper) {
    const clampedX = Math.max(TILE_SIZE, Math.min(this.map.width - TILE_SIZE, targetX));
    const clampedY = Math.max(TILE_SIZE, Math.min(this.map.height - TILE_SIZE, targetY));
    this.lobbed.push({
      id: uid(),
      ownerId: owner.id,
      team: owner.team,
      startX: owner.x,
      startY: owner.y,
      x: owner.x,
      y: owner.y,
      targetX: clampedX,
      targetY: clampedY,
      t: 0,
      duration: cfg.flightTime || 0.5,
      cfg,
      isSuper,
      mult: this.getDamageMultiplier(owner),
    });
  }

  _updateProjectiles(dt) {
    const volleyHits = new Map();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const stepX = p.vx * dt;
      const stepY = p.vy * dt;
      p.x += stepX;
      p.y += stepY;
      p.traveled += Math.hypot(stepX, stepY);

      let remove = false;

      // Wall collision
      const tile = getTileAt(this.map, p.x, p.y);
      if (isSolidForProjectile(tile)) {
        if (p.breaksWalls && tile === '#') {
          const broken = destroyWallsInRadius(this.map, p.x, p.y, p.radius + 14);
          for (const t of broken) this._spawnWallDebris(t.x, t.y);
        }
        remove = true;
      }

      // Max range
      if (p.traveled >= p.range) {
        remove = true;
      }

      // Brawler hits
      if (!remove) {
        const owner = this.brawlers.find((b) => b.id === p.ownerId);
        for (const target of this.brawlers) {
          if (!target.alive || target.team === p.team) continue;
          if (p.hitIds.has(target.id)) continue;

          if (p.singleHitPerVolley && p.volleyId) {
            const key = `${p.volleyId}:${target.id}`;
            if (volleyHits.has(key)) continue;
          }

          if (distance(p, target) <= p.radius + target.radius) {
            p.hitIds.add(target.id);
            if (p.singleHitPerVolley && p.volleyId) {
              volleyHits.set(`${p.volleyId}:${target.id}`, true);
            }

            // Sniper distance scaling (Snipa)
            let dmg = p.damage;
            if (p.minDamage !== null) {
              const ratio = Math.min(1, p.traveled / p.range);
              dmg = Math.round(p.minDamage + (p.damage - p.minDamage) * ratio);
            }

            this.damageBrawler(target, dmg, owner, {
              knockback: p.knockback,
              angle: p.angle,
              superCharge: p.superChargePerHit,
            });

            if (!p.piercing) {
              remove = true;
              break;
            }
          }
        }
      }

      // Crate hits (Showdown)
      if (!remove) {
        const owner = this.brawlers.find((b) => b.id === p.ownerId);
        for (const crate of this.crates) {
          if (crate.hp <= 0 || p.hitIds.has(`crate_${crate.id}`)) continue;
          if (distance(p, crate) <= p.radius + crate.radius) {
            p.hitIds.add(`crate_${crate.id}`);
            this._damageCrate(crate, p.damage, owner);
            if (!p.piercing) {
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        // Cacto split spikes!
        if (p.splitCount > 0) {
          for (let s = 0; s < p.splitCount; s++) {
            const sa = p.angle + (s / p.splitCount) * Math.PI * 2;
            this.projectiles.push({
              id: uid(),
              ownerId: p.ownerId,
              team: p.team,
              x: p.x,
              y: p.y,
              startX: p.x,
              startY: p.y,
              vx: Math.cos(sa) * 580,
              vy: Math.sin(sa) * 580,
              angle: sa,
              radius: 5,
              color: '#7bed9f',
              damage: p.splitDamage,
              minDamage: null,
              range: p.splitRange,
              traveled: 0,
              isSuper: false,
              breaksWalls: false,
              piercing: false,
              knockback: 0,
              superChargePerHit: 0.1,
              splitCount: 0,
              splitDamage: 0,
              splitRange: 0,
              singleHitPerVolley: false,
              volleyId: null,
              hitIds: new Set(p.hitIds),
            });
          }
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  _updateLobbed(dt) {
    for (let i = this.lobbed.length - 1; i >= 0; i--) {
      const l = this.lobbed[i];
      l.t += dt;
      const p = Math.min(1, l.t / l.duration);
      l.x = l.startX + (l.targetX - l.startX) * p;
      l.y = l.startY + (l.targetY - l.startY) * p;

      if (p >= 1) {
        const owner = this.brawlers.find((b) => b.id === l.ownerId);
        const dmg = Math.round(l.cfg.damage * l.mult);

        if (l.cfg.breaksWalls) {
          const broken = destroyWallsInRadius(this.map, l.targetX, l.targetY, l.cfg.aoeRadius);
          for (const t of broken) this._spawnWallDebris(t.x, t.y);
        }

        // Instant splash damage
        for (const target of this.brawlers) {
          if (!target.alive || target.team === l.team) continue;
          if (distance({ x: l.targetX, y: l.targetY }, target) <= l.cfg.aoeRadius + target.radius) {
            this.damageBrawler(target, dmg, owner, {
              knockback: l.cfg.knockback || 0,
              angle: Math.atan2(target.y - l.targetY, target.x - l.targetX),
              superCharge: l.cfg.superChargePerHit || 0.15,
            });
          }
        }
        for (const crate of this.crates) {
          if (crate.hp > 0 && distance({ x: l.targetX, y: l.targetY }, crate) <= l.cfg.aoeRadius + crate.radius) {
            this._damageCrate(crate, dmg, owner);
          }
        }

        // Persistent puddle (Lobbo / Cacto Super)
        if (l.cfg.puddleDuration > 0) {
          this.puddles.push({
            id: uid(),
            ownerId: l.ownerId,
            team: l.team,
            x: l.targetX,
            y: l.targetY,
            radius: l.cfg.aoeRadius,
            damage: Math.round((l.cfg.tickDamage || l.cfg.damage) * l.mult),
            slowFactor: l.cfg.slowFactor || 1,
            color: l.cfg.projectileColor || '#2ecc71',
            duration: l.cfg.puddleDuration,
            remaining: l.cfg.puddleDuration,
            tickTimer: 0.85,
            superChargePerHit: l.cfg.superChargePerHit || 0.1,
          });
        }

        this._spawnExplosion(l.targetX, l.targetY, l.cfg.aoeRadius * 0.75, l.cfg.projectileColor || '#ff7f50');
        this.lobbed.splice(i, 1);
      }
    }
  }

  _updatePuddles(dt) {
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      pd.remaining -= dt;
      pd.tickTimer -= dt;

      // Apply slow continuously
      if (pd.slowFactor < 1) {
        for (const target of this.brawlers) {
          if (!target.alive || target.team === pd.team) continue;
          if (distance(pd, target) <= pd.radius + target.radius * 0.5) {
            target.slowFactor = Math.min(target.slowFactor, pd.slowFactor);
            target.slowTimer = Math.max(target.slowTimer, 0.25);
          }
        }
      }

      if (pd.tickTimer <= 0) {
        pd.tickTimer = 0.85;
        const owner = this.brawlers.find((b) => b.id === pd.ownerId);
        for (const target of this.brawlers) {
          if (!target.alive || target.team === pd.team) continue;
          if (distance(pd, target) <= pd.radius + target.radius * 0.5) {
            this.damageBrawler(target, pd.damage, owner, {
              superCharge: pd.superChargePerHit * 0.6,
            });
          }
        }
      }

      if (pd.remaining <= 0) {
        this.puddles.splice(i, 1);
      }
    }
  }

  damageBrawler(target, amount, attacker = null, opts = {}) {
    if (!target.alive || target.invulnTimer > 0) return;

    const dmg = Math.max(1, Math.round(amount));
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 0.15;
    target.outOfCombatTimer = 0;
    target.revealTimer = 1.5;

    if (opts.knockback && typeof opts.angle === 'number') {
      target.knockVx += Math.cos(opts.angle) * opts.knockback;
      target.knockVy += Math.sin(opts.angle) * opts.knockback;
    }

    if (attacker && attacker.id !== target.id) {
      attacker.damageDealt += dmg;
      if (opts.superCharge) {
        const prevSuper = attacker.superCharge;
        attacker.superCharge = Math.min(1, attacker.superCharge + opts.superCharge);
        if (prevSuper < 1 && attacker.superCharge >= 1 && attacker.isPlayer) {
          this.pushEvent('super_ready');
        }
      }
    }

    this.floatingTexts.push({
      x: target.x + (this._rand() - 0.5) * 18,
      y: target.y - target.radius - 8,
      text: `-${dmg}`,
      color: target.isPlayer ? '#ff4757' : '#ffffff',
      life: 0.75,
      maxLife: 0.75,
    });

    if (attacker?.isPlayer || target.isPlayer) {
      this.pushEvent('hit', { isPlayerHit: target.isPlayer });
    }

    if (target.hp <= 0) {
      this._killBrawler(target, attacker);
    }
  }

  healBrawler(target, amount) {
    if (!target.alive) return;
    const prev = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + Math.round(amount));
    const healed = target.hp - prev;
    if (healed > 0) {
      this.floatingTexts.push({
        x: target.x,
        y: target.y - target.radius - 10,
        text: `+${healed}`,
        color: '#2ecc71',
        life: 0.75,
        maxLife: 0.75,
      });
    }
  }

  _damageCrate(crate, amount, attacker) {
    crate.hp = Math.max(0, crate.hp - amount);
    crate.hitFlash = 0.12;
    this.floatingTexts.push({
      x: crate.x,
      y: crate.y - crate.radius - 6,
      text: `-${amount}`,
      color: '#ffe066',
      life: 0.65,
      maxLife: 0.65,
    });
    if (crate.hp <= 0) {
      this._spawnExplosion(crate.x, crate.y, 44, '#c89b52');
      this.pickups.push({
        id: uid(),
        type: 'power_cube',
        x: crate.x,
        y: crate.y,
        vx: (this._rand() - 0.5) * 60,
        vy: (this._rand() - 0.5) * 60,
        radius: 14,
        bob: 0,
      });
      if (attacker?.isPlayer) this.pushEvent('crate_break');
    }
  }

  _killBrawler(victim, killer) {
    victim.alive = false;
    victim.deaths += 1;
    victim.respawnTimer = 4.0;
    victim.leapState = null;
    victim.chargeState = null;
    victim.burstQueue = [];

    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
      this.killFeed.unshift({
        killer: killer.name,
        killerTeam: killer.team,
        victim: victim.name,
        victimTeam: victim.team,
        timer: 4.0,
      });
      if (this.killFeed.length > 4) this.killFeed.pop();
    }

    this._spawnExplosion(victim.x, victim.y, 58, victim.def.colors.primary);
    this.pushEvent('kill', { isPlayerVictim: victim.isPlayer, isPlayerKiller: Boolean(killer?.isPlayer) });

    // Drop Gems in Gem Grab
    if (this.mode.id === 'gem_grab' && victim.gems > 0) {
      for (let i = 0; i < victim.gems; i++) {
        const a = (i / victim.gems) * Math.PI * 2 + this._rand() * 0.5;
        const sp = 90 + this._rand() * 90;
        this.pickups.push({
          id: uid(),
          type: 'gem',
          x: victim.x,
          y: victim.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          radius: 13,
          bob: this._rand() * Math.PI * 2,
        });
      }
      victim.gems = 0;
    }

    // Drop Power Cubes in Showdown
    if (this.mode.isSolo) {
      const dropCount = Math.min(5, 1 + Math.floor(victim.powerCubes / 2));
      for (let i = 0; i < dropCount; i++) {
        const a = (i / dropCount) * Math.PI * 2;
        this.pickups.push({
          id: uid(),
          type: 'power_cube',
          x: victim.x,
          y: victim.y,
          vx: Math.cos(a) * 90,
          vy: Math.sin(a) * 90,
          radius: 14,
          bob: 0,
        });
      }

      const aliveList = this.brawlers.filter((b) => b.alive);
      if (victim.isPlayer) {
        this.playerRank = aliveList.length + 1;
        this.status = 'ended';
        this.winnerTeam = aliveList[0]?.team ?? 1;
        this.endReason = `RANK #${this.playerRank}`;
      } else if (aliveList.length <= 1) {
        const survivor = aliveList[0];
        this.playerRank = survivor?.isPlayer ? 1 : 2;
        this.status = 'ended';
        this.winnerTeam = survivor ? survivor.team : 0;
        this.endReason = survivor?.isPlayer ? 'VICTORY! #1' : `RANK #${this.playerRank}`;
      }
    }

    // Drop Ball in Brawl Ball
    if (this.mode.id === 'brawl_ball' && victim.hasBall && this.ball) {
      victim.hasBall = false;
      this.ball.carrierId = null;
      this.ball.x = victim.x;
      this.ball.y = victim.y;
      this.ball.vx = (this._rand() - 0.5) * 120;
      this.ball.vy = (this._rand() - 0.5) * 120;
    }

    // Bounty star scoring
    if (this.mode.id === 'bounty' && killer && killer.team !== victim.team) {
      this.scores[killer.team] = (this.scores[killer.team] || 0) + victim.bountyStars;
      killer.bountyStars = Math.min(7, killer.bountyStars + 1);
      victim.bountyStars = 2;
    }
  }

  _respawnBrawler(b) {
    b.alive = true;
    b.x = b.spawnX;
    b.y = b.spawnY;
    b.hp = b.maxHp;
    b.ammo = b.maxAmmo;
    b.invulnTimer = 2.5;
    b.outOfCombatTimer = 0;
    b.knockVx = 0;
    b.knockVy = 0;
    b.hasBall = false;
  }

  _updatePickups(dt) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.bob += dt * 4;
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= Math.pow(0.08, dt);
      pk.vy *= Math.pow(0.08, dt);
      resolveCircleMapCollision(this.map, pk, true);

      let collected = false;
      for (const b of this.brawlers) {
        if (!b.alive || b.leapState) continue;
        if (distance(pk, b) <= pk.radius + b.radius + 6) {
          if (pk.type === 'gem') {
            b.gems += 1;
            this.pushEvent('gem_pickup', { isPlayer: b.isPlayer });
          } else if (pk.type === 'power_cube') {
            b.powerCubes += 1;
            b.maxHp = b.baseMaxHp + b.powerCubes * 400;
            b.hp = Math.min(b.maxHp, b.hp + 400);
            this.pushEvent('cube_pickup', { isPlayer: b.isPlayer });
            this.floatingTexts.push({
              x: b.x,
              y: b.y - b.radius - 14,
              text: '+1 POWER',
              color: '#68ff4d',
              life: 0.9,
              maxLife: 0.9,
            });
          } else if (pk.type === 'bounty_star') {
            this.scores[b.team] = (this.scores[b.team] || 0) + 1;
            b.bountyStars = Math.min(7, b.bountyStars + 1);
            this.pushEvent('gem_pickup', { isPlayer: b.isPlayer });
          }
          collected = true;
          break;
        }
      }
      if (collected) this.pickups.splice(i, 1);
    }
  }

  _updateModeLogic(dt) {
    if (this.mode.id === 'gem_grab') {
      // Gem mine spawns a gem every 7 seconds (max 29 on map)
      this.gemSpawnTimer -= dt;
      if (this.gemSpawnTimer <= 0 && this.map.gemMine) {
        this.gemSpawnTimer = 6.5;
        const a = this._rand() * Math.PI * 2;
        this.pickups.push({
          id: uid(),
          type: 'gem',
          x: this.map.gemMine.x,
          y: this.map.gemMine.y,
          vx: Math.cos(a) * 130,
          vy: Math.sin(a) * 130,
          radius: 13,
          bob: 0,
        });
        this.pushEvent('gem_spawn');
      }

      const blueGems = this.getTeamGems(0);
      const redGems = this.getTeamGems(1);

      if (blueGems >= 10 && blueGems > redGems) {
        if (this.countdownTeam !== 0) {
          this.countdownTeam = 0;
          this.countdownTimer = 15.0;
        }
        this.countdownTimer -= dt;
        if (this.countdownTimer <= 0) {
          this.status = 'ended';
          this.winnerTeam = 0;
          this.endReason = 'GEM GRAB VICTORY!';
        }
      } else if (redGems >= 10 && redGems > blueGems) {
        if (this.countdownTeam !== 1) {
          this.countdownTeam = 1;
          this.countdownTimer = 15.0;
        }
        this.countdownTimer -= dt;
        if (this.countdownTimer <= 0) {
          this.status = 'ended';
          this.winnerTeam = 1;
          this.endReason = 'DEFEAT!';
        }
      } else {
        this.countdownTeam = null;
        this.countdownTimer = 0;
      }
    } else if (this.mode.isSolo) {
      // Closing poison cloud in Solo Showdown
      if (this.time > 12) {
        this.poisonInset = Math.min(Math.floor(this.map.cols / 2) - 2, (this.time - 12) * 0.14);
      }
      this.poisonTimer += dt;
      if (this.poisonTimer >= 1.0) {
        this.poisonTimer -= 1.0;
        const minX = (this.poisonInset + 1) * TILE_SIZE;
        const maxX = this.map.width - (this.poisonInset + 1) * TILE_SIZE;
        const minY = (this.poisonInset + 1) * TILE_SIZE;
        const maxY = this.map.height - (this.poisonInset + 1) * TILE_SIZE;
        for (const b of this.brawlers) {
          if (!b.alive) continue;
          if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) {
            this.damageBrawler(b, 1000, null);
          }
        }
      }
    } else if (this.mode.id === 'brawl_ball' && this.ball) {
      this._updateBrawlBall(dt);
    }
  }

  _updateBrawlBall(dt) {
    const ball = this.ball;
    if (ball.pickupCooldown > 0) ball.pickupCooldown = Math.max(0, ball.pickupCooldown - dt);

    if (ball.carrierId !== null) {
      const carrier = this.brawlers.find((b) => b.id === ball.carrierId && b.alive);
      if (!carrier) {
        ball.carrierId = null;
      } else {
        ball.x = carrier.x + Math.cos(carrier.angle) * (carrier.radius + 10);
        ball.y = carrier.y + Math.sin(carrier.angle) * (carrier.radius + 10);
        ball.vx = 0;
        ball.vy = 0;
      }
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vx *= Math.pow(0.18, dt);
      ball.vy *= Math.pow(0.18, dt);

      if (ball.superKicked && Math.hypot(ball.vx, ball.vy) > 250) {
        const broken = destroyWallsInRadius(this.map, ball.x, ball.y, ball.radius + 14);
        for (const t of broken) this._spawnWallDebris(t.x, t.y);
      } else {
        ball.superKicked = false;
      }

      // Bounce off walls
      const prevX = ball.x;
      const prevY = ball.y;
      const hit = resolveCircleMapCollision(this.map, ball, true);
      if (hit) {
        if (Math.abs(ball.x - prevX) > 0.1) ball.vx *= -0.7;
        if (Math.abs(ball.y - prevY) > 0.1) ball.vy *= -0.7;
      }

      // Check pickup
      if (ball.pickupCooldown <= 0) {
        for (const b of this.brawlers) {
          if (!b.alive || b.leapState) continue;
          if (distance(ball, b) <= ball.radius + b.radius + 4) {
            ball.carrierId = b.id;
            b.hasBall = true;
            ball.superKicked = false;
            this.pushEvent('ball_pickup', { isPlayer: b.isPlayer });
            break;
          }
        }
      }
    }

    // Check Goal Scoring
    const tile = getTileAt(this.map, ball.x, ball.y);
    if (tile === '1') {
      // Scored in Blue's top goal -> Red scores!
      this._scoreGoal(1);
    } else if (tile === '2') {
      // Scored in Red's bottom goal -> Blue scores!
      this._scoreGoal(0);
    }
  }

  _kickBall(carrier, angle, isSuperKick) {
    if (!this.ball) return;
    carrier.hasBall = false;
    this.ball.carrierId = null;
    this.ball.pickupCooldown = 0.25;
    const speed = isSuperKick ? 880 : 540;
    this.ball.vx = Math.cos(angle) * speed;
    this.ball.vy = Math.sin(angle) * speed;
    this.ball.superKicked = isSuperKick;
    this.pushEvent('shoot', { brawlerId: 'ball', isSuper: isSuperKick, isPlayer: carrier.isPlayer });
  }

  _scoreGoal(scoringTeam) {
    this.scores[scoringTeam] = (this.scores[scoringTeam] || 0) + 1;
    this.goalBannerText = scoringTeam === 0 ? 'BLUE TEAM SCORED!' : 'RED TEAM SCORED!';
    this.pushEvent('goal', { scoringTeam });
    this._spawnExplosion(this.ball.x, this.ball.y, 90, scoringTeam === 0 ? '#54a0ff' : '#ff4757');

    if (this.scores[scoringTeam] >= 2) {
      this.status = 'ended';
      this.winnerTeam = scoringTeam;
      this.endReason = scoringTeam === 0 ? 'BRAWL BALL VICTORY!' : 'DEFEAT!';
    } else {
      this.goalPauseTimer = 2.0;
    }
  }

  _resetAfterGoal() {
    this.goalBannerText = '';
    for (const b of this.brawlers) {
      this._respawnBrawler(b);
    }
    this.projectiles = [];
    this.lobbed = [];
    this.puddles = [];
    if (this.ball && this.map.centerObj) {
      this.ball.x = this.map.centerObj.x;
      this.ball.y = this.map.centerObj.y;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.carrierId = null;
      this.ball.superKicked = false;
    }
  }

  _finishOnTimeExpired() {
    this.status = 'ended';
    if (this.mode.id === 'gem_grab') {
      const bGems = this.getTeamGems(0);
      const rGems = this.getTeamGems(1);
      if (bGems > rGems) {
        this.winnerTeam = 0;
        this.endReason = 'VICTORY!';
      } else if (rGems > bGems) {
        this.winnerTeam = 1;
        this.endReason = 'DEFEAT!';
      } else {
        this.winnerTeam = 'draw';
        this.endReason = 'DRAW!';
      }
    } else if (this.mode.id === 'brawl_ball' || this.mode.id === 'bounty') {
      if (this.scores[0] > this.scores[1]) {
        this.winnerTeam = 0;
        this.endReason = 'VICTORY!';
      } else if (this.scores[1] > this.scores[0]) {
        this.winnerTeam = 1;
        this.endReason = 'DEFEAT!';
      } else {
        this.winnerTeam = 'draw';
        this.endReason = 'DRAW!';
      }
    } else if (this.mode.isSolo) {
      const alive = this.brawlers.filter((b) => b.alive).sort((a, b) => b.hp - a.hp);
      this.winnerTeam = alive[0]?.team ?? 0;
      this.playerRank = this.player.alive ? 1 : 2;
      this.endReason = this.winnerTeam === 0 ? 'VICTORY! #1' : `RANK #${this.playerRank}`;
    }
  }

  getTeamGems(team) {
    let total = 0;
    for (const b of this.brawlers) {
      if (b.alive && b.team === team) total += b.gems;
    }
    return total;
  }

  getStarPlayer() {
    let best = this.brawlers[0];
    let bestScore = -1;
    for (const b of this.brawlers) {
      const score = b.kills * 1500 + b.damageDealt - b.deaths * 400;
      if (score > bestScore) {
        bestScore = score;
        best = b;
      }
    }
    return best;
  }

  getMatchRewards() {
    if (this.mode.isSolo) {
      const rankTrophies = [10, 8, 6, 4, 2, 0, -2, -3, -5, -6];
      const idx = Math.max(0, Math.min(rankTrophies.length - 1, this.playerRank - 1));
      const trophyDelta = rankTrophies[idx];
      const victory = this.playerRank <= 4;
      const coinReward = Math.max(20, 120 - (this.playerRank - 1) * 10);
      return { victory, trophyDelta, coinReward, rank: this.playerRank };
    }
    if (this.winnerTeam === 0) {
      return { victory: true, trophyDelta: 8, coinReward: 85 };
    }
    if (this.winnerTeam === 'draw') {
      return { victory: false, trophyDelta: 0, coinReward: 40 };
    }
    return { victory: false, trophyDelta: -4, coinReward: 30 };
  }

  _computeBotAI(b, dt) {
    b.ai.strafeTimer -= dt;
    if (b.ai.strafeTimer <= 0) {
      b.ai.strafeDir *= -1;
      b.ai.strafeTimer = 1.0 + this._rand() * 1.5;
    }
    b.ai.shootCooldown = Math.max(0, b.ai.shootCooldown - dt);

    // Find nearest visible enemy
    let nearestEnemy = null;
    let nearestEnemyDist = Infinity;
    for (const other of this.brawlers) {
      if (other.id === b.id || !other.alive || other.team === b.team) continue;
      if (!isEntityVisibleTo(this.map, b, other)) continue;
      const d = distance(b, other);
      if (d < nearestEnemyDist) {
        nearestEnemyDist = d;
        nearestEnemy = other;
      }
    }

    let targetX = this.map.width / 2;
    let targetY = this.map.height / 2;
    let moveX = 0;
    let moveY = 0;
    let attack = false;
    let superAttack = false;
    let aimAngle = b.angle;
    let aimDist = 0;

    // 1. Showdown poison avoidance
    const safeMin = (this.poisonInset + 2.5) * TILE_SIZE;
    const inPoisonDanger =
      this.mode.isSolo &&
      (b.x < safeMin || b.x > this.map.width - safeMin || b.y < safeMin || b.y > this.map.height - safeMin);

    if (inPoisonDanger) {
      targetX = this.map.width / 2;
      targetY = this.map.height / 2;
    } else if (this.mode.id === 'brawl_ball' && this.ball) {
      if (b.hasBall) {
        // Carry ball toward enemy goal!
        targetX = this.map.width / 2;
        targetY = b.team === 0 ? this.map.height - TILE_SIZE * 1.5 : TILE_SIZE * 1.5;
        const distToGoal = Math.hypot(targetX - b.x, targetY - b.y);
        if (distToGoal < 300) {
          aimAngle = Math.atan2(targetY - b.y, targetX - b.x);
          if (b.superCharge >= 1) superAttack = true;
          else attack = true;
        }
      } else if (this.ball.carrierId === null) {
        targetX = this.ball.x;
        targetY = this.ball.y;
      } else if (nearestEnemy) {
        targetX = nearestEnemy.x;
        targetY = nearestEnemy.y;
      }
    } else {
      // Look for nearby pickup (gem, power cube, bounty star)
      let nearestPickup = null;
      let bestPkDist = 360;
      for (const pk of this.pickups) {
        const d = distance(b, pk);
        if (d < bestPkDist) {
          bestPkDist = d;
          nearestPickup = pk;
        }
      }

      if (b.hp < b.maxHp * 0.3 && nearestEnemy) {
        // Retreat toward spawn when low HP
        targetX = b.spawnX;
        targetY = b.spawnY;
      } else if (this.mode.id === 'gem_grab' && b.gems >= 6) {
        // Gem carrier plays safe near home side
        targetX = b.spawnX;
        targetY = b.spawnY + (b.team === 0 ? TILE_SIZE * 3 : -TILE_SIZE * 3);
      } else if (nearestPickup) {
        targetX = nearestPickup.x;
        targetY = nearestPickup.y;
      } else if (this.mode.isSolo) {
        // Look for nearby crate to smash
        let nearestCrate = null;
        let bestCrateDist = 340;
        for (const c of this.crates) {
          if (c.hp <= 0) continue;
          const d = distance(b, c);
          if (d < bestCrateDist) {
            bestCrateDist = d;
            nearestCrate = c;
          }
        }
        if (nearestCrate && (!nearestEnemy || bestCrateDist < nearestEnemyDist)) {
          targetX = nearestCrate.x;
          targetY = nearestCrate.y;
          if (bestCrateDist <= b.def.attack.range * 0.9 && b.ai.shootCooldown <= 0) {
            aimAngle = Math.atan2(nearestCrate.y - b.y, nearestCrate.x - b.x);
            aimDist = bestCrateDist;
            attack = true;
            b.ai.shootCooldown = 0.55;
          }
        } else if (nearestEnemy) {
          targetX = nearestEnemy.x;
          targetY = nearestEnemy.y;
        }
      } else if (nearestEnemy) {
        targetX = nearestEnemy.x;
        targetY = nearestEnemy.y;
      }
    }

    // Move toward target with strafing if in combat range
    const dx = targetX - b.x;
    const dy = targetY - b.y;
    const distToTarget = Math.hypot(dx, dy);

    if (distToTarget > 24) {
      moveX = dx / distToTarget;
      moveY = dy / distToTarget;
    }

    if (nearestEnemy && !b.hasBall) {
      const idealRange = b.def.attack.range * 0.72;
      const toEnemyX = (nearestEnemy.x - b.x) / (nearestEnemyDist || 1);
      const toEnemyY = (nearestEnemy.y - b.y) / (nearestEnemyDist || 1);

      if (nearestEnemyDist < idealRange * 0.75 && b.def.title !== 'Tank') {
        // Kite backward + strafe
        moveX = -toEnemyX * 0.6 + -toEnemyY * b.ai.strafeDir * 0.8;
        moveY = -toEnemyY * 0.6 + toEnemyX * b.ai.strafeDir * 0.8;
      } else if (nearestEnemyDist < b.def.attack.range) {
        // Strafe around target
        moveX = moveX * 0.4 + -toEnemyY * b.ai.strafeDir * 0.7;
        moveY = moveY * 0.4 + toEnemyX * b.ai.strafeDir * 0.7;
      }

      // Shoot at enemy
      if (nearestEnemyDist <= b.def.attack.range * 1.05 && b.ai.shootCooldown <= 0) {
        const inaccuracy = (this._rand() - 0.5) * 0.16;
        aimAngle = Math.atan2(nearestEnemy.y - b.y, nearestEnemy.x - b.x) + inaccuracy;
        aimDist = nearestEnemyDist;
        if (b.superCharge >= 1 && (b.def.superAbility.type !== 'heal_wave' || b.hp < b.maxHp * 0.75)) {
          superAttack = true;
        } else {
          attack = true;
        }
        b.ai.shootCooldown = 0.42 + this._rand() * 0.35;
      }
    }

    return { moveX, moveY, aimAngle, aimDist, attack, superAttack };
  }

  _spawnWallDebris(x, y) {
    for (let i = 0; i < 6; i++) {
      const a = this._rand() * Math.PI * 2;
      const sp = 60 + this._rand() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        radius: 5 + this._rand() * 5,
        color: '#a67c52',
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  _spawnExplosion(x, y, radius, color) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + this._rand() * 0.3;
      const sp = (radius * 1.8) * (0.4 + this._rand() * 0.8);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        radius: 6 + this._rand() * 7,
        color,
        life: 0.4,
        maxLife: 0.4,
      });
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.15, dt);
      pt.vy *= Math.pow(0.15, dt);
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 38 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }
}
