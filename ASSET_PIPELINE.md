# ECHOES OF US — Asset Pipeline (`ASSET_PIPELINE.md`)

All 3D assets, PBR texture maps, and preview renders are stored locally under `public/assets/` with zero runtime or build-time dependency on remote CDNs.

## Directory Layout

```text
public/assets/
├── models/
│   ├── characters/     # player-character, echo-character, player-fp-arms
│   ├── environment/    # modular walls, corners, door frame, ceiling, floor, ledge, decals
│   ├── furniture/      # bed, monitor, cabinet, chairs, crash cart, screen, walker, wheelchair, IV, side table, cabinet, shelf, bin
│   ├── medical/        # 23 medical & environmental storytelling props
│   └── puzzle/         # pressure-plate, sealed-door, door-control-panel, control-conduit
├── textures/           # 2K/1K PBR maps (albedo, normal, roughness, metallic, ao, orm) + signage/decals
└── previews/           # Per-asset studio preview PNGs + category contact sheets
```

## Regenerating Assets

Requirements: Python 3.10+ with `numpy` and `pillow` (no Blender or external CAD binaries required).

```bash
npm run assets:rebuild
# or directly:
py -3 scripts/asset_pipeline/run_all.py
```

### Pipeline Stages (`scripts/asset_pipeline/`)

1. **`pbr_textures.py`** — Procedural seamless periodic fBm/Voronoi PBR generator producing 2K (`ward_wall_plaster`, `ward_wall_damaged`, `floor_ceramic_tile`, `sealed_door_steel`) and 1K secondary material packs (`albedo.png`, OpenGL +Y `normal.png`, `roughness.png`, `metallic.png`, `ao.png`, packed glTF `orm.png`), plus bespoke signage, screens, dials, and alpha decals.
2. **`character_pipeline.py`** — Upgrades the CC BY 4.0 everyday-clothing character base (`scripts/asset_pipeline/base_man_in_hoodie.glb`) with 1K PBR fabric/skin/hair/sneaker maps and 5 additional keyframed humanoid clips (`TurnLeft`, `TurnRight`, `LookAround`, `Interact`, `Crouch`) alongside `Idle`, `Walk`, `Run`. Generates `player-character.glb`, `echo-character.glb` (spectral blue-grey base), and `player-fp-arms.glb`.
3. **`build_architecture.py`** — Builds beveled, UV-mapped modular ward architecture (`wall-modular-4m`, `wall-damaged-4m`, `wall-corner-inner`, `wall-door-frame`, `door-standard`, `floor-tile-module`, `ceiling-panel-module`, `ceiling-light-fluorescent`, `emergency-light`, `ventilation-grille`, `window-frosted`, `wall-pipes-module`, `electrical-panel`, `wall-handrail`, `raised-ledge`, decals).
4. **`build_puzzle_assets.py`** — Builds animated puzzle mechanisms (`pressure-plate` with `Depress`/`Release`, `sealed-door` with bolt retraction + twin sliding leaves `Open`/`Close`, `door-control-panel` with `Locked`/`Unlock`, and `control-conduit`).
5. **`build_furniture_and_props.py`** — Builds zero-dependency PBR replacements for `hospital-wheelchair.glb` and `abandoned-iv-stand.glb`, new furniture (`side-table`, `storage-cabinet`, `shelf-unit`, `waste-bin`), and 23 medical & environmental props (including animated `wall-clock`).
6. **`render_previews.py`** — Validates glTF 2.0 headers/buffers/UVs/normals/animations, exports `scripts/asset_pipeline/asset_audit.json` (exact world bounding boxes used to verify `src/wardData.ts` colliders), and renders per-asset PNGs plus category contact sheets in `public/assets/previews/`.

## Adding or Replacing a Single Asset

1. Replace the `.glb` inside the appropriate `public/assets/models/<category>/` folder.
2. Keep units in **metres**, `+Y` up, floor items grounded at `y = 0`, wall items mounted with back plane at `z = 0` facing `+Z`.
3. Use standard embedded JPEG/PNG PBR textures (avoid external KTX2/Meshopt WASM transcoder requirements).
4. Run `py -3 scripts/asset_pipeline/render_previews.py` to verify bounds and update `asset_audit.json`, then update matching collider dimensions in `src/wardData.ts` if the footprint changed.
5. Run `npm run build` to confirm TypeScript + Vite bundling succeeds cleanly.
