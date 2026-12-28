"""
Echoes of Us — Pure-Python PBR/Shaded GLB Preview Renderer & Strict Auditor.

Reads every .glb under public/assets/models/, validates glTF 2.0 structure,
decodes vertex positions, normals, UVs, node hierarchy transforms, and embedded
albedo textures, computes exact world bounding boxes (for accurate colliders!),
and rasterizes studio-lit 3/4 view preview PNGs into public/assets/previews/
plus category contact sheets and a JSON audit manifest (asset_audit.json).
"""

from __future__ import annotations

import io
import json
import math
import struct
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

MODELS_ROOT = Path(r"d:\Echoes-Of-Us\public\assets\models")
PREV_ROOT = Path(r"d:\Echoes-Of-Us\public\assets\previews")
AUDIT_JSON = Path(r"d:\Echoes-Of-Us\scripts\asset_pipeline\asset_audit.json")


def _load_font(size: int):
    for c in (r"C:\Windows\Fonts\consolab.ttf", r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"):
        if Path(c).exists():
            try:
                return ImageFont.truetype(c, size)
            except Exception:
                pass
    return ImageFont.load_default()


def _quat_mat4(q) -> np.ndarray:
    x, y, z, w = q
    M = np.eye(4, dtype=np.float32)
    M[0, 0] = 1 - 2 * (y * y + z * z)
    M[0, 1] = 2 * (x * y - z * w)
    M[0, 2] = 2 * (x * z + y * w)
    M[1, 0] = 2 * (x * y + z * w)
    M[1, 1] = 1 - 2 * (x * x + z * z)
    M[1, 2] = 2 * (y * z - x * w)
    M[2, 0] = 2 * (x * z - y * w)
    M[2, 1] = 2 * (y * z + x * w)
    M[2, 2] = 1 - 2 * (x * x + y * y)
    return M


def _node_local_mat4(nd: dict) -> np.ndarray:
    if "matrix" in nd:
        return np.array(nd["matrix"], dtype=np.float32).reshape(4, 4).T
    M = np.eye(4, dtype=np.float32)
    s = nd.get("scale", [1, 1, 1])
    S = np.diag([s[0], s[1], s[2], 1.0]).astype(np.float32)
    R = _quat_mat4(nd.get("rotation", [0, 0, 0, 1]))
    T = np.eye(4, dtype=np.float32)
    T[:3, 3] = nd.get("translation", [0, 0, 0])
    return T @ R @ S


def _read_accessor(j: dict, blob: bytes, idx: int) -> np.ndarray:
    acc = j["accessors"][idx]
    bv = j["bufferViews"][acc["bufferView"]]
    off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    comp = acc["componentType"]
    dt_map = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    k_map = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
    dtype = dt_map[comp]
    k = k_map[acc["type"]]
    cnt = acc["count"]
    stride = bv.get("byteStride", 0)
    item_sz = np.dtype(dtype).itemsize * k
    if stride and stride != item_sz:
        out = np.empty((cnt, k), dtype=dtype)
        for i in range(cnt):
            out[i] = np.frombuffer(blob, dtype=dtype, count=k, offset=off + i * stride)
        return out
    arr = np.frombuffer(blob, dtype=dtype, count=cnt * k, offset=off)
    return arr.reshape(cnt, k) if k > 1 else arr


def _decode_glb_scene(path: Path):
    raw = path.read_bytes()
    magic, ver, length = struct.unpack_from("<4sII", raw, 0)
    assert magic == b"glTF" and ver == 2 and length == len(raw), f"Invalid GLB {path}"
    clen, _ = struct.unpack_from("<II", raw, 12)
    j = json.loads(raw[20:20 + clen].decode("utf-8"))
    blen, _ = struct.unpack_from("<II", raw, 20 + clen)
    blob = raw[28 + clen:28 + clen + blen]

    # Decode textures (JPEG/PNG only; skip KTX2)
    tex_imgs: Dict[int, np.ndarray] = {}
    bvs = j.get("bufferViews", [])
    imgs = j.get("images", [])
    for ti, tx in enumerate(j.get("textures", [])):
        si = tx.get("source")
        if si is None or si >= len(imgs):
            continue
        im = imgs[si]
        if im.get("mimeType") not in ("image/jpeg", "image/png") or "bufferView" not in im:
            continue
        bv = bvs[im["bufferView"]]
        data = blob[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]]
        try:
            pil = Image.open(io.BytesIO(data)).convert("RGB")
            pil.thumbnail((256, 256))
            tex_imgs[ti] = np.asarray(pil, dtype=np.float32) / 255.0
        except Exception:
            pass

    mats = j.get("materials", [])
    meshes = j.get("meshes", [])
    nodes = j.get("nodes", [])
    scenes = j.get("scenes", [{"nodes": list(range(len(nodes)))}])
    roots = scenes[j.get("scene", 0)].get("nodes", [])

    # Traverse world matrices & collect draw batches
    batches = []  # (pos_w, nrm_w, uv, tris, base_col, tex_arr, alpha, rough, metal)
    def walk(ni: int, parent_m: np.ndarray):
        nd = nodes[ni]
        wm = parent_m @ _node_local_mat4(nd)
        if "mesh" in nd:
            m = meshes[nd["mesh"]]
            nmat = np.linalg.inv(wm[:3, :3]).T if abs(np.linalg.det(wm[:3, :3])) > 1e-8 else wm[:3, :3]
            for pr in m.get("primitives", []):
                attrs = pr.get("attributes", {})
                if "POSITION" not in attrs:
                    continue
                pos = _read_accessor(j, blob, attrs["POSITION"]).astype(np.float32)
                ones = np.ones((len(pos), 1), np.float32)
                pw = (np.hstack([pos, ones]) @ wm.T)[:, :3]
                if "NORMAL" in attrs:
                    nrm = _read_accessor(j, blob, attrs["NORMAL"]).astype(np.float32)
                    nw = nrm @ nmat.T
                    ln = np.linalg.norm(nw, axis=1, keepdims=True)
                    nw = nw / np.maximum(ln, 1e-8)
                else:
                    nw = np.tile(np.array([0, 1, 0], np.float32), (len(pos), 1))
                uv = _read_accessor(j, blob, attrs["TEXCOORD_0"]).astype(np.float32) if "TEXCOORD_0" in attrs else np.zeros((len(pos), 2), np.float32)
                if "indices" in pr:
                    ind = _read_accessor(j, blob, pr["indices"]).astype(np.int32).ravel()
                else:
                    ind = np.arange(len(pos), dtype=np.int32)
                tris = ind.reshape(-1, 3)

                mi = pr.get("material", -1)
                mt = mats[mi] if 0 <= mi < len(mats) else {}
                pbr = mt.get("pbrMetallicRoughness", {})
                bc = np.array(pbr.get("baseColorFactor", [0.8, 0.8, 0.8, 1.0]), np.float32)
                em = np.array(mt.get("emissiveFactor", [0.0, 0.0, 0.0]), np.float32)
                tex = None
                if "baseColorTexture" in pbr:
                    tex = tex_imgs.get(pbr["baseColorTexture"]["index"])
                batches.append((pw, nw, uv, tris, bc, tex, em, float(pbr.get("roughnessFactor", 0.6)), float(pbr.get("metallicFactor", 0.0))))
        for ch in nd.get("children", []):
            walk(ch, wm)

    for r in roots:
        walk(r, np.eye(4, dtype=np.float32))

    # Metadata summary
    total_v = sum(len(b[0]) for b in batches)
    total_t = sum(len(b[3]) for b in batches)
    if batches:
        all_p = np.vstack([b[0] for b in batches])
        bmin = all_p.min(axis=0)
        bmax = all_p.max(axis=0)
    else:
        bmin = np.zeros(3, np.float32)
        bmax = np.zeros(3, np.float32)

    meta = {
        "file": path.name,
        "category": path.parent.name,
        "rel_path": str(path.relative_to(MODELS_ROOT.parent.parent)).replace("\\", "/"),
        "kb": round(len(raw) / 1024, 1),
        "verts": int(total_v),
        "tris": int(total_t),
        "materials": len(mats),
        "images": len(imgs),
        "skins": len(j.get("skins", [])),
        "joints": len(j["skins"][0]["joints"]) if j.get("skins") else 0,
        "animations": [a.get("name", "?") for a in j.get("animations", [])],
        "bbox_min": [round(float(x), 3) for x in bmin],
        "bbox_max": [round(float(x), 3) for x in bmax],
        "size_m": [round(float(bmax[k] - bmin[k]), 3) for k in range(3)],
        "has_normals": any("NORMAL" in pr.get("attributes", {}) for m in meshes for pr in m.get("primitives", [])),
        "has_uvs": any("TEXCOORD_0" in pr.get("attributes", {}) for m in meshes for pr in m.get("primitives", [])),
        "extensions": j.get("extensionsUsed", []),
    }
    return batches, bmin, bmax, meta


def render_batches(batches, bmin: np.ndarray, bmax: np.ndarray,
                   size: Tuple[int, int] = (440, 340),
                   az_deg: float = 34.0, el_deg: float = 20.0) -> Image.Image:
    """Fast vectorized painter's-sorted lit 3D preview renderer with embedded albedo textures."""
    W, H = size
    # Subtle dark studio gradient background matching Echoes of Us aesthetic
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    bg = np.zeros((H, W, 3), dtype=np.float32)
    bg[..., 0] = 0.08 + 0.09 * (1.0 - yy)
    bg[..., 1] = 0.11 + 0.11 * (1.0 - yy)
    bg[..., 2] = 0.13 + 0.12 * (1.0 - yy)
    im = Image.fromarray(np.clip(bg * 255, 0, 255).astype(np.uint8))
    dr = ImageDraw.Draw(im)

    if not batches:
        return im

    center = (bmin + bmax) * 0.5
    ext = bmax - bmin
    radius = float(np.linalg.norm(ext) * 0.5)
    if radius < 1e-4:
        return im

    az = math.radians(az_deg)
    el = math.radians(el_deg)
    # Camera looks from (+az, +el) toward center
    cam_dir = np.array([
        math.cos(el) * math.sin(az),
        math.sin(el),
        math.cos(el) * math.cos(az),
    ], np.float32)
    right = np.cross(np.array([0, 1, 0], np.float32), cam_dir)
    right /= max(float(np.linalg.norm(right)), 1e-6)
    up = np.cross(cam_dir, right)
    up /= max(float(np.linalg.norm(up)), 1e-6)

    scale = min(W, H) * 0.41 / max(radius, 0.05)

    # Studio 3-point lighting in world space
    l_key = np.array([0.55, 0.72, 0.42], np.float32); l_key /= np.linalg.norm(l_key)
    l_rim = np.array([-0.68, 0.40, -0.61], np.float32); l_rim /= np.linalg.norm(l_rim)

    # Collect triangles for painter's sort (thin/downsample ultra-dense meshes slightly if >8000 tris for speed)
    draw_list = []
    for pw, nw, uv, tris, bc, tex, em, rough, metal in batches:
        step = max(1, len(tris) // 4500) if len(tris) > 6500 else 1
        ts = tris[::step]
        v0, v1, v2 = pw[ts[:, 0]] - center, pw[ts[:, 1]] - center, pw[ts[:, 2]] - center
        fn = np.cross(v1 - v0, v2 - v0)
        fl = np.linalg.norm(fn, axis=1, keepdims=True)
        fn = fn / np.maximum(fl, 1e-8)
        vn = (nw[ts[:, 0]] + nw[ts[:, 1]] + nw[ts[:, 2]]) / 3.0
        vnl = np.linalg.norm(vn, axis=1, keepdims=True)
        vn = np.where(vnl > 1e-5, vn / np.maximum(vnl, 1e-6), fn)

        cent = (v0 + v1 + v2) / 3.0
        depth = cent @ cam_dir
        # Soft back-face culling for opaque solids
        if bc[3] >= 0.95:
            vis = (fn @ cam_dir > -0.15) | (vn @ cam_dir > -0.15)
        else:
            vis = np.ones(len(ts), dtype=bool)
        if not np.any(vis):
            continue
        v0, v1, v2, vn, depth = v0[vis], v1[vis], v2[vis], vn[vis], depth[vis]
        tuv = ((uv[ts[:, 0]] + uv[ts[:, 1]] + uv[ts[:, 2]]) / 3.0)[vis]

        # Sample texture color per triangle centroid
        if tex is not None:
            th, tw = tex.shape[:2]
            tx = (np.mod(tuv[:, 0], 1.0) * (tw - 1)).astype(np.int32)
            ty = (np.mod(tuv[:, 1], 1.0) * (th - 1)).astype(np.int32)
            col = tex[ty, tx] * bc[:3]
        else:
            col = np.tile(bc[:3], (len(v0), 1))

        # Studio Blinn-Phong shading
        ndlk = np.clip(vn @ l_key, 0.0, 1.0)[:, None]
        ndlr = np.clip(vn @ l_rim, 0.0, 1.0)[:, None]
        hemi = (vn[:, 1:2] * 0.5 + 0.5)
        hv = l_key + cam_dir; hv /= np.linalg.norm(hv)
        spec_pow = 8.0 + (1.0 - rough) * 42.0
        spec = (np.clip(vn @ hv, 0.0, 1.0) ** spec_pow)[:, None] * (0.15 + 0.55 * metal + (1.0 - rough) * 0.25)

        ambient = 0.24 + 0.18 * hemi
        lit = col * (ambient + ndlk * np.array([1.0, 0.97, 0.92]) * 0.88 + ndlr * np.array([0.62, 0.78, 0.90]) * 0.42)
        lit = lit + spec * (0.6 * col + 0.4) + em * 0.85
        # Subtle gamma-ish tone map
        lit = np.clip(lit ** 0.88, 0.0, 1.0)
        rgb = (lit * 255.0).astype(np.uint8)

        # Orthographic-perspective projection
        for i in range(len(v0)):
            p2 = []
            for p in (v0[i], v1[i], v2[i]):
                sx = W * 0.5 + float(p @ right) * scale
                sy = H * 0.52 - float(p @ up) * scale
                p2.append((sx, sy))
            draw_list.append((float(depth[i]), p2, (int(rgb[i, 0]), int(rgb[i, 1]), int(rgb[i, 2]))))

    draw_list.sort(key=lambda x: x[0])
    # Draw floor shadow ellipse subtly
    dr.ellipse((W * 0.22, H * 0.79, W * 0.78, H * 0.90), fill=(14, 18, 22))
    for _, pts, c in draw_list:
        dr.polygon(pts, fill=c)
    return im


def run_audit_and_previews():
    PREV_ROOT.mkdir(parents=True, exist_ok=True)
    font_sm = _load_font(12)
    font_hdr = _load_font(16)
    audit = []
    by_cat: Dict[str, List[Tuple[str, Image.Image, dict]]] = {}

    for glb in sorted(MODELS_ROOT.rglob("*.glb")):
        cat = glb.parent.name
        batches, bmin, bmax, meta = _decode_glb_scene(glb)
        audit.append(meta)
        # Render slightly rotated front-3/4 for wall items, elevated 3/4 for floor items
        az = 22.0 if cat in ("puzzle", "environment") else 36.0
        el = 18.0 if cat != "characters" else 10.0
        img = render_batches(batches, bmin, bmax, size=(420, 320), az_deg=az, el_deg=el)

        # Save standalone preview with subtle caption footer for hero assets
        card = Image.new("RGB", (420, 360), (16, 22, 27))
        card.paste(img, (0, 0))
        cd = ImageDraw.Draw(card)
        cd.rectangle((0, 320, 420, 360), fill=(12, 17, 22))
        cd.text((10, 326), glb.stem, fill=(224, 236, 240), font=font_sm)
        sz = meta["size_m"]
        cd.text((10, 343), f"{meta['tris']} tris · {meta['kb']} KB · {sz[0]}x{sz[1]}x{sz[2]}m", fill=(142, 170, 182), font=font_sm)
        card.save(PREV_ROOT / f"{cat}_{glb.stem}.png", optimize=True)
        by_cat.setdefault(cat, []).append((glb.stem, card, meta))
        print(f"[AUDIT] {cat}/{glb.name}: tris={meta['tris']} kb={meta['kb']} size={meta['size_m']} anims={meta['animations']}")

    # Generate category contact sheets
    for cat, items in by_cat.items():
        cols = min(4, len(items))
        rows = math.ceil(len(items) / cols)
        sheet = Image.new("RGB", (cols * 432 + 12, rows * 372 + 48), (10, 14, 18))
        sd = ImageDraw.Draw(sheet)
        sd.text((16, 14), f"ECHOES OF US — {cat.upper()} ASSET PACK ({len(items)} models)", fill=(208, 228, 235), font=font_hdr)
        for idx, (_, card, _) in enumerate(items):
            r, c = divmod(idx, cols)
            sheet.paste(card, (12 + c * 432, 46 + r * 372))
        sheet.save(PREV_ROOT / f"overview_{cat}.png", optimize=True)
        print(f"[SHEET] overview_{cat}.png ({cols}x{rows})")

    AUDIT_JSON.write_text(json.dumps(audit, indent=2), encoding="utf-8")
    print(f"[AUDIT] Complete: {len(audit)} GLBs audited -> {AUDIT_JSON}")


if __name__ == "__main__":
    run_audit_and_previews()
