# Shadows of the Forge — Browser RPG

A self-contained, mobile-friendly 2D RPG built with HTML5 Canvas, JavaScript ES modules, Vite, CSS and Web Audio. No game engine, external art, remote fonts, audio files, or runtime asset downloads.

## Run locally

Requires Node.js 20+.

```sh
cd web-rpg
npm install
npm run dev
```

Open the local URL printed by Vite. For a production build:

```sh
npm run build
npm run preview
```

## GitHub Pages

The workflow at `.github/workflows/deploy-web-rpg.yml` builds `web-rpg/` and deploys its `dist/` directory to GitHub Pages after a push to `main` or `web-rpg-vertical-slice`. In repository Settings → Pages, set the source to **GitHub Actions**. The built app uses the repository base path `/shadows-of-the-forge/`.

## Controls

- Move: WASD / arrow keys or the on-screen directional pad.
- Interact / advance dialogue: Space or Enter; mobile TALK button.
- Inventory: I / Escape; mobile BAG button.
- Combat: choose Attack, Emberbrand, Kindle, Tonic, Ether, or Flee in the battle panel.

## Included vertical slice

Hearthglen town, NPC dialogue, healer, merchant, quest giver, Cinderwood Wilds, chest/key puzzle, sealed dungeon gate, Hollow Watch dungeon, two enemy types, Hollow Knights, Cinder Warden boss, turn-based combat, skills, consumables, XP/leveling, gold, equipment purchases, synthesized SFX, responsive touch controls, and local save/load.

All visuals are drawn at runtime on Canvas. Save data is local to the player's browser and is not uploaded.
