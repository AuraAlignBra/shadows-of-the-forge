export function attachTouchAnimDebugButton(container, teardownList = []) {
  if (!container || typeof document === 'undefined') return null;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Anim';
  btn.dataset.animDebugBtn = '1';
  btn.setAttribute('aria-label', 'Cycle character animation debug states');
  btn.style.cssText = 'position:fixed;right:12px;bottom:96px;z-index:50;padding:8px 12px;font:600 12px/1 sans-serif;color:#fff;background:rgba(15,15,20,.72);border:1px solid rgba(255,200,87,.55);border-radius:6px;touch-action:manipulation;';
  const onClick = (e) => {
    e.stopPropagation();
    window.__SHADOWS_ANIM_DEBUG__?.step();
  };
  btn.addEventListener('click', onClick);
  container.appendChild(btn);
  const cleanup = () => {
    btn.removeEventListener('click', onClick);
    btn.remove();
  };
  teardownList.push(cleanup);
  return cleanup;
}
