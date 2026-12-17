import { TILE_SIZE } from '../data/maps.js';
import { isEntityInBush, isEntityVisibleTo } from '../engine/collision.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 0;
    this.camY = 0;
    this.shake = 0;
  }

  triggerShake(amount = 8) {
    this.shake = Math.max(this.shake, amount);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  render(engine, aimInfo = null) {
    const { w, h } = this.resize();
    const ctx = this.ctx;
    const player = engine.player;
    const map = engine.map;
    const theme = engine.mode.theme;

    // Smooth camera follow
    const targetCamX = player.x - w / 2;
    const targetCamY = player.y - h / 2;
    this.camX += (targetCamX - this.camX) * 0.14;
    this.camY += (targetCamY - this.camY) * 0.14;

    // Clamp camera when map is larger than viewport, or center if smaller
    if (map.width > w) {
      this.camX = Math.max(-40, Math.min(map.width - w + 40, this.camX));
    } else {
      this.camX = (map.width - w) / 2;
    }
    if (map.height > h) {
      this.camY = Math.max(-40, Math.min(map.height - h + 40, this.camY));
    } else {
      this.camY = (map.height - h) / 2;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shake > 0.2) {
      shakeX = (Math.random() - 0.5) * this.shake * 2;
      shakeY = (Math.random() - 0.5) * this.shake * 2;
      this.shake *= 0.85;
    } else {
      this.shake = 0;
    }

    // Background fill
    ctx.fillStyle = '#182230';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(-Math.round(this.camX + shakeX), -Math.round(this.camY + shakeY));

    // 1. Ground checkerboard & water & goals
    this._drawGroundAndTiles(ctx, engine, theme);

    // 2. Gem mine
    if (map.gemMine) {
      this._drawGemMine(ctx, map.gemMine.x, map.gemMine.y, engine.time);
    }

    // 3. Puddles (Lobbo / Cacto Super)
    for (const pd of engine.puddles) {
      this._drawPuddle(ctx, pd, engine.time);
    }

    // 4. Aiming reticle under player
    if (player.alive && aimInfo && aimInfo.active) {
      this._drawAimReticle(ctx, player, aimInfo);
    }

    // 5. Pickups (gems, power cubes, bounty star)
    for (const pk of engine.pickups) {
      this._drawPickup(ctx, pk, engine.time);
    }

    // 6. Crates (Showdown)
    for (const crate of engine.crates) {
      if (crate.hp > 0) this._drawCrate(ctx, crate);
    }

    // 7. Walls (extruded 2.5D)
    this._drawWalls(ctx, map, theme);

    // 8. Brawlers (sorted by Y for 2.5D depth)
    const sortedBrawlers = [...engine.brawlers].sort((a, b) => a.y - b.y);
    for (const b of sortedBrawlers) {
      if (!b.alive) continue;
      if (!isEntityVisibleTo(map, player, b)) continue;
      this._drawBrawler(ctx, b, engine, player);
    }

    // 9. Brawl Ball
    if (engine.ball) {
      this._drawBall(ctx, engine.ball);
    }

    // 10. Bushes (drawn semi-transparent over brawlers inside)
    this._drawBushes(ctx, map, theme, player, engine.time);

    // 11. Projectiles & Lobbed projectiles
    for (const p of engine.projectiles) {
      this._drawProjectile(ctx, p);
    }
    for (const l of engine.lobbed) {
      this._drawLobbed(ctx, l);
    }

    // 12. Particles
    for (const pt of engine.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 13. Showdown Poison Cloud
    if (engine.mode.isSolo && engine.poisonInset > 0) {
      this._drawPoisonCloud(ctx, map, engine.poisonInset, engine.time);
    }

    // 14. Floating damage/heal numbers
    for (const ft of engine.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = '900 18px "Lilita One", "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#111';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawGroundAndTiles(ctx, engine, theme) {
    const map = engine.map;
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        const tile = map.tiles[r][c];

        if (tile === 'W') {
          ctx.fillStyle = theme.water;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          // Water shimmer
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          const wave = Math.sin(engine.time * 3 + c + r) * 4;
          ctx.fillRect(x + 8 + wave, y + 14, 18, 4);
          ctx.fillRect(x + 18 - wave, y + 32, 16, 4);
        } else if (tile === '1' || tile === '2') {
          ctx.fillStyle = tile === '1' ? '#2e86de' : '#ee5253';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? theme.groundA : theme.groundB;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // Center field markings for Brawl Ball
    if (engine.mode.id === 'brawl_ball') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(TILE_SIZE, map.height / 2);
      ctx.lineTo(map.width - TILE_SIZE, map.height / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(map.width / 2, map.height / 2, 72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawWalls(ctx, map, theme) {
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const tile = map.tiles[r][c];
        if (tile !== '#' && tile !== 'X') continue;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        // Drop shadow
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(x + 4, y + 8, TILE_SIZE, TILE_SIZE);

        // Front 2.5D side
        ctx.fillStyle = tile === 'X' ? '#3a4654' : theme.wallSide;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        // Top face (raised)
        ctx.fillStyle = tile === 'X' ? '#5c6b7a' : theme.wallTop;
        ctx.fillRect(x + 2, y - 6, TILE_SIZE - 4, TILE_SIZE - 6);

        // Crisp dark border
        ctx.strokeStyle = '#1b1b1b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 1, y - 6, TILE_SIZE - 2, TILE_SIZE + 5);

        // Highlight bevel
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x + 4, y - 4, TILE_SIZE - 8, 5);
      }
    }
  }

  _drawBushes(ctx, map, theme, player, time) {
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        if (map.tiles[r][c] !== 'B') continue;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        const cx = x + TILE_SIZE / 2;
        const cy = y + TILE_SIZE / 2;
        const d = Math.hypot(player.x - cx, player.y - cy);
        const alpha = d < TILE_SIZE * 2.4 ? 0.52 : 0.94;

        ctx.save();
        ctx.globalAlpha = alpha;
        const sway = Math.sin(time * 2.5 + c * 0.7 + r * 0.5) * 1.5;

        ctx.fillStyle = theme.bush;
        ctx.strokeStyle = '#194d24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(x + 2 + sway, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 10);
        ctx.fill();
        ctx.stroke();

        // Leaf tufts
        ctx.fillStyle = theme.bushLight;
        ctx.beginPath();
        ctx.arc(x + 15 + sway, y + 16, 8, 0, Math.PI * 2);
        ctx.arc(x + 33 + sway, y + 18, 9, 0, Math.PI * 2);
        ctx.arc(x + 24 + sway, y + 31, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  _drawGemMine(ctx, x, y, time) {
    ctx.save();
    // Dark pit
    ctx.fillStyle = '#2d1b3d';
    ctx.strokeStyle = '#6c3483';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pulsing purple glow
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.fillStyle = `rgba(224, 86, 253, ${0.35 + pulse * 0.35})`;
    ctx.beginPath();
    ctx.arc(x, y, 16 + pulse * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCrate(ctx, crate) {
    const s = crate.radius * 2;
    const x = crate.x - crate.radius;
    const y = crate.y - crate.radius;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 3, y + 6, s, s);

    ctx.fillStyle = crate.hitFlash > 0 ? '#ffffff' : '#c89b52';
    ctx.strokeStyle = '#2c1e0f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, s, s, 6);
    ctx.fill();
    ctx.stroke();

    // Cross planks + green cube emblem
    ctx.strokeStyle = '#7f5a25';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 5);
    ctx.lineTo(x + s - 5, y + s - 5);
    ctx.moveTo(x + s - 5, y + 5);
    ctx.lineTo(x + 5, y + s - 5);
    ctx.stroke();

    ctx.fillStyle = '#68ff4d';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(crate.x - 7, crate.y - 7, 14, 14, 3);
    ctx.fill();
    ctx.stroke();

    // Crate HP bar
    const ratio = crate.hp / crate.maxHp;
    ctx.fillStyle = '#111';
    ctx.fillRect(x, y - 12, s, 7);
    ctx.fillStyle = '#f1c40f';
    ctx.fillRect(x + 1, y - 11, (s - 2) * ratio, 5);
    ctx.restore();
  }

  _drawPickup(ctx, pk, time) {
    const bobY = Math.sin(pk.bob + time * 2) * 3;
    ctx.save();
    ctx.translate(pk.x, pk.y + bobY);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 12 - bobY, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pk.type === 'gem') {
      ctx.fillStyle = '#e056fd';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(11, -3);
      ctx.lineTo(7, 11);
      ctx.lineTo(-7, 11);
      ctx.lineTo(-11, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8a5ff';
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(5, -2);
      ctx.lineTo(0, 4);
      ctx.lineTo(-5, -2);
      ctx.closePath();
      ctx.fill();
    } else if (pk.type === 'power_cube') {
      ctx.fillStyle = '#2ecc71';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-11, -11, 22, 22, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#b8ff9c';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', 0, 1);
    } else if (pk.type === 'bounty_star') {
      this._drawStarShape(ctx, 0, 0, 5, 14, 7, '#00d2ff', '#111');
    }
    ctx.restore();
  }

  _drawPuddle(ctx, pd, time) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.65, (pd.remaining / pd.duration) * 0.9);
    ctx.fillStyle = pd.color;
    ctx.beginPath();
    ctx.arc(pd.x, pd.y, pd.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pd.team === 0 ? '#54a0ff' : '#ff4757';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(pd.x, pd.y, pd.radius, time, time + Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawAimReticle(ctx, player, aimInfo) {
    const cfg = aimInfo.isSuper ? player.def.superAbility : player.def.attack;
    const angle = aimInfo.angle;
    const range = cfg.range || 300;
    const color = aimInfo.isSuper ? 'rgba(255, 221, 0, 0.36)' : 'rgba(255, 255, 255, 0.28)';
    const stroke = aimInfo.isSuper ? '#ffdd00' : 'rgba(255, 255, 255, 0.72)';

    ctx.save();
    ctx.translate(player.x, player.y);

    if (cfg.type === 'spread' || cfg.type === 'heal_wave') {
      const spread = cfg.spreadAngle || 0.5;
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, range, angle - spread / 2, angle + spread / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (cfg.type === 'lob' || cfg.type === 'lob_barrage' || cfg.type === 'leap' || cfg.type === 'leap_bombs') {
      const dist = Math.min(range, Math.max(50, aimInfo.dist || range * 0.75));
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(tx, ty, cfg.aoeRadius || 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.rotate(angle);
      const halfW = (cfg.projectileRadius || 8) + 8;
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(0, -halfW, range, halfW * 2, halfW);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawBrawler(ctx, b, engine, player) {
    const isAlly = b.team === player.team;
    const inBush = isEntityInBush(engine.map, b);

    // Leap vertical arc offset
    let jumpOffset = 0;
    if (b.leapState) {
      const p = b.leapState.t / b.leapState.duration;
      jumpOffset = Math.sin(p * Math.PI) * 75;
    }

    ctx.save();
    if (inBush && isAlly) {
      ctx.globalAlpha = 0.7;
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + b.radius * 0.65, b.radius * 0.95, b.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Team Ring under brawler (authentic Brawl Stars!)
    if (!b.leapState) {
      const ringColor = b.isPlayer ? '#45aaf2' : isAlly ? '#2ecc71' : '#ff4757';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = b.isPlayer ? 4 : 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y + 4, b.radius + 5, 0, Math.PI * 2);
      ctx.stroke();

      // Glowing yellow Super Ready ring!
      if (b.superCharge >= 1) {
        const pulse = 3 + Math.sin(engine.time * 10) * 2;
        ctx.strokeStyle = '#ffdd00';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y + 4, b.radius + 9 + pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Invulnerability bubble
    if (b.invulnTimer > 0) {
      ctx.fillStyle = 'rgba(130, 204, 221, 0.35)';
      ctx.strokeStyle = '#82ccdd';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y - jumpOffset, b.radius + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Draw chunky stylized character body
    drawBrawlerSprite(ctx, b.x, b.y - jumpOffset, b.radius, b.angle, b.def, b.hitFlash > 0);

    // Nameplate, HP bar, Ammo bar (if player)
    const barY = b.y - b.radius - 26 - jumpOffset;
    const barW = 48;

    // Name
    ctx.font = '800 11px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111';
    ctx.strokeText(b.name, b.x, barY - 5);
    ctx.fillStyle = b.isPlayer ? '#ffe135' : isAlly ? '#a2ff96' : '#ff9f9f';
    ctx.fillText(b.name, b.x, barY - 5);

    // HP Bar
    const hpRatio = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.roundRect(b.x - barW / 2 - 1, barY, barW + 2, 10, 4);
    ctx.fill();
    ctx.fillStyle = b.isPlayer ? '#2ecc71' : isAlly ? '#26de81' : '#ff4757';
    ctx.beginPath();
    ctx.roundRect(b.x - barW / 2, barY + 1, barW * hpRatio, 8, 3);
    ctx.fill();

    // HP numeric text
    ctx.font = '900 9px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeText(`${b.hp}`, b.x, barY + 8);
    ctx.fillText(`${b.hp}`, b.x, barY + 8);

    // 3-Slot Orange Ammo Bar under HP (for player)
    if (b.isPlayer) {
      const slotW = (barW - 4) / 3;
      for (let s = 0; s < 3; s++) {
        const sx = b.x - barW / 2 + s * (slotW + 2);
        const sy = barY + 12;
        const fill = Math.max(0, Math.min(1, b.ammo - s));
        ctx.fillStyle = '#111';
        ctx.fillRect(sx - 0.5, sy - 0.5, slotW + 1, 6);
        ctx.fillStyle = fill >= 1 ? '#ff9f1a' : '#b86b00';
        ctx.fillRect(sx, sy, slotW * fill, 5);
      }
    }

    // Mode item badges above head
    if (b.gems > 0) {
      ctx.font = '900 13px sans-serif';
      ctx.fillStyle = '#e056fd';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      const txt = `💎 ${b.gems}`;
      ctx.strokeText(txt, b.x, barY - 19);
      ctx.fillText(txt, b.x, barY - 19);
    } else if (b.powerCubes > 0) {
      ctx.font = '900 13px sans-serif';
      ctx.fillStyle = '#68ff4d';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      const txt = `⚡ ${b.powerCubes}`;
      ctx.strokeText(txt, b.x, barY - 19);
      ctx.fillText(txt, b.x, barY - 19);
    } else if (engine.mode.id === 'bounty') {
      ctx.font = '900 13px sans-serif';
      ctx.fillStyle = '#fbc531';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      const txt = `⭐ ${b.bountyStars}`;
      ctx.strokeText(txt, b.x, barY - 19);
      ctx.fillText(txt, b.x, barY - 19);
    }

    ctx.restore();
  }

  _drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.isSuper ? '#ff5722' : '#111';
    ctx.lineWidth = p.isSuper ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.4, p.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner bright core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.radius * 0.25, 0, p.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawLobbed(ctx, l) {
    const p = Math.min(1, l.t / l.duration);
    const arcY = Math.sin(p * Math.PI) * 90;

    ctx.save();
    // Landing ring indicator
    ctx.strokeStyle = l.team === 0 ? 'rgba(84,160,255,0.6)' : 'rgba(255,71,87,0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(l.targetX, l.targetY, l.cfg.aoeRadius || 60, 0, Math.PI * 2);
    ctx.stroke();

    // Shadow on ground
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(l.x, l.y, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flying bottle/bomb
    ctx.fillStyle = l.cfg.projectileColor || '#2ecc71';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(l.x, l.y - arcY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawBall(ctx, ball) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 8, ball.radius, ball.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (ball.superKicked) {
      ctx.fillStyle = 'rgba(255, 221, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius + 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pentagon pattern
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawPoisonCloud(ctx, map, inset, time) {
    const px = (inset + 1) * TILE_SIZE;
    const py = (inset + 1) * TILE_SIZE;
    const pw = map.width - px * 2;
    const ph = map.height - py * 2;

    ctx.save();
    ctx.fillStyle = `rgba(38, 222, 129, ${0.38 + Math.sin(time * 3) * 0.06})`;
    // Top, Bottom, Left, Right strips
    ctx.fillRect(0, 0, map.width, Math.max(0, py));
    ctx.fillRect(0, py + Math.max(0, ph), map.width, map.height);
    ctx.fillRect(0, py, Math.max(0, px), Math.max(0, ph));
    ctx.fillRect(px + Math.max(0, pw), py, map.width, Math.max(0, ph));

    ctx.strokeStyle = '#20bf6b';
    ctx.lineWidth = 4;
    ctx.strokeRect(px, py, Math.max(0, pw), Math.max(0, ph));
    ctx.restore();
  }

  _drawStarShape(ctx, cx, cy, spikes, outerR, innerR, fill, stroke) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

/**
 * Reusable stylized chunky Brawler sprite used in both live gameplay and the Lobby podium!
 */
export function drawBrawlerSprite(ctx, x, y, radius, angle, def, hitFlash = false) {
  ctx.save();
  ctx.translate(x, y);

  // Weapon pointing toward aim angle
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = hitFlash ? '#fff' : def.colors.secondary;
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(radius * 0.35, -6, radius * 0.95, 12, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Body / Shoulders
  ctx.fillStyle = hitFlash ? '#ffffff' : def.colors.primary;
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head / Face
  ctx.fillStyle = hitFlash ? '#ffffff' : def.colors.skin;
  ctx.beginPath();
  ctx.arc(0, -3, radius * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair / Hat / Signature Top
  ctx.fillStyle = hitFlash ? '#ffffff' : def.colors.hair;
  ctx.beginPath();
  ctx.arc(0, -7, radius * 0.62, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Expressive Eyes looking slightly toward aim
  const ex = Math.cos(angle) * 3;
  const ey = Math.sin(angle) * 2;
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(-4.5 + ex, -2 + ey, 2.7, 0, Math.PI * 2);
  ctx.arc(4.5 + ex, -2 + ey, 2.7, 0, Math.PI * 2);
  ctx.fill();

  // Eye shine
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-5.3 + ex, -3 + ey, 1.1, 0, Math.PI * 2);
  ctx.arc(3.7 + ex, -3 + ey, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Accent emblem (e.g. Cacto flower, Shella bandana, El Temo mask stripe)
  ctx.fillStyle = def.colors.accent;
  ctx.beginPath();
  ctx.arc(0, -radius * 0.65, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders animated Brawler showcase on the Lobby podium canvas.
 */
export function drawLobbyShowcase(canvas, brawlerDef, time) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.54;
  const bob = Math.sin(time * 3.2) * 5;

  // Glowing Brawl Podium
  const grad = ctx.createRadialGradient(cx, cy + 52, 10, cx, cy + 52, 95);
  grad.addColorStop(0, 'rgba(255, 225, 53, 0.55)');
  grad.addColorStop(1, 'rgba(255, 225, 53, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 52, 95, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e3799';
  ctx.strokeStyle = '#0c2461';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 56, 76, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4a69bd';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 50, 68, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  // Character shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 48, 36 - bob * 0.4, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Giant animated character
  const aimWave = Math.sin(time * 1.4) * 0.35 + Math.PI * 0.15;
  drawBrawlerSprite(ctx, cx, cy + bob, 44, aimWave, brawlerDef, false);
}
