import { BRAWLERS } from '../data/brawlers.js';

const STORAGE_KEY = 'temu_stars_profile_v1';

const LEGACY_ID_MAP = {
  shella: 'shelly',
  bolto: 'colt',
  el_temo: 'el_primo',
  lobbo: 'barley',
  strumo: 'poco',
  bully: 'bull',
  snipa: 'piper',
  cacto: 'spike',
};

export function createDefaultProfile() {
  const brawlers = {};
  for (const b of BRAWLERS) {
    brawlers[b.id] = {
      unlocked: b.unlockCost === 0,
      powerLevel: 1,
      trophies: 0,
    };
  }
  return {
    playerName: 'BRAWLER',
    trophies: 0,
    coins: 250,
    gems: 30,
    wins: 0,
    matchesPlayed: 0,
    selectedBrawlerId: 'shelly',
    selectedModeId: 'gem_grab',
    soundEnabled: true,
    brawlers,
  };
}

export function loadProfile(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const fallback = createDefaultProfile();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const migratedSelected = LEGACY_ID_MAP[parsed.selectedBrawlerId] || parsed.selectedBrawlerId || 'shelly';
    const merged = {
      ...fallback,
      ...parsed,
      selectedBrawlerId: BRAWLERS.some((b) => b.id === migratedSelected) ? migratedSelected : 'shelly',
      brawlers: { ...fallback.brawlers },
    };
    if (parsed.brawlers && typeof parsed.brawlers === 'object') {
      for (const [oldId, newId] of Object.entries(LEGACY_ID_MAP)) {
        if (parsed.brawlers[oldId] && !parsed.brawlers[newId]) {
          parsed.brawlers[newId] = parsed.brawlers[oldId];
        }
      }
      for (const b of BRAWLERS) {
        if (parsed.brawlers[b.id]) {
          merged.brawlers[b.id] = {
            ...fallback.brawlers[b.id],
            ...parsed.brawlers[b.id],
          };
        }
      }
    }
    return merged;
  } catch {
    return fallback;
  }
}

export function saveProfile(profile, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota/storage errors in restricted environments
  }
}

export function getUpgradeCost(powerLevel) {
  return powerLevel * 100;
}

export function unlockBrawler(profile, brawlerId) {
  const def = BRAWLERS.find((b) => b.id === brawlerId);
  if (!def) return { ok: false, reason: 'Unknown brawler' };
  const state = profile.brawlers[brawlerId];
  if (state.unlocked) return { ok: false, reason: 'Already unlocked' };
  if (profile.coins < def.unlockCost) return { ok: false, reason: 'Not enough coins' };

  profile.coins -= def.unlockCost;
  state.unlocked = true;
  return { ok: true, cost: def.unlockCost };
}

export function upgradeBrawler(profile, brawlerId) {
  const state = profile.brawlers[brawlerId];
  if (!state || !state.unlocked) return { ok: false, reason: 'Brawler locked' };
  if (state.powerLevel >= 11) return { ok: false, reason: 'Max power level' };

  const cost = getUpgradeCost(state.powerLevel);
  if (profile.coins < cost) return { ok: false, reason: 'Not enough coins' };

  profile.coins -= cost;
  state.powerLevel += 1;
  return { ok: true, newLevel: state.powerLevel, cost };
}

export function recordMatchResult(profile, { brawlerId, victory, trophyDelta, coinReward }) {
  const bState = profile.brawlers[brawlerId];
  profile.matchesPlayed += 1;
  if (victory) profile.wins += 1;

  const prevBrawlerTrophies = bState ? bState.trophies : 0;
  const nextBrawlerTrophies = Math.max(0, prevBrawlerTrophies + trophyDelta);
  const actualDelta = nextBrawlerTrophies - prevBrawlerTrophies;

  if (bState) {
    bState.trophies = nextBrawlerTrophies;
  }
  profile.trophies = Math.max(0, profile.trophies + actualDelta);
  profile.coins += coinReward;

  return { trophyDelta: actualDelta, coinReward };
}

export function openTemuDrop(profile, rng = Math.random) {
  const cost = 100;
  if (profile.coins < cost) {
    return { ok: false, reason: 'Need 100 coins to open a Temu Drop!' };
  }
  profile.coins -= cost;

  const roll = rng();
  const locked = BRAWLERS.filter((b) => !profile.brawlers[b.id].unlocked);

  if (roll > 0.82 && locked.length > 0) {
    const pick = locked[Math.floor(rng() * locked.length)];
    profile.brawlers[pick.id].unlocked = true;
    return {
      ok: true,
      tier: 'LEGENDARY',
      color: '#ffe135',
      rewardText: `UNLOCKED ${pick.name}!`,
      brawlerUnlocked: pick.id,
    };
  }
  if (roll > 0.55) {
    const bonusCoins = 180 + Math.floor(rng() * 120);
    const bonusGems = 5 + Math.floor(rng() * 10);
    profile.coins += bonusCoins;
    profile.gems += bonusGems;
    return {
      ok: true,
      tier: 'EPIC',
      color: '#d85eff',
      rewardText: `+${bonusCoins} Coins & +${bonusGems} Gems!`,
    };
  }
  const bonusCoins = 110 + Math.floor(rng() * 80);
  profile.coins += bonusCoins;
  return {
    ok: true,
    tier: 'SUPER RARE',
    color: '#4db8ff',
    rewardText: `+${bonusCoins} Coins!`,
  };
}
