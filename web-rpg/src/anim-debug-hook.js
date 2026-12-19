import { ANIM_STATES } from './anim-controller.js';

const CLIP_CYCLE = Object.freeze([
  ANIM_STATES.IDLE,
  ANIM_STATES.RUN,
  ANIM_STATES.ATTACK,
  ANIM_STATES.SLAM,
  ANIM_STATES.HIT,
]);

export function attachAnimDebugHook(getRigs) {
  let index = 0;
  const audited = new Set();

  const auditMissingClips = (slot, clips = []) => {
    if (audited.has(slot) || !Array.isArray(clips)) return [];
    audited.add(slot);
    const names = clips.map((clip) => (clip?.name || '').toLowerCase());
    const missing = CLIP_CYCLE.filter((state) => !names.some((name) => name.includes(state)));
    if (missing.length) console.warn(`[anim-debug] ${slot} missing clips: ${missing.join(', ')}`);
    return missing;
  };

  const step = (stateOverride) => {
    const { hero, boss } = getRigs() || {};
    const state = stateOverride || CLIP_CYCLE[index % CLIP_CYCLE.length];
    index += 1;
    auditMissingClips('wukong', hero?.animations);
    auditMissingClips('cinder-warden', boss?.animations);
    hero?.anim?.play(state, state === ANIM_STATES.IDLE ? 0.14 : 0.08);
    boss?.anim?.play(state, state === ANIM_STATES.IDLE ? 0.14 : 0.08);
    console.info(`[anim-debug] -> ${state}`);
    return state;
  };

  const onKeyDown = (event) => {
    if (event.key === 'F8') {
      event.preventDefault();
      step();
    }
  };
  window.addEventListener('keydown', onKeyDown);
  window.__SHADOWS_ANIM_DEBUG__ = { step, auditMissingClips, states: CLIP_CYCLE };
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    delete window.__SHADOWS_ANIM_DEBUG__;
  };
}
