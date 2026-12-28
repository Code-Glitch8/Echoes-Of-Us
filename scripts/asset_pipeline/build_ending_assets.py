"""
Echoes of Us — Ending & Ward Extension Assets.
Generates:
  1. public/assets/models/furniture/visitor-chair.glb — Warm oak frame + cushioned
     hospital bedside visitor chair (seat y=0.46m, facing +Z).
  2. public/assets/models/medical/getwell-flowers.glb — Frosted glass vase with
     soft sunlit stems & blossoms for the clean vibrant hospital room ending.
  3. public/assets/models/environment/ledge-steps.glb — Industrial steel step risers
     beside the Ward 04 observation ledge so climbing to the upper lever feels physical.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from glb_builder import (
    GLBBuilder, SceneNode, PBRMaterial,
    beveled_box, cylinder, catmull_rom, sweep_tube, lathe, tex_mat,
)

def make_ellipsoid(rx: float, ry: float, rz: float, segs: int = 10):
    profile = [(max(0.0005, math.sin(math.pi * i / 6.0) * rx), math.cos(math.pi * i / 6.0) * ry) for i in range(7)]
    m = lathe(profile, segs=segs)
    if abs(rz - rx) > 1e-5:
        m.positions[:, 2] *= (rz / rx)
    return m

FURN_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\furniture")
MED_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\medical")
ENV_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\environment")


def build_visitor_chair():
    """Generous real-world oak visitor chair sized precisely for younger-brother.glb (scale 0.78):
    - Outer width: 0.62m (inner clearance between armrests = 0.50m)
    - Seat depth:  0.54m (z in [-0.24, +0.30])
    - Seat top:    y = 0.420m (flat cushion top)
    - Backrest front face: z = -0.21m (gently clear behind seated back)
    """
    wood = tex_mat("wood_oak_floor", "vc_oak_frame", tint=(0.72, 0.58, 0.42, 1.0))
    fabric = tex_mat("fabric_blanket_slate", "vc_cushion_fabric", tint=(0.36, 0.50, 0.58, 1.0))
    foot = tex_mat("rubber_matte", "vc_rubber_glides")

    root = SceneNode("VisitorChair_Root")
    # Four sturdy warm oak legs (x = ±0.285m -> clear 0.51m inside width!)
    for sx in (-0.285, 0.285):
        for sz in (-0.245, 0.245):
            leg_h = 0.88 if sz < 0 else 0.41
            root.mesh_parts.append((beveled_box(0.048, leg_h, 0.048, bevel=0.006).translate(sx, leg_h * 0.5, sz), wood))
            root.mesh_parts.append((cylinder(0.023, 0.025, 0.016, segs=10).translate(sx, 0.008, sz), foot))
        # Side stretcher rails & wide armrests (top at y = 0.61m)
        root.mesh_parts.append((beveled_box(0.032, 0.032, 0.49, bevel=0.004).translate(sx, 0.16, 0.0), wood))
        root.mesh_parts.append((beveled_box(0.058, 0.032, 0.53, bevel=0.008).translate(sx, 0.60, 0.01), wood))
        root.mesh_parts.append((beveled_box(0.038, 0.20, 0.038, bevel=0.005).translate(sx, 0.49, 0.245), wood))

    # Seat frame & flat cushioned pad (top EXACTLY at y = 0.420m!)
    root.mesh_parts.append((beveled_box(0.56, 0.042, 0.52, bevel=0.005).translate(0, 0.34, 0.02), wood))
    root.mesh_parts.append((beveled_box(0.52, 0.068, 0.50, bevel=0.018, uv_scale=2.0).translate(0, 0.386, 0.03), fabric))

    # Backrest oak top rail & padded cushion pushed cleanly behind z = -0.21m
    root.mesh_parts.append((beveled_box(0.58, 0.044, 0.038, bevel=0.006).translate(0, 0.86, -0.248), wood))
    root.mesh_parts.append((beveled_box(0.52, 0.32, 0.058, bevel=0.016, uv_scale=2.0).translate(0, 0.68, -0.238), fabric))

    b = GLBBuilder("visitor-chair")
    b.add_node(root)
    print("[ENDING]", b.export(FURN_DIR / "visitor-chair.glb"))


def build_getwell_flowers():
    glass = tex_mat("frosted_glass", "gw_vase_glass", tint=(0.82, 0.92, 0.94, 0.68), alpha_mode="BLEND")
    stem_m = PBRMaterial("gw_stem", base_color_factor=(0.24, 0.46, 0.24, 1.0), roughness_factor=0.72)
    petal_a = PBRMaterial("gw_petal_gold", base_color_factor=(0.98, 0.84, 0.42, 1.0), roughness_factor=0.58)
    petal_b = PBRMaterial("gw_petal_cream", base_color_factor=(0.98, 0.95, 0.88, 1.0), roughness_factor=0.55)
    petal_c = PBRMaterial("gw_petal_peach", base_color_factor=(0.96, 0.68, 0.56, 1.0), roughness_factor=0.60)
    center_m = PBRMaterial("gw_center", base_color_factor=(0.76, 0.48, 0.14, 1.0), roughness_factor=0.75)

    root = SceneNode("GetWellFlowers_Root")
    vase_prof = [(0.052, 0.0), (0.068, 0.08), (0.070, 0.16), (0.048, 0.22), (0.058, 0.27)]
    root.mesh_parts.append((lathe(vase_prof, segs=20), glass))

    blooms = [
        (0.0, 0.44, 0.0, petal_a),
        (-0.075, 0.40, 0.055, petal_b),
        (0.082, 0.41, 0.035, petal_c),
        (-0.045, 0.39, -0.068, petal_c),
        (0.062, 0.37, -0.058, petal_a),
        (0.012, 0.46, -0.032, petal_b),
    ]
    for i, (bx, by, bz, pm) in enumerate(blooms):
        pts = catmull_rom([(0.0, 0.12, 0.0), (bx * 0.45, 0.28, bz * 0.45), (bx, by, bz)], samples_per_seg=4)
        root.mesh_parts.append((sweep_tube(pts, 0.0055, segs=6, cap=True), stem_m))
        root.mesh_parts.append((make_ellipsoid(0.019, 0.014, 0.019, 8).translate(bx, by, bz), center_m))
        for k in range(5):
            ang = k * math.tau / 5.0 + i * 0.4
            px = bx + math.cos(ang) * 0.028
            pz = bz + math.sin(ang) * 0.028
            root.mesh_parts.append((make_ellipsoid(0.024, 0.009, 0.018, 8).rotate_euler(ry=-ang).translate(px, by + 0.004, pz), pm))

    b = GLBBuilder("getwell-flowers")
    b.add_node(root)
    print("[ENDING]", b.export(MED_DIR / "getwell-flowers.glb"))


def build_ledge_steps():
    """Two-tier bolted industrial steel step block enabling smooth climb onto the 2.15m Ward ledge."""
    steel = tex_mat("painted_metal_grey", "ls_steel_frame")
    tread = tex_mat("diamond_plate_steel", "ls_diamond_tread")
    hazard = tex_mat("hazard_stripe", "ls_hazard_edge")

    root = SceneNode("LedgeSteps_Root")
    # Tier 1 (0.72m tall) & Tier 2 (1.42m tall) descending eastward from ledge edge x=2.1
    tiers = [
        (0.95, 1.42, 1.15, 0.0),
        (1.90, 0.72, 1.15, 0.0),
    ]
    for cx, h, d, cz in tiers:
        root.mesh_parts.append((beveled_box(0.95, h, d, bevel=0.01).translate(cx - 0.95, h * 0.5, cz), steel))
        root.mesh_parts.append((beveled_box(0.92, 0.026, d - 0.04, bevel=0.005, uv_scale=1.6).translate(cx - 0.95, h + 0.01, cz), tread))
        root.mesh_parts.append((beveled_box(0.96, 0.055, 0.06, bevel=0.004, uv_scale=2.0).translate(cx - 0.95, h - 0.02, cz + d * 0.5 + 0.006), hazard))

    b = GLBBuilder("ledge-steps")
    b.add_node(root)
    print("[ENDING]", b.export(ENV_DIR / "ledge-steps.glb"))


if __name__ == "__main__":
    build_visitor_chair()
    build_getwell_flowers()
    build_ledge_steps()
