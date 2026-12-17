import { describe, it, expect } from 'vitest';
import { BRAWLERS, getBrawlerById, getScaledStats, RARITIES } from '../src/data/brawlers.js';

describe('Brawler definitions', () => {
  it('defines 8 unique brawlers with valid attacks and supers', () => {
    expect(BRAWLERS.length).toBe(8);
    const ids = new Set(BRAWLERS.map((b) => b.id));
    expect(ids.size).toBe(BRAWLERS.length);

    for (const b of BRAWLERS) {
      expect(b.baseHp).toBeGreaterThan(1000);
      expect(b.speed).toBeGreaterThan(150);
      expect(b.maxAmmo).toBe(3);
      expect(RARITIES[b.rarity]).toBeDefined();
      expect(b.attack.name).toBeTruthy();
      expect(b.superAbility.name).toBeTruthy();
    }
  });

  it('scales HP and damage by +10% per power level (clamped 1..11)', () => {
    const shella = getBrawlerById('shella');
    const lvl1 = getScaledStats(shella, 1);
    const lvl11 = getScaledStats(shella, 11);
    const clamped = getScaledStats(shella, 99);

    expect(lvl1.maxHp).toBe(shella.baseHp);
    expect(lvl11.maxHp).toBe(shella.baseHp * 2);
    expect(lvl11.attackDamage).toBe(shella.attack.damage * 2);
    expect(clamped.level).toBe(11);
  });
});
