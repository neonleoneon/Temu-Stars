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

export const TROPHY_ROAD = [
  { id: 'tr_10', trophies: 10, label: '100 Coins', type: 'coins', amount: 100, icon: '🪙' },
  { id: 'tr_25', trophies: 25, label: '1x Starr Drop', type: 'starr_drop', amount: 1, icon: '⭐' },
  { id: 'tr_50', trophies: 50, label: '120 Power Points', type: 'power_points', amount: 120, icon: '⚡' },
  { id: 'tr_80', trophies: 80, label: '250 Coins', type: 'coins', amount: 250, icon: '🪙' },
  { id: 'tr_120', trophies: 120, label: '2x Starr Drops', type: 'starr_drop', amount: 2, icon: '⭐' },
  { id: 'tr_175', trophies: 175, label: '20 Gems', type: 'gems', amount: 20, icon: '💎' },
  { id: 'tr_250', trophies: 250, label: '450 Coins', type: 'coins', amount: 450, icon: '🪙' },
  { id: 'tr_350', trophies: 350, label: 'Epic+ Starr Drop', type: 'starr_drop_epic', amount: 1, icon: '🌟' },
  { id: 'tr_500', trophies: 500, label: '50 Gems', type: 'gems', amount: 50, icon: '💎' },
];

export const DAILY_WIN_MILESTONES = [1, 4, 8];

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
    coins: 300,
    powerPoints: 120,
    gems: 30,
    wins: 0,
    dailyWins: 0,
    pendingStarrDrops: 1, // Welcome free Starr Drop!
    claimedRoadIds: [],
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
      powerPoints: typeof parsed.powerPoints === 'number' ? parsed.powerPoints : fallback.powerPoints,
      pendingStarrDrops: typeof parsed.pendingStarrDrops === 'number' ? parsed.pendingStarrDrops : 1,
      dailyWins: typeof parsed.dailyWins === 'number' ? parsed.dailyWins : 0,
      claimedRoadIds: Array.isArray(parsed.claimedRoadIds) ? parsed.claimedRoadIds : [],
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
  return {
    coins: powerLevel * 80,
    powerPoints: powerLevel * 30,
  };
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
  const pp = profile.powerPoints || 0;

  if (profile.coins < cost.coins) {
    return { ok: false, reason: `Need ${cost.coins} Coins` };
  }
  // Allow upgrading with Coins + Power Points (or pure Coins if missing PP at 1:1 coin conversion)
  const missingPP = Math.max(0, cost.powerPoints - pp);
  const totalCoinCost = cost.coins + missingPP;
  if (profile.coins < totalCoinCost) {
    return { ok: false, reason: `Need ${cost.powerPoints} Power Points & ${cost.coins} Coins` };
  }

  const usedPP = Math.min(pp, cost.powerPoints);
  profile.powerPoints = pp - usedPP;
  profile.coins -= totalCoinCost;
  state.powerLevel += 1;
  return { ok: true, newLevel: state.powerLevel, coinsSpent: totalCoinCost, ppSpent: usedPP };
}

export function recordMatchResult(profile, { brawlerId, victory, trophyDelta, coinReward, ppReward = 25 }) {
  const bState = profile.brawlers[brawlerId];
  profile.matchesPlayed += 1;

  let earnedStarrDrop = false;
  if (victory) {
    profile.wins += 1;
    profile.dailyWins = (profile.dailyWins || 0) + 1;
    if (DAILY_WIN_MILESTONES.includes(profile.dailyWins)) {
      profile.pendingStarrDrops = (profile.pendingStarrDrops || 0) + 1;
      earnedStarrDrop = true;
    }
    if (profile.dailyWins >= 8) {
      // Loop daily track smoothly after 8 wins so players keep earning Starr Drops!
      profile.dailyWins = 0;
    }
  }

  const prevBrawlerTrophies = bState ? bState.trophies : 0;
  const nextBrawlerTrophies = Math.max(0, prevBrawlerTrophies + trophyDelta);
  const actualDelta = nextBrawlerTrophies - prevBrawlerTrophies;

  if (bState) {
    bState.trophies = nextBrawlerTrophies;
  }
  profile.trophies = Math.max(0, profile.trophies + actualDelta);
  profile.coins += coinReward;
  profile.powerPoints = (profile.powerPoints || 0) + ppReward;

  return { trophyDelta: actualDelta, coinReward, ppReward, earnedStarrDrop };
}

export function claimTrophyRoadReward(profile, milestoneId) {
  const milestone = TROPHY_ROAD.find((m) => m.id === milestoneId);
  if (!milestone) return { ok: false, reason: 'Unknown milestone' };
  if (profile.trophies < milestone.trophies) return { ok: false, reason: 'Not enough trophies' };
  if (!Array.isArray(profile.claimedRoadIds)) profile.claimedRoadIds = [];
  if (profile.claimedRoadIds.includes(milestoneId)) return { ok: false, reason: 'Already claimed' };

  profile.claimedRoadIds.push(milestoneId);
  if (milestone.type === 'coins') profile.coins += milestone.amount;
  else if (milestone.type === 'power_points') profile.powerPoints = (profile.powerPoints || 0) + milestone.amount;
  else if (milestone.type === 'gems') profile.gems += milestone.amount;
  else if (milestone.type === 'starr_drop' || milestone.type === 'starr_drop_epic') {
    profile.pendingStarrDrops = (profile.pendingStarrDrops || 0) + milestone.amount;
  }

  return { ok: true, milestone };
}

export function getUnclaimedRoadCount(profile) {
  const claimed = new Set(profile.claimedRoadIds || []);
  return TROPHY_ROAD.filter((m) => profile.trophies >= m.trophies && !claimed.has(m.id)).length;
}
