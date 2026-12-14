# Shadows of the Forge — Pre-release Promotion Kit

## Product positioning

**Shadows of the Forge** is a mobile-first, single-player 3D dark-fantasy arena action game. Fight through five escalating waves in a ruined temple, chain sword combos, time evasive dashes, collect healing shards, choose forge blessings, and face the Hollow King.

## Short description

A dark-fantasy 3D arena fighter. Chain blade combos, perfect-dodge brutal attacks, forge your build, and challenge the Hollow King.

## Store / landing-page description

The last flame is yours to defend.

Enter a shattered temple overrun by the Hollow. Fight through five escalating waves of corrupted warriors using directional sword strikes, chained finishers, a devastating Nova ability, and perfectly timed dashes. Survive to earn forge blessings that shape your build, collect fallen healing shards, and face the Hollow King and his royal guards.

**FEATURES**
- 3D dark-fantasy arena built from procedural stone architecture and relics.
- Three-stage sword combo system with heavy finishers and floating damage feedback.
- Dash evasion with a perfect-dodge riposte reward.
- Nova area attack with expanding rune effects.
- Three enemy combat archetypes with distinct pressure patterns, attack warnings and squad spacing.
- A multi-phase Hollow King encounter protected by two royal sentinels; break their ward before striking the boss. The King arrives through a rune-seal arena reveal; later phases add a telegraphed charge attack and delayed shockwave patterns, with a cinematic defeat burst.
- Touch-friendly melee aim assistance when the movement stick is released.
- Five-wave run with permanent upgrade choices between waves.
- Healing shard pickups, pause/resume, and saved best-run records.
- Touch-first mobile controls.

## Beta announcement copy

The forge is open.

I'm preparing **Shadows of the Forge**, a 3D dark-fantasy arena action game for Android. Fight through five waves, master sword combos and perfect dodges, choose your upgrades, and take on the Hollow King.

This is an early playable build. I'm looking for first players to help uncover device-specific issues and give honest feedback on controls, performance, difficulty, and combat feel.

## Honest release status

- Engine: Godot 4.4.1.
- Android target: ARM64.
- Renderer: GL Compatibility.
- Current build: 1.0.2 debug-signed APK. Includes original synthesized combat audio, persistent sound toggle, Hollow King phase-three rush, and cinematic boss defeat sequence.
- Automated Godot headless validation and Android APK export are required by CI.
- A debug-signed APK is suitable for direct testing / sideloading, not a Google Play production release.
- A production Play release still requires a private release signing key, a release export (preferably AAB), store assets, and completion of Play Console requirements.
- No physical-device compatibility or sustained frame-rate claim is made until tested on real Android hardware.

## Current build installation

1. Download the APK from the latest successful GitHub Actions run.
2. On Android, open the downloaded APK.
3. If Android asks, allow installation from the browser or file manager used to open it.
4. Install and launch **Shadows of the Forge**.
5. If an older build signed with a different key is already installed, uninstall it first; this debug workflow uses an ephemeral CI key.

## Feedback to collect

- Device model and Android version.
- Whether the game installs and launches.
- Approximate frame smoothness after 10 minutes.
- Whether the movement joystick and three combat buttons are comfortable.
- Any crashes, stuck menus, or enemies that stop responding.
- A screen recording of any reproducible issue.

## Promotion asset checklist

- [ ] Capture genuine gameplay screenshots on an Android device.
- [ ] Capture a 20–30 second gameplay trailer (combat, upgrade choice, boss).
- [ ] Test the APK on at least two different Android devices.
- [ ] Prepare a privacy policy before any store submission; ensure it accurately reflects the final permissions and data practices.
- [ ] Create a private production signing key and back it up securely.
- [ ] Export and test a release AAB before Google Play submission.
