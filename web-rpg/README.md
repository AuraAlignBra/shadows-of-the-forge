# Shadows of the Forge — Three.js Android RPG

A third-person dark-fantasy action RPG built with Three.js, Vite, JavaScript ES modules and Capacitor 8. The camera follows behind the player in a perspective view; the hero uses more human proportions and no collectible display base. The world is a real 3D scene with instanced terrain, torches, water, trees, enemy models and combat effects. The visual target is cinematic action-adventure framing, not an isometric MMORPG.

## Web development
Install dependencies with `npm install`, run `npm run dev`, and create a production bundle with `npm run build`.

## Android APK
The GitHub Actions workflow `.github/workflows/android-apk.yml` installs Node 22, Java 21 and Android SDK 36, creates the Capacitor Android project, builds the game, syncs it into Android and runs Gradle `assembleDebug`. The installable debug-signed APK is uploaded as an artifact named `shadows-of-the-forge-apk`.

Open the repository Actions tab, choose **Build Android APK**, open the latest successful run and download the APK artifact. Debug APKs are signed with the Android debug key and are suitable for sideload testing. Store distribution and stable upgrade signing require a private release keystore.

## Controls
Landscape is the intended layout. Move with WASD / arrow keys or the on-screen directional pad. Interact with Space / Enter or TALK. Open inventory with I / Escape or BAG. Encounters are real-time: light strike (J / Space), heavy finisher (R), Emberbrand (Q), dodge (K), guard (L), timed parry (P), and tonic (H). Light/heavy hits build Focus; parries and perfect dodges build more. At 100 Focus, unleash Forge Ascension. On phones, use the combat buttons shown during an encounter and the directional pad to reposition. Light and heavy attacks build enemy posture; a posture break creates a punish window. A correctly timed parry cancels an incoming strike and staggers the attacker.

## Runtime
Characters, props, terrain and effects are generated from Three.js geometry and materials at runtime. No remote art, models, audio or fonts are required. Sound effects use Web Audio. Saves remain local to the device/browser.
