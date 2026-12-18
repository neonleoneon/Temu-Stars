import { BRAWLERS } from '../data/brawlers.js';

export const STARR_DROP_RARITIES = [
  { id: 'rare', label: 'RARE', color: '#4cd137', glow: '#7bed9f', bg: '#1e8449' },
  { id: 'super_rare', label: 'SUPER RARE', color: '#00a8ff', glow: '#70a1ff', bg: '#0c59a8' },
  { id: 'epic', label: 'EPIC', color: '#be2edd', glow: '#e056fd', bg: '#6c2282' },
  { id: 'mythic', label: 'MYTHIC', color: '#ff3f34', glow: '#ff6b81', bg: '#a31621' },
  { id: 'legendary', label: 'LEGENDARY', color: '#ffd32a', glow: '#fff200', bg: '#b37400' },
];

/**
 * Authentic Brawl Stars 4-Tap Starr Drop session!
 * Starts at Rare with 4 taps remaining.
 * Each of the 4 taps has a chance to upgrade the Starr Drop's rarity (even multiple tiers!).
 * On the final tap (when tapsLeft reaches 0 -> open), it cracks open and grants scaled rewards.
 */
export function createStarrDropSession({ free = false, guaranteedMinTier = 0 } = {}) {
  const tierIndex = Math.max(0, Math.min(STARR_DROP_RARITIES.length - 1, guaranteedMinTier));
  return {
    free,
    tierIndex,
    tapsLeft: 4,
    opened: false,
    lastUpgraded: false,
    reward: null,
  };
}

/**
 * Performs a single tap on an active Starr Drop session.
 * Returns { upgraded, opened, tier, tapsLeft, reward }.
 */
export function tapStarrDrop(session, profile, rng = Math.random) {
  if (session.opened) {
    return {
      upgraded: false,
      opened: true,
      tier: STARR_DROP_RARITIES[session.tierIndex],
      tapsLeft: 0,
      reward: session.reward,
    };
  }

  // Upgrade taps (4 taps total before opening)
  if (session.tapsLeft > 0) {
    session.tapsLeft -= 1;
    let upgraded = false;

    // Upgrade probability tapers realistically by current tier (authentic feel, exciting Legendaries!)
    const upgradeChances = [0.42, 0.34, 0.25, 0.18, 0];
    const chance = upgradeChances[session.tierIndex] || 0;
    const roll = rng();

    if (roll < chance && session.tierIndex < STARR_DROP_RARITIES.length - 1) {
      session.tierIndex += 1;
      upgraded = true;
      // Lucky double-jump on ultra-low roll!
      if (roll < chance * 0.16 && session.tierIndex < STARR_DROP_RARITIES.length - 1) {
        session.tierIndex += 1;
      }
    }

    session.lastUpgraded = upgraded;
    return {
      upgraded,
      opened: false,
      tier: STARR_DROP_RARITIES[session.tierIndex],
      tapsLeft: session.tapsLeft,
      reward: null,
    };
  }

  // 5th tap -> OPEN THE STARR DROP!
  session.opened = true;
  session.lastUpgraded = false;
  const tier = STARR_DROP_RARITIES[session.tierIndex];
  const reward = grantStarrDropReward(profile, tier.id, rng);
  session.reward = reward;

  return {
    upgraded: false,
    opened: true,
    tier,
    tapsLeft: 0,
    reward,
  };
}

function grantStarrDropReward(profile, tierId, rng) {
  const locked = BRAWLERS.filter((b) => !profile.brawlers[b.id]?.unlocked);

  if (tierId === 'legendary') {
    if (locked.length > 0 && rng() < 0.65) {
      // Prefer epic/mythic/legendary unlocks from Legendary Starr Drops
      const highLocked = locked.filter((b) => ['epic', 'mythic', 'legendary'].includes(b.rarity));
      const pool = highLocked.length > 0 ? highLocked : locked;
      const pick = pool[Math.floor(rng() * pool.length)];
      profile.brawlers[pick.id].unlocked = true;
      return {
        type: 'brawler',
        icon: '🌟',
        title: `NEW BRAWLER: ${pick.name}!`,
        detail: `${pick.title} unlocked!`,
        brawlerUnlocked: pick.id,
      };
    }
    const coins = 500 + Math.floor(rng() * 350);
    const gems = 15 + Math.floor(rng() * 15);
    profile.coins += coins;
    profile.gems += gems;
    return {
      type: 'jackpot',
      icon: '👑',
      title: `+${coins} COINS & +${gems} GEMS!`,
      detail: 'Legendary Starr Drop Jackpot!',
    };
  }

  if (tierId === 'mythic') {
    if (locked.length > 0 && rng() < 0.42) {
      const pick = locked[Math.floor(rng() * locked.length)];
      profile.brawlers[pick.id].unlocked = true;
      return {
        type: 'brawler',
        icon: '🔥',
        title: `NEW BRAWLER: ${pick.name}!`,
        detail: 'Mythic Starr Drop Unlock!',
        brawlerUnlocked: pick.id,
      };
    }
    const pp = 180 + Math.floor(rng() * 120);
    const coins = 220 + Math.floor(rng() * 140);
    profile.powerPoints = (profile.powerPoints || 0) + pp;
    profile.coins += coins;
    return {
      type: 'bundle',
      icon: '⚡',
      title: `+${coins} COINS & +${pp} POWER POINTS`,
      detail: 'Mythic Starr Drop Reward!',
    };
  }

  if (tierId === 'epic') {
    const roll = rng();
    if (roll < 0.35) {
      const gems = 8 + Math.floor(rng() * 8);
      const coins = 150 + Math.floor(rng() * 100);
      profile.gems += gems;
      profile.coins += coins;
      return {
        type: 'gems',
        icon: '💎',
        title: `+${gems} GEMS & +${coins} COINS`,
        detail: 'Epic Starr Drop!',
      };
    }
    const pp = 110 + Math.floor(rng() * 90);
    profile.powerPoints = (profile.powerPoints || 0) + pp;
    return {
      type: 'power_points',
      icon: '⚡',
      title: `+${pp} POWER POINTS`,
      detail: 'Upgrade your favorite Brawlers!',
    };
  }

  if (tierId === 'super_rare') {
    if (rng() < 0.5) {
      const coins = 120 + Math.floor(rng() * 80);
      profile.coins += coins;
      return { type: 'coins', icon: '🪙', title: `+${coins} COINS`, detail: 'Super Rare Starr Drop!' };
    }
    const pp = 65 + Math.floor(rng() * 55);
    profile.powerPoints = (profile.powerPoints || 0) + pp;
    return { type: 'power_points', icon: '⚡', title: `+${pp} POWER POINTS`, detail: 'Super Rare Starr Drop!' };
  }

  // Rare
  if (rng() < 0.55) {
    const coins = 55 + Math.floor(rng() * 50);
    profile.coins += coins;
    return { type: 'coins', icon: '🪙', title: `+${coins} COINS`, detail: 'Rare Starr Drop!' };
  }
  const pp = 35 + Math.floor(rng() * 35);
  profile.powerPoints = (profile.powerPoints || 0) + pp;
  return { type: 'power_points', icon: '⚡', title: `+${pp} POWER POINTS`, detail: 'Rare Starr Drop!' };
}
