# Shadows of the Forge — Campaign Update Promotion Kit

## Product positioning

**Shadows of the Forge** is a mobile-first 3D dark-fantasy action adventure. Reclaim three fallen realms, master directional sword combat, earn forge blessings, and defeat three chapter guardians before facing the Hollow King.

## Short description

Three cursed realms. Three guardians. One last flame. Fight through a dark-fantasy campaign with sword combos, perfect dodges, forge upgrades, and brutal boss encounters.

## Store / landing-page description

The Forge once held three realms together. Now the Hollow has stolen their seals, and the last flame is dying.

Cross the burned roads of the **Ashen March**, descend into the flooded **Drowned Basilica**, and climb the broken citadel of the **Hollow Crown**. Each realm has its own architecture, atmosphere, environmental threat, and guardian. Reclaim the First Ember from the Cinder Warden, break the Tide Seal held by the Drowned Matriarch, then face the Hollow King.

Chain directional sword strikes into heavy finishers. Dash through attacks to earn charged ripostes. Unleash Nova, collect healing shards, and choose permanent forge blessings to shape your build.

**FEATURES**
- Three distinct story chapters with different locations and environmental palettes.
- Chapter guardians with unique silhouettes, health profiles, and attack pressure.
- Ashen March burnt forest and watch-fort; Drowned Basilica flooded nave, cathedral ribs and animated water; Hollow Crown floating citadel, void islands and throne.
- Chapter-specific environmental threats: cinder eruptions, tidal surges, and void implosions.
- Three-stage sword combos, heavy finishers, Nova area-hit confirmation, hit-stop, floating damage feedback and impact reactions.
- Dash evasion with perfect-dodge riposte rewards.
- Nova ability, healing shards, and permanent forge blessings.
- Swift flankers, armored brutes, ranged Ash Seers, and royal ward sentinels.
- Four additional ways to play beyond the linked Story Campaign: Rift Survival, Boss Rush, the no-free-healing Relic Trial, and the ten-wave Eclipse Siege with two seal gates.
- Touch-first mobile controls, buffered strike input for responsive combo timing, and saved chapter unlocks.
- Guardian phase escalation feedback, animated boss signatures, and distinct arena landmarks for each story realm.

## Beta announcement

The Forge is changing.

**Shadows of the Forge** is growing beyond its original arena into a three-realm dark-fantasy campaign. Travel through the Ashen March, Drowned Basilica, and Hollow Crown, face three distinct guardians, and choose between Story Campaign, Rift Survival, and Boss Rush.

Automated gameplay validation and Android ARM64 export passed on 15 December 2026 (build [49490707885](https://github.com/AuraAlignBra/shadows-of-the-forge/actions/runs/49490707885), source commit `e4db3631235ae2e189a6f94dce679518ad79015f`). Physical-device testing is still outstanding. Promote it as an automated-test-passed beta, not as a device-verified release.

## Honest release status

- Engine: Godot 4.4.1.
- Android target: ARM64.
- Renderer: GL Compatibility.
- Package: com.atum.shadowsforge.
- Automated gameplay smoke tests and Android APK export/signature verification passed on 15 December 2026.
- Physical-device testing has not yet been completed; do not claim device-tested performance or final public-release readiness.
- A debug-signed APK is for direct sideloading only, not a Google Play production release.
- A production Play release still requires a private release signing key, a release AAB, store assets, a privacy policy, and Play Console completion.

## Release gate

1. Latest GitHub Actions gameplay validation passes.
2. Latest ARM64 Android APK export and signature checks pass.
3. Install and play all three chapters on a physical Android device.
4. Check touch controls, frame pacing, heat, memory, and session stability.
5. Capture genuine gameplay footage from the tested build.
6. Create and back up a private production signing key; export and test a release AAB before Play submission.
