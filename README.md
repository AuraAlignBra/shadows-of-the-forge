# Shadows of the Forge

A native 3D dark-fantasy arena action game built with Godot 4.

## Play
- Move: WASD / arrow keys, or the on-screen directional controls.
- Pause: the pause control in the HUD; resume or restart without losing the current session state.
- Strike: Space / STRIKE. Chain three directional sword strikes into a heavy finisher.
- Dash: Shift / DASH.
- Survive five escalating waves. Defeat enemies for a chance to earn visible healing shards.
- Face the Hollow King through three escalating combat phases with faster attacks, wider shockwaves, and a telegraphed charge rush in later phases, with a rune-seal entrance and a large-scale defeat effect.
- Read floating damage numbers, impact reactions and hit-stop feedback to judge the weight of each sword strike.
- Hear original synthesized sword, impact, dash, dodge, boss-warning and Nova effects; toggle sound in the pause menu, with the preference saved between sessions.
- Armored brutes telegraph their area slam; ordinary melee enemies now show a brief strike warning, while the Hollow King's final phase adds a delayed outer shockwave that rewards a well-timed dash.
- Swift enemies circle before committing, and enemy squads spread out instead of stacking into one damage pile.
- The Hollow King's rotating royal ward makes him immune while either royal sentinel remains; defeat both guards to expose him.
- Touch-friendly melee aim assistance turns attacks toward a nearby enemy in the forward arc when the movement stick is released.
- Choose a permanent forge blessing between waves: stronger combos, greater vitality, faster movement/dashes, or a stronger Nova.
- Time a dash through an incoming hit to trigger a perfect dodge; your next sword strike becomes a charged riposte.
- Fallen enemies can leave a glowing healing shard. Collect it before it fades to recover vitality.
- The Hollow King is protected by two elite royal guards and changes his shockwave pattern as his health falls: phase two collapses inward, while phase three detonates outward.

## Pre-release promotion
See [PROMOTION_KIT.md](PROMOTION_KIT.md) for the store description, beta announcement, install steps, current release limitations, and launch checklist.

## Build an Android APK
The repository includes a GitHub Actions workflow at **Actions → Build Android APK → Run workflow**. The workflow exports a debug-installable APK and stores it as the `shadows-of-the-forge-android` artifact.

The export preset targets ARM64 Android devices and uses Godot's GL Compatibility renderer. The workflow runs a headless editor import, exports a debug APK, and uploads it as a downloadable workflow artifact. A successful workflow run is required before treating the APK as verified.

## Project
- Engine: Godot 4.4.1
- Renderer: GL Compatibility
- Genre: 3D action / arena survival
- Package: `com.atum.shadowsforge`

## Notes
The world, characters, lighting, arena architecture, combat, enemy waves, HUD, and mobile touch controls are generated in project code; no paid assets or API keys are required.
