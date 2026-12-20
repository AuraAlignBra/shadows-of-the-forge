import * as THREE from 'three';

/**
 * Non-destructively normalizes a loaded character root inside a wrapper.
 * The source GLTF/FBX/OBJ hierarchy and geometry are retained.
 */
export function normalizeCharacterModel(root, targetHeight = 2.0, yawOffset = 0) {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  bounds.getSize(size);
  const scale = size.y > 0.0001 ? targetHeight / size.y : 1;

  const wrapper = new THREE.Group();
  wrapper.name = `${root.name || 'character'}-normalized`;
  if (typeof root.userData?.fallbackAction === 'function') {
    wrapper.userData.fallbackAction = (...args) => root.userData.fallbackAction(...args);
  }
  for (const key of ['character', 'design', 'arms', 'elbows', 'hands', 'legs', 'knees', 'head', 'eyes', 'torso', 'tail', 'sash']) {
    if (root.userData?.[key] !== undefined) wrapper.userData[key] = root.userData[key];
  }
  root.scale.multiplyScalar(scale);
  root.rotation.y += yawOffset;
  wrapper.add(root);
  wrapper.updateMatrixWorld(true);

  const normalizedBounds = new THREE.Box3().setFromObject(wrapper);
  const center = new THREE.Vector3();
  normalizedBounds.getCenter(center);
  wrapper.position.x -= center.x;
  wrapper.position.z -= center.z;
  wrapper.position.y -= normalizedBounds.min.y;

  wrapper.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return wrapper;
}

/** Keep the entrance available when required game assets are still loading. */
export function bindEntranceStart(button, overlay, onStart) {
  let started = false;
  const handleClick = () => {
    if (started || button.disabled) return;
    const accepted = onStart?.();
    if (accepted === false) return;
    started = true;
    button.disabled = true;
    overlay.classList.add('is-hidden');
  };
  button.addEventListener('click', handleClick);
  return () => button.removeEventListener('click', handleClick);
}

/** Full-bleed title treatment over the already-running 3D scene. */
export function mountWukongEntranceUI(container, {
  onStart,
  title = 'SHADOWS',
  subtitle = 'THE COLOSSUS WATCHES',
} = {}) {
  document.getElementById('shadows-wukong-title')?.remove();
  const overlay = document.createElement('section');
  overlay.id = 'shadows-wukong-title';
  overlay.setAttribute('aria-label', 'SHADOWS title screen');
  overlay.innerHTML = `
    <div class="sw-top"><span>CHAPTER I</span><span class="sw-subtitle"></span></div>
    <div class="sw-center">
      <div class="sw-kicker">DESTINED ONE</div>
      <h1 class="sw-title"></h1>
      <div class="sw-rule"></div>
      <button class="sw-btn" type="button">ENTER ARENA</button>
    </div>
    <div class="sw-bottom"><span>FULLSCREEN 3D</span><span>THE FIRST EMBER</span></div>`;
  overlay.querySelector('.sw-subtitle').textContent = subtitle;
  overlay.querySelector('.sw-title').textContent = title;
  (container || document.body).appendChild(overlay);
  const button = overlay.querySelector('.sw-btn');
  const unbindStart = bindEntranceStart(button, overlay, onStart);
  return {
    hide() { overlay.classList.add('is-hidden'); },
    show() { overlay.classList.remove('is-hidden'); },
    destroy() { unbindStart(); overlay.remove(); },
  };
}
