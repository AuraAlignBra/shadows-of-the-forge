// Persistent character progression rules, independent of rendering and UI.
export const ATTRIBUTES = Object.freeze(['vitality', 'focus', 'power']);
export function xpRequired(level) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  return 100 + (safeLevel - 1) * 35;
}
export function normalizeProgression(value = {}) {
  const attributes = value.attributes || {};
  return {
    level: Math.max(1, Math.floor(Number(value.level) || 1)),
    xp: Math.max(0, Math.floor(Number(value.xp) || 0)),
    skillPoints: Math.max(0, Math.floor(Number(value.skillPoints) || 0)),
    attributes: {
      vitality: Math.max(0, Math.min(10, Math.floor(Number(attributes.vitality) || 0))),
      focus: Math.max(0, Math.min(10, Math.floor(Number(attributes.focus) || 0))),
      power: Math.max(0, Math.min(10, Math.floor(Number(attributes.power) || 0)))
    }
  };
}
export function grantExperience(state, amount) {
  const xp = Math.max(0, Math.floor(Number(amount) || 0));
  state.xp += xp;
  let levelsGained = 0;
  while (state.xp >= xpRequired(state.level)) {
    state.xp -= xpRequired(state.level);
    state.level++;
    state.skillPoints++;
    levelsGained++;
  }
  return { xpGranted: xp, levelsGained, level: state.level, xp: state.xp, nextLevelXp: xpRequired(state.level) };
}
export function spendAttributePoint(state, attribute) {
  if (!ATTRIBUTES.includes(attribute)) return false;
  if (state.skillPoints <= 0 || state.attributes[attribute] >= 10) return false;
  state.skillPoints--;
  state.attributes[attribute]++;
  return { attribute, rank: state.attributes[attribute], remaining: state.skillPoints };
}
