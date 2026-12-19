import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { normalizeCharacterModel } from './wukong-entry.js';

export const CHARACTER_MODEL_MANIFEST = Object.freeze({
  wukong: Object.freeze({
    path: './models/wukong.glb',
    targetHeight: 2.0,
    yawOffset: Math.PI,
  }),
  cinderWarden: Object.freeze({
    path: './models/cinder-warden.glb',
    targetHeight: 3.5,
    yawOffset: Math.PI,
  }),
});

const warnedSlots = new Set();

/**
 * Load and normalize one named character slot. A failed asset affects only
 * that slot; the returned fallback is expected to be a Three.js Object3D.
 */
export async function loadCharacterAsset(slotKey, fallbackFactory) {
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
    const model = normalizeCharacterModel(gltf.scene, spec.targetHeight, spec.yawOffset);
    model.name = `${slotKey}-character-model`;
    model.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            if ('envMapIntensity' in material) material.envMapIntensity = Math.min(1.5, material.envMapIntensity || 1);
          }
        }
      }
    });
    return model;
  } catch (error) {
    if (!warnedSlots.has(slotKey)) {
      warnedSlots.add(slotKey);
      const detail = error instanceof Error ? error.message : String(error);
      console.warn(`[models] ${slotKey} fallback: ${spec.path} — ${detail}`);
    }
    const fallback = fallbackFactory();
    if (!fallback?.isObject3D) {
      throw new TypeError(`Fallback factory for "${slotKey}" must return a THREE.Object3D`);
    }
    return fallback;
  }
}

/** Test/dev helper: allows an explicit retry to log once again after reset. */
export function resetModelWarnings() {
  warnedSlots.clear();
}

export { THREE };
