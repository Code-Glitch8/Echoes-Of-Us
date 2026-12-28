"""
Echoes of Us — Campaign Expansion Asset Generator (Chapters 02–06).

Generates cohesive PBR textures and ~24 detailed glTF 2.0 (.glb) models for:
  - public/assets/models/archive/   (filing cabinet, desk, office chair, CRT monitor,
                                     old computer, tape recorder, desk lamp, photo frame)
  - public/assets/models/waiting/   (reception desk, vending machine, water dispenser,
                                     indoor plant, old television, magazine table)
  - public/assets/models/domestic/  (sofa, coffee table, dining table, domestic chair,
                                     bookshelf, floor lamp, domestic bed, kitchen counter,
                                     woven rug)
  - public/assets/models/puzzle/    (hold-switch, memory-anchor)

Also adds bespoke signage/screen/photo/note artwork maps to public/assets/textures/.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from glb_builder import (
    GLBBuilder, SceneNode, PBRMaterial, AnimClip, AnimTrack,
    beveled_box, plain_box, cylinder, torus, lathe, sweep_tube, catmull_rom,
    frame_rect, uv_quad, uv_disc, grid_sheet, rounded_pillow,
    tex_mat, img_mat, glass_mat, quat_from_euler,
)
from pbr_textures import (
    OUT_ROOT as TEX_ROOT, fbm, height_to_normal, hex_rgb, lerp, smoothstep,
    save_pbr_set, _load_font, add_scratches,
)

ARCH_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\archive")
WAIT_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\waiting")
DOM_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\domestic")
PUZ_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\puzzle")


# ---------------------------------------------------------------------------
# New PBR textures & bespoke campaign artwork
# ---------------------------------------------------------------------------

def gen_campaign_textures():
    print("[CAMP-PBR] Generating Ch 02–06 PBR texture sets...")

    # 1. Institutional corridor looped carpet (1024)
    s = 1024
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32)
    loop = 0.5 + 0.5 * np.sin(xx * math.tau / 6.0) * np.cos(yy * math.tau / 6.0)
    n1 = fbm(s, s, 6, 5, 0.55, seed=6001)
    wear = smoothstep(0.45, 0.85, fbm(s, s, 3, 4, 0.5, seed=6002))
    alb = lerp(hex_rgb("#3f4c52")[None, None, :], hex_rgb("#525e61")[None, None, :], (n1 * 0.6 + wear * 0.25)[..., None])
    alb *= (0.86 + 0.18 * loop[..., None])
    save_pbr_set("carpet_corridor", alb, 0.4 + loop * 0.35 + n1 * 0.15,
                 np.clip(0.90 + (1.0 - loop) * 0.08, 0.80, 0.99), np.zeros((s, s), np.float32),
                 np.clip(0.75 + 0.22 * loop, 0.5, 1.0), normal_strength=2.2)

    # 2. Warm desaturated oak plank flooring (1024)
    planks = 6
    py = yy / s * planks
    row = np.floor(py).astype(np.int32)
    fy = py - row
    seam_h = 1.0 - smoothstep(0.012, 0.030, np.minimum(fy, 1.0 - fy))
    grain = fbm(s, s, 6, 5, 0.55, seed=6101, stretch_x=0.14)
    rings = 0.5 + 0.5 * np.sin((fy * 12.0 + grain * 4.5 + row * 1.7) * math.tau)
    r_rng = np.random.default_rng(6102)
    rtone = r_rng.normal(0.0, 0.045, planks).astype(np.float32)[row]
    alb = lerp(hex_rgb("#5a432f")[None, None, :], hex_rgb("#886949")[None, None, :], (rings * 0.62 + grain * 0.38)[..., None])
    alb += rtone[..., None]
    alb = lerp(alb, hex_rgb("#2e2218")[None, None, :], seam_h[..., None])
    save_pbr_set("wood_oak_floor", alb, 0.65 + rings * 0.12 - seam_h * 0.38,
                 np.clip(0.46 + (1.0 - rings) * 0.18 + seam_h * 0.42, 0.30, 0.96),
                 np.zeros((s, s), np.float32), np.clip(0.92 - seam_h * 0.48, 0.35, 1.0), normal_strength=2.2)

    # 3. Warm faded domestic wallpaper (1024)
    stripe = 0.5 + 0.5 * np.sin(xx * math.tau / 64.0)
    wn = fbm(s, s, 5, 5, 0.52, seed=6201)
    fine = fbm(s, s, 28, 3, 0.5, seed=6202)
    alb = lerp(hex_rgb("#a89a82")[None, None, :], hex_rgb("#96866e")[None, None, :], (stripe * 0.38 + wn * 0.38)[..., None])
    alb += (fine[..., None] - 0.5) * 0.03
    save_pbr_set("wallpaper_warm_faded", alb, 0.55 + stripe * 0.12 + fine * 0.08,
                 np.clip(0.84 + fine * 0.08, 0.72, 0.98), np.zeros((s, s), np.float32),
                 np.clip(0.88 + wn * 0.12, 0.68, 1.0), normal_strength=1.5)

    # 4. Warm muted sofa linen (1024)
    warp = 0.5 + 0.5 * np.sin(xx * math.tau / 7.0)
    weft = 0.5 + 0.5 * np.sin(yy * math.tau / 7.0)
    chk = ((np.floor(xx / 7.0).astype(np.int32) + np.floor(yy / 7.0).astype(np.int32)) & 1).astype(np.float32)
    wv = warp * chk + weft * (1.0 - chk)
    sn = fbm(s, s, 5, 4, 0.5, seed=6301)
    alb = hex_rgb("#7e7366")[None, None, :] * (0.82 + 0.24 * wv[..., None] + 0.10 * (sn[..., None] - 0.5))
    save_pbr_set("fabric_sofa_linen", alb, 0.4 + wv * 0.4 + sn * 0.15,
                 np.clip(0.88 + (1.0 - wv) * 0.08, 0.78, 0.99), np.zeros((s, s), np.float32),
                 np.clip(0.76 + 0.22 * wv, 0.50, 1.0), normal_strength=2.2)

    # 5. Archive olive-slate painted cabinet steel (1024)
    an = fbm(s, s, 6, 5, 0.55, seed=6401)
    sc = add_scratches(s, 70, seed=6402, length_range=(0.04, 0.18), strength=0.4)
    alb = hex_rgb("#4d5952")[None, None, :] * (0.86 + 0.20 * an[..., None])
    alb = lerp(alb, hex_rgb("#8e948f")[None, None, :], sc[..., None] * 0.45)
    save_pbr_set("archive_metal_olive", alb, 0.6 + an * 0.08 - sc * 0.18,
                 np.clip(0.46 + an * 0.18 + sc * 0.12, 0.30, 0.86),
                 np.clip(0.35 + sc * 0.50, 0.20, 0.88), np.clip(0.88 + an * 0.12 - sc * 0.15, 0.55, 1.0), normal_strength=1.8)

    # 6. Cream yellowed Formica countertop laminate (1024)
    fn = fbm(s, s, 5, 4, 0.5, seed=6501)
    alb = lerp(hex_rgb("#bdb5a0")[None, None, :], hex_rgb("#a69c84")[None, None, :], (fn * 0.55)[..., None])
    save_pbr_set("formica_cream", alb, 0.55 + fn * 0.05,
                 np.clip(0.36 + fn * 0.16, 0.24, 0.66), np.zeros((s, s), np.float32),
                 np.clip(0.92 + fn * 0.08, 0.78, 1.0), normal_strength=0.9)

    # 7. Woven living-room rug pattern (1024)
    rug = Image.new("RGB", (512, 512), (76, 86, 94))
    rd = ImageDraw.Draw(rug)
    rd.rectangle((22, 22, 490, 490), outline=(156, 134, 98), width=14)
    rd.rectangle((56, 56, 456, 456), outline=(116, 98, 76), width=8)
    for k in range(0, 512, 64):
        rd.polygon([(256, 96 + k // 2), (352, 256), (256, 416 - k // 2), (160, 256)], outline=(144, 136, 118))
    rug_arr = np.asarray(rug.resize((512, 512)), np.float32) / 255.0
    rw = fbm(512, 512, 32, 3, 0.6, seed=6601)
    rug_arr *= (0.78 + 0.30 * rw[..., None])
    save_pbr_set("rug_woven", rug_arr, 0.45 + rw * 0.45,
                 np.clip(0.92 + rw * 0.06, 0.82, 0.99), np.zeros((512, 512), np.float32),
                 np.clip(0.76 + rw * 0.22, 0.50, 1.0), normal_strength=2.4, tile=False)

    # Bespoke screens, vending facade, signage, photos, notes
    scr_dir = TEX_ROOT / "screens"
    scr_dir.mkdir(parents=True, exist_ok=True)
    sig_dir = TEX_ROOT / "signage"
    sig_dir.mkdir(parents=True, exist_ok=True)

    # CRT archive monitor screen
    im = Image.new("RGB", (512, 384), (10, 18, 22))
    dr = ImageDraw.Draw(im)
    for y in range(0, 384, 6):
        dr.line((0, y, 512, y), fill=(16, 30, 34), width=1)
    dr.rectangle((18, 18, 494, 366), outline=(78, 152, 160), width=3)
    dr.text((38, 38), "ARCHIVE LOG  //  WARD 04", fill=(122, 206, 212), font=_load_font(24, bold=True))
    dr.text((38, 92), "RECORD 01  ·  TAPE A  ·  18:42", fill=(158, 204, 204), font=_load_font(20))
    dr.text((38, 130), "RECORD 02  ·  TAPE B  ·  18:42", fill=(158, 204, 204), font=_load_font(20))
    dr.text((38, 168), "RECORD 03  ·  UNASSIGNED", fill=(216, 162, 92), font=_load_font(20))
    dr.text((38, 232), "SEQUENCE:  [1] PLATE  ->  [2] TAPE", fill=(138, 218, 210), font=_load_font(19, bold=True))
    dr.text((38, 266), "           ->  [3] DOOR RELAY", fill=(138, 218, 210), font=_load_font(19, bold=True))
    dr.line([(38 + i * 8, 336 + int(math.sin(i * 0.45) * 14)) for i in range(54)], fill=(96, 198, 204), width=3)
    im.save(scr_dir / "crt_archive.png")

    # CRT television static/memory screen (Ch 04)
    rng = np.random.default_rng(6701)
    tv = rng.uniform(0.18, 0.45, (256, 320, 3)).astype(np.float32)
    tv[..., 2] *= 1.18
    tv_im = Image.fromarray(np.clip(tv * 255, 0, 255).astype(np.uint8))
    td = ImageDraw.Draw(tv_im)
    td.rectangle((20, 96, 300, 158), fill=(18, 28, 34))
    td.text((160, 127), "VISITING HOURS ENDED", fill=(168, 214, 224), font=_load_font(20, bold=True), anchor="mm")
    tv_im.save(scr_dir / "crt_waiting_tv.png")

    # Vending machine lit front panel (no real brands)
    vm = Image.new("RGB", (512, 768), (44, 52, 56))
    vd = ImageDraw.Draw(vm)
    vd.rectangle((28, 28, 484, 560), fill=(26, 38, 42), outline=(120, 134, 138), width=6)
    colors = [(126, 156, 158), (156, 122, 86), (112, 132, 146), (138, 136, 118)]
    for row_i in range(4):
        sy = 78 + row_i * 116
        vd.rectangle((42, sy + 72, 470, sy + 88), fill=(86, 94, 96))
        for col_i in range(4):
            cx = 64 + col_i * 98
            vd.rectangle((cx, sy + 10, cx + 62, sy + 72), fill=colors[(row_i + col_i) % len(colors)], outline=(38, 44, 46), width=2)
    vd.rectangle((38, 608, 474, 728), fill=(18, 22, 24), outline=(92, 102, 104), width=4)
    vd.text((256, 668), "PUSH", fill=(138, 148, 150), font=_load_font(28, bold=True), anchor="mm")
    vm.save(sig_dir / "vending_front.png")

    # Corridor sign A & B (glitchable!)
    for fname, txt, sub, bg, fg in [
        ("sign_corridor_a.png", "WARD 04  ->  ARCHIVE", "EAST SERVICE WING", (34, 56, 58), (222, 232, 228)),
        ("sign_corridor_b.png", "KEEP WALKING  ->  BACK", "YOU WERE HERE", (56, 40, 32), (236, 198, 142)),
    ]:
        sg = Image.new("RGB", (512, 192), bg)
        sd = ImageDraw.Draw(sg)
        sd.rectangle((8, 8, 504, 184), outline=fg, width=5)
        sd.text((256, 78), txt, fill=fg, font=_load_font(30, bold=True), anchor="mm")
        sd.text((256, 134), sub, fill=fg, font=_load_font(20), anchor="mm")
        sg.save(sig_dir / fname)

    # Quiet memory photos A (empty chair by window) & B (two silhouettes by window!)
    for fname, two in [("photo_memory_a.png", False), ("photo_memory_b.png", True)]:
        ph = Image.new("RGB", (384, 512), (164, 168, 162))
        pd = ImageDraw.Draw(ph)
        # Warm window glow
        pd.rectangle((70, 56, 314, 330), fill=(216, 206, 182), outline=(92, 86, 76), width=8)
        pd.line((192, 56, 192, 330), fill=(92, 86, 76), width=6)
        pd.line((70, 190, 314, 190), fill=(92, 86, 76), width=6)
        # Floor & muted silhouettes
        pd.rectangle((0, 330, 384, 512), fill=(104, 94, 82))
        pd.ellipse((116, 250, 164, 300), fill=(62, 58, 54))
        pd.polygon([(94, 420), (112, 300), (168, 300), (186, 420)], fill=(58, 56, 54))
        if two:
            pd.ellipse((220, 258, 264, 302), fill=(72, 80, 86))
            pd.polygon([(200, 420), (216, 304), (268, 304), (284, 420)], fill=(68, 76, 82))
        ph.save(sig_dir / fname)

    # Book spine atlas (varied desaturated covers)
    bk = Image.new("RGB", (512, 256), (92, 82, 72))
    bd = ImageDraw.Draw(bk)
    spines = [(78, 88, 92), (118, 98, 76), (88, 72, 66), (72, 92, 84), (108, 102, 88), (64, 70, 78)]
    x = 0
    for i in range(14):
        w = 34 + (i % 3) * 4
        bd.rectangle((x, 12, x + w - 2, 248), fill=spines[i % len(spines)], outline=(38, 34, 32), width=2)
        bd.line((x + 6, 48, x + w - 8, 48), fill=(190, 182, 162), width=3)
        bd.line((x + 6, 208, x + w - 8, 208), fill=(190, 182, 162), width=3)
        x += w
        if x > 512:
            break
    bk.save(sig_dir / "book_spines.png")

    # Plant leaf alpha sprite (256x256 RGBA)
    lf = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lf)
    ld.polygon([(128, 246), (70, 165), (56, 88), (128, 10), (200, 88), (186, 165)], fill=(74, 96, 72, 255))
    ld.line((128, 240, 128, 24), fill=(98, 118, 88, 255), width=4)
    for vy in (75, 115, 155, 195):
        ld.line((128, vy, 82, vy - 24), fill=(90, 110, 82, 255), width=2)
        ld.line((128, vy, 174, vy - 24), fill=(90, 110, 82, 255), width=2)
    lf.save(sig_dir / "plant_leaf.png")


# ---------------------------------------------------------------------------
# Archive Models (Ch 03)
# ---------------------------------------------------------------------------

def build_archive_models():
    olive = tex_mat("archive_metal_olive", "arch_olive_steel")
    ss = tex_mat("stainless_steel", "arch_steel")
    wood = tex_mat("wood_laminate", "arch_desk_wood")
    plastic = tex_mat("old_plastic", "arch_beige_plastic")
    rubber = tex_mat("rubber_matte", "arch_rubber")
    crt_scr = img_mat("screens/crt_archive.png", "arch_crt_screen", roughness=0.22, emissive_tint=(0.68, 0.85, 0.88))
    brass = tex_mat("brushed_aluminium", "arch_brass", tint=(0.82, 0.68, 0.44, 1.0))
    bulb = PBRMaterial("arch_lamp_bulb", base_color_factor=(1.0, 0.86, 0.62, 1.0), emissive_factor=(1.0, 0.72, 0.36), roughness_factor=0.2)

    # 1. Filing cabinet (4 drawers)
    nd = SceneNode("Filing_Cabinet_Root")
    W, H, D = 0.50, 1.34, 0.64
    nd.mesh_parts.append((beveled_box(W, H, D, bevel=0.008).translate(0, H * 0.5, 0), olive))
    for i in range(4):
        dy = 0.19 + i * 0.31
        nd.mesh_parts.append((beveled_box(W - 0.05, 0.27, 0.022, bevel=0.004).translate(0, dy, D * 0.5 + 0.010), olive))
        nd.mesh_parts.append((beveled_box(0.14, 0.020, 0.028, bevel=0.004).translate(0, dy + 0.03, D * 0.5 + 0.028), ss))
        nd.mesh_parts.append((frame_rect(0.10, 0.045, 0.008, 0.010, bevel=0.002).translate(0, dy + 0.08, D * 0.5 + 0.024), ss))
    nd.mesh_parts.append((cylinder(0.012, 0.012, 0.018, 12).rotate_euler(rx=math.pi * 0.5).translate(0.18, H - 0.07, D * 0.5 + 0.010), ss))
    b = GLBBuilder("filing-cabinet"); b.add_node(nd); print("[ARCH]", b.export(ARCH_DIR / "filing-cabinet.glb", ground_y=True))

    # 2. Archive desk
    nd = SceneNode("Archive_Desk_Root")
    nd.mesh_parts.append((beveled_box(1.52, 0.042, 0.78, bevel=0.006, uv_scale=1.0).translate(0, 0.75, 0), wood))
    nd.mesh_parts.append((beveled_box(0.42, 0.68, 0.68, bevel=0.006).translate(0.50, 0.37, -0.02), olive))
    for dy in (0.20, 0.42, 0.62):
        nd.mesh_parts.append((beveled_box(0.36, 0.16, 0.02, bevel=0.003).translate(0.50, dy, 0.325), olive))
        nd.mesh_parts.append((beveled_box(0.12, 0.016, 0.022, bevel=0.003).translate(0.50, dy, 0.34), ss))
    for sz in (-0.32, 0.32):
        nd.mesh_parts.append((beveled_box(0.045, 0.72, 0.045, bevel=0.004).translate(-0.68, 0.36, sz), olive))
    nd.mesh_parts.append((beveled_box(1.12, 0.46, 0.024, bevel=0.003).translate(-0.14, 0.48, -0.32), olive))
    b = GLBBuilder("archive-desk"); b.add_node(nd); print("[ARCH]", b.export(ARCH_DIR / "archive-desk.glb", ground_y=True))

    # 3. Office swivel chair
    nd = SceneNode("Office_Chair_Root")
    vinyl = tex_mat("vinyl_slate", "arch_chair_vinyl")
    for i in range(5):
        a = i / 5.0 * math.tau
        ca, sa = math.cos(a), math.sin(a)
        nd.mesh_parts.append((sweep_tube([(0, 0.10, 0), (ca * 0.28, 0.06, sa * 0.28)], 0.016, segs=8, cap=True), ss))
        nd.mesh_parts.append((cylinder(0.022, 0.022, 0.024, 10).rotate_euler(ry=a).translate(ca * 0.28, 0.026, sa * 0.28), rubber))
    nd.mesh_parts.append((cylinder(0.028, 0.032, 0.36, 14).translate(0, 0.28, 0), rubber))
    nd.mesh_parts.append((beveled_box(0.48, 0.075, 0.46, bevel=0.022).translate(0, 0.48, 0.02), vinyl))
    nd.mesh_parts.append((beveled_box(0.04, 0.38, 0.022, bevel=0.005).rotate_euler(rx=-0.16).translate(0, 0.65, -0.22), ss))
    nd.mesh_parts.append((beveled_box(0.44, 0.36, 0.070, bevel=0.020).rotate_euler(rx=-0.12).translate(0, 0.78, -0.22), vinyl))
    b = GLBBuilder("office-chair"); b.add_node(nd); print("[ARCH]", b.export(ARCH_DIR / "office-chair.glb", ground_y=True))

    # 4. CRT monitor
    nd = SceneNode("CRT_Monitor_Root")
    nd.mesh_parts.append((beveled_box(0.28, 0.04, 0.26, bevel=0.008).translate(0, 0.02, -0.02), plastic))
    nd.mesh_parts.append((cylinder(0.055, 0.065, 0.05, 16).translate(0, 0.055, -0.02), plastic))
    nd.mesh_parts.append((beveled_box(0.46, 0.38, 0.26, bevel=0.018).translate(0, 0.27, 0.04), plastic))
    nd.mesh_parts.append((beveled_box(0.32, 0.28, 0.24, bevel=0.016).translate(0, 0.28, -0.18), plastic))
    nd.mesh_parts.append((frame_rect(0.42, 0.32, 0.032, 0.028, bevel=0.006).translate(0, 0.28, 0.168), rubber))
    nd.mesh_parts.append((uv_quad(0.36, 0.26).translate(0, 0.28, 0.172), crt_scr))
    for kx in (0.14, 0.18):
        nd.mesh_parts.append((cylinder(0.010, 0.010, 0.014, 10).rotate_euler(rx=math.pi * 0.5).translate(kx, 0.105, 0.176), ss))
    b = GLBBuilder("crt-monitor"); b.add_node(nd); print("[ARCH]", b.export(ARCH_DIR / "crt-monitor.glb", ground_y=True))

    # 5. Old desktop computer + keyboard
    nd = SceneNode("Old_Computer_Root")
    nd.mesh_parts.append((beveled_box(0.44, 0.14, 0.40, bevel=0.010).translate(0, 0.07, 0), plastic))
    nd.mesh_parts.append((beveled_box(0.14, 0.018, 0.016, bevel=0.002).translate(0.10, 0.09, 0.202), rubber))
    nd.mesh_parts.append((beveled_box(0.46, 0.032, 0.16, bevel=0.006).rotate_euler(rx=0.08).translate(0, 0.022, 0.32), plastic))
    for r in range(3):
        nd.mesh_parts.append((beveled_box(0.38, 0.012, 0.024, bevel=0.002).rotate_euler(rx=0.08).translate(0, 0.040 - r * 0.003, 0.28 + r * 0.034), rubber))
    b = GLBBuilder("old-computer"); b.add_node(nd); print("[ARCH]", b.export(ARCH_DIR / "old-computer.glb", ground_y=True))

    # 6. Reel-to-reel tape recorder (animated reels!)
    root = SceneNode("Tape_Recorder_Root")
    root.mesh_parts.append((beveled_box(0.44, 0.13, 0.34, bevel=0.010).translate(0, 0.065, 0), olive))
    root.mesh_parts.append((beveled_box(0.40, 0.02, 0.30, bevel=0.004).translate(0, 0.135, 0), ss))
    for sx, name in [(-0.11, "Reel_L"), (0.11, "Reel_R")]:
        rl = SceneNode(name, translation=(sx, 0.162, -0.02))
        rl.mesh_parts.append((cylinder(0.085, 0.085, 0.020, 24), ss))
        rl.mesh_parts.append((cylinder(0.062, 0.062, 0.024, 24), rubber))
        rl.mesh_parts.append((cylinder(0.016, 0.016, 0.032, 12), ss))
        root.children.append(rl)
    for bx in (-0.12, -0.06, 0.0, 0.06, 0.12):
        root.mesh_parts.append((beveled_box(0.028, 0.020, 0.032, bevel=0.003).translate(bx, 0.150, 0.11), plastic))
    b = GLBBuilder("tape-recorder")
    b.add_node(root)
    b.add_animation(AnimClip("Spin", [
        AnimTrack("Reel_L", "rotation", [0.0, 2.0, 4.0], [quat_from_euler(0, 0, 0), quat_from_euler(0, math.pi, 0), quat_from_euler(0, math.tau, 0)]),
        AnimTrack("Reel_R", "rotation", [0.0, 2.0, 4.0], [quat_from_euler(0, 0, 0), quat_from_euler(0, math.pi, 0), quat_from_euler(0, math.tau, 0)]),
    ]))
    print("[ARCH]", b.export(ARCH_DIR / "tape-recorder.glb", ground_y=True))

    # 7. Architect desk lamp
    nd = SceneNode("Desk_Lamp_Root")
    nd.mesh_parts.append((cylinder(0.09, 0.10, 0.025, 22).translate(0, 0.0125, 0), olive))
    arm = catmull_rom([(0, 0.025, 0), (-0.08, 0.24, -0.04), (0.04, 0.44, 0.06), (0.14, 0.40, 0.10)], 6)
    nd.mesh_parts.append((sweep_tube(arm, 0.008, segs=10), brass))
    shade = lathe([(0.018, 0.0), (0.04, 0.02), (0.095, 0.10), (0.090, 0.10)], segs=20)
    shade.rotate_euler(rx=0.45, rz=math.pi + 0.35).translate(0.14, 0.42, 0.10)
    nd.mesh_parts.append((shade, olive))
    nd.mesh_parts.append((cylinder(0.024, 0.024, 0.036, 14).translate(0.15, 0.36, 0.11), bulb))
    b = GLBBuilder("desk-lamp"); b.add_node(nd); print("[ARCH]", b.export(ARCH_DIR / "desk-lamp.glb", ground_y=True))

    # 8. Photo frame pair (memory A/B swappable!)
    for suffix, img_rel in [("a", "signage/photo_memory_a.png"), ("b", "signage/photo_memory_b.png")]:
        nd = SceneNode(f"Photo_Frame_{suffix.upper()}")
        nd.mesh_parts.append((frame_rect(0.24, 0.30, 0.022, 0.022, bevel=0.004).rotate_euler(rx=-0.18).translate(0, 0.15, 0), wood))
        nd.mesh_parts.append((uv_quad(0.20, 0.26).rotate_euler(rx=-0.18).translate(0, 0.15, 0.008), img_mat(img_rel, f"photo_tex_{suffix}", roughness=0.52)))
        nd.mesh_parts.append((beveled_box(0.035, 0.18, 0.012, bevel=0.002).rotate_euler(rx=0.35).translate(0, 0.09, -0.055), wood))
        b = GLBBuilder(f"photo-frame-{suffix}"); b.add_node(nd); print("[ARCH]", b.export(ARCH_DIR / f"photo-frame-{suffix}.glb", ground_y=True))


# ---------------------------------------------------------------------------
# Waiting Room Models (Ch 04)
# ---------------------------------------------------------------------------

def build_waiting_models():
    formica = tex_mat("formica_cream", "wait_formica")
    wood = tex_mat("wood_laminate", "wait_wood")
    steel = tex_mat("painted_metal_grey", "wait_steel")
    ss = tex_mat("stainless_steel", "wait_ss")
    glass = tex_mat("frosted_glass", "wait_frosted", tint=(0.76, 0.86, 0.88, 0.44), alpha_mode="BLEND")
    jug = glass_mat("wait_water_jug", (0.58, 0.78, 0.88, 0.56), roughness=0.14)
    vend = img_mat("signage/vending_front.png", "wait_vending_face", roughness=0.30, emissive_tint=(0.45, 0.52, 0.54))
    tv_scr = img_mat("screens/crt_waiting_tv.png", "wait_tv_screen", roughness=0.22, emissive_tint=(0.72, 0.80, 0.86))
    leaf = img_mat("signage/plant_leaf.png", "wait_leaf", roughness=0.68, alpha_mode="MASK", double_sided=True)
    rubber = tex_mat("rubber_matte", "wait_rubber")

    # 1. Reception desk
    nd = SceneNode("Reception_Desk_Root")
    nd.mesh_parts.append((beveled_box(2.40, 0.82, 0.76, bevel=0.010, uv_scale=0.8).translate(0, 0.41, 0), wood))
    nd.mesh_parts.append((beveled_box(2.48, 0.045, 0.82, bevel=0.008, uv_scale=0.9).translate(0, 0.84, 0), formica))
    nd.mesh_parts.append((beveled_box(2.40, 0.34, 0.32, bevel=0.008).translate(0, 1.03, 0.22), formica))
    nd.mesh_parts.append((frame_rect(1.90, 0.58, 0.04, 0.045, bevel=0.004).translate(0, 1.48, 0.24), ss))
    nd.mesh_parts.append((plain_box(1.82, 0.50, 0.016).translate(0, 1.48, 0.24), glass))
    b = GLBBuilder("reception-desk"); b.add_node(nd); print("[WAIT]", b.export(WAIT_DIR / "reception-desk.glb", ground_y=True))

    # 2. Vending machine
    nd = SceneNode("Vending_Machine_Root")
    nd.mesh_parts.append((beveled_box(1.02, 1.92, 0.78, bevel=0.016).translate(0, 0.96, 0), steel))
    nd.mesh_parts.append((uv_quad(0.92, 1.78).translate(0, 0.98, 0.394), vend))
    nd.mesh_parts.append((beveled_box(0.14, 0.04, 0.03, bevel=0.004).translate(0.36, 1.24, 0.40), ss))
    b = GLBBuilder("vending-machine"); b.add_node(nd); print("[WAIT]", b.export(WAIT_DIR / "vending-machine.glb", ground_y=True))

    # 3. Water dispenser
    nd = SceneNode("Water_Dispenser_Root")
    nd.mesh_parts.append((beveled_box(0.34, 0.96, 0.36, bevel=0.014).translate(0, 0.48, 0), formica))
    nd.mesh_parts.append((beveled_box(0.28, 0.03, 0.14, bevel=0.004).translate(0, 0.70, 0.17), rubber))
    nd.mesh_parts.append((cylinder(0.012, 0.010, 0.05, 10).rotate_euler(rx=math.pi * 0.5).translate(-0.06, 0.84, 0.18), ss))
    nd.mesh_parts.append((cylinder(0.012, 0.010, 0.05, 10).rotate_euler(rx=math.pi * 0.5).translate(0.06, 0.84, 0.18), steel))
    bottle = lathe([(0.002, 0.96), (0.06, 0.96), (0.06, 1.02), (0.14, 1.08), (0.14, 1.38), (0.09, 1.44), (0.002, 1.44)], 22)
    nd.mesh_parts.append((bottle, jug))
    b = GLBBuilder("water-dispenser"); b.add_node(nd); print("[WAIT]", b.export(WAIT_DIR / "water-dispenser.glb", ground_y=True))

    # 4. Indoor plant in ceramic pot
    nd = SceneNode("Indoor_Plant_Root")
    pot = lathe([(0.002, 0.0), (0.14, 0.0), (0.19, 0.34), (0.20, 0.38), (0.17, 0.38), (0.15, 0.30), (0.002, 0.30)], 20)
    nd.mesh_parts.append((pot, tex_mat("concrete_aged", "wait_pot_ceramic")))
    nd.mesh_parts.append((cylinder(0.165, 0.165, 0.02, 16).translate(0, 0.32, 0), tex_mat("corkboard", "wait_soil", tint=(0.38, 0.30, 0.22, 1.0))))
    for i in range(9):
        a = i / 9.0 * math.tau
        tilt = 0.25 + (i % 3) * 0.22
        h_stem = 0.52 + (i % 3) * 0.22
        ca, sa = math.cos(a), math.sin(a)
        stem = catmull_rom([(0, 0.32, 0), (ca * 0.08, 0.32 + h_stem * 0.5, sa * 0.08), (ca * (0.16 + 0.08 * tilt), 0.32 + h_stem, sa * (0.16 + 0.08 * tilt))], 4)
        nd.mesh_parts.append((sweep_tube(stem, 0.008, segs=6), tex_mat("wood_laminate", "wait_stem", tint=(0.45, 0.42, 0.32, 1.0))))
        q = uv_quad(0.24, 0.32).rotate_euler(rx=-0.65 - tilt * 0.4, ry=a + math.pi * 0.5).translate(ca * (0.20 + 0.08 * tilt), 0.32 + h_stem + 0.06, sa * (0.20 + 0.08 * tilt))
        nd.mesh_parts.append((q, leaf))
    b = GLBBuilder("indoor-plant"); b.add_node(nd); print("[WAIT]", b.export(WAIT_DIR / "indoor-plant.glb", ground_y=True))

    # 5. Old CRT television on wall mount stand
    nd = SceneNode("Old_TV_Root")
    nd.mesh_parts.append((beveled_box(0.76, 0.56, 0.48, bevel=0.022).translate(0, 0.28, 0), rubber))
    nd.mesh_parts.append((frame_rect(0.66, 0.46, 0.04, 0.03, bevel=0.006).translate(0, 0.29, 0.235), steel))
    nd.mesh_parts.append((uv_quad(0.58, 0.38).translate(0, 0.29, 0.244), tv_scr))
    b = GLBBuilder("old-television"); b.add_node(nd); print("[WAIT]", b.export(WAIT_DIR / "old-television.glb", ground_y=True))

    # 6. Magazine side table
    nd = SceneNode("Magazine_Table_Root")
    nd.mesh_parts.append((beveled_box(0.92, 0.036, 0.56, bevel=0.008).translate(0, 0.46, 0), wood))
    for sx in (-0.39, 0.39):
        for sz in (-0.21, 0.21):
            nd.mesh_parts.append((cylinder(0.018, 0.015, 0.45, 10).translate(sx, 0.225, sz), steel))
    for mx, mz, ry in [(-0.18, -0.05, 0.22), (0.04, 0.08, -0.35), (0.22, -0.06, 0.12)]:
        nd.mesh_parts.append((beveled_box(0.21, 0.012, 0.28, bevel=0.002).rotate_euler(ry=ry).translate(mx, 0.486, mz), img_mat("signage/patient_chart.png", "wait_mag", roughness=0.55)))
    b = GLBBuilder("magazine-table"); b.add_node(nd); print("[WAIT]", b.export(WAIT_DIR / "magazine-table.glb", ground_y=True))


# ---------------------------------------------------------------------------
# Domestic / Familiar Place Models (Ch 05)
# ---------------------------------------------------------------------------

def build_domestic_models():
    oak = tex_mat("wood_oak_floor", "dom_oak_wood")
    linen = tex_mat("fabric_sofa_linen", "dom_sofa_linen")
    blanket = tex_mat("fabric_blanket_slate", "dom_duvet_slate", double_sided=True)
    cream_fab = tex_mat("fabric_linen_aged", "dom_cream_linen", double_sided=True)
    formica = tex_mat("formica_cream", "dom_kitchen_cream")
    ss = tex_mat("stainless_steel", "dom_steel")
    brass = tex_mat("brushed_aluminium", "dom_brass", tint=(0.82, 0.68, 0.44, 1.0))
    shade_m = PBRMaterial("dom_lamp_shade", base_color_factor=(0.94, 0.86, 0.72, 1.0), emissive_factor=(0.68, 0.50, 0.28), roughness_factor=0.88, double_sided=True)
    books_m = img_mat("signage/book_spines.png", "dom_book_spines", roughness=0.82)
    rug_m = tex_mat("rug_woven", "dom_woven_rug", double_sided=True)

    # 1. Plush 3-cushion sofa
    nd = SceneNode("Sofa_Root")
    for sx in (-0.98, 0.98):
        for sz in (-0.36, 0.36):
            nd.mesh_parts.append((cylinder(0.026, 0.020, 0.14, 10).translate(sx, 0.07, sz), oak))
    nd.mesh_parts.append((beveled_box(2.14, 0.22, 0.88, bevel=0.032).translate(0, 0.24, 0), linen))
    nd.mesh_parts.append((beveled_box(2.14, 0.56, 0.20, bevel=0.045).translate(0, 0.62, -0.34), linen))
    for sx in (-0.98, 0.98):
        nd.mesh_parts.append((beveled_box(0.20, 0.42, 0.88, bevel=0.045).translate(sx, 0.52, 0), linen))
    for cx in (-0.60, 0.0, 0.60):
        nd.mesh_parts.append((beveled_box(0.58, 0.14, 0.66, bevel=0.042).translate(cx, 0.40, 0.08), linen))
        nd.mesh_parts.append((beveled_box(0.58, 0.44, 0.16, bevel=0.045).rotate_euler(rx=-0.16).translate(cx, 0.66, -0.20), linen))
    b = GLBBuilder("sofa"); b.add_node(nd); print("[DOM]", b.export(DOM_DIR / "sofa.glb", ground_y=True))

    # 2. Coffee table
    nd = SceneNode("Coffee_Table_Root")
    nd.mesh_parts.append((beveled_box(1.18, 0.045, 0.64, bevel=0.010, uv_scale=1.1).translate(0, 0.44, 0), oak))
    nd.mesh_parts.append((beveled_box(1.00, 0.028, 0.48, bevel=0.006).translate(0, 0.18, 0), oak))
    for sx in (-0.50, 0.50):
        for sz in (-0.24, 0.24):
            nd.mesh_parts.append((beveled_box(0.055, 0.42, 0.055, bevel=0.006).translate(sx, 0.21, sz), oak))
    b = GLBBuilder("coffee-table"); b.add_node(nd); print("[DOM]", b.export(DOM_DIR / "coffee-table.glb", ground_y=True))

    # 3. Dining table
    nd = SceneNode("Dining_Table_Root")
    nd.mesh_parts.append((beveled_box(1.76, 0.050, 0.94, bevel=0.010, uv_scale=0.9).translate(0, 0.76, 0), oak))
    nd.mesh_parts.append((beveled_box(1.54, 0.09, 0.76, bevel=0.006).translate(0, 0.70, 0), oak))
    for sx in (-0.74, 0.74):
        for sz in (-0.36, 0.36):
            nd.mesh_parts.append((beveled_box(0.068, 0.74, 0.068, bevel=0.008).translate(sx, 0.37, sz), oak))
    b = GLBBuilder("dining-table"); b.add_node(nd); print("[DOM]", b.export(DOM_DIR / "dining-table.glb", ground_y=True))

    # 4. Domestic chair
    nd = SceneNode("Domestic_Chair_Root")
    for sx in (-0.19, 0.19):
        nd.mesh_parts.append((beveled_box(0.036, 0.44, 0.036, bevel=0.005).translate(sx, 0.22, 0.18), oak))
        nd.mesh_parts.append((beveled_box(0.036, 0.92, 0.036, bevel=0.005).translate(sx, 0.46, -0.19), oak))
    nd.mesh_parts.append((beveled_box(0.44, 0.045, 0.44, bevel=0.012).translate(0, 0.46, 0), cream_fab))
    for by in (0.64, 0.78, 0.89):
        nd.mesh_parts.append((beveled_box(0.38, 0.048, 0.022, bevel=0.005).translate(0, by, -0.19), oak))
    b = GLBBuilder("domestic-chair"); b.add_node(nd); print("[DOM]", b.export(DOM_DIR / "domestic-chair.glb", ground_y=True))

    # 5. Wooden bookshelf with books
    nd = SceneNode("Bookshelf_Root")
    W, H, D = 1.12, 1.96, 0.34
    for sx in (-1, 1):
        nd.mesh_parts.append((beveled_box(0.036, H, D, bevel=0.004).translate(sx * (W * 0.5 - 0.018), H * 0.5, 0), oak))
    nd.mesh_parts.append((beveled_box(W, H, 0.024, bevel=0.003).translate(0, H * 0.5, -D * 0.5 + 0.012), oak))
    for sy in (0.08, 0.48, 0.88, 1.28, 1.66, 1.94):
        nd.mesh_parts.append((beveled_box(W - 0.04, 0.032, D - 0.02, bevel=0.003).translate(0, sy, 0), oak))
    for sy in (0.50, 0.90, 1.30):
        nd.mesh_parts.append((beveled_box(W - 0.14, 0.24, 0.20, bevel=0.004).translate(0, sy + 0.12, -0.02), books_m))
    b = GLBBuilder("bookshelf"); b.add_node(nd); print("[DOM]", b.export(DOM_DIR / "bookshelf.glb", ground_y=True))

    # 6. Standing warm floor lamp
    nd = SceneNode("Floor_Lamp_Root")
    nd.mesh_parts.append((cylinder(0.16, 0.18, 0.032, 24).translate(0, 0.016, 0), brass))
    nd.mesh_parts.append((cylinder(0.014, 0.016, 1.46, 14).translate(0, 0.76, 0), brass))
    shade = lathe([(0.16, 1.40), (0.24, 1.40), (0.17, 1.68), (0.15, 1.68)], 24)
    nd.mesh_parts.append((shade, shade_m))
    b = GLBBuilder("floor-lamp"); b.add_node(nd); print("[DOM]", b.export(DOM_DIR / "floor-lamp.glb", ground_y=True))

    # 7. Domestic double bed
    nd = SceneNode("Domestic_Bed_Root")
    nd.mesh_parts.append((beveled_box(1.66, 0.28, 2.08, bevel=0.012).translate(0, 0.26, 0), oak))
    nd.mesh_parts.append((beveled_box(1.72, 0.96, 0.08, bevel=0.014).translate(0, 0.56, -1.02), oak))
    nd.mesh_parts.append((beveled_box(1.56, 0.24, 1.98, bevel=0.048).translate(0, 0.48, 0.02), cream_fab))
    nd.mesh_parts.append((beveled_box(1.58, 0.14, 1.38, bevel=0.048).translate(0, 0.56, 0.30), blanket))
    for px in (-0.38, 0.38):
        nd.mesh_parts.append((rounded_pillow(0.62, 0.18, 0.40, 14, 10).translate(px, 0.64, -0.66), cream_fab))
    b = GLBBuilder("domestic-bed"); b.add_node(nd); print("[DOM]", b.export(DOM_DIR / "domestic-bed.glb", ground_y=True))

    # 8. Kitchen counter unit with sink & gooseneck faucet
    nd = SceneNode("Kitchen_Counter_Root")
    nd.mesh_parts.append((beveled_box(1.88, 0.88, 0.64, bevel=0.008).translate(0, 0.44, 0), formica))
    nd.mesh_parts.append((beveled_box(1.94, 0.045, 0.68, bevel=0.008).translate(0, 0.90, 0), oak))
    for sx in (-0.60, 0.0, 0.60):
        nd.mesh_parts.append((beveled_box(0.56, 0.64, 0.022, bevel=0.004).translate(sx, 0.44, 0.325), formica))
        nd.mesh_parts.append((beveled_box(0.018, 0.12, 0.026, bevel=0.003).translate(sx + 0.18, 0.62, 0.345), brass))
    nd.mesh_parts.append((frame_rect(0.56, 0.42, 0.035, 0.025, bevel=0.004).rotate_euler(rx=math.pi * 0.5).translate(-0.28, 0.925, 0.02), ss))
    faucet = catmull_rom([(-0.28, 0.92, -0.22), (-0.28, 1.18, -0.20), (-0.28, 1.22, -0.06), (-0.28, 1.12, -0.02)], 6)
    nd.mesh_parts.append((sweep_tube(faucet, 0.014, segs=10), ss))
    b = GLBBuilder("kitchen-counter"); b.add_node(nd); print("[DOM]", b.export(DOM_DIR / "kitchen-counter.glb", ground_y=True))

    # 9. Woven living-room rug
    nd = SceneNode("Woven_Rug_Root")
    nd.mesh_parts.append((beveled_box(2.85, 0.014, 2.05, bevel=0.004, uv_scale=0.35).translate(0, 0.007, 0), rug_m))
    b = GLBBuilder("woven-rug"); b.add_node(nd); print("[DOM]", b.export(DOM_DIR / "woven-rug.glb", ground_y=True))


# ---------------------------------------------------------------------------
# Reusable Campaign Puzzle Hardware (Ch 02–06)
# ---------------------------------------------------------------------------

def build_campaign_puzzle_models():
    steel = tex_mat("painted_metal_grey", "pz_steel")
    ss = tex_mat("stainless_steel", "pz_ss")
    brass = tex_mat("brushed_aluminium", "pz_brass", tint=(0.82, 0.72, 0.48, 1.0))
    led = PBRMaterial("pz_halo_led", base_color_factor=(0.90, 0.58, 0.24, 1.0), emissive_factor=(0.92, 0.52, 0.16), roughness_factor=0.22)
    mem_led = PBRMaterial("pz_memory_ring", base_color_factor=(0.48, 0.80, 0.90, 0.9), emissive_factor=(0.38, 0.76, 0.88), roughness_factor=0.2, alpha_mode="BLEND")

    # 1. Hold switch pedestal (lever rotates when Echo or player holds/activates)
    root = SceneNode("Hold_Switch_Root")
    root.mesh_parts.append((beveled_box(0.42, 0.06, 0.42, bevel=0.010).translate(0, 0.03, 0), steel))
    root.mesh_parts.append((cylinder(0.055, 0.072, 0.96, 16).translate(0, 0.52, 0), steel))
    root.mesh_parts.append((beveled_box(0.32, 0.28, 0.22, bevel=0.010).translate(0, 1.06, 0), ss))
    halo = SceneNode("Switch_LED", translation=(0, 1.21, 0))
    halo.mesh_parts.append((torus(0.11, 0.016, 22, 10).rotate_euler(rx=math.pi * 0.5), led))
    root.children.append(halo)
    lever = SceneNode("Switch_Lever", translation=(0, 1.08, 0.11))
    lever.mesh_parts.append((cylinder(0.014, 0.014, 0.22, 10).rotate_euler(rx=0.45).translate(0, 0.08, 0.05), brass))
    lever.mesh_parts.append((cylinder(0.026, 0.026, 0.04, 12).rotate_euler(rz=math.pi * 0.5).translate(0, 0.18, 0.10), led))
    root.children.append(lever)
    b = GLBBuilder("hold-switch")
    b.add_node(root)
    b.add_animation(AnimClip("Idle", [AnimTrack("Switch_Lever", "rotation", [0.0, 1.0], [quat_from_euler(0, 0, 0), quat_from_euler(0, 0, 0)])]))
    b.add_animation(AnimClip("Activate", [AnimTrack("Switch_Lever", "rotation", [0.0, 0.35], [quat_from_euler(0, 0, 0), quat_from_euler(0.95, 0, 0)])]))
    print("[PUZZLE]", b.export(PUZ_DIR / "hold-switch.glb", ground_y=True))

    # 2. Memory Anchor (subtle luminous floor ring for Ch 05/06 remembered positions)
    nd = SceneNode("Memory_Anchor_Root")
    nd.mesh_parts.append((cylinder(0.56, 0.62, 0.032, 32).translate(0, 0.016, 0), steel))
    nd.mesh_parts.append((torus(0.52, 0.018, 36, 10).rotate_euler(rx=math.pi * 0.5).translate(0, 0.042, 0), mem_led))
    nd.mesh_parts.append((torus(0.32, 0.008, 28, 8).rotate_euler(rx=math.pi * 0.5).translate(0, 0.038, 0), brass))
    b = GLBBuilder("memory-anchor"); b.add_node(nd); print("[PUZZLE]", b.export(PUZ_DIR / "memory-anchor.glb", ground_y=True))


def build_all():
    gen_campaign_textures()
    build_archive_models()
    build_waiting_models()
    build_domestic_models()
    build_campaign_puzzle_models()
    print("[DONE] Campaign Ch 02–06 assets generated.")


if __name__ == "__main__":
    build_all()
