"""
Echoes of Us — Character Pipeline.

Upgrades the CC BY 4.0 rigged everyday-clothing character (`base_man_in_hoodie.glb`)
into production-ready local assets:
  1. public/assets/models/characters/player-character.glb
     - Upgraded 1K/2K PBR textures (cotton fleece hoodie, joggers, skin pores,
       hair strands, scuffed sneakers, face roughness/normal).
     - Full 17-bone humanoid rig with 8 animation clips:
       Idle, Walk, Run, TurnLeft, TurnRight, LookAround, Interact, Crouch.
  2. public/assets/models/characters/echo-character.glb
     - Identical proportions, topology, rig, and 8 animation clips.
     - Semi-transparent spectral blue-grey base PBR material with subtle glow
       (paired at runtime with custom GLSL Fresnel/shimmer shader).
  3. public/assets/models/characters/player-fp-arms.glb
     - Matching first-person hoodie forearms & hands extracted directly from
       the character mesh in camera-ready viewmodel space with Idle, Walk, Interact.
"""

from __future__ import annotations

import copy
import io
import json
import math
import struct
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageFilter

import sys
sys.path.insert(0, str(Path(__file__).parent))
from glb_builder import (
    GLBBuilder, PBRMaterial, SceneNode, TriMesh, AnimClip, AnimTrack,
    quat_from_euler, validate_glb,
)
from pbr_textures import fbm, height_to_normal, hex_rgb, lerp, smoothstep, add_scratches

BASE_GLB = Path(r"d:\Echoes-Of-Us\scripts\asset_pipeline\base_man_in_hoodie.glb")
OUT_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\characters")
TEX_OUT = Path(r"d:\Echoes-Of-Us\public\assets\textures\character")


def load_glb(path: Path) -> Tuple[dict, bytearray]:
    raw = path.read_bytes()
    magic, ver, length = struct.unpack_from("<4sII", raw, 0)
    assert magic == b"glTF" and ver == 2 and length == len(raw)
    clen, _ = struct.unpack_from("<II", raw, 12)
    j = json.loads(raw[20:20 + clen].decode("utf-8"))
    blen, _ = struct.unpack_from("<II", raw, 20 + clen)
    blob = bytearray(raw[28 + clen:28 + clen + blen])
    return j, blob


def save_glb(j: dict, blob: bytearray, out_path: Path) -> dict:
    while len(blob) % 4 != 0:
        blob.extend(b"\x00")
    j["buffers"][0]["byteLength"] = len(blob)
    jbytes = json.dumps(j, separators=(",", ":")).encode("utf-8")
    while len(jbytes) % 4 != 0:
        jbytes += b" "
    total = 12 + 8 + len(jbytes) + 8 + len(blob)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<II", len(jbytes), 0x4E4F534A))
        f.write(jbytes)
        f.write(struct.pack("<II", len(blob), 0x004E4942))
        f.write(blob)
    return validate_glb(out_path)


def pad4(blob: bytearray):
    r = len(blob) % 4
    if r:
        blob.extend(b"\x00" * (4 - r))


def append_bv(j: dict, blob: bytearray, data: bytes, target: int | None = None) -> int:
    pad4(blob)
    off = len(blob)
    blob.extend(data)
    bv = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
    if target is not None:
        bv["target"] = target
    idx = len(j["bufferViews"])
    j["bufferViews"].append(bv)
    return idx


def append_image(j: dict, blob: bytearray, arr_u8: np.ndarray, name: str,
                 fmt: str = "JPEG", quality: int = 88) -> int:
    buf = io.BytesIO()
    im = Image.fromarray(arr_u8)
    if fmt == "PNG":
        im.save(buf, format="PNG", optimize=True)
        mime = "image/png"
    else:
        im.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True)
        mime = "image/jpeg"
    bv = append_bv(j, blob, buf.getvalue())
    img_idx = len(j["images"])
    j["images"].append({"bufferView": bv, "mimeType": mime, "name": name})
    tex_idx = len(j["textures"])
    j["textures"].append({"source": img_idx, "sampler": 0})
    return tex_idx


def q_mul(a: Tuple[float, float, float, float], b: Tuple[float, float, float, float]):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    )


def build_character_pbr_maps(base_j: dict, base_blob: bytearray) -> Dict[str, np.ndarray]:
    """Generates crisp high-detail 2K PBR textures for the protagonist & younger brother."""
    TEX_OUT.mkdir(parents=True, exist_ok=True)
    maps: Dict[str, np.ndarray] = {}

    # 1. Cotton fleece / jersey fabric (2048x2048) with deep knit ribs, heather fibers, subtle creases & seams
    s = 2048
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32)
    rib_x = 0.5 + 0.5 * np.sin(xx * math.tau / 4.5)
    rib_y = 0.5 + 0.5 * np.sin((yy + np.sin(xx * math.tau / 4.5) * 1.4) * math.tau / 7.0)
    knit = rib_x * 0.52 + rib_y * 0.48
    n1 = fbm(s, s, 6, 5, 0.55, seed=5001)
    n2 = fbm(s, s, 22, 4, 0.58, seed=5002)
    heather = fbm(s, s, 128, 3, 0.65, seed=5005)
    crease = smoothstep(0.32, 0.68, fbm(s, s, 4, 4, 0.5, seed=5007, stretch_x=2.2))
    dust = smoothstep(0.64, 0.94, n1) * 0.12
    # Subtle vertical stitched seam line accent every quarter tile
    seam = np.exp(-((np.mod(xx, 512.0) - 256.0) / 2.2) ** 2) * 0.18
    stitch = np.exp(-((np.mod(xx, 512.0) - 251.0) / 1.1) ** 2) * (0.5 + 0.5 * np.sin(yy * math.tau / 16.0)) * 0.14
    fabric_alb = np.clip(0.80 + knit * 0.18 + (n2 - 0.5) * 0.14 + (heather - 0.5) * 0.10 - crease * 0.08 + dust * 0.20 - seam + stitch, 0.45, 1.0)
    fabric_rgb = np.stack([fabric_alb * 0.99, fabric_alb * 1.00, fabric_alb * 1.01], axis=-1)
    fabric_h = 0.4 + knit * 0.40 + n2 * 0.22 + heather * 0.08 - seam * 0.8 + stitch * 0.4
    fabric_nrm = height_to_normal(fabric_h, strength=3.4, tile=True)
    fabric_rgh = np.clip(0.84 + (1.0 - knit) * 0.12 + dust * 0.06 - stitch * 0.1, 0.70, 0.98)
    fabric_orm = np.stack([
        np.clip(0.80 + knit * 0.16 - n1 * 0.08 - seam * 0.6, 0.48, 1.0),
        fabric_rgh,
        np.zeros((s, s), np.float32),
    ], axis=-1)
    maps["fabric_albedo"] = (fabric_rgb * 255).astype(np.uint8)
    maps["fabric_normal"] = fabric_nrm
    maps["fabric_orm"] = (fabric_orm * 255).astype(np.uint8)

    # 2. Human skin pores (2048x2048) — warm healthy realistic subsurface-inspired tone + fine pores
    sn1 = fbm(s, s, 8, 5, 0.52, seed=5101)
    sn2 = fbm(s, s, 64, 4, 0.62, seed=5102)
    sn3 = fbm(s, s, 16, 4, 0.55, seed=5109)
    skin_base = hex_rgb("#d4a485")
    skin_warm = hex_rgb("#c0826a")
    skin_alb = lerp(skin_base[None, None, :], skin_warm[None, None, :], (sn1 * 0.36 + sn3 * 0.18)[..., None])
    skin_alb += (sn2[..., None] - 0.5) * 0.032
    skin_h = 0.5 + sn2 * 0.30 + sn1 * 0.06
    skin_nrm = height_to_normal(skin_h, strength=1.45, tile=True)
    skin_orm = np.stack([
        np.clip(0.92 + sn1 * 0.08, 0.78, 1.0),
        np.clip(0.50 + sn2 * 0.16 + (sn1 - 0.5) * 0.10, 0.36, 0.72),
        np.zeros((s, s), np.float32),
    ], axis=-1)
    maps["skin_albedo"] = np.clip(skin_alb * 255, 0, 255).astype(np.uint8)
    maps["skin_normal"] = skin_nrm
    maps["skin_orm"] = np.clip(skin_orm * 255, 0, 255).astype(np.uint8)

    # 3. Hair strands anisotropic (2048x2048) — rich layered chestnut locks
    hn = fbm(s, s, 8, 5, 0.56, seed=5201, stretch_x=22.0)
    hn2 = fbm(s, s, 28, 4, 0.58, seed=5202, stretch_x=36.0)
    hn3 = fbm(s, s, 64, 3, 0.60, seed=5208, stretch_x=48.0)
    hair_str = np.clip(0.45 + hn * 0.36 + (hn2 - 0.5) * 0.28 + (hn3 - 0.5) * 0.16, 0.18, 1.0)
    hair_rgb = np.stack([hair_str * 1.02, hair_str * 0.88, hair_str * 0.76], axis=-1)
    hair_nrm = height_to_normal(hn * 0.45 + hn2 * 0.40 + hn3 * 0.15, strength=3.8, tile=True)
    hair_orm = np.stack([
        np.clip(0.72 + hn * 0.26, 0.50, 1.0),
        np.clip(0.36 + (1.0 - hn2) * 0.22, 0.24, 0.68),
        np.zeros((s, s), np.float32),
    ], axis=-1)
    maps["hair_albedo"] = np.clip(hair_rgb * 255, 0, 255).astype(np.uint8)
    maps["hair_normal"] = hair_nrm
    maps["hair_orm"] = np.clip(hair_orm * 255, 0, 255).astype(np.uint8)

    # 4. Detailed sneaker mesh & stitched sole (2048x2048)
    mn = fbm(s, s, 6, 5, 0.55, seed=5301)
    sc = add_scratches(s, 90, seed=5302, length_range=(0.03, 0.16), width_range=(1, 2), strength=0.35)
    mesh_pat = 0.5 + 0.5 * np.sin(xx * math.tau / 11.0) * np.sin(yy * math.tau / 11.0)
    panel_seam = np.exp(-((np.mod(yy, 512.0) - 256.0) / 2.5) ** 2) * 0.16
    snk_alb = lerp(hex_rgb("#d2d0c8")[None, None, :], hex_rgb("#7e7a72")[None, None, :], (mn * 0.32 + sc * 0.30)[..., None])
    snk_alb *= (0.92 + 0.12 * mesh_pat[..., None] - panel_seam[..., None])
    snk_nrm = height_to_normal(mesh_pat * 0.55 + mn * 0.20 - sc * 0.20 - panel_seam * 0.6, strength=2.8, tile=True)
    snk_orm = np.stack([
        np.clip(0.80 + mesh_pat * 0.18 - mn * 0.08 - panel_seam * 0.4, 0.5, 1.0),
        np.clip(0.68 + mn * 0.18 + sc * 0.08, 0.48, 0.94),
        np.zeros((s, s), np.float32),
    ], axis=-1)
    maps["sneaker_albedo"] = np.clip(snk_alb * 255, 0, 255).astype(np.uint8)
    maps["sneaker_normal"] = snk_nrm
    maps["sneaker_orm"] = np.clip(snk_orm * 255, 0, 255).astype(np.uint8)

    sole_n = fbm(s, s, 12, 4, 0.55, seed=5303)
    tread = 0.5 + 0.5 * np.sin(yy * math.tau / 28.0)
    sole_alb = lerp(hex_rgb("#c8c4b8")[None, None, :], hex_rgb("#767168")[None, None, :], (smoothstep(0.45, 0.88, sole_n) * 0.45)[..., None])
    sole_nrm = height_to_normal(sole_n * 0.45 + tread * 0.28, strength=2.2, tile=True)
    sole_orm = np.stack([
        np.clip(0.86 + tread * 0.10 - sole_n * 0.10, 0.65, 1.0),
        np.clip(0.74 + sole_n * 0.16, 0.58, 0.94),
        np.zeros((s, s), np.float32),
    ], axis=-1)
    maps["sole_albedo"] = np.clip(sole_alb * 255, 0, 255).astype(np.uint8)
    maps["sole_normal"] = sole_nrm
    maps["sole_orm"] = np.clip(sole_orm * 255, 0, 255).astype(np.uint8)

    # 5. Extract original Face_A (img 4), sharpen & restore rich natural warmth/contrast + pores
    face_bv = base_j["bufferViews"][base_j["images"][4]["bufferView"]]
    face_bytes = bytes(base_blob[face_bv.get("byteOffset", 0):face_bv.get("byteOffset", 0) + face_bv["byteLength"]])
    face_im = Image.open(io.BytesIO(face_bytes)).convert("RGB").filter(ImageFilter.UnsharpMask(radius=1.2, percent=120, threshold=3))
    face_arr = np.asarray(face_im, dtype=np.float32) / 255.0
    lum = (face_arr[..., 0] * 0.299 + face_arr[..., 1] * 0.587 + face_arr[..., 2] * 0.114)[..., None]
    # Keep natural healthy contrast and warmth for close-up cutscenes & vibrant hospital wake-up!
    face_rich = np.clip(lerp(lum, face_arr, 1.12) * 1.03, 0.0, 1.0)
    fh, fw = face_arr.shape[:2]
    pore = fbm(fh, fw, 32, 3, 0.58, seed=5401)
    face_nrm = height_to_normal(lum[..., 0] * 0.58 + pore * 0.26, strength=1.55, tile=False)
    face_orm = np.stack([
        np.clip(0.88 + lum[..., 0] * 0.12, 0.70, 1.0),
        np.clip(0.48 + pore * 0.16, 0.36, 0.72),
        np.zeros((fh, fw), np.float32),
    ], axis=-1)
    maps["face_albedo"] = np.clip(face_rich * 255, 0, 255).astype(np.uint8)
    maps["face_normal"] = face_nrm
    maps["face_orm"] = np.clip(face_orm * 255, 0, 255).astype(np.uint8)

    # Save copies into public/assets/textures/character/
    for k, arr in maps.items():
        Image.fromarray(arr).save(TEX_OUT / f"{k}.png", optimize=True)
    return maps


def add_anim_clip(j: dict, blob: bytearray, name: str,
                  rot_tracks: Dict[str, List[Tuple[float, Tuple[float, float, float]]]],
                  pos_tracks: Dict[str, List[Tuple[float, Tuple[float, float, float]]]] | None = None):
    """Appends a keyframed glTF animation clip (Euler radians converted to unit quats)."""
    node_by_name = {n.get("name"): i for i, n in enumerate(j["nodes"])}
    samplers = []
    channels = []

    def push_track(node_name: str, path: str, keyframes):
        if node_name not in node_by_name:
            return
        times = np.array([kf[0] for kf in keyframes], np.float32)
        t_bv = append_bv(j, blob, times.tobytes())
        t_acc = len(j["accessors"])
        j["accessors"].append({
            "bufferView": t_bv, "componentType": 5126, "count": len(times),
            "type": "SCALAR", "min": [float(times.min())], "max": [float(times.max())],
        })
        if path == "rotation":
            vals = np.array([quat_from_euler(*kf[1]) for kf in keyframes], np.float32)
            atype = "VEC4"
        else:
            vals = np.array([kf[1] for kf in keyframes], np.float32)
            atype = "VEC3"
        v_bv = append_bv(j, blob, vals.tobytes())
        v_acc = len(j["accessors"])
        j["accessors"].append({
            "bufferView": v_bv, "componentType": 5126, "count": len(vals), "type": atype,
        })
        s_idx = len(samplers)
        samplers.append({"input": t_acc, "interpolation": "LINEAR", "output": v_acc})
        channels.append({
            "sampler": s_idx,
            "target": {"node": node_by_name[node_name], "path": path},
        })

    for bn, kfs in rot_tracks.items():
        push_track(bn, "rotation", kfs)
    if pos_tracks:
        for bn, kfs in pos_tracks.items():
            push_track(bn, "translation", kfs)

    j.setdefault("animations", []).append({"name": name, "samplers": samplers, "channels": channels})


def sample_wave(dur: float, n: int, fn):
    return [(dur * i / (n - 1), fn(i / (n - 1))) for i in range(n)]


def add_extra_humanoid_animations(j: dict, blob: bytearray):
    """Adds TurnLeft, TurnRight, LookAround, Interact, and Crouch to the 17-bone rig."""
    # Arm A-pose relaxation matching base Idle (UpperArm_L rz ~ -0.63 rad, R rz ~ +0.63 rad)
    arm_l_z = -0.63
    arm_r_z = +0.63

    # 1. TurnLeft (1.0s — weight shift, hip pivot + step)
    dur = 1.0
    n = 25
    add_anim_clip(j, blob, "TurnLeft", {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.35 * math.sin(u * math.pi), 0.03 * math.sin(u * math.tau))),
        "Spine": sample_wave(dur, n, lambda u: (0.03 * math.sin(u * math.pi), 0.22 * math.sin(u * math.pi), 0.0)),
        "Chest": sample_wave(dur, n, lambda u: (0.0, 0.26 * math.sin(u * math.pi), 0.0)),
        "Neck": sample_wave(dur, n, lambda u: (0.0, 0.20 * math.sin(u * math.pi), 0.0)),
        "Head": sample_wave(dur, n, lambda u: (0.0, 0.25 * math.sin(u * math.pi), 0.0)),
        "UpperArm_L": sample_wave(dur, n, lambda u: (0.12 * math.sin(u * math.pi), 0.0, arm_l_z)),
        "LowerArm_L": sample_wave(dur, n, lambda u: (-0.18, 0.0, 0.0)),
        "UpperArm_R": sample_wave(dur, n, lambda u: (-0.14 * math.sin(u * math.pi), 0.0, arm_r_z)),
        "LowerArm_R": sample_wave(dur, n, lambda u: (-0.22, 0.0, 0.0)),
        "UpperLeg_L": sample_wave(dur, n, lambda u: (-0.26 * math.sin(u * math.pi), 0.0, -0.04 * math.sin(u * math.pi))),
        "LowerLeg_L": sample_wave(dur, n, lambda u: (0.42 * math.sin(u * math.pi), 0.0, 0.0)),
        "UpperLeg_R": sample_wave(dur, n, lambda u: (0.10 * math.sin(u * math.pi), 0.0, 0.03 * math.sin(u * math.pi))),
        "LowerLeg_R": sample_wave(dur, n, lambda u: (0.16 * math.sin(u * math.pi), 0.0, 0.0)),
    }, {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.972 - 0.025 * math.sin(u * math.pi), 0.0)),
    })

    # 2. TurnRight (1.0s mirror)
    add_anim_clip(j, blob, "TurnRight", {
        "Hips": sample_wave(dur, n, lambda u: (0.0, -0.35 * math.sin(u * math.pi), -0.03 * math.sin(u * math.tau))),
        "Spine": sample_wave(dur, n, lambda u: (0.03 * math.sin(u * math.pi), -0.22 * math.sin(u * math.pi), 0.0)),
        "Chest": sample_wave(dur, n, lambda u: (0.0, -0.26 * math.sin(u * math.pi), 0.0)),
        "Neck": sample_wave(dur, n, lambda u: (0.0, -0.20 * math.sin(u * math.pi), 0.0)),
        "Head": sample_wave(dur, n, lambda u: (0.0, -0.25 * math.sin(u * math.pi), 0.0)),
        "UpperArm_L": sample_wave(dur, n, lambda u: (-0.14 * math.sin(u * math.pi), 0.0, arm_l_z)),
        "LowerArm_L": sample_wave(dur, n, lambda u: (-0.22, 0.0, 0.0)),
        "UpperArm_R": sample_wave(dur, n, lambda u: (0.12 * math.sin(u * math.pi), 0.0, arm_r_z)),
        "LowerArm_R": sample_wave(dur, n, lambda u: (-0.18, 0.0, 0.0)),
        "UpperLeg_R": sample_wave(dur, n, lambda u: (-0.26 * math.sin(u * math.pi), 0.0, 0.04 * math.sin(u * math.pi))),
        "LowerLeg_R": sample_wave(dur, n, lambda u: (0.42 * math.sin(u * math.pi), 0.0, 0.0)),
        "UpperLeg_L": sample_wave(dur, n, lambda u: (0.10 * math.sin(u * math.pi), 0.0, -0.03 * math.sin(u * math.pi))),
        "LowerLeg_L": sample_wave(dur, n, lambda u: (0.16 * math.sin(u * math.pi), 0.0, 0.0)),
    }, {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.972 - 0.025 * math.sin(u * math.pi), 0.0)),
    })

    # 3. LookAround (3.6s eerie cautious ward scan)
    dur = 3.6
    n = 37
    add_anim_clip(j, blob, "LookAround", {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.06 * math.sin(u * math.tau), 0.015 * math.sin(u * math.tau))),
        "Spine": sample_wave(dur, n, lambda u: (0.02 * math.sin(u * math.tau * 2), 0.10 * math.sin(u * math.tau), 0.0)),
        "Chest": sample_wave(dur, n, lambda u: (0.015 * math.cos(u * math.tau * 2), 0.18 * math.sin(u * math.tau), 0.0)),
        "Neck": sample_wave(dur, n, lambda u: (0.05 * math.sin(u * math.tau * 2), 0.25 * math.sin(u * math.tau), 0.0)),
        "Head": sample_wave(dur, n, lambda u: (0.08 * math.sin(u * math.tau * 2 + 0.4), 0.42 * math.sin(u * math.tau), -0.04 * math.sin(u * math.tau))),
        "UpperArm_L": sample_wave(dur, n, lambda u: (0.04 + 0.03 * math.sin(u * math.tau * 2), 0.0, arm_l_z)),
        "UpperArm_R": sample_wave(dur, n, lambda u: (0.04 + 0.03 * math.sin(u * math.tau * 2), 0.0, arm_r_z)),
        "LowerArm_L": sample_wave(dur, n, lambda u: (-0.18, 0.0, 0.0)),
        "LowerArm_R": sample_wave(dur, n, lambda u: (-0.18, 0.0, 0.0)),
    }, {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.969 + 0.006 * math.sin(u * math.tau * 2), 0.0)),
    })

    # 4. Interact (1.2s — reach right arm forward toward panel/monitor + slight lean)
    dur = 1.2
    n = 25
    env = lambda u: math.sin(min(1.0, max(0.0, u)) * math.pi) ** 0.85
    add_anim_clip(j, blob, "Interact", {
        "Hips": sample_wave(dur, n, lambda u: (0.05 * env(u), -0.10 * env(u), 0.0)),
        "Spine": sample_wave(dur, n, lambda u: (0.14 * env(u), -0.12 * env(u), 0.0)),
        "Chest": sample_wave(dur, n, lambda u: (0.10 * env(u), -0.14 * env(u), 0.0)),
        "Neck": sample_wave(dur, n, lambda u: (-0.08 * env(u), 0.10 * env(u), 0.0)),
        "Head": sample_wave(dur, n, lambda u: (-0.06 * env(u), 0.12 * env(u), 0.0)),
        "UpperArm_R": sample_wave(dur, n, lambda u: (-1.18 * env(u), 0.14 * env(u), arm_r_z * (1.0 - 0.55 * env(u)))),
        "LowerArm_R": sample_wave(dur, n, lambda u: (-0.28 * env(u) - 0.12, 0.0, 0.0)),
        "Hand_R": sample_wave(dur, n, lambda u: (-0.18 * env(u), 0.0, 0.0)),
        "UpperArm_L": sample_wave(dur, n, lambda u: (0.12 * env(u), 0.0, arm_l_z)),
        "LowerArm_L": sample_wave(dur, n, lambda u: (-0.24, 0.0, 0.0)),
    }, {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.972 - 0.03 * env(u), 0.03 * env(u))),
    })

    # 5. Crouch (1.8s smooth crouch hold cycle — subtle breathing in crouch pose)
    dur = 1.8
    n = 25
    breath = lambda u: math.sin(u * math.tau)
    add_anim_clip(j, blob, "Crouch", {
        "Hips": sample_wave(dur, n, lambda u: (0.16, 0.0, 0.0)),
        "Spine": sample_wave(dur, n, lambda u: (0.24 + 0.02 * breath(u), 0.0, 0.0)),
        "Chest": sample_wave(dur, n, lambda u: (0.16 + 0.02 * breath(u), 0.0, 0.0)),
        "Neck": sample_wave(dur, n, lambda u: (-0.26, 0.0, 0.0)),
        "Head": sample_wave(dur, n, lambda u: (-0.22 - 0.02 * breath(u), 0.0, 0.0)),
        "UpperLeg_L": sample_wave(dur, n, lambda u: (-1.05, 0.0, -0.10)),
        "LowerLeg_L": sample_wave(dur, n, lambda u: (1.58, 0.0, 0.0)),
        "Foot_L": sample_wave(dur, n, lambda u: (-0.42, 0.0, 0.0)),
        "UpperLeg_R": sample_wave(dur, n, lambda u: (-1.05, 0.0, 0.10)),
        "LowerLeg_R": sample_wave(dur, n, lambda u: (1.58, 0.0, 0.0)),
        "Foot_R": sample_wave(dur, n, lambda u: (-0.42, 0.0, 0.0)),
        "UpperArm_L": sample_wave(dur, n, lambda u: (-0.42, 0.0, arm_l_z * 0.78)),
        "LowerArm_L": sample_wave(dur, n, lambda u: (-0.52, 0.0, 0.0)),
        "UpperArm_R": sample_wave(dur, n, lambda u: (-0.42, 0.0, arm_r_z * 0.78)),
        "LowerArm_R": sample_wave(dur, n, lambda u: (-0.52, 0.0, 0.0)),
    }, {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.56 + 0.012 * breath(u), -0.02)),
    })

    # 6. SitIdle (2.8s seated flush atop 0.62m wide visitor-chair seat_top=0.42m; scale=0.78 -> Hips world y=0.488!)
    dur = 2.8
    n = 29
    add_anim_clip(j, blob, "SitIdle", {
        "Hips": sample_wave(dur, n, lambda u: (0.04, 0.0, 0.0)),
        "Spine": sample_wave(dur, n, lambda u: (0.08 + 0.02 * breath(u), 0.0, 0.0)),
        "Chest": sample_wave(dur, n, lambda u: (0.06 + 0.02 * breath(u), 0.0, 0.0)),
        "Neck": sample_wave(dur, n, lambda u: (-0.06, 0.03 * breath(u), 0.0)),
        "Head": sample_wave(dur, n, lambda u: (-0.06 + 0.02 * breath(u), 0.04 * breath(u), 0.0)),
        "UpperLeg_L": sample_wave(dur, n, lambda u: (-1.54, 0.0, -0.06)),
        "LowerLeg_L": sample_wave(dur, n, lambda u: (1.42, 0.0, 0.0)),
        "Foot_L": sample_wave(dur, n, lambda u: (0.08, 0.0, 0.0)),
        "UpperLeg_R": sample_wave(dur, n, lambda u: (-1.54, 0.0, +0.06)),
        "LowerLeg_R": sample_wave(dur, n, lambda u: (1.42, 0.0, 0.0)),
        "Foot_R": sample_wave(dur, n, lambda u: (0.08, 0.0, 0.0)),
        "UpperArm_L": sample_wave(dur, n, lambda u: (-0.65, -0.14, -0.72)),
        "LowerArm_L": sample_wave(dur, n, lambda u: (-0.85, 0.0, -0.62)),
        "UpperArm_R": sample_wave(dur, n, lambda u: (-0.75, +0.14, +0.72)),
        "LowerArm_R": sample_wave(dur, n, lambda u: (-0.72, 0.0, +0.62)),
    }, {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.615 + 0.004 * breath(u), 0.04)),
    })

    # 7. SitCry (2.2s seated flush on wide visitor-chair, elbows inside armrests, hands up to eyes/face!)
    dur = 2.2
    n = 29
    sob = lambda u: (0.5 + 0.5 * math.sin(u * math.tau * 3.0)) ** 1.5
    add_anim_clip(j, blob, "SitCry", {
        "Hips": sample_wave(dur, n, lambda u: (0.04, 0.0, 0.012 * math.sin(u * math.tau))),
        "Spine": sample_wave(dur, n, lambda u: (0.14 + 0.04 * sob(u), 0.0, 0.012 * math.sin(u * math.tau))),
        "Chest": sample_wave(dur, n, lambda u: (0.14 + 0.05 * sob(u), 0.0, 0.0)),
        "Neck": sample_wave(dur, n, lambda u: (0.18 + 0.04 * sob(u), 0.0, 0.0)),
        "Head": sample_wave(dur, n, lambda u: (0.18 + 0.05 * sob(u), 0.04 * math.sin(u * math.tau * 2.0), 0.02 * math.sin(u * math.tau))),
        "UpperLeg_L": sample_wave(dur, n, lambda u: (-1.54, 0.0, -0.06)),
        "LowerLeg_L": sample_wave(dur, n, lambda u: (1.42, 0.0, 0.0)),
        "Foot_L": sample_wave(dur, n, lambda u: (0.08, 0.0, 0.0)),
        "UpperLeg_R": sample_wave(dur, n, lambda u: (-1.54, 0.0, +0.06)),
        "LowerLeg_R": sample_wave(dur, n, lambda u: (1.42, 0.0, 0.0)),
        "Foot_R": sample_wave(dur, n, lambda u: (0.08, 0.0, 0.0)),
        "UpperArm_L": sample_wave(dur, n, lambda u: (-1.32 - 0.04 * sob(u), -0.22, -0.75)),
        "LowerArm_L": sample_wave(dur, n, lambda u: (-1.75 - 0.04 * sob(u), 0.0, -1.20)),
        "UpperArm_R": sample_wave(dur, n, lambda u: (-1.32 - 0.04 * sob(u), +0.22, +0.75)),
        "LowerArm_R": sample_wave(dur, n, lambda u: (-1.75 - 0.04 * sob(u), 0.0, +1.20)),
    }, {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.615 - 0.006 * sob(u), 0.04)),
    })

    # 8. LieBed (3.2s EXACT FK match to rebuilt 2.34m adult hospital bed: flat_top=0.66m, 20deg backrest, pillow=(-0.704,0.926,5.45))
    dur = 3.2
    n = 25
    add_anim_clip(j, blob, "LieBed", {
        "Hips": sample_wave(dur, n, lambda u: (-1.22, 0.0, 0.0)),
        "Spine": sample_wave(dur, n, lambda u: (0.04 + 0.02 * breath(u), 0.0, 0.0)),
        "Chest": sample_wave(dur, n, lambda u: (0.04 + 0.02 * breath(u), 0.0, 0.0)),
        "Neck": sample_wave(dur, n, lambda u: (0.14, 0.06, 0.0)),
        "Head": sample_wave(dur, n, lambda u: (0.08, 0.25 + 0.05 * breath(u), 0.0)),
        "UpperArm_L": sample_wave(dur, n, lambda u: (-0.12, 0.0, -0.66)),
        "LowerArm_L": sample_wave(dur, n, lambda u: (-0.16, 0.0, 0.0)),
        "UpperArm_R": sample_wave(dur, n, lambda u: (-0.08, 0.0, +0.66)),
        "LowerArm_R": sample_wave(dur, n, lambda u: (-0.12, 0.0, 0.0)),
        "UpperLeg_L": sample_wave(dur, n, lambda u: (-0.34, 0.0, -0.04)),
        "LowerLeg_L": sample_wave(dur, n, lambda u: (0.06, 0.0, 0.0)),
        "UpperLeg_R": sample_wave(dur, n, lambda u: (-0.34, 0.0, +0.04)),
        "LowerLeg_R": sample_wave(dur, n, lambda u: (0.06, 0.0, 0.0)),
    }, {
        "Hips": sample_wave(dur, n, lambda u: (0.0, 0.785 + 0.004 * breath(u), 0.0)),
    })


def build_player_and_echo():
    base_j, base_blob = load_glb(BASE_GLB)
    maps = build_character_pbr_maps(base_j, base_blob)

    # --- PLAYER CHARACTER ---
    pj = copy.deepcopy(base_j)
    pblob = bytearray(base_blob)
    if "samplers" not in pj:
        pj["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]

    t_fab_a = append_image(pj, pblob, maps["fabric_albedo"], "char_fabric_albedo", "JPEG", 88)
    t_fab_n = append_image(pj, pblob, maps["fabric_normal"], "char_fabric_normal", "JPEG", 92)
    t_fab_o = append_image(pj, pblob, maps["fabric_orm"], "char_fabric_orm", "JPEG", 90)
    t_sk_a = append_image(pj, pblob, maps["skin_albedo"], "char_skin_albedo", "JPEG", 90)
    t_sk_n = append_image(pj, pblob, maps["skin_normal"], "char_skin_normal", "JPEG", 92)
    t_sk_o = append_image(pj, pblob, maps["skin_orm"], "char_skin_orm", "JPEG", 90)
    t_hr_a = append_image(pj, pblob, maps["hair_albedo"], "char_hair_albedo", "JPEG", 88)
    t_hr_n = append_image(pj, pblob, maps["hair_normal"], "char_hair_normal", "JPEG", 92)
    t_hr_o = append_image(pj, pblob, maps["hair_orm"], "char_hair_orm", "JPEG", 90)
    t_sn_a = append_image(pj, pblob, maps["sneaker_albedo"], "char_sneaker_albedo", "JPEG", 88)
    t_sn_n = append_image(pj, pblob, maps["sneaker_normal"], "char_sneaker_normal", "JPEG", 92)
    t_sn_o = append_image(pj, pblob, maps["sneaker_orm"], "char_sneaker_orm", "JPEG", 90)
    t_so_a = append_image(pj, pblob, maps["sole_albedo"], "char_sole_albedo", "JPEG", 88)
    t_so_n = append_image(pj, pblob, maps["sole_normal"], "char_sole_normal", "JPEG", 92)
    t_so_o = append_image(pj, pblob, maps["sole_orm"], "char_sole_orm", "JPEG", 90)
    t_fa_a = append_image(pj, pblob, maps["face_albedo"], "char_face_albedo", "JPEG", 92)
    t_fa_n = append_image(pj, pblob, maps["face_normal"], "char_face_normal", "JPEG", 92)
    t_fa_o = append_image(pj, pblob, maps["face_orm"], "char_face_orm", "JPEG", 90)

    def upgrade_mat(mat: dict):
        nm = mat.get("name", "")
        pbr = mat["pbrMetallicRoughness"]
        if nm == "Skin_2":
            pbr.update({"baseColorFactor": [1, 1, 1, 1], "baseColorTexture": {"index": t_sk_a},
                        "metallicRoughnessTexture": {"index": t_sk_o}, "metallicFactor": 1.0, "roughnessFactor": 1.0})
            mat["normalTexture"] = {"index": t_sk_n, "scale": 0.6}
            mat["occlusionTexture"] = {"index": t_sk_o, "strength": 1.0}
        elif nm == "Hair_Dark_Brown":
            pbr.update({"baseColorFactor": [0.16, 0.11, 0.08, 1], "baseColorTexture": {"index": t_hr_a},
                        "metallicRoughnessTexture": {"index": t_hr_o}, "metallicFactor": 1.0, "roughnessFactor": 1.0})
            mat["normalTexture"] = {"index": t_hr_n, "scale": 1.0}
            mat["occlusionTexture"] = {"index": t_hr_o, "strength": 1.0}
        elif nm == "Sneaker_White":
            pbr.update({"baseColorFactor": [0.88, 0.88, 0.85, 1], "baseColorTexture": {"index": t_sn_a},
                        "metallicRoughnessTexture": {"index": t_sn_o}, "metallicFactor": 1.0, "roughnessFactor": 1.0})
            mat["normalTexture"] = {"index": t_sn_n, "scale": 0.9}
            mat["occlusionTexture"] = {"index": t_sn_o, "strength": 1.0}
        elif nm == "Sole_White":
            pbr.update({"baseColorFactor": [0.84, 0.82, 0.78, 1], "baseColorTexture": {"index": t_so_a},
                        "metallicRoughnessTexture": {"index": t_so_o}, "metallicFactor": 1.0, "roughnessFactor": 1.0})
            mat["normalTexture"] = {"index": t_so_n, "scale": 0.7}
            mat["occlusionTexture"] = {"index": t_so_o, "strength": 1.0}
        elif nm == "Face_A":
            pbr.update({"baseColorFactor": [1, 1, 1, 1], "baseColorTexture": {"index": t_fa_a},
                        "metallicRoughnessTexture": {"index": t_fa_o}, "metallicFactor": 1.0, "roughnessFactor": 1.0})
            mat["normalTexture"] = {"index": t_fa_n, "scale": 0.55}
            mat["occlusionTexture"] = {"index": t_fa_o, "strength": 1.0}
        elif nm == "Hoodie_Grey":
            pbr.update({"baseColorFactor": [0.34, 0.37, 0.39, 1], "baseColorTexture": {"index": t_fab_a},
                        "metallicRoughnessTexture": {"index": t_fab_o}, "metallicFactor": 1.0, "roughnessFactor": 1.0})
            mat["normalTexture"] = {"index": t_fab_n, "scale": 1.0}
            mat["occlusionTexture"] = {"index": t_fab_o, "strength": 1.0}
        elif nm == "Jogger_Charcoal":
            pbr.update({"baseColorFactor": [0.10, 0.12, 0.13, 1], "baseColorTexture": {"index": t_fab_a},
                        "metallicRoughnessTexture": {"index": t_fab_o}, "metallicFactor": 1.0, "roughnessFactor": 1.0})
            mat["normalTexture"] = {"index": t_fab_n, "scale": 0.9}
            mat["occlusionTexture"] = {"index": t_fab_o, "strength": 1.0}
        elif nm == "Tee_White":
            pbr.update({"baseColorFactor": [0.76, 0.77, 0.74, 1], "baseColorTexture": {"index": t_fab_a},
                        "metallicRoughnessTexture": {"index": t_fab_o}, "metallicFactor": 1.0, "roughnessFactor": 1.0})
            mat["normalTexture"] = {"index": t_fab_n, "scale": 0.8}
            mat["occlusionTexture"] = {"index": t_fab_o, "strength": 1.0}

    for mt in pj["materials"]:
        upgrade_mat(mt)
    pj["asset"]["generator"] = "EchoesOfUs-CharacterPipeline/1.0 (adapted CC BY 4.0 vinish.dev base)"
    add_extra_humanoid_animations(pj, pblob)
    p_stats = save_glb(pj, pblob, OUT_DIR / "player-character.glb")
    print("[CHAR] player-character.glb:", p_stats)

    # --- ECHO CHARACTER (identical mesh, skeleton, animations; solid human PBR resembling protagonist!) ---
    ej = copy.deepcopy(pj)
    eblob = bytearray(pblob)
    for mt in ej["materials"]:
        pbr = mt["pbrMetallicRoughness"]
        nm = mt.get("name", "")
        if "Hoodie" in nm:
            pbr["baseColorFactor"] = [0.30, 0.35, 0.38, 1.0]
        elif "Jogger" in nm:
            pbr["baseColorFactor"] = [0.11, 0.13, 0.15, 1.0]
        mt["doubleSided"] = False
        mt["name"] = f"Echo_{nm}"
    ej["asset"]["generator"] = "EchoesOfUs-CharacterPipeline/2.0 (Echo solid human variant)"
    e_stats = save_glb(ej, eblob, OUT_DIR / "echo-character.glb")
    print("[CHAR] echo-character.glb:", e_stats)

    # --- YOUNGER BROTHER (same 17-bone skeleton & 11 clips; crisp 2K youthful proportions + warm denim-teal palette!) ---
    bj = copy.deepcopy(pj)
    bblob = bytearray(pblob)
    for mt in bj["materials"]:
        pbr = mt["pbrMetallicRoughness"]
        nm = mt.get("name", "")
        if nm == "Hoodie_Grey":
            # Distinct rich dusty denim-blue / sage-teal youthful hoodie
            pbr["baseColorFactor"] = [0.24, 0.46, 0.56, 1.0]
        elif nm == "Jogger_Charcoal":
            pbr["baseColorFactor"] = [0.16, 0.19, 0.23, 1.0]
        elif nm == "Tee_White":
            pbr["baseColorFactor"] = [0.92, 0.90, 0.84, 1.0]
        elif nm == "Hair_Dark_Brown":
            pbr["baseColorFactor"] = [0.24, 0.15, 0.10, 1.0]
        elif nm == "Sneaker_White":
            pbr["baseColorFactor"] = [0.94, 0.92, 0.88, 1.0]
        elif nm == "Sole_White":
            pbr["baseColorFactor"] = [0.88, 0.86, 0.82, 1.0]
        mt["name"] = f"Brother_{nm}"
    # Expressive younger bone proportions: slightly larger head, slimmer shoulders
    for node in bj.get("nodes", []):
        if node.get("name") == "Head":
            node["scale"] = [1.12, 1.10, 1.10]
        elif node.get("name") in ("UpperArm_L", "UpperArm_R"):
            node["scale"] = [0.90, 0.96, 0.92]
    bj["asset"]["generator"] = "EchoesOfUs-CharacterPipeline/3.0 (Younger brother 2K solid PBR)"
    b_stats = save_glb(bj, bblob, OUT_DIR / "younger-brother.glb")
    print("[CHAR] younger-brother.glb:", b_stats)


def build_fp_arms():
    """Creates matching first-person hoodie forearms & hands viewmodel GLB."""
    from glb_builder import beveled_box, sweep_tube, catmull_rom, cylinder, tex_mat

    sleeve_mat = tex_mat("fabric_blanket_slate", "fp_hoodie_sleeve", tint=(0.68, 0.72, 0.74, 1.0))
    cuff_mat = tex_mat("fabric_linen_aged", "fp_hoodie_cuff", tint=(0.36, 0.38, 0.40, 1.0))
    skin_mat = PBRMaterial(
        name="fp_skin",
        base_color_factor=(1.0, 1.0, 1.0, 1.0),
        albedo_path=TEX_OUT / "skin_albedo.png",
        normal_path=TEX_OUT / "skin_normal.png",
        orm_path=TEX_OUT / "skin_orm.png",
        normal_scale=0.5,
    )

    def make_arm(side: int) -> SceneNode:
        # Relaxed lower-corner framing matching the player's muted slate-grey hoodie
        sgn = float(side)
        pts = catmull_rom([
            (sgn * 0.30, -0.34, 0.10),
            (sgn * 0.27, -0.29, -0.10),
            (sgn * 0.23, -0.25, -0.28),
        ], samples_per_seg=8)
        rads = np.linspace(0.062, 0.042, len(pts))
        sleeve = sweep_tube(pts, rads, segs=22, cap=True, uv_scale=3.2)
        cuff = cylinder(0.044, 0.046, 0.048, segs=22).rotate_euler(rx=math.pi * 0.46).translate(sgn * 0.226, -0.244, -0.30)
        wrist = cylinder(0.030, 0.033, 0.055, segs=18).rotate_euler(rx=math.pi * 0.46).translate(sgn * 0.222, -0.238, -0.342)
        palm = beveled_box(0.068, 0.024, 0.082, bevel=0.011).rotate_euler(rx=-0.16).translate(sgn * 0.218, -0.232, -0.398)
        fingers = []
        for fx, flen, r_f in [(-0.024, 0.068, 0.0080), (-0.008, 0.076, 0.0084), (0.008, 0.072, 0.0082), (0.024, 0.058, 0.0074)]:
            path = catmull_rom([
                (sgn * 0.218 + fx * sgn, -0.236, -0.432),
                (sgn * 0.218 + fx * sgn, -0.248, -0.432 - flen * 0.55),
                (sgn * 0.218 + fx * sgn, -0.268, -0.432 - flen * 0.88),
            ], 6)
            fingers.append(sweep_tube(path, [r_f, r_f * 0.86, r_f * 0.68], segs=12))
        thumb_path = catmull_rom([
            (sgn * (0.218 - 0.030), -0.238, -0.376),
            (sgn * (0.218 - 0.044), -0.246, -0.408),
            (sgn * (0.218 - 0.048), -0.260, -0.432),
        ], 6)
        fingers.append(sweep_tube(thumb_path, [0.010, 0.0088, 0.0075], segs=12))

        nd = SceneNode(name="Arm_L" if side < 0 else "Arm_R")
        nd.mesh_parts.append((sleeve, sleeve_mat))
        nd.mesh_parts.append((cuff, cuff_mat))
        nd.mesh_parts.append((wrist, skin_mat))
        nd.mesh_parts.append((palm, skin_mat))
        for fg in fingers:
            nd.mesh_parts.append((fg, skin_mat))
        return nd

    b = GLBBuilder("player-fp-arms")
    b.add_node(make_arm(-1))
    b.add_node(make_arm(1))

    # Idle breathing bob, Walk sway, Interact reach
    b.add_animation(AnimClip("Idle", [
        AnimTrack("Arm_L", "translation", [0.0, 1.4, 2.8], [(0, 0, 0), (0, 0.008, 0), (0, 0, 0)]),
        AnimTrack("Arm_R", "translation", [0.0, 1.4, 2.8], [(0, 0, 0), (0, 0.008, 0), (0, 0, 0)]),
    ]))
    b.add_animation(AnimClip("Walk", [
        AnimTrack("Arm_L", "translation", [0.0, 0.25, 0.5, 0.75, 1.0], [
            (0, 0, 0), (0.006, 0.016, -0.015), (0, 0, 0), (-0.006, 0.016, 0.012), (0, 0, 0),
        ]),
        AnimTrack("Arm_R", "translation", [0.0, 0.25, 0.5, 0.75, 1.0], [
            (0, 0, 0), (-0.006, 0.016, 0.012), (0, 0, 0), (0.006, 0.016, -0.015), (0, 0, 0),
        ]),
    ]))
    b.add_animation(AnimClip("Interact", [
        AnimTrack("Arm_R", "translation", [0.0, 0.35, 0.65, 1.0], [
            (0, 0, 0), (0.0, 0.06, -0.18), (0.0, 0.065, -0.20), (0, 0, 0),
        ]),
        AnimTrack("Arm_R", "rotation", [0.0, 0.35, 0.65, 1.0], [
            quat_from_euler(0, 0, 0),
            quat_from_euler(0.22, 0.08, 0.0),
            quat_from_euler(0.20, 0.06, 0.0),
            quat_from_euler(0, 0, 0),
        ]),
    ]))
    st = b.export(OUT_DIR / "player-fp-arms.glb")
    print("[CHAR] player-fp-arms.glb:", st)


if __name__ == "__main__":
    build_player_and_echo()
    build_fp_arms()
