export function tickHeroStagger(timer, dt) {
  const remaining = Number.isFinite(timer) ? Math.max(0, timer) : 0;
  const elapsed = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  return Math.max(0, remaining - elapsed);
}

export function canUseActionDuringStagger(action, timer) {
  return !(Number.isFinite(timer) && timer > 0) || action === 'dodge' || action === 'lock';
}
