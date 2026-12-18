import './styles.css';
import { BRAWLERS, getBrawlerById, getScaledStats, RARITIES } from './data/brawlers.js';
import { GAME_MODES, getModeById } from './data/maps.js';
import { GameEngine } from './engine/gameEngine.js';
import {
  getUpgradeCost,
  loadProfile,
  openTemuDrop,
  recordMatchResult,
  saveProfile,
  unlockBrawler,
  upgradeBrawler,
} from './engine/storage.js';
import { drawLobbyShowcase, GameRenderer } from './render/renderer.js';
import { LobbyShowcase3D } from './render/lobbyShowcase3d.js';
import { GameRenderer3D } from './render/renderer3d.js';
import { sound } from './audio/sound.js';
import { DISPLAY_VERSION } from './version.js';

// ===== STATE =====
const profile = loadProfile();
sound.setEnabled(profile.soundEnabled);

let engine = null;
let renderer = null;
let animFrameId = null;
let lastTimestamp = 0;
let lobbyAnimTime = 0;
let matchEndedHandled = false;

// Input state
const keys = new Set();
const mouse = {
  screenX: 0,
  screenY: 0,
  down: false,
  rightDown: false,
  aimSuperMode: false,
  moved: false,
};
let pendingAutoAim = false;
let pendingSuperClick = false;
const touchMove = { active: false, id: null, dx: 0, dy: 0 };

// ===== DOM ELEMENTS =====
const el = (id) => document.getElementById(id);

const lobbyScreen = el('lobby-screen');
const gameScreen = el('game-screen');
const gameCanvas = el('game-canvas');
const hudOverlayCanvas = el('hud-overlay-canvas');
const lobbyShowcaseCanvas = el('lobby-showcase-canvas');
const lobbyShowcase3D = new LobbyShowcase3D(lobbyShowcaseCanvas);

// Inject visible version everywhere
function renderVersionBadges() {
  el('lobby-version-badge').textContent = DISPLAY_VERSION;
  el('footer-version-text').textContent = `Temu Stars ${DISPLAY_VERSION}`;
  el('hud-version-tag').textContent = DISPLAY_VERSION;
}

// ===== LOBBY UI =====
function updateLobbyUI() {
  const brawler = getBrawlerById(profile.selectedBrawlerId);
  const bState = profile.brawlers[brawler.id];
  const rarity = RARITIES[brawler.rarity] || RARITIES.starting;
  const mode = getModeById(profile.selectedModeId);

  el('player-name').textContent = profile.playerName;
  el('total-trophies').textContent = profile.trophies;
  el('coins-count').textContent = profile.coins;
  el('gems-count').textContent = profile.gems;
  el('modal-coins-count').textContent = profile.coins;
  el('sound-toggle-btn').textContent = profile.soundEnabled ? '🔊' : '🔇';

  const unlockedCount = Object.values(profile.brawlers).filter((b) => b.unlocked).length;
  el('brawler-count-badge').textContent = `${unlockedCount}/${BRAWLERS.length}`;

  const rarityEl = el('selected-rarity');
  rarityEl.textContent = rarity.label;
  rarityEl.style.background = rarity.bg;
  rarityEl.style.color = '#fff';

  el('selected-brawler-name').textContent = brawler.name;
  el('selected-power').textContent = `⚡ POWER ${bState.powerLevel}`;
  el('selected-brawler-trophies').textContent = `🏆 ${bState.trophies}`;
  el('selected-attack-name').textContent = brawler.attack.name;
  el('selected-super-name').textContent = brawler.superAbility.name;

  const modeBtn = el('mode-selector-btn');
  modeBtn.style.background = `linear-gradient(180deg, ${mode.accent}, ${mode.color})`;
  el('mode-icon').textContent = mode.icon;
  el('mode-name').textContent = mode.name;
  el('mode-subtitle').textContent = mode.subtitle;
}

function renderBrawlersModal() {
  const grid = el('brawlers-grid');
  grid.innerHTML = '';
  el('modal-coins-count').textContent = profile.coins;

  for (const b of BRAWLERS) {
    const state = profile.brawlers[b.id];
    const rarity = RARITIES[b.rarity] || RARITIES.starting;
    const stats = getScaledStats(b, state.powerLevel);
    const isSelected = profile.selectedBrawlerId === b.id;

    const card = document.createElement('div');
    card.className = `brawler-card ${isSelected ? 'selected' : ''} ${!state.unlocked ? 'locked' : ''}`;

    const upgradeCost = getUpgradeCost(state.powerLevel);
    const actionsHtml = state.unlocked
      ? `
        <button class="card-btn ${isSelected ? 'btn-selected' : 'btn-select'}" data-select="${b.id}">
          ${isSelected ? 'SELECTED' : 'SELECT'}
        </button>
        ${
          state.powerLevel < 11
            ? `<button class="card-btn btn-upgrade" data-upgrade="${b.id}">UP ${upgradeCost}🪙</button>`
            : `<button class="card-btn btn-selected" disabled>MAX</button>`
        }
      `
      : `
        <button class="card-btn btn-unlock" data-unlock="${b.id}">
          UNLOCK ${b.unlockCost} 🪙
        </button>
      `;

    card.innerHTML = `
      <div class="brawler-card-top">
        <div>
          <div class="brawler-card-name" style="color:${rarity.color}">${b.name}</div>
          <div class="brawler-card-role">${b.title} • ${rarity.label}</div>
        </div>
        <span class="stat-pill power-pill">⚡${state.powerLevel}</span>
      </div>
      <div class="brawler-card-desc">${b.description}</div>
      <div class="brawler-card-stats">
        <span>❤️ ${stats.maxHp}</span>
        <span>⚔️ ${stats.attackDamage}</span>
        <span>🏆 ${state.trophies}</span>
      </div>
      <div class="brawler-card-actions">${actionsHtml}</div>
    `;
    grid.appendChild(card);
  }

  grid.querySelectorAll('[data-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playClick();
      profile.selectedBrawlerId = btn.dataset.select;
      saveProfile(profile);
      updateLobbyUI();
      renderBrawlersModal();
    });
  });

  grid.querySelectorAll('[data-upgrade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = upgradeBrawler(profile, btn.dataset.upgrade);
      if (res.ok) {
        sound.playSuperReady();
        saveProfile(profile);
        updateLobbyUI();
        renderBrawlersModal();
      } else {
        sound.playHit();
      }
    });
  });

  grid.querySelectorAll('[data-unlock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = unlockBrawler(profile, btn.dataset.unlock);
      if (res.ok) {
        sound.playVictory();
        profile.selectedBrawlerId = btn.dataset.unlock;
        saveProfile(profile);
        updateLobbyUI();
        renderBrawlersModal();
      } else {
        sound.playHit();
      }
    });
  });
}

function renderModesModal() {
  const grid = el('modes-grid');
  grid.innerHTML = '';

  for (const m of GAME_MODES) {
    const btn = document.createElement('button');
    btn.className = `mode-option-card ${profile.selectedModeId === m.id ? 'active-mode' : ''}`;
    btn.style.background = `linear-gradient(180deg, ${m.accent}, ${m.color})`;
    btn.innerHTML = `
      <div class="mode-option-head">
        <span>${m.icon}</span>
        <span>${m.name}</span>
      </div>
      <div style="font-size:12px;font-weight:700;opacity:0.9">${m.subtitle}</div>
      <div class="mode-option-desc">${m.description}</div>
    `;
    btn.addEventListener('click', () => {
      sound.playClick();
      profile.selectedModeId = m.id;
      saveProfile(profile);
      updateLobbyUI();
      closeModal('modes-modal');
    });
    grid.appendChild(btn);
  }
}

function openModal(id) {
  el(id).classList.remove('hidden');
}

function closeModal(id) {
  el(id).classList.add('hidden');
}

// ===== MATCH LIFECYCLE =====
function startMatch() {
  sound.playClick();
  if (renderer && typeof renderer.dispose === 'function') {
    renderer.dispose();
  }
  const bState = profile.brawlers[profile.selectedBrawlerId];
  engine = new GameEngine({
    modeId: profile.selectedModeId,
    playerBrawlerId: profile.selectedBrawlerId,
    playerPowerLevel: bState ? bState.powerLevel : 1,
    playerName: profile.playerName,
  });
  try {
    renderer = new GameRenderer3D(gameCanvas, hudOverlayCanvas);
  } catch {
    renderer = new GameRenderer(gameCanvas);
  }
  matchEndedHandled = false;

  lobbyScreen.classList.remove('active');
  gameScreen.classList.add('active');
  closeModal('result-modal');
  el('respawn-overlay').classList.add('hidden');
  el('match-banner').classList.add('hidden');
  el('hud-mode-pill').textContent = `${engine.mode.icon} ${engine.mode.name}`;

  keys.clear();
  mouse.down = false;
  mouse.rightDown = false;
  mouse.aimSuperMode = false;
  pendingAutoAim = false;
  pendingSuperClick = false;
}

function exitToLobby() {
  sound.playClick();
  if (renderer && typeof renderer.dispose === 'function') {
    renderer.dispose();
  }
  renderer = null;
  engine = null;
  gameScreen.classList.remove('active');
  lobbyScreen.classList.add('active');
  closeModal('result-modal');
  updateLobbyUI();
}

function showMatchResults() {
  if (!engine) return;
  const rewards = engine.getMatchRewards();
  const recorded = recordMatchResult(profile, {
    brawlerId: profile.selectedBrawlerId,
    victory: rewards.victory,
    trophyDelta: rewards.trophyDelta,
    coinReward: rewards.coinReward,
  });
  saveProfile(profile);

  if (rewards.victory) sound.playVictory();
  else sound.playDefeat();

  const banner = el('result-banner');
  banner.textContent = engine.endReason || (rewards.victory ? 'VICTORY!' : 'DEFEAT!');
  banner.classList.toggle('defeat', !rewards.victory);

  const star = engine.getStarPlayer();
  el('result-star-player').textContent = `⭐ STAR PLAYER: ${star.name} (${star.kills} KO)`;

  const sign = recorded.trophyDelta >= 0 ? '+' : '';
  el('result-trophies').textContent = `${sign}${recorded.trophyDelta} 🏆`;
  el('result-coins').textContent = `+${recorded.coinReward} 🪙`;

  const p = engine.player;
  el('result-stats').innerHTML = `
    <span>⚔️ KILLS: ${p.kills}</span>
    <span>💀 DEATHS: ${p.deaths}</span>
    <span>💥 DMG: ${p.damageDealt}</span>
  `;

  openModal('result-modal');
}

function updateMatchHUD() {
  if (!engine) return;

  const secs = Math.ceil(engine.timeRemaining);
  const mins = Math.floor(secs / 60);
  const rem = String(secs % 60).padStart(2, '0');
  el('match-timer').textContent = `${mins}:${rem}`;

  const scoreBlue = el('score-blue');
  const scoreRed = el('score-red');

  if (engine.mode.id === 'gem_grab') {
    scoreBlue.textContent = `💎 ${engine.getTeamGems(0)}`;
    scoreRed.textContent = `💎 ${engine.getTeamGems(1)}`;
    scoreRed.style.display = 'block';
  } else if (engine.mode.isSolo) {
    const aliveCount = engine.brawlers.filter((b) => b.alive).length;
    scoreBlue.textContent = `👥 ${aliveCount} LEFT`;
    scoreRed.style.display = 'none';
  } else if (engine.mode.id === 'brawl_ball') {
    scoreBlue.textContent = `⚽ ${engine.scores[0]}`;
    scoreRed.textContent = `⚽ ${engine.scores[1]}`;
    scoreRed.style.display = 'block';
  } else if (engine.mode.id === 'bounty') {
    scoreBlue.textContent = `⭐ ${engine.scores[0]}`;
    scoreRed.textContent = `⭐ ${engine.scores[1]}`;
    scoreRed.style.display = 'block';
  }

  // Banner (Gem Grab countdown or Brawl Ball goal)
  const banner = el('match-banner');
  if (engine.goalBannerText) {
    banner.textContent = engine.goalBannerText;
    banner.classList.remove('hidden');
  } else if (engine.countdownTeam !== null) {
    const teamTxt = engine.countdownTeam === 0 ? 'BLUE COUNTDOWN' : 'ENEMY COUNTDOWN';
    banner.textContent = `${teamTxt}: ${Math.ceil(engine.countdownTimer)}s`;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  // Respawn overlay
  const respawnOverlay = el('respawn-overlay');
  if (!engine.player.alive && engine.status === 'playing' && !engine.mode.isSolo) {
    respawnOverlay.classList.remove('hidden');
    el('respawn-timer-text').textContent = `Respawning in ${Math.ceil(engine.player.respawnTimer)}s...`;
  } else {
    respawnOverlay.classList.add('hidden');
  }

  // Kill feed
  const kf = el('kill-feed');
  kf.innerHTML = engine.killFeed
    .map((k) => `<div class="kill-item">${k.killer} 💥 ${k.victim}</div>`)
    .join('');

  // Super button charge
  const pct = Math.floor(engine.player.superCharge * 100);
  const superBtn = el('hud-super-btn');
  el('super-ring-fill').style.height = `${pct}%`;
  el('super-pct').textContent = pct >= 100 ? 'READY!' : `${pct}%`;
  superBtn.classList.toggle('ready', pct >= 100);
}

// ===== MAIN LOOP =====
function loop(timestamp) {
  const dt = lastTimestamp ? Math.min(0.05, (timestamp - lastTimestamp) / 1000) : 1 / 60;
  lastTimestamp = timestamp;

  if (engine && renderer) {
    // Build player input
    let moveX = 0;
    let moveY = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
    if (touchMove.active) {
      moveX = touchMove.dx;
      moveY = touchMove.dy;
    }

    let worldMouseX = engine.player.x;
    let worldMouseY = engine.player.y;
    if (typeof renderer.screenToWorld === 'function') {
      const hit = renderer.screenToWorld(mouse.screenX, mouse.screenY);
      if (hit) {
        worldMouseX = hit.x;
        worldMouseY = hit.y;
      }
    } else {
      const rect = gameCanvas.getBoundingClientRect();
      worldMouseX = mouse.screenX - rect.left + renderer.camX;
      worldMouseY = mouse.screenY - rect.top + renderer.camY;
    }
    const aimAngle = Math.atan2(worldMouseY - engine.player.y, worldMouseX - engine.player.x);
    const aimDist = Math.hypot(worldMouseX - engine.player.x, worldMouseY - engine.player.y);

    const playerInput = {
      moveX,
      moveY,
      aimAngle: mouse.moved ? aimAngle : engine.player.angle,
      aimDist,
      hasAim: mouse.moved,
      attack: mouse.down && !mouse.aimSuperMode,
      superAttack: mouse.rightDown || pendingSuperClick || (mouse.down && mouse.aimSuperMode),
      autoAim: pendingAutoAim,
    };

    if (playerInput.superAttack && engine.player.superCharge >= 1) {
      mouse.aimSuperMode = false;
    }
    pendingAutoAim = false;
    pendingSuperClick = false;

    engine.update(dt, playerInput);

    // Process audio & screen shake events
    const evs = engine.consumeEvents();
    sound.handleEngineEvents(evs);
    for (const ev of evs) {
      if (ev.type === 'super' && ev.isPlayer) renderer.triggerShake(10);
      if (ev.type === 'explosion' && ev.isPlayer) renderer.triggerShake(9);
      if (ev.type === 'kill' && ev.isPlayerVictim) renderer.triggerShake(12);
    }

    renderer.render(engine, {
      active: mouse.moved && engine.player.alive,
      angle: aimAngle,
      dist: aimDist,
      isSuper: (mouse.aimSuperMode || mouse.rightDown) && engine.player.superCharge >= 1,
    });

    updateMatchHUD();

    if (engine.status === 'ended' && !matchEndedHandled) {
      matchEndedHandled = true;
      showMatchResults();
    }
  } else {
    lobbyAnimTime += dt;
    const selected = getBrawlerById(profile.selectedBrawlerId);
    if (lobbyShowcase3D.available) {
      lobbyShowcase3D.render(selected.id, lobbyAnimTime);
    } else {
      drawLobbyShowcase(lobbyShowcaseCanvas, selected, lobbyAnimTime);
    }
  }

  animFrameId = requestAnimationFrame(loop);
}

// ===== EVENT LISTENERS =====
el('play-btn').addEventListener('click', startMatch);
el('play-again-btn').addEventListener('click', startMatch);
el('back-lobby-btn').addEventListener('click', exitToLobby);
el('quit-match-btn').addEventListener('click', exitToLobby);

el('open-brawlers-btn').addEventListener('click', () => {
  sound.playClick();
  renderBrawlersModal();
  openModal('brawlers-modal');
});

el('mode-selector-btn').addEventListener('click', () => {
  sound.playClick();
  renderModesModal();
  openModal('modes-modal');
});

el('open-drop-btn').addEventListener('click', () => {
  sound.playClick();
  el('drop-tier').textContent = 'TAP TO OPEN!';
  el('drop-tier').style.color = '#ffe135';
  el('drop-reward').textContent = 'Costs 100 🪙 • Chance to unlock Brawlers!';
  openModal('drop-modal');
});

el('open-drop-confirm-btn').addEventListener('click', () => {
  const res = openTemuDrop(profile);
  const starEl = el('drop-star');
  starEl.classList.remove('pop');
  void starEl.offsetWidth;
  starEl.classList.add('pop');

  if (!res.ok) {
    sound.playHit();
    el('drop-tier').textContent = 'NOT ENOUGH COINS!';
    el('drop-tier').style.color = '#ff6b6b';
    el('drop-reward').textContent = res.reason;
    return;
  }

  saveProfile(profile);
  updateLobbyUI();
  sound.playVictory();
  el('drop-tier').textContent = `${res.tier}!`;
  el('drop-tier').style.color = res.color;
  el('drop-reward').textContent = res.rewardText;
});

el('open-controls-btn').addEventListener('click', () => {
  sound.playClick();
  openModal('controls-modal');
});

el('sound-toggle-btn').addEventListener('click', () => {
  profile.soundEnabled = !profile.soundEnabled;
  sound.setEnabled(profile.soundEnabled);
  saveProfile(profile);
  updateLobbyUI();
  sound.playClick();
});

el('profile-chip').addEventListener('click', () => {
  const next = window.prompt('Enter your Brawler Name:', profile.playerName);
  if (next && next.trim()) {
    profile.playerName = next.trim().slice(0, 14).toUpperCase();
    saveProfile(profile);
    updateLobbyUI();
  }
});

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playClick();
    closeModal(btn.dataset.close);
  });
});

// Keyboard & Mouse Controls
window.addEventListener('keydown', (e) => {
  if (!engine) return;
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    pendingAutoAim = true;
  }
  if (e.code === 'KeyQ' || e.code === 'KeyE') {
    pendingSuperClick = true;
  }
  if (e.code === 'Escape') {
    exitToLobby();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

gameCanvas.addEventListener('mousemove', (e) => {
  mouse.screenX = e.clientX;
  mouse.screenY = e.clientY;
  mouse.moved = true;
});

gameCanvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) mouse.down = true;
  if (e.button === 2) mouse.rightDown = true;
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.down = false;
  if (e.button === 2) mouse.rightDown = false;
});

gameCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

el('hud-autoaim-btn').addEventListener('click', () => {
  pendingAutoAim = true;
});

el('hud-super-btn').addEventListener('click', () => {
  if (engine && engine.player.superCharge >= 1) {
    pendingSuperClick = true;
  }
});

// Mobile Touch Joystick
const moveZone = el('touch-move-zone');
const moveBase = el('move-joy-base');
const moveKnob = el('move-joy-knob');

moveZone.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  touchMove.active = true;
  touchMove.id = t.identifier;
  updateTouchStick(t);
});

moveZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === touchMove.id) updateTouchStick(t);
  }
});

moveZone.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === touchMove.id) {
      touchMove.active = false;
      touchMove.dx = 0;
      touchMove.dy = 0;
      moveKnob.style.transform = 'translate(-50%, -50%)';
    }
  }
});

function updateTouchStick(touch) {
  const rect = moveBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width / 2 - 12;
  let dx = touch.clientX - cx;
  let dy = touch.clientY - cy;
  const d = Math.hypot(dx, dy);
  if (d > maxR) {
    dx = (dx / d) * maxR;
    dy = (dy / d) * maxR;
  }
  touchMove.dx = dx / maxR;
  touchMove.dy = dy / maxR;
  moveKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}

// ===== BOOT =====
renderVersionBadges();
updateLobbyUI();
animFrameId = requestAnimationFrame(loop);
