"""
Echoes of Us — Realistic Procedural PBR Texture Library Generator.

Generates seamless tileable PBR texture sets (albedo, normal [OpenGL +Y],
roughness, metallic, ao, and emissive where needed) plus bespoke artwork maps
(ECG monitor display, wall clock dial, patient chart, noticeboard memos,
EXIT sign, door stencil, hazard plate, electrical warning, grime decals).

All textures are written to:
  public/assets/textures/<material_name>/{albedo,normal,roughness,metallic,ao[,emissive]}.png
plus packed glTF metallic-roughness-ao helper (ORM: R=AO, G=Roughness, B=Metallic).
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT_ROOT = Path(r"d:\Echoes-Of-Us\public\assets\textures")


# ---------------------------------------------------------------------------
# Fast vectorized seamless noise & image synthesis helpers (NumPy + Pillow)
# ---------------------------------------------------------------------------

def _rng(seed: int) -> np.random.Generator:
    return np.random.default_rng(seed)


def tileable_value_noise(h: int, w: int, gy: int, gx: int, seed: int) -> np.ndarray:
    """Periodic bilinear-quintic value noise in [0, 1]."""
    g = _rng(seed).random((gy, gx), dtype=np.float32)
    yy = np.linspace(0.0, gy, h, endpoint=False, dtype=np.float32)
    xx = np.linspace(0.0, gx, w, endpoint=False, dtype=np.float32)
    iy0 = np.floor(yy).astype(np.int32) % gy
    ix0 = np.floor(xx).astype(np.int32) % gx
    iy1 = (iy0 + 1) % gy
    ix1 = (ix0 + 1) % gx
    fy = yy - np.floor(yy)
    fx = xx - np.floor(xx)
    # Quintic smoothstep
    sy = fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0)
    sx = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0)
    c00 = g[iy0[:, None], ix0[None, :]]
    c10 = g[iy0[:, None], ix1[None, :]]
    c01 = g[iy1[:, None], ix0[None, :]]
    c11 = g[iy1[:, None], ix1[None, :]]
    nx0 = c00 + (c10 - c00) * sx[None, :]
    nx1 = c01 + (c11 - c01) * sx[None, :]
    return nx0 + (nx1 - nx0) * sy[:, None]


def fbm(h: int, w: int, base_freq: int = 4, octaves: int = 5,
        persistence: float = 0.5, seed: int = 1, stretch_x: float = 1.0) -> np.ndarray:
    """Seamless multi-octave fractal Brownian motion normalized to [0, 1]."""
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 1.0
    norm = 0.0
    freq_y = base_freq
    freq_x = max(1, int(round(base_freq * stretch_x)))
    for o in range(octaves):
        acc += amp * tileable_value_noise(h, w, min(freq_y, h), min(freq_x, w), seed + o * 97)
        norm += amp
        amp *= persistence
        freq_y *= 2
        freq_x *= 2
    out = acc / max(norm, 1e-6)
    mn, mx = float(out.min()), float(out.max())
    return (out - mn) / max(mx - mn, 1e-6)


def tileable_voronoi(h: int, w: int, cells: int, seed: int) -> Tuple[np.ndarray, np.ndarray]:
    """Periodic Voronoi returning (f1, f2 - f1) normalized to ~[0, 1]."""
    r = _rng(seed)
    pts = r.random((cells, cells, 2), dtype=np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    yy = yy / h * cells
    xx = xx / w * cells
    cy = np.floor(yy).astype(np.int32)
    cx = np.floor(xx).astype(np.int32)
    f1 = np.full((h, w), 10.0, dtype=np.float32)
    f2 = np.full((h, w), 10.0, dtype=np.float32)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ny = (cy + dy) % cells
            nx = (cx + dx) % cells
            py = cy + dy + pts[ny, nx, 0]
            px = cx + dx + pts[ny, nx, 1]
            d = np.sqrt((yy - py) ** 2 + (xx - px) ** 2)
            mask1 = d < f1
            f2 = np.where(mask1, f1, np.minimum(f2, d))
            f1 = np.where(mask1, d, f1)
    return np.clip(f1, 0.0, 1.0), np.clip(f2 - f1, 0.0, 1.0)


def height_to_normal(height: np.ndarray, strength: float = 2.0, tile: bool = True) -> np.ndarray:
    """Sobel height-to-tangent-space normal map (OpenGL +Y up) as uint8 RGB."""
    mode = "wrap" if tile else "edge"
    p = np.pad(height.astype(np.float32), 1, mode=mode)
    dx = (
        (p[:-2, 2:] + 2.0 * p[1:-1, 2:] + p[2:, 2:])
        - (p[:-2, :-2] + 2.0 * p[1:-1, :-2] + p[2:, :-2])
    ) * 0.25
    # OpenGL +Y points UP (smaller image row index)
    dy = (
        (p[:-2, :-2] + 2.0 * p[:-2, 1:-1] + p[:-2, 2:])
        - (p[2:, :-2] + 2.0 * p[2:, 1:-1] + p[2:, 2:])
    ) * 0.25
    nx = -dx * strength
    ny = -dy * strength
    nz = np.ones_like(nx)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    rgb = np.stack([
        (nx * inv_len * 0.5 + 0.5),
        (ny * inv_len * 0.5 + 0.5),
        (nz * inv_len * 0.5 + 0.5),
    ], axis=-1)
    return np.clip(rgb * 255.0, 0, 255).astype(np.uint8)


def hex_rgb(h: str) -> np.ndarray:
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float32)


def lerp(a, b, t):
    return a + (b - a) * np.clip(t, 0.0, 1.0)


def smoothstep(e0: float, e1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - e0) / max(e1 - e0, 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def add_scratches(size: int, count: int, seed: int, length_range=(0.06, 0.35),
                  width_range=(1, 2), strength: float = 0.5, horiz_bias: bool = False) -> np.ndarray:
    """Periodic scratch mask in [0, 1]."""
    img = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(img)
    r = _rng(seed)
    for _ in range(count):
        x0 = float(r.random() * size)
        y0 = float(r.random() * size)
        ang = (r.normal(0.0, 0.14) if horiz_bias else r.random() * math.tau)
        ln = float(r.uniform(*length_range) * size)
        w = int(r.integers(width_range[0], width_range[1] + 1))
        val = int(np.clip(r.uniform(0.35, 1.0) * 255 * strength, 0, 255))
        x1 = x0 + math.cos(ang) * ln
        y1 = y0 + math.sin(ang) * ln
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                draw.line((x0 + ox, y0 + oy, x1 + ox, y1 + oy), fill=val, width=w)
    img = img.filter(ImageFilter.GaussianBlur(radius=0.6))
    return np.asarray(img, dtype=np.float32) / 255.0


def save_pbr_set(name: str, albedo: np.ndarray, height: np.ndarray, roughness: np.ndarray,
                 metallic: np.ndarray, ao: np.ndarray, normal_strength: float = 2.4,
                 tile: bool = True, emissive: np.ndarray | None = None) -> Dict[str, Path]:
    d = OUT_ROOT / name
    d.mkdir(parents=True, exist_ok=True)
    paths: Dict[str, Path] = {}

    alb_u8 = np.clip(albedo * 255.0, 0, 255).astype(np.uint8)
    nrm_u8 = height_to_normal(height, strength=normal_strength, tile=tile)
    rgh_u8 = np.clip(roughness * 255.0, 0, 255).astype(np.uint8)
    met_u8 = np.clip(metallic * 255.0, 0, 255).astype(np.uint8)
    ao_u8 = np.clip(ao * 255.0, 0, 255).astype(np.uint8)
    orm_u8 = np.stack([ao_u8, rgh_u8, met_u8], axis=-1)

    for key, arr in [
        ("albedo", alb_u8),
        ("normal", nrm_u8),
        ("roughness", rgh_u8),
        ("metallic", met_u8),
        ("ao", ao_u8),
        ("orm", orm_u8),
    ]:
        p = d / f"{key}.png"
        Image.fromarray(arr).save(p, optimize=True)
        paths[key] = p

    if emissive is not None:
        em_u8 = np.clip(emissive * 255.0, 0, 255).astype(np.uint8)
        p = d / "emissive.png"
        Image.fromarray(em_u8).save(p, optimize=True)
        paths["emissive"] = p

    return paths


def _load_font(size: int, bold: bool = False):
    candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\consolab.ttf" if bold else r"C:\Windows\Fonts\consola.ttf",
    ]
    for c in candidates:
        if Path(c).exists():
            try:
                return ImageFont.truetype(c, size)
            except Exception:
                pass
    return ImageFont.load_default()


# ---------------------------------------------------------------------------
# Hero architectural & institutional PBR materials
# ---------------------------------------------------------------------------

def gen_ward_wall_plaster(size: int = 2048):
    """Upper abandoned ward painted plaster with organic stains, subtle hairline cracks, and grime."""
    n1 = fbm(size, size, 4, 6, 0.52, seed=101)
    n2 = fbm(size, size, 12, 5, 0.55, seed=202)
    fine = fbm(size, size, 32, 4, 0.5, seed=303)
    streak = fbm(size, size, 6, 5, 0.55, seed=404, stretch_x=4.5)
    # Organic domain-warped hairline cracks (no rigid Voronoi hexagons)
    warp = fbm(size, size, 8, 4, 0.55, seed=509)
    ridge = np.abs(fbm(size, size, 9, 5, 0.56, seed=505) * 0.65 + warp * 0.35 - 0.5)
    cracks = (1.0 - smoothstep(0.002, 0.011, ridge)) * smoothstep(0.62, 0.86, n1)

    base = hex_rgb("#a0a7a3")
    stain = hex_rgb("#79776a")
    damp = hex_rgb("#68726d")
    crack_col = hex_rgb("#535856")

    alb = lerp(base[None, None, :], stain[None, None, :], (n1 * 0.42 + streak * 0.32)[..., None] * 0.48)
    alb = lerp(alb, damp[None, None, :], (smoothstep(0.60, 0.94, streak) * 0.34)[..., None])
    alb += (fine[..., None] - 0.5) * 0.042
    alb = lerp(alb, crack_col[None, None, :], cracks[..., None] * 0.46)

    # Subtle bottom-to-top grime tint for realism when mapped vertically
    yy = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, None, None]
    edge_grime = (np.exp(-yy * 5.0) * 0.14 + np.exp(-(1.0 - yy) * 6.0) * 0.18) * (0.5 + 0.5 * n2[..., None])
    alb = lerp(alb, hex_rgb("#484e4a")[None, None, :], edge_grime)

    height = 0.55 + n2 * 0.14 + fine * 0.09 - cracks * 0.25
    rough = np.clip(0.76 + (n1 - 0.5) * 0.14 + fine * 0.08 + cracks * 0.10, 0.58, 0.97)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(1.0 - cracks * 0.30 - edge_grime[..., 0] * 0.58 - (1.0 - n2) * 0.08, 0.42, 1.0)
    save_pbr_set("ward_wall_plaster", alb, height, rough, metal, ao, normal_strength=2.0)


def gen_ward_wall_wainscot(size: int = 1024):
    """Lower faded institutional sage-green painted wainscot with scuffs and chips."""
    n1 = fbm(size, size, 4, 5, 0.52, seed=601)
    fine = fbm(size, size, 28, 4, 0.5, seed=602)
    scuffs = add_scratches(size, 65, seed=603, length_range=(0.04, 0.20), width_range=(1, 3), strength=0.45, horiz_bias=True)
    chip_mask = smoothstep(0.78, 0.86, fbm(size, size, 9, 5, 0.55, seed=604))

    base = hex_rgb("#657670")
    faded = hex_rgb("#7d8b84")
    plaster_under = hex_rgb("#a09e94")
    scuff_col = hex_rgb("#3e4542")

    alb = lerp(base[None, None, :], faded[None, None, :], (n1 * 0.65)[..., None])
    alb += (fine[..., None] - 0.5) * 0.035
    alb = lerp(alb, scuff_col[None, None, :], scuffs[..., None] * 0.55)
    alb = lerp(alb, plaster_under[None, None, :], chip_mask[..., None] * 0.88)

    yy = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, None, None]
    kick = np.exp(-(1.0 - yy) * 4.5) * (0.35 + 0.65 * n1[..., None]) * 0.42
    alb = lerp(alb, hex_rgb("#363d39")[None, None, :], kick)

    height = 0.62 + fine * 0.08 + n1 * 0.05 - scuffs * 0.12 - chip_mask * 0.35
    rough = np.clip(0.56 + (n1 - 0.5) * 0.18 + scuffs * 0.22 + chip_mask * 0.30, 0.38, 0.96)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(1.0 - chip_mask * 0.28 - kick[..., 0] * 0.55 - scuffs * 0.15, 0.42, 1.0)
    save_pbr_set("ward_wall_wainscot", alb, height, rough, metal, ao, normal_strength=2.6)


def gen_ward_wall_damaged(size: int = 2048):
    """Damaged peeling institutional plaster revealing raw concrete patches & leaks."""
    n1 = fbm(size, size, 3, 6, 0.55, seed=701)
    n2 = fbm(size, size, 10, 5, 0.55, seed=702)
    fine = fbm(size, size, 32, 4, 0.5, seed=703)
    streak = fbm(size, size, 7, 5, 0.6, seed=704, stretch_x=5.0)

    peel = smoothstep(0.62, 0.67, n1 * 0.72 + n2 * 0.28)
    lip = smoothstep(0.58, 0.63, n1 * 0.72 + n2 * 0.28) - peel
    # Organic hairline cracks radiating across damp areas
    ridge = np.abs(fbm(size, size, 9, 5, 0.56, seed=705) * 0.65 + n2 * 0.35 - 0.5)
    cracks = (1.0 - smoothstep(0.002, 0.010, ridge)) * smoothstep(0.56, 0.85, n1)

    paint_col = hex_rgb("#969f9a")
    concrete_col = hex_rgb("#686d6a")
    water_col = hex_rgb("#545247")
    lip_col = hex_rgb("#bbbcb3")

    alb = lerp(paint_col[None, None, :], water_col[None, None, :], (smoothstep(0.54, 0.90, streak) * 0.52)[..., None])
    alb = lerp(alb, concrete_col[None, None, :], peel[..., None])
    alb = lerp(alb, lip_col[None, None, :], np.clip(lip * 1.3, 0, 1)[..., None] * 0.62)
    alb += (fine[..., None] - 0.5) * 0.055
    alb = lerp(alb, hex_rgb("#484c4a")[None, None, :], cracks[..., None] * 0.50)

    height = 0.72 + fine * 0.08 + lip * 0.14 - peel * 0.42 - cracks * 0.22
    rough = np.clip(0.76 + peel * 0.16 + fine * 0.08 - smoothstep(0.65, 0.9, streak) * 0.12, 0.55, 0.98)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(1.0 - peel * 0.22 - np.clip(lip, 0, 1) * 0.32 - cracks * 0.28, 0.38, 1.0)
    save_pbr_set("ward_wall_damaged", alb, height, rough, metal, ao, normal_strength=2.8)


def gen_floor_ceramic_tile(size: int = 2048):
    """4x4 grid of worn desaturated grey-green ceramic hospital tiles with grout & scuffs."""
    tiles = 4
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size * tiles
    ty = np.floor(yy).astype(np.int32)
    tx = np.floor(xx).astype(np.int32)
    fy = yy - ty
    fx = xx - tx

    # Grout line distance
    grout_w = 0.022
    edge_d = np.minimum(np.minimum(fx, 1.0 - fx), np.minimum(fy, 1.0 - fy))
    grout = 1.0 - smoothstep(grout_w * 0.55, grout_w * 1.25, edge_d)

    # Slight per-tile tone variation
    r = _rng(801)
    tile_tone = r.normal(0.0, 0.032, (tiles, tiles)).astype(np.float32)
    tile_rough = r.normal(0.0, 0.045, (tiles, tiles)).astype(np.float32)
    t_var = tile_tone[ty, tx]
    r_var = tile_rough[ty, tx]

    n1 = fbm(size, size, 6, 5, 0.55, seed=802)
    fine = fbm(size, size, 28, 4, 0.5, seed=803)
    scuffs = add_scratches(size, 180, seed=804, length_range=(0.03, 0.14), width_range=(1, 2), strength=0.45)
    f1, chip_edge = tileable_voronoi(size, size, 12, seed=805)
    micro_chip = (1.0 - smoothstep(0.015, 0.035, chip_edge)) * smoothstep(0.75, 0.92, n1)

    base = hex_rgb("#7e8a8b")
    speck = hex_rgb("#687475")
    grout_col = hex_rgb("#394041")
    stain_col = hex_rgb("#5a5c52")

    alb = lerp(base[None, None, :], speck[None, None, :], (n1 * 0.45 + fine * 0.25)[..., None])
    alb += t_var[..., None]
    alb = lerp(alb, stain_col[None, None, :], (smoothstep(0.56, 0.90, n1) * 0.32)[..., None])
    alb = lerp(alb, hex_rgb("#484f4e")[None, None, :], scuffs[..., None] * 0.35)
    alb = lerp(alb, hex_rgb("#595f5e")[None, None, :], micro_chip[..., None] * 0.4)
    alb = lerp(alb, grout_col[None, None, :], grout[..., None])

    bevel = smoothstep(grout_w * 0.8, grout_w * 2.6, edge_d)
    height = 0.72 * bevel + fine * 0.04 + n1 * 0.04 - scuffs * 0.05 - micro_chip * 0.12
    rough = np.clip(0.30 + r_var + n1 * 0.22 + scuffs * 0.28 + micro_chip * 0.22, 0.18, 0.95)
    rough = lerp(rough, 0.92, grout)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(1.0 - grout * 0.55 - (1.0 - bevel) * 0.15 - micro_chip * 0.2, 0.32, 1.0)
    save_pbr_set("floor_ceramic_tile", alb, height, rough, metal, ao, normal_strength=3.0)


def gen_ceiling_acoustic_tile(size: int = 1024):
    """Suspended institutional acoustic ceiling grid with yellowing & damp rings."""
    tiles = 2
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size * tiles
    fy = yy - np.floor(yy)
    fx = xx - np.floor(xx)
    edge_d = np.minimum(np.minimum(fx, 1.0 - fx), np.minimum(fy, 1.0 - fy))
    tbar = 1.0 - smoothstep(0.025, 0.036, edge_d)

    n1 = fbm(size, size, 4, 5, 0.55, seed=901)
    fine = fbm(size, size, 48, 3, 0.65, seed=902)
    # Perforation stipple
    r = _rng(903)
    stipple = (r.random((size // 2, size // 2)) > 0.88).astype(np.float32)
    stipple = np.repeat(np.repeat(stipple, 2, axis=0), 2, axis=1)

    base = hex_rgb("#afb3ad")
    stain = hex_rgb("#7e7765")
    tbar_col = hex_rgb("#888f90")

    alb = lerp(base[None, None, :], stain[None, None, :], (smoothstep(0.55, 0.88, n1) * 0.55)[..., None])
    alb -= stipple[..., None] * 0.14
    alb += (fine[..., None] - 0.5) * 0.04
    alb = lerp(alb, tbar_col[None, None, :], tbar[..., None])

    height = 0.65 + tbar * 0.22 - stipple * 0.30 + fine * 0.06
    rough = np.clip(0.88 + fine * 0.08, 0.72, 0.99)
    rough = lerp(rough, 0.44, tbar)
    metal = tbar * 0.55
    ao = np.clip(1.0 - stipple * 0.35 - (1.0 - smoothstep(0.03, 0.07, edge_d)) * 0.28, 0.35, 1.0)
    save_pbr_set("ceiling_acoustic_tile", alb, height, rough, metal, ao, normal_strength=2.5)


def gen_concrete_aged(size: int = 1024):
    """Raw poured aged concrete for ledges, lintels, sills, and exposed patches."""
    n1 = fbm(size, size, 4, 6, 0.55, seed=1001)
    n2 = fbm(size, size, 16, 4, 0.55, seed=1004)
    fine = fbm(size, size, 32, 4, 0.6, seed=1002)

    base = hex_rgb("#6d716f")
    dark = hex_rgb("#4f5452")
    light = hex_rgb("#868a86")
    alb = lerp(dark[None, None, :], light[None, None, :], (n1 * 0.58 + n2 * 0.22 + fine * 0.20)[..., None])
    alb = lerp(alb, base[None, None, :], 0.38)

    height = 0.50 + n1 * 0.18 + n2 * 0.10 + fine * 0.14
    rough = np.clip(0.84 + (1.0 - n1) * 0.10 + fine * 0.06, 0.68, 0.98)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(0.82 + 0.18 * n2 - (1.0 - n1) * 0.14, 0.52, 1.0)
    save_pbr_set("concrete_aged", alb, height, rough, metal, ao, normal_strength=2.2)


def gen_stainless_steel(size: int = 1024):
    """Brushed stainless steel with anisotropic hairline grain & faint smudges."""
    brush = fbm(size, size, 8, 5, 0.55, seed=1101, stretch_x=0.06)
    smudge = fbm(size, size, 4, 4, 0.5, seed=1102)
    scratches = add_scratches(size, 90, seed=1103, length_range=(0.05, 0.32), width_range=(1, 1), strength=0.35, horiz_bias=True)

    base = hex_rgb("#b8c0c3")
    dark = hex_rgb("#8f989b")
    alb = lerp(dark[None, None, :], base[None, None, :], (0.55 + brush * 0.35 - smudge * 0.18)[..., None])
    alb = lerp(alb, hex_rgb("#cfd6d9")[None, None, :], scratches[..., None] * 0.35)

    height = 0.5 + brush * 0.18 - scratches * 0.22
    rough = np.clip(0.24 + (1.0 - brush) * 0.14 + smudge * 0.18 + scratches * 0.10, 0.16, 0.62)
    metal = np.full((size, size), 0.94, dtype=np.float32)
    ao = np.clip(0.92 + brush * 0.08 - smudge * 0.10, 0.72, 1.0)
    save_pbr_set("stainless_steel", alb, height, rough, metal, ao, normal_strength=1.4)


def gen_brushed_aluminium(size: int = 1024):
    """Satin brushed aluminium for rails, window mullions, frames, and clock rims."""
    brush = fbm(size, size, 10, 5, 0.52, seed=1201, stretch_x=0.05)
    ox = fbm(size, size, 5, 4, 0.5, seed=1202)
    base = hex_rgb("#c1c6c7")
    dark = hex_rgb("#989fa1")
    alb = lerp(dark[None, None, :], base[None, None, :], (0.50 + brush * 0.35 - ox * 0.12)[..., None])
    height = 0.5 + brush * 0.14
    rough = np.clip(0.32 + ox * 0.18 + (1.0 - brush) * 0.10, 0.22, 0.62)
    metal = np.full((size, size), 0.88, dtype=np.float32)
    ao = np.clip(0.90 + ox * 0.10, 0.75, 1.0)
    save_pbr_set("brushed_aluminium", alb, height, rough, metal, ao, normal_strength=1.1)


def gen_painted_metal(name: str, base_hex: str, rust_amt: float, seed: int, size: int = 1024):
    """Institutional enamel-painted steel with chipped edges, scuffs, and oxidation."""
    n1 = fbm(size, size, 5, 5, 0.55, seed=seed)
    fine = fbm(size, size, 24, 4, 0.5, seed=seed + 1)
    chips = smoothstep(0.76, 0.82, fbm(size, size, 11, 5, 0.55, seed=seed + 2))
    rust = smoothstep(0.72 - rust_amt * 0.22, 0.86, n1 * 0.7 + fine * 0.3) * (rust_amt > 0)
    scratches = add_scratches(size, 75, seed=seed + 3, length_range=(0.04, 0.22), width_range=(1, 2), strength=0.4)

    base = hex_rgb(base_hex)
    rust_col = hex_rgb("#643f2b")
    bare_steel = hex_rgb("#8f9698")
    alb = base[None, None, :] * (0.88 + 0.18 * n1[..., None] + 0.05 * (fine[..., None] - 0.5))
    alb = lerp(alb, bare_steel[None, None, :], np.clip(chips * 0.9 + scratches * 0.5, 0, 1)[..., None])
    alb = lerp(alb, rust_col[None, None, :], rust[..., None] * 0.85)

    height = 0.65 + fine * 0.05 - chips * 0.25 - scratches * 0.12 - rust * 0.10
    rough = np.clip(0.42 + n1 * 0.16 + rust * 0.42 - chips * 0.14, 0.24, 0.96)
    metal = np.clip(0.32 + chips * 0.55 + scratches * 0.35 - rust * 0.28, 0.05, 0.92)
    ao = np.clip(1.0 - rust * 0.26 - chips * 0.18 - scratches * 0.1, 0.45, 1.0)
    save_pbr_set(name, alb, height, rough, metal, ao, normal_strength=2.0)


def gen_diamond_plate_steel(size: int = 1024):
    """Anti-slip diamond tread steel plate for pressure plate and ledge nosing."""
    cells = 14
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size * cells
    cy = np.floor(yy).astype(np.int32)
    cx = np.floor(xx).astype(np.int32)
    fy = yy - cy - 0.5
    fx = xx - cx - 0.5
    alt = ((cx + cy) & 1).astype(np.float32)
    # Rotate +-45 deg per checkerboard cell
    u = np.where(alt > 0.5, (fx + fy) * 0.7071, (fx - fy) * 0.7071)
    v = np.where(alt > 0.5, (-fx + fy) * 0.7071, (fx + fy) * 0.7071)
    d = (u / 0.34) ** 2 + (v / 0.10) ** 2
    lug = 1.0 - smoothstep(0.62, 1.05, d)

    n1 = fbm(size, size, 6, 5, 0.52, seed=1301)
    scratches = add_scratches(size, 110, seed=1302, length_range=(0.04, 0.18), width_range=(1, 1), strength=0.45)

    base = hex_rgb("#5a6366")
    worn_top = hex_rgb("#9fa8ab")
    grime = hex_rgb("#35393a")

    alb = lerp(base[None, None, :], grime[None, None, :], (n1 * 0.45)[..., None])
    alb = lerp(alb, worn_top[None, None, :], (lug * (0.45 + 0.35 * n1))[..., None])
    alb = lerp(alb, hex_rgb("#b2b9bc")[None, None, :], scratches[..., None] * 0.25)

    height = 0.35 + lug * 0.58 + n1 * 0.05 - scratches * 0.06
    rough = np.clip(0.56 - lug * 0.24 + n1 * 0.18, 0.22, 0.88)
    metal = np.clip(0.72 + lug * 0.22 - n1 * 0.12, 0.45, 0.96)
    ao = np.clip(0.72 + lug * 0.28 - (1.0 - n1) * 0.12, 0.45, 1.0)
    save_pbr_set("diamond_plate_steel", alb, height, rough, metal, ao, normal_strength=4.0)


def gen_old_plastic(size: int = 1024):
    """Slightly yellowed aged institutional ABS plastic for panels, switches, devices."""
    n1 = fbm(size, size, 4, 5, 0.52, seed=1401)
    fine = fbm(size, size, 40, 3, 0.55, seed=1402)
    scratches = add_scratches(size, 50, seed=1403, length_range=(0.03, 0.14), width_range=(1, 1), strength=0.3)

    base = hex_rgb("#bebcb0")
    yellow = hex_rgb("#a89f86")
    alb = lerp(base[None, None, :], yellow[None, None, :], (n1 * 0.55)[..., None])
    alb += (fine[..., None] - 0.5) * 0.025
    alb = lerp(alb, hex_rgb("#7e7b70")[None, None, :], scratches[..., None] * 0.35)

    height = 0.5 + fine * 0.06 - scratches * 0.10
    rough = np.clip(0.42 + n1 * 0.20 + scratches * 0.20, 0.28, 0.80)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(0.92 + n1 * 0.08 - scratches * 0.1, 0.75, 1.0)
    save_pbr_set("old_plastic", alb, height, rough, metal, ao, normal_strength=1.2)


def gen_rubber_matte(size: int = 1024):
    """Dark vulcanized rubber for tyres, gaskets, hoses, grips, bumpers."""
    n1 = fbm(size, size, 6, 5, 0.55, seed=1501)
    fine = fbm(size, size, 48, 3, 0.6, seed=1502)
    dust = smoothstep(0.58, 0.90, n1)
    base = hex_rgb("#202426")
    dust_col = hex_rgb("#484b49")
    alb = lerp(base[None, None, :], dust_col[None, None, :], (dust * 0.42)[..., None])
    alb += (fine[..., None] - 0.5) * 0.03
    height = 0.5 + fine * 0.18 + n1 * 0.08
    rough = np.clip(0.76 + fine * 0.14 + dust * 0.10, 0.62, 0.98)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(0.84 + fine * 0.16, 0.65, 1.0)
    save_pbr_set("rubber_matte", alb, height, rough, metal, ao, normal_strength=1.8)


def gen_fabric_weave(name: str, color_hex: str, seed: int, size: int = 1024):
    """Woven cotton/linen fabric for curtains, blankets, pillows, clothing."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    warp = 0.5 + 0.5 * np.sin(xx * math.tau / 8.0)
    weft = 0.5 + 0.5 * np.sin(yy * math.tau / 8.0)
    checker = ((np.floor(xx / 8.0).astype(np.int32) + np.floor(yy / 8.0).astype(np.int32)) & 1).astype(np.float32)
    weave = warp * checker + weft * (1.0 - checker)

    n1 = fbm(size, size, 5, 5, 0.55, seed=seed)
    wrinkle = fbm(size, size, 4, 4, 0.5, seed=seed + 1, stretch_x=2.4)

    base = hex_rgb(color_hex)
    alb = base[None, None, :] * (0.80 + 0.24 * weave[..., None] + 0.12 * (n1[..., None] - 0.5))
    alb *= (0.90 + 0.18 * wrinkle[..., None])

    height = 0.35 + weave * 0.42 + wrinkle * 0.20
    rough = np.clip(0.86 + (1.0 - weave) * 0.10, 0.74, 0.99)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(0.72 + 0.28 * weave - (1.0 - wrinkle) * 0.14, 0.45, 1.0)
    save_pbr_set(name, alb, height, rough, metal, ao, normal_strength=2.4)


def gen_vinyl_upholstery(name: str, color_hex: str, seed: int, size: int = 1024):
    """Pebbled synthetic vinyl/leather upholstery for wheelchair & chairs."""
    f1, _ = tileable_voronoi(size, size, 64, seed=seed)
    pebble = 1.0 - smoothstep(0.0, 0.75, f1)
    n1 = fbm(size, size, 4, 5, 0.52, seed=seed + 1)
    cracks = add_scratches(size, 45, seed=seed + 2, length_range=(0.03, 0.14), width_range=(1, 1), strength=0.35)

    base = hex_rgb(color_hex)
    alb = base[None, None, :] * (0.88 + 0.16 * pebble[..., None] + 0.10 * (n1[..., None] - 0.5))
    alb = lerp(alb, base[None, None, :] * 0.55, cracks[..., None] * 0.6)

    height = 0.40 + pebble * 0.45 - cracks * 0.25
    rough = np.clip(0.46 + (1.0 - pebble) * 0.22 + n1 * 0.14 + cracks * 0.22, 0.30, 0.90)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(0.78 + 0.22 * pebble - cracks * 0.3, 0.45, 1.0)
    save_pbr_set(name, alb, height, rough, metal, ao, normal_strength=2.2)


def gen_wood_laminate(size: int = 1024):
    """Muted institutional walnut/grey-brown laminate wood for clipboards, dado, side tables."""
    grain_n = fbm(size, size, 6, 5, 0.55, seed=1701, stretch_x=0.18)
    yy = np.linspace(0.0, 1.0, size, dtype=np.float32)[:, None]
    rings = 0.5 + 0.5 * np.sin((yy * 18.0 + grain_n * 4.5) * math.tau)
    fine = fbm(size, size, 24, 4, 0.5, seed=1702, stretch_x=0.15)
    scratches = add_scratches(size, 40, seed=1703, length_range=(0.05, 0.25), width_range=(1, 1), strength=0.3, horiz_bias=True)

    light = hex_rgb("#7b6652")
    dark = hex_rgb("#4f4033")
    alb = lerp(dark[None, None, :], light[None, None, :], (rings * 0.68 + fine * 0.32)[..., None])
    alb = lerp(alb, hex_rgb("#96826d")[None, None, :], scratches[..., None] * 0.3)

    height = 0.5 + rings * 0.16 + fine * 0.12 - scratches * 0.16
    rough = np.clip(0.48 + (1.0 - rings) * 0.18 + scratches * 0.20, 0.30, 0.85)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(0.84 + rings * 0.16 - scratches * 0.15, 0.55, 1.0)
    save_pbr_set("wood_laminate", alb, height, rough, metal, ao, normal_strength=1.6)


def gen_corkboard(size: int = 1024):
    """Granular aged cork texture for ward noticeboard."""
    n1 = fbm(size, size, 20, 5, 0.62, seed=1801)
    f1, _ = tileable_voronoi(size, size, 52, seed=1802)
    pinholes = (fbm(size, size, 32, 2, 0.5, seed=1803) > 0.90).astype(np.float32)
    c1 = hex_rgb("#8b6c4a")
    c2 = hex_rgb("#624932")
    c3 = hex_rgb("#a2815c")
    alb = lerp(c2[None, None, :], c1[None, None, :], n1[..., None])
    alb = lerp(alb, c3[None, None, :], (smoothstep(0.65, 0.95, f1) * 0.5)[..., None])
    alb = lerp(alb, hex_rgb("#2e2217")[None, None, :], pinholes[..., None] * 0.7)
    height = 0.45 + n1 * 0.30 + f1 * 0.20 - pinholes * 0.40
    rough = np.clip(0.88 + n1 * 0.10, 0.78, 0.99)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(0.75 + 0.25 * n1 - pinholes * 0.35, 0.35, 1.0)
    save_pbr_set("corkboard", alb, height, rough, metal, ao, normal_strength=2.8)


def gen_cardboard(size: int = 1024):
    """Kraft corrugated supply box cardboard with subtle creases and stains."""
    n1 = fbm(size, size, 6, 5, 0.55, seed=1901)
    fine = fbm(size, size, 32, 4, 0.55, seed=1902, stretch_x=0.35)
    base = hex_rgb("#9a8569")
    dark = hex_rgb("#7a674f")
    alb = lerp(dark[None, None, :], base[None, None, :], (n1 * 0.55 + fine * 0.45)[..., None])
    height = 0.5 + fine * 0.18 + n1 * 0.10
    rough = np.clip(0.88 + n1 * 0.09, 0.78, 0.99)
    metal = np.zeros((size, size), dtype=np.float32)
    ao = np.clip(0.84 + fine * 0.16, 0.62, 1.0)
    save_pbr_set("cardboard", alb, height, rough, metal, ao, normal_strength=1.5)


def gen_frosted_glass(size: int = 1024):
    """Wired frosted institutional window glass."""
    n1 = fbm(size, size, 16, 5, 0.6, seed=2001)
    fine = fbm(size, size, 48, 3, 0.55, seed=2002)
    # Diamond wire mesh embedded inside glass
    step = 64
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    d1 = np.abs(((xx + yy) % step) - step * 0.5)
    d2 = np.abs(((xx - yy) % step) - step * 0.5)
    wire = np.maximum(1.0 - smoothstep(1.0, 2.5, d1), 1.0 - smoothstep(1.0, 2.5, d2))

    base = hex_rgb("#8ea2a6")
    grime = hex_rgb("#687675")
    alb = lerp(base[None, None, :], grime[None, None, :], (n1 * 0.38)[..., None])
    alb = lerp(alb, hex_rgb("#2b3234")[None, None, :], wire[..., None] * 0.85)
    height = 0.5 + fine * 0.25 + wire * 0.15
    rough = np.clip(0.45 + fine * 0.22 + n1 * 0.18, 0.25, 0.88)
    metal = wire * 0.65
    ao = np.clip(0.90 - wire * 0.25, 0.55, 1.0)
    save_pbr_set("frosted_glass", alb, height, rough, metal, ao, normal_strength=1.6)


def gen_hazard_stripe(size: int = 1024):
    """Faded institutional amber-charcoal caution stripe with edge wear & grime."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    band = ((xx * 6.0 + yy * 6.0) % 1.0) < 0.48
    n1 = fbm(size, size, 6, 5, 0.55, seed=2101)
    chips = smoothstep(0.68, 0.78, n1)
    yellow = hex_rgb("#9e8343")
    dark = hex_rgb("#292e30")
    alb = np.where(band[..., None], yellow[None, None, :], dark[None, None, :])
    alb = lerp(alb, hex_rgb("#5e6466")[None, None, :], (chips * 0.55)[..., None])
    height = 0.6 + (band.astype(np.float32)) * 0.08 - chips * 0.25
    rough = np.clip(0.58 + chips * 0.28 + n1 * 0.12, 0.38, 0.96)
    metal = np.clip(chips * 0.45, 0.0, 0.6)
    ao = np.clip(0.88 + n1 * 0.12 - chips * 0.15, 0.55, 1.0)
    save_pbr_set("hazard_stripe", alb, height, rough, metal, ao, normal_strength=1.8)


def gen_hazard_steel_door(size: int = 2048):
    """Hero 2K sealed institutional bulkhead steel door texture with panel seams, rivets & wear."""
    n1 = fbm(size, size, 4, 6, 0.55, seed=2201)
    fine = fbm(size, size, 28, 4, 0.5, seed=2202)
    scratches = add_scratches(size, 140, seed=2203, length_range=(0.04, 0.24), width_range=(1, 2), strength=0.45)
    streak = fbm(size, size, 7, 5, 0.58, seed=2204, stretch_x=4.5)
    rust = smoothstep(0.70, 0.88, n1 * 0.55 + streak * 0.45)

    base = hex_rgb("#4f6066")
    dark = hex_rgb("#374449")
    rust_col = hex_rgb("#5c3d2d")
    edge_steel = hex_rgb("#8e989b")

    alb = lerp(dark[None, None, :], base[None, None, :], (0.45 + 0.55 * n1)[..., None])
    alb += (fine[..., None] - 0.5) * 0.04
    alb = lerp(alb, edge_steel[None, None, :], scratches[..., None] * 0.45)
    alb = lerp(alb, rust_col[None, None, :], rust[..., None] * 0.62)

    # Painted institutional stencil band + WARD 04 marking in lower-middle region
    im = Image.fromarray(np.clip(alb * 255, 0, 255).astype(np.uint8))
    dr = ImageDraw.Draw(im)
    f_big = _load_font(86, bold=True)
    f_sm = _load_font(42, bold=True)
    # Recessed horizontal band
    dr.rectangle((120, 980, size - 120, 1130), fill=(52, 63, 66), outline=(145, 160, 162), width=4)
    dr.text((size // 2, 1055), "WARD 04  ·  RECOVERY", fill=(176, 188, 188), font=f_big, anchor="mm")
    dr.text((size // 2, 1210), "MAG-LOCK INTERLOCK ACTIVE", fill=(158, 138, 86), font=f_sm, anchor="mm")
    # Border rivets mask
    h_riv = np.zeros((size, size), dtype=np.float32)
    h_img = Image.new("L", (size, size), 0)
    hdr = ImageDraw.Draw(h_img)
    for x in range(80, size - 60, 140):
        for y in (64, size - 64):
            hdr.ellipse((x - 10, y - 10, x + 10, y + 10), fill=220)
            dr.ellipse((x - 10, y - 10, x + 10, y + 10), fill=(92, 104, 108))
    for y in range(180, size - 140, 160):
        for x in (64, size - 64):
            hdr.ellipse((x - 10, y - 10, x + 10, y + 10), fill=220)
            dr.ellipse((x - 10, y - 10, x + 10, y + 10), fill=(92, 104, 108))
    h_riv = np.asarray(h_img, dtype=np.float32) / 255.0

    alb = np.asarray(im, dtype=np.float32) / 255.0
    height = 0.55 + fine * 0.05 + h_riv * 0.35 - scratches * 0.14
    rough = np.clip(0.46 + n1 * 0.16 + rust * 0.38 - scratches * 0.18, 0.25, 0.94)
    metal = np.clip(0.55 + scratches * 0.35 + h_riv * 0.35 - rust * 0.45, 0.08, 0.94)
    ao = np.clip(1.0 - rust * 0.22 - scratches * 0.12 - (1.0 - n1) * 0.12, 0.42, 1.0)
    save_pbr_set("sealed_door_steel", alb, height, rough, metal, ao, normal_strength=2.4, tile=False)


# ---------------------------------------------------------------------------
# Bespoke artwork, signage, dials, displays & alpha decals
# ---------------------------------------------------------------------------

def gen_bespoke_textures():
    # 1. Wall clock dial (1024x1024)
    s = 1024
    im = Image.new("RGBA", (s, s), (212, 212, 200, 255))
    dr = ImageDraw.Draw(im)
    cx = cy = s // 2
    for r_i, col, w in [(480, (55, 62, 64), 10), (464, (130, 134, 128), 3)]:
        dr.ellipse((cx - r_i, cy - r_i, cx + r_i, cy + r_i), outline=col, width=w)
    f_num = _load_font(76, bold=True)
    f_sub = _load_font(26, bold=False)
    for i in range(60):
        ang = i / 60.0 * math.tau - math.pi / 2
        major = (i % 5 == 0)
        r0 = 408 if major else 432
        r1 = 452
        dr.line(
            (cx + math.cos(ang) * r0, cy + math.sin(ang) * r0,
             cx + math.cos(ang) * r1, cy + math.sin(ang) * r1),
            fill=(38, 44, 46), width=10 if major else 4,
        )
    for h in range(1, 13):
        ang = h / 12.0 * math.tau - math.pi / 2
        dr.text((cx + math.cos(ang) * 340, cy + math.sin(ang) * 340),
                str(h), fill=(36, 42, 44), font=f_num, anchor="mm")
    dr.text((cx, cy + 125), "WARD  UNIT  04", fill=(102, 108, 106), font=f_sub, anchor="mm")
    # subtle yellowing vignette
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32)
    dist = np.sqrt(((xx - cx) / (s * 0.5)) ** 2 + ((yy - cy) / (s * 0.5)) ** 2)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    n = fbm(s, s, 6, 4, 0.5, seed=3001)
    arr[..., :3] = lerp(arr[..., :3], hex_rgb("#9e9478")[None, None, :], (np.clip(dist - 0.45, 0, 1) * 0.48 + n * 0.14)[..., None])
    d = OUT_ROOT / "clock_dial"
    d.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.clip(arr[..., :3] * 255, 0, 255).astype(np.uint8)).save(d / "albedo.png")

    # 2. Control panel status screen (locked & unlocked)
    for mode, fname, title, sub, col in [
        ("locked", "control_screen_locked.png", "INTERLOCK SEALED", "PLATE LOAD: 0.0 kg\nLOCK: ENGAGED", (230, 148, 68)),
        ("unlocked", "control_screen_unlocked.png", "INTERLOCK OPEN", "PLATE LOAD: 72.4 kg\nLOCK: RELEASED", (94, 224, 214)),
    ]:
        sc = Image.new("RGB", (512, 256), (12, 20, 24))
        sdr = ImageDraw.Draw(sc)
        sdr.rectangle((10, 10, 502, 246), outline=col, width=4)
        sdr.rectangle((10, 10, 502, 62), fill=(col[0] // 5, col[1] // 5, col[2] // 5))
        sdr.text((256, 36), title, fill=col, font=_load_font(30, bold=True), anchor="mm")
        sdr.text((34, 92), sub, fill=(205, 224, 226), font=_load_font(26, bold=False))
        # Waveform bar
        pts = [(x, 208 + int(math.sin(x * 0.08) * (16 if mode == "unlocked" else 3))) for x in range(32, 480, 6)]
        sdr.line(pts, fill=col, width=3)
        p = OUT_ROOT / "screens"
        p.mkdir(parents=True, exist_ok=True)
        sc.save(p / fname)

    # 3. Fire-safety EXIT sign (512x256)
    ex = Image.new("RGB", (512, 256), (22, 92, 64))
    edr = ImageDraw.Draw(ex)
    edr.rectangle((12, 12, 500, 244), outline=(228, 240, 232), width=8)
    # Stylized running arrow/door pictogram
    edr.rectangle((48, 46, 178, 210), fill=(228, 240, 232))
    edr.rectangle((86, 72, 152, 210), fill=(22, 92, 64))
    edr.polygon([(210, 128), (255, 84), (255, 110), (305, 110), (305, 146), (255, 146), (255, 172)], fill=(228, 240, 232))
    edr.text((395, 128), "EXIT", fill=(235, 245, 238), font=_load_font(78, bold=True), anchor="mm")
    p = OUT_ROOT / "signage"
    p.mkdir(parents=True, exist_ok=True)
    ex.save(p / "exit_sign.png")

    # 4. Electrical high-voltage warning decal (512x512)
    el = Image.new("RGB", (512, 512), (186, 148, 56))
    eldr = ImageDraw.Draw(el)
    eldr.rectangle((18, 18, 494, 494), outline=(28, 30, 30), width=14)
    eldr.polygon([(256, 74), (414, 340), (98, 340)], fill=(208, 168, 62), outline=(24, 24, 24))
    eldr.polygon([(256, 98), (392, 326), (120, 326)], outline=(24, 24, 24), width=12)
    eldr.polygon([(268, 144), (222, 238), (264, 238), (240, 306), (298, 212), (256, 212)], fill=(24, 24, 24))
    eldr.text((256, 408), "CAUTION  400V", fill=(24, 26, 26), font=_load_font(54, bold=True), anchor="mm")
    el.save(p / "electrical_warning.png")

    # 5. Fictional faded patient chart / clipboard sheet (512x640) — NO real prescriptions
    ch = Image.new("RGB", (512, 640), (212, 210, 198))
    cdr = ImageDraw.Draw(ch)
    cdr.rectangle((28, 28, 484, 612), outline=(92, 102, 104), width=3)
    cdr.rectangle((28, 28, 484, 92), fill=(72, 92, 96))
    cdr.text((256, 60), "OBSERVATION RECORD", fill=(224, 232, 230), font=_load_font(28, bold=True), anchor="mm")
    cdr.text((48, 118), "UNIT:  WARD 04   |   LOG:  ____-08", fill=(62, 68, 68), font=_load_font(20))
    cdr.text((48, 150), "STATUS:  UNASSIGNED   |   BED:  01", fill=(62, 68, 68), font=_load_font(20))
    # Vital graph grid
    for gx in range(48, 468, 30):
        cdr.line((gx, 200, gx, 390), fill=(172, 182, 180), width=1)
    for gy in range(200, 395, 24):
        cdr.line((48, gy, 464, gy), fill=(172, 182, 180), width=1)
    gpts = [(48 + i * 16, 310 - int(math.sin(i * 0.6) * 28 + math.cos(i * 1.1) * 14)) for i in range(26)]
    cdr.line(gpts, fill=(64, 118, 128), width=4)
    # Abstract handwritten/redacted lines (zero readable prescriptions)
    for ry in range(424, 580, 28):
        w = int(200 + 180 * abs(math.sin(ry * 0.37)))
        cdr.line((52, ry, 52 + w, ry), fill=(88, 92, 92), width=3)
    # Faint coffee ring stain
    cdr.ellipse((320, 460, 450, 590), outline=(164, 138, 106), width=8)
    ch.save(p / "patient_chart.png")

    # 6. Noticeboard memo collage sheet (1024x512)
    nb = Image.new("RGB", (1024, 512), (122, 94, 66))
    ndr = ImageDraw.Draw(nb)
    # Add cork grain noise underneath
    cn = fbm(512, 1024, 24, 4, 0.6, seed=3002)
    nba = np.asarray(nb, dtype=np.float32) / 255.0 * (0.78 + 0.35 * cn[..., None])
    nb = Image.fromarray(np.clip(nba * 255, 0, 255).astype(np.uint8))
    ndr = ImageDraw.Draw(nb)
    notes = [
        ((70, 55, 290, 280), (212, 208, 194), "SHIFT NOTICE", ["East wing closed", "Check seal lock", "before 22:00."]),
        ((330, 80, 540, 290), (206, 198, 152), "REMINDER", ["Power rail test", "floor plate B", "log readings."]),
        ((595, 50, 845, 315), (196, 204, 202), "WARD 04 MAP", ["EXIT -> NORTH", "AIR LOCK SEALED", "USE INTERCOM"]),
        ((870, 120, 990, 245), (198, 178, 132), "NOTE", ["call", "desk"]),
        ((165, 315, 425, 470), (208, 204, 190), "MEMO 08", ["Audio test on", "channel 2 active", "keep clear."]),
        ((500, 340, 740, 480), (192, 198, 192), "SAFETY", ["Fire ext. check", "Corridor A OK"]),
    ]
    f_nt = _load_font(22, bold=True)
    f_nb = _load_font(18)
    for (x0, y0, x1, y1), col, head, lines in notes:
        ndr.rectangle((x0 + 5, y0 + 6, x1 + 5, y1 + 6), fill=(48, 36, 26))
        ndr.rectangle((x0, y0, x1, y1), fill=col, outline=(140, 136, 128), width=2)
        ndr.text((x0 + 16, y0 + 18), head, fill=(44, 48, 48), font=f_nt)
        for idx, ln in enumerate(lines):
            ndr.text((x0 + 16, y0 + 56 + idx * 28), ln, fill=(68, 72, 72), font=f_nb)
        # Red pushpin
        px = (x0 + x1) // 2
        py = y0 + 14
        ndr.ellipse((px - 8, py - 8, px + 8, py + 8), fill=(154, 48, 42), outline=(80, 24, 22))
    nb.save(p / "noticeboard_collage.png")

    # 7. Headwall medical gas panel faceplate (1024x512)
    hw = Image.new("RGB", (1024, 512), (176, 180, 174))
    hwdr = ImageDraw.Draw(hw)
    hwdr.rectangle((16, 16, 1008, 496), outline=(82, 88, 88), width=8)
    gases = [("O2", 220, (70, 132, 92)), ("AIR", 512, (74, 104, 136)), ("VAC", 804, (148, 124, 52))]
    for label, gx, col in gases:
        hwdr.rectangle((gx - 95, 70, gx + 95, 130), fill=col)
        hwdr.text((gx, 100), label, fill=(235, 240, 238), font=_load_font(42, bold=True), anchor="mm")
        hwdr.ellipse((gx - 68, 210, gx + 68, 346), fill=(64, 68, 70), outline=col, width=10)
    hw.save(p / "headwall_panel.png")

    # 8. Medicine box neutral label (no real prescriptions)
    mb = Image.new("RGB", (512, 256), (206, 208, 202))
    mbdr = ImageDraw.Draw(mb)
    mbdr.rectangle((0, 0, 512, 62), fill=(72, 114, 118))
    mbdr.rectangle((18, 82, 188, 218), outline=(110, 116, 116), width=3)
    mbdr.text((210, 96), "STERILE SUPPLY", fill=(58, 66, 66), font=_load_font(30, bold=True))
    mbdr.text((210, 144), "UNIT PACK · LOT 004", fill=(94, 98, 96), font=_load_font(22))
    mbdr.line((210, 190, 470, 190), fill=(116, 122, 120), width=4)
    mbdr.line((210, 210, 420, 210), fill=(142, 146, 144), width=3)
    mb.save(p / "supply_label.png")

    # 9. Analog BP monitor LCD & pressure gauge
    bp = Image.new("RGB", (512, 256), (118, 132, 122))
    bpdr = ImageDraw.Draw(bp)
    bpdr.rectangle((12, 12, 500, 244), outline=(42, 48, 44), width=6)
    bpdr.text((48, 38), "SYS  mmHg", fill=(42, 50, 44), font=_load_font(26, bold=True))
    bpdr.text((310, 28), "---", fill=(32, 38, 34), font=_load_font(84, bold=True))
    bpdr.text((48, 128), "DIA  mmHg", fill=(42, 50, 44), font=_load_font(26, bold=True))
    bpdr.text((310, 118), "---", fill=(32, 38, 34), font=_load_font(84, bold=True))
    bp.save(p / "bp_screen.png")

    # 10. Alpha grime/stain/scuff decals (512x512 RGBA)
    dec_dir = OUT_ROOT / "decals"
    dec_dir.mkdir(parents=True, exist_ok=True)
    for name, seed, rgb, radial_pow, bias_y in [
        ("grime_puddle", 4001, (0.20, 0.22, 0.20), 1.8, 1.0),
        ("water_leak", 4002, (0.27, 0.25, 0.20), 1.3, 0.35),
        ("scuff_marks", 4003, (0.16, 0.17, 0.16), 2.1, 1.2),
    ]:
        s2 = 512
        yy, xx = np.mgrid[0:s2, 0:s2].astype(np.float32) / s2
        r2 = ((xx - 0.5) * 2.0) ** 2 + ((yy - 0.5) * 2.0 / bias_y) ** 2
        falloff = np.clip(1.0 - r2 ** (radial_pow * 0.5), 0.0, 1.0)
        n = fbm(s2, s2, 5, 5, 0.58, seed=seed, stretch_x=(3.0 if name == "water_leak" else 1.0))
        alpha = np.clip(falloff * smoothstep(0.28, 0.78, n) * 0.78, 0.0, 0.85)
        rgba = np.zeros((s2, s2, 4), dtype=np.float32)
        rgba[..., 0] = rgb[0] * (0.8 + 0.3 * n)
        rgba[..., 1] = rgb[1] * (0.8 + 0.3 * n)
        rgba[..., 2] = rgb[2] * (0.8 + 0.3 * n)
        rgba[..., 3] = alpha
        Image.fromarray(np.clip(rgba * 255, 0, 255).astype(np.uint8)).save(dec_dir / f"{name}.png")

    # 11. Fluorescent diffuser lens emissive map
    fl = Image.new("RGB", (512, 128), (226, 238, 236))
    fld = ImageDraw.Draw(fl)
    for y in range(0, 128, 16):
        fld.line((0, y, 512, y), fill=(192, 206, 206), width=2)
    fl.save(p / "fluorescent_lens.png")

    # 12. IV saline bag graphic label (512x512 RGBA transparent)
    iv = Image.new("RGBA", (512, 512), (206, 224, 228, 95))
    ivd = ImageDraw.Draw(iv)
    ivd.rectangle((70, 80, 442, 410), fill=(216, 224, 222, 165), outline=(92, 118, 124, 210), width=4)
    ivd.text((256, 124), "0.9% SALINE", fill=(42, 72, 78, 230), font=_load_font(40, bold=True), anchor="mm")
    ivd.text((256, 172), "STERILE  500 mL", fill=(62, 86, 92, 220), font=_load_font(26), anchor="mm")
    for idx, ml in enumerate([500, 400, 300, 200, 100]):
        ly = 215 + idx * 36
        ivd.line((96, ly, 164, ly), fill=(62, 86, 92, 210), width=3)
        ivd.text((178, ly), str(ml), fill=(62, 86, 92, 210), font=_load_font(22), anchor="lm")
    iv.save(p / "iv_bag_label.png")


def generate_all():
    print("[PBR] Generating hero 2K architectural & door textures...")
    gen_ward_wall_plaster(2048)
    gen_ward_wall_damaged(2048)
    gen_floor_ceramic_tile(2048)
    gen_hazard_steel_door(2048)

    print("[PBR] Generating 1K secondary surface textures...")
    gen_ward_wall_wainscot(1024)
    gen_ceiling_acoustic_tile(1024)
    gen_concrete_aged(1024)
    gen_stainless_steel(1024)
    gen_brushed_aluminium(1024)
    gen_painted_metal("painted_metal_grey", "#526167", 0.35, seed=1251)
    gen_painted_metal("painted_metal_cream", "#b8b8aa", 0.20, seed=1261)
    gen_painted_metal("painted_metal_red", "#8f342d", 0.25, seed=1271)
    gen_painted_metal("painted_metal_teal", "#4c7270", 0.28, seed=1281)
    gen_diamond_plate_steel(1024)
    gen_old_plastic(1024)
    gen_rubber_matte(1024)
    gen_fabric_weave("fabric_curtain_sage", "#72827c", seed=1601)
    gen_fabric_weave("fabric_blanket_slate", "#586872", seed=1611)
    gen_fabric_weave("fabric_linen_aged", "#b7b5aa", seed=1621)
    gen_fabric_weave("fabric_canvas_bag", "#666153", seed=1631)
    gen_vinyl_upholstery("vinyl_slate", "#3d4a4f", seed=1651)
    gen_vinyl_upholstery("vinyl_muted_blue", "#4b5f69", seed=1661)
    gen_wood_laminate(1024)
    gen_corkboard(1024)
    gen_cardboard(1024)
    gen_frosted_glass(1024)
    gen_hazard_stripe(1024)

    print("[PBR] Generating bespoke signage, UI screens, dials & decals...")
    gen_bespoke_textures()
    print(f"[PBR] Done. Texture packs saved under: {OUT_ROOT}")


if __name__ == "__main__":
    generate_all()
