import { describe, it, expect } from 'vitest';
import {
  createDefaultProfile,
  loadProfile,
  openTemuDrop,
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

describe('Player progression and storage', () => {
  it('creates default profile with starter brawlers unlocked and persists it', () => {
    const mockStorage = createMockStorage();
    const profile = createDefaultProfile();
    expect(profile.brawlers.shella.unlocked).toBe(true);
    expect(profile.brawlers.cacto.unlocked).toBe(false);

    profile.playerName = 'TESTER';
    saveProfile(profile, mockStorage);
    const loaded = loadProfile(mockStorage);
    expect(loaded.playerName).toBe('TESTER');
  });

  it('unlocks and upgrades brawlers when enough coins are available', () => {
    const profile = createDefaultProfile();
    profile.coins = 500;

    const unlockRes = unlockBrawler(profile, 'lobbo');
    expect(unlockRes.ok).toBe(true);
    expect(profile.brawlers.lobbo.unlocked).toBe(true);
    expect(profile.coins).toBe(350);

    const upRes = upgradeBrawler(profile, 'lobbo');
    expect(upRes.ok).toBe(true);
    expect(profile.brawlers.lobbo.powerLevel).toBe(2);
    expect(profile.coins).toBe(250);
  });

  it('records match results and clamps trophies at 0', () => {
    const profile = createDefaultProfile();
    recordMatchResult(profile, { brawlerId: 'shella', victory: false, trophyDelta: -10, coinReward: 30 });
    expect(profile.trophies).toBe(0);
    expect(profile.brawlers.shella.trophies).toBe(0);

    recordMatchResult(profile, { brawlerId: 'shella', victory: true, trophyDelta: 8, coinReward: 85 });
    expect(profile.trophies).toBe(8);
    expect(profile.wins).toBe(1);
    expect(profile.matchesPlayed).toBe(2);
  });

  it('opens Temu Drops and deducts 100 coins', () => {
    const profile = createDefaultProfile();
    profile.coins = 100;
    const drop = openTemuDrop(profile, () => 0.95);
    expect(drop.ok).toBe(true);
    expect(drop.tier).toBe('LEGENDARY');
    expect(drop.brawlerUnlocked).toBeTruthy();
    expect(profile.brawlers[drop.brawlerUnlocked].unlocked).toBe(true);
  });
});
