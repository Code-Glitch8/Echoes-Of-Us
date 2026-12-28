# ECHOES OF US
### Together Again

A browser-based first-person 3D puzzle mystery built with React, TypeScript, Three.js and Vite.

## Prototype 0.2

- First-person WASD movement, mouse look and jumping.
- A realistic hospital scene using free, textured GLB assets instead of primitive prop models.
- A rigged, animated Doctor character appears as the replayable Echo, with Idle, Walk and Run animation states.
- Record a run, press R, and replay the previous run as a translucent Echo.
- The Echo ignores ordinary world collision but can serve as a temporary stepping surface.
- Only the latest recording is retained.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

The asset downloader runs automatically before the dev server and build. It stores the validated GLB files in `public/models/`; no manual asset copying is needed. The CC0 prop assets and the CC BY 4.0 character attribution are documented in [public/ASSET_CREDITS.md](public/ASSET_CREDITS.md).

Open the local URL printed by Vite. Click **Enter the room** to enable mouse look.

## Controls

- WASD: move
- Mouse: look
- Space: jump
- E: interact with the bedside monitor
- R: restart and replay your latest recording
- Esc: release mouse / pause

This is the first playable foundation. The environment geometry is still custom-built to preserve the puzzle layout; the hospital props and Echo character are replaceable GLB assets.
