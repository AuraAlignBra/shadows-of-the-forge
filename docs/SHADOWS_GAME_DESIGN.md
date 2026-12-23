# SHADOWS: SHADOWS OF THE FORGE — Game Design Document

**Document status:** Living vertical-slice specification  
**Engine/runtime:** Custom SHADOWS gameplay runtime on Three.js; Android delivery through Capacitor  
**Quality reference:** Cinematic third-person action RPG presentation. No Black Myth: Wukong assets, characters, dialogue, maps, or proprietary code are used.

## 1. Core fantasy

The player is the last ember-bearer crossing a myth-haunted mountain world. Combat is built around deliberate staff mastery, evasion, focus management and reading supernatural opponents. The world should feel ancient, dangerous and traversable rather than like a sequence of disconnected combat screens.

## 2. Narrative pillars

- **The watched path:** colossal beings and ruined monuments establish scale and mystery.
- **The cost of power:** essence, shrines and staff mastery are earned through exploration and combat.
- **Memory in the landscape:** shrines, caches, abandoned routes and architecture reveal the history of the Forge.
- **A changing adversary:** the Ember Sovereign changes its attack vocabulary as the encounter escalates.

## 3. Art bible

### Visual language
- Silhouette-first composition: readable player, enemy and boss shapes against layered mountain forms.
- Palette: charcoal stone, weathered jade, bronze, warm ember light, cool cloud shadows.
- Materials: rough limestone and soil; worn jade; aged bronze; dark lacquer; cloth and fur on character assets.
- Lighting: warm directional key, cool sky fill, restrained emissive accents, distance fog and cloud silhouettes.
- Effects: short-lived impact sparks, readable attack telegraphs, expanding shockwave rings and restrained dodge trails.

### Biome identities
1. **Ashen Mountain Pass:** exposed stone, broken pillars, wind and the first waystone.
2. **Cloudpine Forest:** layered pine silhouettes, drifting cloud banks and a hidden cache.
3. **Jade Temple Approach:** shrine architecture, weathered jade and a quieter exploration rhythm.
4. **The Watching Peaks:** monumental karst skyline and the route toward the Colossus.

The current runtime lays down the first traversable mountain corridor and its landmarks. These biome identities are the expansion contract, not a claim that every biome is already content-complete.

## 4. Player and combat

- Third-person follow camera with target-aware framing.
- Touch movement and dedicated combat actions.
- Light and heavy staff attacks, combo scaling, dodge invulnerability and focus abilities.
- Essence purchases staff tiers; experience grants levels and skill points.
- Power attributes scale outgoing staff damage.
- Shrines restore vitality/focus and establish a checkpoint; caches award essence and experience.

## 5. Enemy and boss design

### Ashen Sentinels
Approach, telegraph, strike, contact, recovery and stagger. They teach spacing and punish careless aggression.

### Ember Sovereign
Three deterministic attack families:
- **Sweep:** broad close-range pressure.
- **Slam:** large telegraph and radial shockwave.
- **Charge:** committed gap-closing attack.

The boss attack mix changes by phase. Phase transitions are driven by health thresholds and must remain legible through animation, telegraph, audio and UI cues.

## 6. Cinematic language

- Establish geography before combat.
- Keep the player and boss readable during attacks.
- Use eased camera transitions, short hit-stop and intensity-scaled shake.
- Boss introductions and defeats should not take control away longer than necessary.
- Do not trade combat readability for excessive bloom, fog or particles.

## 7. Mobile UX

Landscape-first Android layout; safe-area-aware HUD; multi-touch movement and actions; fullscreen immersive mode; low-overdraw mobile rendering; no gameplay-critical hover interactions.

## 8. Audio direction

The soundscape should layer mountain wind, forest ambience, stone footsteps, staff whooshes, metallic/wooden impacts, enemy vocalisations and phase-specific boss cues. Current audio is a lightweight procedural cue layer; full spatial ambience and authored music remain production work.

## 9. Vertical-slice acceptance

- Player and imported Wukong model load without primitive replacement.
- Mountain route, landmarks and biome labels render on Android.
- Movement, lock-on, dodge, attacks and multi-touch controls function.
- Sentinels can be defeated and reward essence/experience.
- Shrine/cache interactions persist and cannot be farmed by reload.
- Boss has three phases and three distinct attack families.
- Progression survives reload.
- Build and automated gameplay/system tests pass.
- Actual device playtest confirms readability, frame pacing and no softlock.
