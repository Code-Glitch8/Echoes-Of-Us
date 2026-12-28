"""
Echoes of Us — Full-Size Adult Adjustable Hospital Bed Generator.

Replaces `public/assets/models/furniture/adjustable-hospital-bed.glb` with an
ergonomic, production-grade adult bed matched to the 1.80m protagonist rig:
  - Local orientation: head end at -Z (matches rotation [0, Math.PI/2, 0] -> head at -X in world)
  - Total length: 2.34m (z in [-1.17, +1.17])
  - Total width:  1.08m (x in [-0.54, +0.54])
  - Floor casters resting flush on y = 0.00m
  - Flat mattress deck top: y = 0.66m (from foot z=+1.04 to hip z=-0.05)
  - Gentle 20-degree inclined backrest (from z=-0.05 to head z=-1.04, rising ~0.34m)
  - Fluffy rounded white pillow resting atop the backrest
  - Folded slate-blue cotton blanket, crisp sheets, tubular stainless side rails
    (lowered on the +X / visitor chair side), headboard/footboard, hydraulic base.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from glb_builder import (
    GLBBuilder, SceneNode, PBRMaterial,
    beveled_box, cylinder, rounded_pillow, sweep_tube, catmull_rom, tex_mat,
)

OUT_PATH = Path(r"d:\Echoes-Of-Us\public\assets\models\furniture\adjustable-hospital-bed.glb")

# Exported constants reused by FK verification
MATTRESS_FLAT_TOP = 0.66
BACKREST_PIVOT_Z = -0.06
BACKREST_LEN = 0.98
BACKREST_ANGLE_RAD = math.radians(20.0)  # gentle ergonomic 20 deg incline


def build_hospital_bed():
    frame_white = tex_mat("painted_metal_grey", "bed_frame_white", tint=(0.86, 0.88, 0.89, 1.0))
    frame_dark = tex_mat("painted_metal_grey", "bed_frame_steel", tint=(0.30, 0.34, 0.38, 1.0))
    chrome = tex_mat("stainless_steel", "bed_chrome_rails")
    rubber = tex_mat("rubber_matte", "bed_caster_rubber")
    accent_blue = tex_mat("old_plastic", "bed_trim_blue", tint=(0.24, 0.48, 0.64, 1.0))
    mattress_m = tex_mat("fabric_linen_aged", "bed_sheet_white", tint=(0.94, 0.95, 0.96, 1.0))
    blanket_m = tex_mat("fabric_blanket_slate", "bed_blanket_blue", tint=(0.48, 0.68, 0.82, 1.0))
    pillow_m = tex_mat("fabric_linen_aged", "bed_pillow_white", tint=(0.97, 0.97, 0.95, 1.0))

    root = SceneNode("HospitalBed_Root")

    W = 1.06
    L = 2.26

    # 1. Locking Hospital Casters (4 corners resting cleanly on y = 0.00m)
    wheel_r = 0.065
    for sx in (-0.43, 0.43):
        for sz in (-0.96, 0.96):
            wheel = cylinder(wheel_r, wheel_r, 0.036, segs=18).rotate_euler(rz=math.pi * 0.5)
            root.mesh_parts.append((wheel.translate(sx, wheel_r, sz), rubber))
            hub = cylinder(0.028, 0.028, 0.044, segs=12).rotate_euler(rz=math.pi * 0.5)
            root.mesh_parts.append((hub.translate(sx, wheel_r, sz), chrome))
            fork = beveled_box(0.068, 0.09, 0.068, bevel=0.006)
            root.mesh_parts.append((fork.translate(sx, wheel_r + 0.06, sz), frame_dark))
            pedal = beveled_box(0.026, 0.016, 0.065, bevel=0.003)
            root.mesh_parts.append((pedal.translate(sx + (0.04 if sx > 0 else -0.04), wheel_r + 0.02, sz + 0.04), accent_blue))

    # 2. Lower Chassis H-Frame + Hydraulic Lift Column
    for sx in (-0.43, 0.43):
        root.mesh_parts.append((beveled_box(0.06, 0.055, 1.98, bevel=0.006).translate(sx, 0.16, 0.0), frame_white))
    for sz in (-0.96, 0.0, 0.96):
        root.mesh_parts.append((beveled_box(0.92, 0.055, 0.06, bevel=0.006).translate(0, 0.16, sz), frame_white))
    # Dual scissor hydraulic columns
    for sz in (-0.42, 0.42):
        root.mesh_parts.append((cylinder(0.042, 0.048, 0.34, segs=14).translate(0, 0.33, sz), frame_dark))
        root.mesh_parts.append((cylinder(0.026, 0.026, 0.36, segs=14).translate(0.14, 0.33, sz * 0.65), chrome))

    # 3. Upper Steel Deck Frame (flat y = 0.49m, supporting mattress)
    for sx in (-0.50, 0.50):
        root.mesh_parts.append((beveled_box(0.048, 0.06, L, bevel=0.006).translate(sx, 0.49, 0.0), frame_white))
    for sz in (-1.08, -0.32, 0.36, 1.08):
        root.mesh_parts.append((beveled_box(W, 0.055, 0.048, bevel=0.006).translate(0, 0.49, sz), frame_white))
    root.mesh_parts.append((beveled_box(W - 0.06, 0.024, 1.12, bevel=0.004).translate(0, 0.515, 0.50), frame_dark))

    # 4. Flat Mattress Section (foot z = +1.06 to hip z = -0.06, top flat at y = 0.66m!)
    flat_len = 1.12
    flat_cz = BACKREST_PIVOT_Z + flat_len * 0.5  # +0.50
    root.mesh_parts.append((beveled_box(0.98, 0.14, flat_len, bevel=0.026, uv_scale=1.2).translate(0, MATTRESS_FLAT_TOP - 0.07, flat_cz), mattress_m))
    # Folded slate-blue hospital blanket covering legs smoothly from z=+0.08 to z=+1.06
    root.mesh_parts.append((beveled_box(1.01, 0.042, 0.98, bevel=0.018, uv_scale=1.4).translate(0, MATTRESS_FLAT_TOP + 0.012, 0.57), blanket_m))

    # 5. Gently Inclined Backrest Deck + Mattress Section (20 deg incline, head at -Z!)
    ang = BACKREST_ANGLE_RAD
    br_pivot_y = MATTRESS_FLAT_TOP - 0.07  # 0.59
    back_cz = -BACKREST_LEN * 0.5 * math.cos(ang) + BACKREST_PIVOT_Z
    back_cy = br_pivot_y + BACKREST_LEN * 0.5 * math.sin(ang)
    # Pivot note: rx = +ang lifts -Z end UP (+Y)!
    # Check: (0, 0, -0.5) rotated by Rx(+ang): y' = 0 - (-0.5)*sin(+ang) = +0.5*sin(ang) -> UP!
    br_deck = beveled_box(W - 0.08, 0.028, BACKREST_LEN, bevel=0.004)
    root.mesh_parts.append((br_deck.rotate_euler(rx=ang).translate(0, back_cy - 0.08 * math.cos(ang), back_cz - 0.08 * math.sin(ang)), frame_dark))

    br_mat = beveled_box(0.98, 0.14, BACKREST_LEN, bevel=0.028, uv_scale=1.2)
    root.mesh_parts.append((br_mat.rotate_euler(rx=ang).translate(0, back_cy, back_cz), mattress_m))

    # 6. Plump Rounded Pillow resting right atop the upper backrest (z ≈ -0.78)
    dist_p = 0.72
    p_z = BACKREST_PIVOT_Z - dist_p * math.cos(ang) + 0.095 * math.sin(ang)
    p_y = br_pivot_y + dist_p * math.sin(ang) + 0.095 * math.cos(ang)
    pillow = rounded_pillow(0.66, 0.13, 0.42, nx=20, ny=16)
    root.mesh_parts.append((pillow.rotate_euler(rx=ang).translate(0, p_y, p_z), pillow_m))

    # 7. Molded Off-White Headboard (at z = -1.14) & Footboard (at z = +1.14)
    for sz, h_top, is_head in [(-1.14, 1.18, True), (1.14, 0.90, False)]:
        panel_h = h_top - 0.48
        panel_cy = 0.48 + panel_h * 0.5
        root.mesh_parts.append((beveled_box(W + 0.02, panel_h, 0.068, bevel=0.022).translate(0, panel_cy, sz), frame_white))
        # Blue inset stripe accent matching Ward 04 aesthetic
        root.mesh_parts.append((beveled_box(W - 0.16, 0.12, 0.076, bevel=0.010).translate(0, panel_cy + (0.04 if is_head else 0.0), sz), accent_blue))
        # Side corner posts connecting down to frame
        for sx in (-0.49, 0.49):
            root.mesh_parts.append((cylinder(0.024, 0.024, h_top - 0.16, segs=12).translate(sx, 0.16 + (h_top - 0.16) * 0.5, sz), frame_white))

    # 8. Side Safety Rails: FULL rail on far side (-X, facing wall), LOWERED rail on visitor side (+X)
    # Far side (-X, raised)
    rail_x_far = -0.545
    for sz in (-0.86, -0.10):
        root.mesh_parts.append((cylinder(0.014, 0.014, 0.46, segs=10).translate(rail_x_far, 0.72, sz), frame_white))
    for ry in (0.64, 0.78, 0.92):
        root.mesh_parts.append((cylinder(0.013, 0.013, 0.80, segs=10).rotate_euler(rx=math.pi * 0.5).translate(rail_x_far, ry, -0.48), chrome))
    # Visitor side (+X, lowered neatly at foot edge so younger brother can reach across clearly)
    rail_x_near = 0.545
    for sz in (0.18, 0.86):
        root.mesh_parts.append((cylinder(0.014, 0.014, 0.34, segs=10).translate(rail_x_near, 0.65, sz), frame_white))
    for ry in (0.58, 0.72, 0.82):
        root.mesh_parts.append((cylinder(0.013, 0.013, 0.72, segs=10).rotate_euler(rx=math.pi * 0.5).translate(rail_x_near, ry, 0.52), chrome))

    # Subtle IV socket caps at head corners
    for sx in (-0.49, 0.49):
        root.mesh_parts.append((cylinder(0.022, 0.022, 0.04, segs=10).translate(sx, 0.52, -1.04), chrome))

    b = GLBBuilder("adjustable-hospital-bed")
    b.add_node(root)
    print("[BED]", b.export(OUT_PATH))
    print(f"[BED] Adult dims: width={W:.2f}m, length=2.34m, flat_top_y={MATTRESS_FLAT_TOP:.2f}m, pillow_center=(0, {p_y:.3f}, {p_z:.3f}), incline={math.degrees(ang):.1f}deg")


if __name__ == "__main__":
    build_hospital_bed()
