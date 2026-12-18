"""床品（SPEC §16）：箱式枕、箱式隔挡羽绒被、华夫格搭毯。不跑布料模拟，全部按公式直接造形。

做法分三步，三件东西共用：
1. 「摊开坐标」(X, Y, H)：把布想成摊在一张无限大的平面上，X 横向、Y 沿床长，H = 离床垫顶面的高度（布的中面）。
   翻折、叠褶都在 (Y, H) 平面里画成一条路径（直线段 + 半圆褶头），沿路径量布长，布长和裁片尺寸逐格对上。
2. 「挂边」drape(X, Y, H)：摊开坐标里越出床垫顶面的部分，绕着顶棱包边（⌀8，中心在 x ±597、z 217）弯下去，
   再竖直往下垂；H 大的层绕更大的圆，所以几层叠着挂下去互相不穿。床尾两角多出来的布往斜外撑成一个圆锥，
   角上再鼓出一道（折耳）；角上最长的那块布挂到 Z_LOW 附近就不再往下，多的往外甩，下摆不低过 z 20。
   床边的竖向波纹（垂褶）按床边位置和下垂深度算，所有层共用，叠着也不打架。
3. 姿态：放平时原样；唤醒、翻身时把放平的点搬过去：床垫体内（z ≤ 220）直接用 ctx.field，
   床垫顶面以上用「顶面上的点 + 沿（磨平过的）顶面法向的高度」，所以几厘米到几十厘米厚的床品不会被拉歪。

厚度：先算中面，再沿中面法向各向外偏半个厚度，得到上下两面，四周一圈圆边接起来，是一个封闭的网格。
被子的厚度按隔挡格子起伏（格心鼓、缝线处压下去），四周 50 的封边薄，外沿一圈 ⌀5 包边。
床垫顶面在放平时是 z 220 + 绗缝格子鼓起 2；床品的底面落在 z 223。
"""
import math
import numpy as np
import bpy
import bmesh
from .common import MM, coll

# ---------------------------------------------------------------- 床垫（只读，数照 mattress.py）
SUP = 223.0                 # 床品底面落在的高度（格子鼓起 2 之上再留 1 的空，起身时膝处那道棱上也不陷进去）
# 布在顶棱处绕一个圆弯下去：圆和 z 223 的平面相切于 x 591（床尾 y 1991），半径 22，圆心 (591, 201)，
# ⌀8 包边（中心 597 / 217）整个在圆里（离圆周还有 0.9）；被子挂下去的里面离床垫侧面约 13
BX, BY = 591.0, 1991.0      # 开始往下弯的地方（离中线的横距 / 床尾的 y）
RB = 22.0                   # 布底面绕的半径
ZC = SUP - RB               # 弯的圆心高度
CC_X, CC_Y = 560.0, 1960.0  # 床尾两角的圆心
CC_R = BX - CC_X            # 31
Z_LOW = 30.0                # 床尾两角的下摆最低压到这里（放平坐标；起身时小腿板往床尾斜下去，还要再低十几毫米）

# ---------------------------------------------------------------- 尺寸
DUVET_W, DUVET_L, LOFT = 1600.0, 2100.0, 72.0   # 2026-12-18 评审：45 读成一张薄膜，加到 72
PILLOW_W, PILLOW_D, GUSSET = 600.0, 400.0, 60.0
THROW_L, THROW_W, THROW_T = 1300.0, 650.0, 6.5
HEM_MIN = 20.0


# ================================================================ 小工具
def _ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _wave1(seed, lams):
    """一维平滑噪声：几条不同波长的正弦叠起来，幅度约 ±1"""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 2 * np.pi, len(lams))
    am = rng.uniform(0.6, 1.0, len(lams))
    am = am / am.sum() * 1.6

    def f(t):
        t = np.asarray(t, dtype=np.float64)
        out = np.zeros_like(t)
        for l, p, a in zip(lams, ph, am):
            out += a * np.sin(2 * np.pi * t / l + p)
        return out
    return f


def _wave2(seed, lams):
    """二维平滑噪声：几条随机方向的平面波"""
    rng = np.random.default_rng(seed)
    ws = []
    for l in lams:
        a = rng.uniform(0, np.pi)
        ws.append((np.cos(a), np.sin(a), l, rng.uniform(0, 2 * np.pi), rng.uniform(0.6, 1.0)))
    tot = sum(w[4] for w in ws)

    def f(x, y):
        out = np.zeros(np.broadcast(x, y).shape)
        for cx, cy, l, p, a in ws:
            out += a * np.sin(2 * np.pi * (cx * x + cy * y) / l + p)
        return out / tot * 1.4
    return f


def grid_faces(nu, nv, closed_u=False):
    F = []
    for j in range(nv - 1):
        for i in range(nu if closed_u else nu - 1):
            i2 = (i + 1) % nu
            F.append([j * nu + i, j * nu + i2, (j + 1) * nu + i2, (j + 1) * nu + i])
    return F


def _grid_faces_np(nu, nv):
    i = np.arange(nu - 1)
    j = np.arange(nv - 1)
    I, J = np.meshgrid(i, j)
    a = (J * nu + I).ravel()
    return np.stack([a, a + 1, a + 1 + nu, a + nu], 1)


def _normals_grid(M):
    """M: (nv, nu, 3) 中面网格 → 每点单位法向（u × v 方向）"""
    Mu = np.gradient(M, axis=1)
    Mv = np.gradient(M, axis=0)
    N = np.cross(Mu, Mv)
    n = np.linalg.norm(N, axis=-1, keepdims=True)
    return N / np.maximum(n, 1e-9)


def _blur2(A, sig):
    """沿前两维做高斯模糊（边界按最近值延伸）"""
    if sig <= 0:
        return A
    r = int(math.ceil(sig * 3))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sig) ** 2)
    k /= k.sum()
    out = A
    for ax in (0, 1):
        pad = [(0, 0)] * out.ndim
        pad[ax] = (r, r)
        P = np.pad(out, pad, mode='edge')
        acc = np.zeros_like(out)
        for i, w in enumerate(k):
            sl = [slice(None)] * out.ndim
            sl[ax] = slice(i, i + out.shape[ax])
            acc += w * P[tuple(sl)]
        out = acc
    return out


def _maxfilt2(A, r):
    out = A.copy()
    P = np.pad(A, r, mode='edge')
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy > r * r:
                continue
            out = np.maximum(out, P[r + dy:r + dy + A.shape[0], r + dx:r + dx + A.shape[1]])
    return out


# ================================================================ 姿态搬运
class PoseMap:
    """放平坐标（毫米）→ 这个姿态。床垫体内用变形场；顶面以上用「顶面上的点 + 沿磨平的顶面法向的高度」。"""

    def __init__(self, field, flat, sigma=75.0):
        self.flat = flat
        self.field = field
        if flat:
            return
        self.gx = np.arange(-900.0, 900.1, 25.0)
        self.gy = np.arange(-200.0, 2300.1, 25.0)
        X, Y = np.meshgrid(self.gx, self.gy)
        p1 = np.stack([X.ravel(), Y.ravel(), np.full(X.size, 220.0)], 1)
        p0 = p1.copy()
        p0[:, 2] = 192.5
        d = field.apply(p1) - field.apply(p0)
        N = d.reshape(X.shape + (3,))
        N /= np.linalg.norm(N, axis=-1, keepdims=True)
        self.N0 = N                      # 原样的顶面法向：贴着顶面的点用它，不会陷进折线处的床垫
        Nb = _blur2(N, sigma / 25.0)
        self.N = Nb / np.linalg.norm(Nb, axis=-1, keepdims=True)

    def _n(self, x, y, N=None):
        fx = np.clip((x - self.gx[0]) / 25.0, 0, len(self.gx) - 1.001)
        fy = np.clip((y - self.gy[0]) / 25.0, 0, len(self.gy) - 1.001)
        i = fx.astype(int)
        j = fy.astype(int)
        tx = (fx - i)[:, None]
        ty = (fy - j)[:, None]
        N = self.N if N is None else N
        n = (N[j, i] * (1 - tx) * (1 - ty) + N[j, i + 1] * tx * (1 - ty) + N[j + 1, i] * (1 - tx) * ty + N[j + 1, i + 1] * tx * ty)
        return n / np.linalg.norm(n, axis=-1, keepdims=True)

    def __call__(self, P):
        P = np.asarray(P, dtype=np.float64)
        if self.flat:
            return P.copy()
        z = P[:, 2]
        S = self.field.apply(np.stack([P[:, 0], P[:, 1], np.full(len(P), 220.0)], 1))
        wn = _ss(4.0, 60.0, z - 220.0)[:, None]
        n = (1 - wn) * self._n(P[:, 0], P[:, 1], self.N0) + wn * self._n(P[:, 0], P[:, 1])
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        frame = S + n * (z - 220.0)[:, None]
        w = _ss(200.0, 232.0, z)[:, None]
        if np.all(w > 0.999):
            return frame
        inside = self.field.apply(np.stack([P[:, 0], P[:, 1], np.minimum(z, 220.0)], 1))
        # z > 220 但还在混合带里的点：变形场在顶面以上按最上一层外推
        inside = np.where((z > 220.0)[:, None], self.field.apply(P), inside)
        return (1 - w) * inside + w * frame


# ================================================================ 挂边
_FLUTE = {1: _wave1(11, (157.0, 233.0, 311.0, 97.0)), -1: _wave1(12, (149.0, 241.0, 323.0, 103.0))}


def drape(X, Y, H, fin=True):
    """摊开坐标 → 放平坐标（毫米）。返回 (P, v)：v = 竖直挂下去的深度（顶面上为 0）"""
    X = np.asarray(X, float)
    Y = np.asarray(Y, float)
    H = np.asarray(H, float)
    ax = np.abs(X)
    sx = np.where(X < 0, -1.0, 1.0)
    corner = (ax > CC_X) & (Y > CC_Y)
    foot = (ax <= CC_X) & (Y > CC_Y)
    # 离开始往下弯的那条线有多远（e），朝外方向，沿床边的位置（tau，给垂褶用）
    e = ax - BX
    nx = sx.copy()
    ny = np.zeros_like(X)
    bx = sx * BX
    by = Y.copy()
    tau = Y.copy()
    e = np.where(foot, Y - BY, e)
    nx = np.where(foot, 0.0, nx)
    ny = np.where(foot, 1.0, ny)
    bx = np.where(foot, X, bx)
    by = np.where(foot, BY, by)
    tau = np.where(foot, CC_Y + CC_R * np.pi / 2 + (CC_X - ax), tau)
    dx = ax - CC_X
    dy = Y - CC_Y
    rho = np.hypot(dx, dy)
    th = np.arctan2(dy, np.maximum(dx, 1e-9))
    e = np.where(corner, rho - CC_R, e)
    tau = np.where(corner, CC_Y + CC_R * th, tau)

    P = np.stack([X, Y, SUP + H], 1)
    out = e > 0
    rb = RB + H
    arc = rb * np.pi / 2
    al = np.minimum(np.maximum(e, 0), arc) / rb
    v = np.maximum(e - arc, 0.0)
    s2 = np.where(corner, np.sin(2 * th) ** 2, 0.0)
    # 角上：多出来的布一部分往斜外撑成锥，角上的下摆不比两侧低多少
    v_eff = v * (1 - 0.15 * s2)
    flute = np.zeros_like(X)
    for sg in (1, -1):
        m = sx == sg
        flute[m] = _FLUTE[sg](tau[m] + 1000 * sg)
    vn = np.clip(v / 150.0, 0, 1.5)
    hw = rb * np.sin(al) + 16.0 * vn ** 2 + 7.0 * vn ** 1.3 * flute
    zz = ZC + rb * np.cos(al) - v_eff
    px = bx + nx * hw
    py = by + ny * hw
    if np.any(corner & out):
        cm = corner & out
        thc = th[cm]
        vc = v[cm]
        psi = (thc - np.pi / 4) / (np.pi / 4)
        tilt = 0.28 * vc * s2[cm]
        bump = (0.30 * vc * ((1 + np.cos(np.pi * psi)) / 2) ** 1.6) if fin else 0.0
        # 角上布最长，按这条线挂下去会低过 z 20：低到 Z_LOW 附近就不再往下，多的布往斜外甩（折耳翘出去一点）
        # 2026-12-18 评审：原来角上压到 Z_LOW 以后把多的布往斜外甩，读成翘起的纸翼；羽绒被的角是往下垂的。
        # 角上多出来的长度照样往下挂（比两侧低一些），只保留一点点外鼓
        # 下摆最低压在 Z_LOW 附近（软压，不再往外甩）：真被子角上多的那段会在床尾板边上折一下，这里画成下垂到一个高度为止
        zr = zz[cm]
        zz[cm] = Z_LOW + 9.0 * np.logaddexp(0.0, (zr - Z_LOW) / 9.0)
        r = CC_R + hw[cm] + 0.35 * bump
        px[cm] = sx[cm] * (CC_X + r * np.cos(thc))
        py[cm] = CC_Y + r * np.sin(thc)
    P[out, 0] = px[out]
    P[out, 1] = py[out]
    P[out, 2] = zz[out]
    return P, np.where(out, v, 0.0)


# ================================================================ 沿路径量布长
def _path_eval(pieces, s, H_of):
    """pieces：按布长顺序的一串 ('line', y0, y1) / ('arc', yc, r, a0, a1, lam0, lam1)，
    line 段的 H 由 H_of(layer, y) 给。返回 s 处的 (Y, H, lam)；lam = 第几层（褶头里在两层之间连续变）。"""
    Ys, Hs, Ls = [], [], []
    for pc in pieces:
        if pc[0] == 'pts':
            _, yy, hh, k = pc
            Ys.append(np.asarray(yy, float))
            Hs.append(np.asarray(hh, float))
            Ls.append(np.broadcast_to(np.asarray(k, float), (len(yy),)).copy())
            continue
        if pc[0] == 'line':
            _, y0, y1, k = pc
            n = max(2, int(abs(y1 - y0) / 1.5) + 2)
            yy = np.linspace(y0, y1, n)
            Ys.append(yy)
            Hs.append(H_of(k, yy))
            Ls.append(np.full(n, float(k)))
        else:
            _, yc, hc, r, a0, a1, k0, k1 = pc
            n = max(8, int(abs(a1 - a0) * r / 1.0) + 2)
            a = np.linspace(a0, a1, n)
            Ys.append(yc + r * np.cos(a))
            Hs.append(hc + r * np.sin(a))
            t = (a - a0) / (a1 - a0)
            Ls.append(k0 + (k1 - k0) * (1 - np.cos(np.pi * t)) / 2)
    Y = np.concatenate(Ys)
    H = np.concatenate(Hs)
    Lm = np.concatenate(Ls)
    c = np.concatenate([[0], np.cumsum(np.hypot(np.diff(Y), np.diff(H)))])
    return np.interp(s, c, Y), np.interp(s, c, H), np.interp(s, c, Lm), c[-1]


def _fold(yc_nose, h_lo, h_hi, nose_head, k_lo, k_hi, going_up, ex=1.0):
    """两层之间的褶头（半圆；ex > 1 时沿 y 拉长成半个椭圆，蓬一些）。nose_head = 褶头朝床头（True）还是朝床尾；
    going_up = 沿布长从下层绕到上层。yc_nose 是褶头最外那一点的 y"""
    r = (h_hi - h_lo) / 2
    if ex != 1.0:
        yc_nose = yc_nose + (r * (ex - 1) if nose_head else -r * (ex - 1))
    hc = (h_hi + h_lo) / 2
    if nose_head:
        yc = yc_nose + r
        a_lo, a_hi = 1.5 * np.pi, 0.5 * np.pi   # 下 → 头 → 上：角度 270° → 180° → 90°
    else:
        yc = yc_nose - r
        a_lo, a_hi = -0.5 * np.pi, 0.5 * np.pi  # 下 → 尾 → 上：-90° → 0° → 90°
    a0, a1, l0, l1 = (a_lo, a_hi, k_lo, k_hi) if going_up else (a_hi, a_lo, k_hi, k_lo)
    if ex == 1.0:
        return ('arc', yc, hc, r, a0, a1, l0, l1), yc
    a = np.linspace(a0, a1, max(12, int(abs(a1 - a0) * r * ex / 1.0) + 2))
    t = (a - a0) / (a1 - a0)
    lam = l0 + (l1 - l0) * (1 - np.cos(np.pi * t)) / 2
    return ('pts', yc + ex * r * np.cos(a), hc + r * np.sin(a), lam), yc


# ================================================================ 封闭厚片
def _shell(M, t, uv=None):
    """M：(nv, nu, 3) 中面，t：(nv, nu) 厚度。上下两面 + 四周一圈圆边 → (V, F, UV, rim)；rim = 圆边中线点的序号（给包边用）"""
    nv, nu = t.shape
    N = _normals_grid(M)
    top = M + N * (t / 2)[..., None]
    bot = M - N * (t / 2)[..., None]
    n = nv * nu
    V = [top.reshape(-1, 3), bot.reshape(-1, 3)]
    Fg = _grid_faces_np(nu, nv)
    F = [Fg, Fg[:, ::-1] + n]
    # 边界环（逆时针：下边 → 右边 → 上边 → 左边）
    ring = ([(0, i) for i in range(nu - 1)] + [(j, nu - 1) for j in range(nv - 1)]
            + [(nv - 1, i) for i in range(nu - 1, 0, -1)] + [(j, 0) for j in range(nv - 1, 0, -1)])
    J = np.array([r[0] for r in ring])
    I = np.array([r[1] for r in ring])
    Jin = np.clip(J, 1, nv - 2)
    Iin = np.clip(I, 1, nu - 2)
    out = M[J, I] - M[Jin, Iin]
    Nr = N[J, I]
    out = out - Nr * np.sum(out * Nr, 1)[:, None]
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
    tr = t[J, I]
    k = len(ring)
    # 圆边：上面 → 外中 → 下面，五道
    rings = []
    for a in np.linspace(0, np.pi, 5)[1:-1]:
        rings.append(M[J, I] + Nr * (tr / 2 * np.cos(a))[:, None] + out * (tr / 2 * np.sin(a) * 0.9)[:, None])
    base = 2 * n
    V += rings
    idx_top = J * nu + I
    idx_bot = n + J * nu + I
    seq = [idx_top] + [base + m * k + np.arange(k) for m in range(len(rings))] + [idx_bot]
    for a, b in zip(seq[:-1], seq[1:]):
        F.append(np.stack([a, np.roll(a, -1), np.roll(b, -1), b], 1))
    V = np.vstack(V)
    F = np.vstack(F)
    UV = None
    if uv is not None:
        uvf = uv.reshape(-1, 2)
        UV = np.vstack([uvf, uvf] + [uvf[J * nu + I]] * len(rings))
    rim = base + (len(rings) // 2) * k + np.arange(k)
    return V, F, UV, rim


def _tube(C, r, nseg=10, closed=True):
    """沿一条折线（毫米）的圆管，并行移动标架"""
    C = np.asarray(C, float)
    n = len(C)
    T = np.roll(C, -1, 0) - np.roll(C, 1, 0) if closed else np.gradient(C, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    ref = np.array([0.0, 0.0, 1.0]) if abs(T[0, 2]) < 0.9 else np.array([1.0, 0.0, 0.0])
    Nn = np.zeros_like(C)
    nn = ref - T[0] * T[0].dot(ref)
    Nn[0] = nn / np.linalg.norm(nn)
    for i in range(1, n):
        nn = Nn[i - 1] - T[i] * T[i].dot(Nn[i - 1])
        Nn[i] = nn / max(np.linalg.norm(nn), 1e-9)
    if closed:
        # 首尾标架差一个扭角，均摊到全长
        tw = np.arctan2(np.cross(Nn[-1], Nn[0]).dot(T[0]), Nn[-1].dot(Nn[0]))
        ang = tw * np.arange(n) / n
        B = np.cross(T, Nn)
        Nn = Nn * np.cos(ang)[:, None] + B * np.sin(ang)[:, None]
    B = np.cross(T, Nn)
    a = np.linspace(0, 2 * np.pi, nseg, endpoint=False)
    V = (C[:, None, :] + r * (np.cos(a)[None, :, None] * Nn[:, None, :] + np.sin(a)[None, :, None] * B[:, None, :])).reshape(-1, 3)
    F = []
    m = n if closed else n - 1
    for i in range(m):
        i2 = (i + 1) % n
        for k in range(nseg):
            k2 = (k + 1) % nseg
            F.append([i * nseg + k, i * nseg + k2, i2 * nseg + k2, i2 * nseg + k])
    if not closed:
        o = len(V)
        V = np.vstack([V, C[0], C[-1]])
        for k in range(nseg):
            F.append([o, (k + 1) % nseg, k])
            F.append([o + 1, (n - 1) * nseg + k, (n - 1) * nseg + (k + 1) % nseg])
    return V, F


def _chaikin(C, it=2):
    for _ in range(it):
        A = C
        B = np.roll(C, -1, 0)
        C = np.empty((2 * len(A), 3))
        C[0::2] = 0.75 * A + 0.25 * B
        C[1::2] = 0.25 * A + 0.75 * B
    return C


# ================================================================ 建物体
def _make(name, V_mm, F, col, mat, uv=None, sub=1, recalc=True):
    me = bpy.data.meshes.new(name)
    V = np.asarray(V_mm, float) * MM
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', V.ravel())
    if isinstance(F, np.ndarray) and F.dtype != object:
        sizes = np.full(len(F), F.shape[1])
        flat = F.ravel()
    else:
        sizes = np.array([len(f) for f in F])
        flat = np.concatenate([np.asarray(f, int) for f in F])
    me.loops.add(len(flat))
    me.loops.foreach_set('vertex_index', flat.astype(np.int32))
    me.polygons.add(len(sizes))
    starts = np.concatenate([[0], np.cumsum(sizes)[:-1]]).astype(np.int32)
    me.polygons.foreach_set('loop_start', starts)
    me.update(calc_edges=True)
    me.validate(clean_customdata=False)
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    if uv is not None:
        lay = me.uv_layers.new(name='UVMap')
        li = np.zeros(len(me.loops), dtype=np.int32)
        me.loops.foreach_get('vertex_index', li)
        lay.data.foreach_set('uv', (np.asarray(uv, float)[li] * MM).ravel())
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if mat is not None:
        me.materials.append(mat)
    if sub:
        m = ob.modifiers.new('细分', 'SUBSURF')
        m.levels = 0
        m.render_levels = sub
    return ob


# ================================================================ 被子
# 叠法。flat：从床头那条边量起，先是往床尾翻过去的 350，褶头外沿在 y 470，再往床尾一直铺、挂过床尾。
# wake / tip：推到床尾的一堆（三道褶、四层），从床尾那条边倒着画：最下一层 → 褶头 A（朝床头，约 y 1430，外沿在 1350 上下）→ 第二层 →
# 褶头 B（朝床尾，约 y 1915）→ 第三层 → 褶头 C（朝床头，约 y 1500）→ 最上一层往床尾铺，布用完为止。
# 褶头的位置、蓬松程度沿 x 慢慢变；每列布长的差挪到床尾挂着的那段，床头那条边落在一条顺的曲线上。
DUVET_PLAN = {
    'flat': dict(c=1.0, shift=0.0, flap=350.0, nose=552.0),     # 翻边往床尾退 60，让枕头露出来     # 褶头中面在 492，看得见的外沿在 y 470 上下
    'wake': dict(c=0.93, shift=0.0, e_foot=135.0, noseA=1440.0, noseB=1930.0, noseC=1500.0, free=1470.0),
    'tip': dict(c=0.93, shift=0.0, e_foot=135.0, noseA=1440.0, noseB=1930.0, noseC=1500.0, free=1470.0),   # 被子下面的小腿板翻身时不斜，不往低侧滑
}
SPACING = LOFT + 3.0      # 叠着的两层中面之间的基本距离


def _duvet_t(u, s):
    """被子厚度（毫米），u ∈ [−800, 800]，s ∈ [0, 2100]（布的坐标）：四周 50 封边、里面 5 × 7 格隔挡"""
    de = np.minimum(np.minimum(u + DUVET_W / 2, DUVET_W / 2 - u), np.minimum(s, DUVET_L - s))
    border = 7.0 + 8.0 * _ss(0, 40, de)
    pu = 300.0
    pv = (DUVET_L - 100.0) / 7
    fu = (u + 750.0) / pu
    fv = (s - 50.0) / pv
    du = np.abs(fu - np.round(fu)) * pu
    dv = np.abs(fv - np.round(fv)) * pv
    pinch = np.maximum(np.exp(-(du / 16.0) ** 2), np.exp(-(dv / 16.0) ** 2))
    dome = (np.abs(np.sin(np.pi * fu)) * np.abs(np.sin(np.pi * fv))) ** 0.6
    # 每格羽绒多少不一样：±2.5
    rng = np.random.default_rng(5)
    jit = rng.uniform(-1, 1, (12, 12))
    iu = np.clip(np.floor(fu).astype(int) + 2, 0, 11)
    iv = np.clip(np.floor(fv).astype(int) + 2, 0, 11)
    t_box = LOFT * (0.86 + 0.14 * dome) + 2.5 * jit[iv, iu] * dome - 17.0 * pinch
    rise = _ss(48.0, 95.0, de)
    t = border * (1 - rise) + t_box * rise
    return t


def _duvet_layers(key, X):
    """每一层中面的高度：H_of(k, y)，k = 1… 自下而上（同一列 X）"""
    wv = _wave2(31 + len(key), (520.0, 330.0, 870.0))
    if key == 'flat':
        def H_of(k, y):
            y = np.asarray(y, float)
            h1 = LOFT / 2 + 1.4 * np.maximum(wv(X, y), 0) * _ss(560, 700, y)
            if k == 1:
                return h1
            # 翻过来那一层：褶头处鼓一点，往床尾慢慢落平
            puff = 16.0 * np.exp(-((y - 507.0) / 90.0) ** 2)
            return LOFT / 2 + SPACING + puff + 2.0 * np.maximum(wv(X + 300, y), 0)
        return H_of

    lump = _wave2(57, (430.0, 290.0, 610.0))
    lump2 = _wave2(71, (240.0, 180.0))

    def lift(k, y):
        y = np.asarray(y, float)
        # 推挤出来的一团一团：只往上加，层与层之间不会穿
        # 顺着推的方向挤出来的横褶：沿 y 起伏快、沿 x 变得慢
        a = 3.0 + 6.0 * lump(X * 0.32 + 173 * k, y * 1.1 + 91 * k)
        a += 3.0 * np.maximum(lump2(X * 0.6 + 61 * k, y), 0) ** 1.5
        return np.maximum(a, 1.0)

    def H_of(k, y):
        y = np.asarray(y, float)
        h = LOFT / 2 + 0.0 * y
        for j in range(2, k + 1):
            h = h + SPACING + lift(j, y)
        return h
    return H_of


def _fold_at(H_of, k, yn, nose_head):
    """褶头：两端高度按圆心处取，和两边直线段接得上"""
    ye = np.array([yn])
    for _ in range(3):
        h_lo = float(H_of(k, ye)[0])
        h_hi = float(H_of(k + 1, ye)[0])
        r = (h_hi - h_lo) / 2
        ye = np.array([yn + (r if nose_head else -r)])
    return h_lo, h_hi


def _duvet_column(key, X, s, ext=None):
    """ext = 床尾挂着那段要多加的布长；不给时按「床头那条边正好落在 free 曲线上」算一个，作为第一遍的结果返回"""
    """一列布（同一个摊开的 X）：沿布长 s（0 = 床头那条边）求 (Y, H, lam)"""
    p = DUVET_PLAN[key]
    H_of = _duvet_layers(key, X)
    wob = _wave1(77, (520.0, 350.0, 910.0))
    if key == 'flat':
        yn = p['nose'] + 4.0 * wob(X)
        h_lo, h_hi = _fold_at(H_of, 1, yn, True)
        arc, yc = _fold(yn, h_lo, h_hi, True, 1, 2, going_up=False)
        pieces = [('line', yc + p['flap'] + 3.0 * wob(X + 900), yc, 2), arc, ('line', yc, 4000.0, 1)]
        Y, H, Lam, _ = _path_eval(pieces, s, H_of)
        return Y, H, Lam
    # 推到床尾：倒着画（最下一层从床尾往床头 → 褶头 A → 第二层往床尾 → 褶头 B → 第三层往床头 → 褶头 C → 最上一层往床尾，布用完为止）
    slow = _wave1(79, (1300.0, 900.0, 2100.0))   # 褶头位置沿 x 慢慢弯
    yA = p['noseA'] + 26.0 * slow(X) + 0.015 * X
    yB = p['noseB'] + 16.0 * slow(X + 1300) - 0.01 * X
    yC = p['noseC'] + 30.0 * slow(X + 2600) - 0.02 * X
    Ye = BY + p['e_foot']
    hA = _fold_at(H_of, 1, yA, True)
    arcA, ycA = _fold(yA, hA[0], hA[1], True, 1, 2, going_up=True, ex=1.0)
    hB = _fold_at(H_of, 2, yB, False)
    arcB, ycB = _fold(yB, hB[0], hB[1], False, 2, 3, going_up=True, ex=1.0)
    # 2026-12-18 评审：四层叠成一卷 350 高、褶头是空心的管；改成三层，褶头按实际厚度压扁
    if ext is None:
        # 第一遍：最上一层正好铺到 free 那条顺的曲线，算出床尾还差多少布
        y_free = p['free'] + 25.0 * slow(X + 5200)
        pieces = [('line', Ye, ycA, 1), arcA, ('line', ycA, ycB, 2), arcB, ('line', ycB, y_free, 3)]
        _, _, _, total = _path_eval(pieces, np.array([0.0]), H_of)
        return DUVET_L - total
    # 第二遍：床尾按磨顺的 ext 挂，最上一层铺到布用完（不越过褶头 B）
    pieces = [('line', Ye + float(ext), ycA, 1), arcA, ('line', ycA, ycB, 2), arcB, ('line', ycB, ycA + 25.0, 3)]
    Y, H, Lam, total = _path_eval(pieces, DUVET_L - s, H_of)
    return Y, H, Lam


def build_duvet(key, pm, col, mats, nu=241, ns=351):
    p = DUVET_PLAN[key]
    u = np.linspace(-DUVET_W / 2, DUVET_W / 2, nu)
    s = np.linspace(0.0, DUVET_L, ns)
    Ylaid = np.zeros((ns, nu))
    Hlaid = np.zeros((ns, nu))
    Lam = np.zeros((ns, nu))
    Xlaid = np.zeros((ns, nu))
    ext = np.zeros(nu)
    if key != 'flat':
        e1 = np.array([_duvet_column(key, uu * p['c'] + p['shift'], s) for uu in u])
        ext = np.clip(_blur2(e1[:, None], 14.0)[:, 0], -60.0, 45.0)
    for i, uu in enumerate(u):
        X = uu * p['c'] + p['shift']
        Y, H, L = _duvet_column(key, X, s, ext[i])
        Ylaid[:, i] = Y
        Hlaid[:, i] = H
        Lam[:, i] = L
        Xlaid[:, i] = X
    U, S = np.meshgrid(u, s)
    t = _duvet_t(U, S)
    # 每层横向错开一点（推过去的被子不会齐）
    if key == 'flat':
        Xlaid = Xlaid + np.clip(Lam - 1, 0, 1) * (5.0 + 0.012 * (Ylaid - 470.0))
    else:
        dxs = _wave1(19, (700.0, 430.0))
        Xlaid = Xlaid + np.interp(Lam, [1, 2, 3, 4], [0.0, 36.0, -28.0, 14.0]) * (1 + 0.4 * dxs(Ylaid))
        # 上面几层被推得横向也皱起来（摊开的宽度更窄），两侧挂下去的短一些，不会在肩上翘出一圈
        Xlaid = p['shift'] + (Xlaid - p['shift']) * np.interp(Lam, [1, 2, 3, 4], [1.0, 0.97, 0.93, 0.89])
    fr = Lam - np.floor(Lam)
    t = t * (1 - 0.16 * np.sin(np.pi * fr))
    # 四周封边薄：薄下去的那一截贴着下面（底面不悬空），只有上面往下收
    de = np.minimum(np.minimum(U + DUVET_W / 2, DUVET_W / 2 - U), np.minimum(S, DUVET_L - S))
    on_top = (1 - _ss(560.0, 600.0, np.abs(Xlaid))) * (1 - _ss(1960.0, 2000.0, Ylaid))   # 只在床垫顶面上这样；挂下去的下摆照原样
    Hlaid = Hlaid - (LOFT - t) / 2 * (1 - _ss(60.0, 110.0, de)) * (t < LOFT) * on_top
    # 放平时搭毯压着的那一条：被子顶面压下去 5（底面不动）
    if key == 'flat':
        press = 5.0 * _ss(-470, -400, Xlaid) * _ss(1615, 1660, Ylaid) * (1 - _ss(1865, 1910, Ylaid)) * (Lam < 1.2)
        t = t - press
        Hlaid = Hlaid - press / 2
    # 被套的软褶：被套比芯略大，布面上一道道浅的长褶（只往上鼓，不往下陷）；翻折处附近多一些
    wr = _wave2(101 + len(key), (95.0, 140.0, 210.0, 120.0))
    wr2 = _wave2(113, (60.0, 85.0))
    near = 1.0 + 1.2 * np.exp(-((S - S[np.argmin(np.abs(Lam[:, nu // 2] - 1.5)), 0]) / 260.0) ** 2) if key == 'flat' else 1.4
    wrinkle = (2.0 * np.maximum(wr(U * 1.0, S * 0.55), 0) ** 1.6 + 0.8 * np.maximum(wr2(U, S), 0) ** 2) * near
    Hlaid = Hlaid + wrinkle * _ss(0, 30, np.minimum(np.minimum(U + 800, 800 - U), np.minimum(S, DUVET_L - S)))
    P, vdep = drape(Xlaid.ravel(), Ylaid.ravel(), Hlaid.ravel())
    M = pm(P).reshape(ns, nu, 3)
    UV = np.stack([U, S], -1)
    V, F, UVv, rim = _shell(M, t, UV)
    ob = _make(f'被子·{key}', V, F, col, mats['sateen'], uv=UVv, sub=1)
    C = _chaikin(V[rim], 1)
    TV, TF = _tube(C, 2.6, 8, True)
    _make(f'被子包边·{key}', TV, TF, col, mats['twill_oat'], sub=1)
    info = dict(laid=(Xlaid, Ylaid, Hlaid + t / 2, Lam), V=V, hem=V[rim])
    return ob, info


# ================================================================ 搭毯
THROW_PLAN = {
    'flat': dict(y0=1652.0, hem=24.0, shift=0.0),
    'wake': dict(y0=1585.0, hem=92.0, shift=0.0),
    'tip': dict(y0=1585.0, hem=None, shift=62.0),
}


def _support_raster(laid, gx, gy):
    """被子顶面在摊开坐标里的高度图（最上一层），给搭毯当底"""
    X, Y, Ht, _ = laid
    Hmap = np.zeros((len(gy), len(gx)))
    ok = ((X >= gx[0]) & (X <= gx[-1]) & (Y >= gy[0]) & (Y <= gy[-1])).ravel()
    ix = ((X.ravel()[ok] - gx[0]) / (gx[1] - gx[0])).astype(int)
    iy = ((Y.ravel()[ok] - gy[0]) / (gy[1] - gy[0])).astype(int)
    np.maximum.at(Hmap, (iy, ix), Ht.ravel()[ok])
    Hd = _maxfilt2(Hmap, 2)
    Hd = np.maximum(Hd, Hmap)
    return Hd


def build_throw(key, pm, col, mats, laid, na=217, nb=221):
    p = THROW_PLAN[key]
    gx = np.arange(-950.0, 950.1, 10.0)
    gy = np.arange(1200.0, 2300.1, 10.0)
    Hd = _support_raster(laid, gx, gy)
    stiff = 1.0 if key == 'flat' else 2.2      # 搭在一堆被子上时，毯子跨过高低的地方要更舒展
    big = _maxfilt2(Hd, int(4 * stiff))
    sm = _blur2(Hd, 2.0 * stiff)
    Hb = np.maximum(_blur2(Hd, 0.8), 0.6 * big + 0.4 * sm)
    Hb = np.maximum(_blur2(Hb, 1.5 * stiff), _blur2(Hd, 0.8))
    # 挂下去的那一段不能往里收：越往外越不低于里面
    i0 = np.searchsorted(gx, 0.0)
    Hb[:, i0:] = np.maximum.accumulate(Hb[:, i0:], axis=1)
    Hb[:, :i0] = np.maximum.accumulate(Hb[:, :i0][:, ::-1], axis=1)[:, ::-1]

    def Hsup(x, y):
        fx = np.clip((x - gx[0]) / 10.0, 0, len(gx) - 1.001)
        fy = np.clip((y - gy[0]) / 10.0, 0, len(gy) - 1.001)
        i = fx.astype(int)
        j = fy.astype(int)
        tx = fx - i
        ty = fy - j
        return (Hb[j, i] * (1 - tx) * (1 - ty) + Hb[j, i + 1] * tx * (1 - ty) + Hb[j + 1, i] * (1 - tx) * ty + Hb[j + 1, i + 1] * tx * ty)

    a = np.linspace(0, THROW_L, na)
    b = np.linspace(0, THROW_W, nb)
    wv = _wave2(91, (380.0, 250.0))
    wob = _wave1(93, (610.0, 390.0))
    T = THROW_T

    def solve(x0):
        Y = np.zeros((nb, na))
        H = np.zeros((nb, na))
        for i, aa in enumerate(a):
            X = x0 + aa
            y0 = p['y0'] + 7.0 * wob(X) + 0.012 * (X - 200.0)
            w3 = 213.0 + 3.0 * wob(X + 800)

            def H_of(k, y, X=X):
                base = Hsup(np.full_like(y, X), y) + 0.6
                return base + T * (k - 0.5) + 0.6 * (k - 1) + 2.0 * np.maximum(wv(X, y + 100 * k), 0) ** 1.3
            r1 = float((H_of(2, np.array([y0 + w3]))[0] - H_of(1, np.array([y0 + w3]))[0]) / 2)
            r2 = float((H_of(3, np.array([y0]))[0] - H_of(2, np.array([y0]))[0]) / 2)
            arc1, yc1 = _fold(y0 + w3 + r1 + 1.5, float(H_of(1, np.array([y0 + w3]))[0]), float(H_of(2, np.array([y0 + w3]))[0]),
                              False, 1, 2, going_up=True)
            arc2, yc2 = _fold(y0 - r2 + r2 * 0 - 1.0, float(H_of(2, np.array([y0]))[0]), float(H_of(3, np.array([y0]))[0]),
                              True, 2, 3, going_up=True)
            pieces = [('line', y0 + 2.0, yc1, 1), arc1, ('line', yc1, yc2, 2), arc2, ('line', yc2, yc2 + 900.0, 3)]
            Yc, Hc, _, _ = _path_eval(pieces, b, H_of)
            Y[:, i] = Yc
            H[:, i] = Hc
        Xl = (x0 + a)[None, :].repeat(nb, 0)
        return Xl, Y, H

    shift = p['shift']
    if p['hem'] is None:
        x0 = THROW_PLAN['wake']['_x0'] + shift if '_x0' in THROW_PLAN['wake'] else -300.0 + shift
    else:
        x0 = -420.0
        for _ in range(3):
            Xl, Y, H = solve(x0)
            P, _v = drape(Xl.ravel(), Y.ravel(), H.ravel(), fin=False)
            Q = pm(P).reshape(nb, na, 3)
            hz = Q[:, -1, 2].min() - T / 2
            x0 += (hz - p['hem'])
        p['_x0'] = x0
    Xl, Y, H = solve(x0)
    P, _v = drape(Xl.ravel(), Y.ravel(), H.ravel(), fin=False)
    M = pm(P).reshape(nb, na, 3)
    t = np.full((nb, na), T)
    A, B = np.meshgrid(a, b)
    V, F, UVv, rim = _shell(M, t, np.stack([A, B], -1))
    ob = _make(f'搭毯·{key}', V, F, col, mats['waffle'], uv=UVv, sub=1)
    return ob, dict(hem=M[:, -1], x0=x0)


# ================================================================ 枕头
def _pillow_local(nx=101, ny=69, nw=15, seed=4):
    """箱式枕（本地坐标，毫米；底面平贴 z = 0，中心在原点）。返回 (V, F, UV, 上缝线环, 下缝线环)"""
    W2, D2 = PILLOW_W / 2, PILLOW_D / 2
    x0 = np.linspace(-W2, W2, nx)
    y0 = np.linspace(-D2, D2, ny)
    X0, Y0 = np.meshgrid(x0, y0)
    nz = _wave2(seed, (230.0, 140.0, 330.0))
    nz2 = _wave2(seed + 7, (61.0, 47.0, 83.0))

    def plan(xa, ya):
        # 塞满以后缝线在四边中间往里收（四角撑出去）
        return (xa * (1 - 0.032 * (1 - (ya / D2) ** 2)), ya * (1 - 0.045 * (1 - (xa / W2) ** 2)))

    def F_(tt):
        return np.clip(1 - np.abs(tt) ** 2.4, 0, 1) ** 0.85

    z_bs, z_ts = 9.0, 57.0
    px, py = plan(X0, Y0)
    # 上片：鼓起 + 四角的放射小褶 + 两道浅折痕 + 一点使用过的凹
    dome = 92.0 * F_(X0 / W2) ** 0.8 * F_(Y0 / D2) ** 1.1   # 2026-12-18：枕顶加高，读成枕头而不是垫子
    ztop = z_ts + dome
    for cxs in (-1, 1):
        for cys in (-1, 1):
            dx = cxs * W2 - X0
            dy = cys * D2 - Y0
            r = np.hypot(dx, dy)
            ang = np.arctan2(dy * cys, dx * cxs)
            env = np.exp(-r / 85.0) * _ss(6, 34, r)
            # 角上放射的小褶：起伏的谷比峰尖（布被拉出来的折痕）
            w_ = np.sin(5.5 * ang + cxs * 0.7 + cys * 0.3)
            ztop += 8.5 * (w_ - 0.35 * np.abs(w_) - 0.2) * env
    ztop += 2.2 * nz(X0, Y0) * F_(X0 / W2) + 0.7 * nz2(X0, Y0) * F_(X0 / W2) * F_(Y0 / D2)
    for yc in (-62.0, 58.0):
        ztop -= 1.6 * np.exp(-((Y0 - yc) / 5.0) ** 2) * F_(X0 / W2) ** 2
    ztop -= 7.0 * np.exp(-(((X0 - 25.0) / 150.0) ** 2 + ((Y0 - 12.0) / 95.0) ** 2))
    # 下片：中间平贴床垫，靠缝线才翘起来
    de = np.minimum(np.minimum(X0 + W2, W2 - X0), np.minimum(Y0 + D2, D2 - Y0))
    zbot = z_bs * (1 - _ss(0, 38, de)) ** 1.6
    Vt = np.stack([px, py, ztop], -1).reshape(-1, 3)
    Vb = np.stack([px, py, zbot], -1).reshape(-1, 3)
    n = nx * ny
    # 边界环（逆时针）
    ring = ([(0, i) for i in range(nx - 1)] + [(j, nx - 1) for j in range(ny - 1)]
            + [(ny - 1, i) for i in range(nx - 1, 0, -1)] + [(j, 0) for j in range(ny - 1, 0, -1)])
    J = np.array([r[0] for r in ring])
    I = np.array([r[1] for r in ring])
    k = len(ring)
    xs_, ys_ = X0[J, I], Y0[J, I]
    sx_, sy_ = px[J, I], py[J, I]
    # 侧墙朝外的方向（四个角取对角）
    onx = np.where(np.abs(np.abs(xs_) - W2) < 1e-6, np.sign(xs_), 0.0)
    ony = np.where(np.abs(np.abs(ys_) - D2) < 1e-6, np.sign(ys_), 0.0)
    nrm = np.hypot(onx, ony)
    onx, ony = onx / nrm, ony / nrm
    # 离角多远（沿周长）：角上鼓得少
    gx_ = np.where(np.abs(ony) > 0.5, np.sin(np.pi * (xs_ + W2) / (2 * W2)), 0.0)
    gy_ = np.where(np.abs(onx) > 0.5, np.sin(np.pi * (ys_ + D2) / (2 * D2)), 0.0)
    g = np.clip(np.maximum(gx_, gy_), 0, 1) ** 0.7
    w = np.linspace(0, 1, nw)
    perim = np.concatenate([[0], np.cumsum(np.hypot(np.diff(sx_), np.diff(sy_)))])
    rings = []
    zt_ring = ztop[J, I]
    zb_ring = zbot[J, I]
    for wi in w[1:-1]:
        bul = (12.0 + 24.0 * g) * np.sin(np.pi * wi) ** 0.75
        # 靠角的竖向小褶
        cw = np.exp(-((1 - g) * 0 + 0)) * (1 - g) ** 2
        bul += 3.6 * cw * np.sin(2 * np.pi * (wi * 1.2 + perim / 42.0)) * np.sin(np.pi * wi)
        # 侧墙受压起的横向软褶（沿周长慢慢变）
        bul += 2.6 * np.sin(np.pi * wi) ** 2 * np.sin(2 * np.pi * wi * 1.5 + perim / 70.0) * (0.4 + 0.6 * g)
        zz = zb_ring + (zt_ring - zb_ring) * wi + 1.5 * g * np.sin(np.pi * wi) * np.sin(perim / 55.0)
        # 背面（朝床头）的暗拉链：一道 1.2 的小台阶
        back = (ys_ < -D2 + 1e-6) & (np.abs(xs_) < 235)
        bul = bul + np.where(back, 1.3 * _ss(0.47, 0.5, wi) * (1 - _ss(0.56, 0.59, wi)), 0.0)
        rings.append(np.stack([sx_ + onx * bul, sy_ + ony * bul, zz], 1))
    V = np.vstack([Vt, Vb] + rings)
    Fg = _grid_faces_np(nx, ny)
    F = [Fg, Fg[:, ::-1] + n]
    seq = [n + J * nx + I] + [2 * n + m * k + np.arange(k) for m in range(len(rings))] + [J * nx + I]
    for a_, b_ in zip(seq[:-1], seq[1:]):
        F.append(np.stack([a_, np.roll(a_, -1), np.roll(b_, -1), b_], 1))
    F = np.vstack(F)
    UV = np.vstack([np.stack([X0, Y0], -1).reshape(-1, 2), np.stack([X0, -Y0], -1).reshape(-1, 2)]
                   + [np.stack([perim, np.full(k, wi * GUSSET)], 1) for wi in w[1:-1]])
    # 包边：缝线外 1.5
    top_seam = np.stack([sx_ + onx * 1.8, sy_ + ony * 1.8, zt_ring + 0.4], 1)
    bot_seam = np.stack([sx_ + onx * 1.8, sy_ + ony * 1.8, zb_ring - 0.4], 1)
    return V, F, UV, top_seam, bot_seam


PILLOW_AT = {'flat': (0.0, 220.0, 1.2), 'wake': (0.0, 235.0, 2.0), 'tip': (20.0, 235.0, 3.5)}
EAVE = (-45.0, 155.0, 800.0)    # 灯檐底面：y 范围与高度（床头板前面 −45 往床伸 200）
EAVE_GAP = 155.0


def _eave_dist(P):
    q = np.stack([np.clip(P[:, 0], -600, 600), np.clip(P[:, 1], EAVE[0], EAVE[1]), np.full(len(P), EAVE[2])], 1)
    return np.linalg.norm(P - q, axis=1).min()


def build_pillow(key, pm, col, mats):
    V, F, UV, ts, bs = _pillow_local()
    cx, cy, yaw = PILLOW_AT[key]
    c, s_ = np.cos(np.radians(yaw)), np.sin(np.radians(yaw))
    Rz = np.array([[c, -s_, 0], [s_, c, 0], [0, 0, 1.0]])
    V, ts, bs = V @ Rz.T, ts @ Rz.T, bs @ Rz.T
    # 起身时枕头跟着背板走、往髋那边滑；离灯檐底面不够 155 就再往下滑
    for _ in range(30):
        if _eave_dist(pm(V + np.array([cx, cy, SUP]))) >= EAVE_GAP:
            break
        cy += 8.0
    off = np.array([cx, cy, SUP])
    ob = _make(f'枕头·{key}', pm(V + off), F, col, mats['linen'], uv=UV, sub=1)
    for nm, C in (('上', ts), ('下', bs)):
        C = _chaikin(C, 2)
        # 包边别落到床垫里：下缝线的包边至少比底面高一个半径
        C[:, 2] = np.maximum(C[:, 2], 2.6)
        TV, TF = _tube(pm(C + off), 2.5, 8, True)
        _make(f'枕头包边{nm}·{key}', TV, TF, col, mats['twill_taupe'], sub=1)
    return ob, pm(V + off)


# ================================================================ 入口
def build(ctx):
    col = coll(f'床品·{ctx.key}', ctx.posed)
    pm = PoseMap(ctx.field, ctx.key == 'flat')
    duvet, info = build_duvet(ctx.key, pm, col, ctx.mats)
    throw, tinfo = build_throw(ctx.key, pm, col, ctx.mats, info['laid'])
    pm_p = PoseMap(ctx.field, ctx.key == 'flat', sigma=140.0)
    pillow, PV = build_pillow(ctx.key, pm_p, col, ctx.mats)
    hz = info['hem'][:, 2].min()
    tz = tinfo['hem'][:, 2].min() - THROW_T / 2
    print(f'[bedding] {ctx.key}: 被子下摆最低 z {hz:.1f}，搭毯下摆最低 z {tz:.1f}，枕顶 z {PV[:, 2].max():.1f}')
    ctx.extra['bedding'] = dict(duvet_hem_min=hz, throw_hem_min=tz, pillow_top=PV[:, 2].max())
