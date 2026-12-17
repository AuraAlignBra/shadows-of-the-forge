# Shadows of the Forge — Three.js Android RPG

A dark-fantasy RPG built with Three.js, Vite, JavaScript ES modules and Capacitor 9. The hero and cast are procedural collectible-style vinyl figures with oversized heads, expressive eyes, compact bodies, gear and animated movement. The world is a real 3D scene with a follow camera, instanced terrain, torches, water, trees, enemy models and combat effects.

## Web development
Install dependencies with `npm install`, run `npm run dev`, and create a production bundle with `npm run build`.

## Android APK
The GitHub Actions workflow `.github/workflows/android-apk.yml` installs Node 24, Java 21 and Android SDK 37, creates the Capacitor Android project, builds the game, syncs it into Android and runs Gradle `assembleDebug`. The installable debug-signed APK is uploaded as an artifact named `shadows-of-the-forge-apk`.

Open the repository Actions tab, choose **Build Android APK**, open the latest successful run and download the APK artifact. Debug APKs are signed with the Android debug key and are suitable for sideload testing. Store distribution and stable upgrade signing require a private release keystore.

## Controls
Landscape is the intended layout. Move with WASD / arrow keys or the on-screen directional pad. Interact with Space / Enter or TALK. Open inventory with I / Escape or BAG. Combat offers Strike, Emberbrand, Kindle, Tonic, Ether and Retreat.

## Runtime
Characters, props, terrain and effects are generated from Three.js geometry and materials at runtime. No remote art, models, audio or fonts are required. Sound effects use Web Audio. Saves remain local to the device/browser.
