# ECHOES OF US — Asset Credits & Licenses (`ASSET_CREDITS.md`)

All runtime assets are bundled locally under `public/assets/` with no remote CDN fetches required at runtime.

## Original Project Assets (Procedural PBR + glTF 2.0 Pipeline)

Created specifically for **Echoes of Us · Together Again** via `scripts/asset_pipeline/` (released with the project):

- **Environment Architecture (18 GLBs)**: `wall-modular-4m`, `wall-damaged-4m`, `wall-corner-inner`, `wall-door-frame`, `door-standard`, `floor-tile-module`, `ceiling-panel-module`, `ceiling-light-fluorescent`, `emergency-light`, `ventilation-grille`, `window-frosted`, `wall-pipes-module`, `electrical-panel`, `wall-handrail`, `raised-ledge`, `decal-grime-puddle`, `decal-scuff-marks`, `decal-water-leak`.
- **Puzzle Assets (6 GLBs)**: `pressure-plate`, `sealed-door`, `door-control-panel`, `control-conduit`, `hold-switch`, `memory-anchor`.
- **Furniture Replacements & Additions (6 GLBs)**: `hospital-wheelchair`, `abandoned-iv-stand`, `side-table`, `storage-cabinet`, `shelf-unit`, `waste-bin`.
- **Medical & Environmental Props (23 GLBs)**: `blood-pressure-monitor`, `stethoscope`, `medical-tray`, `medical-supply-box`, `clipboard`, `paper-files-folder`, `patient-chart`, `medicine-packaging`, `disposable-gloves`, `bandage-rolls`, `medical-bottles`, `wall-dispenser`, `wall-clock`, `intercom-speaker`, `wall-control-panel`, `electrical-socket`, `fire-safety-sign`, `fire-extinguisher`, `noticeboard`, `curtain-rail-set`, `pillow-and-blanket`, `personal-belongings`, `exposed-cable-bundle`.
- **Archive Assets — Chapter 03 (9 GLBs)**: `filing-cabinet`, `archive-desk`, `office-chair`, `crt-monitor`, `old-computer`, `tape-recorder`, `desk-lamp`, `photo-frame-a`, `photo-frame-b`.
- **Waiting Room Assets — Chapter 04 (6 GLBs)**: `reception-desk`, `vending-machine`, `water-dispenser`, `indoor-plant`, `old-television`, `magazine-table`.
- **Domestic Assets — Chapters 05 & 06 (9 GLBs)**: `sofa`, `coffee-table`, `dining-table`, `domestic-chair`, `bookshelf`, `floor-lamp`, `domestic-bed`, `kitchen-counter`, `woven-rug`.
- **First-Person Arms Viewmodel (1 GLB)**: `player-fp-arms`.
- **PBR Texture Library & Signage (`public/assets/textures/`)**: 33 procedural PBR texture packs (including `carpet_corridor`, `wood_oak_floor`, `wallpaper_warm_faded`, `fabric_sofa_linen`, `archive_metal_olive`, `formica_cream`, `rug_woven`) plus bespoke signage, CRT screens, memory photos, dials, and decals.

## CC0 1.0 Universal (Public Domain) — Retained Furniture Models

No attribution required; redistributed locally under `public/assets/models/furniture/`:

- **Adjustable Hospital Bed** (`adjustable-hospital-bed.glb`) — Mint, CC0 1.0. https://mint.gg/free-3d-models/adjustable-hospital-bed
- **Hospital Patient Monitor** (`hospital-patient-monitor.glb`) — Mint, CC0 1.0. https://mint.gg/free-3d-models/hospital-patient-monitor
- **Hospital Privacy Screen** (`hospital-privacy-screen.glb`) — Mint, CC0 1.0. https://mint.gg/free-3d-models/hospital-privacy-screen
- **Hospital Bedside Cabinet** (`hospital-bedside-cabinet.glb`) — Mint, CC0 1.0. https://mint.gg/free-3d-models/hospital-bedside-cabinet
- **Hospital Waiting Room Chairs** (`hospital-waiting-room-chairs.glb`) — Mint, CC0 1.0. https://mint.gg/free-3d-models/hospital-waiting-room-chairs
- **Medical Crash Cart** (`medical-crash-cart.glb`) — Mint, CC0 1.0. https://mint.gg/free-3d-models/medical-crash-cart
- **Mobility Walker Frame** (`mobility-walker-frame.glb`) — Mint, CC0 1.0. https://mint.gg/free-3d-models/mobility-walker-frame

## MIT License — Photorealistic Scanned Characters

- **Microsoft Rocketbox Avatar Library** — Copyright (c) 2020 Microsoft, MIT License. https://github.com/microsoft/Microsoft-Rocketbox
  - Citation: Gonzalez-Franco et al., *The Rocketbox library and the utility of freely available rigged avatars*, Frontiers in Virtual Reality (2020), `doi:10.3389/frvir.2020.561558`.
  - Web-ready GLB source conversions: `codepawl/rocketbox-avatars-glb` (MIT).
  - Assets adapted locally via `scripts/asset_pipeline/rocketbox_pipeline.py`:
    - `public/assets/models/characters/player-character.glb` (`male-adult-20`, `1.805 m`, 80-bone `Bip01` rig, 2K scanned albedo/normal + derived ORM roughness/AO maps, 11 custom FK/IK-baked animations with finger curls & eyelid blinks).
    - `public/assets/models/characters/echo-character.glb` (matching `male-adult-20` variant used for progressive Echo aging & shadows).
    - `public/assets/models/characters/younger-brother.glb` (`male-child-01`, `1.434 m`, matching 80-bone `Bip01` rig, chest graphic removed & sweater muted to dusty steel-blue, 2K PBR maps, 11 custom animations including `SitIdle` and `SitCry` w/ furrowed brows & shut eyelids).
    - `public/assets/models/characters/player-fp-arms.glb` (first-person forearms & hands textured directly with cropped scanned hoodie sleeve & skin maps from `male-adult-20`).

## Replaced Legacy Assets (Not Used at Runtime)

The previous `public/models/` KTX2/Meshopt models (`hospital-wheelchair.glb`, `abandoned-iv-stand.glb` by Tevy, CC0 1.0) and `doctor.glb` (vinish.dev, CC BY 4.0) have been superseded by zero-dependency PBR assets and the matching everyday-clothes character rig inside `public/assets/`. Original legacy credits remain preserved in `public/ASSET_CREDITS.md`.
