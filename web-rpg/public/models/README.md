# SHADOWS character model assets

The runtime currently packages these exact self-contained glTF 2.0 files:

- `wukong.gltf` — imported Sun Wukong character.
- `cinder-warden.gltf` — imported Cinder Warden character.

The runtime manifest loads `./models/wukong.gltf` and
`./models/cinder-warden.gltf`. Keep those paths stable for Vite's relative
build and the Capacitor Android asset bundle.

## Current asset facts

The current Wukong and Warden files contain visible, multi-material static mesh
geometry. They currently have no skins, skeletons, or animation clips. They are
not skeletal character exports, and must not be described as having authored
idle/run/attack animations.

The runtime therefore applies deterministic procedural pose motion to each
imported model pivot for idle, run, attack, dodge, slam, and hit states. This
preserves the imported geometry and makes combat actions visibly change the
character's pose, but it is not a substitute for proper authored skeletal
animation. The Warden also receives a runtime celestial halo and polearm.

## Production animation upgrade

When fully rigged character exports are available:

- Use one clean armature per character and apply object transforms before export.
- Limit each vertex to at most four normalized bone influences.
- Export named clips: `idle`, `run`, `attack`, `dodge`, `slam`, and `hit`.
- Keep locomotion clips in-place unless gameplay explicitly consumes root motion.
- Bake IK and constraints; inspect every clip for T-pose, limb deformation, and
  unintended root drift.
- Keep textures embedded and avoid external runtime dependencies.

The runtime animation controller automatically uses matching GLTF animation
clips when present. For static files without clips, it uses the procedural pose
controller. A release must state which animation path is active.

## Mobile art and performance targets

- Wukong: 15,000–35,000 triangles for the complete visible character.
- Cinder Warden: 25,000–50,000 triangles.
- Prefer 1024×1024 baked PBR textures unless a larger map is justified.
- Prefer shared materials, limited transparency, and low draw-call counts.
- Keep all model resources self-contained for offline Capacitor startup.

## Release verification

1. Parse both files through Three.js `GLTFLoader`.
2. Verify the model names, material count, visible bounds, orientation, and floor
   contact after normalization.
3. If skins and clips exist, verify them with `AnimationMixer`; otherwise verify
   procedural state transitions and visible root motion.
4. Confirm Wukong's staff and Warden's halo/polearm remain attached during combat.
5. Run browser gameplay tests and the Android WebView build.
6. Check actual load time, memory, frame pacing, camera framing, and touch input
   on a physical Android device before claiming device-level verification.

Do not commit editor caches, source scenes, or unoptimized texture folders.
