import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { normalizeCharacterModel } from './wukong-entry.js';
import { createCharacterAnimController } from './anim-controller.js';

export const CHARACTER_MODEL_MANIFEST = Object.freeze({
  wukong: Object.freeze({
    path: './models/wukong.gltf',
    targetHeight: 2.0,
    yawOffset: 0,
  }),
  cinderWarden: Object.freeze({
    path: './models/cinder-warden.gltf',
    targetHeight: 3.5,
    yawOffset: Math.PI,
  }),
});

const warnedSlots = new Set();

function applyProceduralSurfaceDetail(root) {
  const textures = new Map();
  root.traverse((object) => {
    if (!object.isMesh) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!material || material.map || !material.color || /eye|ember/i.test(material.name || '')) continue;
      const key = material.name || material.uuid;
      if (!textures.has(key)) {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 256;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.fillStyle = '#eeeeeb';
          ctx.fillRect(0, 0, 256, 256);
          let seed = [...key].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 17);
          const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
          if (/fur/i.test(key)) {
            ctx.strokeStyle = 'rgba(45,34,25,.22)';
            for (let i=0;i<620;i++){const x=random()*256,y=random()*256;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(random()-.5)*5,y+3+random()*9);ctx.stroke();}
          } else if (/bronze|gold|gild/i.test(key)) {
            ctx.strokeStyle = 'rgba(70,48,25,.18)';
            for(let y=-12;y<280;y+=18)for(let x=-12;x<280;x+=18){ctx.beginPath();ctx.moveTo(x+9,y);ctx.lineTo(x+18,y+9);ctx.lineTo(x+9,y+18);ctx.lineTo(x,y+9);ctx.closePath();ctx.stroke();}
            ctx.fillStyle='rgba(255,255,255,.12)';for(let i=0;i<360;i++)ctx.fillRect(random()*256,random()*256,1,1);
          } else if (/cloth|crimson/i.test(key)) {
            ctx.strokeStyle='rgba(70,30,32,.16)';for(let i=0;i<256;i+=5){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,256);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(256,i);ctx.stroke();}
          } else if (/jade|celadon/i.test(key)) {
            ctx.strokeStyle='rgba(34,105,93,.22)';ctx.lineWidth=1.4;for(let i=0;i<16;i++){let x=random()*256,y=random()*256;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+30,y-20,x-20,y+35,x+45,y+65);ctx.stroke();}
          } else {
            ctx.fillStyle='rgba(35,39,43,.10)';for(let i=0;i<900;i++){const x=random()*256,y=random()*256,r=.3+random()*1.1;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
          }
          const texture = new THREE.CanvasTexture(canvas);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
          texture.anisotropy = 4;
          textures.set(key, texture);
        } catch (error) {
          console.warn('[models] procedural surface detail unavailable:', error);
        }
      }
      const texture = textures.get(key);
      if (texture) {
        material.map = texture;
        material.bumpMap = texture;
        material.bumpScale = .018;
        material.needsUpdate = true;
      }
    }
  });
}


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
export async function loadCharacterAsset(slotKey, fallbackFactory, fallbackAction = null, onStatus = () => {}) {
  const spec = CHARACTER_MODEL_MANIFEST[slotKey];
  if (!spec) throw new RangeError(`Unknown character model slot: ${slotKey}`);
  if (typeof fallbackFactory !== 'function') {
    throw new TypeError(`A fallbackFactory is required for model slot "${slotKey}"`);
  }

  onStatus({ slot: slotKey, state: 'LOADING', path: spec.path });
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
    applyProceduralSurfaceDetail(group);
    const animations = Array.isArray(gltf.animations) ? gltf.animations : [];
    const result = {
      group,
      animations,
      anim: createCharacterAnimController(group, animations, fallbackAction),
      source: 'glb',
      path: spec.path,
    };
    onStatus({ slot: slotKey, state: 'LOADED', path: spec.path });
    return result;
  } catch (error) {
    if (!warnedSlots.has(slotKey)) {
      warnedSlots.add(slotKey);
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`[models] ${slotKey} fallback: ${spec.path} — ${detail}`, error);
      onStatus({ slot: slotKey, state: 'ERROR/FALLBACK', path: spec.path, error: detail });
    }
    const fallback = makeFallback(slotKey, fallbackFactory, fallbackAction);
    fallback.path = spec.path;
    fallback.error = error instanceof Error ? error.message : String(error);
    return fallback;
  }
}

export function resetModelWarnings() {
  warnedSlots.clear();
}
