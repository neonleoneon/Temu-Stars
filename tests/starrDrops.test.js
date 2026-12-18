import { describe, it, expect } from 'vitest';
import { createDefaultProfile } from '../src/engine/storage.js';
import { createStarrDropSession, STARR_DROP_RARITIES, tapStarrDrop } from '../src/engine/starrDrops.js';

describe('Authentic 4-Tap Starr Drops', () => {
  it('starts at Rare with 4 upgrade taps and upgrades rarity on lucky taps', () => {
    const profile = createDefaultProfile();
    const session = createStarrDropSession({ free: true });
    expect(session.tierIndex).toBe(0);
    expect(session.tapsLeft).toBe(4);
    expect(session.opened).toBe(false);

    // Deterministic lucky rolls (< 0.1) upgrade on every tap up to Legendary (index 4)
    const tap1 = tapStarrDrop(session, profile, () => 0.1);
    expect(tap1.opened).toBe(false);
    expect(tap1.upgraded).toBe(true);
    expect(tap1.tapsLeft).toBe(3);
    expect(session.tierIndex).toBeGreaterThanOrEqual(1);

    const tap2 = tapStarrDrop(session, profile, () => 0.1);
    const tap3 = tapStarrDrop(session, profile, () => 0.1);
    const tap4 = tapStarrDrop(session, profile, () => 0.1);
    expect(tap4.tapsLeft).toBe(0);
    expect(tap4.opened).toBe(false);
    expect(STARR_DROP_RARITIES[session.tierIndex].id).toBe('legendary');

    // 5th tap cracks open the Starr Drop and grants a Legendary reward!
    const openRes = tapStarrDrop(session, profile, () => 0.2);
    expect(openRes.opened).toBe(true);
    expect(openRes.reward).toBeTruthy();
    expect(openRes.reward.title).toBeTruthy();
  });

  it('stays Rare on unlucky rolls and still opens cleanly on the 5th tap', () => {
    const profile = createDefaultProfile();
    const startCoins = profile.coins;
    const startPP = profile.powerPoints;
    const session = createStarrDropSession();

    for (let i = 0; i < 4; i++) {
      const r = tapStarrDrop(session, profile, () => 0.99);
      expect(r.upgraded).toBe(false);
      expect(r.opened).toBe(false);
    }
    expect(session.tierIndex).toBe(0);

    const openRes = tapStarrDrop(session, profile, () => 0.2);
    expect(openRes.opened).toBe(true);
    expect(openRes.tier.id).toBe('rare');
    expect(profile.coins > startCoins || profile.powerPoints > startPP).toBe(true);
  });
});
