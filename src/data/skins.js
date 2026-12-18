/**
 * Authentic Brawl Stars Skins that dynamically restyle each brawler's 3D model
 * in both the 3D Lobby Studio and live 3D Arena matches!
 */
export const BRAWLER_SKINS = [
  {
    id: 'star_shelly',
    brawlerId: 'shelly',
    name: 'STAR SHELLY',
    cost: 25,
    currency: 'gems',
    rarityColor: '#ffdd00',
    palette: { primary: 0x1a1a2e, accent: 0x00d2ff, hair: 0x1e3799, secondary: 0xffdd00 },
  },
  {
    id: 'bandita_shelly',
    brawlerId: 'shelly',
    name: 'BANDITA SHELLY',
    cost: 200,
    currency: 'coins',
    rarityColor: '#4db8ff',
    palette: { primary: 0x222633, accent: 0xe74c3c, hair: 0x1e1e26, secondary: 0xf1c40f },
  },
  {
    id: 'panda_nita',
    brawlerId: 'nita',
    name: 'PANDA NITA',
    cost: 200,
    currency: 'coins',
    rarityColor: '#68ff4d',
    palette: { primary: 0xf8f9fa, accent: 0x1e272e, hair: 0x1e272e, secondary: 0x2ecc71 },
  },
  {
    id: 'outlaw_colt',
    brawlerId: 'colt',
    name: 'OUTLAW COLT',
    cost: 200,
    currency: 'coins',
    rarityColor: '#4db8ff',
    palette: { primary: 0x1e272e, accent: 0xf1c40f, hair: 0xc0392b, secondary: 0xffdd00 },
  },
  {
    id: 'el_rudo_primo',
    brawlerId: 'el_primo',
    name: 'EL RUDO PRIMO',
    cost: 25,
    currency: 'gems',
    rarityColor: '#d85eff',
    palette: { primary: 0x6c3483, accent: 0x1e272e, hair: 0x5b2c6f, secondary: 0xffdd00 },
  },
  {
    id: 'golden_barley',
    brawlerId: 'barley',
    name: 'GOLDEN BARLEY',
    cost: 250,
    currency: 'coins',
    rarityColor: '#ffe135',
    palette: { primary: 0xf1c40f, accent: 0xe67e22, hair: 0xb7950b, secondary: 0xffdd00 },
  },
  {
    id: 'serenade_poco',
    brawlerId: 'poco',
    name: 'SERENADE POCO',
    cost: 25,
    currency: 'gems',
    rarityColor: '#ff4d5a',
    palette: { primary: 0xe84393, accent: 0xffffff, hair: 0xffdd00, secondary: 0xff6b81 },
  },
  {
    id: 'viking_bull',
    brawlerId: 'bull',
    name: 'VIKING BULL',
    cost: 250,
    currency: 'coins',
    rarityColor: '#4db8ff',
    palette: { primary: 0x2980b9, accent: 0xecf0f1, hair: 0xd35400, secondary: 0xbdc3c7 },
  },
  {
    id: 'pink_piper',
    brawlerId: 'piper',
    name: 'PINK PIPER',
    cost: 200,
    currency: 'coins',
    rarityColor: '#d85eff',
    palette: { primary: 0xff6b81, accent: 0xffffff, hair: 0xf4d03f, secondary: 0xff9ff3 },
  },
  {
    id: 'rockabilly_mortis',
    brawlerId: 'mortis',
    name: 'ROCKABILLY MORTIS',
    cost: 30,
    currency: 'gems',
    rarityColor: '#d85eff',
    palette: { primary: 0x1e272e, accent: 0xff3f34, hair: 0x5b2c6f, secondary: 0xf1c40f },
  },
  {
    id: 'sakura_spike',
    brawlerId: 'spike',
    name: 'SAKURA SPIKE',
    cost: 30,
    currency: 'gems',
    rarityColor: '#ff9ff3',
    palette: { primary: 0xff9ff3, accent: 0xff4757, hair: 0xff6b81, secondary: 0xf368e0 },
  },
  {
    id: 'phoenix_crow',
    brawlerId: 'crow',
    name: 'PHOENIX CROW',
    cost: 35,
    currency: 'gems',
    rarityColor: '#ffe135',
    palette: { primary: 0xff9f1a, accent: 0xff3f34, hair: 0xffdd00, secondary: 0xff5722 },
  },
  {
    id: 'shark_leon',
    brawlerId: 'leon',
    name: 'SHARK LEON',
    cost: 30,
    currency: 'gems',
    rarityColor: '#4db8ff',
    palette: { primary: 0x2e86de, accent: 0xffffff, hair: 0x1b4f72, secondary: 0x54a0ff },
  },
];

export function getSkinsForBrawler(brawlerId) {
  return BRAWLER_SKINS.filter((s) => s.brawlerId === brawlerId);
}

export function getSkinById(skinId) {
  return BRAWLER_SKINS.find((s) => s.id === skinId) || null;
}
