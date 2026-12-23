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
const APPROACH_RANGE = 2.5;
const STRIKE_RANGE = 3.15;
const NORMAL_WINDUP = 0.82;
const BOSS_WINDUP = 1.15;
const STRIKE_DURATION = 0.24;
const NORMAL_RECOVERY = 0.7;
const BOSS_RECOVERY = 0.95;

export function stepEncounter(enemy, dt, distance) {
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
    if (distance > APPROACH_RANGE) return ENCOUNTER_EVENT.MOVE;
    enemy.mode = MODE.WINDUP;
    const windupScale = Math.max(0.45, Math.min(2.5, Number(enemy.windupScale) || 1));
    enemy.timer = (enemy.boss ? BOSS_WINDUP : NORMAL_WINDUP) * windupScale;
    if (enemy.boss) {
      const patterns = enemy.phase >= 3 ? ['charge', 'slam', 'charge'] : enemy.phase >= 2 ? ['sweep', 'charge', 'slam'] : ['sweep', 'slam', 'charge'];
      const index = Math.max(0, Math.floor(Number(enemy.attackIndex) || 0));
      enemy.attackKind = patterns[index % patterns.length];
      enemy.attackIndex = index + 1;
    } else {
      enemy.attackKind = 'slash';
    }
    return ENCOUNTER_EVENT.TELEGRAPH;
  }

  if (enemy.mode === MODE.WINDUP) {
    if (enemy.timer > 0) return 0;
    enemy.mode = MODE.STRIKE;
    enemy.timer = STRIKE_DURATION;
    return ENCOUNTER_EVENT.STRIKE;
  }

  if (enemy.mode === MODE.STRIKE) {
    if (enemy.timer > 0) return 0;
    enemy.mode = MODE.RECOVER;
    enemy.timer = enemy.boss ? BOSS_RECOVERY : NORMAL_RECOVERY;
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
