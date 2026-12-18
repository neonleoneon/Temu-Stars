import { describe, it, expect } from 'vitest';
import {
  claimTrophyRoadReward,
  createDefaultProfile,
  getUnclaimedRoadCount,
  loadProfile,
  recordMatchResult,
  saveProfile,
  unlockBrawler,
  upgradeBrawler,
} from '../src/engine/storage.js';

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
}

describe('Player progression, Trophy Road, and storage', () => {
  it('creates default profile with starter brawlers unlocked and 1 welcome Starr Drop', () => {
    const mockStorage = createMockStorage();
    const profile = createDefaultProfile();
    expect(profile.brawlers.shelly.unlocked).toBe(true);
    expect(profile.brawlers.nita.unlocked).toBe(true);
    expect(profile.brawlers.spike.unlocked).toBe(false);
    expect(profile.pendingStarrDrops).toBe(1);

    profile.playerName = 'TESTER';
    saveProfile(profile, mockStorage);
    const loaded = loadProfile(mockStorage);
    expect(loaded.playerName).toBe('TESTER');
  });

  it('migrates legacy brawler IDs cleanly when loading older saved profiles', () => {
    const mockStorage = createMockStorage();
    mockStorage.setItem(
      'temu_stars_profile_v1',
      JSON.stringify({
        selectedBrawlerId: 'shella',
        brawlers: { shella: { unlocked: true, powerLevel: 4, trophies: 42 } },
      })
    );
    const loaded = loadProfile(mockStorage);
    expect(loaded.selectedBrawlerId).toBe('shelly');
    expect(loaded.brawlers.shelly.powerLevel).toBe(4);
    expect(loaded.brawlers.shelly.trophies).toBe(42);
  });

  it('unlocks and upgrades brawlers using Coins and Power Points', () => {
    const profile = createDefaultProfile();
    profile.coins = 500;
    profile.powerPoints = 100;

    const unlockRes = unlockBrawler(profile, 'barley');
    expect(unlockRes.ok).toBe(true);
    expect(profile.brawlers.barley.unlocked).toBe(true);

    const upRes = upgradeBrawler(profile, 'barley');
    expect(upRes.ok).toBe(true);
    expect(profile.brawlers.barley.powerLevel).toBe(2);
    expect(profile.powerPoints).toBe(70);
  });

  it('awards Daily Win Starr Drops and Trophy Road milestone rewards', () => {
    const profile = createDefaultProfile();
    const startDrops = profile.pendingStarrDrops;

    // 1st win grants a Daily Starr Drop + 12 trophies (unlocking tr_10!)
    const rec = recordMatchResult(profile, {
      brawlerId: 'shelly',
      victory: true,
      trophyDelta: 12,
      coinReward: 95,
      ppReward: 35,
    });
    expect(rec.earnedStarrDrop).toBe(true);
    expect(profile.pendingStarrDrops).toBe(startDrops + 1);
    expect(getUnclaimedRoadCount(profile)).toBe(1);

    const claim = claimTrophyRoadReward(profile, 'tr_10');
    expect(claim.ok).toBe(true);
    expect(getUnclaimedRoadCount(profile)).toBe(0);
  });
});

import { buyShopOffer, claimBrawlPassTier, claimQuestReward } from '../src/engine/storage.js';

describe('Shop, Brawl Pass, Quests, and Win Streak', () => {
  it('claims Daily Freebie once and buys Coin/Gem shop offers', () => {
    const profile = createDefaultProfile();
    const startCoins = profile.coins;
    const startDrops = profile.pendingStarrDrops;

    const free1 = buyShopOffer(profile, 'daily_freebie');
    expect(free1.ok).toBe(true);
    expect(profile.coins).toBe(startCoins + 100);
    expect(profile.pendingStarrDrops).toBe(startDrops + 1);

    const free2 = buyShopOffer(profile, 'daily_freebie');
    expect(free2.ok).toBe(false);

    const buyPP = buyShopOffer(profile, 'pp_pack');
    expect(buyPP.ok).toBe(true);
    expect(profile.powerPoints).toBeGreaterThan(200);
  });

  it('tracks Win Streak bonus trophies, Brawl Pass XP tiers, and Quest rewards', () => {
    const profile = createDefaultProfile();
    recordMatchResult(profile, { brawlerId: 'shelly', victory: true, trophyDelta: 8, coinReward: 95, kills: 3 });
    const win2 = recordMatchResult(profile, {
      brawlerId: 'shelly',
      victory: true,
      trophyDelta: 8,
      coinReward: 95,
      kills: 2,
    });
    expect(profile.winStreak).toBe(2);
    expect(win2.streakBonus).toBe(1);
    expect(profile.brawlPassXp).toBe(240);

    // Claim Tier 1 Brawl Pass (100 XP) and Win 2 Battles Quest
    expect(claimBrawlPassTier(profile, 1).ok).toBe(true);
    expect(claimQuestReward(profile, 'q_wins').ok).toBe(true);
    expect(profile.brawlPassXp).toBe(490);
  });
});

import { activateBrawlPassPremium, buySkin, equipSkin } from '../src/engine/storage.js';

describe('3D Skins & Dual-Track Brawl Pass Premium', () => {
  it('buys and equips 3D skins and reverts to Classic skin', () => {
    const profile = createDefaultProfile();
    profile.coins = 400;
    const buyRes = buySkin(profile, 'bandita_shelly');
    expect(buyRes.ok).toBe(true);
    expect(profile.ownedSkins).toContain('bandita_shelly');
    expect(profile.equippedSkins.shelly).toBe('bandita_shelly');

    equipSkin(profile, 'shelly', null);
    expect(profile.equippedSkins.shelly).toBeUndefined();
  });

  it('activates Gold Brawl Pass and claims both Free and Premium rewards', () => {
    const profile = createDefaultProfile();
    profile.gems = 60;
    profile.brawlPassXp = 300;

    // Cannot claim premium before activating
    expect(claimBrawlPassTier(profile, 1, 'premium').ok).toBe(false);

    expect(activateBrawlPassPremium(profile).ok).toBe(true);
    expect(profile.brawlPassPremium).toBe(true);
    expect(claimBrawlPassTier(profile, 1, 'free').ok).toBe(true);
    expect(claimBrawlPassTier(profile, 1, 'premium').ok).toBe(true);
  });
});
