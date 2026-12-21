import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { normalizeCharacterModel } from './wukong-entry.js';
import { createCharacterAnimController } from './anim-controller.js';

export const CHARACTER_MODEL_MANIFEST = Object.freeze({
  wukong: Object.freeze({ path: './models/wukong.gltf', targetHeight: 2.0, yawOffset: 0 }),
  cinderWarden: Object.freeze({ path: './models/cinder-warden.gltf', targetHeight: 3.5, yawOffset: Math.PI }),
});

const loaded = new Map();
const pending = new Map();

export async function loadCharacterAsset(
  slot,
  onStatus = () => {},
  { isMobile = false, LITE_MODE = false } = {}
) {
  const spec = CHARACTER_MODEL_MANIFEST[slot];
  if (!spec) throw new RangeError(`Unknown character model slot: ${slot}`);
  if (loaded.has(slot)) return loaded.get(slot);
  if (pending.has(slot)) return pending.get(slot);

  const task = (async () => {
    onStatus({ slot, state: 'LOADING', path: spec.path });
    try {
      const gltf = await new GLTFLoader().loadAsync(spec.path);
      if (!gltf?.scene?.isObject3D) throw new Error(`Invalid GLTF scene: ${spec.path}`);
      gltf.scene.updateMatrixWorld(true);
      const group = normalizeCharacterModel(gltf.scene, spec.targetHeight, spec.yawOffset);
      group.name = `${slot}-character-model`;
      group.traverse((object) => {
        if (!object.isMesh && !object.isSkinnedMesh) return;
        object.frustumCulled = false;
        object.castShadow = !isMobile && !LITE_MODE;
        object.receiveShadow = !isMobile && !LITE_MODE;
      });
      const animations = Array.isArray(gltf.animations) ? gltf.animations : [];
      const result = {
        group,
        animations,
        anim: createCharacterAnimController(group, animations),
        source: 'gltf',
        path: spec.path,
      };
      loaded.set(slot, result);
      onStatus({ slot, state: 'LOADED', path: spec.path });
      return result;
    } catch (error) {
      onStatus({ slot, state: 'ERROR', path: spec.path, error: error?.message || String(error) });
      throw error;
    } finally {
      pending.delete(slot);
    }
  })();
  pending.set(slot, task);
  return task;
}

export function disposeCharacterAssets() {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  for (const { group, anim } of loaded.values()) {
    anim?.dispose?.();
    group.traverse((object) => {
      if (!object.isMesh && !object.isSkinnedMesh) return;
      if (object.geometry) geometries.add(object.geometry);

      const objectMaterials = Array.isArray(object.material)
        ? object.material
        : [object.material];

      for (const material of objectMaterials) {
        if (!material) continue;
        materials.add(material);

        for (const value of Object.values(material)) {
          if (value?.isTexture) textures.add(value);
        }

        if (material.uniforms) {
          for (const uniform of Object.values(material.uniforms)) {
            const value = uniform?.value;
            if (value?.isTexture) textures.add(value);
            else if (Array.isArray(value)) {
              for (const item of value) {
                if (item?.isTexture) textures.add(item);
              }
            }
          }
        }
      }
    });
  }

  for (const { group } of loaded.values()) group.parent?.remove(group);
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();

  loaded.clear();
  pending.clear();
}
