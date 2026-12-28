"""
Echoes of Us — Puzzle-Specific Hero Assets with glTF 2.0 Mechanical Animations.

Outputs to public/assets/models/puzzle/:
  1. pressure-plate.glb    — Recessed floor plate, springs, bolts, LED ring,
                             Depress / Release / Idle animations.
  2. sealed-door.glb       — Heavy institutional double-leaf bulkhead door,
                             wired glass, retracting deadbolts, rotary latch,
                             Open / Close / Closed animations.
  3. door-control-panel.glb — Wall-mounted interlock box, LCD screen, toggle,
                              mushroom button, pressure gauge, Locked / Unlock animations.
  4. control-conduit.glb   — Floor & wall armored steel cable conduit connecting
                             the pressure plate to the door control system.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from glb_builder import (
    GLBBuilder, SceneNode, PBRMaterial, AnimClip, AnimTrack,
    beveled_box, plain_box, cylinder, torus, sweep_tube, catmull_rom,
    frame_rect, uv_quad, uv_disc, tex_mat, img_mat, quat_from_euler,
)

OUT_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\puzzle")


def build_pressure_plate():
    """1.36m x 1.16m recessed mechanical floor pressure plate centered at (0,0,0), bottom at y=0."""
    frame_m = tex_mat("painted_metal_grey", "pp_steel_frame")
    hazard_m = tex_mat("hazard_stripe", "pp_hazard_border")
    diamond_m = tex_mat("diamond_plate_steel", "pp_diamond_pad")
    steel_m = tex_mat("stainless_steel", "pp_plunger_steel")
    rubber_m = tex_mat("rubber_matte", "pp_rubber_gasket")
    led_m = PBRMaterial(
        name="pp_status_led",
        base_color_factor=(0.32, 0.56, 0.62, 1.0),
        roughness_factor=0.25,
        emissive_factor=(0.14, 0.42, 0.48),
    )

    root = SceneNode("PressurePlate_Root")
    W, D = 1.36, 1.16
    # Outer beveled base curb & inner recessed housing
    root.mesh_parts.append((beveled_box(W, 0.042, D, bevel=0.014, uv_scale=1.0).translate(0, 0.021, 0), frame_m))
    # Hazard stripe angled collar border (4 strips around pad opening)
    pw, pd = 1.02, 0.82
    root.mesh_parts.append((beveled_box(W - 0.06, 0.016, 0.11, bevel=0.004, uv_scale=2.2).translate(0, 0.048, (pd + 0.11) * 0.5), hazard_m))
    root.mesh_parts.append((beveled_box(W - 0.06, 0.016, 0.11, bevel=0.004, uv_scale=2.2).translate(0, 0.048, -(pd + 0.11) * 0.5), hazard_m))
    root.mesh_parts.append((beveled_box(0.11, 0.016, pd + 0.02, bevel=0.004, uv_scale=2.2).translate((pw + 0.11) * 0.5, 0.048, 0), hazard_m))
    root.mesh_parts.append((beveled_box(0.11, 0.016, pd + 0.02, bevel=0.004, uv_scale=2.2).translate(-(pw + 0.11) * 0.5, 0.048, 0), hazard_m))
    # Rubber gasket boot collar around moving pad
    root.mesh_parts.append((beveled_box(pw + 0.04, 0.032, pd + 0.04, bevel=0.006).translate(0, 0.042, 0), rubber_m))
    # 8 hex anchor bolts on perimeter corners
    for sx in (-1, 1):
        for sz in (-1, 1):
            root.mesh_parts.append((cylinder(0.016, 0.016, 0.014, segs=6).translate(sx * (W * 0.5 - 0.055), 0.054, sz * (D * 0.5 - 0.055)), steel_m))
            root.mesh_parts.append((cylinder(0.014, 0.014, 0.014, segs=6).translate(sx * 0.24, 0.054, sz * (D * 0.5 - 0.055)), steel_m))
    # 4 corner hydraulic plunger shafts inside recess
    for sx in (-0.36, 0.36):
        for sz in (-0.28, 0.28):
            root.mesh_parts.append((cylinder(0.032, 0.036, 0.072, segs=14).translate(sx, 0.042, sz), steel_m))
    # Perimeter conduit exit stub centered on north side (-Z) to meet control-conduit.glb
    root.mesh_parts.append((beveled_box(0.16, 0.055, 0.14, bevel=0.006).translate(0.0, 0.027, -D * 0.5 - 0.06), frame_m))

    # Movable recessed diamond-plate pad node
    pad = SceneNode("Plate_Pad", translation=(0.0, 0.088, 0.0))
    pad.mesh_parts.append((beveled_box(pw - 0.02, 0.036, pd - 0.02, bevel=0.007, uv_scale=1.6), diamond_m))
    # Machined stainless corner gusset plates + recessed center emblem
    pad.mesh_parts.append((frame_rect(pw - 0.14, pd - 0.14, 0.025, 0.012, bevel=0.003).rotate_euler(rx=math.pi * 0.5).translate(0, 0.018, 0), steel_m))
    for sx in (-0.40, 0.40):
        for sz in (-0.30, 0.30):
            pad.mesh_parts.append((cylinder(0.012, 0.012, 0.008, segs=6).translate(sx, 0.020, sz), steel_m))
    root.children.append(pad)

    # Perimeter LED light strip node
    led = SceneNode("Plate_LED", translation=(0.0, 0.058, 0.0))
    led.mesh_parts.append((frame_rect(pw + 0.09, pd + 0.09, 0.024, 0.012, bevel=0.002).rotate_euler(rx=math.pi * 0.5), led_m))
    root.children.append(led)

    b = GLBBuilder("pressure-plate")
    b.add_node(root)
    b.add_animation(AnimClip("Idle", [
        AnimTrack("Plate_Pad", "translation", [0.0, 1.0], [(0.0, 0.088, 0.0), (0.0, 0.088, 0.0)]),
    ]))
    b.add_animation(AnimClip("Depress", [
        AnimTrack("Plate_Pad", "translation", [0.0, 0.18, 0.32], [
            (0.0, 0.088, 0.0), (0.0, 0.052, 0.0), (0.0, 0.056, 0.0),
        ]),
    ]))
    b.add_animation(AnimClip("Release", [
        AnimTrack("Plate_Pad", "translation", [0.0, 0.25, 0.40], [
            (0.0, 0.056, 0.0), (0.0, 0.091, 0.0), (0.0, 0.088, 0.0),
        ]),
    ]))
    print("[PUZZLE]", b.export(OUT_DIR / "pressure-plate.glb"))


def build_sealed_door():
    """2.60m wide x 3.40m tall heavy institutional double sliding bulkhead door
    with retracting steel deadbolts, wired-glass portholes, push bars, and Open/Close clips."""
    hero_steel = tex_mat("sealed_door_steel", "sd_hero_steel", max_dim=2048)
    frame_m = tex_mat("painted_metal_grey", "sd_frame_steel")
    ss = tex_mat("stainless_steel", "sd_stainless")
    rubber = tex_mat("rubber_matte", "sd_rubber_seal")
    hazard = tex_mat("hazard_stripe", "sd_hazard_trim")
    glass = tex_mat("frosted_glass", "sd_wired_glass", tint=(0.76, 0.88, 0.90, 0.56), alpha_mode="BLEND")
    led_m = PBRMaterial(
        name="sd_lock_indicator",
        base_color_factor=(0.86, 0.54, 0.22, 1.0),
        roughness_factor=0.25,
        emissive_factor=(0.92, 0.46, 0.14),
    )

    root = SceneNode("SealedDoor_Root")
    W, H = 2.60, 3.40
    # Overhead heavy track beam & magnetic lock housing
    root.mesh_parts.append((beveled_box(W + 0.48, 0.28, 0.36, bevel=0.010).translate(0, H + 0.12, 0), frame_m))
    root.mesh_parts.append((beveled_box(W + 0.24, 0.10, 0.14, bevel=0.006).translate(0, H - 0.06, 0.16), ss))
    # Overhead status light bar
    root.mesh_parts.append((beveled_box(0.56, 0.09, 0.06, bevel=0.006).translate(0, H + 0.13, 0.195), frame_m))
    status_node = SceneNode("Door_Status_LED", translation=(0, H + 0.13, 0.226))
    status_node.mesh_parts.append((beveled_box(0.42, 0.036, 0.018, bevel=0.003), led_m))
    root.children.append(status_node)
    # Side recessed pocket jambs
    for sx in (-1, 1):
        root.mesh_parts.append((beveled_box(0.16, H + 0.04, 0.34, bevel=0.008).translate(sx * (W * 0.5 + 0.08), H * 0.5, 0), frame_m))
        root.mesh_parts.append((beveled_box(0.03, H, 0.09, bevel=0.003).translate(sx * (W * 0.5 - 0.005), H * 0.5, 0), rubber))
    # Threshold floor track
    root.mesh_parts.append((beveled_box(W + 0.08, 0.024, 0.28, bevel=0.004).translate(0, 0.012, 0), ss))
    root.mesh_parts.append((beveled_box(W, 0.018, 0.055, bevel=0.002).translate(0, 0.010, 0.11), hazard))

    # Build Left & Right Heavy Door Leaves (split at x=0; each leaf width 1.29m)
    lw = W * 0.5 - 0.01
    for side, name in [(-1, "Door_Leaf_L"), (1, "Door_Leaf_R")]:
        cx = side * (lw * 0.5 + 0.006)
        leaf = SceneNode(name, translation=(cx, 0.0, 0.0))
        # Main bulkhead steel panel (full UV front face uses hero 2K WARD 04 texture on left/right!)
        leaf.mesh_parts.append((beveled_box(lw, H - 0.04, 0.14, bevel=0.008, uv_scale=0.35).translate(0, H * 0.5, 0), hero_steel))
        # Center rubber meeting astragal gasket
        leaf.mesh_parts.append((beveled_box(0.036, H - 0.04, 0.155, bevel=0.004).translate(-side * lw * 0.5, H * 0.5, 0), rubber))
        # Structural vertical stiffener ribs
        for rx in (-0.36, 0.36):
            leaf.mesh_parts.append((beveled_box(0.065, H - 0.44, 0.168, bevel=0.006).translate(rx, H * 0.5, 0), frame_m))
        # Wired glass upper viewing window (both sides visible)
        wy = 2.08
        leaf.mesh_parts.append((frame_rect(0.46, 0.78, 0.05, 0.175, bevel=0.005).translate(0, wy, 0), frame_m))
        leaf.mesh_parts.append((plain_box(0.36, 0.68, 0.024, uv_scale=1.5).translate(0, wy, 0), glass))
        # Heavy stainless kick plates & push bar (front & back)
        for sz in (-1, 1):
            leaf.mesh_parts.append((beveled_box(lw - 0.12, 0.42, 0.012, bevel=0.003).translate(0, 0.25, sz * 0.075), ss))
            leaf.mesh_parts.append((beveled_box(0.76, 0.045, 0.045, bevel=0.008).translate(-side * 0.12, 1.08, sz * 0.105), ss))
            for bx in (-0.32, 0.32):
                leaf.mesh_parts.append((beveled_box(0.05, 0.065, 0.06, bevel=0.004).translate(-side * 0.12 + bx, 1.08, sz * 0.09), frame_m))
        # Steel deadbolt latch housing at meeting edge
        leaf.mesh_parts.append((beveled_box(0.14, 0.34, 0.175, bevel=0.005).translate(-side * (lw * 0.5 - 0.12), 1.38, 0), ss))
        # Lower hazard warning band across bottom of door
        leaf.mesh_parts.append((beveled_box(lw - 0.06, 0.12, 0.152, bevel=0.003, uv_scale=1.5).translate(0, 0.56, 0), hazard))
        root.children.append(leaf)

    # Retracting horizontal steel locking bar / wheel latch at center
    bolt_l = SceneNode("Bolt_L", translation=(-0.18, 1.38, 0.105))
    bolt_l.mesh_parts.append((cylinder(0.026, 0.026, 0.42, segs=14).rotate_euler(rz=math.pi * 0.5), ss))
    root.children.append(bolt_l)

    bolt_r = SceneNode("Bolt_R", translation=(0.18, 1.38, 0.105))
    bolt_r.mesh_parts.append((cylinder(0.026, 0.026, 0.42, segs=14).rotate_euler(rz=math.pi * 0.5), ss))
    root.children.append(bolt_r)

    wheel = SceneNode("Lock_Wheel", translation=(0.0, 1.38, 0.155))
    wheel.mesh_parts.append((torus(0.145, 0.018, major_segs=28, minor_segs=10), ss))
    for i in range(3):
        wheel.mesh_parts.append((beveled_box(0.28, 0.022, 0.022, bevel=0.003).rotate_euler(rz=i * math.pi / 3), ss))
    wheel.mesh_parts.append((cylinder(0.042, 0.042, 0.055, segs=16).rotate_euler(rx=math.pi * 0.5), frame_m))
    root.children.append(wheel)

    b = GLBBuilder("sealed-door")
    b.add_node(root)

    open_dist = 1.24
    lx0, rx0 = -(lw * 0.5 + 0.006), (lw * 0.5 + 0.006)
    b.add_animation(AnimClip("Closed", [
        AnimTrack("Door_Leaf_L", "translation", [0.0, 1.0], [(lx0, 0, 0), (lx0, 0, 0)]),
        AnimTrack("Door_Leaf_R", "translation", [0.0, 1.0], [(rx0, 0, 0), (rx0, 0, 0)]),
        AnimTrack("Bolt_L", "translation", [0.0, 1.0], [(-0.18, 1.38, 0.105), (-0.18, 1.38, 0.105)]),
        AnimTrack("Bolt_R", "translation", [0.0, 1.0], [(0.18, 1.38, 0.105), (0.18, 1.38, 0.105)]),
        AnimTrack("Lock_Wheel", "translation", [0.0, 1.0], [(0.0, 1.38, 0.155), (0.0, 1.38, 0.155)]),
    ]))
    b.add_animation(AnimClip("Open", [
        AnimTrack("Lock_Wheel", "rotation", [0.0, 0.55, 0.70, 2.2], [
            quat_from_euler(0, 0, 0),
            quat_from_euler(0, 0, math.pi * 0.9),
            quat_from_euler(0, 0, math.pi),
            quat_from_euler(0, 0, math.pi),
        ]),
        AnimTrack("Lock_Wheel", "translation", [0.0, 0.72, 2.15, 2.3], [
            (0.0, 1.38, 0.155), (0.0, 1.38, 0.155), (-open_dist, 1.38, 0.155), (-open_dist, 1.38, 0.155),
        ]),
        AnimTrack("Bolt_L", "translation", [0.0, 0.45, 0.72, 2.15, 2.3], [
            (-0.18, 1.38, 0.105), (-0.18, 1.38, 0.105), (-0.52, 1.38, 0.105), (-0.52 - open_dist, 1.38, 0.105), (-0.52 - open_dist, 1.38, 0.105),
        ]),
        AnimTrack("Bolt_R", "translation", [0.0, 0.45, 0.72, 2.15, 2.3], [
            (0.18, 1.38, 0.105), (0.18, 1.38, 0.105), (0.52, 1.38, 0.105), (0.52 + open_dist, 1.38, 0.105), (0.52 + open_dist, 1.38, 0.105),
        ]),
        AnimTrack("Door_Leaf_L", "translation", [0.0, 0.72, 2.15, 2.3], [
            (lx0, 0, 0), (lx0, 0, 0), (lx0 - open_dist, 0, 0), (lx0 - open_dist, 0, 0),
        ]),
        AnimTrack("Door_Leaf_R", "translation", [0.0, 0.72, 2.15, 2.3], [
            (rx0, 0, 0), (rx0, 0, 0), (rx0 + open_dist, 0, 0), (rx0 + open_dist, 0, 0),
        ]),
    ]))
    b.add_animation(AnimClip("Close", [
        AnimTrack("Door_Leaf_L", "translation", [0.0, 1.35], [(lx0 - open_dist, 0, 0), (lx0, 0, 0)]),
        AnimTrack("Door_Leaf_R", "translation", [0.0, 1.35], [(rx0 + open_dist, 0, 0), (rx0, 0, 0)]),
        AnimTrack("Lock_Wheel", "translation", [0.0, 1.35], [(-open_dist, 1.38, 0.155), (0.0, 1.38, 0.155)]),
        AnimTrack("Bolt_L", "translation", [0.0, 1.35, 1.75], [(-0.52 - open_dist, 1.38, 0.105), (-0.52, 1.38, 0.105), (-0.18, 1.38, 0.105)]),
        AnimTrack("Bolt_R", "translation", [0.0, 1.35, 1.75], [(0.52 + open_dist, 1.38, 0.105), (0.52, 1.38, 0.105), (0.18, 1.38, 0.105)]),
    ]))
    print("[PUZZLE]", b.export(OUT_DIR / "sealed-door.glb"))


def build_door_control_panel():
    """Wall-mounted door interlock control unit with status screen, toggle switch,
    emergency stop button, analog gauge & status LEDs (back at z=0)."""
    body = tex_mat("painted_metal_grey", "cp_body")
    ss = tex_mat("stainless_steel", "cp_steel")
    plastic = tex_mat("old_plastic", "cp_plastic")
    red_m = tex_mat("painted_metal_red", "cp_button_red")
    scr_locked = img_mat("screens/control_screen_locked.png", "cp_screen_locked", roughness=0.22, emissive_tint=(0.75, 0.75, 0.75))
    dial = img_mat("clock_dial/albedo.png", "cp_gauge_dial", roughness=0.35)
    led_m = PBRMaterial(
        name="cp_led_indicator",
        base_color_factor=(0.90, 0.56, 0.24, 1.0),
        roughness_factor=0.22,
        emissive_factor=(0.95, 0.48, 0.16),
    )

    root = SceneNode("DoorControlPanel_Root")
    # Main steel enclosure box
    root.mesh_parts.append((beveled_box(0.46, 0.62, 0.14, bevel=0.008).translate(0, 0, 0.07), body))
    # Front raised faceplate bezel
    root.mesh_parts.append((beveled_box(0.40, 0.56, 0.022, bevel=0.005).translate(0, 0, 0.148), ss))
    # Recessed LCD status monitor window
    root.mesh_parts.append((frame_rect(0.32, 0.18, 0.018, 0.022, bevel=0.003).translate(0, 0.15, 0.162), plastic))
    root.mesh_parts.append((uv_quad(0.285, 0.145).translate(0, 0.15, 0.162), scr_locked))
    # Dual armored status beacon lamps at top
    for sx in (-0.11, 0.11):
        root.mesh_parts.append((cylinder(0.026, 0.030, 0.024, segs=16).rotate_euler(rx=math.pi * 0.5).translate(sx, 0.275, 0.165), ss))
        root.mesh_parts.append((cylinder(0.018, 0.018, 0.032, segs=16).rotate_euler(rx=math.pi * 0.5).translate(sx, 0.275, 0.172), led_m))
    # Analog hydraulic gauge (lower left)
    root.mesh_parts.append((cylinder(0.056, 0.058, 0.024, segs=24).rotate_euler(rx=math.pi * 0.5).translate(-0.10, -0.04, 0.164), ss))
    root.mesh_parts.append((uv_disc(0.046, segs=24).translate(-0.10, -0.04, 0.178), dial))
    # Emergency mushroom push button (lower right)
    root.mesh_parts.append((cylinder(0.042, 0.046, 0.020, segs=20).rotate_euler(rx=math.pi * 0.5).translate(0.10, -0.04, 0.164), plastic))
    root.mesh_parts.append((cylinder(0.030, 0.024, 0.034, segs=20).rotate_euler(rx=math.pi * 0.5).translate(0.10, -0.04, 0.184), red_m))
    # Key switch slot & breaker toggle switch
    root.mesh_parts.append((cylinder(0.022, 0.022, 0.018, segs=16).rotate_euler(rx=math.pi * 0.5).translate(-0.10, -0.19, 0.164), ss))
    toggle = SceneNode("Control_Toggle", translation=(0.10, -0.19, 0.168))
    toggle.mesh_parts.append((beveled_box(0.024, 0.072, 0.032, bevel=0.005).rotate_euler(rx=-0.35), red_m))
    root.children.append(toggle)
    # Armored conduit exit stubs (bottom & left side connecting to door)
    root.mesh_parts.append((cylinder(0.020, 0.020, 0.08, segs=12).translate(-0.08, -0.34, 0.055), ss))
    root.mesh_parts.append((cylinder(0.020, 0.020, 0.08, segs=12).rotate_euler(rz=math.pi * 0.5).translate(-0.26, 0.05, 0.055), ss))

    b = GLBBuilder("door-control-panel")
    b.add_node(root)
    b.add_animation(AnimClip("Locked", [
        AnimTrack("Control_Toggle", "rotation", [0.0, 0.5], [quat_from_euler(0, 0, 0), quat_from_euler(0, 0, 0)]),
    ]))
    b.add_animation(AnimClip("Unlock", [
        AnimTrack("Control_Toggle", "rotation", [0.0, 0.35], [quat_from_euler(0, 0, 0), quat_from_euler(0.75, 0, 0)]),
    ]))
    print("[PUZZLE]", b.export(OUT_DIR / "door-control-panel.glb"))


def build_control_conduit():
    """Physical armored steel conduit run linking pressure plate (-2.35, 0, -2.75)
    along floor & north wall to the door control panel (1.85, 1.45, -7.15)."""
    pipe_m = tex_mat("brushed_aluminium", "cond_steel")
    clamp_m = tex_mat("painted_metal_grey", "cond_clamp")
    cable_m = tex_mat("rubber_matte", "cond_cable_jacket")

    root = SceneNode("ControlConduit_Run")
    # Local origin sits at world (0, 0, 0) so placement matches exact room geometry cleanly!
    pts = catmull_rom([
        (-2.35, 0.032, -2.78),   # exits north stub of pressure plate
        (-2.35, 0.032, -5.80),   # runs beside raised ledge west edge
        (-2.35, 0.032, -7.10),   # reaches north wall baseboard
        (-2.35, 0.16,  -7.16),   # climbs onto north wall above skirting
        (-2.05, 0.18,  -7.16),
        (-2.05, 3.55,  -7.16),   # climbs beside sealed door left jamb
        (-1.40, 3.55,  -7.16),   # crosses over door header lock
        ( 1.72, 3.55,  -7.16),   # crosses to right jamb
        ( 1.72, 1.75,  -7.16),   # drops directly into door control panel top!
    ], samples_per_seg=4)
    root.mesh_parts.append((sweep_tube(pts, 0.024, segs=12, cap=True), pipe_m))
    # Secondary parallel braided rubber signal cable
    pts2 = pts.copy()
    pts2[:, 0] += 0.048
    pts2[:, 1] += 0.012
    root.mesh_parts.append((sweep_tube(pts2, 0.011, segs=8, cap=True), cable_m))
    # Floor cable protector strip & wall saddle clamps
    for zc in (-3.6, -4.6, -5.6, -6.5):
        root.mesh_parts.append((beveled_box(0.18, 0.038, 0.08, bevel=0.006).translate(-2.33, 0.019, zc), clamp_m))
    for yc in (0.9, 1.8, 2.7, 3.3):
        root.mesh_parts.append((beveled_box(0.14, 0.04, 0.06, bevel=0.004).translate(-2.03, yc, -7.17), clamp_m))
    # Junction box near north wall corner
    root.mesh_parts.append((beveled_box(0.18, 0.18, 0.08, bevel=0.006).translate(-2.05, 0.22, -7.16), clamp_m))
    root.mesh_parts.append((beveled_box(0.18, 0.18, 0.08, bevel=0.006).translate(-2.05, 3.55, -7.16), clamp_m))
    root.mesh_parts.append((beveled_box(0.18, 0.18, 0.08, bevel=0.006).translate(1.72, 3.55, -7.16), clamp_m))

    b = GLBBuilder("control-conduit")
    b.add_node(root)
    print("[PUZZLE]", b.export(OUT_DIR / "control-conduit.glb"))


def build_all():
    build_pressure_plate()
    build_sealed_door()
    build_door_control_panel()
    build_control_conduit()


if __name__ == "__main__":
    build_all()
