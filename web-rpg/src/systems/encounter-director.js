// Engine-independent encounter state machine for SHADOWS.
// This is deliberately renderer-agnostic: it can drive Three.js rigs now and
// other renderers later without changing combat rules.
export const ENCOUNTER_EVENT = Object.freeze({
  MOVE: 1,
  TELEGRAPH: 2,
  STRIKE: 4,
  CONTACT: 8,
  RECOVERED: 16,
  STAGGER_CLEARED: 32
});

const MODE = Object.freeze({
  APPROACH: 'approach',
  WINDUP: 'windup',
  STRIKE: 'strike',
  RECOVER: 'recover',
  STAGGER: 'stagger'
});

/**
 * Advance one enemy's encounter state by a single simulation step.
 * Mutates only the supplied enemy's mode/timer and returns a bitmask so the
 * renderer/gameplay layer can perform movement, VFX, animation and damage.
 * No allocations, renderer imports, timers, or random calls occur here.
 */
export function stepEncounter(enemy, dt, distance, {
  approachRange = 2.5,
  strikeRange = 3.15,
  normalWindup = 0.82,
  bossWindup = 1.15,
  strikeDuration = 0.24,
  normalRecovery = 0.7,
  bossRecovery = 0.95
} = {}) {
  if (!enemy || enemy.dead) return 0;
  const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.05)) : 0;
  enemy.timer = Math.max(0, (Number.isFinite(enemy.timer) ? enemy.timer : 0) - step);

  if (enemy.mode === MODE.STAGGER) {
    if (enemy.timer <= 0) {
      enemy.mode = MODE.APPROACH;
      return ENCOUNTER_EVENT.STAGGER_CLEARED;
    }
    return 0;
  }

  if (enemy.mode === MODE.APPROACH) {
    if (distance > approachRange) return ENCOUNTER_EVENT.MOVE;
    enemy.mode = MODE.WINDUP;
    enemy.timer = enemy.boss ? bossWindup : normalWindup;
    return ENCOUNTER_EVENT.TELEGRAPH;
  }

  if (enemy.mode === MODE.WINDUP) {
    if (enemy.timer > 0) return 0;
    enemy.mode = MODE.STRIKE;
    enemy.timer = strikeDuration;
    return ENCOUNTER_EVENT.STRIKE;
  }

  if (enemy.mode === MODE.STRIKE) {
    if (enemy.timer > 0) return 0;
    enemy.mode = MODE.RECOVER;
    enemy.timer = enemy.boss ? bossRecovery : normalRecovery;
    return ENCOUNTER_EVENT.CONTACT;
  }

  if (enemy.mode === MODE.RECOVER) {
    if (enemy.timer > 0) return 0;
    enemy.mode = MODE.APPROACH;
    return ENCOUNTER_EVENT.RECOVERED;
  }

  // Unknown states fail safely back to approach rather than freezing an enemy.
  enemy.mode = MODE.APPROACH;
  enemy.timer = 0;
  return 0;
}
