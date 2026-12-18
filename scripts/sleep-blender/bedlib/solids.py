"""模拟以后的「穿模」检查与推出（床品用）。

布料模拟的是布的中面，碰撞体是近似的外壳；模拟完再磨平、加厚度，被子的上下两面难免陷进床垫、围挡、床头板两翼里。
这里拿真正建好的网格（床垫外套、围挡、两翼……）做 BVH，量每个点离表面多远（按最近那个面的朝外法向定里外），
不够的沿那个法向推出来；推的量在网格上摊开一点，免得推出一道硬棱。

单位：传进传出都是毫米（numpy），内部按米查 BVH。
"""
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from .common import MM


class Solid:
    """一个封闭（或至少朝外法向一致）的网格：find(P) → 每点的有符号距离（外正里负，毫米）与朝外法向"""

    def __init__(self, ob=None, V_mm=None, F=None, name=''):
        if ob is not None:
            me = ob.data
            n = len(me.vertices)
            co = np.zeros(n * 3)
            me.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)
            Mw = np.array(ob.matrix_world)
            co = co @ Mw[:3, :3].T + Mw[:3, 3]
            polys = [tuple(p.vertices) for p in me.polygons]
            self.name = ob.name
        else:
            co = np.asarray(V_mm, float) * MM
            polys = [tuple(f) for f in F]
            self.name = name
        self.tree = BVHTree.FromPolygons([tuple(v) for v in co], polys)
        self.lo = co.min(0) / MM
        self.hi = co.max(0) / MM

    def find(self, P, reach=150.0):
        P = np.asarray(P, float)
        n = len(P)
        sd = np.full(n, np.inf)
        N = np.zeros((n, 3))
        m = np.all((P > self.lo - reach) & (P < self.hi + reach), axis=1)
        idx = np.nonzero(m)[0]
        r = reach * MM
        for i in idx:
            hit = self.tree.find_nearest(Vector(P[i] * MM), r)
            if hit[0] is None:
                continue
            loc = np.array(hit[0]) / MM
            nrm = np.array(hit[1])
            sd[i] = float(np.dot(P[i] - loc, nrm))
            N[i] = nrm
        return sd, N


def box_solid(x0, x1, y0, y1, z0, z1, name='盒'):
    V = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return Solid(V_mm=V, F=F, name=name)


def _smooth_grid(D, it=3):
    for _ in range(it):
        A = D.copy()
        acc = A.copy()
        cnt = np.ones(A.shape[:2] + (1,))
        acc[1:] += A[:-1]; cnt[1:] += 1
        acc[:-1] += A[1:]; cnt[:-1] += 1
        acc[:, 1:] += A[:, :-1]; cnt[:, 1:] += 1
        acc[:, :-1] += A[:, 1:]; cnt[:, :-1] += 1
        D = acc / cnt
    return D


def push_out_grid(M, need, solids, it=4, deep=120.0, reach=150.0, smooth=2):
    """M：(nv, nu, 3) 中面；need：(nv, nu) 每点离表面至少要多远（半个厚度 + 余量）。
    每一轮：量每点离每个实体的有符号距离，不够的沿那个面的法向推够（陷得比 deep 还深的不管——那多半是另一侧的面）；
    推的量在网格上摊开几格（只取摊开后与原量的较大者，不会少推）。返回 (新的 M, 还剩的最大陷入量)"""
    M = np.array(M, float)
    nv, nu = M.shape[:2]
    left = 0.0
    for _ in range(it):
        P = M.reshape(-1, 3)
        D = np.zeros_like(P)
        worst = 0.0
        for s in solids:
            sd, N = s.find(P, reach)
            short = need.ravel() - sd
            m = (short > 0) & (sd > -deep)
            if not m.any():
                continue
            d = N[m] * short[m, None]
            # 每点取几个实体里推得最多的那一个方向
            cur = np.linalg.norm(D[m], axis=1)
            take = np.linalg.norm(d, axis=1) > cur
            sel = np.nonzero(m)[0][take]
            D[sel] = d[take]
            worst = max(worst, float(short[m].max()))
        if worst <= 0.05:
            left = 0.0
            break
        G = D.reshape(nv, nu, 3)
        if smooth:
            Gs = _smooth_grid(G, smooth)
            mag = np.linalg.norm(G, axis=2, keepdims=True)
            mags = np.linalg.norm(Gs, axis=2, keepdims=True)
            G = np.where(mags > mag, Gs, G)
        M = M + G * 1.05
        left = worst
    return M, left


def push_out_points(P, need, solids, it=3, deep=80.0, reach=120.0):
    """散点版（没有网格关系）：每点各推各的"""
    P = np.array(P, float)
    for _ in range(it):
        D = np.zeros_like(P)
        worst = 0.0
        for s in solids:
            sd, N = s.find(P, reach)
            short = need - sd
            m = (short > 0) & (sd > -deep)
            if not m.any():
                continue
            d = N[m] * short[m, None]
            cur = np.linalg.norm(D[m], axis=1)
            take = np.linalg.norm(d, axis=1) > cur
            sel = np.nonzero(m)[0][take]
            D[sel] = d[take]
            worst = max(worst, float(short[m].max()))
        if worst <= 0.05:
            break
        P = P + D * 1.05
    return P


def count_inside(P, solid, deep=200.0):
    sd, _ = solid.find(P, reach=deep)
    return int(np.sum((sd < -0.5) & (sd > -deep)))
