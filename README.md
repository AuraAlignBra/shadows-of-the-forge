# Shadows of the Forge

A native 3D dark-fantasy arena action game built with Godot 4.

## Play
- Move: WASD / arrow keys, or the on-screen directional controls.
- Strike: Space / STRIKE.
- Dash: Shift / DASH.
- Survive five escalating waves. Defeat enemies to earn occasional healing.

## Build an Android APK
The repository includes a GitHub Actions workflow at **Actions → Build Android APK → Run workflow**. The workflow exports a debug-installable APK and stores it as the `shadows-of-the-forge-android` artifact.

The project targets Android 6.0+ (min SDK 23), with ARMv7 and ARM64 builds enabled. Rendering uses Godot's mobile-compatible GL Compatibility renderer.

## Project
- Engine: Godot 4.4.1
- Renderer: GL Compatibility
- Genre: 3D action / arena survival
- Package: `com.atum.shadowsforge`

## Notes
The world, characters, lighting, arena architecture, combat, enemy waves, HUD, and mobile touch controls are generated in project code; no paid assets or API keys are required.
