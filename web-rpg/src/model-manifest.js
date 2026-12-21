import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { normalizeCharacterModel } from './wukong-entry.js';
import { createCharacterAnimController } from './anim-controller.js';

export const CHARACTER_MODEL_MANIFEST = Object.freeze({
  wukong: Object.freeze({ path: './models/wukong.gltf', targetHeight: 2.0, yawOffset: 0 }),
  cinderWarden: Object.freeze({ path: './models/cinder-warden.gltf', targetHeight: 3.5, yawOffset: Math.PI }),
});

const loaded = new Map();
const pending = new Map();

function attachWardenRegalia(group) {
  const bronze = new THREE.MeshStandardMaterial({
    color: 0xc99a55, metalness: 0.82, roughness: 0.28,
    emissive: 0x241006, emissiveIntensity: 0.18,
  });
  const jade = new THREE.MeshStandardMaterial({
    color: 0x5b9b8a, metalness: 0.48, roughness: 0.32,
    emissive: 0x123c32, emissiveIntensity: 0.45,
  });
  const fire = new THREE.MeshStandardMaterial({
    color: 0xff8a42, emissive: 0xff3d12, emissiveIntensity: 1.8,
    roughness: 0.24,
  });

  const halo = new THREE.Group();
  halo.name = 'warden-celestial-halo';
  halo.position.set(0, 2.82, -0.28);
  halo.rotation.x = 0.18;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.065, 8, 48), bronze);
  ring.rotation.y = 0.16;
  halo.add(ring);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.025, 6, 40), jade);
  inner.rotation.y = -0.22;
  halo.add(inner);
  for (let i = 0; i < 8; i += 1) {
    const angle = i * Math.PI / 4;
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), fire);
    ember.position.set(Math.cos(angle) * 0.76, Math.sin(angle) * 0.76, 0);
    halo.add(ember);
  }
  group.add(halo);

  const polearm = new THREE.Group();
  polearm.name = 'warden-celestial-polearm';
  polearm.position.set(1.08, 1.52, 0.18);
  polearm.rotation.z = -0.13;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 3.45, 10), bronze);
  polearm.add(shaft);
  for (const y of [-1.42, 1.42]) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.025, 6, 14), jade);
    collar.position.y = y;
    polearm.add(collar);
  }
  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 8), bronze);
  blade.position.y = 1.95;
  polearm.add(blade);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), fire);
  core.position.y = 1.53;
  polearm.add(core);
  group.add(polearm);

  group.userData.regalia = { halo, polearm };
}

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
      if (slot === 'cinderWarden') attachWardenRegalia(group);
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
