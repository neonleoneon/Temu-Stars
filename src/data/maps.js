export const TILE_SIZE = 48;

// Tile legend:
// '.' = open ground
// '#' = destructible wall / rock
// 'X' = indestructible wall (map borders / goal posts)
// 'B' = bush (stealth)
// 'W' = water (blocks walking, allows projectiles)
// 'G' = gem mine (Gem Grab)
// 'C' = power cube box (Showdown)
// 'S' = blue team spawn
// 'E' = red team spawn (or solo showdown spawns)
// 'O' = brawl ball spawn / bounty center star
// '1' = blue goal zone (bottom)
// '2' = red goal zone (top)
// 'A' = blue safe (Heist, bottom)
// 'Z' = red safe (Heist, top)

export const GAME_MODES = [
  {
    id: 'gem_grab',
    name: 'GEM GRAB',
    subtitle: '3v3 • Hard Rock Mine',
    color: '#9b59b6',
    accent: '#e056fd',
    icon: '💎',
    description: 'Collect 10 Gems from the mine and hold them for 15 seconds to win!',
    teamSize: 3,
    isSolo: false,
    matchDuration: 180,
    theme: {
      groundA: '#d9a066',
      groundB: '#cf955b',
      wallTop: '#8c6239',
      wallSide: '#5e3f21',
      bush: '#2e9e44',
      bushLight: '#49c45f',
      water: '#29b6f6',
    },
    grid: [
      'XXXXXXXXXXXXXXXXXXXXX',
      'X.......E.E.E.......X',
      'X..BB...........BB..X',
      'X..BB..##...##..BB..X',
      'X......#.....#......X',
      'X..##...........##..X',
      'X..#..BB.....BB..#..X',
      'X.....BB..#..BB.....X',
      'X..WW...........WW..X',
      'X.....##.....##.....X',
      'X..BB...........BB..X',
      'X..BB....#.#....BB..X',
      'X...................X',
      'X....##...G...##....X',
      'X...................X',
      'X..BB....#.#....BB..X',
      'X..BB...........BB..X',
      'X.....##.....##.....X',
      'X..WW...........WW..X',
      'X.....BB..#..BB.....X',
      'X..#..BB.....BB..#..X',
      'X..##...........##..X',
      'X......#.....#......X',
      'X..BB..##...##..BB..X',
      'X..BB...........BB..X',
      'X.......S.S.S.......X',
      'XXXXXXXXXXXXXXXXXXXXX',
    ],
  },
  {
    id: 'showdown',
    name: 'SOLO SHOWDOWN',
    subtitle: '10 Players • Skull Creek',
    color: '#27ae60',
    accent: '#2ecc71',
    icon: '☠️',
    description: '10 Brawlers enter! Smash boxes for Power Cubes, dodge the poison cloud, be the last standing!',
    teamSize: 1,
    totalPlayers: 10,
    isSolo: true,
    matchDuration: 210,
    theme: {
      groundA: '#e1b16a',
      groundB: '#d6a45c',
      wallTop: '#9c6b3b',
      wallSide: '#6b4522',
      bush: '#4ea832',
      bushLight: '#6cc94d',
      water: '#26c6da',
    },
    grid: [
      'XXXXXXXXXXXXXXXXXXXXXXXXXXXX',
      'X.E......BB......BB......E.X',
      'X..C.....BB..##..BB.....C..X',
      'X.......##........##.......X',
      'X...##......C..C......##...X',
      'X.E.#...BB........BB...#.E.X',
      'X.......BB..WWWW..BB.......X',
      'X..BB.......W..W.......BB..X',
      'X..BB..##..........##..BB..X',
      'X......#...C....C...#......X',
      'X...C.......####.......C...X',
      'X..##..BB..........BB..##..X',
      'X..#...BB..C.##.C..BB...#..X',
      'X.E.........#..#.........E.X',
      'X.E.........#..#.........E.X',
      'X..#...BB..C.##.C..BB...#..X',
      'X..##..BB..........BB..##..X',
      'X...C.......####.......C...X',
      'X......#...C....C...#......X',
      'X..BB..##..........##..BB..X',
      'X..BB.......W..W.......BB..X',
      'X.......BB..WWWW..BB.......X',
      'X.E.#...BB........BB...#.E.X',
      'X...##......C..C......##...X',
      'X.......##........##.......X',
      'X..C.....BB..##..BB.....C..X',
      'X.S......BB......BB......E.X',
      'XXXXXXXXXXXXXXXXXXXXXXXXXXXX',
    ],
  },
  {
    id: 'brawl_ball',
    name: 'BRAWL BALL',
    subtitle: '3v3 • Backyard Bowl',
    color: '#2980b9',
    accent: '#54a0ff',
    icon: '⚽',
    description: 'Grab the ball and score 2 goals in the enemy net! Use your Super for a wall-breaking power kick!',
    teamSize: 3,
    isSolo: false,
    matchDuration: 150,
    theme: {
      groundA: '#58b368',
      groundB: '#4ea35d',
      wallTop: '#546e7a',
      wallSide: '#37474f',
      bush: '#2b7a3d',
      bushLight: '#3ea154',
      water: '#29b6f6',
    },
    grid: [
      'XXXXXXX2222222XXXXXXX',
      'X.....X.......X.....X',
      'X..BB...E.E.E...BB..X',
      'X..BB..#######..BB..X',
      'X...................X',
      'X...##.........##...X',
      'X...#...BB.BB...#...X',
      'X.......BB.BB.......X',
      'X..BB...........BB..X',
      'X..BB..##...##..BB..X',
      'X...................X',
      'X....#.........#....X',
      'X.........O.........X',
      'X....#.........#....X',
      'X...................X',
      'X..BB..##...##..BB..X',
      'X..BB...........BB..X',
      'X.......BB.BB.......X',
      'X...#...BB.BB...#...X',
      'X...##.........##...X',
      'X...................X',
      'X..BB..#######..BB..X',
      'X..BB...S.S.S...BB..X',
      'X.....X.......X.....X',
      'XXXXXXX1111111XXXXXXX',
    ],
  },
  {
    id: 'bounty',
    name: 'BOUNTY',
    subtitle: '3v3 • Shooting Star',
    color: '#00a8ff',
    accent: '#fbc531',
    icon: '⭐',
    description: 'Defeat enemies to earn Stars! Each elimination increases your bounty. Most stars wins!',
    teamSize: 3,
    isSolo: false,
    matchDuration: 120,
    theme: {
      groundA: '#c9a66b',
      groundB: '#bd9a60',
      wallTop: '#7c5d41',
      wallSide: '#523b27',
      bush: '#3c994c',
      bushLight: '#56ba67',
      water: '#25ccf7',
    },
    grid: [
      'XXXXXXXXXXXXXXXXXXXXX',
      'X.......E.E.E.......X',
      'X..BB...........BB..X',
      'X..BB..##...##..BB..X',
      'X...................X',
      'X...WW..#...#..WW...X',
      'X...WW.........WW...X',
      'X..BB...##.##...BB..X',
      'X..BB...........BB..X',
      'X.......#...#.......X',
      'X..##...........##..X',
      'X.........O.........X',
      'X..##...........##..X',
      'X.......#...#.......X',
      'X..BB...........BB..X',
      'X..BB...##.##...BB..X',
      'X...WW.........WW...X',
      'X...WW..#...#..WW...X',
      'X...................X',
      'X..BB..##...##..BB..X',
      'X..BB...........BB..X',
      'X.......S.S.S.......X',
      'XXXXXXXXXXXXXXXXXXXXX',
    ],
  },
  {
    id: 'heist',
    name: 'HEIST',
    subtitle: '3v3 • Safe Zone',
    color: '#8e44ad',
    accent: '#ff6b81',
    icon: '🔐',
    description: 'Crack open the enemy team Safe while defending your own! First team to destroy the enemy Safe wins!',
    teamSize: 3,
    isSolo: false,
    matchDuration: 150,
    theme: {
      groundA: '#c88c55',
      groundB: '#bc804a',
      wallTop: '#785130',
      wallSide: '#4f331c',
      bush: '#3e8e41',
      bushLight: '#58b35b',
      water: '#29b6f6',
    },
    grid: [
      'XXXXXXXXXXXXXXXXXXXXX',
      'X.......E.E.E.......X',
      'X.........Z.........X',
      'X..BB..##...##..BB..X',
      'X..BB...........BB..X',
      'X.....##.....##.....X',
      'X..WW...........WW..X',
      'X..WW..BB...BB..WW..X',
      'X......BB.#.BB......X',
      'X..##...........##..X',
      'X.........#.........X',
      'X....BB.......BB....X',
      'X.........#.........X',
      'X..##...........##..X',
      'X......BB.#.BB......X',
      'X..WW..BB...BB..WW..X',
      'X..WW...........WW..X',
      'X.....##.....##.....X',
      'X..BB...........BB..X',
      'X..BB..##...##..BB..X',
      'X.........A.........X',
      'X.......S.S.S.......X',
      'XXXXXXXXXXXXXXXXXXXXX',
    ],
  },
  {
    id: 'knockout',
    name: 'KNOCKOUT',
    subtitle: '3v3 • Goldarm Gulch',
    color: '#e67e22',
    accent: '#ff9f43',
    icon: '💀',
    description: 'Best-of-3 elimination rounds! Defeated brawlers stay out until the next round. First team to 2 round wins!',
    teamSize: 3,
    isSolo: false,
    matchDuration: 60,
    theme: {
      groundA: '#dba25e',
      groundB: '#cf9552',
      wallTop: '#935116',
      wallSide: '#5e320b',
      bush: '#398e3d',
      bushLight: '#53b857',
      water: '#29b6f6',
    },
    grid: [
      'XXXXXXXXXXXXXXXXXXXXX',
      'X.......E.E.E.......X',
      'X..BB...........BB..X',
      'X.....##.....##.....X',
      'X..##....###....##..X',
      'X.......BB.BB.......X',
      'X..BB...BB.BB...BB..X',
      'X..BB...........BB..X',
      'X.....##.....##.....X',
      'X..WW....#.#....WW..X',
      'X...................X',
      'X..WW....#.#....WW..X',
      'X.....##.....##.....X',
      'X..BB...........BB..X',
      'X..BB...BB.BB...BB..X',
      'X.......BB.BB.......X',
      'X..##....###....##..X',
      'X.....##.....##.....X',
      'X..BB...........BB..X',
      'X.......S.S.S.......X',
      'XXXXXXXXXXXXXXXXXXXXX',
    ],
  },
];

export function getModeById(id) {
  return GAME_MODES.find((m) => m.id === id) || GAME_MODES[0];
}

export function parseMap(mode) {
  const rows = mode.grid.length;
  const cols = mode.grid[0].length;
  const tiles = [];
  const blueSpawns = [];
  const redSpawns = [];
  const crates = [];
  let gemMine = null;
  let centerObj = null;
  let blueSafe = null;
  let redSafe = null;

  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const ch = mode.grid[r][c];
      const cx = (c + 0.5) * TILE_SIZE;
      const cy = (r + 0.5) * TILE_SIZE;

      if (ch === 'S') {
        blueSpawns.push({ x: cx, y: cy });
        row.push('.');
      } else if (ch === 'E') {
        redSpawns.push({ x: cx, y: cy });
        row.push('.');
      } else if (ch === 'G') {
        gemMine = { x: cx, y: cy };
        row.push('.');
      } else if (ch === 'O') {
        centerObj = { x: cx, y: cy };
        row.push('.');
      } else if (ch === 'C') {
        crates.push({ x: cx, y: cy });
        row.push('.');
      } else if (ch === 'A') {
        blueSafe = { x: cx, y: cy };
        row.push('.');
      } else if (ch === 'Z') {
        redSafe = { x: cx, y: cy };
        row.push('.');
      } else {
        row.push(ch);
      }
    }
    tiles.push(row);
  }

  return {
    rows,
    cols,
    width: cols * TILE_SIZE,
    height: rows * TILE_SIZE,
    tiles,
    blueSpawns,
    redSpawns,
    crates,
    gemMine,
    centerObj,
    blueSafe,
    redSafe,
  };
}
