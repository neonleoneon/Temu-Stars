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
    expect(profile.brawlers.shelly.unlocked).toBe(true);
    expect(profile.brawlers.spike.unlocked).toBe(false);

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

  it('unlocks and upgrades brawlers when enough coins are available', () => {
    const profile = createDefaultProfile();
    profile.coins = 500;

    const unlockRes = unlockBrawler(profile, 'barley');
    expect(unlockRes.ok).toBe(true);
    expect(profile.brawlers.barley.unlocked).toBe(true);
    expect(profile.coins).toBe(350);

    const upRes = upgradeBrawler(profile, 'barley');
    expect(upRes.ok).toBe(true);
    expect(profile.brawlers.barley.powerLevel).toBe(2);
    expect(profile.coins).toBe(250);
  });

  it('records match results and clamps trophies at 0', () => {
    const profile = createDefaultProfile();
    recordMatchResult(profile, { brawlerId: 'shelly', victory: false, trophyDelta: -10, coinReward: 30 });
    expect(profile.trophies).toBe(0);
    expect(profile.brawlers.shelly.trophies).toBe(0);

    recordMatchResult(profile, { brawlerId: 'shelly', victory: true, trophyDelta: 8, coinReward: 85 });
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
