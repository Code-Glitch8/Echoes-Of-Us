"""
Echoes of Us — Photorealistic Rocketbox Character Pipeline.

Uses MIT-licensed scanned Microsoft Rocketbox avatars:
  - Protagonist & Echo: male-adult-20 (1.805 m, dark hoodie, jeans, sneakers,
    80-bone Bip01 skeleton w/ articulated fingers + facial rig, 2K scans)
  - Younger Brother:    male-child-01 (1.434 m, clean muted steel-blue sweater,
    jeans, sneakers, identical 80-bone Bip01 skeleton, 2K scans)

Outputs:
  - public/assets/models/characters/player-character.glb
  - public/assets/models/characters/echo-character.glb
  - public/assets/models/characters/younger-brother.glb
  - public/assets/models/characters/player-fp-arms.glb (matching scanned hoodie & skin!)

License: MIT (Microsoft Rocketbox Avatar Library, Copyright (c) 2020 Microsoft).
"""

from __future__ import annotations

import copy
import io
import json
import math
import struct
from pathlib import Path
from typing import Callable, Dict, List, Tuple

import numpy as np
from PIL import Image, ImageFilter

import sys
sys.path.insert(0, str(Path(__file__).parent))
from glb_builder import (
    GLBBuilder, PBRMaterial, SceneNode, AnimClip, AnimTrack,
    catmull_rom, cylinder, beveled_box, sweep_tube, quat_from_euler, validate_glb,
)

RB_DIR = Path(r"d:\Echoes-Of-Us\scripts\asset_pipeline\rocketbox")
OUT_DIR = Path(r"d:\Echoes-Of-Us\public\assets\models\characters")
TEX_OUT = Path(r"d:\Echoes-Of-Us\public\assets\textures\character")

ADULT_SRC = RB_DIR / "male-adult-20.glb"
CHILD_SRC = RB_DIR / "male-child-01.glb"


# ---------------------------------------------------------------------------
# Low-level GLB I/O
# ---------------------------------------------------------------------------

def load_glb(path: Path) -> Tuple[dict, bytearray]:
    raw = path.read_bytes()
    magic, ver, length = struct.unpack_from("<4sII", raw, 0)
    assert magic == b"glTF" and ver == 2 and length == len(raw)
    clen, _ = struct.unpack_from("<II", raw, 12)
    j = json.loads(raw[20:20 + clen].decode("utf-8"))
    blen, _ = struct.unpack_from("<II", raw, 20 + clen)
    blob = bytearray(raw[28 + clen:28 + clen + blen])
    return j, blob


def pad4(blob: bytearray):
    r = len(blob) % 4
    if r:
        blob.extend(b"\x00" * (4 - r))


def append_bv(j: dict, blob: bytearray, data: bytes) -> int:
    pad4(blob)
    off = len(blob)
    blob.extend(data)
    idx = len(j["bufferViews"])
    j["bufferViews"].append({"buffer": 0, "byteOffset": off, "byteLength": len(data)})
    return idx


def save_glb(j: dict, blob: bytearray, out_path: Path) -> dict:
    pad4(blob)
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


def read_image(j: dict, blob: bytearray, img_idx: int) -> Image.Image:
    im = j["images"][img_idx]
    bv = j["bufferViews"][im["bufferView"]]
    off = bv.get("byteOffset", 0)
    data = bytes(blob[off:off + bv["byteLength"]])
    return Image.open(io.BytesIO(data)).convert("RGB")


def encode_jpeg_bytes(im: Image.Image, quality: int = 88) -> bytes:
    buf = io.BytesIO()
    im.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Linear algebra helpers (unit quaternions, exact Bip01 world-axis mapping)
# ---------------------------------------------------------------------------

def q_to_mat(q) -> np.ndarray:
    x, y, z, w = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w),     2 * (x * z + y * w)],
        [2 * (x * y + z * w),     1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w),     2 * (y * z + x * w),     1 - 2 * (x * x + y * y)],
    ], dtype=np.float64)


def mat_to_q(R: np.ndarray) -> np.ndarray:
    t = R[0, 0] + R[1, 1] + R[2, 2]
    if t > 0:
        s = math.sqrt(t + 1.0) * 2.0
        q = np.array([(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, 0.25 * s])
    elif R[0, 0] > R[1, 1] and R[0, 0] > R[2, 2]:
        s = math.sqrt(1.0 + R[0, 0] - R[1, 1] - R[2, 2]) * 2.0
        q = np.array([0.25 * s, (R[0, 1] + R[1, 0]) / s, (R[0, 2] + R[2, 0]) / s, (R[2, 1] - R[1, 2]) / s])
    elif R[1, 1] > R[2, 2]:
        s = math.sqrt(1.0 + R[1, 1] - R[0, 0] - R[2, 2]) * 2.0
        q = np.array([(R[0, 1] + R[1, 0]) / s, 0.25 * s, (R[1, 2] + R[2, 1]) / s, (R[0, 2] - R[2, 0]) / s])
    else:
        s = math.sqrt(1.0 + R[2, 2] - R[0, 0] - R[1, 1]) * 2.0
        q = np.array([(R[0, 2] + R[2, 0]) / s, (R[1, 2] + R[2, 1]) / s, 0.25 * s, (R[1, 0] - R[0, 1]) / s])
    return q / np.linalg.norm(q)


def rot_euler_xyz(rx: float, ry: float, rz: float) -> np.ndarray:
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], np.float64)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], np.float64)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], np.float64)
    # Apply X, then Y, then Z in world space (Rz @ Ry @ Rx)
    return Rz @ Ry @ Rx


def trs_mat(n: dict) -> np.ndarray:
    M = np.eye(4, dtype=np.float64)
    s = np.array(n.get("scale", [1, 1, 1]), dtype=np.float64)
    R = q_to_mat(n.get("rotation", [0, 0, 0, 1]))
    M[:3, :3] = R * s[None, :]
    M[:3, 3] = np.array(n.get("translation", [0, 0, 0]), dtype=np.float64)
    return M


def orthonormalize(R: np.ndarray) -> np.ndarray:
    cols = []
    for c in range(3):
        v = R[:, c]
        n = np.linalg.norm(v)
        cols.append(v / (n if n > 1e-12 else 1.0))
    U = np.column_stack(cols)
    # Ensure right-handed orthonormal
    U[:, 0] = U[:, 0] / np.linalg.norm(U[:, 0])
    U[:, 1] = U[:, 1] - np.dot(U[:, 1], U[:, 0]) * U[:, 0]
    U[:, 1] = U[:, 1] / np.linalg.norm(U[:, 1])
    U[:, 2] = np.cross(U[:, 0], U[:, 1])
    return U


# ---------------------------------------------------------------------------
# Skeleton helper with exact world-axis pose authoring & FK verification
# ---------------------------------------------------------------------------

class Bip01Rig:
    def __init__(self, j: dict):
        self.j = j
        self.nodes = j["nodes"]
        self.by_name = {n.get("name"): i for i, n in enumerate(self.nodes) if n.get("name")}
        self.parent: Dict[int, int] = {}
        for i, n in enumerate(self.nodes):
            for c in n.get("children", []):
                self.parent[c] = i
        self.rest_world: Dict[int, np.ndarray] = {}
        self.rest_rot_u: Dict[int, np.ndarray] = {}
        self.bip_idx = self.by_name["Bip01"]
        self.pelvis_idx = self.by_name["Bip01 Pelvis"]
        for i in range(len(self.nodes)):
            W = self._compute_rest_world(i)
            self.rest_rot_u[i] = orthonormalize(W[:3, :3])
        self.bip_rot = self.rest_rot_u[self.bip_idx]
        self.pelvis_rest_t = np.array(self.nodes[self.pelvis_idx].get("translation", [0, 0, 0]), np.float64)
        self.pelvis_rest_y = float(self.rest_world[self.pelvis_idx][1, 3])
        self.bip_scale = float(self.nodes[self.bip_idx].get("scale", [1, 1, 1])[0])

    def _compute_rest_world(self, i: int) -> np.ndarray:
        if i in self.rest_world:
            return self.rest_world[i]
        M = trs_mat(self.nodes[i])
        if i in self.parent:
            M = self._compute_rest_world(self.parent[i]) @ M
        self.rest_world[i] = M
        return M

    def local_q_from_world_delta(self, bone_name: str, rx: float, ry: float, rz: float) -> np.ndarray:
        """
        Applies a rotation delta (rx, ry, rz) specified in intuitive character
        world space (+X=Left, +Y=Up, +Z=Forward) to a Bip01 bone and returns
        its exact glTF local quaternion.
        """
        idx = self.by_name[bone_name]
        pidx = self.parent[idx]
        R_delta = rot_euler_xyz(rx, ry, rz)
        R_new_world = R_delta @ self.rest_rot_u[idx]
        R_new_local = self.rest_rot_u[pidx].T @ R_new_world
        return mat_to_q(R_new_local)

    def pelvis_local_t_from_world_delta(self, dx_m: float, dy_m: float, dz_m: float) -> np.ndarray:
        """Converts world-meter offset (dx, dy, dz) to Bip01 Pelvis local cm translation."""
        d_world = np.array([dx_m, dy_m, dz_m], np.float64)
        # Rotate into Bip01 local space and divide by Bip01 scale (0.01)
        d_local = (self.bip_rot.T @ d_world) / self.bip_scale
        return self.pelvis_rest_t + d_local

    def eval_fk(self, rot_overrides: Dict[str, Tuple[float, float, float]],
                pelvis_delta_m: Tuple[float, float, float] = (0, 0, 0)) -> Dict[str, np.ndarray]:
        """Exact FK evaluation returning world positions of every bone."""
        local_mats: Dict[int, np.ndarray] = {}
        for i, n in enumerate(self.nodes):
            M = trs_mat(n)
            nm = n.get("name")
            if nm in rot_overrides:
                rx, ry, rz = rot_overrides[nm]
                q = self.local_q_from_world_delta(nm, rx, ry, rz)
                s = np.array(n.get("scale", [1, 1, 1]), np.float64)
                M[:3, :3] = q_to_mat(q) * s[None, :]
            if i == self.pelvis_idx:
                M[:3, 3] = self.pelvis_local_t_from_world_delta(*pelvis_delta_m)
            local_mats[i] = M
        world: Dict[int, np.ndarray] = {}
        def get_w(i: int):
            if i in world:
                return world[i]
            W = local_mats[i]
            if i in self.parent:
                W = get_w(self.parent[i]) @ W
            world[i] = W
            return W
        return {n.get("name"): get_w(i)[:3, 3] for i, n in enumerate(self.nodes) if n.get("name")}


# ---------------------------------------------------------------------------
# Texture enhancement & compacting (26 MB raw PNG -> ~3 MB crisp 2K JPEG PBR!)
# ---------------------------------------------------------------------------

def clean_child_sweater(im: Image.Image) -> Image.Image:
    """Seamlessly removes the bright cartoon cassette graphic on male-child-01's chest
    and slightly mutes the sweater to a realistic dusty steel-blue."""
    arr = np.asarray(im, dtype=np.float32) / 255.0
    h, w, _ = arr.shape
    # Full feathered rectangle covering the entire chest graphic & its shadow outline
    y0, y1 = int(h * 0.525), int(h * 0.715)
    x0, x1 = int(w * 0.425), int(w * 0.575)
    pw, ph = x1 - x0, y1 - y0
    yy, xx = np.mgrid[0:ph, 0:pw].astype(np.float32)
    # Smooth cosine-feathered ellipse/rounded-box mask (1.0 everywhere inside logo)
    nx = np.abs((xx / pw) - 0.5) * 2.0
    ny = np.abs((yy / ph) - 0.5) * 2.0
    edge = np.maximum(nx, ny)
    mask = np.clip((1.0 - edge) / 0.22, 0.0, 1.0)
    mask = mask * mask * (3.0 - 2.0 * mask)

    # Sample clean fabric wrinkles from the upper back (same sweater knit, zero graphic!)
    src_patch = arr[int(h * 0.16):int(h * 0.16) + ph, x0:x1]
    if src_patch.shape[:2] != (ph, pw):
        src_patch = np.asarray(
            Image.fromarray((src_patch * 255).astype(np.uint8)).resize((pw, ph), Image.BICUBIC),
            dtype=np.float32,
        ) / 255.0
    # Match local chest brightness/color cleanly using clean side borders
    left_band = arr[y0:y1, int(w * 0.36):int(w * 0.415)]
    right_band = arr[y0:y1, int(w * 0.585):int(w * 0.64)]
    target_mean = 0.5 * (np.median(left_band, axis=(0, 1)) + np.median(right_band, axis=(0, 1)))
    src_mean = np.median(src_patch, axis=(0, 1)) + 1e-4
    donor = np.clip(src_patch * (target_mean / src_mean), 0.0, 1.0)
    arr[y0:y1, x0:x1] = arr[y0:y1, x0:x1] * (1.0 - mask[..., None]) + donor * mask[..., None]

    # Subtle desaturation on the blue sweater region (keeping skin, jeans & sneakers untouched!)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    is_sweater = (b > r * 1.45) & (b > g * 1.15) & (b > 0.24)
    sw_mask = np.asarray(Image.fromarray((is_sweater.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(6)), dtype=np.float32) / 255.0
    gray = (0.299 * r + 0.587 * g + 0.114 * b)[..., None]
    muted = np.clip(gray * 0.88 + arr * 0.44 - gray * 0.32, 0.0, 1.0)
    muted[..., 2] *= 0.90
    muted[..., 0] *= 0.96
    arr = arr * (1.0 - sw_mask[..., None] * 0.55) + muted * (sw_mask[..., None] * 0.55)
    return Image.fromarray(np.clip(arr * 255, 0, 255).astype(np.uint8))


def build_body_orm(color_im: Image.Image) -> Image.Image:
    """Derives realistic roughness/AO map from the scanned body color atlas:
    matte fabric/denim (0.86-0.94), natural skin on hands/wrists (0.52), rubber soles (0.76)."""
    arr = np.asarray(color_im.resize((1024, 1024), Image.BILINEAR), dtype=np.float32) / 255.0
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    # Detect skin (warm peach tone at wrists/hands in lower-left/right corners)
    is_skin = (r > g * 1.16) & (g > b * 1.12) & (r > 0.38)
    # Detect light sneakers / soles
    is_shoe = (lum > 0.55) & (np.abs(r - b) < 0.08)
    rough = np.full(lum.shape, 0.89, np.float32)
    rough = np.where(is_skin, 0.56, rough)
    rough = np.where(is_shoe, 0.72, rough)
    ao = np.clip(0.84 + lum * 0.20, 0.68, 1.0)
    orm = np.stack([ao, rough, np.zeros_like(rough)], axis=-1)
    return Image.fromarray(np.clip(orm * 255, 0, 255).astype(np.uint8))


def build_head_orm(color_im: Image.Image) -> Image.Image:
    """Derives realistic head roughness/AO: matte-satin skin (0.52), hair (0.48), glossy eyes (0.14)."""
    arr = np.asarray(color_im.resize((1024, 1024), Image.BILINEAR), dtype=np.float32) / 255.0
    h, w, _ = arr.shape
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    is_hair = lum < 0.25
    rough = np.where(is_hair, 0.48, 0.54).astype(np.float32)
    # Glossy eyeball atlas patch sits at bottom-left u in [0.18, 0.36], v in [0.83, 1.0]
    rough[int(h * 0.83):h, int(w * 0.18):int(w * 0.37)] = 0.14
    ao = np.clip(0.86 + lum * 0.18, 0.70, 1.0)
    orm = np.stack([ao, rough, np.zeros_like(rough)], axis=-1)
    return Image.fromarray(np.clip(orm * 255, 0, 255).astype(np.uint8))


def repack_textures(j: dict, blob: bytearray, is_child: bool = False) -> Tuple[bytearray, Image.Image]:
    """Rebuilds binary blob keeping geometry buffers, replaces raw 2K PNGs with
    crisp 2K JPEGs + real ORM roughness/AO maps. Returns (new_blob, body_color_im)."""
    # Extract images BEFORE replacing bufferViews
    body_nrm = read_image(j, blob, 0)
    body_col = read_image(j, blob, 1)
    head_nrm = read_image(j, blob, 2)
    head_col = read_image(j, blob, 3)

    if is_child:
        body_col = clean_child_sweater(body_col)

    # Slight crisp sharpening on face/hair and body weave
    head_col = head_col.filter(ImageFilter.UnsharpMask(radius=0.8, percent=85, threshold=2))
    body_col = body_col.filter(ImageFilter.UnsharpMask(radius=0.9, percent=90, threshold=2))

    body_orm = build_body_orm(body_col)
    head_orm = build_head_orm(head_col)

    # Strip old image bufferViews cleanly by compacting only referenced geometry views
    img_bvs = {im["bufferView"] for im in j["images"]}
    new_blob = bytearray()
    bv_map: Dict[int, int] = {}
    new_bvs = []
    for old_i, bv in enumerate(j["bufferViews"]):
        if old_i in img_bvs:
            continue
        pad4(new_blob)
        off = bv.get("byteOffset", 0)
        length = bv["byteLength"]
        new_off = len(new_blob)
        new_blob.extend(blob[off:off + length])
        nbv = dict(bv)
        nbv["byteOffset"] = new_off
        bv_map[old_i] = len(new_bvs)
        new_bvs.append(nbv)
    j["bufferViews"] = new_bvs
    for acc in j["accessors"]:
        if "bufferView" in acc:
            acc["bufferView"] = bv_map[acc["bufferView"]]
        if "sparse" in acc:
            sp = acc["sparse"]
            if "indices" in sp and "bufferView" in sp["indices"]:
                sp["indices"]["bufferView"] = bv_map[sp["indices"]["bufferView"]]
            if "values" in sp and "bufferView" in sp["values"]:
                sp["values"]["bufferView"] = bv_map[sp["values"]["bufferView"]]
    for sk in j.get("skins", []):
        if "inverseBindMatrices" in sk:
            pass  # accessor index unchanged

    # Append crisp optimized JPEG textures
    j["images"] = []
    j["textures"] = []
    j["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]

    def push_img(im: Image.Image, name: str, q: int) -> int:
        bv_i = append_bv(j, new_blob, encode_jpeg_bytes(im, quality=q))
        ii = len(j["images"])
        j["images"].append({"bufferView": bv_i, "mimeType": "image/jpeg", "name": name})
        ti = len(j["textures"])
        j["textures"].append({"source": ii, "sampler": 0})
        return ti

    t_bn = push_img(body_nrm, "body_normal", 88)
    t_bc = push_img(body_col, "body_color", 88)
    t_bo = push_img(body_orm, "body_orm", 82)
    t_hn = push_img(head_nrm, "head_normal", 88)
    t_hc = push_img(head_col, "head_color", 90)
    t_ho = push_img(head_orm, "head_orm", 82)

    # Wire PBR materials cleanly
    for mat in j["materials"]:
        nm = mat.get("name", "")
        mat["doubleSided"] = False
        if "body" in nm:
            mat["pbrMetallicRoughness"] = {
                "baseColorTexture": {"index": t_bc},
                "metallicRoughnessTexture": {"index": t_bo},
                "metallicFactor": 0.0,
                "roughnessFactor": 1.0,
            }
            mat["normalTexture"] = {"index": t_bn, "scale": 1.05}
            mat["occlusionTexture"] = {"index": t_bo, "strength": 0.85}
        elif "head" in nm:
            mat["pbrMetallicRoughness"] = {
                "baseColorTexture": {"index": t_hc},
                "metallicRoughnessTexture": {"index": t_ho},
                "metallicFactor": 0.0,
                "roughnessFactor": 1.0,
            }
            mat["normalTexture"] = {"index": t_hn, "scale": 0.92}
            mat["occlusionTexture"] = {"index": t_ho, "strength": 0.80}

    # Save handy texture preview copies
    TEX_OUT.mkdir(parents=True, exist_ok=True)
    if not is_child:
        body_col.save(TEX_OUT / "protagonist_body_color.jpg", quality=90)
        head_col.save(TEX_OUT / "protagonist_head_color.jpg", quality=92)
    else:
        body_col.save(TEX_OUT / "brother_body_color.jpg", quality=90)
        head_col.save(TEX_OUT / "brother_head_color.jpg", quality=92)

    return new_blob, body_col


# ---------------------------------------------------------------------------
# Authoring all 11 realistic animations onto Bip01 (world-axis euler deltas!)
# ---------------------------------------------------------------------------

def relaxed_fingers(curl: float = 0.24) -> Dict[str, Tuple[float, float, float]]:
    """Natural relaxed curl on all 5 fingers of both hands (inward around Z/Y)."""
    out: Dict[str, Tuple[float, float, float]] = {}
    for side, sgn in (("L", -1.0), ("R", +1.0)):
        # Thumb slightly curved inward
        out[f"Bip01 {side} Finger0"] = (0.0, 0.0, sgn * curl * 0.45)
        out[f"Bip01 {side} Finger01"] = (0.0, 0.0, sgn * curl * 0.55)
        for fnum, mult in ((1, 0.85), (2, 1.0), (3, 1.12), (4, 1.22)):
            c = curl * mult
            out[f"Bip01 {side} Finger{fnum}"] = (0.0, 0.0, sgn * c * 0.65)
            out[f"Bip01 {side} Finger{fnum}1"] = (0.0, 0.0, sgn * c * 0.90)
            out[f"Bip01 {side} Finger{fnum}2"] = (0.0, 0.0, sgn * c * 0.60)
    return out


def add_clip(rig: Bip01Rig, blob: bytearray, name: str, dur: float, n_keys: int,
             pose_fn: Callable[[float], Tuple[Dict[str, Tuple[float, float, float]], Tuple[float, float, float]]]):
    """Samples pose_fn(u in [0,1]) into glTF animation tracks on the Bip01 rig."""
    j = rig.j
    times = np.array([dur * i / (n_keys - 1) for i in range(n_keys)], np.float32)
    t_bv = append_bv(j, blob, times.tobytes())
    t_acc = len(j["accessors"])
    j["accessors"].append({
        "bufferView": t_bv, "componentType": 5126, "count": len(times),
        "type": "SCALAR", "min": [float(times.min())], "max": [float(times.max())],
    })

    # Collect per-bone tracks
    sample_rots, sample_t = pose_fn(0.0)
    bones = sorted(sample_rots.keys())
    rot_buf: Dict[str, List[np.ndarray]] = {b: [] for b in bones}
    pelvis_ts: List[np.ndarray] = []

    for i in range(n_keys):
        u = i / (n_keys - 1)
        rots, pd = pose_fn(u)
        for b in bones:
            rx, ry, rz = rots.get(b, (0.0, 0.0, 0.0))
            rot_buf[b].append(rig.local_q_from_world_delta(b, rx, ry, rz))
        pelvis_ts.append(rig.pelvis_local_t_from_world_delta(*pd))

    samplers = []
    channels = []
    for b in bones:
        vals = np.array(rot_buf[b], np.float32)
        v_bv = append_bv(j, blob, vals.tobytes())
        v_acc = len(j["accessors"])
        j["accessors"].append({"bufferView": v_bv, "componentType": 5126, "count": len(vals), "type": "VEC4"})
        s_idx = len(samplers)
        samplers.append({"input": t_acc, "interpolation": "LINEAR", "output": v_acc})
        channels.append({"sampler": s_idx, "target": {"node": rig.by_name[b], "path": "rotation"}})

    pvals = np.array(pelvis_ts, np.float32)
    p_bv = append_bv(j, blob, pvals.tobytes())
    p_acc = len(j["accessors"])
    j["accessors"].append({"bufferView": p_bv, "componentType": 5126, "count": len(pvals), "type": "VEC3"})
    s_idx = len(samplers)
    samplers.append({"input": t_acc, "interpolation": "LINEAR", "output": p_acc})
    channels.append({"sampler": s_idx, "target": {"node": rig.pelvis_idx, "path": "translation"}})

    j.setdefault("animations", []).append({"name": name, "samplers": samplers, "channels": channels})


def blink_amount(u: float, at: float = 0.72, width: float = 0.06) -> float:
    d = abs(u - at)
    if d >= width:
        return 0.0
    return math.sin((1.0 - d / width) * math.pi * 0.5) ** 2


def author_all_animations(rig: Bip01Rig, blob: bytearray, is_child: bool = False):
    rig.j["animations"] = []
    sc = 0.79 if is_child else 1.0
    f_relax = relaxed_fingers(0.28)
    f_loose = relaxed_fingers(0.16)
    # Rest arm vector is ~43 deg out from vertical -> +/- 0.62 rad brings arms naturally beside thighs!
    ARM_L = -0.64
    ARM_R = +0.64

    def merge(base: dict, extra: dict) -> dict:
        d = dict(base)
        d.update(extra)
        return d

    # 1. Idle (3.2s calm breathing + slight sway + natural blink!)
    def p_idle(u: float):
        br = math.sin(u * math.tau)
        bl = blink_amount(u, 0.72, 0.055)
        r = merge(f_relax, {
            "Bip01 Pelvis": (0.0, 0.015 * math.sin(u * math.tau * 0.5), 0.008 * br),
            "Bip01 Spine": (0.015 * br, 0.0, 0.0),
            "Bip01 Spine1": (0.018 * br, 0.0, 0.0),
            "Bip01 Spine2": (0.022 * br, 0.0, 0.0),
            "Bip01 Neck": (-0.01 * br, 0.0, 0.0),
            "Bip01 Head": (0.012 * br, 0.03 * math.sin(u * math.tau * 0.5), 0.0),
            "Bip01 L Clavicle": (0.0, 0.0, 0.015 * br),
            "Bip01 R Clavicle": (0.0, 0.0, -0.015 * br),
            "Bip01 L UpperArm": (0.04 + 0.015 * br, 0.0, ARM_L - 0.01 * br),
            "Bip01 L Forearm": (-0.22, 0.0, -0.04),
            "Bip01 L Hand": (0.0, 0.0, 0.05),
            "Bip01 R UpperArm": (0.04 + 0.015 * br, 0.0, ARM_R + 0.01 * br),
            "Bip01 R Forearm": (-0.22, 0.0, 0.04),
            "Bip01 R Hand": (0.0, 0.0, -0.05),
            "Bip01 L Thigh": (0.0, 0.0, -0.02),
            "Bip01 R Thigh": (0.0, 0.0, +0.02),
            "Bip01 LEyeBlinkTop": (0.55 * bl, 0.0, 0.0),
            "Bip01 REyeBlinkTop": (0.55 * bl, 0.0, 0.0),
        })
        return r, (0.0, 0.004 * br * sc, 0.0)

    add_clip(rig, blob, "Idle", 3.2, 33, p_idle)

    # 2. Walk (1.05s grounded natural human stride)
    def p_walk(u: float):
        ph = u * math.tau
        s = math.sin(ph)
        c = math.cos(ph)
        bob = abs(s) * -0.022 * sc
        l_swing = -0.44 * s
        r_swing = +0.44 * s
        l_knee = max(0.0, 0.68 * max(0.0, c) + 0.14 * max(0.0, -s))
        r_knee = max(0.0, 0.68 * max(0.0, -c) + 0.14 * max(0.0, s))
        r = merge(f_relax, {
            "Bip01 Pelvis": (0.04, 0.08 * s, 0.035 * s),
            "Bip01 Spine": (0.03, -0.04 * s, -0.018 * s),
            "Bip01 Spine1": (0.03, -0.05 * s, -0.015 * s),
            "Bip01 Spine2": (0.02, -0.06 * s, 0.0),
            "Bip01 Neck": (-0.03, 0.03 * s, 0.0),
            "Bip01 Head": (-0.02, 0.04 * s, 0.0),
            "Bip01 L UpperArm": (0.42 * s, 0.0, ARM_L),
            "Bip01 L Forearm": (-0.32 - 0.16 * max(0.0, -s), 0.0, 0.0),
            "Bip01 R UpperArm": (-0.42 * s, 0.0, ARM_R),
            "Bip01 R Forearm": (-0.32 - 0.16 * max(0.0, s), 0.0, 0.0),
            "Bip01 L Thigh": (l_swing, 0.0, -0.02),
            "Bip01 L Calf": (l_knee, 0.0, 0.0),
            "Bip01 L Foot": (-0.18 * s - 0.12 * max(0.0, c), 0.0, 0.0),
            "Bip01 R Thigh": (r_swing, 0.0, +0.02),
            "Bip01 R Calf": (r_knee, 0.0, 0.0),
            "Bip01 R Foot": (0.18 * s - 0.12 * max(0.0, -c), 0.0, 0.0),
        })
        return r, (0.0, bob, 0.0)

    add_clip(rig, blob, "Walk", 1.05, 29, p_walk)

    # 3. Run (0.68s forward lean + vigorous swing)
    def p_run(u: float):
        ph = u * math.tau
        s = math.sin(ph)
        c = math.cos(ph)
        bob = (0.5 - 0.5 * math.cos(ph * 2)) * 0.055 * sc - 0.035 * sc
        r = merge(relaxed_fingers(0.65), {
            "Bip01 Pelvis": (0.14, 0.11 * s, 0.04 * s),
            "Bip01 Spine": (0.08, -0.07 * s, 0.0),
            "Bip01 Spine1": (0.07, -0.08 * s, 0.0),
            "Bip01 Spine2": (0.06, -0.08 * s, 0.0),
            "Bip01 Neck": (-0.12, 0.04 * s, 0.0),
            "Bip01 Head": (-0.08, 0.05 * s, 0.0),
            "Bip01 L UpperArm": (0.82 * s, 0.0, ARM_L + 0.06),
            "Bip01 L Forearm": (-1.28, 0.0, 0.0),
            "Bip01 R UpperArm": (-0.82 * s, 0.0, ARM_R - 0.06),
            "Bip01 R Forearm": (-1.28, 0.0, 0.0),
            "Bip01 L Thigh": (-0.78 * s - 0.10, 0.0, -0.02),
            "Bip01 L Calf": (0.20 + 1.15 * max(0.0, c), 0.0, 0.0),
            "Bip01 L Foot": (-0.25 * s, 0.0, 0.0),
            "Bip01 R Thigh": (+0.78 * s - 0.10, 0.0, +0.02),
            "Bip01 R Calf": (0.20 + 1.15 * max(0.0, -c), 0.0, 0.0),
            "Bip01 R Foot": (+0.25 * s, 0.0, 0.0),
        })
        return r, (0.0, bob, 0.0)

    add_clip(rig, blob, "Run", 0.68, 25, p_run)

    # 4 & 5. TurnLeft / TurnRight
    for cname, sgn in (("TurnLeft", +1.0), ("TurnRight", -1.0)):
        def p_turn(u: float, sg=sgn):
            w = math.sin(u * math.pi)
            r = merge(f_relax, {
                "Bip01 Pelvis": (0.0, sg * 0.28 * w, 0.025 * math.sin(u * math.tau)),
                "Bip01 Spine": (0.02 * w, sg * 0.18 * w, 0.0),
                "Bip01 Spine2": (0.0, sg * 0.22 * w, 0.0),
                "Bip01 Neck": (0.0, sg * 0.16 * w, 0.0),
                "Bip01 Head": (0.0, sg * 0.22 * w, 0.0),
                "Bip01 L UpperArm": (0.10 * sg * w, 0.0, ARM_L),
                "Bip01 L Forearm": (-0.22, 0.0, 0.0),
                "Bip01 R UpperArm": (-0.10 * sg * w, 0.0, ARM_R),
                "Bip01 R Forearm": (-0.22, 0.0, 0.0),
                "Bip01 L Thigh": (-0.22 * w if sg > 0 else 0.08 * w, 0.0, -0.02),
                "Bip01 L Calf": (0.36 * w if sg > 0 else 0.12 * w, 0.0, 0.0),
                "Bip01 R Thigh": (-0.22 * w if sg < 0 else 0.08 * w, 0.0, +0.02),
                "Bip01 R Calf": (0.36 * w if sg < 0 else 0.12 * w, 0.0, 0.0),
            })
            return r, (0.0, -0.02 * w * sc, 0.0)
        add_clip(rig, blob, cname, 1.0, 21, p_turn)

    # 6. LookAround (3.6s cautious ward scan)
    def p_look(u: float):
        s = math.sin(u * math.tau)
        s2 = math.sin(u * math.tau * 2)
        bl = blink_amount(u, 0.48, 0.05)
        r = merge(f_relax, {
            "Bip01 Pelvis": (0.0, 0.08 * s, 0.015 * s),
            "Bip01 Spine": (0.02, 0.10 * s, 0.0),
            "Bip01 Spine2": (0.02, 0.18 * s, 0.0),
            "Bip01 Neck": (0.04 * s2, 0.22 * s, 0.0),
            "Bip01 Head": (0.07 * s2, 0.36 * s, -0.03 * s),
            "Bip01 L UpperArm": (0.04, 0.0, ARM_L),
            "Bip01 L Forearm": (-0.24, 0.0, 0.0),
            "Bip01 R UpperArm": (0.04, 0.0, ARM_R),
            "Bip01 R Forearm": (-0.24, 0.0, 0.0),
            "Bip01 LEyeBlinkTop": (0.55 * bl, 0.0, 0.0),
            "Bip01 REyeBlinkTop": (0.55 * bl, 0.0, 0.0),
        })
        return r, (0.0, 0.005 * s2 * sc, 0.0)

    add_clip(rig, blob, "LookAround", 3.6, 33, p_look)

    # 7. Interact (1.2s right hand reaching forward)
    def p_interact(u: float):
        e = math.sin(min(1.0, max(0.0, u)) * math.pi) ** 0.85
        r = merge(f_loose, {
            "Bip01 Pelvis": (0.04 * e, -0.10 * e, 0.0),
            "Bip01 Spine": (0.10 * e, -0.10 * e, 0.0),
            "Bip01 Spine2": (0.08 * e, -0.12 * e, 0.0),
            "Bip01 Neck": (-0.06 * e, 0.08 * e, 0.0),
            "Bip01 Head": (-0.05 * e, 0.10 * e, 0.0),
            "Bip01 L UpperArm": (0.10 * e, 0.0, ARM_L),
            "Bip01 L Forearm": (-0.24, 0.0, 0.0),
            "Bip01 R UpperArm": (-1.18 * e, 0.10 * e, ARM_R * (1.0 - 0.65 * e)),
            "Bip01 R Forearm": (-0.28 - 0.24 * e, 0.0, 0.0),
        })
        return r, (0.0, -0.025 * e * sc, 0.03 * e * sc)

    add_clip(rig, blob, "Interact", 1.2, 21, p_interact)

    # 8. Crouch (1.8s low stealth stance)
    def p_crouch(u: float):
        br = math.sin(u * math.tau)
        r = merge(f_relax, {
            "Bip01 Pelvis": (0.16, 0.0, 0.0),
            "Bip01 Spine": (0.16 + 0.015 * br, 0.0, 0.0),
            "Bip01 Spine2": (0.14 + 0.015 * br, 0.0, 0.0),
            "Bip01 Neck": (-0.20, 0.0, 0.0),
            "Bip01 Head": (-0.18 - 0.015 * br, 0.0, 0.0),
            "Bip01 L Thigh": (-1.08, 0.0, -0.08),
            "Bip01 L Calf": (1.58, 0.0, 0.0),
            "Bip01 L Foot": (-0.42, 0.0, 0.0),
            "Bip01 R Thigh": (-1.08, 0.0, +0.08),
            "Bip01 R Calf": (1.58, 0.0, 0.0),
            "Bip01 R Foot": (-0.42, 0.0, 0.0),
            "Bip01 L UpperArm": (-0.40, 0.0, ARM_L + 0.08),
            "Bip01 L Forearm": (-0.54, 0.0, 0.0),
            "Bip01 R UpperArm": (-0.40, 0.0, ARM_R - 0.08),
            "Bip01 R Forearm": (-0.54, 0.0, 0.0),
        })
        return r, (0.0, -0.36 * sc + 0.01 * br * sc, -0.02 * sc)

    add_clip(rig, blob, "Crouch", 1.8, 25, p_crouch)

    def aim_rot_mat(v_from: np.ndarray, v_to: np.ndarray) -> np.ndarray:
        """Minimal rotation matrix taking unit vector v_from -> unit vector v_to."""
        a = v_from / (np.linalg.norm(v_from) + 1e-12)
        b = v_to / (np.linalg.norm(v_to) + 1e-12)
        c = float(np.clip(np.dot(a, b), -1.0, 1.0))
        if c > 0.99999:
            return np.eye(3)
        if c < -0.99999:
            axis = np.cross(a, np.array([0.0, 0.0, 1.0]))
            if np.linalg.norm(axis) < 1e-5:
                axis = np.cross(a, np.array([1.0, 0.0, 0.0]))
            axis /= np.linalg.norm(axis)
            K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
            return np.eye(3) + 2.0 * (K @ K)
        v = np.cross(a, b)
        K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        return np.eye(3) + K + (K @ K) * (1.0 / (1.0 + c))

    def mat_to_euler_xyz(R: np.ndarray) -> Tuple[float, float, float]:
        """Inverse of rot_euler_xyz (Rz @ Ry @ Rx)."""
        sy = max(-1.0, min(1.0, -R[2, 0]))
        ry = math.asin(sy)
        if abs(math.cos(ry)) > 1e-5:
            rx = math.atan2(R[2, 1], R[2, 2])
            rz = math.atan2(R[1, 0], R[0, 0])
        else:
            rx = math.atan2(-R[1, 2], R[1, 1])
            rz = 0.0
        return (rx, ry, rz)

    def solve_arm_pose(side: str, base_rots: dict, pelvis_d: Tuple[float, float, float],
                       elbow_target_rel: np.ndarray, hand_target_rel: np.ndarray) -> Tuple[Tuple[float, float, float], Tuple[float, float, float]]:
        """Computes exact world-delta Euler angles (UpperArm, Forearm) placing the
        elbow and hand precisely at targets relative to the pelvis/chest."""
        ua = f"Bip01 {side} UpperArm"
        fa = f"Bip01 {side} Forearm"
        ha = f"Bip01 {side} Hand"
        # Rest bone directions in world space
        ua_rest_dir = rig.rest_world[rig.by_name[fa]][:3, 3] - rig.rest_world[rig.by_name[ua]][:3, 3]
        fa_rest_dir = rig.rest_world[rig.by_name[ha]][:3, 3] - rig.rest_world[rig.by_name[fa]][:3, 3]
        # Current shoulder position after torso rotation
        pts0 = rig.eval_fk(base_rots, pelvis_d)
        sh = pts0[ua]
        # Aim UpperArm from shoulder toward elbow_target (relative to world origin)
        R_ua = aim_rot_mat(ua_rest_dir, elbow_target_rel - sh)
        e_ua = mat_to_euler_xyz(R_ua)
        # Re-evaluate FK with UpperArm aimed to get exact actual elbow.
        # Because local_q_from_world_delta uses rest parent orientation, final
        # forearm world orientation is R_ua @ R_delta_fa @ R_fa_rest, so:
        #   R_delta_fa = R_ua.T @ aim_rot_mat(fa_rest_dir, hand_target - el)
        r1 = dict(base_rots)
        r1[ua] = e_ua
        pts1 = rig.eval_fk(r1, pelvis_d)
        el = pts1[fa]
        R_fa_world_delta = aim_rot_mat(fa_rest_dir, hand_target_rel - el)
        R_fa_delta = R_ua.T @ R_fa_world_delta
        e_fa = mat_to_euler_xyz(R_fa_delta)
        return e_ua, e_fa

    # Pre-solve exact arm poses for SitIdle & SitCry (guaranteed inside +/-0.255m armrests!)
    # Child pelvis = (0, 0.495, 0.02); adult = (0, 0.515, 0)
    seat_pelvis_y = 0.495 if is_child else 0.515
    seat_dy = seat_pelvis_y - rig.pelvis_rest_y
    seat_dz = 0.02 if is_child else 0.0

    # Base seated torso (SitIdle)
    sit_idle_torso = {
        "Bip01 Pelvis": (-0.04, 0.0, 0.0),
        "Bip01 Spine": (0.06, 0.0, 0.0),
        "Bip01 Spine1": (0.05, 0.0, 0.0),
        "Bip01 Spine2": (0.04, 0.0, 0.0),
        "Bip01 Neck": (-0.04, 0.0, 0.0),
        "Bip01 Head": (-0.04, 0.0, 0.0),
    }
    si_l_el = np.array([+0.15 * sc, 0.74 * sc + (0.08 if is_child else 0.0), 0.08 + seat_dz])
    si_r_el = np.array([-0.15 * sc, 0.74 * sc + (0.08 if is_child else 0.0), 0.08 + seat_dz])
    si_l_ha = np.array([+0.07, 0.56 if is_child else 0.60, 0.24 + seat_dz])
    si_r_ha = np.array([-0.07, 0.56 if is_child else 0.60, 0.24 + seat_dz])
    si_ua_l, si_fa_l = solve_arm_pose("L", sit_idle_torso, (0.0, seat_dy, seat_dz), si_l_el, si_l_ha)
    si_ua_r, si_fa_r = solve_arm_pose("R", sit_idle_torso, (0.0, seat_dy, seat_dz), si_r_el, si_r_ha)

    # 9. SitIdle (flush atop visitor-chair.glb seat_top = 0.420 m, hands cleanly on lap inside armrests!)
    def p_sit_idle(u: float):
        br = math.sin(u * math.tau)
        bl = blink_amount(u, 0.65, 0.05)
        r = merge(f_relax, {
            "Bip01 Pelvis": (-0.04, 0.0, 0.0),
            "Bip01 Spine": (0.06 + 0.015 * br, 0.0, 0.0),
            "Bip01 Spine1": (0.05 + 0.015 * br, 0.0, 0.0),
            "Bip01 Spine2": (0.04 + 0.015 * br, 0.0, 0.0),
            "Bip01 Neck": (-0.04, 0.03 * br, 0.0),
            "Bip01 Head": (-0.04 + 0.015 * br, 0.04 * br, 0.0),
            "Bip01 L Thigh": (-1.52, 0.0, -0.05),
            "Bip01 L Calf": (1.46, 0.0, 0.0),
            "Bip01 L Foot": (0.08, 0.0, 0.0),
            "Bip01 R Thigh": (-1.52, 0.0, +0.05),
            "Bip01 R Calf": (1.46, 0.0, 0.0),
            "Bip01 R Foot": (0.08, 0.0, 0.0),
            "Bip01 L UpperArm": si_ua_l,
            "Bip01 L Forearm": si_fa_l,
            "Bip01 R UpperArm": si_ua_r,
            "Bip01 R Forearm": si_fa_r,
            "Bip01 LEyeBlinkTop": (0.55 * bl, 0.0, 0.0),
            "Bip01 REyeBlinkTop": (0.55 * bl, 0.0, 0.0),
        })
        return r, (0.0, seat_dy + 0.004 * br, seat_dz)

    add_clip(rig, blob, "SitIdle", 2.8, 29, p_sit_idle)

    # Pre-solve exact arm pose for SitCry (elbows forward & INSIDE armrests, hands RIGHT OVER EYES!)
    sit_cry_torso = {
        "Bip01 Pelvis": (-0.02, 0.0, 0.0),
        "Bip01 Spine": (0.14, 0.0, 0.0),
        "Bip01 Spine1": (0.10, 0.0, 0.0),
        "Bip01 Spine2": (0.10, 0.0, 0.0),
        "Bip01 Neck": (0.16, 0.0, 0.0),
        "Bip01 Head": (0.16, 0.0, 0.0),
    }
    head_sc = rig.eval_fk(sit_cry_torso, (0.0, seat_dy, seat_dz))["Bip01 Head"]
    # Raise elbows high in front of chest so 0.19m forearms cup right over his eyes/forehead!
    sc_l_el = np.array([+0.11, head_sc[1] - 0.12, head_sc[2] + 0.16])
    sc_r_el = np.array([-0.11, head_sc[1] - 0.12, head_sc[2] + 0.16])
    sc_l_ha = np.array([+0.032, head_sc[1] + 0.06, head_sc[2] + 0.11])
    sc_r_ha = np.array([-0.032, head_sc[1] + 0.06, head_sc[2] + 0.11])
    sc_ua_l, sc_fa_l = solve_arm_pose("L", sit_cry_torso, (0.0, seat_dy, seat_dz), sc_l_el, sc_l_ha)
    sc_ua_r, sc_fa_r = solve_arm_pose("R", sit_cry_torso, (0.0, seat_dy, seat_dz), sc_r_el, sc_r_ha)

    # Orient BOTH hands exactly so fingertips point UP over the brow and PALMS face -Z into his eyes!
    def solve_hand_cry(side: str, ua_e, fa_e) -> Tuple[float, float, float]:
        sgn = 1.0 if side == "L" else -1.0
        ha = f"Bip01 {side} Hand"
        f1_b = f"Bip01 {side} Finger1"
        f2_b = f"Bip01 {side} Finger2"
        f4_b = f"Bip01 {side} Finger4"
        p0 = rig.eval_fk({})
        rest_f = p0[f2_b] - p0[ha]
        rest_f /= np.linalg.norm(rest_f)
        # Palm faces inward/down (-sgn*0.81, -0.59, +0.06) in rest pose
        r1 = p0[f1_b] - p0[ha]
        r4 = p0[f4_b] - p0[ha]
        rest_back = np.cross(r1, r4) if side == "L" else np.cross(r4, r1)
        rest_back /= np.linalg.norm(rest_back)
        rest_palm = -rest_back
        rest_side = np.cross(rest_f, rest_palm)
        R_rest_frame = np.column_stack([rest_f, rest_palm, rest_side])

        # Target: fingertips up & slightly inward/back toward forehead; palm facing -Z into his eyes!
        tgt_f = np.array([-0.24 * sgn, 0.90, -0.35], np.float64)
        tgt_f /= np.linalg.norm(tgt_f)
        tgt_palm = np.array([-0.28 * sgn, -0.22, -0.93], np.float64)
        tgt_palm -= np.dot(tgt_palm, tgt_f) * tgt_f
        tgt_palm /= np.linalg.norm(tgt_palm)
        tgt_side = np.cross(tgt_f, tgt_palm)
        R_tgt_frame = np.column_stack([tgt_f, tgt_palm, tgt_side])

        R_world_delta_needed = R_tgt_frame @ R_rest_frame.T
        R_parent_delta = rot_euler_xyz(*ua_e) @ rot_euler_xyz(*fa_e)
        R_hand_delta = R_parent_delta.T @ R_world_delta_needed
        return mat_to_euler_xyz(R_hand_delta)

    sc_ha_l = solve_hand_cry("L", sc_ua_l, sc_fa_l)
    sc_ha_r = solve_hand_cry("R", sc_ua_r, sc_fa_r)

    # 10. SitCry (bowed head, heaving shoulders, articulated hands cupped palms-IN over eyes/forehead!)
    def p_sit_cry(u: float):
        sob = (0.5 + 0.5 * math.sin(u * math.tau * 3.0)) ** 1.5
        r = merge(relaxed_fingers(0.22), {
            "Bip01 Pelvis": (-0.02, 0.0, 0.008 * math.sin(u * math.tau)),
            "Bip01 Spine": (0.14 + 0.03 * sob, 0.0, 0.008 * math.sin(u * math.tau)),
            "Bip01 Spine1": (0.10 + 0.03 * sob, 0.0, 0.0),
            "Bip01 Spine2": (0.10 + 0.03 * sob, 0.0, 0.0),
            "Bip01 Neck": (0.16 + 0.02 * sob, 0.0, 0.0),
            "Bip01 Head": (0.16 + 0.03 * sob, 0.03 * math.sin(u * math.tau * 2), 0.02 * math.sin(u * math.tau)),
            "Bip01 L Thigh": (-1.52, 0.0, -0.05),
            "Bip01 L Calf": (1.46, 0.0, 0.0),
            "Bip01 L Foot": (0.08, 0.0, 0.0),
            "Bip01 R Thigh": (-1.52, 0.0, +0.05),
            "Bip01 R Calf": (1.46, 0.0, 0.0),
            "Bip01 R Foot": (0.08, 0.0, 0.0),
            "Bip01 L UpperArm": sc_ua_l,
            "Bip01 L Forearm": sc_fa_l,
            "Bip01 L Hand": sc_ha_l,
            "Bip01 R UpperArm": sc_ua_r,
            "Bip01 R Forearm": sc_fa_r,
            "Bip01 R Hand": sc_ha_r,
            # Emotional facial rig: tightly shut eyelids + slightly furrowed brows!
            "Bip01 LEyeBlinkTop": (0.62, 0.0, 0.0),
            "Bip01 REyeBlinkTop": (0.62, 0.0, 0.0),
            "Bip01 LInnerEyebrow": (-0.28, 0.0, +0.22),
            "Bip01 RInnerEyebrow": (-0.28, 0.0, -0.22),
        })
        return r, (0.0, seat_dy - 0.005 * sob, seat_dz)

    add_clip(rig, blob, "SitCry", 2.2, 29, p_sit_cry)

    # 11. LieBed (exact FK match to rebuilt 2.34m adult hospital bed: flat_top=0.66m, 20deg incline, pillow=(-0.704, 0.926, 5.45))
    lie_pelvis_y = 0.745
    lie_dy = lie_pelvis_y - rig.pelvis_rest_y

    def p_lie(u: float):
        br = math.sin(u * math.tau)
        # Body reclines back at 20deg parallel to the inclined hospital backrest (-1.22 rad ~ -70deg from upright!)
        r = merge(f_relax, {
            "Bip01 Pelvis": (-1.22, 0.0, 0.0),
            "Bip01 Spine": (0.03 + 0.015 * br, 0.0, 0.0),
            "Bip01 Spine1": (0.03 + 0.015 * br, 0.0, 0.0),
            "Bip01 Spine2": (0.02 + 0.015 * br, 0.0, 0.0),
            "Bip01 Neck": (0.14, 0.08, 0.0),
            "Bip01 Head": (0.10, 0.24 + 0.04 * br, 0.0),
            # Relaxed arms resting naturally atop mattress beside hips/thighs!
            "Bip01 L UpperArm": (-0.16, 0.0, ARM_L - 0.06),
            "Bip01 L Forearm": (-0.24, +0.18, 0.0),
            "Bip01 R UpperArm": (-0.14, 0.0, ARM_R + 0.06),
            "Bip01 R Forearm": (-0.20, -0.18, 0.0),
            # Legs lie flat along the 0.66m flat mattress deck!
            "Bip01 L Thigh": (-0.34, 0.0, -0.04),
            "Bip01 L Calf": (0.06, 0.0, 0.0),
            "Bip01 L Foot": (0.20, 0.0, 0.0),
            "Bip01 R Thigh": (-0.34, 0.0, +0.04),
            "Bip01 R Calf": (0.06, 0.0, 0.0),
            "Bip01 R Foot": (0.20, 0.0, 0.0),
            # Calm gentle breathing eyes
            "Bip01 LEyeBlinkTop": (0.14 + 0.08 * blink_amount(u, 0.5, 0.08), 0.0, 0.0),
            "Bip01 REyeBlinkTop": (0.14 + 0.08 * blink_amount(u, 0.5, 0.08), 0.0, 0.0),
        })
        return r, (0.0, lie_dy + 0.004 * br, 0.0)

    add_clip(rig, blob, "LieBed", 3.2, 25, p_lie)

    # -----------------------------------------------------------------------
    # Exact parent-aware 2-bone IK + palm orientation for holding hands!
    # Bed: (0, 0, 5.45) rotY=+pi/2; adult: (-0.08, 0, 5.45) rotY=+pi/2
    #   -> adult LEFT arm (+X local) faces chair (-Z world); pillow at x in [-0.90, -0.51]
    # Chair: (-0.20, 0, 4.38) rotY=-0.18; child: (-0.20, 0, 4.38) rotY=-0.18
    # Open near-side mattress edge: z=4.96, y=0.665 (no tall rail for x in [-0.8, 0.0]).
    # -----------------------------------------------------------------------
    def rot_y_mat(theta: float) -> np.ndarray:
        c, s = math.cos(theta), math.sin(theta)
        return np.array([[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]], np.float64)

    def to_world_pt(p_l: np.ndarray, pos: Tuple[float, float, float], ry: float) -> np.ndarray:
        return np.array(pos, np.float64) + rot_y_mat(ry) @ np.asarray(p_l, np.float64)

    def to_local_pt(p_w: np.ndarray, pos: Tuple[float, float, float], ry: float) -> np.ndarray:
        return rot_y_mat(-ry) @ (np.asarray(p_w, np.float64) - np.array(pos, np.float64))

    def eval_fk_mats(rot_overrides: dict, pelvis_d: Tuple[float, float, float]) -> Dict[str, np.ndarray]:
        local_mats: Dict[int, np.ndarray] = {}
        for i, n in enumerate(rig.nodes):
            M = trs_mat(n)
            nm = n.get("name")
            if nm in rot_overrides:
                rx, ry, rz = rot_overrides[nm]
                q = rig.local_q_from_world_delta(nm, rx, ry, rz)
                s = np.array(n.get("scale", [1, 1, 1]), np.float64)
                M[:3, :3] = q_to_mat(q) * s[None, :]
            if i == rig.pelvis_idx:
                M[:3, 3] = rig.pelvis_local_t_from_world_delta(*pelvis_d)
            local_mats[i] = M
        world: Dict[int, np.ndarray] = {}
        def get_w(i: int):
            if i in world:
                return world[i]
            W = local_mats[i]
            if i in rig.parent:
                W = get_w(rig.parent[i]) @ W
            world[i] = W
            return W
        return {n.get("name"): get_w(i) for i, n in enumerate(rig.nodes) if n.get("name")}

    def solve_bone_world_rot(bone_name: str, desired_world_R: np.ndarray,
                             rot_overrides: dict, pelvis_d: Tuple[float, float, float]) -> Tuple[float, float, float]:
        idx = rig.by_name[bone_name]
        pidx = rig.parent[idx]
        pname = rig.nodes[pidx].get("name")
        Wmats = eval_fk_mats(rot_overrides, pelvis_d)
        W_parent_R = orthonormalize(Wmats[pname][:3, :3])
        R_delta = rig.rest_rot_u[pidx] @ W_parent_R.T @ desired_world_R @ rig.rest_rot_u[idx].T
        return mat_to_euler_xyz(R_delta)

    def solve_2bone_arm_exact(side: str, base_rots: dict, pelvis_d: Tuple[float, float, float],
                              hand_target_local: np.ndarray, pole_dir_local: np.ndarray):
        ua = f"Bip01 {side} UpperArm"
        fa = f"Bip01 {side} Forearm"
        ha = f"Bip01 {side} Hand"
        p_rest = rig.eval_fk({})
        L1 = float(np.linalg.norm(p_rest[fa] - p_rest[ua]))
        L2 = float(np.linalg.norm(p_rest[ha] - p_rest[fa]))
        ua_rest_dir = p_rest[fa] - p_rest[ua]
        fa_rest_dir = p_rest[ha] - p_rest[fa]
        pts0 = rig.eval_fk(base_rots, pelvis_d)
        sh = pts0[ua]
        to_t = hand_target_local - sh
        d = float(np.linalg.norm(to_t))
        d_c = min(max(d, abs(L1 - L2) + 1e-4), (L1 + L2) * 0.992)
        dir_t = to_t / (d + 1e-12)
        cos_a = float(np.clip((L1 * L1 + d_c * d_c - L2 * L2) / (2.0 * L1 * d_c), -1.0, 1.0))
        sin_a = math.sqrt(max(0.0, 1.0 - cos_a * cos_a))
        pole = pole_dir_local - np.dot(pole_dir_local, dir_t) * dir_t
        pole /= (np.linalg.norm(pole) + 1e-12)
        elbow = sh + dir_t * (L1 * cos_a) + pole * (L1 * sin_a)
        R_ua_goal = aim_rot_mat(ua_rest_dir, elbow - sh) @ rig.rest_rot_u[rig.by_name[ua]]
        e_ua = solve_bone_world_rot(ua, R_ua_goal, base_rots, pelvis_d)
        r1 = dict(base_rots)
        r1[ua] = e_ua
        el = rig.eval_fk(r1, pelvis_d)[fa]
        R_fa_goal = aim_rot_mat(fa_rest_dir, hand_target_local - el) @ rig.rest_rot_u[rig.by_name[fa]]
        e_fa = solve_bone_world_rot(fa, R_fa_goal, r1, pelvis_d)
        return e_ua, e_fa

    def solve_hand_orient_exact(side: str, rot_overrides: dict, pelvis_d: Tuple[float, float, float],
                                tgt_f_local: np.ndarray, tgt_palm_local: np.ndarray):
        ha = f"Bip01 {side} Hand"
        f1_b = f"Bip01 {side} Finger1"
        f2_b = f"Bip01 {side} Finger2"
        f4_b = f"Bip01 {side} Finger4"
        p0 = rig.eval_fk({})
        rest_f = p0[f2_b] - p0[ha]
        rest_f /= np.linalg.norm(rest_f)
        r1 = p0[f1_b] - p0[ha]
        r4 = p0[f4_b] - p0[ha]
        rest_back = np.cross(r1, r4) if side == "L" else np.cross(r4, r1)
        rest_back /= np.linalg.norm(rest_back)
        rest_palm = -rest_back
        rest_side = np.cross(rest_f, rest_palm)
        R_rest_frame = np.column_stack([rest_f, rest_palm, rest_side])
        tf = tgt_f_local / np.linalg.norm(tgt_f_local)
        tp = tgt_palm_local - np.dot(tgt_palm_local, tf) * tf
        tp /= np.linalg.norm(tp)
        ts = np.cross(tf, tp)
        R_tgt_frame = np.column_stack([tf, tp, ts])
        R_hand_goal = (R_tgt_frame @ R_rest_frame.T) @ rig.rest_rot_u[rig.by_name[ha]]
        return solve_bone_world_rot(ha, R_hand_goal, rot_overrides, pelvis_d)

    HOLD_ADULT_POS = (-0.08, 0.0, 5.45)
    HOLD_ADULT_ROT = math.pi * 0.5
    HOLD_CHILD_POS = (-0.20, 0.0, 4.38)
    HOLD_CHILD_ROT = -0.18
    # Exact world wrist target for adult LEFT hand resting right over open near-side mattress edge
    HOLD_MEET_W = np.array([-0.26, 0.77, 4.89], np.float64)
    # Matching palm center computed analytically from adult's hand direction (~0.068m along fingers from wrist)
    HOLD_ADULT_FDIR_W = np.array([0.55, -0.12, -0.82], np.float64)
    HOLD_ADULT_FDIR_W /= np.linalg.norm(HOLD_ADULT_FDIR_W)
    HOLD_PALM_W = np.array([-0.2221, 0.7613, 4.8332], np.float64)

    if not is_child:
        # 12. LieBedHoldHand (identical reclined LieBed posture + LEFT arm reaching to HOLD_MEET_W, head turned toward brother!)
        def p_lie_hold(u: float):
            br = math.sin(u * math.tau)
            bl = blink_amount(u, 0.55, 0.07)
            base_r = merge(relaxed_fingers(0.32), {
                "Bip01 Pelvis": (-1.22, 0.0, 0.0),
                "Bip01 Spine": (0.03 + 0.012 * br, 0.0, 0.0),
                "Bip01 Spine1": (0.03 + 0.012 * br, 0.0, 0.0),
                "Bip01 Spine2": (0.02 + 0.010 * br, 0.0, 0.0),
                "Bip01 Neck": (0.14, -0.10, 0.0),
                "Bip01 Head": (0.10, -0.32 + 0.03 * br, 0.0),
                # Right arm (far/south wall side) rests comfortably atop mattress
                "Bip01 R UpperArm": (-0.14, 0.0, ARM_R + 0.06),
                "Bip01 R Forearm": (-0.20, -0.18, 0.0),
                # Legs lie flat along the 0.66m flat mattress deck
                "Bip01 L Thigh": (-0.34, 0.0, -0.04),
                "Bip01 L Calf": (0.06, 0.0, 0.0),
                "Bip01 L Foot": (0.20, 0.0, 0.0),
                "Bip01 R Thigh": (-0.34, 0.0, +0.04),
                "Bip01 R Calf": (0.06, 0.0, 0.0),
                "Bip01 R Foot": (0.20, 0.0, 0.0),
                # Awake, warm, calm eyes
                "Bip01 LEyeBlinkTop": (0.08 + 0.45 * bl, 0.0, 0.0),
                "Bip01 REyeBlinkTop": (0.08 + 0.45 * bl, 0.0, 0.0),
            })
            pd = (0.0, lie_dy + 0.003 * br, 0.0)
            a_tgt_l = to_local_pt(HOLD_MEET_W, HOLD_ADULT_POS, HOLD_ADULT_ROT)
            a_pole_l = np.array([0.85, -0.50, -0.25], np.float64)
            ua_l, fa_l = solve_2bone_arm_exact("L", base_r, pd, a_tgt_l, a_pole_l)
            base_r["Bip01 L UpperArm"] = ua_l
            base_r["Bip01 L Forearm"] = fa_l
            f_l = rot_y_mat(-HOLD_ADULT_ROT) @ HOLD_ADULT_FDIR_W
            p_l = rot_y_mat(-HOLD_ADULT_ROT) @ np.array([0.12, 0.92, -0.35], np.float64)
            base_r["Bip01 L Hand"] = solve_hand_orient_exact("L", base_r, pd, f_l, p_l)
            return base_r, pd

        add_clip(rig, blob, "LieBedHoldHand", 3.2, 25, p_lie_hold)

        pts_lh = rig.eval_fk(*p_lie_hold(0.0))
        hw = to_world_pt(pts_lh["Bip01 L Hand"], HOLD_ADULT_POS, HOLD_ADULT_ROT)
        f2 = to_world_pt(pts_lh["Bip01 L Finger2"], HOLD_ADULT_POS, HOLD_ADULT_ROT)
        pc = hw + (f2 - hw) * 0.72
        el = to_world_pt(pts_lh["Bip01 L Forearm"], HOLD_ADULT_POS, HOLD_ADULT_ROT)
        hd = to_world_pt(pts_lh["Bip01 Head"], HOLD_ADULT_POS, HOLD_ADULT_ROT)
        print(f"  WORLD LieBedHoldHand (adult): Head={tuple(round(float(x),4) for x in hd)}, "
              f"L_Elbow={tuple(round(float(x),4) for x in el)}, "
              f"L_Wrist={tuple(round(float(x),4) for x in hw)}, "
              f"L_PalmCenter={tuple(round(float(x),4) for x in pc)}")
    else:
        # 12. SitHoldHand (child seated flush in oak chair at (-0.20, 0, 4.38) rotY=-0.18,
        #     leaning forward, BOTH hands gently cradling & clasping older brother's left palm!)
        def p_sit_hold(u: float):
            br = math.sin(u * math.tau)
            bl = blink_amount(u, 0.62, 0.06)
            base_r = merge(relaxed_fingers(0.56), {
                "Bip01 Pelvis": (0.05, 0.0, 0.0),
                "Bip01 Spine": (0.16 + 0.012 * br, 0.0, 0.0),
                "Bip01 Spine1": (0.13 + 0.010 * br, 0.0, 0.0),
                "Bip01 Spine2": (0.09 + 0.010 * br, 0.0, 0.0),
                "Bip01 Neck": (-0.08, 0.02, 0.0),
                "Bip01 Head": (-0.06 + 0.015 * br, 0.08, 0.0),
                "Bip01 L Thigh": (-1.52, 0.0, -0.05),
                "Bip01 L Calf": (1.46, 0.0, 0.0),
                "Bip01 L Foot": (0.08, 0.0, 0.0),
                "Bip01 R Thigh": (-1.52, 0.0, +0.05),
                "Bip01 R Calf": (1.46, 0.0, 0.0),
                "Bip01 R Foot": (0.08, 0.0, 0.0),
                # Relieved gentle smile / soft eyes
                "Bip01 LEyeBlinkTop": (0.10 + 0.45 * bl, 0.0, 0.0),
                "Bip01 REyeBlinkTop": (0.10 + 0.45 * bl, 0.0, 0.0),
            })
            pd = (0.0, seat_dy + 0.002 * br, 0.04)
            # R hand cradles right beneath adult's left palm (palm UP); L hand clasps right atop (palm DOWN)!
            specs = [
                ("R", HOLD_PALM_W + np.array([-0.020, -0.022, -0.044]), np.array([-0.35, -0.82, 0.25]),
                      np.array([-0.25, 0.22, 0.94]), np.array([0.35, 0.88, 0.30])),
                ("L", HOLD_PALM_W + np.array([+0.024, +0.028, -0.036]), np.array([+0.35, -0.82, 0.25]),
                      np.array([-0.38, -0.22, 0.90]), np.array([-0.25, -0.92, -0.25])),
            ]
            for side, tgt_w, pole_l, fdir_w, pdir_w in specs:
                tgt_l = to_local_pt(tgt_w, HOLD_CHILD_POS, HOLD_CHILD_ROT)
                ua, fa = solve_2bone_arm_exact(side, base_r, pd, tgt_l, pole_l)
                base_r[f"Bip01 {side} UpperArm"] = ua
                base_r[f"Bip01 {side} Forearm"] = fa
                f_l = rot_y_mat(-HOLD_CHILD_ROT) @ fdir_w
                p_l = rot_y_mat(-HOLD_CHILD_ROT) @ pdir_w
                base_r[f"Bip01 {side} Hand"] = solve_hand_orient_exact(side, base_r, pd, f_l, p_l)
            return base_r, pd

        add_clip(rig, blob, "SitHoldHand", 3.2, 25, p_sit_hold)

        pts_sh = rig.eval_fk(*p_sit_hold(0.0))
        hd = to_world_pt(pts_sh["Bip01 Head"], HOLD_CHILD_POS, HOLD_CHILD_ROT)
        print(f"  WORLD SitHoldHand (child): Head={tuple(round(float(x),4) for x in hd)}")
        for side in ("R", "L"):
            el_l = pts_sh[f"Bip01 {side} Forearm"]
            hw = to_world_pt(pts_sh[f"Bip01 {side} Hand"], HOLD_CHILD_POS, HOLD_CHILD_ROT)
            f2 = to_world_pt(pts_sh[f"Bip01 {side} Finger2"], HOLD_CHILD_POS, HOLD_CHILD_ROT)
            pc = hw + (f2 - hw) * 0.72
            d_palm = float(np.linalg.norm(pc - HOLD_PALM_W))
            d_wrist = float(np.linalg.norm(hw - HOLD_MEET_W))
            print(f"    {side}: elbow_local_x={el_l[0]:+.3f}, Wrist={tuple(round(float(x),4) for x in hw)}, "
                  f"PalmCenter={tuple(round(float(x),4) for x in pc)}, "
                  f"dist_to_adult_palm={d_palm:.4f}m, dist_to_adult_wrist={d_wrist:.4f}m")

    # Print FK sanity report for critical cutscene poses
    for label, fn in (("SitIdle", p_sit_idle), ("SitCry", p_sit_cry), ("LieBed", p_lie)):
        rots, pd = fn(0.0)
        pts = rig.eval_fk(rots, pd)
        print(f"  FK {label:8s} ({'child' if is_child else 'adult'}):",
              {k.replace('Bip01 ', ''): tuple(round(float(x), 3) for x in pts[k])
               for k in ('Bip01 Pelvis', 'Bip01 Head', 'Bip01 L Forearm', 'Bip01 L Hand',
                         'Bip01 R Hand', 'Bip01 L Calf', 'Bip01 L Foot', 'Bip01 L Toe0')})


# ---------------------------------------------------------------------------
# First-person arms matched directly to scanned male-adult-20 hoodie & skin!
# ---------------------------------------------------------------------------

def build_fp_arms(adult_body_color: Image.Image):
    """Creates detailed first-person forearms & hands using the real scanned
    dark-hoodie sleeve and realistic forearm skin cropped from male-adult-20."""
    w, h = adult_body_color.size
    # Real dark hoodie sleeve crop (left sleeve upper area: natural wrinkles & weave!)
    sl_crop = adult_body_color.crop((int(w * 0.04), int(h * 0.45), int(w * 0.25), int(h * 0.66))).resize((512, 512), Image.BICUBIC)
    # Real cuff trim crop
    cf_crop = adult_body_color.crop((int(w * 0.05), int(h * 0.64), int(w * 0.24), int(h * 0.70))).resize((512, 256), Image.BICUBIC)
    # Smooth seamless skin texture matched precisely to male-adult-20 forearm tone
    sk_raw = adult_body_color.crop((int(w * 0.08), int(h * 0.74), int(w * 0.20), int(h * 0.86))).resize((512, 512), Image.BICUBIC)
    sk_arr = np.asarray(sk_raw, dtype=np.float32) / 255.0
    base_tone = np.median(sk_arr.reshape(-1, 3), axis=0)
    # Build smooth subtle fine-pore skin (zero UV-edge stretching or blockiness!)
    rng = np.random.default_rng(7711)
    fine = rng.normal(0.0, 0.014, (512, 512, 1)).astype(np.float32)
    fine_im = Image.fromarray(np.clip((0.5 + fine[..., 0] * 6.0) * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.4))
    fine_n = (np.asarray(fine_im, dtype=np.float32) / 255.0 - 0.5) * 0.055
    sk_crop = Image.fromarray(np.clip((base_tone[None, None, :] + fine_n[..., None]) * 255, 0, 255).astype(np.uint8))
    # Soften sleeve slightly & keep clean stitched weave
    sl_crop = sl_crop.filter(ImageFilter.GaussianBlur(0.4))

    TEX_OUT.mkdir(parents=True, exist_ok=True)
    sl_p = TEX_OUT / "fp_rb_sleeve.png"
    cf_p = TEX_OUT / "fp_rb_cuff.png"
    sk_p = TEX_OUT / "fp_rb_skin.png"
    sl_crop.save(sl_p)
    cf_crop.save(cf_p)
    sk_crop.save(sk_p)

    # Subtle matching roughness/AO + normal maps
    def make_rough_png(path: Path, val: float, size: Tuple[int, int]):
        a = np.zeros((size[1], size[0], 3), np.uint8)
        a[..., 0] = 232
        a[..., 1] = int(val * 255)
        a[..., 2] = 0
        Image.fromarray(a).save(path)

    sl_o = TEX_OUT / "fp_rb_sleeve_orm.png"
    sk_o = TEX_OUT / "fp_rb_skin_orm.png"
    make_rough_png(sl_o, 0.90, (256, 256))
    make_rough_png(sk_o, 0.56, (256, 256))

    sleeve_mat = PBRMaterial(name="fp_rb_sleeve", base_color_factor=(1, 1, 1, 1), albedo_path=sl_p, orm_path=sl_o)
    cuff_mat = PBRMaterial(name="fp_rb_cuff", base_color_factor=(0.88, 0.88, 0.88, 1), albedo_path=cf_p, orm_path=sl_o)
    skin_mat = PBRMaterial(name="fp_rb_skin", base_color_factor=(1, 1, 1, 1), albedo_path=sk_p, orm_path=sk_o)

    def make_arm(side: int) -> SceneNode:
        sgn = float(side)
        pts = catmull_rom([
            (sgn * 0.31, -0.35, 0.12),
            (sgn * 0.28, -0.29, -0.08),
            (sgn * 0.24, -0.25, -0.26),
        ], samples_per_seg=10)
        # Tapered sleeve with subtle cloth wrinkle rings
        rads = []
        for i in range(len(pts)):
            u = i / (len(pts) - 1)
            wrinkle = 0.0022 * math.sin(u * math.tau * 5.0)
            rads.append(0.064 * (1 - u) + 0.043 * u + wrinkle)
        sleeve = sweep_tube(pts, rads, segs=26, cap=True, uv_scale=2.2)
        cuff = cylinder(0.044, 0.047, 0.052, segs=26).rotate_euler(rx=math.pi * 0.46).translate(sgn * 0.236, -0.245, -0.282)
        wrist = cylinder(0.029, 0.032, 0.058, segs=20).rotate_euler(rx=math.pi * 0.46).translate(sgn * 0.228, -0.238, -0.326)
        palm = beveled_box(0.068, 0.022, 0.084, bevel=0.010).rotate_euler(rx=-0.16).translate(sgn * 0.222, -0.232, -0.386)
        # Sculpted tapered fingers with knuckles!
        parts = [(sleeve, sleeve_mat), (cuff, cuff_mat), (wrist, skin_mat), (palm, skin_mat)]
        for fx, flen, r_f in [(-0.025, 0.072, 0.0076), (-0.008, 0.082, 0.0080), (0.009, 0.077, 0.0078), (0.025, 0.062, 0.0070)]:
            fpath = catmull_rom([
                (sgn * 0.222 + fx * sgn, -0.235, -0.422),
                (sgn * 0.222 + fx * sgn, -0.243, -0.422 - flen * 0.50),
                (sgn * 0.222 + fx * sgn, -0.266, -0.422 - flen * 0.94),
            ], 8)
            fr = [r_f * (1.0 - 0.30 * (k / (len(fpath) - 1))) for k in range(len(fpath))]
            parts.append((sweep_tube(fpath, fr, segs=14), skin_mat))
        tpath = catmull_rom([
            (sgn * (0.222 - 0.030), -0.236, -0.365),
            (sgn * (0.222 - 0.044), -0.243, -0.398),
            (sgn * (0.222 - 0.048), -0.260, -0.426),
        ], 8)
        parts.append((sweep_tube(tpath, np.linspace(0.0102, 0.0072, len(tpath)), segs=14), skin_mat))

        nd = SceneNode(name="Arm_L" if side < 0 else "Arm_R")
        for mesh, mat in parts:
            nd.mesh_parts.append((mesh, mat))
        return nd

    b = GLBBuilder("player-fp-arms")
    b.add_node(make_arm(-1))
    b.add_node(make_arm(1))
    b.add_animation(AnimClip("Idle", [
        AnimTrack("Arm_L", "translation", [0.0, 1.4, 2.8], [(0, 0, 0), (0, 0.007, 0), (0, 0, 0)]),
        AnimTrack("Arm_R", "translation", [0.0, 1.4, 2.8], [(0, 0, 0), (0, 0.007, 0), (0, 0, 0)]),
    ]))
    b.add_animation(AnimClip("Walk", [
        AnimTrack("Arm_L", "translation", [0.0, 0.25, 0.5, 0.75, 1.0], [
            (0, 0, 0), (0.006, 0.015, -0.014), (0, 0, 0), (-0.006, 0.015, 0.011), (0, 0, 0),
        ]),
        AnimTrack("Arm_R", "translation", [0.0, 0.25, 0.5, 0.75, 1.0], [
            (0, 0, 0), (-0.006, 0.015, 0.011), (0, 0, 0), (0.006, 0.015, -0.014), (0, 0, 0),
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
    print("[RB] player-fp-arms.glb:", st)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def build_all():
    print("[RB] Building protagonist (male-adult-20)...")
    aj, ablob = load_glb(ADULT_SRC)
    ablob, adult_body_col = repack_textures(aj, ablob, is_child=False)
    aj["asset"]["generator"] = "EchoesOfUs-RocketboxPipeline/1.0 (Microsoft Rocketbox male-adult-20, MIT)"
    arig = Bip01Rig(aj)
    author_all_animations(arig, ablob, is_child=False)
    p_stats = save_glb(aj, ablob, OUT_DIR / "player-character.glb")
    print("[RB] player-character.glb:", p_stats)

    # Echo character (identical realistic human scan, skeleton & 11 clips; EchoShader ages & tints it)
    ej = copy.deepcopy(aj)
    eblob = bytearray(ablob)
    for m in ej["materials"]:
        m["name"] = f"Echo_{m.get('name', 'mat')}"
    ej["asset"]["generator"] = "EchoesOfUs-RocketboxPipeline/1.0 (Echo solid human variant, MIT)"
    e_stats = save_glb(ej, eblob, OUT_DIR / "echo-character.glb")
    print("[RB] echo-character.glb:", e_stats)

    print("[RB] Building younger brother (male-child-01)...")
    cj, cblob = load_glb(CHILD_SRC)
    cblob, _ = repack_textures(cj, cblob, is_child=True)
    cj["asset"]["generator"] = "EchoesOfUs-RocketboxPipeline/1.0 (Microsoft Rocketbox male-child-01, MIT)"
    crig = Bip01Rig(cj)
    author_all_animations(crig, cblob, is_child=True)
    b_stats = save_glb(cj, cblob, OUT_DIR / "younger-brother.glb")
    print("[RB] younger-brother.glb:", b_stats)

    print("[RB] Building matching first-person arms...")
    build_fp_arms(adult_body_col)


if __name__ == "__main__":
    build_all()
