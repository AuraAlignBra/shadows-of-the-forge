# SHADOWS: SHADOWS OF THE FORGE — Technical Design Document

**Runtime:** Three.js 0.187, ES modules, Vite, Capacitor Android  
**Simulation:** bounded delta-time updates; rendering remains in the existing action runtime  
**Mobile target:** Android WebView, landscape, DPR 1 on mobile, adaptive lite mode

## 1. Architecture

- `action-main.js`: composition root; owns scene, renderer, player input, combat integration, camera and lifecycle.
- `systems/encounter-director.js`: renderer-independent enemy state machine and deterministic boss pattern selection.
- `systems/world-runtime.js`: procedural terrain, karst silhouettes, instanced pine forest, cloud banks and one-time world landmarks.
- `systems/progression-system.js`: save-safe XP, level, skill-point and attribute rules.
- `combat-enhancements.js`: effects, lightweight audio cues, essence economy, weapon upgrades and persistence.
- `model-manifest.js` / `anim-controller.js`: imported character assets and animation controller.
- `story-manager.js`: chapter flags, boss completion and narrative progression.
- `cutscene-fsm.js`: cinematic input lock and subtitle timing.

## 2. Runtime contracts

### Encounter director
`stepEncounter(enemy, dt, distance)` clamps simulation delta to 50ms, mutates only enemy mode/timer/pattern state, and returns an event bitmask. The renderer layer owns movement, damage, animation and effects. Boss attack selection is deterministic and phase-dependent.

### World runtime
`createWorldRuntime(THREE, scene, { mobile })` builds all static geometry once and returns `update`, `nearest`, `interact`, `biomeAt` and `dispose`. Forest trees are instanced. The frame update animates existing clouds and shrine emissives only.

### Progression
Progression state is normalized on load. XP thresholds grow by 35 per level from a 100 XP base. Level-ups award one skill point. Attributes are capped at rank 10. The combat save owns persistence.

## 3. Performance budgets

- Mobile pixel ratio: 1.
- Mobile shadows: disabled.
- Mobile terrain grid: 32×32; desktop: 56×56.
- Instanced pines: 74 mobile / 150 desktop.
- Mobile cloud banks: 4 / desktop: 8.
- Encounter simulation delta capped at 50ms.
- Avoid allocations in the main animation loop.
- Keep transient particle count bounded.
- Dispose world geometries/materials during page teardown.

## 4. Save contract

- Combat save: essence, staff tier, best time, checkpoint, progression.
- Story save: chapter, flags, favour and defeated boss IDs.
- Landmark flags use stable names and are checked on world boot to prevent repeat rewards.

## 5. Debug controls

Append `?debug=1` to expose runtime tuning for movement, dodge distance, damage, enemy aggression, boss health, camera distance, particle density and quality mode. The panel is excluded from normal player builds.

## 6. Verification

Run `npm test` and `npm run build` from `web-rpg`. The Android workflow also verifies both imported GLTF model files before Capacitor sync and APK packaging.

Automated tests cover encounter transitions, boss attack patterns, progression, world landmarks, arena bounds and existing combat/save contracts. Automated tests do not prove actual touch feel, model animation quality, audio spatialisation or sustained device performance; those require a device playtest and captured gameplay evidence.

## 7. Known implementation gaps

The current vertical slice does not yet claim production-complete IK, motion matching, root-motion locomotion, full equipment/inventory screens, crafting, authored spatial audio, a full world map, multiple finished biome questlines, or a complete boss cinematic defeat. These remain explicit engineering/content milestones rather than silently accepted placeholders.
