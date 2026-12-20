import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { normalizeCharacterModel } from './wukong-entry.js';
import { createCharacterAnimController } from './anim-controller.js';

export const CHARACTER_MODEL_MANIFEST = Object.freeze({
  wukong: Object.freeze({
    path: './models/wukong.gltf',
    targetHeight: 2.0,
    yawOffset: Math.PI,
  }),
  cinderWarden: Object.freeze({
    path: './models/cinder-warden.gltf',
    targetHeight: 3.5,
    yawOffset: Math.PI,
  }),
});

const warnedSlots = new Set();

function makeFallback(slotKey, fallbackFactory, fallbackAction) {
  const group = fallbackFactory();
  if (!group?.isObject3D) {
    throw new TypeError(`Fallback factory for "${slotKey}" must return a THREE.Object3D`);
  }
  return {
    group,
    animations: [],
    anim: createCharacterAnimController(group, [], fallbackAction),
    source: 'fallback',
  };
}

/**
 * Load and normalize one named character slot. A failed asset affects only
 * that slot; its result always carries a group, clips, controller and source.
 */
export async function loadCharacterAsset(slotKey, fallbackFactory, fallbackAction = null) {
  const spec = CHARACTER_MODEL_MANIFEST[slotKey];
  if (!spec) throw new RangeError(`Unknown character model slot: ${slotKey}`);
  if (typeof fallbackFactory !== 'function') {
    throw new TypeError(`A fallbackFactory is required for model slot "${slotKey}"`);
  }

  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(spec.path);
    if (!gltf?.scene?.isObject3D) throw new Error('GLTF has no default scene');
    gltf.scene.updateMatrixWorld(true);
    const group = normalizeCharacterModel(gltf.scene, spec.targetHeight, spec.yawOffset);
    group.name = `${slotKey}-character-model`;
    group.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    const animations = Array.isArray(gltf.animations) ? gltf.animations : [];
    return {
      group,
      animations,
      anim: createCharacterAnimController(group, animations, fallbackAction),
      source: 'glb',
    };
  } catch (error) {
    if (!warnedSlots.has(slotKey)) {
      warnedSlots.add(slotKey);
      const detail = error instanceof Error ? error.message : String(error);
      console.warn(`[models] ${slotKey} fallback: ${spec.path} — ${detail}`);
    }
    return makeFallback(slotKey, fallbackFactory, fallbackAction);
  }
}

export function resetModelWarnings() {
  warnedSlots.clear();
}
