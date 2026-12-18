import { BRAWLERS } from '../data/brawlers.js';
import { getSkinById } from '../data/skins.js';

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
  { id: 'tr_10', trophies: 10, league: 'STARR PARK', label: '150 Coins', type: 'coins', amount: 150, icon: '🪙', color: '#f39c12' },
  { id: 'tr_25', trophies: 25, league: 'STARR PARK', label: 'Starr Drop', type: 'starr_drop', amount: 1, icon: '⭐', color: '#2ecc71' },
  { id: 'tr_50', trophies: 50, league: 'WILD WEST', label: '150 Power Points', type: 'power_points', amount: 150, icon: '⚡', color: '#be2edd' },
  { id: 'tr_80', trophies: 80, league: 'WILD WEST', label: '300 Coins', type: 'coins', amount: 300, icon: '🪙', color: '#f39c12' },
  { id: 'tr_120', trophies: 120, league: 'RETROPOLIS', label: '2x Starr Drops', type: 'starr_drop', amount: 2, icon: '⭐', color: '#00a8ff' },
  { id: 'tr_175', trophies: 175, league: 'RETROPOLIS', label: '25 Gems', type: 'gems', amount: 25, icon: '💎', color: '#00d2d3' },
  { id: 'tr_250', trophies: 250, league: 'BRAWL STADIUM', label: '500 Coins', type: 'coins', amount: 500, icon: '🪙', color: '#f39c12' },
  { id: 'tr_350', trophies: 350, league: 'BRAWL STADIUM', label: 'Epic+ Starr Drop', type: 'starr_drop_epic', amount: 1, icon: '🌟', color: '#be2edd' },
  { id: 'tr_500', trophies: 500, league: 'STARR FORCE', label: '60 Gems', type: 'gems', amount: 60, icon: '💎', color: '#00d2d3' },
  { id: 'tr_750', trophies: 750, league: 'STARR FORCE', label: '3x Starr Drops', type: 'starr_drop', amount: 3, icon: '👑', color: '#ffd32a' },
];

export const BRAWL_PASS_TIERS = [
  {
    tier: 1,
    xpReq: 100,
    free: { label: '150 Coins', type: 'coins', amount: 150, icon: '🪙' },
    premium: { label: '2x Starr Drops', type: 'starr_drop', amount: 2, icon: '⭐' },
  },
  {
    tier: 2,
    xpReq: 250,
    free: { label: 'Starr Drop', type: 'starr_drop', amount: 1, icon: '⭐' },
    premium: { label: '250 Power Points', type: 'power_points', amount: 250, icon: '⚡' },
  },
  {
    tier: 3,
    xpReq: 450,
    free: { label: '120 Power Points', type: 'power_points', amount: 120, icon: '⚡' },
    premium: { label: '400 Coins', type: 'coins', amount: 400, icon: '🪙' },
  },
  {
    tier: 4,
    xpReq: 700,
    free: { label: '250 Coins', type: 'coins', amount: 250, icon: '🪙' },
    premium: { label: '25 Gems', type: 'gems', amount: 25, icon: '💎' },
  },
  {
    tier: 5,
    xpReq: 1000,
    free: { label: '20 Gems', type: 'gems', amount: 20, icon: '💎' },
    premium: { label: '3x Starr Drops', type: 'starr_drop', amount: 3, icon: '🌟' },
  },
  {
    tier: 6,
    xpReq: 1350,
    free: { label: '2x Starr Drops', type: 'starr_drop', amount: 2, icon: '⭐' },
    premium: { label: '500 Coins', type: 'coins', amount: 500, icon: '🪙' },
  },
  {
    tier: 7,
    xpReq: 1750,
    free: { label: '300 Power Points', type: 'power_points', amount: 300, icon: '⚡' },
    premium: { label: '400 Power Points', type: 'power_points', amount: 400, icon: '⚡' },
  },
  {
    tier: 8,
    xpReq: 2200,
    free: { label: '500 Coins', type: 'coins', amount: 500, icon: '🪙' },
    premium: { label: '35 Gems', type: 'gems', amount: 35, icon: '💎' },
  },
  {
    tier: 9,
    xpReq: 2700,
    free: { label: '30 Gems', type: 'gems', amount: 30, icon: '💎' },
    premium: { label: '750 Coins', type: 'coins', amount: 750, icon: '🪙' },
  },
  {
    tier: 10,
    xpReq: 3300,
    free: { label: '3x Starr Drops', type: 'starr_drop', amount: 3, icon: '🌟' },
    premium: { label: '5x Starr Drops', type: 'starr_drop', amount: 5, icon: '👑' },
  },
];

export const SHOP_OFFERS = [
  {
    id: 'daily_freebie',
    section: 'DAILY DEALS',
    title: 'DAILY FREEBIE',
    subtitle: '+100 Coins & 1 Starr Drop',
    icon: '🎁',
    currency: 'free',
    cost: 0,
    reward: { coins: 100, starrDrops: 1 },
    tag: 'FREE',
  },
  {
    id: 'pp_pack',
    section: 'DAILY DEALS',
    title: 'POWER POINTS',
    subtitle: '+150 Power Points',
    icon: '⚡',
    currency: 'coins',
    cost: 120,
    reward: { powerPoints: 150 },
    tag: 'DAILY DEAL',
  },
  {
    id: 'starr_bundle',
    section: 'SPECIAL OFFERS',
    title: '3x STARR DROPS',
    subtitle: '3 Upgradeable Starr Drops!',
    icon: '⭐',
    currency: 'coins',
    cost: 240,
    reward: { starrDrops: 3 },
    tag: 'HOT',
  },
  {
    id: 'coin_vault',
    section: 'RESOURCES',
    title: 'COIN VAULT',
    subtitle: '+650 Coins',
    icon: '🪙',
    currency: 'gems',
    cost: 20,
    reward: { coins: 650 },
    tag: 'VALUE',
  },
  {
    id: 'mega_starr_pack',
    section: 'SPECIAL OFFERS',
    title: 'MEGA STARR PACK',
    subtitle: '5x Starr Drops + 200 PP',
    icon: '🌟',
    currency: 'gems',
    cost: 30,
    reward: { starrDrops: 5, powerPoints: 200 },
    tag: 'BEST VALUE',
  },
];

export const QUEST_DEFS = [
  { id: 'q_wins', title: 'Win 2 Battles', target: 2, stat: 'wins', xpReward: 250, icon: '🏆' },
  { id: 'q_kills', title: 'Defeat 5 Enemies', target: 5, stat: 'kills', xpReward: 300, icon: '💥' },
  { id: 'q_dmg', title: 'Deal 15,000 Damage', target: 15000, stat: 'damage', xpReward: 250, icon: '⚔️' },
  { id: 'q_play', title: 'Play 3 Matches', target: 3, stat: 'matches', xpReward: 200, icon: '🎮' },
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
    xpLevel: 1,
    brawlPassXp: 0,
    brawlPassPremium: false,
    claimedPassTiers: [],
    claimedPremiumPassTiers: [],
    trophies: 0,
    coins: 300,
    powerPoints: 120,
    gems: 30,
    wins: 0,
    winStreak: 0,
    dailyWins: 0,
    pendingStarrDrops: 1,
    dailyFreebieClaimed: false,
    claimedRoadIds: [],
    questProgress: { wins: 0, kills: 0, damage: 0, matches: 0 },
    claimedQuestIds: [],
    ownedSkins: [],
    equippedSkins: {},
    clubName: 'TEMU LEGENDS',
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
      winStreak: typeof parsed.winStreak === 'number' ? parsed.winStreak : 0,
      xpLevel: typeof parsed.xpLevel === 'number' ? parsed.xpLevel : 1,
      brawlPassXp: typeof parsed.brawlPassXp === 'number' ? parsed.brawlPassXp : 0,
      brawlPassPremium: Boolean(parsed.brawlPassPremium),
      claimedPassTiers: Array.isArray(parsed.claimedPassTiers) ? parsed.claimedPassTiers : [],
      claimedPremiumPassTiers: Array.isArray(parsed.claimedPremiumPassTiers) ? parsed.claimedPremiumPassTiers : [],
      claimedRoadIds: Array.isArray(parsed.claimedRoadIds) ? parsed.claimedRoadIds : [],
      claimedQuestIds: Array.isArray(parsed.claimedQuestIds) ? parsed.claimedQuestIds : [],
      ownedSkins: Array.isArray(parsed.ownedSkins) ? parsed.ownedSkins : [],
      equippedSkins: parsed.equippedSkins && typeof parsed.equippedSkins === 'object' ? { ...parsed.equippedSkins } : {},
      questProgress: { ...fallback.questProgress, ...(parsed.questProgress || {}) },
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
    // Ignore storage quota errors
  }
}

export function getUpgradeCost(powerLevel) {
  return {
    coins: powerLevel * 80,
    powerPoints: powerLevel * 30,
  };
}

export function getUpgradeableCount(profile) {
  let count = 0;
  for (const b of BRAWLERS) {
    const st = profile.brawlers[b.id];
    if (!st || !st.unlocked || st.powerLevel >= 11) continue;
    const cost = getUpgradeCost(st.powerLevel);
    const missingPP = Math.max(0, cost.powerPoints - (profile.powerPoints || 0));
    if (profile.coins >= cost.coins + missingPP) count++;
  }
  return count;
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

export function buySkin(profile, skinId) {
  const skin = getSkinById(skinId);
  if (!skin) return { ok: false, reason: 'Unknown skin' };
  if (!Array.isArray(profile.ownedSkins)) profile.ownedSkins = [];
  if (profile.ownedSkins.includes(skinId)) return { ok: false, reason: 'Already owned' };

  if (skin.currency === 'gems') {
    if (profile.gems < skin.cost) return { ok: false, reason: `Need ${skin.cost} Gems` };
    profile.gems -= skin.cost;
  } else {
    if (profile.coins < skin.cost) return { ok: false, reason: `Need ${skin.cost} Coins` };
    profile.coins -= skin.cost;
  }

  profile.ownedSkins.push(skinId);
  if (!profile.equippedSkins) profile.equippedSkins = {};
  profile.equippedSkins[skin.brawlerId] = skinId;
  return { ok: true, skin };
}

export function equipSkin(profile, brawlerId, skinId = null) {
  if (!profile.equippedSkins) profile.equippedSkins = {};
  if (!skinId) {
    delete profile.equippedSkins[brawlerId];
    return { ok: true };
  }
  if (!(profile.ownedSkins || []).includes(skinId)) {
    return { ok: false, reason: 'Skin not owned' };
  }
  profile.equippedSkins[brawlerId] = skinId;
  return { ok: true };
}

export function buyShopOffer(profile, offerId) {
  const offer = SHOP_OFFERS.find((o) => o.id === offerId);
  if (!offer) return { ok: false, reason: 'Unknown offer' };

  if (offer.currency === 'free') {
    if (profile.dailyFreebieClaimed) return { ok: false, reason: 'Already claimed today!' };
    profile.dailyFreebieClaimed = true;
  } else if (offer.currency === 'coins') {
    if (profile.coins < offer.cost) return { ok: false, reason: `Need ${offer.cost} Coins!` };
    profile.coins -= offer.cost;
  } else if (offer.currency === 'gems') {
    if (profile.gems < offer.cost) return { ok: false, reason: `Need ${offer.cost} Gems!` };
    profile.gems -= offer.cost;
  }

  if (offer.reward.coins) profile.coins += offer.reward.coins;
  if (offer.reward.powerPoints) profile.powerPoints = (profile.powerPoints || 0) + offer.reward.powerPoints;
  if (offer.reward.gems) profile.gems += offer.reward.gems;
  if (offer.reward.starrDrops) profile.pendingStarrDrops = (profile.pendingStarrDrops || 0) + offer.reward.starrDrops;

  return { ok: true, offer };
}

export function activateBrawlPassPremium(profile) {
  const cost = 50;
  if (profile.brawlPassPremium) return { ok: false, reason: 'Already active!' };
  if (profile.gems < cost) return { ok: false, reason: `Need ${cost} Gems` };
  profile.gems -= cost;
  profile.brawlPassPremium = true;
  return { ok: true };
}

export function recordMatchResult(
  profile,
  { brawlerId, victory, trophyDelta, coinReward, ppReward = 25, kills = 0, damageDealt = 0 }
) {
  const bState = profile.brawlers[brawlerId];
  profile.matchesPlayed += 1;

  if (!profile.questProgress) profile.questProgress = { wins: 0, kills: 0, damage: 0, matches: 0 };
  profile.questProgress.matches += 1;
  profile.questProgress.kills += kills;
  profile.questProgress.damage += damageDealt;

  let streakBonus = 0;
  let earnedStarrDrop = false;
  if (victory) {
    profile.wins += 1;
    profile.questProgress.wins += 1;
    profile.winStreak = (profile.winStreak || 0) + 1;
    if (profile.winStreak >= 2) {
      streakBonus = Math.min(5, profile.winStreak - 1);
    }

    profile.dailyWins = (profile.dailyWins || 0) + 1;
    if (DAILY_WIN_MILESTONES.includes(profile.dailyWins)) {
      profile.pendingStarrDrops = (profile.pendingStarrDrops || 0) + 1;
      earnedStarrDrop = true;
    }
    if (profile.dailyWins >= 8) {
      profile.dailyWins = 0;
    }
  } else {
    profile.winStreak = 0;
  }

  const totalTrophyDelta = trophyDelta + streakBonus;
  const prevBrawlerTrophies = bState ? bState.trophies : 0;
  const nextBrawlerTrophies = Math.max(0, prevBrawlerTrophies + totalTrophyDelta);
  const actualDelta = nextBrawlerTrophies - prevBrawlerTrophies;

  if (bState) {
    bState.trophies = nextBrawlerTrophies;
  }
  profile.trophies = Math.max(0, profile.trophies + actualDelta);
  profile.coins += coinReward;
  profile.powerPoints = (profile.powerPoints || 0) + ppReward;

  const xpGain = victory ? 120 : 60;
  profile.brawlPassXp = (profile.brawlPassXp || 0) + xpGain;
  profile.xpLevel = 1 + Math.floor(profile.brawlPassXp / 200);

  return { trophyDelta: actualDelta, streakBonus, coinReward, ppReward, xpGain, earnedStarrDrop };
}

function grantSimpleReward(profile, reward) {
  if (reward.type === 'coins') profile.coins += reward.amount;
  else if (reward.type === 'power_points') profile.powerPoints = (profile.powerPoints || 0) + reward.amount;
  else if (reward.type === 'gems') profile.gems += reward.amount;
  else if (reward.type === 'starr_drop' || reward.type === 'starr_drop_epic') {
    profile.pendingStarrDrops = (profile.pendingStarrDrops || 0) + reward.amount;
  }
}

export function claimTrophyRoadReward(profile, milestoneId) {
  const milestone = TROPHY_ROAD.find((m) => m.id === milestoneId);
  if (!milestone) return { ok: false, reason: 'Unknown milestone' };
  if (profile.trophies < milestone.trophies) return { ok: false, reason: 'Not enough trophies' };
  if (!Array.isArray(profile.claimedRoadIds)) profile.claimedRoadIds = [];
  if (profile.claimedRoadIds.includes(milestoneId)) return { ok: false, reason: 'Already claimed' };

  profile.claimedRoadIds.push(milestoneId);
  grantSimpleReward(profile, milestone);
  return { ok: true, milestone };
}

export function claimBrawlPassTier(profile, tierNum, track = 'free') {
  const tier = BRAWL_PASS_TIERS.find((t) => t.tier === tierNum);
  if (!tier) return { ok: false, reason: 'Unknown tier' };
  if ((profile.brawlPassXp || 0) < tier.xpReq) return { ok: false, reason: 'Not enough XP' };

  if (track === 'premium') {
    if (!profile.brawlPassPremium) return { ok: false, reason: 'Unlock Brawl Pass first!' };
    if (!Array.isArray(profile.claimedPremiumPassTiers)) profile.claimedPremiumPassTiers = [];
    if (profile.claimedPremiumPassTiers.includes(tierNum)) return { ok: false, reason: 'Already claimed' };
    profile.claimedPremiumPassTiers.push(tierNum);
    grantSimpleReward(profile, tier.premium);
    return { ok: true, tier, reward: tier.premium };
  }

  if (!Array.isArray(profile.claimedPassTiers)) profile.claimedPassTiers = [];
  if (profile.claimedPassTiers.includes(tierNum)) return { ok: false, reason: 'Already claimed' };

  profile.claimedPassTiers.push(tierNum);
  grantSimpleReward(profile, tier.free);
  return { ok: true, tier, reward: tier.free };
}

export function claimQuestReward(profile, questId) {
  const q = QUEST_DEFS.find((x) => x.id === questId);
  if (!q) return { ok: false, reason: 'Unknown quest' };
  if (!Array.isArray(profile.claimedQuestIds)) profile.claimedQuestIds = [];
  if (profile.claimedQuestIds.includes(questId)) return { ok: false, reason: 'Already claimed' };
  const progress = profile.questProgress?.[q.stat] || 0;
  if (progress < q.target) return { ok: false, reason: 'Quest not finished' };

  profile.claimedQuestIds.push(questId);
  profile.brawlPassXp = (profile.brawlPassXp || 0) + q.xpReward;
  profile.xpLevel = 1 + Math.floor(profile.brawlPassXp / 200);
  return { ok: true, xpReward: q.xpReward };
}

export function getBrawlPassProgress(profile) {
  const xp = profile.brawlPassXp || 0;
  let currentTier = 0;
  let nextReq = BRAWL_PASS_TIERS[0].xpReq;
  for (const t of BRAWL_PASS_TIERS) {
    if (xp >= t.xpReq) currentTier = t.tier;
    else {
      nextReq = t.xpReq;
      break;
    }
  }
  return { currentTier, xp, nextReq };
}

export function getUnclaimedRoadCount(profile) {
  const claimed = new Set(profile.claimedRoadIds || []);
  return TROPHY_ROAD.filter((m) => profile.trophies >= m.trophies && !claimed.has(m.id)).length;
}

export function getNextTrophyMilestone(profile) {
  for (const m of TROPHY_ROAD) {
    if (profile.trophies < m.trophies) return m.trophies;
  }
  return TROPHY_ROAD[TROPHY_ROAD.length - 1].trophies;
}
