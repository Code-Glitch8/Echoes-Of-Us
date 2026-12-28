"""
Echoes of Us — Master 3D Asset Regeneration Pipeline Runner.

Runs every stage deterministically:
  1. pbr_textures.py          -> 2K/1K PBR texture library + signage/decals
  2. character_pipeline.py    -> player-character.glb, echo-character.glb, player-fp-arms.glb
  3. build_architecture.py    -> modular ward architecture + raised ledge + decals
  4. build_puzzle_assets.py   -> pressure plate, sealed door, control panel, conduit
  5. build_furniture_and_props.py -> wheelchair, IV stand, furniture & 23 medical/env props
  6. render_previews.py       -> studio preview PNGs, contact sheets & asset_audit.json
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).parent
STAGES = [
    "pbr_textures.py",
    "rocketbox_pipeline.py",
    "build_architecture.py",
    "build_puzzle_assets.py",
    "build_furniture_and_props.py",
    "build_campaign_assets.py",
    "build_hospital_bed.py",
    "build_ending_assets.py",
    "render_previews.py",
]


def main():
    for s in STAGES:
        script = HERE / s
        print(f"\n========== Running {s} ==========", flush=True)
        res = subprocess.run([sys.executable, str(script)], check=False)
        if res.returncode != 0:
            print(f"[ERROR] Stage {s} exited with code {res.returncode}", file=sys.stderr)
            sys.exit(res.returncode)
    print("\n[DONE] All Echoes of Us 3D asset stages completed cleanly.")


if __name__ == "__main__":
    main()
