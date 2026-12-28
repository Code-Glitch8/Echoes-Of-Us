"""
Echoes of Us — Modular Environment Architecture GLB Builder.

Builds reusable institutional recovery-ward architectural modules into:
  public/assets/models/environment/

All modules use metres, +Y up, consistent origins/pivots, beveled edges,
real depth (no bare flat boxes), and our 2K/1K PBR texture library.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from glb_builder import (
    GLBBuilder, SceneNode, TriMesh, PBRMaterial,
    beveled_box, plain_box, cylinder, torus, lathe, sweep_tube, catmull_rom,
    frame_rect, uv_quad, tex_mat, img_mat, glass_mat, merge_meshes,
)

OUT_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\environment")


def build_wall_modular(filename: str, damaged: bool = False):
    """4.0m wide x 6.5m tall x 0.30m thick modular wall (bottom at y=0, front at z=+0.15)."""
    w, h, d = 4.0, 6.5, 0.30
    upper_mat = tex_mat("ward_wall_damaged" if damaged else "ward_wall_plaster", max_dim=2048 if not damaged else 2048)
    wain_mat = tex_mat("ward_wall_wainscot", max_dim=1024)
    dado_mat = tex_mat("wood_laminate", "dado_rail_wood", tint=(0.68, 0.68, 0.64, 1.0))
    skirt_mat = tex_mat("concrete_aged", "skirting_base", tint=(0.56, 0.60, 0.60, 1.0))
    trim_mat = tex_mat("brushed_aluminium", "wall_trim_alu")

    nd = SceneNode("Wall_Damaged_4m" if damaged else "Wall_Modular_4m")
    # Structural wall core (slightly recessed behind front layers so trim projects cleanly)
    nd.mesh_parts.append((plain_box(w, h - 1.35, d, uv_scale=0.35).translate(0, 1.35 + (h - 1.35) * 0.5, 0), upper_mat))
    # Lower painted wainscot
    nd.mesh_parts.append((plain_box(w, 1.35, d, uv_scale=0.55).translate(0, 0.675, 0), wain_mat))
    # Cove skirting baseboard (front + back faces for reuse)
    for sz in (-1, 1):
        z = sz * (d * 0.5 + 0.014)
        nd.mesh_parts.append((beveled_box(w, 0.14, 0.028, bevel=0.006, uv_scale=0.8).translate(0, 0.07, z), skirt_mat))
        # Dado rail & lower rubber bumper edge
        nd.mesh_parts.append((beveled_box(w, 0.085, 0.036, bevel=0.008, uv_scale=0.8).translate(0, 1.35, z), dado_mat))
        nd.mesh_parts.append((beveled_box(w, 0.022, 0.042, bevel=0.004, uv_scale=0.8).translate(0, 1.395, z), trim_mat))
        # Ceiling cornice crown molding
        nd.mesh_parts.append((beveled_box(w, 0.11, 0.05, bevel=0.012, uv_scale=0.5).translate(0, h - 0.055, sz * (d * 0.5 + 0.022)), skirt_mat))

    # Damaged variant layers subtle organic water-leak decal onto the peeling-plaster PBR wall
    if damaged:
        leak = img_mat("decals/water_leak.png", "wall_leak_decal", roughness=0.92, alpha_mode="BLEND")
        nd.mesh_parts.append((uv_quad(1.8, 2.8).translate(-0.55, 4.75, d * 0.5 + 0.008), leak))

    b = GLBBuilder(filename)
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / f"{filename}.glb"))


def build_wall_corner_inner():
    """Interior architectural corner pilaster with metal corner guard & wrap molding."""
    pil_mat = tex_mat("ward_wall_plaster", max_dim=1024)
    wain_mat = tex_mat("ward_wall_wainscot", max_dim=1024)
    guard_mat = tex_mat("stainless_steel", "corner_guard_steel")
    skirt_mat = tex_mat("concrete_aged", "corner_skirting", tint=(0.56, 0.60, 0.60, 1.0))

    nd = SceneNode("Wall_Corner_Inner")
    nd.mesh_parts.append((beveled_box(0.38, 5.15, 0.38, bevel=0.012, uv_scale=0.4).translate(0, 1.35 + 2.575, 0), pil_mat))
    nd.mesh_parts.append((beveled_box(0.38, 1.35, 0.38, bevel=0.012, uv_scale=0.55).translate(0, 0.675, 0), wain_mat))
    nd.mesh_parts.append((beveled_box(0.42, 0.14, 0.42, bevel=0.008, uv_scale=0.8).translate(0, 0.07, 0), skirt_mat))
    nd.mesh_parts.append((beveled_box(0.42, 0.08, 0.42, bevel=0.008, uv_scale=0.8).translate(0, 1.35, 0), skirt_mat))
    # Stainless steel corner bumper guards along inner edges
    for sx in (-1, 1):
        for sz in (-1, 1):
            nd.mesh_parts.append((beveled_box(0.032, 1.45, 0.032, bevel=0.004).translate(sx * 0.188, 0.78, sz * 0.188), guard_mat))
    b = GLBBuilder("wall-corner-inner")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "wall-corner-inner.glb"))


def build_wall_door_frame():
    """Reinforced steel institutional doorway frame matching the 2.5m x 3.4m sealed door + transom."""
    steel = tex_mat("painted_metal_grey", "doorframe_steel")
    trim = tex_mat("brushed_aluminium", "doorframe_trim")
    glass = tex_mat("frosted_glass", "transom_frosted_glass", tint=(0.78, 0.86, 0.88, 0.42), alpha_mode="BLEND")
    wall = tex_mat("ward_wall_plaster", max_dim=1024)

    nd = SceneNode("Wall_Door_Frame")
    open_w, door_h, wall_h, depth = 2.60, 3.40, 6.50, 0.34
    jamb_w = 0.16
    # Side jambs
    for sx in (-1, 1):
        nd.mesh_parts.append((beveled_box(jamb_w, door_h + 0.16, depth + 0.06, bevel=0.008).translate(sx * (open_w * 0.5 + jamb_w * 0.5), (door_h + 0.16) * 0.5, 0), steel))
    # Heavy lintel header beam
    nd.mesh_parts.append((beveled_box(open_w + jamb_w * 2 + 0.10, 0.24, depth + 0.08, bevel=0.010).translate(0, door_h + 0.12, 0), steel))
    # Upper transom wired-glass window band above lintel
    trans_y = door_h + 0.24
    trans_h = 1.25
    nd.mesh_parts.append((frame_rect(open_w + 0.16, trans_h, 0.08, 0.14, bevel=0.005).translate(0, trans_y + trans_h * 0.5, 0), steel))
    for mx in (-0.65, 0.0, 0.65):
        nd.mesh_parts.append((beveled_box(0.045, trans_h - 0.10, 0.08, bevel=0.004).translate(mx, trans_y + trans_h * 0.5, 0), trim))
    nd.mesh_parts.append((plain_box(open_w, trans_h - 0.12, 0.025, uv_scale=1.2).translate(0, trans_y + trans_h * 0.5, 0), glass))
    # Wall infill above transom to ceiling (6.5m)
    top_y = trans_y + trans_h
    nd.mesh_parts.append((plain_box(open_w + 0.34, wall_h - top_y, depth - 0.02, uv_scale=0.35).translate(0, top_y + (wall_h - top_y) * 0.5, 0), wall))
    # Stainless steel threshold strip
    nd.mesh_parts.append((beveled_box(open_w + 0.08, 0.018, depth + 0.06, bevel=0.004).translate(0, 0.009, 0), trim))

    b = GLBBuilder("wall-door-frame")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "wall-door-frame.glb"))


def build_door_standard():
    """Standard institutional side-room door with frame, hinges, lever handle, lock & vision slit."""
    frame_mat = tex_mat("painted_metal_grey", "std_door_frame")
    leaf_mat = tex_mat("painted_metal_cream", "std_door_leaf", tint=(0.76, 0.80, 0.78, 1.0))
    steel = tex_mat("stainless_steel", "std_door_steel")
    glass = tex_mat("frosted_glass", "std_door_glass", tint=(0.78, 0.86, 0.88, 0.52), alpha_mode="BLEND")
    rubber = tex_mat("rubber_matte", "std_door_rubber")

    nd = SceneNode("Door_Standard")
    dw, dh = 1.05, 2.25
    # Outer frame
    nd.mesh_parts.append((frame_rect(dw + 0.16, dh + 0.08, 0.08, 0.18, bevel=0.006).translate(0, (dh + 0.08) * 0.5, 0), frame_mat))
    # Door leaf
    nd.mesh_parts.append((beveled_box(dw - 0.02, dh - 0.02, 0.055, bevel=0.005, uv_scale=0.7).translate(0, dh * 0.5, 0.0), leaf_mat))
    # Stainless kick plate at bottom (both sides)
    for sz in (-1, 1):
        nd.mesh_parts.append((beveled_box(dw - 0.08, 0.30, 0.006, bevel=0.002).translate(0, 0.17, sz * 0.029), steel))
    # Narrow wired-glass vision panel
    nd.mesh_parts.append((frame_rect(0.24, 0.62, 0.03, 0.068, bevel=0.004).translate(0.18, 1.56, 0), frame_mat))
    nd.mesh_parts.append((plain_box(0.18, 0.56, 0.015).translate(0.18, 1.56, 0), glass))
    # 3 butt hinges on right edge
    for hy in (0.35, 1.12, 1.88):
        nd.mesh_parts.append((cylinder(0.014, 0.014, 0.10, segs=12).translate(dw * 0.5 - 0.005, hy, 0.034), steel))
    # Lever handle & escutcheon lock plate (front & back)
    for sz in (-1, 1):
        nd.mesh_parts.append((beveled_box(0.055, 0.20, 0.010, bevel=0.003).translate(-0.38, 1.02, sz * 0.031), steel))
        nd.mesh_parts.append((cylinder(0.012, 0.012, 0.06, segs=12).rotate_euler(rx=math.pi * 0.5).translate(-0.38, 1.06, sz * 0.055), steel))
        nd.mesh_parts.append((beveled_box(0.13, 0.022, 0.018, bevel=0.006).translate(-0.32, 1.06, sz * 0.082), steel))
        # Key cylinder rosette
        nd.mesh_parts.append((cylinder(0.014, 0.014, 0.012, segs=12).rotate_euler(rx=math.pi * 0.5).translate(-0.38, 0.96, sz * 0.038), rubber))
    # Door closer arm at top
    nd.mesh_parts.append((beveled_box(0.24, 0.065, 0.055, bevel=0.005).translate(0.28, 2.12, 0.05), steel))
    nd.mesh_parts.append((beveled_box(0.28, 0.014, 0.018, bevel=0.003).rotate_euler(rz=0.18).translate(0.18, 2.18, 0.07), steel))

    b = GLBBuilder("door-standard")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "door-standard.glb"))


def build_floor_tile_module():
    """4.0m x 4.0m tiled ceramic floor slab with beveled seam."""
    mat = tex_mat("floor_ceramic_tile", max_dim=2048)
    nd = SceneNode("Floor_Tile_4m")
    nd.mesh_parts.append((plain_box(4.0, 0.12, 4.0, uv_scale=0.5).translate(0, -0.06, 0), mat))
    b = GLBBuilder("floor-tile-module")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "floor-tile-module.glb"))


def build_ceiling_panel_module():
    """4.0m x 4.0m suspended acoustic ceiling grid with T-bars and edge trim."""
    mat = tex_mat("ceiling_acoustic_tile", max_dim=1024)
    bar_mat = tex_mat("brushed_aluminium", "ceiling_tbar")
    nd = SceneNode("Ceiling_Panel_4m")
    nd.mesh_parts.append((plain_box(4.0, 0.06, 4.0, uv_scale=0.5).translate(0, 0.03, 0), mat))
    for i in (-2.0, -1.0, 0.0, 1.0, 2.0):
        nd.mesh_parts.append((beveled_box(0.04, 0.025, 4.0, bevel=0.003).translate(i, -0.005, 0), bar_mat))
        nd.mesh_parts.append((beveled_box(4.0, 0.025, 0.04, bevel=0.003).translate(0, -0.005, i), bar_mat))
    b = GLBBuilder("ceiling-panel-module")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "ceiling-panel-module.glb"))


def build_ceiling_light_fluorescent():
    """Twin-tube institutional fluorescent troffer fixture (origin at top mounting plane y=0)."""
    housing = tex_mat("painted_metal_cream", "fluor_housing")
    alu = tex_mat("brushed_aluminium", "fluor_reflector")
    tube = img_mat("signage/fluorescent_lens.png", "fluor_tube_emissive", roughness=0.22, emissive_tint=(0.86, 0.94, 0.94))

    nd = SceneNode("Ceiling_Light_Fluorescent")
    L, W, H = 1.65, 0.44, 0.11
    # Outer flanged frame
    nd.mesh_parts.append((frame_rect(L + 0.06, W + 0.06, 0.04, 0.025, bevel=0.004).rotate_euler(rx=math.pi * 0.5).translate(0, -0.012, 0), housing))
    # Ballast chassis
    nd.mesh_parts.append((beveled_box(L, H, W, bevel=0.006).translate(0, -H * 0.5, 0), housing))
    # Recessed reflector channel
    nd.mesh_parts.append((beveled_box(L - 0.08, 0.015, W - 0.08, bevel=0.002).translate(0, -H + 0.01, 0), alu))
    # Two fluorescent tubes + end sockets
    for sz in (-0.11, 0.11):
        nd.mesh_parts.append((cylinder(0.018, 0.018, L - 0.14, segs=16).rotate_euler(rz=math.pi * 0.5).translate(0, -H - 0.015, sz), tube))
        for sx in (-1, 1):
            nd.mesh_parts.append((beveled_box(0.04, 0.05, 0.04, bevel=0.004).translate(sx * (L * 0.5 - 0.06), -H - 0.012, sz), housing))
    # Cross aluminum louver blades
    for lx in (-0.52, -0.26, 0.0, 0.26, 0.52):
        nd.mesh_parts.append((beveled_box(0.008, 0.045, W - 0.08, bevel=0.001).translate(lx, -H - 0.022, 0), alu))
    b = GLBBuilder("ceiling-light-fluorescent")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "ceiling-light-fluorescent.glb"))


def build_emergency_light():
    """Wall-mounted warm-amber bulkhead emergency fixture with wire cage guard (back at z=0)."""
    body = tex_mat("painted_metal_grey", "emerg_body")
    cage = tex_mat("stainless_steel", "emerg_cage")
    lens = PBRMaterial(
        name="emerg_amber_lens",
        base_color_factor=(0.94, 0.64, 0.28, 0.92),
        roughness_factor=0.32,
        emissive_factor=(0.95, 0.54, 0.16),
    )

    nd = SceneNode("Emergency_Light")
    nd.mesh_parts.append((beveled_box(0.32, 0.18, 0.055, bevel=0.008).translate(0, 0, 0.027), body))
    nd.mesh_parts.append((beveled_box(0.24, 0.11, 0.055, bevel=0.018).translate(0, 0, 0.065), lens))
    # Wire cage guard ribs
    for rx in (-0.09, -0.03, 0.03, 0.09):
        nd.mesh_parts.append((beveled_box(0.006, 0.14, 0.062, bevel=0.002).translate(rx, 0, 0.072), cage))
    nd.mesh_parts.append((beveled_box(0.27, 0.006, 0.062, bevel=0.002).translate(0, 0, 0.074), cage))
    # Side conduit stub
    nd.mesh_parts.append((cylinder(0.012, 0.012, 0.05, segs=10).rotate_euler(rz=math.pi * 0.5).translate(0.18, 0, 0.028), cage))

    b = GLBBuilder("emergency-light")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "emergency-light.glb"))


def build_ventilation_grille():
    """Louvered stamped steel HVAC wall grille (back at z=0)."""
    metal = tex_mat("painted_metal_grey", "vent_steel", tint=(0.86, 0.88, 0.88, 1.0))
    cavity = tex_mat("rubber_matte", "vent_cavity_dark", tint=(0.18, 0.20, 0.20, 1.0))
    screw = tex_mat("stainless_steel", "vent_screw")

    nd = SceneNode("Ventilation_Grille")
    w, h = 0.72, 0.44
    nd.mesh_parts.append((plain_box(w - 0.06, h - 0.06, 0.02).translate(0, 0, 0.010), cavity))
    nd.mesh_parts.append((frame_rect(w, h, 0.04, 0.032, bevel=0.005).translate(0, 0, 0.016), metal))
    # Angled louver slats
    for i in range(9):
        ly = -0.15 + i * 0.0375
        nd.mesh_parts.append((beveled_box(w - 0.09, 0.028, 0.022, bevel=0.002).rotate_euler(rx=0.45).translate(0, ly, 0.022), metal))
    # Center vertical stiffener + corner screws
    nd.mesh_parts.append((beveled_box(0.012, h - 0.08, 0.024, bevel=0.002).translate(0, 0, 0.024), metal))
    for sx in (-1, 1):
        for sy in (-1, 1):
            nd.mesh_parts.append((cylinder(0.006, 0.006, 0.008, segs=8).rotate_euler(rx=math.pi * 0.5).translate(sx * (w * 0.5 - 0.02), sy * (h * 0.5 - 0.02), 0.034), screw))

    b = GLBBuilder("ventilation-grille")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "ventilation-grille.glb"))


def build_window_frosted():
    """Institutional wired/frosted glass window bay with mullions & concrete sill (back at z=0)."""
    frame_m = tex_mat("painted_metal_grey", "win_steel_frame")
    sill_m = tex_mat("concrete_aged", "win_sill")
    glass = tex_mat("frosted_glass", "win_frosted_glass", tint=(0.76, 0.87, 0.90, 0.65), alpha_mode="BLEND")
    glow = PBRMaterial(
        name="win_outer_overcast",
        base_color_factor=(0.56, 0.68, 0.72, 1.0),
        roughness_factor=0.9,
        emissive_factor=(0.24, 0.34, 0.38),
    )

    nd = SceneNode("Window_Frosted")
    w, h = 2.40, 1.75
    # Back overcast ambient plane (suggests grey exterior dawn/dusk behind frosted panes)
    nd.mesh_parts.append((uv_quad(w - 0.14, h - 0.14).translate(0, 0, 0.006), glow))
    nd.mesh_parts.append((plain_box(w - 0.12, h - 0.12, 0.018, uv_scale=1.1).translate(0, 0, 0.035), glass))
    # Outer perimeter steel frame
    nd.mesh_parts.append((frame_rect(w, h, 0.08, 0.12, bevel=0.007).translate(0, 0, 0.06), frame_m))
    # Mullions (3 vertical columns + transom bar)
    for mx in (-0.38, 0.38):
        nd.mesh_parts.append((beveled_box(0.05, h - 0.14, 0.08, bevel=0.004).translate(mx, 0, 0.065), frame_m))
    nd.mesh_parts.append((beveled_box(w - 0.14, 0.055, 0.08, bevel=0.004).translate(0, 0.30, 0.065), frame_m))
    # Sloped projecting concrete sill
    nd.mesh_parts.append((beveled_box(w + 0.16, 0.075, 0.22, bevel=0.008).translate(0, -h * 0.5 - 0.032, 0.09), sill_m))

    b = GLBBuilder("window-frosted")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "window-frosted.glb"))


def build_wall_pipes_module():
    """Exposed dual wall-mounted pipes with flanges, U-brackets, elbow & shutoff valve."""
    pipe_galv = tex_mat("brushed_aluminium", "pipe_galvanized", tint=(0.76, 0.80, 0.80, 1.0))
    pipe_paint = tex_mat("painted_metal_teal", "pipe_painted_teal")
    bracket = tex_mat("painted_metal_grey", "pipe_bracket")
    valve_red = tex_mat("painted_metal_red", "pipe_valve_red")

    nd = SceneNode("Wall_Pipes_Module")
    # Upper & lower horizontal pipe runs (4m)
    for y, r, mat in [(0.18, 0.038, pipe_galv), (0.0, 0.028, pipe_paint), (-0.14, 0.022, pipe_galv)]:
        nd.mesh_parts.append((cylinder(r, r, 4.0, segs=16).rotate_euler(rz=math.pi * 0.5).translate(0, y, 0.085), mat))
        # Coupling collars
        for cx in (-1.2, 0.0, 1.2):
            nd.mesh_parts.append((cylinder(r + 0.010, r + 0.010, 0.07, segs=16).rotate_euler(rz=math.pi * 0.5).translate(cx, y, 0.085), bracket))
    # Wall stand-off U-brackets
    for bx in (-1.6, -0.55, 0.55, 1.6):
        nd.mesh_parts.append((beveled_box(0.055, 0.44, 0.022, bevel=0.004).translate(bx, 0.02, 0.011), bracket))
        nd.mesh_parts.append((beveled_box(0.045, 0.42, 0.095, bevel=0.004).translate(bx, 0.02, 0.052), bracket))
    # Shutoff handwheel valve on middle pipe
    vx = 0.72
    nd.mesh_parts.append((cylinder(0.042, 0.042, 0.11, segs=16).rotate_euler(rz=math.pi * 0.5).translate(vx, 0.0, 0.085), bracket))
    nd.mesh_parts.append((cylinder(0.014, 0.014, 0.10, segs=12).rotate_euler(rx=math.pi * 0.5).translate(vx, 0.0, 0.145), pipe_galv))
    nd.mesh_parts.append((torus(0.075, 0.010, major_segs=24, minor_segs=10).translate(vx, 0.0, 0.195), valve_red))
    for i in range(4):
        a = i * math.pi * 0.5
        nd.mesh_parts.append((beveled_box(0.14, 0.010, 0.010, bevel=0.002).rotate_euler(rz=a).translate(vx, 0.0, 0.195), valve_red))

    b = GLBBuilder("wall-pipes-module")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "wall-pipes-module.glb"))


def build_electrical_panel():
    """Wall-mounted institutional steel breaker panel with latch, louvers, warning label & conduits."""
    body = tex_mat("painted_metal_grey", "elec_body")
    steel = tex_mat("stainless_steel", "elec_hardware")
    warn = img_mat("signage/electrical_warning.png", "elec_warning_decal", roughness=0.55)
    nd = SceneNode("Electrical_Panel")
    nd.mesh_parts.append((beveled_box(0.58, 0.82, 0.16, bevel=0.008).translate(0, 0, 0.08), body))
    # Recessed hinged door front
    nd.mesh_parts.append((beveled_box(0.52, 0.76, 0.022, bevel=0.005).translate(0, 0, 0.168), body))
    # Warning decal
    nd.mesh_parts.append((uv_quad(0.22, 0.22).translate(0, 0.14, 0.181), warn))
    # Chrome T-latch handle
    nd.mesh_parts.append((beveled_box(0.036, 0.095, 0.022, bevel=0.004).translate(-0.20, 0.0, 0.185), steel))
    # Hinges
    for hy in (-0.25, 0.25):
        nd.mesh_parts.append((cylinder(0.008, 0.008, 0.06, segs=10).translate(0.265, hy, 0.168), steel))
    # Vent slots at lower door
    for vy in (-0.28, -0.25, -0.22, -0.19):
        nd.mesh_parts.append((beveled_box(0.28, 0.010, 0.012, bevel=0.002).translate(0, vy, 0.180), steel))
    # Twin vertical EMT conduits rising from top
    for cx in (-0.14, 0.12):
        nd.mesh_parts.append((cylinder(0.016, 0.016, 1.35, segs=12).translate(cx, 1.08, 0.06), steel))
        nd.mesh_parts.append((cylinder(0.024, 0.024, 0.03, segs=12).translate(cx, 0.42, 0.06), body))
    b = GLBBuilder("electrical-panel")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "electrical-panel.glb"))


def build_wall_handrail():
    """Institutional corridor crash-rail / handrail with curved returns & wall standoffs."""
    rail_mat = tex_mat("painted_metal_teal", "handrail_vinyl", tint=(0.66, 0.72, 0.72, 1.0))
    steel = tex_mat("stainless_steel", "handrail_brackets")

    nd = SceneNode("Wall_Handrail")
    # Curved end-return tubular rail (2.6m long)
    pts = catmull_rom([
        (-1.30, 0.0, 0.0),
        (-1.28, 0.0, 0.085),
        (-1.12, 0.0, 0.095),
        (1.12, 0.0, 0.095),
        (1.28, 0.0, 0.085),
        (1.30, 0.0, 0.0),
    ], samples_per_seg=6)
    nd.mesh_parts.append((sweep_tube(pts, 0.024, segs=14, cap=True), rail_mat))
    # Wall rosettes & stand-off brackets
    for bx in (-1.30, -0.65, 0.0, 0.65, 1.30):
        nd.mesh_parts.append((cylinder(0.038, 0.038, 0.012, segs=16).rotate_euler(rx=math.pi * 0.5).translate(bx, 0.0, 0.006), steel))
        if abs(bx) < 1.2:
            nd.mesh_parts.append((cylinder(0.012, 0.012, 0.085, segs=12).rotate_euler(rx=math.pi * 0.5).translate(bx, 0.0, 0.048), steel))
    b = GLBBuilder("wall-handrail")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "wall-handrail.glb"))


def build_raised_ledge():
    """Physical raised observation/maintenance bay matching App.tsx LEDGE collider:
    w=4.2m, d=3.1m, top=2.15m. Adds steel columns, diamond-plate nosing, concrete slab,
    safety railings & recessed side ladder so the existing collider feels 100% real."""
    conc = tex_mat("concrete_aged", "ledge_concrete", max_dim=1024)
    steel = tex_mat("painted_metal_grey", "ledge_steel_frame")
    diamond = tex_mat("diamond_plate_steel", "ledge_diamond_tread")
    hazard = tex_mat("hazard_stripe", "ledge_hazard_edge")
    alu = tex_mat("brushed_aluminium", "ledge_railing")

    W, D, H = 4.2, 3.1, 2.15
    nd = SceneNode("Raised_Observation_Ledge")
    # Heavy solid lower concrete/steel equipment base (matches exact collider envelope!)
    nd.mesh_parts.append((beveled_box(W - 0.08, H - 0.22, D - 0.08, bevel=0.018, uv_scale=0.5).translate(0, (H - 0.22) * 0.5, 0), conc))
    # Structural steel vertical I-column pilasters around corners & midpoints
    for sx in (-1, 0, 1):
        for sz in (-1, 1):
            nd.mesh_parts.append((beveled_box(0.14, H - 0.06, 0.14, bevel=0.008).translate(sx * (W * 0.5 - 0.07), (H - 0.06) * 0.5, sz * (D * 0.5 - 0.07)), steel))
    # Recessed industrial vent/access service hatches on front face (+Z)
    for hx in (-1.05, 1.05):
        nd.mesh_parts.append((frame_rect(1.25, 1.25, 0.07, 0.05, bevel=0.005).translate(hx, 0.96, D * 0.5 - 0.025), steel))
        nd.mesh_parts.append((beveled_box(1.11, 1.11, 0.03, bevel=0.004).translate(hx, 0.96, D * 0.5 - 0.035), steel))
        for vy in (0.65, 0.78, 0.91, 1.04, 1.17):
            nd.mesh_parts.append((beveled_box(0.86, 0.025, 0.022, bevel=0.002).translate(hx, vy, D * 0.5 - 0.014), alu))
    # Upper overhanging deck slab with diamond-plate walking surface at y=2.15
    nd.mesh_parts.append((beveled_box(W, 0.22, D, bevel=0.012, uv_scale=0.8).translate(0, H - 0.11, 0), diamond))
    # Hazard stripe safety curb skirt along deck perimeter
    for sz in (-1, 1):
        nd.mesh_parts.append((beveled_box(W + 0.015, 0.10, 0.028, bevel=0.004, uv_scale=1.6).translate(0, H - 0.06, sz * (D * 0.5)), hazard))
    for sx in (-1, 1):
        nd.mesh_parts.append((beveled_box(0.028, 0.10, D + 0.015, bevel=0.004, uv_scale=1.6).translate(sx * (W * 0.5), H - 0.06, 0), hazard))

    # Top guardrails along north/east/front edges (leave west notch visual access via vertical ladder)
    rail_h = 0.95
    # Posts
    post_pts = [
        (-W * 0.5 + 0.12, -D * 0.5 + 0.12), (0, -D * 0.5 + 0.12), (W * 0.5 - 0.12, -D * 0.5 + 0.12),
        (W * 0.5 - 0.12, 0), (W * 0.5 - 0.12, D * 0.5 - 0.12), (0, D * 0.5 - 0.12), (-W * 0.5 + 0.12, D * 0.5 - 0.12),
    ]
    for px, pz in post_pts:
        nd.mesh_parts.append((cylinder(0.022, 0.024, rail_h, segs=12).translate(px, H + rail_h * 0.5, pz), alu))
    # Horizontal top & mid rails
    for ry in (H + rail_h, H + rail_h * 0.52):
        nd.mesh_parts.append((cylinder(0.020, 0.020, W - 0.24, segs=12).rotate_euler(rz=math.pi * 0.5).translate(0, ry, -D * 0.5 + 0.12), alu))
        nd.mesh_parts.append((cylinder(0.020, 0.020, W - 0.24, segs=12).rotate_euler(rz=math.pi * 0.5).translate(0, ry, D * 0.5 - 0.12), alu))
        nd.mesh_parts.append((cylinder(0.020, 0.020, D - 0.24, segs=12).rotate_euler(rx=math.pi * 0.5).translate(W * 0.5 - 0.12, ry, 0), alu))
    # Industrial steel wall ladder bolted to west side (-X)
    lx = -W * 0.5 - 0.08
    for sz in (-0.24, 0.24):
        nd.mesh_parts.append((cylinder(0.018, 0.018, H + 0.45, segs=10).translate(lx, (H + 0.45) * 0.5, sz), steel))
    for i in range(8):
        ry = 0.25 + i * 0.27
        nd.mesh_parts.append((cylinder(0.012, 0.012, 0.48, segs=10).rotate_euler(rx=math.pi * 0.5).translate(lx, ry, 0), alu))

    b = GLBBuilder("raised-ledge")
    b.add_node(nd)
    print("[ENV]", b.export(OUT_DIR / "raised-ledge.glb"))


def build_decals():
    """Environmental grime/scuff/water-leak decal pack."""
    for name, w, h, rot_x in [
        ("decal-grime-puddle", 1.8, 1.8, -math.pi * 0.5),
        ("decal-scuff-marks", 2.2, 1.2, -math.pi * 0.5),
        ("decal-water-leak", 1.4, 2.2, 0.0),
    ]:
        tex_name = name.replace("decal-", "").replace("-", "_")
        mat = img_mat(f"decals/{tex_name}.png", f"mat_{tex_name}", roughness=0.88, alpha_mode="BLEND", double_sided=True)
        nd = SceneNode(name)
        q = uv_quad(w, h)
        if rot_x != 0.0:
            q.rotate_euler(rx=rot_x)
        nd.mesh_parts.append((q, mat))
        b = GLBBuilder(name)
        b.add_node(nd)
        print("[ENV]", b.export(OUT_DIR / f"{name}.glb"))


def build_all():
    build_wall_modular("wall-modular-4m", damaged=False)
    build_wall_modular("wall-damaged-4m", damaged=True)
    build_wall_corner_inner()
    build_wall_door_frame()
    build_door_standard()
    build_floor_tile_module()
    build_ceiling_panel_module()
    build_ceiling_light_fluorescent()
    build_emergency_light()
    build_ventilation_grille()
    build_window_frosted()
    build_wall_pipes_module()
    build_electrical_panel()
    build_wall_handrail()
    build_raised_ledge()
    build_decals()


if __name__ == "__main__":
    build_all()
