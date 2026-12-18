import { describe, it, expect } from 'vitest';
import { BRAWLERS, getBrawlerById, getScaledStats, RARITIES } from '../src/data/brawlers.js';

describe('Brawler definitions', () => {
  it('defines 8 authentic Brawl Stars brawlers with valid attacks and supers', () => {
    expect(BRAWLERS.length).toBe(8);
    const names = BRAWLERS.map((b) => b.name);
    expect(names).toEqual(['SHELLY', 'COLT', 'EL PRIMO', 'BARLEY', 'POCO', 'BULL', 'PIPER', 'SPIKE']);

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
    const shelly = getBrawlerById('shelly');
    const lvl1 = getScaledStats(shelly, 1);
    const lvl11 = getScaledStats(shelly, 11);
    const clamped = getScaledStats(shelly, 99);

    expect(lvl1.maxHp).toBe(shelly.baseHp);
    expect(lvl11.maxHp).toBe(shelly.baseHp * 2);
    expect(lvl11.attackDamage).toBe(shelly.attack.damage * 2);
    expect(clamped.level).toBe(11);
  });
});
