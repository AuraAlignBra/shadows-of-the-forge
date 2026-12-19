# Character model assets

Place the production character files in this directory with these exact names:

- `wukong.glb` — player / Destined One character.
- `cinder-warden.glb` — Cinder Warden boss.

The runtime manifest requests these files using app-relative public URLs
(`./models/wukong.glb` and `./models/cinder-warden.glb`), so they work under both
Vite's relative base and the Capacitor app shell. Keep the filenames and paths exact. The GLB files
are intentionally not placeholder files: add the approved, optimized character
exports here when available. Until then, the matching character slot falls back
independently to the in-game `warrior()` rig.

## Mobile optimization targets

- Wukong: aim for 20,000–35,000 triangles for the complete visible character.
- Cinder Warden: aim for 25,000–45,000 triangles.
- Use one skinned mesh where practical, share materials, use 1K textures by
  default (2K only for a justified hero close-up), and remove hidden geometry.
- Bake complex materials where practical; avoid excessive transparent layers,
  blendshapes, and separate draw calls.

## Export orientation and transforms

- Export at real-world scale with the character standing upright.
- Local **+Y is up**.
- Face local **-Z forward** (Three.js camera/gameplay forward); if the source
  faces +Z, the manifest yaw offset must be adjusted for that asset.
- Put the feet at the ground plane and the character near the local origin.
  Runtime normalization still uniformly scales to the target height, centers
  X/Z, grounds min Y to zero, and enables mesh shadows.
- Apply object transforms before export; include the armature and skinning data
  in the GLB. Prefer GLB with embedded textures.

Do not commit editor caches, source scenes, or unoptimized texture folders.
