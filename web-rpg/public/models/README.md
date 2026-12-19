# Character model assets

Place the production character files in this directory with these exact names:

- `wukong.glb` — player / Destined One character.
- `cinder-warden.glb` — Cinder Warden boss.

The runtime manifest requests these files using app-relative public URLs
(`./models/wukong.glb` and `./models/cinder-warden.glb`), so they work under both
Vite's relative base and the Capacitor app shell. Keep the filenames and paths exact.
The GLB files are intentionally not placeholders: add approved, optimized exports
here when available. Until then, each character slot falls back independently to
the in-game procedural warrior rig.

## Required Blender pre-export checklist

- Select the mesh and armature and apply **All Transforms**. Exported object scale
  should be 1, rotation should be zero, and the feet should rest on Blender Z = 0.
- Use one clean character root/armature. Remove cameras, lights, unused helper
  empties, hidden geometry, unused modifiers, and unused shape keys.
- Keep a consistent forward convention: character faces Blender **-Y** before
  export. With glTF's **+Y Up** export conversion this should produce glTF local
  **+Z forward**. The manifest's `Math.PI` yaw offset then turns that to the
  game's **-Z forward**. Do not add another 180-degree rotation in the asset.
- Keep complete visible geometry within the mobile triangle budgets below.
- Prefer 1–2 materials per character; avoid UDIM sets and unnecessary draw calls.

## Animation and skinning checklist

- Limit each vertex to at most **4 bone influences**; clean and normalize weights.
- Bake IK/constraint-driven motion before export. Export named clips such as
  `idle`, `run`, `attack`, `slam`, and `hit` with deterministic names.
- If using NLA, push actions to NLA tracks and export NLA strips grouped by track.
- Keep locomotion clips in-place unless the gameplay controller explicitly
  consumes root motion. Check that the bind pose and every clip avoid T-pose,
  exploding limbs, and unintended root drift.

## Mobile optimization targets

- Wukong: **15,000–35,000 triangles** for the complete visible character.
- Cinder Warden: **25,000–50,000 triangles**.
- Bake PBR textures to **1024×1024** by default; use 2048 only when justified.
- Prefer one skinned mesh where practical, shared materials, and limited
  transparency. Remove hidden geometry and avoid excessive draw calls.

## glTF Binary export settings

- Format: **glTF Binary (.glb)**.
- Include only selected character objects (or visible character objects).
- Enable **+Y Up**, **Animations**, and embedded/automatic images.
- Export NLA strips and group by NLA track when NLA is used.
- Keep textures embedded. Do not enable Draco compression or require external
  KTX2/transcoder assets until the Capacitor offline decoder path is verified.
- Keep the GLB self-contained; do not rely on external texture or buffer URLs.

## Drop-in verification gate

Before accepting either file into a release build:

1. Confirm the exact filename and that the GLB parses in Three.js `GLTFLoader`.
2. Confirm the model loads without console warnings and its named animation clips
   are present and playable through an `AnimationMixer`.
3. Confirm normalization produces the intended target height, centers X/Z, and
   grounds the model (`Box3.min.y` should be approximately 0, allowing a small
   floating-point tolerance rather than requiring exact bitwise equality).
4. Confirm the character faces the lock-on/gameplay direction; do not compensate
   by changing both the asset and manifest yaw.
5. Confirm feet contact the arena floor, shadows look correct, and there is no
   visible T-pose, root drift, clipping, or scale pop.
6. Run the production Vite build and the Android WebView build. Check load time,
   memory use, and frame pacing on a real target Android device.

The current loader normalizes position/scale and enables mesh shadows, but it does
not yet drive GLB animation clips with an `AnimationMixer`. Do not treat the
animation part of this gate as passed until mixer/controller integration is
implemented and verified.

Do not commit editor caches, source scenes, or unoptimized texture folders.
