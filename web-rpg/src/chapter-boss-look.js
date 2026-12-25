const CHAPTER_PALETTES = Object.freeze({
  ch2_covenant: { tint: 0xd4ad72, glow: 0x9a5e25, glowMix: 0.22, emissiveScale: 1.35 },
  ch3_lineage: { tint: 0x86b99c, glow: 0x245b3d, glowMix: 0.3, emissiveScale: 1.6 },
});

export function applyChapterBossLook(THREE, root, chapterId) {
  const palette = CHAPTER_PALETTES[chapterId];
  if (!root || !palette) return () => {};
  const swaps = [];
  root.traverse((object) => {
    if (!object.isMesh || !object.material) return;
    const original = object.material;
    const tint = new THREE.Color(palette.tint);
    const cloneMaterial = (material) => {
      const clone = material.clone();
      if (clone.color) clone.color.multiply(tint);
      if (clone.emissive) {
        clone.emissive.lerp(new THREE.Color(palette.glow), palette.glowMix);
        clone.emissiveIntensity = Math.max(0.25, (clone.emissiveIntensity || 0) * palette.emissiveScale);
      }
      return clone;
    };
    const replacement = Array.isArray(original)
      ? original.map(cloneMaterial)
      : cloneMaterial(original);
    swaps.push({ object, original, replacement });
    object.material = replacement;
  });
  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    for (let i = swaps.length - 1; i >= 0; i--) {
      const swap = swaps[i];
      swap.object.material = swap.original;
      for (const material of Array.isArray(swap.replacement) ? swap.replacement : [swap.replacement]) {
        material?.dispose?.();
      }
    }
    swaps.length = 0;
  };
}
