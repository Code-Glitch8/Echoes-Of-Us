"""
Echoes of Us — Spec-Compliant glTF 2.0 (.glb) Builder & Detailed Geometry Library.

Constructs real, beveled, UV-mapped, normal-mapped, animated glTF 2.0 binary GLBs
with zero external CAD dependencies (pure Python + NumPy + Pillow).

Key features:
- Exact glTF 2.0 binary framing (4-byte aligned JSON and BIN chunks).
- Clean PBR material graph (albedo, normal, metallicRoughness [ORM], occlusion,
  emissive, alphaMode OPAQUE/BLEND/MASK, doubleSided).
- Efficient embedded texture packing (JPEG for opaque albedo/ORM/normal, PNG for
  alpha/crisp signage) with texture deduplication across materials.
- High-craft geometry primitives:
  * beveled_box() — rounded chamfered corners & edges, flat faces + smooth bevels
  * cylinder() / cone() — capped smooth cylinders with clean cylindrical UVs
  * torus() — tubular rings (tyres, push rims, valves, gaskets)
  * lathe() — revolved profiles (bottles, knobs, hubs, gauges, bells, casters)
  * sweep_tube() — parallel-transport (Bishop frame) swept splines (frames, pipes,
    cables, stethoscopes, IV tubing, handrails)
  * extrude_poly() — 2D polygon extrusion (ear-clipped caps + smooth/hard bevels)
  * grid_sheet() — parametric sculpted/pleated cloth, curtains, pillows, blankets
- Hierarchical named nodes & glTF node animation clips (translation/rotation/scale).
- Built-in strict GLB structural validator.
"""

from __future__ import annotations

import io
import json
import math
import struct
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np
from PIL import Image


# ---------------------------------------------------------------------------
# Mesh container & transforms
# ---------------------------------------------------------------------------

@dataclass
class TriMesh:
    positions: np.ndarray  # (N, 3) float32
    normals: np.ndarray    # (N, 3) float32
    uvs: np.ndarray        # (N, 2) float32
    indices: np.ndarray    # (M,) uint32

    def copy(self) -> "TriMesh":
        return TriMesh(
            self.positions.copy(),
            self.normals.copy(),
            self.uvs.copy(),
            self.indices.copy(),
        )

    def transform(self, mat4: np.ndarray) -> "TriMesh":
        p = self.positions
        ones = np.ones((len(p), 1), dtype=np.float32)
        p4 = np.hstack([p, ones]) @ mat4.T
        n3 = mat4[:3, :3]
        try:
            nmat = np.linalg.inv(n3).T
        except np.linalg.LinAlgError:
            nmat = n3
        n = self.normals @ nmat.T
        ln = np.linalg.norm(n, axis=1, keepdims=True)
        n = n / np.maximum(ln, 1e-8)
        self.positions = p4[:, :3].astype(np.float32)
        self.normals = n.astype(np.float32)
        return self

    def translate(self, x: float, y: float, z: float) -> "TriMesh":
        self.positions = self.positions + np.array([x, y, z], dtype=np.float32)
        return self

    def rotate_euler(self, rx: float = 0.0, ry: float = 0.0, rz: float = 0.0) -> "TriMesh":
        return self.transform(mat4_euler(rx, ry, rz))

    def scale(self, sx: float, sy: Optional[float] = None, sz: Optional[float] = None) -> "TriMesh":
        if sy is None:
            sy = sx
        if sz is None:
            sz = sx
        m = np.diag([sx, sy, sz, 1.0]).astype(np.float32)
        return self.transform(m)

    def scale_uv(self, su: float, sv: Optional[float] = None) -> "TriMesh":
        if sv is None:
            sv = su
        self.uvs = self.uvs * np.array([su, sv], dtype=np.float32)
        return self


def merge_meshes(meshes: Sequence[TriMesh]) -> TriMesh:
    ps, ns, us, idxs = [], [], [], []
    offset = 0
    for m in meshes:
        if len(m.positions) == 0 or len(m.indices) == 0:
            continue
        ps.append(m.positions.astype(np.float32))
        ns.append(m.normals.astype(np.float32))
        us.append(m.uvs.astype(np.float32))
        idxs.append(m.indices.astype(np.uint32) + offset)
        offset += len(m.positions)
    if not ps:
        return TriMesh(
            np.zeros((0, 3), np.float32),
            np.zeros((0, 3), np.float32),
            np.zeros((0, 2), np.float32),
            np.zeros((0,), np.uint32),
        )
    return TriMesh(
        np.vstack(ps),
        np.vstack(ns),
        np.vstack(us),
        np.concatenate(idxs),
    )


def mat4_euler(rx: float = 0.0, ry: float = 0.0, rz: float = 0.0,
               tx: float = 0.0, ty: float = 0.0, tz: float = 0.0) -> np.ndarray:
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], np.float32)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], np.float32)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], np.float32)
    R = Ry @ Rx @ Rz
    M = np.eye(4, dtype=np.float32)
    M[:3, :3] = R
    M[:3, 3] = [tx, ty, tz]
    return M


def quat_from_euler(rx: float = 0.0, ry: float = 0.0, rz: float = 0.0) -> Tuple[float, float, float, float]:
    """XYZ intrinsic / YXZ extrinsic? Matches Ry @ Rx @ Rz matrix order -> (x, y, z, w)."""
    cx, sx = math.cos(rx * 0.5), math.sin(rx * 0.5)
    cy, sy = math.cos(ry * 0.5), math.sin(ry * 0.5)
    cz, sz = math.cos(rz * 0.5), math.sin(rz * 0.5)
    # q = qy * qx * qz
    # qy*qx:
    w1 = cy * cx
    x1 = cy * sx
    y1 = sy * cx
    z1 = -sy * sx
    # * qz:
    w = w1 * cz - z1 * sz
    x = x1 * cz + y1 * sz
    y = y1 * cz - x1 * sz
    z = z1 * cz + w1 * sz
    ln = math.sqrt(x * x + y * y + z * z + w * w)
    return (x / ln, y / ln, z / ln, w / ln)


def box_uv_for_faces(pos: np.ndarray, nrm: np.ndarray, uv_scale: float = 1.0) -> np.ndarray:
    """Metric triplanar box UV projection."""
    an = np.abs(nrm)
    uv = np.zeros((len(pos), 2), dtype=np.float32)
    mx = (an[:, 0] >= an[:, 1]) & (an[:, 0] >= an[:, 2])
    my = (an[:, 1] > an[:, 0]) & (an[:, 1] >= an[:, 2])
    mz = ~(mx | my)
    uv[mx, 0] = pos[mx, 2]
    uv[mx, 1] = pos[mx, 1]
    uv[my, 0] = pos[my, 0]
    uv[my, 1] = pos[my, 2]
    uv[mz, 0] = pos[mz, 0]
    uv[mz, 1] = pos[mz, 1]
    return uv * uv_scale


def compute_smooth_normals(positions: np.ndarray, indices: np.ndarray) -> np.ndarray:
    tris = indices.reshape(-1, 3)
    v0 = positions[tris[:, 0]]
    v1 = positions[tris[:, 1]]
    v2 = positions[tris[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    n = np.zeros_like(positions, dtype=np.float32)
    np.add.at(n, tris[:, 0], fn)
    np.add.at(n, tris[:, 1], fn)
    np.add.at(n, tris[:, 2], fn)
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    n = np.where(ln > 1e-8, n / np.maximum(ln, 1e-8), np.array([0.0, 1.0, 0.0], np.float32))
    return n.astype(np.float32)


def make_flat_normals(positions: np.ndarray, indices: np.ndarray) -> TriMesh:
    """Unshares vertices to give crisp hard-edge flat normals with triplanar UVs."""
    tris = indices.reshape(-1, 3)
    p = positions[tris.reshape(-1)].astype(np.float32)
    v0 = p[0::3]
    v1 = p[1::3]
    v2 = p[2::3]
    fn = np.cross(v1 - v0, v2 - v0)
    ln = np.linalg.norm(fn, axis=1, keepdims=True)
    fn = fn / np.maximum(ln, 1e-8)
    n = np.repeat(fn, 3, axis=0).astype(np.float32)
    uv = box_uv_for_faces(p, n, 1.0)
    idx = np.arange(len(p), dtype=np.uint32)
    return TriMesh(p, n, uv, idx)


# ---------------------------------------------------------------------------
# High-craft geometry builders
# ---------------------------------------------------------------------------

def beveled_box(w: float, h: float, d: float, bevel: float = 0.008,
                uv_scale: float = 1.0) -> TriMesh:
    """Chamfered 3D box (flat major faces + smooth beveled edges/corners, metric UVs)."""
    b = max(0.0, min(bevel, min(w, h, d) * 0.42))
    if b < 1e-5:
        return plain_box(w, h, d, uv_scale)

    hx, hy, hz = w * 0.5, h * 0.5, d * 0.5
    ix, iy, iz = hx - b, hy - b, hz - b
    parts: List[TriMesh] = []

    def add_quad(p0, p1, p2, p3, n0, n1=None, n2=None, n3=None, uv_mode="box"):
        pts = np.array([p0, p1, p2, p3], np.float32)
        if n1 is None:
            ns = np.tile(np.array(n0, np.float32), (4, 1))
        else:
            ns = np.array([n0, n1, n2, n3], np.float32)
        # Ensure CCW winding matches normal
        c = np.cross(pts[1] - pts[0], pts[2] - pts[0])
        if float(np.dot(c, ns.mean(axis=0))) < 0:
            pts = pts[[0, 3, 2, 1]]
            ns = ns[[0, 3, 2, 1]]
        uv = box_uv_for_faces(pts, ns, uv_scale)
        parts.append(TriMesh(pts, ns, uv, np.array([0, 1, 2, 0, 2, 3], np.uint32)))

    # 6 main flat faces
    add_quad(( ix, -iy,  hz), ( ix,  iy,  hz), (-ix,  iy,  hz), (-ix, -iy,  hz), (0, 0, 1))
    add_quad((-ix, -iy, -hz), (-ix,  iy, -hz), ( ix,  iy, -hz), ( ix, -iy, -hz), (0, 0, -1))
    add_quad(( hx, -iy, -iz), ( hx,  iy, -iz), ( hx,  iy,  iz), ( hx, -iy,  iz), (1, 0, 0))
    add_quad((-hx, -iy,  iz), (-hx,  iy,  iz), (-hx,  iy, -iz), (-hx, -iy, -iz), (-1, 0, 0))
    add_quad((-ix,  hy,  iz), ( ix,  hy,  iz), ( ix,  hy, -iz), (-ix,  hy, -iz), (0, 1, 0))
    add_quad((-ix, -hy, -iz), ( ix, -hy, -iz), ( ix, -hy,  iz), (-ix, -hy,  iz), (0, -1, 0))

    # 12 chamfered edges with outward averaged normals (subtle specular catch!)
    s2 = 0.70710678
    for sy in (-1, 1):
        for sz in (-1, 1):
            n = (0.0, sy * s2, sz * s2)
            p0 = (-ix, sy * hy, sz * iz)
            p1 = ( ix, sy * hy, sz * iz)
            p2 = ( ix, sy * iy, sz * hz)
            p3 = (-ix, sy * iy, sz * hz)
            add_quad(p0, p1, p2, p3, n)
    for sx in (-1, 1):
        for sz in (-1, 1):
            n = (sx * s2, 0.0, sz * s2)
            p0 = (sx * hx, -iy, sz * iz)
            p1 = (sx * hx,  iy, sz * iz)
            p2 = (sx * ix,  iy, sz * hz)
            p3 = (sx * ix, -iy, sz * hz)
            add_quad(p0, p1, p2, p3, n)
    for sx in (-1, 1):
        for sy in (-1, 1):
            n = (sx * s2, sy * s2, 0.0)
            p0 = (sx * hx, sy * iy, -iz)
            p1 = (sx * hx, sy * iy,  iz)
            p2 = (sx * ix, sy * hy,  iz)
            p3 = (sx * ix, sy * hy, -iz)
            add_quad(p0, p1, p2, p3, n)

    # 8 corner triangles
    s3 = 1.0 / math.sqrt(3.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                pts = np.array([
                    (sx * hx, sy * iy, sz * iz),
                    (sx * ix, sy * hy, sz * iz),
                    (sx * ix, sy * iy, sz * hz),
                ], np.float32)
                n_out = np.array([sx * s3, sy * s3, sz * s3], np.float32)
                c = np.cross(pts[1] - pts[0], pts[2] - pts[0])
                if float(np.dot(c, n_out)) < 0:
                    pts = pts[[0, 2, 1]]
                ns = np.tile(n_out, (3, 1))
                uv = box_uv_for_faces(pts, ns, uv_scale)
                parts.append(TriMesh(pts, ns, uv, np.array([0, 1, 2], np.uint32)))

    return merge_meshes(parts)


def plain_box(w: float, h: float, d: float, uv_scale: float = 1.0) -> TriMesh:
    """Clean box with proper outward normals and face-scaled UVs."""
    hx, hy, hz = w * 0.5, h * 0.5, d * 0.5
    faces = [
        ([( hx, -hy,  hz), ( hx,  hy,  hz), (-hx,  hy,  hz), (-hx, -hy,  hz)], (0, 0, 1), (w, h)),
        ([(-hx, -hy, -hz), (-hx,  hy, -hz), ( hx,  hy, -hz), ( hx, -hy, -hz)], (0, 0, -1), (w, h)),
        ([( hx, -hy, -hz), ( hx,  hy, -hz), ( hx,  hy,  hz), ( hx, -hy,  hz)], (1, 0, 0), (d, h)),
        ([(-hx, -hy,  hz), (-hx,  hy,  hz), (-hx,  hy, -hz), (-hx, -hy, -hz)], (-1, 0, 0), (d, h)),
        ([(-hx,  hy,  hz), ( hx,  hy,  hz), ( hx,  hy, -hz), (-hx,  hy, -hz)], (0, 1, 0), (w, d)),
        ([(-hx, -hy, -hz), ( hx, -hy, -hz), ( hx, -hy,  hz), (-hx, -hy,  hz)], (0, -1, 0), (w, d)),
    ]
    parts = []
    for pts, n, (uw, uh) in faces:
        pa = np.array(pts, np.float32)
        na = np.tile(np.array(n, np.float32), (4, 1))
        c = np.cross(pa[1] - pa[0], pa[2] - pa[0])
        if float(np.dot(c, na[0])) < 0:
            pa = pa[[0, 3, 2, 1]]
        uv = np.array([[0, 0], [0, uh], [uw, uh], [uw, 0]], np.float32) * uv_scale
        parts.append(TriMesh(pa, na, uv, np.array([0, 1, 2, 0, 2, 3], np.uint32)))
    return merge_meshes(parts)


def uv_quad(w: float, h: float) -> TriMesh:
    """Front-facing (+Z) unit-UV quad [0..1] for decals, screens, signs, dials."""
    hx, hy = w * 0.5, h * 0.5
    p = np.array([[-hx, -hy, 0], [hx, -hy, 0], [hx, hy, 0], [-hx, hy, 0]], np.float32)
    n = np.tile(np.array([0, 0, 1], np.float32), (4, 1))
    # glTF UV origin is top-left in PNG? Three.js GLTFLoader sets flipY=false so v=0 is TOP!
    uv = np.array([[0, 1], [1, 1], [1, 0], [0, 0]], np.float32)
    idx = np.array([0, 1, 2, 0, 2, 3], np.uint32)
    return TriMesh(p, n, uv, idx)


def uv_disc(radius: float, segs: int = 32) -> TriMesh:
    """Front-facing (+Z) disc with centered [0..1] circular UVs (for clock dials, gauges)."""
    pts = [(0.0, 0.0, 0.0)]
    uvs = [(0.5, 0.5)]
    for i in range(segs):
        a = i / segs * math.tau
        pts.append((math.cos(a) * radius, math.sin(a) * radius, 0.0))
        uvs.append((0.5 + math.cos(a) * 0.5, 0.5 - math.sin(a) * 0.5))
    idx = []
    for i in range(segs):
        idx.extend([0, 1 + i, 1 + (i + 1) % segs])
    p = np.array(pts, np.float32)
    n = np.tile(np.array([0, 0, 1], np.float32), (len(p), 1))
    return TriMesh(p, n, np.array(uvs, np.float32), np.array(idx, np.uint32))


def cylinder(r_top: float, r_bot: float, height: float, segs: int = 24,
             cap_top: bool = True, cap_bot: bool = True, uv_scale: float = 1.0) -> TriMesh:
    """Vertical Y-axis cylinder/cone centered at origin with crisp separate caps."""
    hy = height * 0.5
    parts: List[TriMesh] = []
    # Side shell
    p, n, uv, idx = [], [], [], []
    slope = (r_bot - r_top) / max(height, 1e-6)
    for i in range(segs + 1):
        u = i / segs
        ang = u * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        nv = np.array([ca, slope, sa], np.float32)
        nv /= np.linalg.norm(nv)
        p.append((r_bot * ca, -hy, r_bot * sa))
        n.append(nv)
        uv.append((u * math.tau * max(r_bot, r_top, 0.05) * uv_scale, 0.0))
        p.append((r_top * ca, hy, r_top * sa))
        n.append(nv)
        uv.append((u * math.tau * max(r_bot, r_top, 0.05) * uv_scale, height * uv_scale))
    for i in range(segs):
        a = i * 2
        idx.extend([a, a + 1, a + 3, a, a + 3, a + 2])
    # Verify outward winding
    pa = np.array(p, np.float32)
    na = np.array(n, np.float32)
    ia = np.array(idx, np.uint32)
    if len(ia) >= 3:
        c = np.cross(pa[ia[1]] - pa[ia[0]], pa[ia[2]] - pa[ia[0]])
        if float(np.dot(c, na[ia[0]])) < 0:
            ia = ia.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
    parts.append(TriMesh(pa, na, np.array(uv, np.float32), ia))

    if cap_top and r_top > 1e-5:
        cp = [(0.0, hy, 0.0)]
        cu = [(0.5, 0.5)]
        for i in range(segs):
            a = i / segs * math.tau
            cp.append((r_top * math.cos(a), hy, r_top * math.sin(a)))
            cu.append((0.5 + 0.5 * math.cos(a), 0.5 + 0.5 * math.sin(a)))
        ci = []
        for i in range(segs):
            ci.extend([0, 1 + (i + 1) % segs, 1 + i])
        parts.append(TriMesh(
            np.array(cp, np.float32),
            np.tile(np.array([0, 1, 0], np.float32), (len(cp), 1)),
            np.array(cu, np.float32),
            np.array(ci, np.uint32),
        ))
    if cap_bot and r_bot > 1e-5:
        cp = [(0.0, -hy, 0.0)]
        cu = [(0.5, 0.5)]
        for i in range(segs):
            a = i / segs * math.tau
            cp.append((r_bot * math.cos(a), -hy, r_bot * math.sin(a)))
            cu.append((0.5 + 0.5 * math.cos(a), 0.5 + 0.5 * math.sin(a)))
        ci = []
        for i in range(segs):
            ci.extend([0, 1 + i, 1 + (i + 1) % segs])
        parts.append(TriMesh(
            np.array(cp, np.float32),
            np.tile(np.array([0, -1, 0], np.float32), (len(cp), 1)),
            np.array(cu, np.float32),
            np.array(ci, np.uint32),
        ))
    return merge_meshes(parts)


def torus(major_r: float, minor_r: float, major_segs: int = 36,
          minor_segs: int = 16, uv_scale: float = 1.0) -> TriMesh:
    """Torus lying in the XY plane (around Z axis — ideal for wheels, valves, gaskets)."""
    p, n, uv, idx = [], [], [], []
    for i in range(major_segs + 1):
        u = i / major_segs
        a = u * math.tau
        ca, sa = math.cos(a), math.sin(a)
        for j in range(minor_segs + 1):
            v = j / minor_segs
            b = v * math.tau
            cb, sb = math.cos(b), math.sin(b)
            r = major_r + minor_r * cb
            p.append((r * ca, r * sa, minor_r * sb))
            n.append((cb * ca, cb * sa, sb))
            uv.append((u * math.tau * major_r * uv_scale, v * math.tau * minor_r * uv_scale))
    stride = minor_segs + 1
    for i in range(major_segs):
        for j in range(minor_segs):
            a = i * stride + j
            b = (i + 1) * stride + j
            idx.extend([a, b, b + 1, a, b + 1, a + 1])
    pa, na, ia = np.array(p, np.float32), np.array(n, np.float32), np.array(idx, np.uint32)
    c = np.cross(pa[ia[1]] - pa[ia[0]], pa[ia[2]] - pa[ia[0]])
    if float(np.dot(c, na[ia[0]])) < 0:
        ia = ia.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
    return TriMesh(pa, na, np.array(uv, np.float32), ia)


def lathe(profile: Sequence[Tuple[float, float]], segs: int = 28,
          uv_scale: float = 1.0, flip_normals: bool = False) -> TriMesh:
    """Revolves (radius, y) profile points around the +Y axis."""
    pts_prof = [(max(float(r), 0.0005), float(y)) for r, y in profile]
    # Arc length along profile for V coordinate
    arc = [0.0]
    for i in range(1, len(pts_prof)):
        dr = pts_prof[i][0] - pts_prof[i - 1][0]
        dy = pts_prof[i][1] - pts_prof[i - 1][1]
        arc.append(arc[-1] + math.hypot(dr, dy))
    total_r = max((r for r, _ in pts_prof), default=0.05)

    p, uv, idx = [], [], []
    for k, (r, y) in enumerate(pts_prof):
        for i in range(segs + 1):
            u = i / segs
            a = u * math.tau
            p.append((r * math.cos(a), y, r * math.sin(a)))
            uv.append((u * math.tau * total_r * uv_scale, arc[k] * uv_scale))
    stride = segs + 1
    for k in range(len(pts_prof) - 1):
        for i in range(segs):
            a = k * stride + i
            b = (k + 1) * stride + i
            idx.extend([a, b, b + 1, a, b + 1, a + 1])
    pa = np.array(p, np.float32)
    ia = np.array(idx, np.uint32)
    na = compute_smooth_normals(pa, ia)
    # Check outward normal on widest ring
    widest_k = max(range(len(pts_prof)), key=lambda idx_k: pts_prof[idx_k][0])
    sample_v = widest_k * stride
    rad_dir = np.array([pa[sample_v, 0], 0.0, pa[sample_v, 2]], np.float32)
    if float(np.dot(na[sample_v], rad_dir)) < 0:
        ia = ia.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
        na = compute_smooth_normals(pa, ia)
    if flip_normals:
        ia = ia.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
        na = -na
    return TriMesh(pa, na, np.array(uv, np.float32), ia)


def catmull_rom(ctrl: Sequence[Sequence[float]], samples_per_seg: int = 8) -> np.ndarray:
    """Smooth Catmull-Rom spline through control points."""
    pts = [np.array(c, np.float32) for c in ctrl]
    if len(pts) < 2:
        return np.array(pts, np.float32)
    ext = [pts[0] - (pts[1] - pts[0])] + pts + [pts[-1] + (pts[-1] - pts[-2])]
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2, t3 = t * t, t * t * t
            val = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(val)
    out.append(pts[-1])
    return np.array(out, np.float32)


def sweep_tube(path: Sequence[Sequence[float]], radius: float | Sequence[float],
               segs: int = 12, cap: bool = True, uv_scale: float = 1.0) -> TriMesh:
    """Parallel-transport (Bishop frame) swept tube along 3D polyline."""
    pts = np.asarray(path, dtype=np.float32)
    npts = len(pts)
    if isinstance(radius, (int, float)):
        rads = np.full(npts, float(radius), np.float32)
    else:
        r_in = np.asarray(radius, np.float32)
        if len(r_in) == npts:
            rads = r_in
        else:
            rads = np.interp(
                np.linspace(0.0, 1.0, npts, dtype=np.float32),
                np.linspace(0.0, 1.0, len(r_in), dtype=np.float32),
                r_in,
            ).astype(np.float32)

    tangents = np.zeros_like(pts)
    for i in range(npts):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == npts - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        ln = np.linalg.norm(t)
        tangents[i] = t / ln if ln > 1e-8 else np.array([0, 1, 0], np.float32)

    # Initial normal orthogonal to t0
    up = np.array([0, 1, 0], np.float32) if abs(tangents[0, 1]) < 0.9 else np.array([1, 0, 0], np.float32)
    n_vec = np.cross(tangents[0], up)
    n_vec /= np.linalg.norm(n_vec)
    normals = [n_vec]
    for i in range(1, npts):
        t0, t1 = tangents[i - 1], tangents[i]
        axis = np.cross(t0, t1)
        ax_len = float(np.linalg.norm(axis))
        if ax_len > 1e-6:
            axis /= ax_len
            ang = math.acos(float(np.clip(np.dot(t0, t1), -1.0, 1.0)))
            # Rodrigues rotation
            c, s = math.cos(ang), math.sin(ang)
            v = normals[-1]
            v_rot = v * c + np.cross(axis, v) * s + axis * np.dot(axis, v) * (1.0 - c)
            v_rot /= np.linalg.norm(v_rot)
            normals.append(v_rot)
        else:
            normals.append(normals[-1])

    p, n, uv, idx = [], [], [], []
    arc = 0.0
    for i in range(npts):
        if i > 0:
            arc += float(np.linalg.norm(pts[i] - pts[i - 1]))
        nv = normals[i]
        bv = np.cross(tangents[i], nv)
        r = float(rads[i])
        for j in range(segs + 1):
            u = j / segs
            a = u * math.tau
            d = math.cos(a) * nv + math.sin(a) * bv
            p.append(pts[i] + r * d)
            n.append(d)
            uv.append((u * math.tau * max(r, 0.01) * uv_scale, arc * uv_scale))
    stride = segs + 1
    for i in range(npts - 1):
        for j in range(segs):
            a = i * stride + j
            b = (i + 1) * stride + j
            idx.extend([a, a + 1, b + 1, a, b + 1, b])
    pa, na, ia = np.array(p, np.float32), np.array(n, np.float32), np.array(idx, np.uint32)
    c = np.cross(pa[ia[1]] - pa[ia[0]], pa[ia[2]] - pa[ia[0]])
    if float(np.dot(c, na[ia[0]])) < 0:
        ia = ia.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
    parts = [TriMesh(pa, na, np.array(uv, np.float32), ia)]

    if cap:
        for end_idx, sign in ((0, -1.0), (npts - 1, 1.0)):
            tn = tangents[end_idx] * sign
            nv = normals[end_idx]
            bv = np.cross(tangents[end_idx], nv)
            r = float(rads[end_idx])
            cp = [pts[end_idx]]
            cu = [(0.5, 0.5)]
            for j in range(segs):
                a = j / segs * math.tau
                d = math.cos(a) * nv + math.sin(a) * bv
                cp.append(pts[end_idx] + r * d)
                cu.append((0.5 + 0.5 * math.cos(a), 0.5 + 0.5 * math.sin(a)))
            ci = []
            for j in range(segs):
                ci.extend([0, 1 + j, 1 + (j + 1) % segs])
            cpa = np.array(cp, np.float32)
            cia = np.array(ci, np.uint32)
            c_n = np.cross(cpa[cia[1]] - cpa[cia[0]], cpa[cia[2]] - cpa[cia[0]])
            if float(np.dot(c_n, tn)) < 0:
                cia = cia.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
            parts.append(TriMesh(cpa, np.tile(tn, (len(cp), 1)), np.array(cu, np.float32), cia))
    return merge_meshes(parts)


def grid_sheet(w: float, h: float, nx: int, ny: int,
               height_fn, uv_scale: float = 1.0, thickness: float = 0.0) -> TriMesh:
    """Sculpted parametric sheet (curtains, pillows, blankets, gauze tails)."""
    def build_layer(z_off: float, flip: bool) -> TriMesh:
        p, uv, idx = [], [], []
        for j in range(ny + 1):
            v = j / ny
            y = (v - 0.5) * h
            for i in range(nx + 1):
                u = i / nx
                x = (u - 0.5) * w
                z = float(height_fn(u, v)) + z_off
                p.append((x, y, z))
                uv.append((u * w * uv_scale, v * h * uv_scale))
        stride = nx + 1
        for j in range(ny):
            for i in range(nx):
                a = j * stride + i
                b = (j + 1) * stride + i
                if flip:
                    idx.extend([a, b, b + 1, a, b + 1, a + 1])
                else:
                    idx.extend([a, a + 1, b + 1, a, b + 1, b])
        pa = np.array(p, np.float32)
        ia = np.array(idx, np.uint32)
        na = compute_smooth_normals(pa, ia)
        return TriMesh(pa, na, np.array(uv, np.float32), ia)

    if thickness <= 1e-5:
        return build_layer(0.0, False)
    top = build_layer(thickness * 0.5, False)
    bot = build_layer(-thickness * 0.5, True)
    return merge_meshes([top, bot])


def rounded_pillow(w: float, h: float, d: float, nx: int = 20, ny: int = 16) -> TriMesh:
    """Plump sculpted pillow with pinched edge seams (centered at origin, lying flat on XZ)."""
    p_top, uv, idx_t = [], [], []
    p_bot, idx_b = [], []
    for j in range(ny + 1):
        v = j / ny
        z = (v - 0.5) * d
        ev = math.sin(v * math.pi)
        for i in range(nx + 1):
            u = i / nx
            x = (u - 0.5) * w
            eu = math.sin(u * math.pi)
            bulge = (eu * ev) ** 0.58 * h * 0.5
            # Slight center head-dent for realism
            dent = -0.015 * math.exp(-((u - 0.5) ** 2 + (v - 0.5) ** 2) * 18.0)
            p_top.append((x, bulge + dent, z))
            p_bot.append((x, -bulge * 0.72, z))
            uv.append((u * w * 2.0, v * d * 2.0))
    stride = nx + 1
    for j in range(ny):
        for i in range(nx):
            a = j * stride + i
            b = (j + 1) * stride + i
            idx_t.extend([a, b, b + 1, a, b + 1, a + 1])
            idx_b.extend([a, a + 1, b + 1, a, b + 1, b])
    pa_t, ia_t = np.array(p_top, np.float32), np.array(idx_t, np.uint32)
    na_t = compute_smooth_normals(pa_t, ia_t)
    if float(na_t[:, 1].mean()) < 0:
        ia_t = ia_t.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
        na_t = compute_smooth_normals(pa_t, ia_t)
    pa_b, ia_b = np.array(p_bot, np.float32), np.array(idx_b, np.uint32)
    na_b = compute_smooth_normals(pa_b, ia_b)
    if float(na_b[:, 1].mean()) > 0:
        ia_b = ia_b.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
        na_b = compute_smooth_normals(pa_b, ia_b)
    uva = np.array(uv, np.float32)
    return merge_meshes([TriMesh(pa_t, na_t, uva, ia_t), TriMesh(pa_b, na_b, uva, ia_b)])


def frame_rect(outer_w: float, outer_h: float, border: float, depth: float,
               bevel: float = 0.004, uv_scale: float = 1.0) -> TriMesh:
    """Hollow rectangular perimeter frame lying in XY plane with depth along Z."""
    iw = outer_w - border * 2
    parts = [
        beveled_box(outer_w, border, depth, bevel, uv_scale).translate(0, (outer_h - border) * 0.5, 0),
        beveled_box(outer_w, border, depth, bevel, uv_scale).translate(0, -(outer_h - border) * 0.5, 0),
        beveled_box(border, max(outer_h - border * 2, 0.01), depth, bevel, uv_scale).translate(-(iw + border) * 0.5, 0, 0),
        beveled_box(border, max(outer_h - border * 2, 0.01), depth, bevel, uv_scale).translate((iw + border) * 0.5, 0, 0),
    ]
    return merge_meshes(parts)


# ---------------------------------------------------------------------------
# glTF 2.0 Scene Graph, Materials, Textures, Animations & Binary Exporter
# ---------------------------------------------------------------------------

@dataclass
class PBRMaterial:
    name: str
    base_color_factor: Tuple[float, float, float, float] = (1.0, 1.0, 1.0, 1.0)
    metallic_factor: float = 0.0
    roughness_factor: float = 1.0
    emissive_factor: Tuple[float, float, float] = (0.0, 0.0, 0.0)
    albedo_path: Optional[Path] = None
    normal_path: Optional[Path] = None
    orm_path: Optional[Path] = None       # R=AO, G=Rough, B=Metal
    emissive_path: Optional[Path] = None
    alpha_mode: str = "OPAQUE"            # OPAQUE | MASK | BLEND
    double_sided: bool = False
    normal_scale: float = 1.0
    tex_max_dim: int = 1024               # smart browser cap inside GLB
    jpeg_quality: int = 86


@dataclass
class SceneNode:
    name: str
    mesh_parts: List[Tuple[TriMesh, PBRMaterial]] = field(default_factory=list)
    translation: Tuple[float, float, float] = (0.0, 0.0, 0.0)
    rotation: Tuple[float, float, float, float] = (0.0, 0.0, 0.0, 1.0)
    scale: Tuple[float, float, float] = (1.0, 1.0, 1.0)
    children: List["SceneNode"] = field(default_factory=list)


@dataclass
class AnimTrack:
    node_name: str
    path: str  # "translation" | "rotation" | "scale"
    times: List[float]
    values: List[Sequence[float]]
    interpolation: str = "LINEAR"


@dataclass
class AnimClip:
    name: str
    tracks: List[AnimTrack]


class GLBBuilder:
    def __init__(self, asset_name: str):
        self.asset_name = asset_name
        self.roots: List[SceneNode] = []
        self.animations: List[AnimClip] = []
        self._bin = bytearray()
        self._buffer_views: List[dict] = []
        self._accessors: List[dict] = []
        self._images: List[dict] = []
        self._textures: List[dict] = []
        self._image_cache: Dict[Tuple[str, int, int, bool], int] = {}
        self._materials: List[dict] = []
        self._mat_cache: Dict[str, int] = {}

    def add_node(self, node: SceneNode) -> SceneNode:
        self.roots.append(node)
        return node

    def add_animation(self, clip: AnimClip):
        self.animations.append(clip)

    def _pad4(self):
        rem = len(self._bin) % 4
        if rem:
            self._bin.extend(b"\x00" * (4 - rem))

    def _push_bytes(self, data: bytes, target: Optional[int] = None) -> int:
        self._pad4()
        offset = len(self._bin)
        self._bin.extend(data)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
        if target is not None:
            bv["target"] = target
        idx = len(self._buffer_views)
        self._buffer_views.append(bv)
        return idx

    def _push_accessor(self, arr: np.ndarray, comp_type: int, acc_type: str,
                       target: Optional[int] = None, with_bounds: bool = False) -> int:
        bv = self._push_bytes(arr.tobytes(), target=target)
        acc = {
            "bufferView": bv,
            "componentType": comp_type,
            "count": int(arr.shape[0]),
            "type": acc_type,
        }
        if with_bounds and len(arr) > 0:
            if arr.ndim == 1:
                acc["min"] = [float(arr.min())]
                acc["max"] = [float(arr.max())]
            else:
                acc["min"] = [float(x) for x in arr.min(axis=0)]
                acc["max"] = [float(x) for x in arr.max(axis=0)]
        idx = len(self._accessors)
        self._accessors.append(acc)
        return idx

    def _embed_image(self, path: Path, max_dim: int, jpeg_q: int, force_png: bool) -> int:
        key = (str(path.resolve()), max_dim, jpeg_q, force_png)
        if key in self._image_cache:
            return self._image_cache[key]
        img = Image.open(path)
        has_alpha = img.mode in ("RGBA", "LA") or ("transparency" in img.info)
        if max(img.size) > max_dim:
            img = img.copy()
            img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        if force_png or has_alpha:
            img.convert("RGBA" if has_alpha else "RGB").save(buf, format="PNG", optimize=True)
            mime = "image/png"
        else:
            img.convert("RGB").save(buf, format="JPEG", quality=jpeg_q, optimize=True)
            mime = "image/jpeg"
        bv = self._push_bytes(buf.getvalue())
        img_idx = len(self._images)
        self._images.append({"bufferView": bv, "mimeType": mime, "name": path.stem})
        tex_idx = len(self._textures)
        self._textures.append({"source": img_idx, "sampler": 0})
        self._image_cache[key] = tex_idx
        return tex_idx

    def _get_material(self, mat: PBRMaterial) -> int:
        if mat.name in self._mat_cache:
            return self._mat_cache[mat.name]
        pbr: dict = {
            "baseColorFactor": [float(c) for c in mat.base_color_factor],
            "metallicFactor": float(mat.metallic_factor),
            "roughnessFactor": float(mat.roughness_factor),
        }
        if mat.albedo_path is not None and mat.albedo_path.exists():
            is_sign = ("screens" in str(mat.albedo_path) or "signage" in str(mat.albedo_path)
                       or "decals" in str(mat.albedo_path) or "clock_dial" in str(mat.albedo_path)
                       or mat.alpha_mode != "OPAQUE")
            t_idx = self._embed_image(mat.albedo_path, mat.tex_max_dim, mat.jpeg_quality, is_sign)
            pbr["baseColorTexture"] = {"index": t_idx}
        if mat.orm_path is not None and mat.orm_path.exists():
            t_idx = self._embed_image(mat.orm_path, mat.tex_max_dim, max(mat.jpeg_quality, 90), False)
            pbr["metallicRoughnessTexture"] = {"index": t_idx}
            pbr["metallicFactor"] = 1.0
            pbr["roughnessFactor"] = 1.0

        mdef: dict = {"name": mat.name, "pbrMetallicRoughness": pbr}
        if mat.normal_path is not None and mat.normal_path.exists():
            t_idx = self._embed_image(mat.normal_path, mat.tex_max_dim, 92, False)
            mdef["normalTexture"] = {"index": t_idx, "scale": float(mat.normal_scale)}
        if mat.orm_path is not None and mat.orm_path.exists():
            # Reuse the exact same ORM texture index (R=AO)!
            t_idx = self._embed_image(mat.orm_path, mat.tex_max_dim, max(mat.jpeg_quality, 90), False)
            mdef["occlusionTexture"] = {"index": t_idx, "strength": 1.0}
        if mat.emissive_path is not None and mat.emissive_path.exists():
            t_idx = self._embed_image(mat.emissive_path, mat.tex_max_dim, 90, True)
            mdef["emissiveTexture"] = {"index": t_idx}
        if any(c > 0.0 for c in mat.emissive_factor):
            mdef["emissiveFactor"] = [float(c) for c in mat.emissive_factor]
        if mat.alpha_mode != "OPAQUE":
            mdef["alphaMode"] = mat.alpha_mode
        if mat.double_sided:
            mdef["doubleSided"] = True

        idx = len(self._materials)
        self._materials.append(mdef)
        self._mat_cache[mat.name] = idx
        return idx

    def export(self, out_path: Path, ground_y: bool = False) -> dict:
        nodes_json: List[dict] = []
        meshes_json: List[dict] = []
        node_name_to_idx: Dict[str, int] = {}

        # Optional grounding: shift root vertices/positions so lowest point sits at y=0
        if ground_y and self.roots:
            min_y = 1e9
            def scan_min(nd: SceneNode, py: float):
                nonlocal min_y
                cy = py + nd.translation[1]
                for tm, _ in nd.mesh_parts:
                    if len(tm.positions) > 0:
                        min_y = min(min_y, float(tm.positions[:, 1].min()) + cy)
                for ch in nd.children:
                    scan_min(ch, cy)
            for r in self.roots:
                scan_min(r, 0.0)
            if min_y < 1e8 and abs(min_y) > 1e-5:
                for r in self.roots:
                    tx, ty, tz = r.translation
                    r.translation = (tx, ty - min_y, tz)

        def emit_node(nd: SceneNode) -> int:
            idx = len(nodes_json)
            nd_j: dict = {"name": nd.name}
            if nd.translation != (0.0, 0.0, 0.0):
                nd_j["translation"] = [float(x) for x in nd.translation]
            if nd.rotation != (0.0, 0.0, 0.0, 1.0):
                nd_j["rotation"] = [float(x) for x in nd.rotation]
            if nd.scale != (1.0, 1.0, 1.0):
                nd_j["scale"] = [float(x) for x in nd.scale]

            if nd.mesh_parts:
                # Merge parts sharing the same material name to minimize draw calls!
                grouped: Dict[str, Tuple[List[TriMesh], PBRMaterial]] = {}
                for tm, mat in nd.mesh_parts:
                    if len(tm.positions) == 0 or len(tm.indices) == 0:
                        continue
                    if mat.name not in grouped:
                        grouped[mat.name] = ([], mat)
                    grouped[mat.name][0].append(tm)
                prims = []
                for mlist, mat in grouped.values():
                    merged = merge_meshes(mlist)
                    p_acc = self._push_accessor(merged.positions.astype(np.float32), 5126, "VEC3", 34962, with_bounds=True)
                    n_acc = self._push_accessor(merged.normals.astype(np.float32), 5126, "VEC3", 34962)
                    uv_acc = self._push_accessor(merged.uvs.astype(np.float32), 5126, "VEC2", 34962)
                    i_arr = merged.indices.astype(np.uint32)
                    i_acc = self._push_accessor(i_arr, 5125, "SCALAR", 34963)
                    m_idx = self._get_material(mat)
                    prims.append({
                        "attributes": {"POSITION": p_acc, "NORMAL": n_acc, "TEXCOORD_0": uv_acc},
                        "indices": i_acc,
                        "material": m_idx,
                    })
                if prims:
                    mesh_idx = len(meshes_json)
                    meshes_json.append({"name": f"{nd.name}_Mesh", "primitives": prims})
                    nd_j["mesh"] = mesh_idx

            nodes_json.append(nd_j)
            node_name_to_idx[nd.name] = idx
            if nd.children:
                nd_j["children"] = [emit_node(ch) for ch in nd.children]
            return idx

        scene_roots = [emit_node(r) for r in self.roots]

        anims_json = []
        for clip in self.animations:
            samplers, channels = [], []
            for tr in clip.tracks:
                if tr.node_name not in node_name_to_idx:
                    continue
                t_arr = np.asarray(tr.times, np.float32)
                t_acc = self._push_accessor(t_arr, 5126, "SCALAR", with_bounds=True)
                v_arr = np.asarray(tr.values, np.float32)
                atype = "VEC4" if tr.path == "rotation" else "VEC3"
                v_acc = self._push_accessor(v_arr, 5126, atype)
                s_idx = len(samplers)
                samplers.append({"input": t_acc, "interpolation": tr.interpolation, "output": v_acc})
                channels.append({
                    "sampler": s_idx,
                    "target": {"node": node_name_to_idx[tr.node_name], "path": tr.path},
                })
            if channels:
                anims_json.append({"name": clip.name, "samplers": samplers, "channels": channels})

        self._pad4()
        gltf: dict = {
            "asset": {"version": "2.0", "generator": "EchoesOfUs-Pipeline/1.0"},
            "scene": 0,
            "scenes": [{"name": self.asset_name, "nodes": scene_roots}],
            "nodes": nodes_json,
            "meshes": meshes_json,
            "materials": self._materials,
            "buffers": [{"byteLength": len(self._bin)}],
            "bufferViews": self._buffer_views,
            "accessors": self._accessors,
        }
        if self._textures:
            gltf["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
            gltf["textures"] = self._textures
            gltf["images"] = self._images
        if anims_json:
            gltf["animations"] = anims_json

        json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
        while len(json_bytes) % 4 != 0:
            json_bytes += b" "

        total_len = 12 + 8 + len(json_bytes) + 8 + len(self._bin)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with out_path.open("wb") as f:
            f.write(struct.pack("<4sII", b"glTF", 2, total_len))
            f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))  # JSON
            f.write(json_bytes)
            f.write(struct.pack("<II", len(self._bin), 0x004E4942))   # BIN
            f.write(self._bin)

        stats = validate_glb(out_path)
        return stats


def validate_glb(path: Path) -> dict:
    b = path.read_bytes()
    magic, ver, length = struct.unpack_from("<4sII", b, 0)
    assert magic == b"glTF", f"Bad GLB magic in {path}"
    assert ver == 2, f"Bad glTF version {ver} in {path}"
    assert length == len(b), f"GLB length mismatch in {path}: {length} != {len(b)}"
    clen, ctype = struct.unpack_from("<II", b, 12)
    assert ctype == 0x4E4F534A, f"First chunk not JSON in {path}"
    j = json.loads(b[20:20 + clen].decode("utf-8"))
    acc = j.get("accessors", [])
    verts = tris = 0
    for m in j.get("meshes", []):
        for pr in m.get("primitives", []):
            pi = pr.get("attributes", {}).get("POSITION")
            if pi is not None:
                verts += acc[pi]["count"]
            if "indices" in pr:
                tris += acc[pr["indices"]]["count"] // 3
    return {
        "file": path.name,
        "kb": round(len(b) / 1024, 1),
        "verts": verts,
        "tris": tris,
        "materials": len(j.get("materials", [])),
        "images": len(j.get("images", [])),
        "anims": [a["name"] for a in j.get("animations", [])],
    }


# ---------------------------------------------------------------------------
# Material helper referencing our generated PBR texture library
# ---------------------------------------------------------------------------

TEX_ROOT = Path(r"d:\Echoes-Of-Us\public\assets\textures")


def tex_mat(tex_dir_name: str, mat_name: Optional[str] = None,
            tint: Tuple[float, float, float, float] = (1.0, 1.0, 1.0, 1.0),
            normal_scale: float = 1.0, max_dim: int = 1024,
            double_sided: bool = False, alpha_mode: str = "OPAQUE",
            emissive: Tuple[float, float, float] = (0.0, 0.0, 0.0)) -> PBRMaterial:
    d = TEX_ROOT / tex_dir_name
    return PBRMaterial(
        name=mat_name or tex_dir_name,
        base_color_factor=tint,
        albedo_path=d / "albedo.png" if (d / "albedo.png").exists() else None,
        normal_path=d / "normal.png" if (d / "normal.png").exists() else None,
        orm_path=d / "orm.png" if (d / "orm.png").exists() else None,
        emissive_factor=emissive,
        normal_scale=normal_scale,
        tex_max_dim=max_dim,
        double_sided=double_sided,
        alpha_mode=alpha_mode,
    )


def img_mat(rel_path: str, mat_name: str, roughness: float = 0.55,
            metallic: float = 0.0, alpha_mode: str = "OPAQUE",
            emissive_tint: Tuple[float, float, float] = (0.0, 0.0, 0.0),
            double_sided: bool = False, max_dim: int = 1024) -> PBRMaterial:
    p = TEX_ROOT / rel_path
    return PBRMaterial(
        name=mat_name,
        roughness_factor=roughness,
        metallic_factor=metallic,
        albedo_path=p if p.exists() else None,
        emissive_path=p if (p.exists() and any(c > 0 for c in emissive_tint)) else None,
        emissive_factor=emissive_tint,
        alpha_mode=alpha_mode,
        double_sided=double_sided,
        tex_max_dim=max_dim,
    )


def glass_mat(name: str = "glass_clear", color=(0.76, 0.85, 0.87, 0.28),
              roughness: float = 0.08, metallic: float = 0.05) -> PBRMaterial:
    return PBRMaterial(
        name=name,
        base_color_factor=color,
        roughness_factor=roughness,
        metallic_factor=metallic,
        alpha_mode="BLEND",
        double_sided=True,
    )
