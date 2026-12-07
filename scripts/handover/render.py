# -*- coding: utf-8 -*-
"""交接文档出图：正交投影 + z-buffer + 线稿（轮廓 / 折痕 / 深度跳变）+ 淡色平涂。

纯 numpy + 一个 C 光栅化核心（raster.c；没有 C 编译器的机器用同式的 numpy 版，慢一些）。不依赖 OpenGL。
相机：世界 z 朝上；az = 从 +x 轴逆时针的方位角（相机所在方向），el = 仰角。
"""
import ctypes, math, os, shutil, subprocess
from pathlib import Path
import numpy as np
from PIL import Image

_SO = os.environ.get("RASTER_SO") or str(Path(__file__).with_name("raster.so"))


def _load():
    if not os.path.exists(_SO):  # 首次运行现编译（raster.so 不进仓库）
        if not shutil.which("cc"):
            return None          # 没有 C 编译器（Windows 本机）：用下面的 _raster_np
        subprocess.run(["cc", "-O2", "-shared", "-fPIC", str(Path(__file__).with_name("raster.c")), "-o", _SO], check=True)
    lib = ctypes.CDLL(_SO)
    lib.raster.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_int,
                           ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p]
    return lib


_lib = _load()


def _raster_np(W, H, tri, ids, zb, ib):
    """raster.c 的 numpy 版：逐个三角形、在包围盒里按重心坐标判内外，float32、运算次序照 raster.c，结果相同。"""
    f = np.float32
    zb2, ib2 = zb.reshape(H, W), ib.reshape(H, W)
    x0, y0, z0, x1, y1, z1, x2, y2, z2 = (tri[:, k] for k in range(9))
    area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
    minx = np.maximum(np.floor(np.minimum(x0, np.minimum(x1, x2))), 0).astype(np.int64)
    maxx = np.minimum(np.ceil(np.maximum(x0, np.maximum(x1, x2))), W - 1).astype(np.int64)
    miny = np.maximum(np.floor(np.minimum(y0, np.minimum(y1, y2))), 0).astype(np.int64)
    maxy = np.minimum(np.ceil(np.maximum(y0, np.maximum(y1, y2))), H - 1).astype(np.int64)
    ok = (np.abs(area) >= f(1e-12)) & (maxx >= minx) & (maxy >= miny)
    eps = f(-1e-6)
    for t in np.nonzero(ok)[0]:
        a0, a1, b0, b1 = minx[t], maxx[t] + 1, miny[t], maxy[t] + 1
        px = (np.arange(a0, a1, dtype=f) + f(0.5))[None, :]
        py = (np.arange(b0, b1, dtype=f) + f(0.5))[:, None]
        inv = f(1.0) / area[t]
        w0 = ((x1[t] - px) * (y2[t] - py) - (x2[t] - px) * (y1[t] - py)) * inv
        w1 = ((x2[t] - px) * (y0[t] - py) - (x0[t] - px) * (y2[t] - py)) * inv
        w2 = f(1.0) - w0 - w1
        z = w0 * z0[t] + w1 * z1[t] + w2 * z2[t]
        zs = zb2[b0:b1, a0:a1]
        m = (w0 >= eps) & (w1 >= eps) & (w2 >= eps) & (z < zs)
        if m.any():
            zs[m] = z[m]
            ib2[b0:b1, a0:a1][m] = ids[t]


INK = np.array([28, 30, 32], np.float32)

def view_basis(az, el):
    az, el = math.radians(az), math.radians(el)
    eye = np.array([math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)])
    fwd = -eye
    up0 = np.array([0, 0, 1.0]) if abs(el) < math.radians(89) else np.array([-math.cos(az), -math.sin(az), 0.0])
    right = np.cross(fwd, up0); right /= np.linalg.norm(right)
    up = np.cross(right, fwd)
    return right, up, fwd

class Cam:
    def __init__(self, az, el, W, H, scale, center):
        self.r, self.u, self.f = view_basis(az, el)
        self.W, self.H, self.s = W, H, scale
        self.c = np.asarray(center, float)
    def proj(self, P):
        P = np.asarray(P, float) - self.c
        x = P @ self.r * self.s + self.W / 2
        y = -(P @ self.u) * self.s + self.H / 2
        z = P @ self.f
        return np.c_[x, y, z]

def fit_cam(verts, az, el, W, H, margin=0.06, pad_px=None):
    r, u, f = view_basis(az, el)
    sx, sy = verts @ r, verts @ u
    w, h = sx.max() - sx.min(), sy.max() - sy.min()
    s = min(W * (1 - 2 * margin) / w, H * (1 - 2 * margin) / h)
    cx, cy = (sx.max() + sx.min()) / 2, (sy.max() + sy.min()) / 2
    # 中心点：屏幕中心对应的世界点（深度方向任意，取包围盒中心深度）
    cz = (verts @ f).mean()
    center = cx * r + cy * u + cz * f
    return Cam(az, el, W, H, s, center)

def buffers(items, cam, ss=2, crease_deg=32, depth_tol=2.5):
    """光栅化 + 找线，不上色：返回 dict（都是 ss 倍分辨率的 H×W 数组）。
    hit 有没有东西 · part 件号（-1 = 背景）· n 朝相机的法向 · edge 轮廓与深度跳变 · crease 折痕 · inks 各件墨色 · sc 这一分辨率的相机。
    render() 用它上色；别的出图脚本（scripts/moments/line.py）拿它自己合成黑白线稿。depth_tol 的单位随模型（交接图册是 mm）。"""
    W, H = cam.W * ss, cam.H * ss
    sc = Cam.__new__(Cam); sc.__dict__.update(cam.__dict__); sc.W, sc.H, sc.s = W, H, cam.s * ss
    tri_xyz, face_n, face_part, inks = [], [], [], []
    for pi, it in enumerate(items):
        v, t = it[0], it[1]
        inks.append(it[4] if len(it) > 4 and it[4] is not None else tuple(INK))
        q = sc.proj(v).astype(np.float32)
        tri_xyz.append(q[t].reshape(-1, 9))
        a = v[t[:, 1]] - v[t[:, 0]]; b = v[t[:, 2]] - v[t[:, 0]]
        n = np.cross(a, b); ln = np.linalg.norm(n, axis=1, keepdims=True); ln[ln == 0] = 1
        face_n.append(n / ln)
        face_part.append(np.full(len(t), pi, np.int32))
    tri_xyz = np.ascontiguousarray(np.vstack(tri_xyz), np.float32)
    face_n = np.vstack(face_n); face_part = np.concatenate(face_part)
    ids = np.arange(len(tri_xyz), dtype=np.int32)
    zb = np.full(W * H, np.inf, np.float32); ib = np.full(W * H, -1, np.int32)
    if _lib:
        _lib.raster(W, H, len(tri_xyz), tri_xyz.ctypes.data, ids.ctypes.data, zb.ctypes.data, ib.ctypes.data)
    else:
        _raster_np(W, H, tri_xyz, ids, zb, ib)
    zb = zb.reshape(H, W); ib = ib.reshape(H, W)
    hit = ib >= 0
    fid = np.where(hit, ib, 0)
    part = np.where(hit, face_part[fid], -1)
    n = face_n[fid]
    # 法向朝向相机（双面）
    vdir = -sc.f
    nd = n @ vdir
    n = np.where((nd < 0)[..., None], -n, n)
    # ---- 线
    zf = np.where(hit, zb, 1e9)
    edge = np.zeros((H, W), bool); crease = np.zeros((H, W), bool)
    cosc = math.cos(math.radians(crease_deg))
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        p2 = _nb(part, dy, dx, -1); z2 = _nb(zf, dy, dx, 1e9); n2 = _nb(n, dy, dx, 0.0)
        diff_part = (p2 != part)
        e = diff_part & (hit | (p2 >= 0))
        jump = (~diff_part) & hit & (np.abs(z2 - zf) > depth_tol)  # 同一件内的遮挡跳变
        dot = np.sum(n * n2, axis=-1)
        cr = (~diff_part) & hit & (dot < cosc) & ~jump
        edge |= e | jump
        crease |= cr
    return dict(hit=hit, part=part, n=n, edge=edge, crease=crease, inks=inks, sc=sc, W=W, H=H)

def _nb(a, dy, dx, fillv):
    """整幅平移一格（取邻居），移出去的边填 fillv"""
    H, W = a.shape[:2]
    out = np.full_like(a, fillv)
    ys = slice(max(dy, 0), H + min(dy, 0)); yd = slice(max(-dy, 0), H + min(-dy, 0))
    xs = slice(max(dx, 0), W + min(dx, 0)); xd = slice(max(-dx, 0), W + min(-dx, 0))
    out[yd, xd] = a[ys, xs]
    return out

def render(items, cam, ss=2, crease_deg=32, light=(0.35, -0.55, 0.75), bg=(255, 255, 255),
           line_w=1.0, shade=True):
    """items: [(verts N×3, tris M×3, fill RGB, part_key[, ink RGB])]。返回 PIL.Image（RGB）。"""
    B = buffers(items, cam, ss, crease_deg)
    hit, part, n, edge, crease, inks = B['hit'], B['part'], B['n'], B['edge'], B['crease'], B['inks']
    W, H = B['W'], B['H']
    nb = _nb
    fills = [it[2] for it in items]
    L = np.array(light, float); L /= np.linalg.norm(L)
    lam = np.clip(n @ L, 0, 1)
    col = np.array(fills, np.float32)[np.where(hit, part, 0)]
    if shade:
        k = (0.78 + 0.22 * lam)[..., None]
        img = col * k
    else:
        img = col
    img = np.where(hit[..., None], img, np.array(bg, np.float32))
    if line_w > 1:
        from PIL import ImageFilter
        em = Image.fromarray((edge * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
        edge = np.array(em) > 0
    # 线色取该像素所属件的墨色；背景像素上的轮廓取邻件（向右/下取一格）
    ink_tab = np.array(inks + [tuple(INK)], np.float32)
    pidx = np.where(part >= 0, part, len(inks))
    alt = nb(pidx, 0, 1, len(inks))
    pidx = np.where(pidx == len(inks), alt, pidx)
    ink = ink_tab[pidx]
    img = np.where(edge[..., None], ink, img)
    img = np.where((crease & ~edge)[..., None], img * 0.45 + ink * 0.55, img)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    if ss > 1:
        im = im.resize((cam.W, cam.H), Image.LANCZOS)
    return im
