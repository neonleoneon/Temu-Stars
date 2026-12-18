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
