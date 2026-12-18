import { BRAWLERS, getBrawlerById, getScaledStats } from '../data/brawlers.js';
import { getModeById, parseMap, TILE_SIZE } from '../data/maps.js';
import {
  destroyWallsInRadius,
  distance,
  getTileAt,
  isEntityInBush,
  isEntityVisibleTo,
  isSolidForProjectile,
  resolveCircleMapCollision,
} from './collision.js';

const BOT_NAMES = [
  'BrawlKing',
  'Tomar753',
  'CactusJoe',
  'StarHunter',
  'ElLuchador',
  'MegaBox',
  'SniperPro',
  'TurboBot',
  'Shadow99',
  'GemThief',
  'SuperMax',
  'ProLeon',
];

const BOT_PINS = ['😄', '👍', '😡', '🔥', '😎'];

let nextId = 1;
function uid() {
  return nextId++;
}

export class GameEngine {
  constructor({
    modeId = 'gem_grab',
    playerBrawlerId = 'shelly',
    playerPowerLevel = 1,
    playerName = 'BRAWLER',
    withIntro = false,
    rng = Math.random,
  } = {}) {
    this.rng = rng;
    this.mode = getModeById(modeId);
    this.map = parseMap(this.mode);
    this.time = 0;
    this.timeRemaining = this.mode.matchDuration;
    this.introTimer = withIntro ? 1.45 : 0;
    this.status = 'playing'; // 'playing' | 'ended'
    this.winnerTeam = null; // 0 (blue/player), 1 (red), or 'draw'
    this.playerRank = 1;
    this.endReason = '';
    this.goalPauseTimer = 0;
    this.goalBannerText = '';

    this.brawlers = [];
    this.pets = []; // Nita's Bear Bruce
    this.projectiles = [];
    this.lobbed = [];
    this.puddles = [];
    this.pickups = []; // gems, power_cubes, bounty_star
    this.crates = []; // showdown power cube boxes
    this.safes = null; // Heist { 0: safe, 1: safe }
    this.particles = [];
    this.floatingTexts = [];
    this.killFeed = [];
    this.events = [];

    // Mode-specific state
    this.gemSpawnTimer = 2.0;
    this.countdownTeam = null;
    this.countdownTimer = 0;

    this.poisonInset = 0;
    this.poisonTimer = 0;

    this.scores = { 0: 0, 1: 0 }; // Brawl Ball goals, Bounty stars, or Knockout round wins
    this.roundNumber = 1;
    this.roundTime = 0;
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

      if (this.mode.id === 'heist' && this.map.blueSafe && this.map.redSafe) {
        const safeHp = 40000;
        this.safes = {
          0: {
            id: uid(),
            team: 0,
            x: this.map.blueSafe.x,
            y: this.map.blueSafe.y,
            radius: 30,
            hp: safeHp,
            maxHp: safeHp,
            hitFlash: 0,
          },
          1: {
            id: uid(),
            team: 1,
            x: this.map.redSafe.x,
            y: this.map.redSafe.y,
            radius: 30,
            hp: safeHp,
            maxHp: safeHp,
            hitFlash: 0,
          },
        };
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
      hypercharge: 0, // 0..1
      hyperchargeTimer: 0, // > 0 when active (5s)
      gadgetCharges: 3,
      gadgetCooldown: 0,
      alive: true,
      respawnTimer: 0,
      invulnTimer: 1.5,
      outOfCombatTimer: 0,
      regenTickTimer: 0,
      revealTimer: 0,
      invisibleTimer: 0,
      invisHealTimer: 0,
      shieldTimer: 0,
      shieldRatio: 0,
      stunTimer: 0,
      hitFlash: 0,
      attackRecoil: 0,
      slowTimer: 0,
      slowFactor: 1,
      // Poison / Burn DoT
      poisonTicks: 0,
      poisonTickTimer: 0,
      poisonDamage: 0,
      poisonSourceId: null,
      poisonWeaken: false,
      attackCooldown: 0,
      burstQueue: [],
      // Movement abilities
      leapState: null,
      chargeState: null,
      dashState: null, // Mortis shovel dash or Shelly gadget dash
      // Emote Pin
      activePin: null, // { emoji, timer }
      // Mode items
      gems: 0,
      powerCubes: 0,
      bountyStars: 2,
      hasBall: false,
      // Match stats
      kills: 0,
      deaths: 0,
      damageDealt: 0,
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

  getDamageMultiplier(brawler) {
    const hyperMult = brawler.hyperchargeTimer > 0 ? 1.25 : 1.0;
    const poisonWeakMult = brawler.poisonTicks > 0 && brawler.poisonWeaken ? 0.8 : 1.0;
    return brawler.statMult * (1 + brawler.powerCubes * 0.1) * hyperMult * poisonWeakMult;
  }

  triggerPin(brawler, emoji) {
    if (!brawler || !brawler.alive) return;
    brawler.activePin = { emoji, timer: 2.6 };
    if (brawler.isPlayer) this.pushEvent('pin', { emoji });
  }

  /**
   * Auto-aim angle toward nearest visible enemy, pet, Heist safe, or Showdown crate.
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

    for (const pet of this.pets) {
      if (pet.hp <= 0 || pet.team === brawler.team) continue;
      const d = distance(brawler, pet);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = pet;
      }
    }

    if (!bestTarget && this.safes) {
      const enemySafe = this.safes[brawler.team === 0 ? 1 : 0];
      if (enemySafe && enemySafe.hp > 0) {
        const d = distance(brawler, enemySafe);
        if (d < brawler.def.attack.range * 1.4) {
          bestDist = d;
          bestTarget = enemySafe;
        }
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

  update(dt, playerInput = null) {
    if (this.status !== 'playing') return;

    const clampedDt = Math.min(dt, 0.05);
    this.time += clampedDt;

    // Brief "3..2..1.. BRAWL!" match intro
    if (this.introTimer > 0) {
      this.introTimer = Math.max(0, this.introTimer - clampedDt);
      return;
    }

    // Goal or Knockout Round transition pause
    if (this.goalPauseTimer > 0) {
      this.goalPauseTimer -= clampedDt;
      this._updateParticles(clampedDt);
      if (this.goalPauseTimer <= 0) {
        this._resetAfterPause();
      }
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);
    this.roundTime += clampedDt;

    for (const b of this.brawlers) {
      this._updateBrawler(b, clampedDt, b.isPlayer ? playerInput : null);
    }

    this._updatePets(clampedDt);
    this._updateProjectiles(clampedDt);
    this._updateLobbed(clampedDt);
    this._updatePuddles(clampedDt);
    this._updatePickups(clampedDt);
    this._updateModeLogic(clampedDt);
    this._updateParticles(clampedDt);

    for (const c of this.crates) {
      if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - clampedDt);
    }
    if (this.safes) {
      if (this.safes[0].hitFlash > 0) this.safes[0].hitFlash = Math.max(0, this.safes[0].hitFlash - clampedDt);
      if (this.safes[1].hitFlash > 0) this.safes[1].hitFlash = Math.max(0, this.safes[1].hitFlash - clampedDt);
    }

    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].timer -= clampedDt;
      if (this.killFeed[i].timer <= 0) this.killFeed.splice(i, 1);
    }

    if (this.timeRemaining <= 0) {
      this._finishOnTimeExpired();
    }
  }

  _updateBrawler(b, dt, playerInput) {
    if (b.activePin) {
      b.activePin.timer -= dt;
      if (b.activePin.timer <= 0) b.activePin = null;
    }

    if (!b.alive) {
      if (!this.mode.isSolo && this.mode.id !== 'knockout') {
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
    if (b.attackRecoil > 0) b.attackRecoil = Math.max(0, b.attackRecoil - dt);
    if (b.attackCooldown > 0) b.attackCooldown = Math.max(0, b.attackCooldown - dt);
    if (b.gadgetCooldown > 0) b.gadgetCooldown = Math.max(0, b.gadgetCooldown - dt);
    if (b.shieldTimer > 0) {
      b.shieldTimer = Math.max(0, b.shieldTimer - dt);
      if (b.shieldTimer <= 0) b.shieldRatio = 0;
    }
    if (b.hyperchargeTimer > 0) {
      b.hyperchargeTimer = Math.max(0, b.hyperchargeTimer - dt);
    }
    if (b.stunTimer > 0) {
      b.stunTimer = Math.max(0, b.stunTimer - dt);
    }
    if (b.slowTimer > 0) {
      b.slowTimer = Math.max(0, b.slowTimer - dt);
      if (b.slowTimer <= 0) b.slowFactor = 1;
    }

    // Leon Invisibility + Invisiheal Star Power
    if (b.invisibleTimer > 0) {
      b.invisibleTimer = Math.max(0, b.invisibleTimer - dt);
      if (b.def.starPower?.effect === 'invis_heal') {
        b.invisHealTimer += dt;
        if (b.invisHealTimer >= 1.0) {
          b.invisHealTimer -= 1.0;
          this.healBrawler(b, 900);
        }
      }
    } else {
      b.invisHealTimer = 0;
    }

    // Poison / Burn DoT ticks (Crow daggers, El Primo El Fuego)
    if (b.poisonTicks > 0) {
      b.outOfCombatTimer = 0; // Poison blocks auto-heal just like real Brawl Stars!
      b.poisonTickTimer -= dt;
      if (b.poisonTickTimer <= 0) {
        b.poisonTickTimer = 1.0;
        b.poisonTicks -= 1;
        const src = this.brawlers.find((x) => x.id === b.poisonSourceId) || null;
        this.damageBrawler(b, b.poisonDamage, src, { isDot: true, superCharge: 0.03 });
        if (!b.alive) return;
      }
    }

    // Ammo reload (with Bull Berserker Star Power: 2x reload under 60% HP!)
    if (b.ammo < b.maxAmmo) {
      const berserkerBoost = b.def.starPower?.effect === 'low_hp_reload' && b.hp < b.maxHp * 0.6 ? 2.0 : 1.0;
      b.ammo = Math.min(b.maxAmmo, b.ammo + (dt / b.reloadTime) * berserkerBoost);
    }

    // Auto-health regeneration (after 3.0s out of combat -> 13% max HP per second)
    b.outOfCombatTimer += dt;
    if (b.outOfCombatTimer >= 3.0 && b.hp < b.maxHp && b.poisonTicks <= 0) {
      b.regenTickTimer += dt;
      if (b.regenTickTimer >= 1.0) {
        b.regenTickTimer -= 1.0;
        this.healBrawler(b, Math.round(b.maxHp * 0.13));
      }
    } else {
      b.regenTickTimer = 0;
    }

    // Process queued burst shots WHILE STILL WALKING!
    if (b.burstQueue.length > 0) {
      b.burstQueue[0].delay -= dt;
      while (b.burstQueue.length > 0 && b.burstQueue[0].delay <= 0) {
        const shot = b.burstQueue.shift();
        this._spawnProjectile(b, shot.angle, shot.cfg, shot.isSuper);
      }
    }

    // Active Leap Super (El Primo / Piper / Crow)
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

    // Active Dash (Mortis Shovel Swing / Shelly Fast Forward Gadget)
    if (b.dashState) {
      const ds = b.dashState;
      const step = ds.speed * dt;
      b.x += ds.dirX * step;
      b.y += ds.dirY * step;
      ds.remainingDist -= step;
      resolveCircleMapCollision(this.map, b);

      if (ds.damage > 0) {
        for (const other of this.brawlers) {
          if (other.id === b.id || !other.alive || other.team === b.team) continue;
          if (ds.hitIds.has(other.id)) continue;
          if (distance(b, other) <= b.radius + other.radius + ds.aoeRadius * 0.5) {
            ds.hitIds.add(other.id);
            this.damageBrawler(other, ds.damage, b, { superCharge: ds.superChargePerHit });
          }
        }
        for (const crate of this.crates) {
          if (crate.hp > 0 && !ds.hitIds.has(`c_${crate.id}`) && distance(b, crate) <= b.radius + crate.radius + 22) {
            ds.hitIds.add(`c_${crate.id}`);
            this._damageCrate(crate, ds.damage, b);
          }
        }
        if (this.safes) {
          const enemySafe = this.safes[b.team === 0 ? 1 : 0];
          if (
            enemySafe &&
            enemySafe.hp > 0 &&
            !ds.hitIds.has(`s_${enemySafe.id}`) &&
            distance(b, enemySafe) <= b.radius + enemySafe.radius + 22
          ) {
            ds.hitIds.add(`s_${enemySafe.id}`);
            this._damageSafe(enemySafe, ds.damage, b);
          }
        }
      }

      if (ds.remainingDist <= 0) {
        b.dashState = null;
      }
      return;
    }

    // Active Charge Super (Bull)
    if (b.chargeState) {
      const cs = b.chargeState;
      const stepDist = cs.speed * dt;
      b.x += cs.dirX * stepDist;
      b.y += cs.dirY * stepDist;
      cs.remainingDist -= stepDist;

      const broken = destroyWallsInRadius(this.map, b.x, b.y, b.radius + 14);
      for (const tile of broken) this._spawnWallDebris(tile.x, tile.y);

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

    // Stunned brawlers cannot move or fire
    if (b.stunTimer > 0) {
      b.vx = 0;
      b.vy = 0;
      return;
    }

    // Gather simultaneous movement + action input
    let moveX = 0;
    let moveY = 0;
    let aimAngle = b.angle;
    let aimDist = 0;
    let wantAttack = false;
    let wantSuper = false;
    let wantGadget = false;
    let wantHyper = false;

    if (b.isPlayer && playerInput) {
      moveX = playerInput.moveX || 0;
      moveY = playerInput.moveY || 0;
      if (typeof playerInput.aimAngle === 'number') {
        aimAngle = playerInput.aimAngle;
      }
      aimDist = playerInput.aimDist || 0;
      wantAttack = Boolean(playerInput.attack);
      wantSuper = Boolean(playerInput.superAttack);
      wantGadget = Boolean(playerInput.gadget);
      wantHyper = Boolean(playerInput.hypercharge);

      if (playerInput.autoAim) {
        aimAngle = this.getAutoAimAngle(b);
        wantAttack = true;
      }
      if (playerInput.autoSuper) {
        aimAngle = this.getAutoAimAngle(b);
        wantSuper = true;
      }
    } else if (!b.isPlayer) {
      const botAct = this._computeBotAI(b, dt);
      moveX = botAct.moveX;
      moveY = botAct.moveY;
      aimAngle = botAct.aimAngle;
      aimDist = botAct.aimDist;
      wantAttack = botAct.attack;
      wantSuper = botAct.superAttack;
      wantGadget = botAct.gadget;
      wantHyper = botAct.hypercharge;
    }

    // Normalize movement vector
    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    // Speed modifiers (Star Power Slick Boots, Leon Smoke Bomb, Hypercharge, Slow)
    const starSpeedMult = b.def.starPower?.effect === 'speed_boost' ? 1.13 : 1.0;
    const invisSpeedMult = b.invisibleTimer > 0 ? 1.25 : 1.0;
    const hyperSpeedMult = b.hyperchargeTimer > 0 ? 1.24 : 1.0;
    const effSpeed = b.def.speed * b.slowFactor * starSpeedMult * invisSpeedMult * hyperSpeedMult;

    b.vx = moveX * effSpeed;
    b.vy = moveY * effSpeed;

    // Apply movement + knockback (ALWAYS runs smoothly even while shooting!)
    b.x += (b.vx + b.knockVx) * dt;
    b.y += (b.vy + b.knockVy) * dt;
    b.knockVx *= Math.pow(0.05, dt);
    b.knockVy *= Math.pow(0.05, dt);
    if (Math.abs(b.knockVx) < 5) b.knockVx = 0;
    if (Math.abs(b.knockVy) < 5) b.knockVy = 0;

    resolveCircleMapCollision(this.map, b);

    // Facing angle: aim direction when aiming/firing, otherwise movement direction
    if (wantAttack || wantSuper || (b.isPlayer && playerInput?.hasAim)) {
      b.angle = aimAngle;
    } else if (mag > 0.1) {
      b.angle = Math.atan2(moveY, moveX);
    }

    // Hypercharge activation (can trigger anytime while walking!)
    if (wantHyper && b.hypercharge >= 1 && b.hyperchargeTimer <= 0) {
      this.activateHypercharge(b);
    }

    // Gadget activation (can trigger anytime while walking!)
    if (wantGadget && b.gadgetCharges > 0 && b.gadgetCooldown <= 0) {
      this.activateGadget(b, aimAngle);
    }

    // Super or Primary Attack (or Brawl Ball kick) — works seamlessly while walking!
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

  activateHypercharge(b) {
    if (!b.alive || b.hypercharge < 1) return false;
    b.hypercharge = 0;
    b.hyperchargeTimer = 5.0;
    this._spawnExplosion(b.x, b.y, 70, '#be2edd');
    this.floatingTexts.push({
      x: b.x,
      y: b.y - b.radius - 20,
      text: 'HYPERCHARGE!',
      color: '#e056fd',
      life: 1.0,
      maxLife: 1.0,
    });
    this.pushEvent('hypercharge', { isPlayer: b.isPlayer });
    return true;
  }

  activateGadget(b, aimAngle = b.angle) {
    if (!b.alive || b.gadgetCharges <= 0 || b.gadgetCooldown > 0) return false;
    const g = b.def.gadget;
    if (!g) return false;

    b.gadgetCharges -= 1;
    b.gadgetCooldown = 5.0;
    b.revealTimer = 1.2;

    if (g.type === 'dash') {
      const dirAngle = Math.hypot(b.vx, b.vy) > 10 ? Math.atan2(b.vy, b.vx) : aimAngle;
      b.dashState = {
        dirX: Math.cos(dirAngle),
        dirY: Math.sin(dirAngle),
        speed: 780,
        remainingDist: g.distance || 155,
        damage: 0,
        aoeRadius: 0,
        superChargePerHit: 0,
        hitIds: new Set(),
      };
    } else if (g.type === 'reload_ammo') {
      b.ammo = Math.min(b.maxAmmo, b.ammo + (g.ammoGain || 2));
    } else if (g.type === 'self_heal') {
      this.healBrawler(b, g.healAmount || 1800);
    } else if (g.type === 'heal_pulse') {
      this.healBrawler(b, g.healAmount || 1600);
      for (const ally of this.brawlers) {
        if (ally.id !== b.id && ally.alive && ally.team === b.team && distance(b, ally) <= (g.radius || 220)) {
          this.healBrawler(ally, g.healAmount || 1600);
        }
      }
      this._spawnExplosion(b.x, b.y, 85, '#2ecc71');
    } else if (g.type === 'shield') {
      b.shieldTimer = g.duration || 3.5;
      b.shieldRatio = g.shieldRatio || 0.4;
    } else if (g.type === 'stealth_boost') {
      b.invisibleTimer = Math.max(b.invisibleTimer, g.duration || 3.0);
      this.healBrawler(b, g.healAmount || 700);
      this._spawnExplosion(b.x, b.y, 60, '#a29bfe');
    } else if (g.type === 'slow_puddle') {
      this.puddles.push({
        id: uid(),
        ownerId: b.id,
        team: b.team,
        x: b.x,
        y: b.y,
        radius: g.radius || 120,
        damage: 180,
        slowFactor: 0.45,
        color: '#2ecc71',
        duration: g.duration || 4.0,
        remaining: g.duration || 4.0,
        tickTimer: 0.8,
        superChargePerHit: 0.04,
      });
    } else if (g.type === 'aoe_knockback' || g.type === 'aoe_spin') {
      const dmg = Math.round((g.damage || 1000) * this.getDamageMultiplier(b));
      for (const other of this.brawlers) {
        if (other.id === b.id || !other.alive || other.team === b.team) continue;
        if (distance(b, other) <= (g.radius || 130) + other.radius) {
          this.damageBrawler(other, dmg, b, {
            knockback: g.knockback || 0,
            angle: Math.atan2(other.y - b.y, other.x - b.x),
            superCharge: 0.14,
          });
        }
      }
      this._spawnExplosion(b.x, b.y, g.radius || 120, '#e84393');
    } else if (g.type === 'radial_needles') {
      const cnt = g.count || 10;
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2;
        this._spawnProjectile(
          b,
          a,
          {
            speed: 700,
            damage: g.damage || 560,
            range: g.range || 300,
            projectileRadius: 6,
            projectileColor: '#7bed9f',
            superChargePerHit: 0.07,
          },
          false
        );
      }
    } else if (g.type === 'auto_knockback_shot') {
      const a = this.getAutoAimAngle(b);
      this._spawnProjectile(
        b,
        a,
        {
          speed: 980,
          damage: g.damage || 450,
          range: 320,
          projectileRadius: 8,
          projectileColor: '#ff6b81',
          knockback: g.knockback || 380,
          applySlow: 2.0,
          superChargePerHit: 0.12,
        },
        false
      );
    } else if (g.type === 'bear_stun') {
      const bear = this.pets.find((p) => p.ownerId === b.id && p.hp > 0);
      const origin = bear || b;
      const dmg = Math.round((g.damage || 500) * this.getDamageMultiplier(b));
      for (const other of this.brawlers) {
        if (!other.alive || other.team === b.team) continue;
        if (distance(origin, other) <= (g.radius || 140) + other.radius) {
          other.stunTimer = Math.max(other.stunTimer, 1.2);
          this.damageBrawler(other, dmg, b, { superCharge: 0.1 });
        }
      }
      this._spawnExplosion(origin.x, origin.y, g.radius || 140, '#f1c40f');
    }

    this.floatingTexts.push({
      x: b.x,
      y: b.y - b.radius - 18,
      text: `⚡ ${g.name.toUpperCase()}`,
      color: '#68ff4d',
      life: 0.9,
      maxLife: 0.9,
    });
    this.pushEvent('gadget', { isPlayer: b.isPlayer });
    return true;
  }

  fireAttack(b, angle, aimDist = 0) {
    if (!b.alive || b.ammo < 1 || b.attackCooldown > 0) return false;
    const cfg = b.def.attack;
    b.ammo -= 1;
    b.attackCooldown = 0.24;
    b.attackRecoil = 0.16;
    b.outOfCombatTimer = 0;
    b.revealTimer = 1.5;
    b.invisibleTimer = 0; // Attacking breaks Leon's invisibility just like real Brawl Stars!
    b.angle = angle;

    // Barley Star Power: Medical Use (+400 HP on every attack)
    if (b.def.starPower?.effect === 'heal_on_attack') {
      this.healBrawler(b, 400);
    }

    this._executeWeapon(b, angle, aimDist, cfg, false);
    this.pushEvent('shoot', { brawlerId: b.brawlerId, isSuper: false, isPlayer: b.isPlayer });
    return true;
  }

  fireSuper(b, angle, aimDist = 0) {
    if (!b.alive || b.superCharge < 1) return false;
    const cfg = b.def.superAbility;
    b.superCharge = 0;
    b.attackRecoil = 0.22;
    b.outOfCombatTimer = 0;
    if (cfg.type !== 'invisibility') {
      b.revealTimer = 1.8;
      b.invisibleTimer = 0;
    }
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
    } else if (cfg.type === 'sniper' || cfg.type === 'split' || cfg.type === 'lifesteal_wave') {
      this._spawnProjectile(b, angle, cfg, isSuper, volleyId);
    } else if (cfg.type === 'dash_strike') {
      // Mortis shovel dash attack!
      b.dashState = {
        dirX: Math.cos(angle),
        dirY: Math.sin(angle),
        speed: 760,
        remainingDist: cfg.range || 145,
        damage: Math.round(cfg.damage * this.getDamageMultiplier(b)),
        aoeRadius: cfg.aoeRadius || 48,
        superChargePerHit: cfg.superChargePerHit || 0.22,
        hitIds: new Set(),
      };
    } else if (cfg.type === 'invisibility') {
      // Leon Smoke Bomb Super!
      b.invisibleTimer = cfg.duration || 6.0;
      b.revealTimer = 0;
      this._spawnExplosion(b.x, b.y, 75, '#a29bfe');
      this.floatingTexts.push({
        x: b.x,
        y: b.y - b.radius - 16,
        text: 'INVISIBLE!',
        color: '#a29bfe',
        life: 0.9,
        maxLife: 0.9,
      });
    } else if (cfg.type === 'summon_bear') {
      // Nita summons Bruce the Bear! (Replaces her previous bear if active)
      this.pets = this.pets.filter((p) => p.ownerId !== b.id);
      const dist = aimDist > 40 ? Math.min(cfg.range, aimDist) : 140;
      const bx = Math.max(TILE_SIZE * 1.5, Math.min(this.map.width - TILE_SIZE * 1.5, b.x + Math.cos(angle) * dist));
      const by = Math.max(TILE_SIZE * 1.5, Math.min(this.map.height - TILE_SIZE * 1.5, b.y + Math.sin(angle) * dist));
      const bearHp = Math.round((cfg.bearHp || 4600) * b.statMult);
      this.pets.push({
        id: uid(),
        type: 'bear',
        name: 'BRUCE',
        ownerId: b.id,
        team: b.team,
        x: bx,
        y: by,
        vx: 0,
        vy: 0,
        angle,
        radius: 22,
        hp: bearHp,
        maxHp: bearHp,
        speed: 195,
        damage: Math.round((cfg.bearDamage || 480) * this.getDamageMultiplier(b)),
        attackCooldown: 0.3,
        hitFlash: 0,
      });
      this._spawnExplosion(bx, by, 68, '#d35400');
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
    } else if (cfg.type === 'leap' || cfg.type === 'leap_bombs' || cfg.type === 'leap_daggers') {
      const dist = aimDist > 40 ? Math.min(cfg.range, aimDist) : cfg.range * 0.85;
      const tx = Math.max(TILE_SIZE * 1.5, Math.min(this.map.width - TILE_SIZE * 1.5, b.x + Math.cos(angle) * dist));
      const ty = Math.max(TILE_SIZE * 1.5, Math.min(this.map.height - TILE_SIZE * 1.5, b.y + Math.sin(angle) * dist));

      if (cfg.type === 'leap_bombs') {
        for (let i = 0; i < (cfg.bombCount || 4); i++) {
          const ba = (i / (cfg.bombCount || 4)) * Math.PI * 2;
          this._spawnLobbed(
            b,
            b.x + Math.cos(ba) * 36,
            b.y + Math.sin(ba) * 36,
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
      } else if (cfg.type === 'leap_daggers') {
        // Crow takeoff ring of poison daggers!
        this._fireCrowDaggerRing(b, cfg);
      }

      b.leapState = {
        startX: b.x,
        startY: b.y,
        targetX: tx,
        targetY: ty,
        t: 0,
        duration: 0.48,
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

  _fireCrowDaggerRing(b, cfg) {
    const cnt = cfg.daggerCount || 10;
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * Math.PI * 2;
      this._spawnProjectile(
        b,
        a,
        {
          speed: 860,
          damage: cfg.damage || 380,
          poisonDamage: cfg.poisonDamage || 130,
          poisonTicks: 4,
          range: 280,
          projectileRadius: 6,
          projectileColor: '#7bed9f',
          superChargePerHit: cfg.superChargePerHit || 0.06,
        },
        true
      );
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
          // El Primo Star Power: El Fuego burn!
          if (b.def.starPower?.effect === 'super_burn') {
            this._applyPoison(other, 300, 4, b, false);
          }
        }
      }
      for (const crate of this.crates) {
        if (crate.hp > 0 && distance(b, crate) <= superDef.aoeRadius + crate.radius) {
          this._damageCrate(crate, dmg, b);
        }
      }
      if (this.safes) {
        const enemySafe = this.safes[b.team === 0 ? 1 : 0];
        if (enemySafe && enemySafe.hp > 0 && distance(b, enemySafe) <= superDef.aoeRadius + enemySafe.radius) {
          this._damageSafe(enemySafe, dmg, b);
        }
      }
      this._spawnExplosion(b.x, b.y, superDef.aoeRadius, '#ff9f43');
      this.pushEvent('explosion', { isPlayer: b.isPlayer });
    } else if (superDef.type === 'leap_daggers') {
      // Crow landing ring of poison daggers!
      this._fireCrowDaggerRing(b, superDef);
      this._spawnExplosion(b.x, b.y, 70, '#2ecc71');
      this.pushEvent('explosion', { isPlayer: b.isPlayer });
    }
  }

  _updatePets(dt) {
    for (let i = this.pets.length - 1; i >= 0; i--) {
      const pet = this.pets[i];
      if (pet.hp <= 0) {
        this._spawnExplosion(pet.x, pet.y, 44, '#a0522d');
        this.pets.splice(i, 1);
        continue;
      }
      if (pet.hitFlash > 0) pet.hitFlash = Math.max(0, pet.hitFlash - dt);
      if (pet.attackCooldown > 0) pet.attackCooldown = Math.max(0, pet.attackCooldown - dt);

      // Find nearest enemy brawler or enemy Heist safe
      let target = null;
      let bestDist = Infinity;
      for (const other of this.brawlers) {
        if (!other.alive || other.team === pet.team) continue;
        const d = distance(pet, other);
        if (d < bestDist) {
          bestDist = d;
          target = other;
        }
      }
      if (!target && this.safes) {
        const es = this.safes[pet.team === 0 ? 1 : 0];
        if (es && es.hp > 0) {
          target = es;
          bestDist = distance(pet, es);
        }
      }

      if (target) {
        const dx = target.x - pet.x;
        const dy = target.y - pet.y;
        const d = Math.hypot(dx, dy) || 1;
        pet.angle = Math.atan2(dy, dx);
        if (d > pet.radius + target.radius + 10) {
          pet.vx = (dx / d) * pet.speed;
          pet.vy = (dy / d) * pet.speed;
          pet.x += pet.vx * dt;
          pet.y += pet.vy * dt;
          resolveCircleMapCollision(this.map, pet);
        } else {
          pet.vx = 0;
          pet.vy = 0;
          if (pet.attackCooldown <= 0) {
            pet.attackCooldown = 0.65;
            const owner = this.brawlers.find((x) => x.id === pet.ownerId) || null;
            if (target.brawlerId) {
              this.damageBrawler(target, pet.damage, owner, { superCharge: 0.08 });
            } else {
              this._damageSafe(target, pet.damage, owner);
            }
            // Nita Star Power: Bear With Me heals Nita
            if (owner && owner.alive && owner.def.starPower?.effect === 'bear_heal') {
              this.healBrawler(owner, 600);
            }
          }
        }
      }
    }
  }

  _spawnProjectile(owner, angle, cfg, isSuper, volleyId = null) {
    const mult = this.getDamageMultiplier(owner);
    // Piper Star Power: Ambush (+700 bonus dmg from bush!)
    const ambushBonus =
      !isSuper && owner.def.starPower?.effect === 'bush_bonus_damage' && isEntityInBush(this.map, owner) ? 700 : 0;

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
      damage: Math.round(cfg.damage * mult) + ambushBonus,
      minDamage: cfg.minDamage ? Math.round(cfg.minDamage * mult) : null,
      reverseSniper: Boolean(cfg.reverseSniper),
      range: cfg.range,
      traveled: 0,
      isSuper,
      breaksWalls: Boolean(cfg.breaksWalls),
      piercing: Boolean(cfg.piercing),
      knockback: cfg.knockback || 0,
      applySlow: cfg.applySlow || (isSuper && owner.def.starPower?.effect === 'super_slow' ? 3.5 : 0),
      poisonDamage: cfg.poisonDamage ? Math.round(cfg.poisonDamage * mult) : 0,
      poisonTicks: cfg.poisonTicks || 0,
      poisonWeaken: owner.def.starPower?.effect === 'poison_weaken',
      lifestealRatio: cfg.lifestealRatio || 0,
      healsAllies: !isSuper && owner.def.starPower?.effect === 'attack_heals_allies' ? 700 : 0,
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

  _applyPoison(target, dmgPerTick, ticks, source, weaken = false) {
    target.poisonDamage = Math.max(target.poisonDamage, dmgPerTick);
    target.poisonTicks = Math.max(target.poisonTicks, ticks);
    target.poisonTickTimer = Math.min(target.poisonTickTimer || 1.0, 1.0);
    target.poisonSourceId = source ? source.id : null;
    target.poisonWeaken = target.poisonWeaken || weaken;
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

      const tile = getTileAt(this.map, p.x, p.y);
      if (isSolidForProjectile(tile)) {
        if (p.breaksWalls && tile === '#') {
          const broken = destroyWallsInRadius(this.map, p.x, p.y, p.radius + 14);
          for (const t of broken) this._spawnWallDebris(t.x, t.y);
        }
        remove = true;
      }

      if (p.traveled >= p.range) {
        remove = true;
      }

      const owner = this.brawlers.find((b) => b.id === p.ownerId);

      // Poco Da Capo! ally healing
      if (!remove && p.healsAllies > 0) {
        for (const ally of this.brawlers) {
          if (!ally.alive || ally.id === p.ownerId || ally.team !== p.team) continue;
          const allyKey = `heal_${ally.id}`;
          if (p.hitIds.has(allyKey)) continue;
          if (distance(p, ally) <= p.radius + ally.radius) {
            p.hitIds.add(allyKey);
            this.healBrawler(ally, p.healsAllies);
          }
        }
      }

      // Enemy Brawler hits
      if (!remove) {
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

            let dmg = p.damage;
            if (p.minDamage !== null) {
              const ratio = Math.min(1, p.traveled / p.range);
              if (p.reverseSniper) {
                // Leon blades deal MAX damage close-up and less at long range
                dmg = Math.round(p.damage - (p.damage - p.minDamage) * ratio);
              } else {
                // Piper deals MAX damage at long range
                dmg = Math.round(p.minDamage + (p.damage - p.minDamage) * ratio);
              }
            }

            this.damageBrawler(target, dmg, owner, {
              knockback: p.knockback,
              angle: p.angle,
              superCharge: p.superChargePerHit,
            });

            if (p.applySlow > 0) {
              target.slowFactor = Math.min(target.slowFactor, 0.55);
              target.slowTimer = Math.max(target.slowTimer, p.applySlow);
            }
            if (p.poisonTicks > 0) {
              this._applyPoison(target, p.poisonDamage, p.poisonTicks, owner, p.poisonWeaken);
            }
            if (p.lifestealRatio > 0 && owner && owner.alive) {
              this.healBrawler(owner, Math.round(dmg * p.lifestealRatio));
            }

            if (!p.piercing) {
              remove = true;
              break;
            }
          }
        }
      }

      // Pet hits (e.g. Bruce the Bear)
      if (!remove) {
        for (const pet of this.pets) {
          if (pet.hp <= 0 || pet.team === p.team || p.hitIds.has(`pet_${pet.id}`)) continue;
          if (distance(p, pet) <= p.radius + pet.radius) {
            p.hitIds.add(`pet_${pet.id}`);
            pet.hp = Math.max(0, pet.hp - p.damage);
            pet.hitFlash = 0.12;
            if (!p.piercing) {
              remove = true;
              break;
            }
          }
        }
      }

      // Heist Safe hits
      if (!remove && this.safes) {
        const enemySafe = this.safes[p.team === 0 ? 1 : 0];
        if (enemySafe && enemySafe.hp > 0 && !p.hitIds.has(`safe_${enemySafe.id}`)) {
          if (distance(p, enemySafe) <= p.radius + enemySafe.radius) {
            p.hitIds.add(`safe_${enemySafe.id}`);
            this._damageSafe(enemySafe, p.damage, owner);
            if (!p.piercing) remove = true;
          }
        }
      }

      // Showdown Crate hits
      if (!remove) {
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
              reverseSniper: false,
              range: p.splitRange,
              traveled: 0,
              isSuper: false,
              breaksWalls: false,
              piercing: false,
              knockback: 0,
              applySlow: 0,
              poisonDamage: 0,
              poisonTicks: 0,
              poisonWeaken: false,
              lifestealRatio: 0,
              healsAllies: 0,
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
        if (this.safes) {
          const enemySafe = this.safes[l.team === 0 ? 1 : 0];
          if (
            enemySafe &&
            enemySafe.hp > 0 &&
            distance({ x: l.targetX, y: l.targetY }, enemySafe) <= l.cfg.aoeRadius + enemySafe.radius
          ) {
            this._damageSafe(enemySafe, dmg, owner);
          }
        }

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
            isSuperPuddle: l.isSuper,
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

        // Spike Star Power: Fertilize (heals 800 HP/s inside own Super!)
        if (
          owner &&
          owner.alive &&
          pd.isSuperPuddle &&
          owner.def.starPower?.effect === 'super_self_heal' &&
          distance(pd, owner) <= pd.radius + owner.radius
        ) {
          this.healBrawler(owner, 800);
        }

        for (const target of this.brawlers) {
          if (!target.alive || target.team === pd.team) continue;
          if (distance(pd, target) <= pd.radius + target.radius * 0.5) {
            this.damageBrawler(target, pd.damage, owner, { superCharge: pd.superChargePerHit * 0.6 });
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

    // Damage reduction shields (Crow Gadget / Hypercharge 25% shield)
    let shieldFactor = 1.0;
    if (target.shieldTimer > 0) shieldFactor *= 1 - target.shieldRatio;
    if (target.hyperchargeTimer > 0) shieldFactor *= 0.75;

    const dmg = Math.max(1, Math.round(amount * shieldFactor));
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 0.14;
    target.outOfCombatTimer = 0;
    if (!opts.isDot) target.revealTimer = 1.5;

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
        // Charge Hypercharge at ~45% of Super charge rate (when not active)
        if (attacker.hyperchargeTimer <= 0) {
          const prevHyper = attacker.hypercharge;
          attacker.hypercharge = Math.min(1, attacker.hypercharge + opts.superCharge * 0.45);
          if (prevHyper < 1 && attacker.hypercharge >= 1 && attacker.isPlayer) {
            this.pushEvent('hyper_ready');
          }
        }
      }
    }

    this.floatingTexts.push({
      x: target.x + (this._rand() - 0.5) * 18,
      y: target.y - target.radius - 8,
      text: `-${dmg}`,
      color: opts.isDot ? '#7bed9f' : target.isPlayer ? '#ff4757' : '#ffffff',
      life: 0.72,
      maxLife: 0.72,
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

  _damageSafe(safe, amount, attacker) {
    if (safe.hp <= 0) return;
    const dmg = Math.max(1, Math.round(amount));
    safe.hp = Math.max(0, safe.hp - dmg);
    safe.hitFlash = 0.14;
    if (attacker) {
      attacker.damageDealt += dmg;
      attacker.superCharge = Math.min(1, attacker.superCharge + 0.05);
    }
    this.floatingTexts.push({
      x: safe.x + (this._rand() - 0.5) * 24,
      y: safe.y - safe.radius - 10,
      text: `-${dmg}`,
      color: '#ffe066',
      life: 0.7,
      maxLife: 0.7,
    });
    if (attacker?.isPlayer) this.pushEvent('hit', { isPlayerHit: false });

    if (safe.hp <= 0) {
      this._spawnExplosion(safe.x, safe.y, 110, '#ffd32a');
      this.status = 'ended';
      this.winnerTeam = safe.team === 1 ? 0 : 1;
      this.endReason = this.winnerTeam === 0 ? 'SAFE DESTROYED!' : 'DEFEAT!';
      this.pushEvent('goal', { scoringTeam: this.winnerTeam });
    }
  }

  _killBrawler(victim, killer) {
    victim.alive = false;
    victim.deaths += 1;
    victim.respawnTimer = 4.0;
    victim.leapState = null;
    victim.chargeState = null;
    victim.dashState = null;
    victim.burstQueue = [];
    victim.poisonTicks = 0;
    victim.invisibleTimer = 0;

    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
      // Mortis Star Power: Creepy Harvest (+1800 HP on elimination)
      if (killer.alive && killer.def.starPower?.effect === 'heal_on_kill') {
        this.healBrawler(killer, 1800);
      }
      // Bots occasionally celebrate with an Emote Pin!
      if (!killer.isPlayer && this._rand() < 0.35) {
        this.triggerPin(killer, BOT_PINS[Math.floor(this._rand() * BOT_PINS.length)]);
      }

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

    if (this.mode.id === 'brawl_ball' && victim.hasBall && this.ball) {
      victim.hasBall = false;
      this.ball.carrierId = null;
      this.ball.x = victim.x;
      this.ball.y = victim.y;
      this.ball.vx = (this._rand() - 0.5) * 120;
      this.ball.vy = (this._rand() - 0.5) * 120;
    }

    if (this.mode.id === 'bounty' && killer && killer.team !== victim.team) {
      this.scores[killer.team] = (this.scores[killer.team] || 0) + victim.bountyStars;
      killer.bountyStars = Math.min(7, killer.bountyStars + 1);
      victim.bountyStars = 2;
    }

    // Knockout round elimination check!
    if (this.mode.id === 'knockout') {
      const blueAlive = this.brawlers.filter((b) => b.team === 0 && b.alive).length;
      const redAlive = this.brawlers.filter((b) => b.team === 1 && b.alive).length;
      if (blueAlive === 0 || redAlive === 0) {
        const roundWinner = blueAlive > 0 ? 0 : 1;
        this._finishKnockoutRound(roundWinner);
      }
    }
  }

  _finishKnockoutRound(roundWinner) {
    this.scores[roundWinner] = (this.scores[roundWinner] || 0) + 1;
    this.goalBannerText = roundWinner === 0 ? `ROUND ${this.roundNumber} WON!` : `ROUND ${this.roundNumber} LOST!`;
    this.pushEvent('goal', { scoringTeam: roundWinner });

    if (this.scores[roundWinner] >= 2) {
      this.status = 'ended';
      this.winnerTeam = roundWinner;
      this.endReason = roundWinner === 0 ? 'KNOCKOUT VICTORY!' : 'DEFEAT!';
    } else {
      this.roundNumber += 1;
      this.goalPauseTimer = 2.0;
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
    b.poisonTicks = 0;
    b.invisibleTimer = 0;
    b.stunTimer = 0;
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
    } else if (this.mode.isSolo || this.mode.id === 'knockout') {
      const startDelay = this.mode.id === 'knockout' ? 22 : 12;
      const clock = this.mode.id === 'knockout' ? this.roundTime : this.time;
      if (clock > startDelay) {
        this.poisonInset = Math.min(Math.floor(this.map.cols / 2) - 2, (clock - startDelay) * 0.16);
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

      const prevX = ball.x;
      const prevY = ball.y;
      const hit = resolveCircleMapCollision(this.map, ball, true);
      if (hit) {
        if (Math.abs(ball.x - prevX) > 0.1) ball.vx *= -0.7;
        if (Math.abs(ball.y - prevY) > 0.1) ball.vy *= -0.7;
      }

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

    const tile = getTileAt(this.map, ball.x, ball.y);
    if (tile === '1') {
      this._scoreGoal(1);
    } else if (tile === '2') {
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

  _resetAfterPause() {
    this.goalBannerText = '';
    for (const b of this.brawlers) {
      this._respawnBrawler(b);
    }
    this.projectiles = [];
    this.lobbed = [];
    this.puddles = [];
    this.pets = [];

    if (this.mode.id === 'knockout') {
      this.roundTime = 0;
      this.poisonInset = 0;
      this.timeRemaining = this.mode.matchDuration;
    }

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
    if (this.mode.id === 'knockout') {
      const blueAlive = this.brawlers.filter((b) => b.team === 0 && b.alive).length;
      const redAlive = this.brawlers.filter((b) => b.team === 1 && b.alive).length;
      const roundWinner = blueAlive >= redAlive ? 0 : 1;
      this._finishKnockoutRound(roundWinner);
      return;
    }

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
    } else if (this.mode.id === 'heist' && this.safes) {
      if (this.safes[0].hp > this.safes[1].hp) {
        this.winnerTeam = 0;
        this.endReason = 'VICTORY!';
      } else if (this.safes[1].hp > this.safes[0].hp) {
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
      const coinReward = Math.max(25, 130 - (this.playerRank - 1) * 10);
      const ppReward = Math.max(10, 45 - (this.playerRank - 1) * 4);
      return { victory, trophyDelta, coinReward, ppReward, rank: this.playerRank };
    }
    if (this.winnerTeam === 0) {
      return { victory: true, trophyDelta: 8, coinReward: 95, ppReward: 35 };
    }
    if (this.winnerTeam === 'draw') {
      return { victory: false, trophyDelta: 0, coinReward: 45, ppReward: 20 };
    }
    return { victory: false, trophyDelta: -4, coinReward: 35, ppReward: 15 };
  }

  _computeBotAI(b, dt) {
    b.ai.strafeTimer -= dt;
    if (b.ai.strafeTimer <= 0) {
      b.ai.strafeDir *= -1;
      b.ai.strafeTimer = 1.0 + this._rand() * 1.5;
    }
    b.ai.shootCooldown = Math.max(0, b.ai.shootCooldown - dt);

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
    let gadget = false;
    let hypercharge = false;
    let aimAngle = b.angle;
    let aimDist = 0;

    if (b.hypercharge >= 1 && nearestEnemy && nearestEnemyDist < 360) {
      hypercharge = true;
    }
    if (b.gadgetCharges > 0 && b.gadgetCooldown <= 0 && b.hp < b.maxHp * 0.5 && nearestEnemy) {
      gadget = true;
    }

    const safeMin = (this.poisonInset + 2.5) * TILE_SIZE;
    const inPoisonDanger =
      (this.mode.isSolo || this.mode.id === 'knockout') &&
      this.poisonInset > 0 &&
      (b.x < safeMin || b.x > this.map.width - safeMin || b.y < safeMin || b.y > this.map.height - safeMin);

    if (inPoisonDanger) {
      targetX = this.map.width / 2;
      targetY = this.map.height / 2;
    } else if (this.mode.id === 'heist' && this.safes) {
      const enemySafe = this.safes[b.team === 0 ? 1 : 0];
      if (enemySafe && enemySafe.hp > 0) {
        const dSafe = distance(b, enemySafe);
        if (!nearestEnemy || dSafe < nearestEnemyDist + 100) {
          targetX = enemySafe.x;
          targetY = enemySafe.y;
          if (dSafe <= b.def.attack.range * 0.95 && b.ai.shootCooldown <= 0) {
            aimAngle = Math.atan2(enemySafe.y - b.y, enemySafe.x - b.x);
            aimDist = dSafe;
            attack = true;
            b.ai.shootCooldown = 0.45;
          }
        } else {
          targetX = nearestEnemy.x;
          targetY = nearestEnemy.y;
        }
      }
    } else if (this.mode.id === 'brawl_ball' && this.ball) {
      if (b.hasBall) {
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
      let nearestPickup = null;
      let bestPkDist = 360;
      for (const pk of this.pickups) {
        const d = distance(b, pk);
        if (d < bestPkDist) {
          bestPkDist = d;
          nearestPickup = pk;
        }
      }

      if (b.hp < b.maxHp * 0.28 && nearestEnemy) {
        targetX = b.spawnX;
        targetY = b.spawnY;
      } else if (this.mode.id === 'gem_grab' && b.gems >= 6) {
        targetX = b.spawnX;
        targetY = b.spawnY + (b.team === 0 ? TILE_SIZE * 3 : -TILE_SIZE * 3);
      } else if (nearestPickup) {
        targetX = nearestPickup.x;
        targetY = nearestPickup.y;
      } else if (this.mode.isSolo) {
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

      if (nearestEnemyDist < idealRange * 0.75 && b.def.title !== 'Tank' && b.def.title !== 'Assassin') {
        moveX = -toEnemyX * 0.6 + -toEnemyY * b.ai.strafeDir * 0.8;
        moveY = -toEnemyY * 0.6 + toEnemyX * b.ai.strafeDir * 0.8;
      } else if (nearestEnemyDist < b.def.attack.range) {
        moveX = moveX * 0.4 + -toEnemyY * b.ai.strafeDir * 0.7;
        moveY = moveY * 0.4 + toEnemyX * b.ai.strafeDir * 0.7;
      }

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

    return { moveX, moveY, aimAngle, aimDist, attack, superAttack, gadget, hypercharge };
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
      const sp = radius * 1.8 * (0.4 + this._rand() * 0.8);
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
