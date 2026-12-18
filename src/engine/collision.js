import { TILE_SIZE } from '../data/maps.js';

export function getTileCoords(x, y) {
  return {
    col: Math.floor(x / TILE_SIZE),
    row: Math.floor(y / TILE_SIZE),
  };
}

export function getTileAt(map, x, y) {
  const { col, row } = getTileCoords(x, y);
  if (row < 0 || row >= map.rows || col < 0 || col >= map.cols) {
    return 'X';
  }
  return map.tiles[row][col];
}

export function isSolidForBrawler(tile) {
  return tile === '#' || tile === 'X' || tile === 'W';
}

export function isSolidForProjectile(tile) {
  return tile === '#' || tile === 'X';
}

export function isGoalTile(tile) {
  return tile === '1' || tile === '2';
}

/**
 * Resolves circle vs tile-grid collision with smooth sliding.
 */
export function resolveCircleMapCollision(map, entity, ignoreWater = false) {
  const r = entity.radius;
  const minCol = Math.max(0, Math.floor((entity.x - r) / TILE_SIZE) - 1);
  const maxCol = Math.min(map.cols - 1, Math.floor((entity.x + r) / TILE_SIZE) + 1);
  const minRow = Math.max(0, Math.floor((entity.y - r) / TILE_SIZE) - 1);
  const maxRow = Math.min(map.rows - 1, Math.floor((entity.y + r) / TILE_SIZE) + 1);

  let hitWall = false;

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const tile = map.tiles[row][col];
      const solid = ignoreWater ? isSolidForProjectile(tile) : isSolidForBrawler(tile);
      if (!solid) continue;

      const rx = col * TILE_SIZE;
      const ry = row * TILE_SIZE;
      const closestX = Math.max(rx, Math.min(entity.x, rx + TILE_SIZE));
      const closestY = Math.max(ry, Math.min(entity.y, ry + TILE_SIZE));

      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < r * r) {
        hitWall = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = r - dist;
          entity.x += (dx / dist) * overlap;
          entity.y += (dy / dist) * overlap;
        } else {
          // Center inside tile — push out along smallest penetration axis
          const leftPen = entity.x - rx;
          const rightPen = rx + TILE_SIZE - entity.x;
          const topPen = entity.y - ry;
          const bottomPen = ry + TILE_SIZE - entity.y;
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) entity.x = rx - r;
          else if (minPen === rightPen) entity.x = rx + TILE_SIZE + r;
          else if (minPen === topPen) entity.y = ry - r;
          else entity.y = ry + TILE_SIZE + r;
        }
      }
    }
  }

  // Clamp inside map bounds
  entity.x = Math.max(r, Math.min(map.width - r, entity.x));
  entity.y = Math.max(r, Math.min(map.height - r, entity.y));
  return hitWall;
}

/**
 * Destroys destructible walls ('#') and bushes ('B') within radius.
 * Returns array of destroyed tile centers for particle effects.
 */
export function destroyWallsInRadius(map, x, y, radius) {
  const destroyed = [];
  const minCol = Math.max(1, Math.floor((x - radius) / TILE_SIZE));
  const maxCol = Math.min(map.cols - 2, Math.floor((x + radius) / TILE_SIZE));
  const minRow = Math.max(1, Math.floor((y - radius) / TILE_SIZE));
  const maxRow = Math.min(map.rows - 2, Math.floor((y + radius) / TILE_SIZE));

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const tile = map.tiles[row][col];
      if (tile === '#' || tile === 'B') {
        const cx = (col + 0.5) * TILE_SIZE;
        const cy = (row + 0.5) * TILE_SIZE;
        const dx = cx - x;
        const dy = cy - y;
        if (dx * dx + dy * dy <= (radius + TILE_SIZE * 0.5) ** 2) {
          map.tiles[row][col] = '.';
          destroyed.push({ x: cx, y: cy, tile });
        }
      }
    }
  }
  return destroyed;
}

export function isEntityInBush(map, entity) {
  return getTileAt(map, entity.x, entity.y) === 'B';
}

/**
 * Brawl Stars stealth rule:
 * Enemies inside bushes OR invisible (Leon's Smoke Bomb) are hidden unless
 * within 2.5 tiles (120px), carrying the Brawl Ball, or recently attacking/taking damage.
 */
export function isEntityVisibleTo(map, observer, target) {
  if (!target.alive) return false;
  if (observer === target) return true;
  if (observer.team === target.team && target.team !== -1) return true;
  const hiddenByStealth = isEntityInBush(map, target) || (target.invisibleTimer || 0) > 0;
  if (!hiddenByStealth) return true;
  if (target.revealTimer > 0 && (target.invisibleTimer || 0) <= 0) return true;
  if (target.hasBall) return true;

  const dx = observer.x - target.x;
  const dy = observer.y - target.y;
  const detectRange = TILE_SIZE * 2.5;
  return dx * dx + dy * dy <= detectRange * detectRange;
}

export function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}
