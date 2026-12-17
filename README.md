# Shadows of the Forge

**Active target: a complete, browser-playable 2D dark-fantasy RPG.** The web edition lives in [`web-rpg/`](web-rpg/), uses HTML5 Canvas 2D, JavaScript ES modules, Vite, CSS and Web Audio, and is designed for GitHub Pages and mobile browsers. It has no game-engine runtime or external sprite/audio dependencies.

## Browser edition

See [`web-rpg/README.md`](web-rpg/README.md) for setup, controls, architecture and GitHub Pages deployment. The browser game includes Hearthglen, Cinderwood Wilds, the Hollow Watch dungeon, NPC dialogue, a key-and-gate puzzle, turn-based combat, skills, consumables, merchant equipment, leveling, a boss finale, synthesized sound effects, touch controls and local saves.

## Run locally

```sh
cd web-rpg
npm install
npm run dev
```

## Deploy

Set the repository's Pages source to **GitHub Actions**. The workflow `.github/workflows/deploy-web-rpg.yml` builds the browser edition and publishes it to GitHub Pages. The source is currently developed on the `web-rpg-vertical-slice` branch; merge that branch into `main` when ready for the main Pages release.

## Repository note

The earlier native 3D prototype remains in the repository history and existing source tree for preservation. It is not used, imported, or required by the browser RPG. The active browser game is the `web-rpg/` project.
