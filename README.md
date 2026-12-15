# Shadows of the Forge

**Shadows of the Forge** is a mobile-first 3D dark-fantasy action adventure built with Godot 4. It now has a three-chapter campaign with distinct locations and guardians, plus separate challenge modes.

## Story campaign

The Forge once bound three realms together. The Hollow stole their seals and drained the First Flame. The last Forge-bearer must reclaim each seal and reach the Hollow King.

1. **The Ashen March** — a burned forest road, basalt escarpments, and a shattered watch-fort. Hunt the Cinder Warden and reclaim the First Ember.
2. **The Drowned Basilica** — a flooded cathedral nave with banded piers, broken ribs, and animated water. Defeat the Drowned Matriarch and break the Tide Seal.
3. **The Hollow Crown** — a broken citadel above a lightless gulf, with floating islands and a jagged throne. Face the Hollow King and restore the Three Seals.

Each chapter has its own architecture, lighting, enemy composition, environmental threat, and guardian. Chapter unlocks persist locally.

## Game modes

- **Story Campaign:** three linked chapters, five escalating waves per chapter, forge blessings between waves, and a unique guardian finale.
- **Rift Survival:** a standalone five-wave challenge ending in a guardian encounter.
- **Boss Rush:** skip the campaign waves and face the Hollow King with his royal sentinels.
- **Relic Trial:** an elite gauntlet with no automatic between-wave healing or free stat growth; manage your resources and survive the heavier enemy pressure.
- **Eclipse Siege:** a ten-wave campaign gauntlet with two seal gates; cross from the Ashen March into the Hollow Crown and defeat both guardian encounters.

## Combat

- Move with WASD / arrow keys or the on-screen joystick.
- Strike with Space / STRIKE. Chain three directional sword strikes into a heavy finisher.
- Dash with Shift / DASH. A perfectly timed dodge charges the next strike into a riposte.
- Nova with Q / NOVA.
- Swift flankers, armored brutes, and ranged Ash Seers use different pressure patterns.
- Guardians have distinct health, attack cadence, animated signature silhouettes, phase escalation banners, expanding shockwaves, and telegraphed attacks.
- Floating damage numbers, confirmed Nova hit markers, shared impact hit-stop, impact reactions, healing shards, and original synthesized combat audio support combat readability.
- Permanent forge blessings improve damage, vitality, movement, Nova, or soul leech.

## Android build

GitHub Actions → **Build Android APK** exports an ARM64 debug APK as the shadows-of-the-forge-android artifact. A successful latest workflow run is required before treating an APK as verified.

- Engine: Godot 4.4.1
- Renderer: GL Compatibility
- Android package: com.atum.shadowsforge
- Target: ARM64 Android

## Release status

Latest automated gameplay validation and ARM64 Android export passed on 15 December 2026 (GitHub Actions run [49491274232](https://github.com/AuraAlignBra/shadows-of-the-forge/actions/runs/49491274232), source commit `08170d1a9985ecd545900161e8b10d1e174948b8`). Physical Android installation and playtesting are still outstanding; do not claim device-tested performance or final release readiness yet. The CI APK is debug-signed for sideloading; Google Play release requires a private signing key and release AAB.
