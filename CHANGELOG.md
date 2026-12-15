# Changelog

## 1.1.1 — Combat clarity and evasion polish (CI validated)
- Fixed committed melee telegraphs so they finish cleanly when the player evades outside impact range; escaped strikes now miss instead of freezing.
- Added regression coverage for dash-wake intensity restoration after perfect dodges.
- Strengthened Nova hit confirmation with per-target damage numbers, localized impact bursts, and one shared hit-stop on confirmed hits.
- Added regression coverage for Nova area damage and impact feedback.
- Synchronized guardian ring and charge-lane warning fades to each boss phase's actual strike timing, removing the late-phase warning gap.
- Faded guardian telegraph emission together with alpha so warning rings and charge lanes resolve cleanly at impact.
- Automated gameplay validation and Android ARM64 export passed on 15 December 2026 (Actions run [49491790420](https://github.com/AuraAlignBra/shadows-of-the-forge/actions/runs/49491790420), source commit `5dbf4497327cf2c964550e73620eff84d7cf6570`). Physical-device playtesting remains outstanding.

## 1.1.0 — Three-realms campaign update (CI validated; device testing outstanding)

### Story campaign
- Replaced the shared ruined-temple arena with three distinct locations: Ashen March, Drowned Basilica, and Hollow Crown.
- Added chapter selection, persistent unlocks, story introductions, chapter transitions, and chapter-completion progression.
- Added the Cinder Warden, Drowned Matriarch, and Hollow King as differently tuned chapter guardians with unique silhouettes, attack cadence, and health-scaled phases.
- Added chapter-specific environmental threats: cinder eruption, tidal surge, and void implosion.

### New game modes
- Story Campaign: three chapters, five waves per chapter, guardian finale, and persistent unlock progression.
- Rift Survival: standalone five-wave challenge.
- Boss Rush: direct final guardian encounter.

### Environments and presentation
- Ashen March: burnt forest, basalt escarpments, cinder road, and shattered watch-fort.
- Drowned Basilica: flooded nave, fourteen banded piers, cathedral ribs, and animated water ripples.
- Hollow Crown: floating void islands, citadel towers, throne dais, and a broken crown silhouette.
- Chapter-specific lighting, boss palettes, enemy composition, environmental warnings, and story HUD labels.
- Result screens hide combat controls; campaign transitions restore them.

### Combat and rendering carried forward
- Three-stage sword combo trails, hit-stop, floating damage numbers, perfect-dodge riposte, Ash Seer ranged attacks, boss charge patterns, and permanent forge blessings.
- Procedural albedo, normal, and roughness maps with cached material generation.
- Mobile-first touch controls and GL Compatibility rendering.

### Validation status
This campaign update is not a public-release claim. Latest headless gameplay validation and Android export must pass, followed by physical-device playtesting. The CI APK is debug-signed and is not a Google Play production build.
