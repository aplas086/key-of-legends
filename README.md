# Key of Legends

An isometric power-path adventure game built with React, TypeScript, Canvas, and Vite.

## Gameplay

Choose a safe route through 10 increasingly difficult levels. Defeat weaker enemies to absorb their power, collect weapons and runes, manage poison and traps, find keys, use portals, rescue the owl companion, and defeat each level boss. The final level features a three-phase Shadow Monarch encounter.

## Controls

- Arrow keys / WASD: move between rooms
- Z: undo
- R: restart level
- H: hint
- M: mute
- Esc: menu

Touch and pointer input are supported in the game canvas.

## Local development

```bash
npm install
npm run dev
```

For a production check:

```bash
npm run build
```

## Project notes

The original Playground export depends on Playground runtime hooks for resume and RPC behavior. The app keeps those hooks but also includes the standard Vite entry point so it can be developed independently.

The supplied archive contains valid biome backgrounds, but many character, prop, and audio files are placeholders containing `__MEDIA__`. Replace those files with the original media assets before public release for the intended visuals and music.
