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
const ONE_SHOT_DURATION = Object.freeze({
  [ANIM_STATES.ATTACK]: 0.48,
  [ANIM_STATES.DODGE]: 0.36,
  [ANIM_STATES.SLAM]: 0.82,
  [ANIM_STATES.HIT]: 0.24,
});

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

/**
 * The shipped character GLTFs currently contain static, unskinned meshes.
 * Until authored clips are supplied, this controller gives the intact imported
 * model a deterministic combat pose cycle. It animates the normalized model
 * pivot (not its vertices), so it never destroys or replaces the source mesh.
 */
function createProceduralPoseController(root, fallbackAction = null) {
  const baseX = root.position.x;
  const baseY = root.position.y;
  const baseZ = root.position.z;
  const baseRotX = root.rotation.x;
  const baseRotY = root.rotation.y;
  const baseRotZ = root.rotation.z;
  let current = ANIM_STATES.IDLE;
  let elapsed = 0;
  let oneShotDuration = 0;
  let clock = 0;
  let weapon = root.getObjectByName?.('warden-celestial-polearm') || null;
  let weaponBaseX = weapon?.rotation.x || 0;
  let weaponBaseY = weapon?.rotation.y || 0;
  let weaponBaseZ = weapon?.rotation.z || 0;
  const halo = root.getObjectByName?.('warden-celestial-halo') || null;

  function attachWeapon(nextWeapon) {
    weapon = nextWeapon || null;
    weaponBaseX = weapon?.rotation.x || 0;
    weaponBaseY = weapon?.rotation.y || 0;
    weaponBaseZ = weapon?.rotation.z || 0;
  }

  function play(stateName) {
    if (!Object.values(ANIM_STATES).includes(stateName)) return false;
    current = stateName;
    elapsed = 0;
    oneShotDuration = ONE_SHOT_DURATION[stateName] || 0;
    fallbackAction?.(stateName);
    return true;
  }

  return {
    hasClips: false,
    procedural: true,
    get current() { return current; },
    play,
    update(dt) {
      const step = clampDelta(dt);
      clock += step;
      if (ONE_SHOT_STATES.has(current)) {
        elapsed += step;
        if (elapsed >= oneShotDuration) {
          current = ANIM_STATES.IDLE;
          elapsed = 0;
          oneShotDuration = 0;
        }
      }

      const wave = Math.sin(clock * 2.4);
      let bob = Math.sin(clock * 2.1) * 0.022;
      let pitch = Math.sin(clock * 1.7) * 0.012;
      let yaw = baseRotY;
      let roll = Math.sin(clock * 1.8) * 0.012;

      if (current === ANIM_STATES.RUN) {
        bob = Math.abs(Math.sin(clock * 10.5)) * 0.085;
        pitch = -0.075 + Math.sin(clock * 10.5) * 0.035;
        yaw += Math.sin(clock * 5.25) * 0.035;
        roll = Math.sin(clock * 5.25) * 0.045;
      } else if (ONE_SHOT_STATES.has(current)) {
        const p = Math.min(1, elapsed / Math.max(0.001, oneShotDuration));
        const envelope = Math.sin(Math.PI * p);
        if (current === ANIM_STATES.ATTACK) {
          pitch = -0.34 * envelope;
          roll = -0.32 * envelope;
          bob = 0.06 * envelope;
        } else if (current === ANIM_STATES.DODGE) {
          pitch = 0.18 * envelope;
          roll = (Math.sin(Math.PI * p * 2) >= 0 ? 1 : -1) * 0.58 * envelope;
          bob = 0.11 * envelope;
        } else if (current === ANIM_STATES.SLAM) {
          pitch = -0.62 * envelope;
          roll = 0.12 * envelope;
          bob = 0.16 * envelope;
        } else if (current === ANIM_STATES.HIT) {
          pitch = 0.2 * envelope;
          roll = (wave >= 0 ? 1 : -1) * 0.2 * envelope;
          bob = -0.045 * envelope;
        }
      }

      root.position.x = baseX;
      root.position.y = baseY + bob;
      root.position.z = baseZ;
      root.rotation.x = baseRotX + pitch;
      root.rotation.y = yaw;
      root.rotation.z = baseRotZ + roll;

      if (weapon) {
        const p = ONE_SHOT_STATES.has(current)
          ? Math.min(1, elapsed / Math.max(0.001, oneShotDuration))
          : 0;
        const swing = Math.sin(Math.PI * p);
        weapon.rotation.x = weaponBaseX + (current === ANIM_STATES.ATTACK ? -0.42 * swing : current === ANIM_STATES.SLAM ? -0.88 * swing : current === ANIM_STATES.HIT ? 0.18 * swing : 0);
        weapon.rotation.y = weaponBaseY + (current === ANIM_STATES.ATTACK ? 0.24 * swing : current === ANIM_STATES.DODGE ? 0.12 * swing : 0);
        weapon.rotation.z = weaponBaseZ + (current === ANIM_STATES.ATTACK ? -0.56 * swing : current === ANIM_STATES.SLAM ? -0.72 * swing : current === ANIM_STATES.DODGE ? 0.2 * swing : 0);
      }
      if (halo) halo.rotation.z += step * 0.42;
    },
    attachWeapon,
    dispose() {
      root.position.set(baseX, baseY, baseZ);
      root.rotation.set(baseRotX, baseRotY, baseRotZ);
    },
  };
}

export function createCharacterAnimController(root, clips = [], fallbackAction = null) {
  const hasClips = Boolean(root?.isObject3D && Array.isArray(clips) && clips.length);
  if (!hasClips) {
    const runFallback = fallbackAction || root?.userData?.fallbackAction;
    if (typeof runFallback === 'function') {
      let current = ANIM_STATES.IDLE;
      return {
        hasClips: false,
        procedural: true,
        get current() { return current; },
        play(stateName) {
          current = stateName;
          runFallback(stateName);
          return false;
        },
        update(dt) {
          const fallbackState = runFallback('__tick', clampDelta(dt));
          if (ONE_SHOT_STATES.has(current) && fallbackState === ANIM_STATES.IDLE) {
            current = ANIM_STATES.IDLE;
          }
        },
        dispose() {},
      };
    }
    if (!root?.isObject3D) {
      let current = ANIM_STATES.IDLE;
      return {
        hasClips: false,
        procedural: false,
        get current() { return current; },
        play(stateName) { current = stateName; return false; },
        update() {},
        dispose() {},
      };
    }
    return createProceduralPoseController(root);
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
    procedural: false,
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
