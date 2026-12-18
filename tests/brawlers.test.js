import { describe, it, expect } from 'vitest';
import { BRAWLERS, getBrawlerById, getBrawlerRank, getScaledStats, RARITIES } from '../src/data/brawlers.js';

describe('Brawler definitions', () => {
  it('defines 12 iconic Brawl Stars brawlers with Gadgets, Star Powers, and Hypercharges', () => {
    expect(BRAWLERS.length).toBe(12);
    const names = BRAWLERS.map((b) => b.name);
    expect(names).toEqual([
      'SHELLY',
      'NITA',
      'COLT',
      'EL PRIMO',
      'BARLEY',
      'POCO',
      'BULL',
      'PIPER',
      'MORTIS',
      'SPIKE',
      'CROW',
      'LEON',
    ]);

    for (const b of BRAWLERS) {
      expect(b.baseHp).toBeGreaterThan(1000);
      expect(b.speed).toBeGreaterThanOrEqual(155);
      expect(b.speed).toBeLessThanOrEqual(205);
      expect(b.maxAmmo).toBe(3);
      expect(RARITIES[b.rarity]).toBeDefined();
      expect(b.attack.name).toBeTruthy();
      expect(b.superAbility.name).toBeTruthy();
      expect(b.gadget.name).toBeTruthy();
      expect(b.starPower.name).toBeTruthy();
      expect(b.hypercharge.name).toBeTruthy();
    }
  });

  it('scales HP and damage by +10% per power level and calculates Brawler Ranks', () => {
    const shelly = getBrawlerById('shelly');
    const lvl1 = getScaledStats(shelly, 1);
    const lvl11 = getScaledStats(shelly, 11);

    expect(lvl1.maxHp).toBe(shelly.baseHp);
    expect(lvl11.maxHp).toBe(shelly.baseHp * 2);
    expect(lvl11.attackDamage).toBe(shelly.attack.damage * 2);

    expect(getBrawlerRank(0)).toBe(1);
    expect(getBrawlerRank(40)).toBe(5);
    expect(getBrawlerRank(500)).toBe(20);
    expect(getBrawlerRank(1500)).toBe(35);
  });
});
