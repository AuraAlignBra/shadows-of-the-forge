# Shadows of the Forge

**Active edition: a third-person 3D dark-fantasy action RPG for Android and the browser.**

The active game is in [`web-rpg/`](web-rpg/). It uses Three.js for real-time 3D rendering, Vite and JavaScript ES modules for the game, and Capacitor 8 for its Android application shell. Characters and environments are generated procedurally; no remote model, sprite, audio or font files are required.

## Build the Android APK

The workflow [Build Android APK](.github/workflows/android-apk.yml) compiles an installable debug-signed APK and uploads it as the `shadows-of-the-forge-apk` artifact. Open the repository's Actions tab, select the latest successful build, and download the artifact.

## Run the browser version

From `web-rpg/`, run `npm install`, then `npm run dev`. Run `npm run build` for a production bundle.

The older Canvas prototype remains in Git history; it is not the active game renderer.
