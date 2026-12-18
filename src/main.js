import './styles.css';
import { BRAWLERS, getBrawlerById, getBrawlerRank, getScaledStats, RARITIES } from './data/brawlers.js';
import { BRAWLER_SKINS, getSkinsForBrawler } from './data/skins.js';
import { GAME_MODES, getModeById } from './data/maps.js';
import { GameEngine } from './engine/gameEngine.js';
import {
  AIM_STICK_DEADZONE,
  AIM_STICK_MAX_RADIUS,
  computeAimStick,
  lerpAngle,
  MOVE_STICK_MAX_RADIUS,
} from './engine/aimControl.js';
import { createStarrDropSession, STARR_DROP_RARITIES, tapStarrDrop } from './engine/starrDrops.js';
import {
  activateBrawlPassPremium,
  BRAWL_PASS_TIERS,
  buyShopOffer,
  buySkin,
  claimBrawlPassTier,
  claimQuestReward,
  claimTrophyRoadReward,
  equipSkin,
  getBrawlPassProgress,
  getNextTrophyMilestone,
  getUnclaimedRoadCount,
  getUpgradeableCount,
  getUpgradeCost,
  loadProfile,
  QUEST_DEFS,
  recordMatchResult,
  saveProfile,
  SHOP_OFFERS,
  TROPHY_ROAD,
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
let starrSession = null;

// ===== SIMULTANEOUS WALK + AIM/SHOOT INPUT STATE =====
const keys = new Set();
const mouse = {
  screenX: 0,
  screenY: 0,
  down: false,
  rightDown: false,
  moved: false,
};
let pendingAutoAim = false;
let pendingAutoSuper = false;
let pendingGadget = false;
let pendingHyper = false;
let pendingManualShot = null;

const touchMove = { active: false, id: null, originX: 0, originY: 0, dx: 0, dy: 0 };
const touchAttack = {
  active: false,
  id: null,
  originX: 0,
  originY: 0,
  activeAim: false,
  magnitude: 0,
  angle: 0,
  smoothAngle: 0,
  hasSmooth: false,
  maxPull: 0,
};
const touchSuper = {
  active: false,
  id: null,
  originX: 0,
  originY: 0,
  activeAim: false,
  magnitude: 0,
  angle: 0,
  smoothAngle: 0,
  hasSmooth: false,
  maxPull: 0,
};

// ===== DOM HELPERS =====
const el = (id) => document.getElementById(id);

const lobbyScreen = el('lobby-screen');
const gameScreen = el('game-screen');
const gameCanvas = el('game-canvas');
const hudOverlayCanvas = el('hud-overlay-canvas');
const lobbyShowcaseCanvas = el('lobby-showcase-canvas');
const lobbyShowcase3D = new LobbyShowcase3D(lobbyShowcaseCanvas);

function renderVersionBadges() {
  el('lobby-version-badge').textContent = DISPLAY_VERSION;
  el('hud-version-tag').textContent = DISPLAY_VERSION;
  el('settings-version-text').textContent = `Temu Stars ${DISPLAY_VERSION}`;
}

// ===== 1:1 BRAWL STARS LOBBY UI =====
function updateLobbyUI() {
  const brawler = getBrawlerById(profile.selectedBrawlerId);
  const bState = profile.brawlers[brawler.id];
  const rarity = RARITIES[brawler.rarity] || RARITIES.starting;
  const mode = getModeById(profile.selectedModeId);
  const rank = getBrawlerRank(bState.trophies);

  // Top bar
  el('player-name').textContent = profile.playerName;
  el('player-xp-level').textContent = String(profile.xpLevel || 1);
  el('total-trophies').textContent = profile.trophies;
  const nextMilestone = getNextTrophyMilestone(profile);
  const pct = Math.min(100, Math.round((profile.trophies / Math.max(1, nextMilestone)) * 100));
  el('trophy-bar-fill').style.width = `${pct}%`;

  el('pp-count').textContent = profile.powerPoints || 0;
  el('coins-count').textContent = profile.coins;
  el('gems-count').textContent = profile.gems;
  el('modal-pp-count').textContent = profile.powerPoints || 0;
  el('modal-coins-count').textContent = profile.coins;
  el('shop-pp-count').textContent = profile.powerPoints || 0;
  el('shop-coins-count').textContent = profile.coins;
  el('shop-gems-count').textContent = profile.gems;
  el('road-trophies-count').textContent = profile.trophies;
  el('club-name-display').textContent = profile.clubName || 'TEMU LEGENDS';
  el('sound-toggle-btn').textContent = profile.soundEnabled ? '🔊 SOUND EFFECTS: ON' : '🔇 SOUND EFFECTS: OFF';

  // Notifications & badges
  const unclaimedRoad = getUnclaimedRoadCount(profile);
  el('road-notif-badge').textContent = String(unclaimedRoad);
  el('road-notif-badge').classList.toggle('hidden', unclaimedRoad === 0);

  el('shop-free-ribbon').classList.toggle('hidden', Boolean(profile.dailyFreebieClaimed));

  const upCount = getUpgradeableCount(profile);
  el('brawlers-notif-badge').textContent = String(upCount);
  el('brawlers-notif-badge').classList.toggle('hidden', upCount === 0);

  const freeDrops = profile.pendingStarrDrops || 0;
  el('starr-notif-badge').textContent = String(freeDrops);
  el('starr-notif-badge').classList.toggle('hidden', freeDrops === 0);

  // Center overhead brawler stats (matching real Brawl Stars!)
  el('selected-rank').textContent = `R${rank}`;
  el('selected-brawler-trophies').textContent = String(bState.trophies);
  el('selected-power').textContent = String(bState.powerLevel);
  el('selected-brawler-name').textContent = brawler.name;
  el('selected-rarity-dot').style.background = rarity.color;
  el('selected-gadget-dot').title = `Gadget: ${brawler.gadget.name}`;
  el('selected-sp-dot').title = `Star Power: ${brawler.starPower.name}`;
  el('selected-hyper-dot').title = `Hypercharge: ${brawler.hypercharge.name}`;

  // Bottom bar: Brawl Pass + Win Streak + Mode + Daily Starr Drop Pill
  const bp = getBrawlPassProgress(profile);
  el('pass-tier-badge').textContent = String(bp.currentTier);
  el('pass-xp-text').textContent = `XP ${bp.xp}/${bp.nextReq}`;

  el('win-streak-count').textContent = String(profile.winStreak || 0);
  el('daily-wins-short').textContent = `${profile.dailyWins || 0}/8 WINS`;

  el('mode-icon').textContent = mode.icon;
  el('mode-name').textContent = mode.name;
  el('mode-subtitle').textContent = mode.subtitle;
}

// ===== SECTIONED BRAWL STARS SHOP (DAILY DEALS + OFFERS + 3D SKINS) =====
function renderShopModal() {
  const container = el('shop-grid');
  container.innerHTML = '';
  el('shop-pp-count').textContent = profile.powerPoints || 0;
  el('shop-coins-count').textContent = profile.coins;
  el('shop-gems-count').textContent = profile.gems;

  const sections = ['DAILY DEALS', 'SPECIAL OFFERS', 'RESOURCES'];
  for (const sec of sections) {
    const offers = SHOP_OFFERS.filter((o) => o.section === sec);
    if (offers.length === 0) continue;

    const wrap = document.createElement('div');
    wrap.innerHTML = `<div class="shop-section-banner">${sec}</div><div class="shop-section-row"></div>`;
    const row = wrap.querySelector('.shop-section-row');

    for (const offer of offers) {
      const isFree = offer.currency === 'free';
      const claimed = isFree && profile.dailyFreebieClaimed;
      const card = document.createElement('div');
      card.className = `shop-card ${isFree ? 'free-card' : ''}`;
      const priceLabel = isFree
        ? claimed
          ? 'CLAIMED ✓'
          : 'FREE!'
        : offer.currency === 'coins'
        ? `${offer.cost} 🪙`
        : `${offer.cost} 💎`;

      card.innerHTML = `
        <span class="shop-tag">${offer.tag}</span>
        <div class="shop-icon">${offer.icon}</div>
        <div class="shop-title">${offer.title}</div>
        <div class="shop-sub">${offer.subtitle}</div>
        <button class="card-btn ${claimed ? 'btn-selected' : isFree ? 'btn-selected' : 'btn-upgrade'}" data-buy-offer="${offer.id}" ${
        claimed ? 'disabled' : ''
      }>${priceLabel}</button>
      `;
      row.appendChild(card);
    }
    container.appendChild(wrap);
  }

  // 3D Brawler Skins Section!
  const skinWrap = document.createElement('div');
  skinWrap.innerHTML = `<div class="shop-section-banner">🧥 3D BRAWLER SKINS</div><div class="shop-section-row"></div>`;
  const skinRow = skinWrap.querySelector('.shop-section-row');
  const owned = new Set(profile.ownedSkins || []);

  for (const skin of BRAWLER_SKINS.slice(0, 6)) {
    const isOwned = owned.has(skin.id);
    const isEquipped = profile.equippedSkins?.[skin.brawlerId] === skin.id;
    const card = document.createElement('div');
    card.className = 'shop-card';
    card.style.borderColor = skin.rarityColor;
    const priceTxt = isEquipped
      ? 'EQUIPPED ✓'
      : isOwned
      ? 'EQUIP'
      : skin.currency === 'gems'
      ? `${skin.cost} 💎`
      : `${skin.cost} 🪙`;

    card.innerHTML = `
      <span class="shop-tag" style="background:${skin.rarityColor};color:#111">3D SKIN</span>
      <div class="shop-icon">🧥</div>
      <div class="shop-title">${skin.name}</div>
      <div class="shop-sub">3D Model Restyle for ${skin.brawlerId.replace('_', ' ').toUpperCase()}</div>
      <button class="card-btn ${isEquipped ? 'btn-selected' : isOwned ? 'btn-select' : 'btn-upgrade'}" data-shop-skin="${skin.id}">${priceTxt}</button>
    `;
    skinRow.appendChild(card);
  }
  container.appendChild(skinWrap);

  container.querySelectorAll('[data-buy-offer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = buyShopOffer(profile, btn.dataset.buyOffer);
      if (res.ok) {
        sound.playVictory();
        saveProfile(profile);
        updateLobbyUI();
        renderShopModal();
      } else {
        sound.playHit();
      }
    });
  });

  container.querySelectorAll('[data-shop-skin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const skinId = btn.dataset.shopSkin;
      const skin = BRAWLER_SKINS.find((s) => s.id === skinId);
      if (!skin) return;
      if ((profile.ownedSkins || []).includes(skinId)) {
        equipSkin(profile, skin.brawlerId, skinId);
        sound.playClick();
      } else {
        const res = buySkin(profile, skinId);
        if (!res.ok) {
          sound.playHit();
          return;
        }
        sound.playVictory();
      }
      saveProfile(profile);
      updateLobbyUI();
      renderShopModal();
    });
  });
}

// ===== AUTHENTIC HORIZONTAL DUAL-TRACK BRAWL PASS =====
function renderPassModal() {
  const grid = el('pass-list');
  grid.innerHTML = '';
  const xp = profile.brawlPassXp || 0;
  el('pass-modal-xp').textContent = `XP ${xp}`;

  const premBtn = el('buy-pass-premium-btn');
  if (profile.brawlPassPremium) {
    premBtn.textContent = 'BRAWL PASS ACTIVE ✓';
    premBtn.classList.add('active-pass');
  } else {
    premBtn.textContent = 'UNLOCK PASS (50 💎)';
    premBtn.classList.remove('active-pass');
  }

  // Left Track Row Labels (BRAWL PASS gold top / FREE PASS blue bottom)
  const labelCol = document.createElement('div');
  labelCol.className = 'bp-labels-col';
  labelCol.innerHTML = `
    <div class="bp-row-tag bp-tag-gold"><span>👑</span><span>BRAWL PASS</span></div>
    <div class="bp-tier-spacer">TIERS →</div>
    <div class="bp-row-tag bp-tag-free"><span>🎫</span><span>FREE PASS</span></div>
  `;
  grid.appendChild(labelCol);

  const freeClaimed = new Set(profile.claimedPassTiers || []);
  const premClaimed = new Set(profile.claimedPremiumPassTiers || []);

  for (const t of BRAWL_PASS_TIERS) {
    const reached = xp >= t.xpReq;
    const isFreeClaimed = freeClaimed.has(t.tier);
    const isPremClaimed = premClaimed.has(t.tier);

    const col = document.createElement('div');
    col.className = 'bp-col';

    const premBtnHtml = isPremClaimed
      ? '<span class="stat-pill">CLAIMED ✓</span>'
      : reached && profile.brawlPassPremium
      ? `<button class="card-btn btn-selected" data-claim-pass="${t.tier}" data-track="premium">CLAIM!</button>`
      : !profile.brawlPassPremium
      ? '<span class="stat-pill" style="opacity:0.75">🔒 PASS</span>'
      : '<span class="stat-pill" style="opacity:0.65">LOCKED</span>';

    const freeBtnHtml = isFreeClaimed
      ? '<span class="stat-pill">CLAIMED ✓</span>'
      : reached
      ? `<button class="card-btn btn-selected" data-claim-pass="${t.tier}" data-track="free">CLAIM!</button>`
      : '<span class="stat-pill" style="opacity:0.65">LOCKED</span>';

    col.innerHTML = `
      <div class="bp-card bp-card-gold ${!profile.brawlPassPremium ? 'locked-pass' : ''} ${isPremClaimed ? 'claimed' : ''}">
        <div class="bp-card-icon">${t.premium.icon}</div>
        <div class="bp-card-label">${t.premium.label}</div>
        ${premBtnHtml}
      </div>

      <div class="bp-tier-pill ${reached ? 'reached' : ''}">
        <span>TIER ${t.tier}</span>
        <small>${t.xpReq} XP</small>
      </div>

      <div class="bp-card bp-card-free ${isFreeClaimed ? 'claimed' : ''}">
        <div class="bp-card-icon">${t.free.icon}</div>
        <div class="bp-card-label">${t.free.label}</div>
        ${freeBtnHtml}
      </div>
    `;
    grid.appendChild(col);
  }

  grid.querySelectorAll('[data-claim-pass]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = claimBrawlPassTier(profile, Number(btn.dataset.claimPass), btn.dataset.track || 'free');
      if (res.ok) {
        sound.playVictory();
        saveProfile(profile);
        updateLobbyUI();
        renderPassModal();
      } else {
        sound.playHit();
      }
    });
  });
}

// ===== COAT HANGER 3D SKINS WARDROBE =====
function renderSkinsModal() {
  const brawler = getBrawlerById(profile.selectedBrawlerId);
  el('skins-modal-title').textContent = `🧥 ${brawler.name} SKINS`;
  const grid = el('skins-grid');
  grid.innerHTML = '';

  const equippedId = profile.equippedSkins?.[brawler.id] || null;
  const owned = new Set(profile.ownedSkins || []);

  // Classic Default Skin card
  const defCard = document.createElement('div');
  defCard.className = `shop-card ${!equippedId ? 'free-card' : ''}`;
  defCard.innerHTML = `
    <span class="shop-tag">DEFAULT</span>
    <div class="shop-icon">⭐</div>
    <div class="shop-title">CLASSIC ${brawler.name}</div>
    <div class="shop-sub">Original Brawl Stars 3D Look</div>
    <button class="card-btn ${!equippedId ? 'btn-selected' : 'btn-select'}" data-equip-default="${brawler.id}">
      ${!equippedId ? 'EQUIPPED ✓' : 'EQUIP'}
    </button>
  `;
  grid.appendChild(defCard);

  for (const skin of getSkinsForBrawler(brawler.id)) {
    const isOwned = owned.has(skin.id);
    const isEq = equippedId === skin.id;
    const card = document.createElement('div');
    card.className = `shop-card ${isEq ? 'free-card' : ''}`;
    card.style.borderColor = skin.rarityColor;
    const label = isEq
      ? 'EQUIPPED ✓'
      : isOwned
      ? 'EQUIP'
      : skin.currency === 'gems'
      ? `BUY ${skin.cost} 💎`
      : `BUY ${skin.cost} 🪙`;

    card.innerHTML = `
      <span class="shop-tag" style="background:${skin.rarityColor};color:#111">3D SKIN</span>
      <div class="shop-icon">🧥</div>
      <div class="shop-title">${skin.name}</div>
      <div class="shop-sub">Live 3D Lobby &amp; Arena Model</div>
      <button class="card-btn ${isEq ? 'btn-selected' : isOwned ? 'btn-select' : 'btn-upgrade'}" data-wardrobe-skin="${skin.id}">
        ${label}
      </button>
    `;
    grid.appendChild(card);
  }

  grid.querySelectorAll('[data-equip-default]').forEach((btn) => {
    btn.addEventListener('click', () => {
      equipSkin(profile, btn.dataset.equipDefault, null);
      sound.playClick();
      saveProfile(profile);
      renderSkinsModal();
    });
  });

  grid.querySelectorAll('[data-wardrobe-skin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.wardrobeSkin;
      if (owned.has(sid)) {
        equipSkin(profile, brawler.id, sid);
        sound.playClick();
      } else {
        const res = buySkin(profile, sid);
        if (!res.ok) {
          sound.playHit();
          return;
        }
        sound.playVictory();
      }
      saveProfile(profile);
      updateLobbyUI();
      renderSkinsModal();
    });
  });
}

// ===== QUESTS MODAL =====
function renderQuestsModal() {
  const list = el('quests-list');
  list.innerHTML = '';
  const claimedSet = new Set(profile.claimedQuestIds || []);

  for (const q of QUEST_DEFS) {
    const cur = Math.min(q.target, profile.questProgress?.[q.stat] || 0);
    const claimed = claimedSet.has(q.id);
    const ready = cur >= q.target && !claimed;

    const item = document.createElement('div');
    item.className = `road-item ${claimed ? 'claimed' : ready ? 'claimable' : ''}`;
    item.innerHTML = `
      <div class="road-left">
        <span class="road-trophy-req">${q.icon} +${q.xpReward} XP</span>
        <div>
          <div class="road-reward-label">${q.title}</div>
          <div style="font-size:12px;color:#94d6ff;font-weight:700">${cur} / ${q.target}</div>
        </div>
      </div>
      <div>
        ${
          claimed
            ? '<span class="stat-pill">DONE ✓</span>'
            : ready
            ? `<button class="card-btn btn-selected" data-claim-quest="${q.id}">CLAIM!</button>`
            : '<span class="stat-pill" style="opacity:0.65">IN PROGRESS</span>'
        }
      </div>
    `;
    list.appendChild(item);
  }

  list.querySelectorAll('[data-claim-quest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = claimQuestReward(profile, btn.dataset.claimQuest);
      if (res.ok) {
        sound.playVictory();
        saveProfile(profile);
        updateLobbyUI();
        renderQuestsModal();
      }
    });
  });
}

// ===== BRAWLERS MODAL =====
function renderBrawlersModal() {
  const grid = el('brawlers-grid');
  grid.innerHTML = '';
  el('modal-pp-count').textContent = profile.powerPoints || 0;
  el('modal-coins-count').textContent = profile.coins;

  for (const b of BRAWLERS) {
    const state = profile.brawlers[b.id];
    const rarity = RARITIES[b.rarity] || RARITIES.starting;
    const stats = getScaledStats(b, state.powerLevel);
    const rank = getBrawlerRank(state.trophies);
    const isSelected = profile.selectedBrawlerId === b.id;

    const card = document.createElement('div');
    card.className = `brawler-card ${isSelected ? 'selected' : ''} ${!state.unlocked ? 'locked' : ''}`;

    const upCost = getUpgradeCost(state.powerLevel);
    const actionsHtml = state.unlocked
      ? `
        <button class="card-btn ${isSelected ? 'btn-selected' : 'btn-select'}" data-select="${b.id}">
          ${isSelected ? 'SELECTED' : 'SELECT'}
        </button>
        ${
          state.powerLevel < 11
            ? `<button class="card-btn btn-upgrade" data-upgrade="${b.id}">UP ${upCost.powerPoints}⚡ ${upCost.coins}🪙</button>`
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
          <div class="brawler-card-role">${b.title} • RANK ${rank}</div>
        </div>
        <span class="stat-pill power-pill">⚡${state.powerLevel}</span>
      </div>
      <div class="brawler-card-desc">${b.description}</div>
      <div class="brawler-kit-pills">
        <span class="kit-pill">⚡ ${b.gadget.name}</span>
        <span class="kit-pill">⭐ ${b.starPower.name}</span>
      </div>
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

// ===== AUTHENTIC HORIZONTAL TROPHY ROAD =====
function renderRoadModal() {
  const track = el('road-list');
  track.innerHTML = '';
  el('road-trophies-count').textContent = profile.trophies;
  const claimedSet = new Set(profile.claimedRoadIds || []);

  let currentLeague = TROPHY_ROAD[0].league;
  for (const m of TROPHY_ROAD) {
    if (profile.trophies >= m.trophies) currentLeague = m.league;
  }
  el('tr-league-tag').textContent = `${currentLeague} ARENA`;

  let prevReq = 0;
  for (const m of TROPHY_ROAD) {
    const claimed = claimedSet.has(m.id);
    const unlocked = profile.trophies >= m.trophies;
    const fillPct = Math.max(0, Math.min(100, ((profile.trophies - prevReq) / Math.max(1, m.trophies - prevReq)) * 100));
    prevReq = m.trophies;

    const node = document.createElement('div');
    node.className = 'tr-node';
    node.innerHTML = `
      <span class="tr-league-badge">${m.league}</span>
      <div class="tr-card ${claimed ? 'claimed' : unlocked ? 'claimable' : ''}">
        <div class="tr-card-icon">${m.icon}</div>
        <div class="tr-card-label">${m.label}</div>
        ${
          claimed
            ? '<span class="stat-pill">CLAIMED ✓</span>'
            : unlocked
            ? `<button class="card-btn btn-selected" data-claim-road="${m.id}">CLAIM!</button>`
            : '<span class="stat-pill" style="opacity:0.65">LOCKED</span>'
        }
      </div>
      <div class="tr-rail-segment">
        <div class="tr-rail-fill" style="width:${fillPct}%"></div>
        <span class="tr-flag ${unlocked ? 'reached' : ''}">🏆 ${m.trophies}</span>
      </div>
    `;
    track.appendChild(node);
  }

  track.querySelectorAll('[data-claim-road]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = claimTrophyRoadReward(profile, btn.dataset.claimRoad);
      if (res.ok) {
        sound.playVictory();
        saveProfile(profile);
        updateLobbyUI();
        renderRoadModal();
      }
    });
  });
}

// ===== AUTHENTIC 4-TAP STARR DROP SCREEN =====
function startStarrDropFlow(useFreeFirst = true) {
  const freeDrops = profile.pendingStarrDrops || 0;
  let isFree = false;

  if (useFreeFirst && freeDrops > 0) {
    profile.pendingStarrDrops -= 1;
    isFree = true;
    saveProfile(profile);
    updateLobbyUI();
  } else {
    if (profile.coins < 100) {
      sound.playHit();
      starrSession = null;
      openModal('drop-modal');
      el('starr-rarity-title').textContent = 'NEED 100 🪙';
      el('starr-subtitle').textContent = 'WIN MATCHES FOR FREE STARR DROPS!';
      el('starr-prompt').textContent = 'Earn free Starr Drops on 1, 4 & 8 wins or from Shop!';
      el('starr-reward-box').classList.add('hidden');
      el('starr-pips').classList.add('hidden');
      el('starr-drop-star-btn').classList.remove('hidden');
      return;
    }
    profile.coins -= 100;
    saveProfile(profile);
    updateLobbyUI();
  }

  starrSession = createStarrDropSession({ free: isFree });
  openModal('drop-modal');
  renderStarrDropUI(false);
}

function renderStarrDropUI(justUpgraded = false) {
  if (!starrSession) return;
  const tier = STARR_DROP_RARITIES[starrSession.tierIndex];
  const stage = el('starr-drop-stage');
  stage.style.background = `radial-gradient(circle at 50% 45%, ${tier.color} 0%, ${tier.bg} 72%, #0a0f1c 100%)`;

  el('starr-rarity-title').textContent = tier.label;
  el('starr-subtitle').textContent = starrSession.free ? 'FREE STARR DROP' : 'STARR DROP';
  el('starr-svg-body').setAttribute('fill', tier.color);
  el('starr-upgrade-callout').classList.toggle('hidden', !justUpgraded);

  const pipsWrap = el('starr-pips');
  pipsWrap.classList.toggle('hidden', starrSession.opened);
  pipsWrap.querySelectorAll('.starr-pip').forEach((pip, idx) => {
    pip.classList.toggle('active', idx < starrSession.tapsLeft);
  });

  const starBtn = el('starr-drop-star-btn');
  const rewardBox = el('starr-reward-box');
  const promptEl = el('starr-prompt');

  if (starrSession.opened && starrSession.reward) {
    starBtn.classList.add('hidden');
    promptEl.classList.add('hidden');
    rewardBox.classList.remove('hidden');
    el('starr-reward-icon').textContent = starrSession.reward.icon;
    el('starr-reward-title').textContent = starrSession.reward.title;
    el('starr-reward-detail').textContent = starrSession.reward.detail;
    const moreFree = profile.pendingStarrDrops || 0;
    el('starr-next-btn').textContent = moreFree > 0 ? `OPEN FREE DROP (${moreFree})` : 'ANOTHER DROP (100 🪙)';
  } else {
    starBtn.classList.remove('hidden');
    promptEl.classList.remove('hidden');
    rewardBox.classList.add('hidden');
    promptEl.textContent =
      starrSession.tapsLeft > 0
        ? `TAP THE STAR! (${starrSession.tapsLeft} ${starrSession.tapsLeft === 1 ? 'TAP' : 'TAPS'} LEFT)`
        : 'FINAL TAP — TAP TO OPEN!';
  }
}

function handleStarrDropTap() {
  if (!starrSession || starrSession.opened) return;
  const res = tapStarrDrop(starrSession, profile);
  const starBtn = el('starr-drop-star-btn');
  starBtn.classList.remove('shake', 'upgrade-burst');
  void starBtn.offsetWidth;

  if (res.opened) {
    sound.playStarrOpen(starrSession.tierIndex);
    saveProfile(profile);
    updateLobbyUI();
  } else if (res.upgraded) {
    sound.playStarrUpgrade(starrSession.tierIndex);
    starBtn.classList.add('upgrade-burst');
  } else {
    sound.playStarrTap(starrSession.tierIndex);
    starBtn.classList.add('shake');
  }

  renderStarrDropUI(res.upgraded);
}

function openModal(id) {
  el(id).classList.remove('hidden');
}

function closeModal(id) {
  el(id).classList.add('hidden');
}

// ===== MATCH LIFECYCLE & AUTHENTIC MATCHMAKING =====
let matchmakingTimer = null;

function queueMatch() {
  sound.playClick();
  const mode = getModeById(profile.selectedModeId);
  const total = mode.isSolo ? 10 : 6;
  el('mm-mode-name').textContent = `${mode.icon} ${mode.name}`;
  el('mm-status').textContent = `SEARCHING... 1 / ${total}`;
  openModal('matchmaking-modal');

  if (matchmakingTimer) clearTimeout(matchmakingTimer);
  setTimeout(() => {
    if (!el('matchmaking-modal').classList.contains('hidden')) {
      el('mm-status').textContent = `PLAYERS FOUND: ${total} / ${total}`;
    }
  }, 240);
  matchmakingTimer = setTimeout(() => {
    closeModal('matchmaking-modal');
    startMatch();
  }, 620);
}

function startMatch() {
  if (matchmakingTimer) {
    clearTimeout(matchmakingTimer);
    matchmakingTimer = null;
  }
  closeModal('matchmaking-modal');
  if (renderer && typeof renderer.dispose === 'function') {
    renderer.dispose();
  }
  const bState = profile.brawlers[profile.selectedBrawlerId];
  const equippedSkinId = profile.equippedSkins?.[profile.selectedBrawlerId] || null;
  engine = new GameEngine({
    modeId: profile.selectedModeId,
    playerBrawlerId: profile.selectedBrawlerId,
    playerPowerLevel: bState ? bState.powerLevel : 1,
    playerName: profile.playerName,
    withIntro: true,
  });
  try {
    renderer = new GameRenderer3D(gameCanvas, hudOverlayCanvas, { playerSkinId: equippedSkinId });
  } catch {
    renderer = new GameRenderer(gameCanvas);
  }
  matchEndedHandled = false;

  lobbyScreen.classList.remove('active');
  gameScreen.classList.add('active');
  closeModal('result-modal');
  el('respawn-overlay').classList.add('hidden');
  el('match-banner').classList.add('hidden');
  el('pin-tray').classList.add('hidden');
  el('hud-mode-pill').textContent = `${engine.mode.icon} ${engine.mode.name}`;
  el('brawl-intro-mode').textContent = engine.mode.name;

  keys.clear();
  mouse.down = false;
  mouse.rightDown = false;
  pendingAutoAim = false;
  pendingAutoSuper = false;
  pendingGadget = false;
  pendingHyper = false;
  pendingManualShot = null;
  touchMove.active = false;
  touchAttack.active = false;
  touchSuper.active = false;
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
  const p = engine.player;
  const recorded = recordMatchResult(profile, {
    brawlerId: profile.selectedBrawlerId,
    victory: rewards.victory,
    trophyDelta: rewards.trophyDelta,
    coinReward: rewards.coinReward,
    ppReward: rewards.ppReward,
    kills: p.kills,
    damageDealt: p.damageDealt,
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
  const streakTxt = recorded.streakBonus > 0 ? ` (🔥+${recorded.streakBonus})` : '';
  el('result-trophies').textContent = `${sign}${recorded.trophyDelta} 🏆${streakTxt}`;
  el('result-coins').textContent = `+${recorded.coinReward} 🪙`;
  el('result-pp').textContent = `+${recorded.ppReward} ⚡`;

  el('result-starr-earned').classList.toggle('hidden', !recorded.earnedStarrDrop);
  el('result-open-starr-btn').classList.toggle('hidden', (profile.pendingStarrDrops || 0) <= 0);

  el('result-stats').innerHTML = `
    <span>⚔️ KILLS: ${p.kills}</span>
    <span>💀 DEATHS: ${p.deaths}</span>
    <span>💥 DMG: ${p.damageDealt}</span>
  `;

  openModal('result-modal');
}

function updateMatchHUD() {
  if (!engine) return;

  const introEl = el('brawl-intro-overlay');
  if (engine.introTimer > 0) {
    introEl.classList.remove('hidden');
    el('brawl-intro-word').textContent = engine.introTimer > 0.65 ? 'READY...' : 'BRAWL!';
  } else {
    introEl.classList.add('hidden');
  }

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
  } else if (engine.mode.id === 'heist' && engine.safes) {
    const bPct = Math.ceil((engine.safes[0].hp / engine.safes[0].maxHp) * 100);
    const rPct = Math.ceil((engine.safes[1].hp / engine.safes[1].maxHp) * 100);
    scoreBlue.textContent = `🔐 ${bPct}%`;
    scoreRed.textContent = `🔐 ${rPct}%`;
    scoreRed.style.display = 'block';
  } else if (engine.mode.id === 'knockout') {
    scoreBlue.textContent = `💀 ${engine.scores[0]}`;
    scoreRed.textContent = `💀 ${engine.scores[1]}`;
    scoreRed.style.display = 'block';
  }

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

  const respawnOverlay = el('respawn-overlay');
  if (!engine.player.alive && engine.status === 'playing' && !engine.mode.isSolo) {
    respawnOverlay.classList.remove('hidden');
    el('respawn-timer-text').textContent =
      engine.mode.id === 'knockout'
        ? 'Waiting for next round...'
        : `Respawning in ${Math.ceil(engine.player.respawnTimer)}s...`;
  } else {
    respawnOverlay.classList.add('hidden');
  }

  const kf = el('kill-feed');
  kf.innerHTML = engine.killFeed.map((k) => `<div class="kill-item">${k.killer} 💥 ${k.victim}</div>`).join('');

  const superPct = Math.floor(engine.player.superCharge * 100);
  el('super-ring-fill').style.height = `${superPct}%`;
  el('super-pct').textContent = superPct >= 100 ? 'READY!' : `${superPct}%`;
  el('hud-super-btn').classList.toggle('ready', superPct >= 100);

  const gBtn = el('hud-gadget-btn');
  const gCharges = engine.player.gadgetCharges;
  const gCd = engine.player.gadgetCooldown;
  el('gadget-charges').textContent = gCd > 0 ? `${Math.ceil(gCd)}s` : `${gCharges}`;
  gBtn.classList.toggle('disabled', gCharges <= 0 || gCd > 0);

  const hPct = engine.player.hyperchargeTimer > 0 ? 100 : Math.floor(engine.player.hypercharge * 100);
  el('hyper-ring-fill').style.height = `${hPct}%`;
  el('hyper-pct').textContent =
    engine.player.hyperchargeTimer > 0
      ? `${Math.ceil(engine.player.hyperchargeTimer)}s`
      : hPct >= 100
      ? 'HYPER!'
      : `${hPct}%`;
  el('hud-hyper-btn').classList.toggle('ready', hPct >= 100 || engine.player.hyperchargeTimer > 0);
}

// ===== MAIN GAME LOOP =====
function loop(timestamp) {
  const dt = lastTimestamp ? Math.min(0.05, (timestamp - lastTimestamp) / 1000) : 1 / 60;
  lastTimestamp = timestamp;

  if (engine && renderer) {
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

    let aimAngle = engine.player.angle;
    let aimDist = 0;
    let reticleActive = false;
    let reticleIsSuper = false;

    if (touchSuper.active && touchSuper.activeAim) {
      touchSuper.smoothAngle = touchSuper.hasSmooth
        ? lerpAngle(touchSuper.smoothAngle, touchSuper.angle, 0.28)
        : touchSuper.angle;
      touchSuper.hasSmooth = true;
      aimAngle = touchSuper.smoothAngle;
      const maxRange = engine.player.def.superAbility.range || 360;
      aimDist = Math.max(48, touchSuper.magnitude * maxRange);
      reticleActive = true;
      reticleIsSuper = true;
    } else if (touchAttack.active && touchAttack.activeAim) {
      touchAttack.smoothAngle = touchAttack.hasSmooth
        ? lerpAngle(touchAttack.smoothAngle, touchAttack.angle, 0.28)
        : touchAttack.angle;
      touchAttack.hasSmooth = true;
      aimAngle = touchAttack.smoothAngle;
      const maxRange = engine.player.def.attack.range || 320;
      aimDist = Math.max(48, touchAttack.magnitude * maxRange);
      reticleActive = true;
      reticleIsSuper = false;
    } else if (mouse.moved) {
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
      aimAngle = Math.atan2(worldMouseY - engine.player.y, worldMouseX - engine.player.x);
      aimDist = Math.hypot(worldMouseX - engine.player.x, worldMouseY - engine.player.y);
      reticleActive = true;
      reticleIsSuper = mouse.rightDown && engine.player.superCharge >= 1;
    }

    let attack = mouse.down;
    let superAttack = mouse.rightDown;
    if (pendingManualShot) {
      aimAngle = pendingManualShot.angle;
      aimDist = pendingManualShot.dist;
      if (pendingManualShot.isSuper) superAttack = true;
      else attack = true;
      pendingManualShot = null;
    }

    const playerInput = {
      moveX,
      moveY,
      aimAngle,
      aimDist,
      hasAim: reticleActive,
      attack,
      superAttack,
      autoAim: pendingAutoAim,
      autoSuper: pendingAutoSuper,
      gadget: pendingGadget,
      hypercharge: pendingHyper,
    };

    pendingAutoAim = false;
    pendingAutoSuper = false;
    pendingGadget = false;
    pendingHyper = false;

    engine.update(dt, playerInput);

    const evs = engine.consumeEvents();
    sound.handleEngineEvents(evs);
    for (const ev of evs) {
      if (ev.type === 'super' && ev.isPlayer) {
        renderer.triggerShake(10);
        if (typeof renderer.spawnShockwave === 'function') {
          renderer.spawnShockwave(engine.player.x, engine.player.y, 0xffdd00, 2.4);
        }
      }
      if (ev.type === 'hypercharge' && ev.isPlayer) {
        renderer.triggerShake(11);
        if (typeof renderer.spawnShockwave === 'function') {
          renderer.spawnShockwave(engine.player.x, engine.player.y, 0xe056fd, 3.0);
        }
      }
      if (ev.type === 'explosion' && ev.isPlayer) {
        renderer.triggerShake(9);
        if (typeof renderer.spawnShockwave === 'function') {
          renderer.spawnShockwave(engine.player.x, engine.player.y, 0xff9f43, 2.2);
        }
      }
      if (ev.type === 'kill' && ev.isPlayerVictim) renderer.triggerShake(12);
    }

    renderer.render(engine, {
      active: reticleActive && engine.player.alive,
      angle: aimAngle,
      dist: aimDist,
      isSuper: reticleIsSuper && engine.player.superCharge >= 1,
    });

    updateMatchHUD();

    if (engine.status === 'ended' && !matchEndedHandled) {
      matchEndedHandled = true;
      showMatchResults();
    }
  } else {
    lobbyAnimTime += dt;
    const selected = getBrawlerById(profile.selectedBrawlerId);
    const eqSkin = profile.equippedSkins?.[selected.id] || null;
    if (lobbyShowcase3D.available) {
      lobbyShowcase3D.render(selected.id, lobbyAnimTime, eqSkin);
    } else {
      drawLobbyShowcase(lobbyShowcaseCanvas, selected, lobbyAnimTime);
    }
  }

  animFrameId = requestAnimationFrame(loop);
}

// ===== EVENT LISTENERS =====
el('play-btn').addEventListener('click', queueMatch);
el('play-again-btn').addEventListener('click', startMatch);
el('back-lobby-btn').addEventListener('click', exitToLobby);
el('quit-match-btn').addEventListener('click', exitToLobby);

el('mm-cancel-btn').addEventListener('click', () => {
  if (matchmakingTimer) {
    clearTimeout(matchmakingTimer);
    matchmakingTimer = null;
  }
  sound.playClick();
  closeModal('matchmaking-modal');
});

el('open-skins-btn').addEventListener('click', () => {
  sound.playClick();
  renderSkinsModal();
  openModal('skins-modal');
});

el('buy-pass-premium-btn').addEventListener('click', () => {
  const res = activateBrawlPassPremium(profile);
  if (res.ok) {
    sound.playVictory();
    saveProfile(profile);
    updateLobbyUI();
    renderPassModal();
  } else {
    sound.playHit();
  }
});

el('open-shop-btn').addEventListener('click', () => {
  sound.playClick();
  renderShopModal();
  openModal('shop-modal');
});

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

el('open-road-btn').addEventListener('click', () => {
  sound.playClick();
  renderRoadModal();
  openModal('road-modal');
});

el('open-pass-btn').addEventListener('click', () => {
  sound.playClick();
  renderPassModal();
  openModal('pass-modal');
});

el('open-quests-btn').addEventListener('click', () => {
  sound.playClick();
  renderQuestsModal();
  openModal('quests-modal');
});

el('open-drop-btn').addEventListener('click', () => {
  sound.playClick();
  startStarrDropFlow(true);
});

el('open-news-btn').addEventListener('click', () => {
  sound.playClick();
  openModal('news-modal');
});

el('open-friends-btn').addEventListener('click', () => {
  sound.playClick();
  openModal('friends-modal');
});

el('invite-pad-left').addEventListener('click', () => {
  sound.playClick();
  openModal('friends-modal');
});

el('invite-pad-right').addEventListener('click', () => {
  sound.playClick();
  openModal('friends-modal');
});

el('open-club-btn').addEventListener('click', () => {
  sound.playClick();
  openModal('club-modal');
});

el('rename-club-btn').addEventListener('click', () => {
  const next = window.prompt('Enter your Club Name:', profile.clubName || 'TEMU LEGENDS');
  if (next && next.trim()) {
    profile.clubName = next.trim().slice(0, 18).toUpperCase();
    saveProfile(profile);
    updateLobbyUI();
  }
});

el('open-settings-btn').addEventListener('click', () => {
  sound.playClick();
  openModal('settings-modal');
});

el('open-controls-btn').addEventListener('click', () => {
  sound.playClick();
  openModal('controls-modal');
});

el('result-open-starr-btn').addEventListener('click', () => {
  exitToLobby();
  startStarrDropFlow(true);
});

el('starr-drop-star-btn').addEventListener('click', handleStarrDropTap);
el('starr-next-btn').addEventListener('click', () => startStarrDropFlow(true));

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
const PIN_KEYS = { Digit1: '😄', Digit2: '👍', Digit3: '😡', Digit4: '🔥' };

window.addEventListener('keydown', (e) => {
  if (!engine) return;
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    pendingAutoAim = true;
  }
  if (e.code === 'KeyQ' || e.code === 'KeyE') {
    if (mouse.moved) mouse.rightDown = true;
    else pendingAutoSuper = true;
  }
  if (e.code === 'KeyF') pendingGadget = true;
  if (e.code === 'KeyR') pendingHyper = true;
  if (PIN_KEYS[e.code]) engine.triggerPin(engine.player, PIN_KEYS[e.code]);
  if (e.code === 'Escape') exitToLobby();
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'KeyQ' || e.code === 'KeyE') mouse.rightDown = false;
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

// Helper so Gadget, Hypercharge, & Pins fire INSTANTLY on touchstart even while walking with the left thumb!
function bindMultiTouchTap(element, handler) {
  let lastTouchTime = 0;
  element.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      lastTouchTime = Date.now();
      handler();
    },
    { passive: false }
  );
  element.addEventListener('click', (e) => {
    if (Date.now() - lastTouchTime < 450) return;
    e.stopPropagation();
    handler();
  });
}

bindMultiTouchTap(el('hud-gadget-btn'), () => {
  pendingGadget = true;
});
bindMultiTouchTap(el('hud-hyper-btn'), () => {
  pendingHyper = true;
});
bindMultiTouchTap(el('hud-pin-btn'), () => {
  el('pin-tray').classList.toggle('hidden');
});
document.querySelectorAll('.pin-choice').forEach((btn) => {
  bindMultiTouchTap(btn, () => {
    if (engine) engine.triggerPin(engine.player, btn.dataset.pin);
    el('pin-tray').classList.add('hidden');
  });
});

// ===== MULTI-TOUCH TWIN-STICK CONTROLS (WALK + SHOOT/SUPER/GADGET/HYPER SIMULTANEOUSLY!) =====
const moveZone = el('touch-move-zone');
const moveBase = el('move-joy-base');
const moveKnob = el('move-joy-knob');

moveZone.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    if (touchMove.active) return;
    const t = e.changedTouches[0];
    touchMove.active = true;
    touchMove.id = t.identifier;
    touchMove.originX = t.clientX;
    touchMove.originY = t.clientY;

    const zoneRect = moveZone.getBoundingClientRect();
    moveBase.style.left = `${t.clientX - zoneRect.left - 56}px`;
    moveBase.style.top = `${t.clientY - zoneRect.top - 56}px`;
    moveBase.style.bottom = 'auto';
    updateMoveStick(t);
  },
  { passive: false }
);

moveZone.addEventListener(
  'touchmove',
  (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === touchMove.id) updateMoveStick(t);
    }
  },
  { passive: false }
);

const endMoveTouch = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === touchMove.id) {
      touchMove.active = false;
      touchMove.id = null;
      touchMove.dx = 0;
      touchMove.dy = 0;
      moveKnob.style.transform = 'translate(-50%, -50%)';
    }
  }
};
moveZone.addEventListener('touchend', endMoveTouch);
moveZone.addEventListener('touchcancel', endMoveTouch);

function updateMoveStick(touch) {
  const maxR = MOVE_STICK_MAX_RADIUS;
  let dx = touch.clientX - touchMove.originX;
  let dy = touch.clientY - touchMove.originY;
  const d = Math.hypot(dx, dy);
  if (d > maxR) {
    dx = (dx / d) * maxR;
    dy = (dy / d) * maxR;
  }
  // Gentle 8px move deadzone so slight thumb wobble stays steady
  if (d < 8) {
    touchMove.dx = 0;
    touchMove.dy = 0;
  } else {
    touchMove.dx = dx / maxR;
    touchMove.dy = dy / maxR;
  }
  const visR = Math.min(34, (d / maxR) * 34);
  const ang = Math.atan2(dy, dx);
  moveKnob.style.transform = `translate(calc(-50% + ${Math.cos(ang) * visR}px), calc(-50% + ${Math.sin(ang) * visR}px))`;
}

function bindAimStick(element, knobEl, stickState, isSuper) {
  let lastTouchTime = 0;

  // Desktop click fallback -> Auto-Aim / Auto-Super (suppressed right after mobile touch)
  element.addEventListener('click', () => {
    if (Date.now() - lastTouchTime < 450) return;
    if (isSuper) pendingAutoSuper = true;
    else pendingAutoAim = true;
  });

  element.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      lastTouchTime = Date.now();
      if (stickState.active) return;
      const t = e.changedTouches[0];
      // Anchor origin to exact thumb landing spot so aim NEVER jumps off-center!
      stickState.active = true;
      stickState.id = t.identifier;
      stickState.originX = t.clientX;
      stickState.originY = t.clientY;
      stickState.activeAim = false;
      stickState.magnitude = 0;
      stickState.angle = 0;
      stickState.hasSmooth = false;
      stickState.maxPull = 0;
    },
    { passive: false }
  );

  element.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (t.identifier !== stickState.id) continue;
        const rawDx = t.clientX - stickState.originX;
        const rawDy = t.clientY - stickState.originY;
        const rawDist = Math.hypot(rawDx, rawDy);
        stickState.maxPull = Math.max(stickState.maxPull, rawDist);

        const res = computeAimStick(rawDx, rawDy, AIM_STICK_MAX_RADIUS, AIM_STICK_DEADZONE);
        stickState.activeAim = res.activeAim;
        stickState.magnitude = res.magnitude;
        if (res.activeAim) {
          stickState.angle = res.angle;
        }
        knobEl.style.transform = `translate(calc(-50% + ${res.visualX}px), calc(-50% + ${res.visualY}px))`;
      }
    },
    { passive: false }
  );

  const endStick = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== stickState.id) continue;
      lastTouchTime = Date.now();
      if (engine) {
        if (stickState.maxPull < AIM_STICK_DEADZONE) {
          // Quick tap -> Auto-Aim / Auto-Super!
          if (isSuper) pendingAutoSuper = true;
          else pendingAutoAim = true;
        } else if (stickState.activeAim) {
          // Released while aiming outside deadzone -> Fire smoothly along aimed angle & progressive distance!
          const cfg = isSuper ? engine.player.def.superAbility : engine.player.def.attack;
          pendingManualShot = {
            angle: stickState.hasSmooth ? stickState.smoothAngle : stickState.angle,
            dist: Math.max(48, stickState.magnitude * (cfg.range || 340)),
            isSuper,
          };
        }
        // If dragged out and brought back inside center deadzone -> cancels shot just like real Brawl Stars!
      }
      stickState.active = false;
      stickState.id = null;
      stickState.activeAim = false;
      stickState.magnitude = 0;
      stickState.hasSmooth = false;
      stickState.maxPull = 0;
      knobEl.style.transform = 'translate(-50%, -50%)';
    }
  };
  element.addEventListener('touchend', endStick);
  element.addEventListener('touchcancel', endStick);
}

bindAimStick(el('touch-attack-zone'), el('attack-joy-knob'), touchAttack, false);
bindAimStick(el('hud-super-btn'), el('super-joy-knob'), touchSuper, true);

// ===== BOOT =====
renderVersionBadges();
updateLobbyUI();
animFrameId = requestAnimationFrame(loop);
