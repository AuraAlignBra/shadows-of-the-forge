/**
 * Keep the player on the walkable top of the floating arena.
 * The arena center is offset along -Z; the margin keeps the hero away from
 * the sloped island rim so touch movement and dodge cannot walk off the edge.
 */
export function clampToArena(position, { centerX = 0, centerZ = -11, radius = 17.1 } = {}) {
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return false;
  const dx = position.x - centerX;
  const dz = position.z - centerZ;
  const distance = Math.hypot(dx, dz);
  if (distance <= radius || distance === 0) return false;
  const scale = radius / distance;
  position.x = centerX + dx * scale;
  position.z = centerZ + dz * scale;
  return true;
}


/** Clamp movement to the traversable mountain corridor and summit arena. */
export function clampToMountainPath(position, { minX = -22, maxX = 22, minZ = -140, maxZ = 12 } = {}) {
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return false;
  const x = Math.max(minX, Math.min(maxX, position.x));
  const z = Math.max(minZ, Math.min(maxZ, position.z));
  const changed = x !== position.x || z !== position.z;
  position.x = x;
  position.z = z;
  return changed;
}
