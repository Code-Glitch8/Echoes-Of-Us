"""
Echoes of Us — Major Furniture Replacements & Complete Medical/Environmental Prop Pack.

Outputs:
  public/assets/models/furniture/
    - hospital-wheelchair.glb   (replaces broken KTX2/Meshopt tevy.dev GLB)
    - abandoned-iv-stand.glb    (replaces broken KTX2/Meshopt tevy.dev GLB)
    - side-table.glb            (institutional rolling overbed side table)
    - storage-cabinet.glb       (tall glass/steel medical supply cabinet)
    - shelf-unit.glb            (dusty 5-tier galvanized utility shelf)
    - waste-bin.glb             (stainless clinical pedal bin)
    (Plus the 7 verified CC0 2K-PBR mint.gg furniture GLBs already staged here!)

  public/assets/models/medical/
    - blood-pressure-monitor.glb
    - stethoscope.glb
    - medical-tray.glb
    - medical-supply-box.glb
    - clipboard.glb
    - paper-files-folder.glb
    - patient-chart.glb
    - medicine-packaging.glb
    - disposable-gloves.glb
    - bandage-rolls.glb
    - medical-bottles.glb
    - wall-dispenser.glb
    - wall-clock.glb            (animated Hour/Minute/Second hands!)
    - intercom-speaker.glb
    - wall-control-panel.glb
    - electrical-socket.glb
    - fire-safety-sign.glb      (illuminated EXIT sign)
    - fire-extinguisher.glb     (institutional wall fire extinguisher)
    - noticeboard.glb
    - curtain-rail-set.glb      (ceiling track + draped pleated privacy curtain)
    - pillow-and-blanket.glb    (sculpted pillow + folded blanket stack)
    - personal-belongings.glb   (chipped mug, eyeglasses, frame, wristwatch, bag)
    - exposed-cable-bundle.glb  (wall/ceiling drooping cables & junction box)
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from glb_builder import (
    GLBBuilder, SceneNode, PBRMaterial, AnimClip, AnimTrack,
    beveled_box, plain_box, cylinder, torus, lathe, sweep_tube, catmull_rom,
    frame_rect, uv_quad, uv_disc, grid_sheet, rounded_pillow,
    tex_mat, img_mat, glass_mat, quat_from_euler,
)

FURN_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\furniture")
MED_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\medical")


# ---------------------------------------------------------------------------
# Major Furniture (zero-dependency high-detail PBR)
# ---------------------------------------------------------------------------

def build_wheelchair():
    """Realistic folding institutional wheelchair (bottom y=0, facing +Z)."""
    chrome = tex_mat("stainless_steel", "wc_chrome")
    rubber = tex_mat("rubber_matte", "wc_rubber")
    vinyl = tex_mat("vinyl_muted_blue", "wc_vinyl_seat", double_sided=True)
    dark_m = tex_mat("painted_metal_grey", "wc_dark_metal")

    nd = SceneNode("Wheelchair_Root")
    wr = 0.305  # 24" rear wheel radius
    wy = wr     # rear axle height
    wz = -0.14  # rear axle Z
    hx = 0.31   # wheel plane offset from center

    # Rear spoked wheels + rubber tread tyre + chrome push hand rims
    for sx in (-1, 1):
        wx = sx * hx
        nd.mesh_parts.append((torus(wr - 0.022, 0.022, 36, 14).rotate_euler(ry=math.pi * 0.5).translate(wx, wy, wz), rubber))
        nd.mesh_parts.append((torus(wr - 0.044, 0.010, 32, 10).rotate_euler(ry=math.pi * 0.5).translate(wx, wy, wz), chrome))
        # Outer push hand-rim
        nd.mesh_parts.append((torus(wr - 0.056, 0.008, 32, 10).rotate_euler(ry=math.pi * 0.5).translate(wx + sx * 0.036, wy, wz), chrome))
        # Hub & 16 radial spokes
        nd.mesh_parts.append((cylinder(0.032, 0.032, 0.075, 16).rotate_euler(rz=math.pi * 0.5).translate(wx, wy, wz), dark_m))
        for i in range(16):
            a = i / 16.0 * math.tau
            sp = cylinder(0.0025, 0.0025, (wr - 0.048) * 2.0, 6).rotate_euler(rx=a).translate(wx, wy, wz)
            if i < 8:
                nd.mesh_parts.append((sp, chrome))
        # Push rim standoffs
        for i in range(6):
            a = i / 6.0 * math.tau
            cy = wy + math.sin(a) * (wr - 0.056)
            cz = wz + math.cos(a) * (wr - 0.056)
            nd.mesh_parts.append((cylinder(0.004, 0.004, 0.038, 6).rotate_euler(rz=math.pi * 0.5).translate(wx + sx * 0.018, cy, cz), chrome))

        # Front swivel caster wheel (r=0.095m) + fork
        fx, fz = sx * 0.24, 0.30
        nd.mesh_parts.append((torus(0.075, 0.020, 24, 12).rotate_euler(ry=math.pi * 0.5).translate(fx, 0.095, fz), rubber))
        nd.mesh_parts.append((cylinder(0.028, 0.028, 0.042, 12).rotate_euler(rz=math.pi * 0.5).translate(fx, 0.095, fz), dark_m))
        nd.mesh_parts.append((beveled_box(0.056, 0.14, 0.032, bevel=0.004).translate(fx, 0.16, fz), dark_m))
        nd.mesh_parts.append((cylinder(0.014, 0.014, 0.26, 12).translate(fx, 0.32, fz), chrome))

        # Bent tubular side frame rail + backrest upright + push handle
        frame_pts = catmull_rom([
            (sx * 0.24, 0.96, -0.34),
            (sx * 0.24, 0.96, -0.22),
            (sx * 0.24, 0.50, -0.22),
            (sx * 0.24, 0.48,  0.26),
            (sx * 0.24, 0.20,  0.38),
        ], 6)
        nd.mesh_parts.append((sweep_tube(frame_pts, 0.014, segs=12, cap=True), chrome))
        # Lower horizontal axle strut
        low_pts = catmull_rom([
            (sx * 0.24, wy, wz),
            (sx * 0.24, 0.24, -0.18),
            (sx * 0.24, 0.24,  0.30),
        ], 5)
        nd.mesh_parts.append((sweep_tube(low_pts, 0.013, segs=10, cap=True), chrome))
        # Ribbed rubber push grip
        nd.mesh_parts.append((cylinder(0.020, 0.019, 0.13, 14).rotate_euler(rx=math.pi * 0.5).translate(sx * 0.24, 0.96, -0.34), rubber))
        # Curved armrest & side guard panel
        arm_pts = catmull_rom([
            (sx * 0.24, 0.50, -0.20),
            (sx * 0.24, 0.72, -0.20),
            (sx * 0.24, 0.72,  0.18),
            (sx * 0.24, 0.49,  0.18),
        ], 5)
        nd.mesh_parts.append((sweep_tube(arm_pts, 0.012, segs=10), chrome))
        nd.mesh_parts.append((beveled_box(0.056, 0.032, 0.34, bevel=0.008).translate(sx * 0.24, 0.735, -0.02), rubber))
        # Side wheel-lock toggle brake
        nd.mesh_parts.append((beveled_box(0.028, 0.045, 0.085, bevel=0.004).translate(sx * 0.265, 0.45, 0.12), dark_m))
        nd.mesh_parts.append((cylinder(0.009, 0.009, 0.12, 10).rotate_euler(rx=0.45).translate(sx * 0.275, 0.51, 0.15), rubber))
        # Flip-up diamond-plate footrest
        nd.mesh_parts.append((beveled_box(0.16, 0.014, 0.18, bevel=0.004).translate(sx * 0.14, 0.14, 0.44), dark_m))
        nd.mesh_parts.append((cylinder(0.009, 0.009, 0.12, 8).rotate_euler(rx=math.pi * 0.5).translate(sx * 0.22, 0.14, 0.39), chrome))

    # Folding X-cross brace underneath seat
    nd.mesh_parts.append((cylinder(0.010, 0.010, 0.58, 10).rotate_euler(rz=0.72).translate(0, 0.35, 0.04), dark_m))
    nd.mesh_parts.append((cylinder(0.010, 0.010, 0.58, 10).rotate_euler(rz=-0.72).translate(0, 0.35, 0.04), dark_m))
    nd.mesh_parts.append((cylinder(0.012, 0.012, 0.48, 10).rotate_euler(rz=math.pi * 0.5).translate(0, 0.47, 0.20), chrome))
    # Rear tipping axle bar
    nd.mesh_parts.append((cylinder(0.013, 0.013, 0.58, 12).rotate_euler(rz=math.pi * 0.5).translate(0, wy, wz), dark_m))

    # Stitched vinyl seat sling & slight sag backrest sling
    seat = grid_sheet(0.46, 0.42, 12, 10, lambda u, v: -0.022 * math.sin(u * math.pi), uv_scale=1.6, thickness=0.014)
    seat.rotate_euler(rx=-math.pi * 0.5).translate(0, 0.495, 0.02)
    nd.mesh_parts.append((seat, vinyl))
    back = grid_sheet(0.46, 0.38, 12, 10, lambda u, v: -0.025 * math.sin(u * math.pi), uv_scale=1.6, thickness=0.014)
    back.translate(0, 0.72, -0.22)
    nd.mesh_parts.append((back, vinyl))
    # Calf strap
    nd.mesh_parts.append((beveled_box(0.45, 0.075, 0.010, bevel=0.002).translate(0, 0.28, 0.34), rubber))

    b = GLBBuilder("hospital-wheelchair")
    b.add_node(nd)
    print("[FURN]", b.export(FURN_DIR / "hospital-wheelchair.glb", ground_y=True))


def build_iv_stand():
    """Realistic 5-leg wheeled stainless IV stand with telescoping pole, 4 hooks,
    saline bag, drip chamber & spline tubing (bottom y=0)."""
    chrome = tex_mat("stainless_steel", "iv_chrome")
    dark = tex_mat("painted_metal_grey", "iv_dark_collar")
    rubber = tex_mat("rubber_matte", "iv_caster_rubber")
    bag_lbl = img_mat("signage/iv_bag_label.png", "iv_saline_bag", roughness=0.22, alpha_mode="BLEND", double_sided=True)
    tube_m = glass_mat("iv_tubing", (0.78, 0.87, 0.88, 0.52), roughness=0.2)

    nd = SceneNode("IV_Stand_Root")
    # Weighted 5-star caster base
    hub = lathe([(0.002, 0.08), (0.068, 0.08), (0.075, 0.11), (0.042, 0.15), (0.026, 0.17)], segs=20)
    nd.mesh_parts.append((hub, dark))
    for i in range(5):
        a = i / 5.0 * math.tau
        ca, sa = math.cos(a), math.sin(a)
        leg_pts = [(ca * 0.05, 0.11, sa * 0.05), (ca * 0.26, 0.085, sa * 0.26), (ca * 0.30, 0.068, sa * 0.30)]
        nd.mesh_parts.append((sweep_tube(leg_pts, 0.016, segs=10, cap=True), dark))
        # Twin swivel caster wheel at leg tip
        cx, cz = ca * 0.30, sa * 0.30
        nd.mesh_parts.append((cylinder(0.010, 0.010, 0.04, 10).translate(cx, 0.052, cz), chrome))
        nd.mesh_parts.append((torus(0.024, 0.008, 18, 8).rotate_euler(ry=a).translate(cx, 0.032, cz), rubber))

    # Telescoping chrome mast + locking thumbscrew collar
    nd.mesh_parts.append((cylinder(0.016, 0.018, 1.05, 16).translate(0, 0.66, 0), chrome))
    nd.mesh_parts.append((cylinder(0.024, 0.024, 0.065, 16).translate(0, 1.18, 0), dark))
    nd.mesh_parts.append((cylinder(0.012, 0.012, 0.055, 10).rotate_euler(rz=math.pi * 0.5).translate(0.038, 1.18, 0), rubber))
    nd.mesh_parts.append((cylinder(0.011, 0.011, 0.86, 16).translate(0, 1.61, 0), chrome))

    # 4-hook ram's horn top hanger
    nd.mesh_parts.append((cylinder(0.020, 0.020, 0.04, 14).translate(0, 2.04, 0), dark))
    for i in range(4):
        a = i * math.pi * 0.5 + math.pi * 0.25
        ca, sa = math.cos(a), math.sin(a)
        hp = catmull_rom([
            (0, 2.04, 0),
            (ca * 0.09, 2.02, sa * 0.09),
            (ca * 0.14, 1.98, sa * 0.14),
            (ca * 0.125, 2.02, sa * 0.125),
        ], 6)
        nd.mesh_parts.append((sweep_tube(hp, 0.005, segs=8, cap=True), chrome))

    # Hanging translucent 500 mL saline IV bag + label + drip chamber + tubing
    bx, bz = 0.09, 0.09
    bag_body = beveled_box(0.115, 0.21, 0.038, bevel=0.014).rotate_euler(ry=math.pi * 0.25).translate(bx, 1.84, bz)
    nd.mesh_parts.append((bag_body, bag_lbl))
    # Port nipple & drip chamber
    nd.mesh_parts.append((cylinder(0.010, 0.010, 0.035, 10).translate(bx, 1.72, bz), dark))
    nd.mesh_parts.append((cylinder(0.014, 0.012, 0.075, 12).translate(bx, 1.66, bz), tube_m))
    # Spline-swept flexible tubing + roller clamp
    tpts = catmull_rom([
        (bx, 1.62, bz),
        (bx + 0.02, 1.42, bz + 0.03),
        (bx - 0.01, 1.18, bz + 0.04),
        (bx + 0.03, 0.96, bz - 0.01),
        (bx + 0.08, 0.85, bz + 0.02),
    ], 7)
    nd.mesh_parts.append((sweep_tube(tpts, 0.004, segs=8), tube_m))
    nd.mesh_parts.append((beveled_box(0.020, 0.048, 0.016, bevel=0.003).translate(bx, 1.24, bz + 0.038), dark))

    b = GLBBuilder("abandoned-iv-stand")
    b.add_node(nd)
    print("[FURN]", b.export(FURN_DIR / "abandoned-iv-stand.glb", ground_y=True))


def build_side_table():
    """Institutional rolling overbed / bedside C-frame table."""
    frame_m = tex_mat("painted_metal_grey", "st_frame")
    top_m = tex_mat("wood_laminate", "st_top_laminate", tint=(0.76, 0.78, 0.76, 1.0))
    rubber = tex_mat("rubber_matte", "st_casters")
    ss = tex_mat("stainless_steel", "st_steel")

    nd = SceneNode("Side_Table_Root")
    # C-base steel legs + 4 twin casters
    nd.mesh_parts.append((beveled_box(0.06, 0.045, 0.44, bevel=0.005).translate(-0.28, 0.075, 0), frame_m))
    for sz in (-0.19, 0.19):
        nd.mesh_parts.append((beveled_box(0.68, 0.045, 0.045, bevel=0.005).translate(0.04, 0.075, sz), frame_m))
        for cx in (-0.28, 0.34):
            nd.mesh_parts.append((cylinder(0.026, 0.026, 0.024, 14).rotate_euler(rx=math.pi * 0.5).translate(cx, 0.026, sz), rubber))
            nd.mesh_parts.append((cylinder(0.008, 0.008, 0.035, 8).translate(cx, 0.048, sz), ss))
    # Telescoping vertical column
    nd.mesh_parts.append((beveled_box(0.065, 0.52, 0.065, bevel=0.006).translate(-0.26, 0.34, 0), frame_m))
    nd.mesh_parts.append((beveled_box(0.048, 0.34, 0.048, bevel=0.005).translate(-0.26, 0.68, 0), ss))
    # Height-release lever
    nd.mesh_parts.append((beveled_box(0.11, 0.014, 0.026, bevel=0.003).translate(-0.19, 0.72, 0), rubber))
    # Laminate tabletop with subtle raised spill lip
    nd.mesh_parts.append((beveled_box(0.84, 0.030, 0.46, bevel=0.006, uv_scale=1.2).translate(0.06, 0.855, 0), top_m))
    nd.mesh_parts.append((frame_rect(0.85, 0.47, 0.016, 0.016, bevel=0.003).rotate_euler(rx=math.pi * 0.5).translate(0.06, 0.874, 0), ss))

    b = GLBBuilder("side-table")
    b.add_node(nd)
    print("[FURN]", b.export(FURN_DIR / "side-table.glb", ground_y=True))


def build_storage_cabinet():
    """Tall institutional steel & frosted-glass medical supply cabinet."""
    body = tex_mat("painted_metal_cream", "cab_body", tint=(0.74, 0.79, 0.77, 1.0))
    trim = tex_mat("painted_metal_grey", "cab_trim")
    ss = tex_mat("stainless_steel", "cab_steel")
    glass = tex_mat("frosted_glass", "cab_glass", tint=(0.78, 0.88, 0.90, 0.38), alpha_mode="BLEND")
    box_m = tex_mat("cardboard", "cab_inner_box")

    nd = SceneNode("Storage_Cabinet_Root")
    W, H, D = 1.04, 1.92, 0.46
    # Base plinth
    nd.mesh_parts.append((beveled_box(W, 0.10, D - 0.02, bevel=0.006).translate(0, 0.05, -0.01), trim))
    # Back, side, top, bottom panels (hollow interior!)
    nd.mesh_parts.append((beveled_box(W, H - 0.10, 0.03, bevel=0.004).translate(0, 0.10 + (H - 0.10) * 0.5, -D * 0.5 + 0.015), body))
    for sx in (-1, 1):
        nd.mesh_parts.append((beveled_box(0.03, H - 0.10, D, bevel=0.004).translate(sx * (W * 0.5 - 0.015), 0.10 + (H - 0.10) * 0.5, 0), body))
    nd.mesh_parts.append((beveled_box(W + 0.02, 0.04, D + 0.02, bevel=0.006).translate(0, H - 0.02, 0), body))
    nd.mesh_parts.append((beveled_box(W, 0.03, D, bevel=0.004).translate(0, 0.115, 0), body))
    # Interior shelves + subtle stocked silhouettes
    for sy in (0.55, 0.96, 1.32, 1.62):
        nd.mesh_parts.append((beveled_box(W - 0.07, 0.020, D - 0.07, bevel=0.003).translate(0, sy, -0.01), trim))
    nd.mesh_parts.append((beveled_box(0.24, 0.18, 0.22, bevel=0.004).translate(-0.22, 1.06, -0.02), box_m))
    nd.mesh_parts.append((beveled_box(0.20, 0.16, 0.18, bevel=0.004).translate(0.18, 1.41, -0.03), box_m))
    nd.mesh_parts.append((cylinder(0.045, 0.045, 0.14, 12).translate(-0.18, 1.40, 0.0), ss))
    # Lower solid double doors
    for sx in (-1, 1):
        dw = W * 0.5 - 0.035
        nd.mesh_parts.append((beveled_box(dw, 0.80, 0.026, bevel=0.004).translate(sx * (dw * 0.5 + 0.006), 0.54, D * 0.5 - 0.012), body))
        nd.mesh_parts.append((beveled_box(0.018, 0.14, 0.028, bevel=0.004).translate(sx * 0.045, 0.72, D * 0.5 + 0.014), ss))
        # Upper framed glass doors
        nd.mesh_parts.append((frame_rect(dw, 0.88, 0.055, 0.026, bevel=0.004).translate(sx * (dw * 0.5 + 0.006), 1.42, D * 0.5 - 0.012), body))
        nd.mesh_parts.append((plain_box(dw - 0.11, 0.77, 0.008).translate(sx * (dw * 0.5 + 0.006), 1.42, D * 0.5 - 0.012), glass))
        nd.mesh_parts.append((beveled_box(0.016, 0.12, 0.024, bevel=0.004).translate(sx * 0.042, 1.18, D * 0.5 + 0.012), ss))

    b = GLBBuilder("storage-cabinet")
    b.add_node(nd)
    print("[FURN]", b.export(FURN_DIR / "storage-cabinet.glb", ground_y=True))


def build_shelf_unit():
    """Dusty 5-tier slotted-angle galvanized steel shelving rack."""
    metal = tex_mat("brushed_aluminium", "shelf_galvanized", tint=(0.68, 0.72, 0.72, 1.0))
    trim = tex_mat("painted_metal_grey", "shelf_corner_gusset")

    nd = SceneNode("Shelf_Unit_Root")
    W, H, D = 1.18, 1.88, 0.44
    for sx in (-1, 1):
        for sz in (-1, 1):
            px, pz = sx * (W * 0.5 - 0.02), sz * (D * 0.5 - 0.02)
            nd.mesh_parts.append((beveled_box(0.036, H, 0.012, bevel=0.002).translate(px, H * 0.5, pz), metal))
            nd.mesh_parts.append((beveled_box(0.012, H, 0.036, bevel=0.002).translate(px, H * 0.5, pz), metal))
            nd.mesh_parts.append((beveled_box(0.055, 0.018, 0.055, bevel=0.003).translate(px, 0.009, pz), trim))
    for sy in (0.14, 0.54, 0.96, 1.38, 1.82):
        nd.mesh_parts.append((beveled_box(W, 0.028, D, bevel=0.004, uv_scale=0.8).translate(0, sy, 0), metal))
        # Subtle gusset plates on top/bottom shelves
        if sy in (0.14, 1.82):
            for sx in (-1, 1):
                nd.mesh_parts.append((beveled_box(0.08, 0.06, 0.04, bevel=0.003).translate(sx * (W * 0.5 - 0.04), sy - 0.02, D * 0.5 - 0.01), trim))
    b = GLBBuilder("shelf-unit")
    b.add_node(nd)
    print("[FURN]", b.export(FURN_DIR / "shelf-unit.glb", ground_y=True))


def build_waste_bin():
    """Stainless steel clinical pedal waste bin with hinged lid & folded liner."""
    ss = tex_mat("stainless_steel", "bin_stainless")
    rubber = tex_mat("rubber_matte", "bin_rubber")
    liner = tex_mat("fabric_linen_aged", "bin_liner", tint=(0.46, 0.56, 0.62, 1.0))

    nd = SceneNode("Waste_Bin_Root")
    # Rubber base skirt
    nd.mesh_parts.append((cylinder(0.155, 0.160, 0.026, 28).translate(0, 0.013, 0), rubber))
    # Brushed stainless cylindrical drum
    nd.mesh_parts.append((cylinder(0.150, 0.148, 0.44, 28).translate(0, 0.245, 0), ss))
    # Folded liner cuff peeking under lid
    nd.mesh_parts.append((torus(0.152, 0.012, 28, 10).rotate_euler(rx=math.pi * 0.5).translate(0, 0.462, 0), liner))
    # Domed hinged lid
    lid = lathe([(0.002, 0.52), (0.09, 0.514), (0.145, 0.495), (0.158, 0.472), (0.158, 0.460)], segs=28)
    nd.mesh_parts.append((lid, ss))
    # Back hinge bracket + vertical linkage rod + front rubber foot pedal
    nd.mesh_parts.append((beveled_box(0.06, 0.05, 0.04, bevel=0.004).translate(0, 0.455, -0.158), rubber))
    nd.mesh_parts.append((beveled_box(0.022, 0.40, 0.014, bevel=0.003).translate(0, 0.24, -0.162), ss))
    nd.mesh_parts.append((beveled_box(0.11, 0.016, 0.075, bevel=0.004).translate(0, 0.032, 0.175), rubber))
    b = GLBBuilder("waste-bin")
    b.add_node(nd)
    print("[FURN]", b.export(FURN_DIR / "waste-bin.glb", ground_y=True))


# ---------------------------------------------------------------------------
# Medical & Environmental Storytelling Props
# ---------------------------------------------------------------------------

def build_bp_monitor():
    plastic = tex_mat("old_plastic", "bp_housing")
    screen = img_mat("signage/bp_screen.png", "bp_lcd_screen", roughness=0.28)
    cuff = tex_mat("fabric_blanket_slate", "bp_cuff_fabric", tint=(0.56, 0.62, 0.66, 1.0))
    rubber = tex_mat("rubber_matte", "bp_rubber")
    ss = tex_mat("stainless_steel", "bp_valve")

    nd = SceneNode("BP_Monitor_Root")
    nd.mesh_parts.append((beveled_box(0.16, 0.085, 0.14, bevel=0.012).translate(-0.04, 0.042, 0), plastic))
    nd.mesh_parts.append((uv_quad(0.105, 0.052).rotate_euler(rx=-0.65).translate(-0.04, 0.082, 0.035), screen))
    for bx, col_m in [(-0.08, rubber), (-0.04, cuff), (0.0, ss)]:
        nd.mesh_parts.append((cylinder(0.010, 0.010, 0.010, 12).translate(bx, 0.086, 0.002), col_m))
    # Rolled fabric cuff sitting next to unit
    nd.mesh_parts.append((torus(0.048, 0.020, 22, 10).rotate_euler(rx=math.pi * 0.5).translate(0.11, 0.028, -0.02), cuff))
    # Coiled hose linking cuff to housing + squeeze bulb
    hose = catmull_rom([(0.04, 0.035, 0.01), (0.06, 0.016, 0.08), (0.11, 0.025, 0.04), (0.12, 0.025, -0.01)], 6)
    nd.mesh_parts.append((sweep_tube(hose, 0.005, segs=8), rubber))
    bulb = lathe([(0.002, 0.0), (0.022, 0.018), (0.024, 0.045), (0.010, 0.072), (0.004, 0.08)], segs=16)
    bulb.rotate_euler(rz=math.pi * 0.5).translate(0.08, 0.024, 0.095)
    nd.mesh_parts.append((bulb, rubber))
    b = GLBBuilder("blood-pressure-monitor")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "blood-pressure-monitor.glb", ground_y=True))


def build_stethoscope():
    ss = tex_mat("stainless_steel", "steth_steel")
    rubber = tex_mat("rubber_matte", "steth_rubber")
    nd = SceneNode("Stethoscope_Root")
    # Binaural curved stainless arms
    for sx in (-1, 1):
        arm = catmull_rom([(sx * 0.065, 0.012, -0.14), (sx * 0.075, 0.012, -0.06), (sx * 0.024, 0.012, 0.01), (0, 0.012, 0.03)], 6)
        nd.mesh_parts.append((sweep_tube(arm, 0.0038, segs=8), ss))
        nd.mesh_parts.append((cylinder(0.006, 0.005, 0.016, 10).rotate_euler(rx=math.pi * 0.5).translate(sx * 0.065, 0.012, -0.145), rubber))
    # Main curved black flexible tubing to chest piece
    tube = catmull_rom([
        (0.0, 0.012, 0.03), (0.02, 0.011, 0.14), (0.11, 0.011, 0.18),
        (0.14, 0.011, 0.08), (0.06, 0.011, 0.02), (-0.06, 0.012, 0.10), (-0.12, 0.012, 0.15),
    ], 8)
    nd.mesh_parts.append((sweep_tube(tube, 0.0062, segs=10), rubber))
    # Dual-head chest piece disc
    nd.mesh_parts.append((cylinder(0.026, 0.028, 0.018, 20).translate(-0.12, 0.014, 0.15), ss))
    nd.mesh_parts.append((cylinder(0.024, 0.024, 0.004, 20).translate(-0.12, 0.024, 0.15), rubber))
    b = GLBBuilder("stethoscope")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "stethoscope.glb", ground_y=True))


def build_medical_tray():
    ss = tex_mat("stainless_steel", "tray_steel")
    gauze = tex_mat("fabric_linen_aged", "tray_gauze")
    nd = SceneNode("Medical_Tray_Root")
    # Stamped rectangular tray with rolled outer lip
    nd.mesh_parts.append((beveled_box(0.36, 0.010, 0.24, bevel=0.003).translate(0, 0.005, 0), ss))
    nd.mesh_parts.append((frame_rect(0.38, 0.26, 0.016, 0.026, bevel=0.006).rotate_euler(rx=math.pi * 0.5).translate(0, 0.018, 0), ss))
    # Gauze pad & stainless forceps resting inside tray
    nd.mesh_parts.append((beveled_box(0.11, 0.016, 0.09, bevel=0.005).rotate_euler(ry=0.14).translate(-0.08, 0.018, 0.02), gauze))
    for s in (-0.008, 0.008):
        nd.mesh_parts.append((beveled_box(0.18, 0.004, 0.008, bevel=0.001).rotate_euler(ry=-0.22 + s * 2.5).translate(0.06, 0.014, -0.02 + s), ss))
    # Small stainless kidney dish alongside
    dish = lathe([(0.002, 0.0), (0.048, 0.0), (0.065, 0.026), (0.068, 0.032), (0.062, 0.032), (0.044, 0.005), (0.002, 0.005)], segs=22)
    dish.scale(1.3, 1.0, 0.72).translate(0.04, 0.0, 0.22)
    nd.mesh_parts.append((dish, ss))
    b = GLBBuilder("medical-tray")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "medical-tray.glb", ground_y=True))


def build_medical_supply_box():
    card = tex_mat("cardboard", "sup_cardboard")
    lbl = img_mat("signage/supply_label.png", "sup_label", roughness=0.72)
    plastic = tex_mat("old_plastic", "sup_tape", tint=(0.82, 0.78, 0.66, 1.0))
    nd = SceneNode("Supply_Box_Root")
    W, H, D = 0.42, 0.26, 0.32
    nd.mesh_parts.append((beveled_box(W, H, D, bevel=0.006, uv_scale=1.6).translate(0, H * 0.5, 0), card))
    # Packing tape strip across top seam & folded seam line
    nd.mesh_parts.append((beveled_box(W + 0.006, 0.006, 0.055, bevel=0.001).translate(0, H + 0.002, 0), plastic))
    # Label decal on front face
    nd.mesh_parts.append((uv_quad(0.24, 0.12).translate(0, H * 0.54, D * 0.5 + 0.003), lbl))
    # Smaller stacked open supply box slightly rotated on top
    nd.mesh_parts.append((beveled_box(0.24, 0.14, 0.19, bevel=0.005, uv_scale=2.0).rotate_euler(ry=0.18).translate(-0.04, H + 0.07, 0.01), card))
    nd.mesh_parts.append((uv_quad(0.14, 0.07).rotate_euler(ry=0.18).translate(-0.023, H + 0.072, 0.106), lbl))
    b = GLBBuilder("medical-supply-box")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "medical-supply-box.glb", ground_y=True))


def build_clipboard():
    wood = tex_mat("wood_laminate", "clip_hardboard")
    ss = tex_mat("stainless_steel", "clip_metal")
    sheet = img_mat("signage/patient_chart.png", "clip_sheet", roughness=0.88)
    nd = SceneNode("Clipboard_Root")
    nd.mesh_parts.append((beveled_box(0.24, 0.008, 0.33, bevel=0.003).translate(0, 0.004, 0), wood))
    nd.mesh_parts.append((uv_quad(0.21, 0.275).rotate_euler(rx=-math.pi * 0.5).translate(0, 0.010, 0.012), sheet))
    nd.mesh_parts.append((beveled_box(0.11, 0.018, 0.036, bevel=0.004).translate(0, 0.016, -0.14), ss))
    nd.mesh_parts.append((torus(0.018, 0.004, 16, 6).rotate_euler(rx=math.pi * 0.5).translate(0, 0.022, -0.155), ss))
    b = GLBBuilder("clipboard")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "clipboard.glb", ground_y=True))


def build_paper_files_folder():
    manila = tex_mat("cardboard", "folder_manila", tint=(0.94, 0.88, 0.72, 1.0))
    paper = img_mat("signage/patient_chart.png", "folder_paper", roughness=0.90)
    ss = tex_mat("stainless_steel", "folder_clip")
    nd = SceneNode("Paper_Files_Root")
    for idx, (ang, dy) in enumerate([(0.0, 0.0), (0.09, 0.018), (-0.06, 0.036)]):
        nd.mesh_parts.append((beveled_box(0.24, 0.012, 0.32, bevel=0.002).rotate_euler(ry=ang).translate(0, 0.006 + dy, 0), manila))
        # Folder tab sticking out
        nd.mesh_parts.append((beveled_box(0.075, 0.008, 0.028, bevel=0.002).rotate_euler(ry=ang).translate(-0.06 + idx * 0.055, 0.005 + dy, -0.165), manila))
        nd.mesh_parts.append((uv_quad(0.21, 0.28).rotate_euler(rx=-math.pi * 0.5, ry=ang).translate(0, 0.014 + dy, 0.0), paper))
    nd.mesh_parts.append((beveled_box(0.032, 0.016, 0.018, bevel=0.002).translate(0.07, 0.054, -0.13), ss))
    b = GLBBuilder("paper-files-folder")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "paper-files-folder.glb", ground_y=True))


def build_patient_chart():
    alu = tex_mat("brushed_aluminium", "chart_binder")
    paper = img_mat("signage/patient_chart.png", "chart_page", roughness=0.90)
    tab = tex_mat("painted_metal_teal", "chart_tab")
    nd = SceneNode("Patient_Chart_Root")
    # Hinged metal chart cover lying slightly angled open
    nd.mesh_parts.append((beveled_box(0.26, 0.012, 0.34, bevel=0.004).translate(0, 0.006, 0), alu))
    nd.mesh_parts.append((uv_quad(0.22, 0.29).rotate_euler(rx=-math.pi * 0.5).translate(0, 0.015, 0.005), paper))
    # Spine rings along left edge
    for rz in (-0.11, -0.035, 0.04, 0.115):
        nd.mesh_parts.append((torus(0.014, 0.003, 14, 6).translate(-0.125, 0.018, rz), alu))
    nd.mesh_parts.append((beveled_box(0.042, 0.004, 0.06, bevel=0.001).translate(0.128, 0.014, -0.06), tab))
    b = GLBBuilder("patient-chart")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "patient-chart.glb", ground_y=True))


def build_medicine_packaging():
    """Empty generic sterile cartons & blank blister foil pack (NO real-world prescriptions)."""
    box_m = img_mat("signage/supply_label.png", "med_pack_carton", roughness=0.68)
    foil = tex_mat("stainless_steel", "med_blister_foil")
    amber = glass_mat("med_amber_vial", (0.58, 0.34, 0.14, 0.72), roughness=0.18)
    cap = tex_mat("old_plastic", "med_vial_cap")

    nd = SceneNode("Medicine_Packaging_Root")
    # Generic flat sterile box
    nd.mesh_parts.append((beveled_box(0.105, 0.042, 0.068, bevel=0.004).rotate_euler(ry=0.22).translate(-0.06, 0.021, -0.02), box_m))
    # Empty foil blister tray (punched domes)
    nd.mesh_parts.append((beveled_box(0.092, 0.004, 0.056, bevel=0.001).rotate_euler(ry=-0.32).translate(0.06, 0.003, 0.02), foil))
    for rx in (-0.028, 0.0, 0.028):
        for rz in (-0.014, 0.014):
            nd.mesh_parts.append((cylinder(0.008, 0.010, 0.007, 10).rotate_euler(ry=-0.32).translate(0.06 + rx * 0.94, 0.008, 0.02 + rz), foil))
    # Empty amber vial with ribbed child-safe cap
    nd.mesh_parts.append((cylinder(0.019, 0.019, 0.072, 18).translate(-0.01, 0.036, 0.07), amber))
    nd.mesh_parts.append((cylinder(0.021, 0.021, 0.020, 18).translate(-0.01, 0.078, 0.07), cap))
    b = GLBBuilder("medicine-packaging")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "medicine-packaging.glb", ground_y=True))


def build_disposable_gloves():
    box_m = tex_mat("old_plastic", "glove_box", tint=(0.68, 0.78, 0.80, 1.0))
    nitrile = PBRMaterial(
        name="glove_nitrile_blue",
        base_color_factor=(0.56, 0.72, 0.80, 0.90),
        roughness_factor=0.45,
        alpha_mode="BLEND",
        double_sided=True,
    )
    nd = SceneNode("Disposable_Gloves_Root")
    nd.mesh_parts.append((beveled_box(0.24, 0.075, 0.125, bevel=0.006).translate(0, 0.0375, 0), box_m))
    # Oval dispenser slot dark recess
    nd.mesh_parts.append((beveled_box(0.14, 0.006, 0.056, bevel=0.002).translate(0, 0.076, 0), tex_mat("rubber_matte", "glove_slot")))
    # Partially pulled crumpled nitrile glove emerging from top slot
    g_sheet = grid_sheet(0.10, 0.13, 10, 10, lambda u, v: 0.018 * math.sin(u * math.tau * 2.0) * math.sin(v * math.pi), thickness=0.004)
    g_sheet.rotate_euler(rx=-0.75, rz=0.25).translate(0.01, 0.105, 0.035)
    nd.mesh_parts.append((g_sheet, nitrile))
    b = GLBBuilder("disposable-gloves")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "disposable-gloves.glb", ground_y=True))


def build_bandage_rolls():
    gauze = tex_mat("fabric_linen_aged", "bandage_gauze", tint=(0.94, 0.93, 0.88, 1.0))
    core = tex_mat("cardboard", "bandage_core")
    nd = SceneNode("Bandage_Rolls_Root")
    for (x, z, r, h, rot) in [(-0.045, 0.0, 0.042, 0.095, (0, 0, 0)), (0.055, 0.03, 0.038, 0.088, (math.pi * 0.5, 0.35, 0))]:
        g = cylinder(r, r, h, 22)
        c = cylinder(0.014, 0.014, h + 0.004, 14)
        if rot[0] != 0:
            g.rotate_euler(*rot).translate(x, r, z)
            c.rotate_euler(*rot).translate(x, r, z)
        else:
            g.translate(x, h * 0.5, z)
            c.translate(x, h * 0.5, z)
        nd.mesh_parts.append((g, gauze))
        nd.mesh_parts.append((c, core))
    # Unrolled gauze tail draped across tabletop
    tail = grid_sheet(0.22, 0.08, 14, 4, lambda u, v: 0.006 * math.sin(u * math.tau * 1.5), thickness=0.002)
    tail.rotate_euler(rx=-math.pi * 0.5, ry=0.22).translate(0.14, 0.003, 0.06)
    nd.mesh_parts.append((tail, gauze))
    b = GLBBuilder("bandage-rolls")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "bandage-rolls.glb", ground_y=True))


def build_medical_bottles():
    amber = glass_mat("bot_amber", (0.52, 0.30, 0.12, 0.72), roughness=0.14)
    clear = glass_mat("bot_clear", (0.76, 0.87, 0.88, 0.42), roughness=0.10)
    cap_d = tex_mat("rubber_matte", "bot_cap_dark")
    cap_t = tex_mat("painted_metal_teal", "bot_cap_teal")
    lbl = img_mat("signage/supply_label.png", "bot_label", roughness=0.75)
    nd = SceneNode("Medical_Bottles_Root")
    # Amber antiseptic bottle
    b1 = lathe([(0.002, 0.0), (0.042, 0.0), (0.044, 0.11), (0.020, 0.145), (0.020, 0.175), (0.022, 0.18)], 22)
    nd.mesh_parts.append((b1.translate(-0.08, 0, 0), amber))
    nd.mesh_parts.append((cylinder(0.023, 0.023, 0.028, 18).translate(-0.08, 0.182, 0), cap_d))
    nd.mesh_parts.append((cylinder(0.045, 0.045, 0.055, 22, cap_top=False, cap_bot=False).translate(-0.08, 0.065, 0), lbl))
    # Clear saline bottle
    b2 = lathe([(0.002, 0.0), (0.036, 0.0), (0.038, 0.135), (0.017, 0.165), (0.017, 0.185)], 22)
    nd.mesh_parts.append((b2.translate(0.02, 0, -0.04), clear))
    nd.mesh_parts.append((cylinder(0.020, 0.020, 0.022, 18).translate(0.02, 0.192, -0.04), cap_t))
    # Wide specimen jar
    nd.mesh_parts.append((cylinder(0.034, 0.034, 0.085, 20).translate(0.09, 0.0425, 0.04), clear))
    nd.mesh_parts.append((cylinder(0.037, 0.037, 0.020, 20).translate(0.09, 0.092, 0.04), cap_t))
    b = GLBBuilder("medical-bottles")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "medical-bottles.glb", ground_y=True))


def build_wall_dispenser():
    plastic = tex_mat("old_plastic", "disp_plastic")
    window = glass_mat("disp_window", (0.68, 0.80, 0.82, 0.55), roughness=0.22)
    ss = tex_mat("stainless_steel", "disp_nozzle")
    nd = SceneNode("Wall_Dispenser_Root")
    nd.mesh_parts.append((beveled_box(0.14, 0.28, 0.10, bevel=0.012).translate(0, 0, 0.05), plastic))
    nd.mesh_parts.append((beveled_box(0.042, 0.11, 0.014, bevel=0.004).translate(0, 0.04, 0.102), window))
    # Curved push paddle below
    nd.mesh_parts.append((beveled_box(0.095, 0.068, 0.022, bevel=0.006).rotate_euler(rx=-0.22).translate(0, -0.10, 0.105), plastic))
    nd.mesh_parts.append((cylinder(0.009, 0.007, 0.026, 10).translate(0, -0.15, 0.075), ss))
    b = GLBBuilder("wall-dispenser")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "wall-dispenser.glb"))


def build_wall_clock():
    """Institutional round wall clock with animated Hour, Minute & Second hands (back at z=0)."""
    rim = tex_mat("brushed_aluminium", "clk_rim")
    dial = img_mat("clock_dial/albedo.png", "clk_dial_face", roughness=0.45)
    dark = tex_mat("rubber_matte", "clk_hands_dark")
    red = tex_mat("painted_metal_red", "clk_second_red")
    glass = glass_mat("clk_glass", (0.90, 0.94, 0.95, 0.06), roughness=0.04)

    root = SceneNode("Wall_Clock_Root")
    root.mesh_parts.append((cylinder(0.205, 0.215, 0.055, 36).rotate_euler(rx=math.pi * 0.5).translate(0, 0, 0.0275), rim))
    root.mesh_parts.append((torus(0.202, 0.014, 36, 12).translate(0, 0, 0.056), rim))
    root.mesh_parts.append((uv_disc(0.190, 36).translate(0, 0, 0.044), dial))
    root.mesh_parts.append((uv_disc(0.192, 36).translate(0, 0, 0.066), glass))
    root.mesh_parts.append((cylinder(0.012, 0.012, 0.016, 12).rotate_euler(rx=math.pi * 0.5).translate(0, 0, 0.056), dark))

    h_hand = SceneNode("Clock_HourHand", translation=(0, 0, 0.050))
    h_hand.mesh_parts.append((beveled_box(0.014, 0.105, 0.004, bevel=0.001).translate(0, 0.042, 0), dark))
    m_hand = SceneNode("Clock_MinuteHand", translation=(0, 0, 0.055))
    m_hand.mesh_parts.append((beveled_box(0.010, 0.148, 0.004, bevel=0.001).translate(0, 0.062, 0), dark))
    s_hand = SceneNode("Clock_SecondHand", translation=(0, 0, 0.060))
    s_hand.mesh_parts.append((beveled_box(0.004, 0.168, 0.003, bevel=0.001).translate(0, 0.066, 0), red))
    root.children.extend([h_hand, m_hand, s_hand])

    b = GLBBuilder("wall-clock")
    b.add_node(root)
    # 60-second sweep animation (stopped-time eerie feel or live smooth tick!)
    # Set hour ~2:45, minute advancing, second sweeping 0 -> -360 deg
    b.add_animation(AnimClip("Tick", [
        AnimTrack("Clock_HourHand", "rotation", [0.0, 60.0], [quat_from_euler(0, 0, -1.45), quat_from_euler(0, 0, -1.46)]),
        AnimTrack("Clock_MinuteHand", "rotation", [0.0, 60.0], [quat_from_euler(0, 0, 1.55), quat_from_euler(0, 0, 1.445)]),
        AnimTrack("Clock_SecondHand", "rotation", [0.0, 15.0, 30.0, 45.0, 60.0], [
            quat_from_euler(0, 0, 0.0),
            quat_from_euler(0, 0, -math.pi * 0.5),
            quat_from_euler(0, 0, -math.pi),
            quat_from_euler(0, 0, -math.pi * 1.5),
            quat_from_euler(0, 0, -math.tau),
        ]),
    ]))
    print("[MED]", b.export(MED_DIR / "wall-clock.glb"))


def build_intercom_speaker():
    ss = tex_mat("brushed_aluminium", "ic_faceplate")
    dark = tex_mat("rubber_matte", "ic_grille_dark")
    amber = PBRMaterial("ic_led", base_color_factor=(0.90, 0.56, 0.22, 1.0), emissive_factor=(0.85, 0.44, 0.14), roughness_factor=0.3)
    nd = SceneNode("Intercom_Root")
    nd.mesh_parts.append((beveled_box(0.24, 0.30, 0.055, bevel=0.008).translate(0, 0, 0.0275), ss))
    # Recessed louvered speaker grille
    for i in range(8):
        nd.mesh_parts.append((beveled_box(0.17, 0.009, 0.012, bevel=0.001).translate(0, 0.02 + i * 0.014, 0.055), dark))
    # Push-to-talk bar button & indicator LED
    nd.mesh_parts.append((beveled_box(0.10, 0.036, 0.018, bevel=0.004).translate(-0.02, -0.075, 0.058), dark))
    nd.mesh_parts.append((cylinder(0.009, 0.009, 0.014, 12).rotate_euler(rx=math.pi * 0.5).translate(0.072, -0.075, 0.058), amber))
    b = GLBBuilder("intercom-speaker")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "intercom-speaker.glb"))


def build_wall_control_panel():
    """Bedside medical gas manifold & nurse call headwall panel (back at z=0)."""
    face = img_mat("signage/headwall_panel.png", "hw_faceplate", roughness=0.45)
    body = tex_mat("painted_metal_grey", "hw_housing")
    ss = tex_mat("stainless_steel", "hw_port_metal")
    nd = SceneNode("Wall_Control_Panel_Root")
    nd.mesh_parts.append((beveled_box(0.86, 0.42, 0.095, bevel=0.008).translate(0, 0, 0.0475), body))
    nd.mesh_parts.append((uv_quad(0.80, 0.36).translate(0, 0, 0.097), face))
    for ox in (-0.23, 0.0, 0.23):
        nd.mesh_parts.append((torus(0.048, 0.009, 20, 8).translate(ox, -0.04, 0.104), ss))
        nd.mesh_parts.append((cylinder(0.024, 0.024, 0.022, 16).rotate_euler(rx=math.pi * 0.5).translate(ox, -0.04, 0.102), ss))
    b = GLBBuilder("wall-control-panel")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "wall-control-panel.glb"))


def build_electrical_socket():
    plastic = tex_mat("old_plastic", "sock_plate")
    dark = tex_mat("rubber_matte", "sock_slots")
    ss = tex_mat("stainless_steel", "sock_screws")
    nd = SceneNode("Electrical_Socket_Root")
    nd.mesh_parts.append((beveled_box(0.14, 0.105, 0.016, bevel=0.004).translate(0, 0, 0.008), plastic))
    for sx in (-0.032, 0.032):
        nd.mesh_parts.append((cylinder(0.020, 0.020, 0.006, 16).rotate_euler(rx=math.pi * 0.5).translate(sx, 0, 0.016), plastic))
        for px in (-0.007, 0.007):
            nd.mesh_parts.append((beveled_box(0.004, 0.011, 0.008, bevel=0.001).translate(sx + px, 0.004, 0.017), dark))
        nd.mesh_parts.append((beveled_box(0.005, 0.006, 0.008, bevel=0.001).translate(sx, -0.009, 0.017), dark))
    # Adjacent single rocker light switch
    nd.mesh_parts.append((beveled_box(0.075, 0.105, 0.016, bevel=0.004).translate(0.14, 0.02, 0.008), plastic))
    nd.mesh_parts.append((beveled_box(0.024, 0.044, 0.018, bevel=0.003).rotate_euler(rx=0.22).translate(0.14, 0.02, 0.018), ss))
    b = GLBBuilder("electrical-socket")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "electrical-socket.glb"))


def build_fire_safety_sign():
    body = tex_mat("brushed_aluminium", "exit_housing")
    sign = img_mat("signage/exit_sign.png", "exit_emissive_face", roughness=0.25, emissive_tint=(0.45, 0.90, 0.65))
    nd = SceneNode("Fire_Safety_Sign_Root")
    nd.mesh_parts.append((beveled_box(0.46, 0.22, 0.065, bevel=0.006).translate(0, 0, 0.0325), body))
    nd.mesh_parts.append((uv_quad(0.42, 0.18).translate(0, 0, 0.067), sign))
    b = GLBBuilder("fire-safety-sign")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "fire-safety-sign.glb"))


def build_fire_extinguisher():
    red = tex_mat("painted_metal_red", "ext_red_tank")
    dark = tex_mat("rubber_matte", "ext_rubber_hose")
    ss = tex_mat("stainless_steel", "ext_valve")
    dial = img_mat("clock_dial/albedo.png", "ext_gauge", roughness=0.35)
    nd = SceneNode("Fire_Extinguisher_Root")
    tank = lathe([(0.002, 0.0), (0.082, 0.0), (0.085, 0.03), (0.085, 0.44), (0.068, 0.50), (0.030, 0.535), (0.028, 0.56)], 24)
    nd.mesh_parts.append((tank, red))
    # Valve head & squeeze levers
    nd.mesh_parts.append((beveled_box(0.055, 0.065, 0.045, bevel=0.006).translate(0, 0.575, 0), ss))
    nd.mesh_parts.append((beveled_box(0.115, 0.016, 0.026, bevel=0.004).rotate_euler(rz=0.18).translate(-0.045, 0.615, 0), ss))
    nd.mesh_parts.append((beveled_box(0.105, 0.016, 0.026, bevel=0.004).rotate_euler(rz=-0.12).translate(-0.040, 0.575, 0), dark))
    # Mini pressure gauge
    nd.mesh_parts.append((cylinder(0.018, 0.018, 0.014, 14).rotate_euler(rx=math.pi * 0.5).translate(0, 0.57, 0.030), ss))
    nd.mesh_parts.append((uv_disc(0.014, 14).translate(0, 0.57, 0.039), dial))
    # Flexible rubber discharge hose & nozzle cone
    hose = catmull_rom([(0.025, 0.565, 0.0), (0.105, 0.52, 0.02), (0.115, 0.34, 0.03), (0.095, 0.16, 0.02)], 6)
    nd.mesh_parts.append((sweep_tube(hose, 0.011, segs=10, cap=True), dark))
    nd.mesh_parts.append((cylinder(0.016, 0.024, 0.085, 14).translate(0.095, 0.12, 0.02), dark))
    b = GLBBuilder("fire-extinguisher")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "fire-extinguisher.glb", ground_y=True))


def build_noticeboard():
    frame_m = tex_mat("brushed_aluminium", "nb_alu_frame")
    collage = img_mat("signage/noticeboard_collage.png", "nb_cork_collage", roughness=0.88)
    nd = SceneNode("Noticeboard_Root")
    W, H = 1.44, 0.78
    nd.mesh_parts.append((frame_rect(W, H, 0.04, 0.036, bevel=0.005).translate(0, 0, 0.018), frame_m))
    nd.mesh_parts.append((uv_quad(W - 0.06, H - 0.06).translate(0, 0, 0.026), collage))
    # Marker/pin chalk tray along bottom
    nd.mesh_parts.append((beveled_box(W - 0.08, 0.016, 0.055, bevel=0.003).translate(0, -H * 0.5 + 0.02, 0.042), frame_m))
    b = GLBBuilder("noticeboard")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "noticeboard.glb"))


def build_curtain_rail_set():
    """Ceiling-hung bent aluminum cubicle curtain track with pleated draped sage curtain."""
    alu = tex_mat("brushed_aluminium", "curt_track_alu")
    fabric = tex_mat("fabric_curtain_sage", "curt_drape_fabric", double_sided=True)

    nd = SceneNode("Curtain_Rail_Root")
    W, H = 2.60, 2.35
    # Track beam & drop hanger rods (top at y=0, hanging downward? Ground at y=0 so bottom at y=0!)
    top_y = 2.65
    nd.mesh_parts.append((beveled_box(W, 0.032, 0.040, bevel=0.005).translate(0, top_y, 0), alu))
    for hx in (-1.15, 0.0, 1.15):
        nd.mesh_parts.append((cylinder(0.008, 0.008, 0.65, 10).translate(hx, top_y + 0.325, 0), alu))
    # Glider hooks along track
    for i in range(14):
        gx = -1.18 + i * (2.36 / 13.0)
        nd.mesh_parts.append((torus(0.014, 0.003, 12, 6).rotate_euler(ry=math.pi * 0.5).translate(gx, top_y - 0.025, 0), alu))
    # Pleated waving privacy curtain sheet (pulled partially open at right side for storytelling)
    curt = grid_sheet(
        2.15, H, 42, 16,
        lambda u, v: (0.065 + 0.022 * (1.0 - v)) * math.sin(u * math.tau * 7.5 + 0.3 * v),
        uv_scale=1.3,
    )
    curt.translate(-0.18, top_y - 0.04 - H * 0.5, 0.0)
    nd.mesh_parts.append((curt, fabric))
    b = GLBBuilder("curtain-rail-set")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "curtain-rail-set.glb", ground_y=True))


def build_pillow_and_blanket():
    linen = tex_mat("fabric_linen_aged", "pb_pillow_linen", double_sided=True)
    blanket = tex_mat("fabric_blanket_slate", "pb_blanket_wool", double_sided=True)
    nd = SceneNode("Pillow_Blanket_Root")
    p = rounded_pillow(0.62, 0.16, 0.42, nx=20, ny=16)
    p.rotate_euler(ry=0.14).translate(0.0, 0.065, -0.05)
    nd.mesh_parts.append((p, linen))
    # Folded blanket stack beside pillow
    for i, (ang, dy) in enumerate([(0.0, 0.0), (0.06, 0.052), (-0.04, 0.102)]):
        nd.mesh_parts.append((beveled_box(0.46, 0.050, 0.34, bevel=0.018, uv_scale=1.8).rotate_euler(ry=ang).translate(0.08, 0.025 + dy, 0.32), blanket))
    b = GLBBuilder("pillow-and-blanket")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "pillow-and-blanket.glb", ground_y=True))


def build_personal_belongings():
    """Environmental storytelling cluster: ceramic chipped mug, eyeglasses, small photo frame,
    wristwatch, and scuffed canvas duffle bag."""
    ceramic = tex_mat("old_plastic", "pb_ceramic_mug", tint=(0.86, 0.88, 0.86, 1.0))
    canvas = tex_mat("fabric_canvas_bag", "pb_canvas_bag")
    leather = tex_mat("vinyl_slate", "pb_leather_strap")
    ss = tex_mat("stainless_steel", "pb_metal_trim")
    frame_w = tex_mat("wood_laminate", "pb_frame_wood")

    nd = SceneNode("Personal_Belongings_Root")
    # Scuffed canvas duffle bag resting on floor/side
    bag = beveled_box(0.48, 0.24, 0.24, bevel=0.065, uv_scale=1.8).translate(-0.18, 0.12, 0.0)
    nd.mesh_parts.append((bag, canvas))
    for sx in (-0.11, 0.11):
        handle = catmull_rom([(-0.18 + sx, 0.21, -0.07), (-0.18 + sx, 0.31, -0.02), (-0.18 + sx, 0.31, 0.02), (-0.18 + sx, 0.21, 0.07)], 5)
        nd.mesh_parts.append((sweep_tube(handle, 0.010, segs=8), leather))
    # Ceramic mug
    mug = lathe([(0.002, 0.0), (0.036, 0.0), (0.040, 0.095), (0.034, 0.095), (0.032, 0.010), (0.002, 0.010)], 20)
    nd.mesh_parts.append((mug.translate(0.22, 0.0, 0.05), ceramic))
    mh = catmull_rom([(0.258, 0.024, 0.05), (0.285, 0.032, 0.05), (0.285, 0.072, 0.05), (0.258, 0.078, 0.05)], 5)
    nd.mesh_parts.append((sweep_tube(mh, 0.006, segs=8), ceramic))
    # Folded wire-frame eyeglasses
    for gx in (-0.026, 0.026):
        nd.mesh_parts.append((torus(0.018, 0.002, 16, 6).rotate_euler(rx=math.pi * 0.5).translate(0.20 + gx, 0.004, -0.08), ss))
    nd.mesh_parts.append((beveled_box(0.016, 0.003, 0.003, bevel=0.0005).translate(0.20, 0.004, -0.08), ss))
    nd.mesh_parts.append((beveled_box(0.003, 0.003, 0.085, bevel=0.0005).rotate_euler(ry=0.18).translate(0.156, 0.004, -0.12), ss))
    # Small angled wooden photo frame (muted faded portrait card)
    nd.mesh_parts.append((frame_rect(0.13, 0.16, 0.014, 0.016, bevel=0.003).rotate_euler(rx=-0.25, ry=-0.35).translate(0.32, 0.078, -0.04), frame_w))
    nd.mesh_parts.append((uv_quad(0.105, 0.135).rotate_euler(rx=-0.25, ry=-0.35).translate(0.32, 0.078, -0.038), img_mat("signage/patient_chart.png", "pb_photo_fade", roughness=0.7)))
    # Wristwatch
    nd.mesh_parts.append((torus(0.026, 0.005, 18, 8).rotate_euler(rx=math.pi * 0.5).translate(0.12, 0.007, 0.12), leather))
    nd.mesh_parts.append((cylinder(0.018, 0.018, 0.009, 16).translate(0.146, 0.009, 0.12), ss))

    b = GLBBuilder("personal-belongings")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "personal-belongings.glb", ground_y=True))


def build_exposed_cable_bundle():
    """Drooping wall/ceiling multi-cable harness with junction box & saddle clips (back at z=0)."""
    rubber = tex_mat("rubber_matte", "cb_rubber")
    box_m = tex_mat("painted_metal_grey", "cb_junction")
    alu = tex_mat("brushed_aluminium", "cb_clamp")
    nd = SceneNode("Exposed_Cables_Root")
    for sx in (-1.2, 1.2):
        nd.mesh_parts.append((beveled_box(0.16, 0.16, 0.075, bevel=0.006).translate(sx, 0, 0.0375), box_m))
    for i, (sag, r) in enumerate([(0.22, 0.014), (0.31, 0.011), (0.16, 0.009)]):
        pts = catmull_rom([
            (-1.20, 0.02 - i * 0.025, 0.055),
            (-0.60, -sag * 0.72, 0.07 + i * 0.015),
            ( 0.0,  -sag,        0.08 + i * 0.015),
            ( 0.60, -sag * 0.68, 0.07 + i * 0.015),
            ( 1.20, 0.02 - i * 0.025, 0.055),
        ], 7)
        nd.mesh_parts.append((sweep_tube(pts, r, segs=8), rubber))
    for cx in (-0.8, 0.0, 0.8):
        nd.mesh_parts.append((beveled_box(0.032, 0.075, 0.05, bevel=0.003).translate(cx, -0.02, 0.025), alu))
    b = GLBBuilder("exposed-cable-bundle")
    b.add_node(nd)
    print("[MED]", b.export(MED_DIR / "exposed-cable-bundle.glb"))


def build_all():
    # Furniture
    build_wheelchair()
    build_iv_stand()
    build_side_table()
    build_storage_cabinet()
    build_shelf_unit()
    build_waste_bin()
    # Medical & Environmental Props
    build_bp_monitor()
    build_stethoscope()
    build_medical_tray()
    build_medical_supply_box()
    build_clipboard()
    build_paper_files_folder()
    build_patient_chart()
    build_medicine_packaging()
    build_disposable_gloves()
    build_bandage_rolls()
    build_medical_bottles()
    build_wall_dispenser()
    build_wall_clock()
    build_intercom_speaker()
    build_wall_control_panel()
    build_electrical_socket()
    build_fire_safety_sign()
    build_fire_extinguisher()
    build_noticeboard()
    build_curtain_rail_set()
    build_pillow_and_blanket()
    build_personal_belongings()
    build_exposed_cable_bundle()


if __name__ == "__main__":
    build_all()
