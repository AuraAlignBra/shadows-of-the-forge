import * as THREE from 'three';

export const ANIM_STATES = Object.freeze({
  IDLE: 'idle',
  RUN: 'run',
  ATTACK: 'attack',
  DODGE: 'dodge',
  SLAM: 'slam',
  HIT: 'hit',
});

const ONE_SHOT_STATES = new Set([
  ANIM_STATES.ATTACK,
  ANIM_STATES.DODGE,
  ANIM_STATES.SLAM,
  ANIM_STATES.HIT,
]);

function pickClip(clips, stateName) {
  if (!Array.isArray(clips) || clips.length === 0) return null;
  const target = stateName.toLowerCase();
  return clips.find((clip) => clip.name?.toLowerCase() === target)
    || clips.find((clip) => clip.name?.toLowerCase().includes(target))
    || null;
}

function clampDelta(dt) {
  return Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), 0.04);
}

export function createCharacterAnimController(root, clips = [], fallbackAction = null) {
  const hasClips = Boolean(root?.isObject3D && Array.isArray(clips) && clips.length);
  if (!hasClips) {
    const runFallback = fallbackAction || root?.userData?.fallbackAction;
    let current = ANIM_STATES.IDLE;
    return {
      hasClips: false,
      get current() { return current; },
      play(stateName) {
        current = stateName;
        runFallback?.(stateName);
        return false;
      },
      update(dt) {
        const fallbackState = runFallback?.('__tick', clampDelta(dt));
        if (ONE_SHOT_STATES.has(current) && fallbackState === ANIM_STATES.IDLE) {
          current = ANIM_STATES.IDLE;
        }
      },
      dispose() {},
    };
  }

  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map();
  for (const state of Object.values(ANIM_STATES)) {
    const clip = pickClip(clips, state);
    if (!clip) continue;
    const action = mixer.clipAction(clip);
    if (ONE_SHOT_STATES.has(state)) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
    }
    actions.set(state, action);
  }

  const idleAction = actions.get(ANIM_STATES.IDLE) || mixer.clipAction(clips[0]);
  let activeState = ANIM_STATES.IDLE;
  let activeAction = idleAction;
  let returnToIdleOnFinish = false;
  idleAction.enabled = true;
  idleAction.setEffectiveTimeScale(1);
  idleAction.setEffectiveWeight(1);
  idleAction.play();

  let controller;
  const onFinished = (event) => {
    if (!returnToIdleOnFinish || event.action !== activeAction) return;
    returnToIdleOnFinish = false;
    controller.play(ANIM_STATES.IDLE, 0.16);
  };
  mixer.addEventListener('finished', onFinished);

  controller = {
    hasClips: true,
    get current() { return activeState; },
    play(stateName, fadeDuration = 0.14) {
      const nextAction = actions.get(stateName)
        || (stateName === ANIM_STATES.IDLE ? idleAction : null);
      if (!nextAction) {
        fallbackAction?.(stateName);
        return false;
      }
      const oneShot = ONE_SHOT_STATES.has(stateName);
      if (nextAction === activeAction && !oneShot) return true;
      nextAction.enabled = true;
      nextAction.reset();
      nextAction.setEffectiveTimeScale(1);
      nextAction.setEffectiveWeight(1);
      if (activeAction && activeAction !== nextAction) {
        nextAction.crossFadeFrom(activeAction, Math.max(0.02, fadeDuration), false);
      }
      nextAction.play();
      activeState = stateName;
      activeAction = nextAction;
      returnToIdleOnFinish = oneShot;
      return true;
    },
    update(dt) {
      mixer.update(clampDelta(dt));
    },
    dispose() {
      mixer.removeEventListener('finished', onFinished);
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    },
  };
  return controller;
}
