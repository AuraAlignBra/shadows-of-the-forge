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
- **Boss Rush:** skip directly to the Hollow King and his two royal sentinels.

## Combat

- Move with WASD / arrow keys or the on-screen joystick.
- Strike with Space / STRIKE. Chain three directional sword strikes into a heavy finisher.
- Dash with Shift / DASH. A perfectly timed dodge charges the next strike into a riposte.
- Nova with Q / NOVA.
- Swift flankers, armored brutes, and ranged Ash Seers use different pressure patterns.
- Guardians have distinct health, attack cadence, visual signatures, phase changes, and telegraphed attacks.
- Floating damage numbers, hit-stop, impact reactions, healing shards, and original synthesized combat audio support combat readability.
- Permanent forge blessings improve damage, vitality, movement, Nova, or soul leech.

## Android build

GitHub Actions → **Build Android APK** exports an ARM64 debug APK as the shadows-of-the-forge-android artifact. A successful latest workflow run is required before treating an APK as verified.

- Engine: Godot 4.4.1
- Renderer: GL Compatibility
- Android package: com.atum.shadowsforge
- Target: ARM64 Android

## Release status

The campaign update is under validation. Do not treat it as promotion-ready until the latest gameplay tests and Android export pass, and the APK has been exercised on physical Android hardware. The CI APK is debug-signed for sideloading; Google Play release requires a private signing key and release AAB.
