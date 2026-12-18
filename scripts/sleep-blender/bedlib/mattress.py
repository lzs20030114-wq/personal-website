"""床垫外套（SPEC §12）。

放平的细网格只建一次（模块级缓存），每个姿态把每个顶点用 ctx.field 搬过去，另建一个物体。
外套分几块布，各是一片网格，边界在放平时逐点重合（缝在包边下面）：
- 顶面：象牙提花，菱形绗缝 + 铰线直接压进顶点。网格不是 10 mm 方格，而是顺着两族缝线排的菱形格
  （缝线正好落在网格线上，槽才是干净的一道，斜着的方格会把 6 mm 宽的槽锯成一串齿），
  再沿髋线、膝线横切几刀，切到圆角矩形里；外缘接半段 R15 卷边，到 45° 那条线止，⌀8 包边盖住接缝。
- 侧边带：从 45° 卷边往下，竖直的侧面，底下 R15 卷到底面；z 170、z 70 两道 ⌀6 包边（拉链藏在 z 70 那道下面，不建）。
  三段布各自略鼓（海绵衬着）；床尾 z 0…45 那一段往里让 0.6，贴着床尾挡条但不和它的面重合。
- 底面：深色针织，髋处开横槽（y 935 两边各留一道边），槽壁一直到 z 170（支撑层的切缝），两侧由褶片封口。
- 臀部褶片：两侧 y 935，z 0…170。放平时只有一道细缝（布往里折成 5 道褶）；
  背抬起时侧边带的下部不跟着芯拉长（外套布不伸），芯底面多出来的长度全落在这条缝上，缝张开成三角，褶随之展平。
- 床尾正中一块同色织标。

侧边带下部（z < 170）的那条「不伸、缝张开」的重排：对每个 (x, z)，沿 y 量变形场的伸长 s(y)，
参照 s₀ = 1 + (s₁₇₀ − 1)·z/170（z 170 处跟舒适层一样伸，往下越接近不伸），髋区里超出 s₀ 的部分全部挪到 y 935 那道缝；
缝的宽度由此算出（唤醒姿态底边约 133，往上线性收到 z 170 为零），褶深 = √(W² − G²)/10（W = 褶片布宽 140·(1 − z/170)，
G = 缝宽），上限 10。z ≥ 170 不重排，和舒适层、顶面完全照变形场走。

每个姿态搬完以后还有三步修整（放平时都不起作用或只动几十个点）：
1. 翻身时远侧床边髋处，变形场本身把顶面和侧边上段压到行列式 ≤ 0（面会翻折）：那一块做局部拉普拉斯松弛，成一道软褶。
2. 变形场在板与板之间是渐变的，底面有的地方浮在板上几毫米：底层离板面 12 以内、正在那块板上方的点落到板面上。
3. 底面陷进床板或机构件（同样来自渐变；膝铰的铰筒比板面高 6.7）的点沿朝上的面推出来。
2、3 两步的量按放平时的距离在 40 以内平滑地摊开，不跨过髋处横槽；几块布接缝上同一位置的点推的量相同，接缝不开。

顶点属性（给 fabrics 模块画线）：
- seamDist（FLOAT, POINT）：到最近一道绗缝线的垂直距离（米）；不绗缝的面上是 1.0。
- isTracer（FLOAT, POINT）：最近的那道是铰线（两条翻身斜线、髋线、膝线）时为 1，否则 0。
- rest（FLOAT_VECTOR, POINT）：放平时的位置（米），做布纹用，各姿态相同（褶片按展开的布记）。
UV「UVMap」：顶面、底面 = 放平时的 (x, y)，侧边 = (沿周长的弧长, z)，都用米。
"""
import math
import numpy as np
import bpy
import bmesh
from .common import MM, coll

# ---------------------------------------------------------------- 尺寸（毫米）
HALF, LEN, TOP = 600.0, 2000.0, 220.0
R_ROLL = 15.0                   # 顶底两条棱卷 R15
R_PLAN = 40.0                   # 平面圆角 R40
IN = HALF - R_ROLL              # 585：顶面、底面平的部分的外缘
RC = R_PLAN - R_ROLL            # 25：平的部分的四角半径
YH, YF = R_ROLL, LEN - R_ROLL   # 15 / 1985
CX, CYH, CYF = IN - RC, YH + RC, YF - RC   # 四角圆心 (±560, 40 / 1960)
HIP, KNEE = 935.0, 1334.0
Z_COMF = 170.0                  # 舒适层与支撑层的分界：包边、褶片顶、重排的上限
Z_ZIP = 70.0

PITCH = 85.0                    # 菱格在 y 0 处的横向间距
KY = 520.0 / 935.0              # 缝线斜率：x 每 1 mm 对应 y 的变化 = 1/KY
COS_T = 935.0 / math.hypot(520.0, 935.0)   # 横向距离换成垂直距离
GROOVE_D, GROOVE_HW = 4.0, 3.0              # 普通缝线：深 4、宽 6
TRACER_D, TRACER_HW = 8.0, 6.0              # 铰线：深 8、宽 12
PUFF = 4.0                                  # 格子中间鼓 4（第二轮评审：鼓 2 读成印上去的线，绗缝之间要鼓起来）
TRACERS = (((340.0, 0.0), (-180.0, HIP)), ((-340.0, 0.0), (180.0, HIP)))

GODET_W0 = 140.0                # 褶片底边布宽
SLIT0 = 1.5                     # 放平时缝的半宽（底边），往上收到 z 170 为零
N_PLEAT = 5
PLEAT_MAX = 10.0

CORD_TOP = (4.0, 2.0)           # ⌀8：半径 4，中心比卷边面再往外 2
CORD_MID = (3.0, 1.3)           # ⌀6：半径 3，中心离侧面 1.3

N_ARC = 16                      # 每个圆角分段
NH = 113                        # 床头 / 床尾直边上的点数（约 10 mm 一个）

_REST = None


# ---------------------------------------------------------------- 小工具
def _smooth_rev(edge, d):
    """smoothstep(edge, 0, d)：d = 0 时 1，d ≥ edge 时 0"""
    t = np.clip(1.0 - d / edge, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _smoothstep(e0, e1, d):
    t = np.clip((d - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _frac(a):
    return a - np.floor(a)


def _seg_dist(P, a, b):
    a = np.asarray(a); b = np.asarray(b)
    ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0.0, 1.0)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)


def _uv_param(x, y):
    """两族缝线的参数：u、v 是整数的地方就是缝线"""
    u = (x - 340.0 + y * KY) / PITCH
    v = (-x - 340.0 + y * KY) / PITCH
    return u, v


def _xy_param(u, v):
    return PITCH * (u - v) / 2.0, (PITCH * (u + v) + 680.0) / (2.0 * KY)


def _edge_dist(x, y):
    """平的部分里一点到圆角矩形外缘的距离"""
    ax = np.abs(x)
    d = np.minimum(IN - ax, np.minimum(y - YH, YF - y))
    cy = np.where(y < CYH, CYH, CYF)
    corner = (ax > CX) & ((y < CYH) | (y > CYF))
    dc = RC - np.hypot(ax - CX, y - cy)
    return np.where(corner, dc, d)


def _plan_normal(x, y):
    """圆角矩形外缘上一点的外法向（平面）"""
    ax = np.abs(x)
    n = np.zeros((len(x), 2))
    corner = (ax > CX + 1e-6) & ((y < CYH - 1e-6) | (y > CYF + 1e-6))
    cy = np.where(y < CYH, CYH, CYF)
    v = np.c_[x - np.sign(x) * CX, y - cy]
    vn = v / np.maximum(np.linalg.norm(v, axis=1), 1e-9)[:, None]
    side = ~corner & (ax >= IN - 1e-3)
    end = ~corner & ~side
    n[corner] = vn[corner]
    n[side] = np.c_[np.sign(x[side]), np.zeros(side.sum())]
    n[end] = np.c_[np.zeros(end.sum()), np.where(y[end] < LEN / 2, -1.0, 1.0)]
    return n


def _g0(z):
    """缝的半宽（放平）"""
    return SLIT0 * np.clip(1.0 - np.asarray(z, dtype=float) / Z_COMF, 0.0, 1.0)


# ---------------------------------------------------------------- 侧边带的截面
def _bulge(z):
    """侧面三段布各自往外鼓一点（海绵衬着），包边处收回"""
    z = np.asarray(z, dtype=float)
    b = np.zeros_like(z)
    m = (z > Z_COMF) & (z < 205)
    b[m] = 0.8 * np.sin(np.pi * (z[m] - Z_COMF) / 35.0)
    m = (z > Z_ZIP) & (z < Z_COMF)
    b[m] = 2.2 * np.sin(np.pi * (z[m] - Z_ZIP) / 100.0)
    m = (z > R_ROLL) & (z < Z_ZIP)
    b[m] = 1.1 * np.sin(np.pi * (z[m] - R_ROLL) / (Z_ZIP - R_ROLL)) ** 0.8
    return b


def _profile():
    """侧边带一圈圈的截面：(往外的偏移 dx, z, 鼓出量)，从 45° 卷边一直到底面外缘。
    鼓出量另给：长边上离褶片缝 60 mm 以内逐渐收平（缝两边的布是平着缝进去的，褶片边也就是直的）"""
    rows = []
    for phi in np.radians([45.0, 56.25, 67.5, 78.75]):
        rows.append((R_ROLL * math.sin(phi), TOP - R_ROLL + R_ROLL * math.cos(phi)))
    zs = [205, 199, 192, 185, 178, 173, 170, 167, 160, 150, 140, 130, 120, 110, 100, 90, 80, 74, 70, 66, 61,
          55, 48, 41, 34, 27, 21, 15]
    for z in zs:
        rows.append((R_ROLL, float(z)))
    for phi in np.radians(np.linspace(0, 90, 9)[1:]):
        rows.append((R_ROLL * math.cos(phi), R_ROLL - R_ROLL * math.sin(phi)))
    dx = np.array([r[0] for r in rows]); z = np.array([r[1] for r in rows])
    return dx, z, _bulge(z)


def _perimeter():
    """平的部分外缘（IN、RC 那个圆角矩形）上的点，逆时针（从上往下看），从床头左角之后开始。
    长边上 y 935 那一点记两次（缝的两边 A、B）。返回 b(M,2)、n(M,2)、弧长 s、slit(0/1=A/2=B)、行进方向的符号、长边 y 列表"""
    ly = np.concatenate([np.linspace(CYH, HIP, int(round((HIP - CYH) / 10)) + 1),
                         np.linspace(HIP, CYF, int(round((CYF - HIP) / 10)) + 1)[1:]])
    pts, nrm, slit, sgn = [], [], [], []

    def straight(P, n, mark=None, sg=0):
        for i, p in enumerate(P):
            if mark is not None and abs(p[1] - HIP) < 1e-9:
                pts.extend([p, p]); nrm.extend([n, n]); slit.extend([1, 2]); sgn.extend([sg, sg])
            else:
                pts.append(p); nrm.append(n); slit.append(0); sgn.append(0)

    def arc(c, a0, a1):
        for a in np.radians(np.linspace(a0, a1, N_ARC + 1)[:-1]):
            pts.append((c[0] + RC * math.cos(a), c[1] + RC * math.sin(a)))
            nrm.append((math.cos(a), math.sin(a))); slit.append(0); sgn.append(0)

    hx = np.linspace(-CX, CX, NH)
    straight([(x, YH) for x in hx[:-1]], (0.0, -1.0))
    arc((CX, CYH), -90, 0)
    straight([(IN, y) for y in ly[:-1]], (1.0, 0.0), mark=True, sg=1)
    arc((CX, CYF), 0, 90)
    straight([(x, YF) for x in hx[::-1][:-1]], (0.0, 1.0))
    arc((-CX, CYF), 90, 180)
    straight([(-IN, y) for y in ly[::-1][:-1]], (-1.0, 0.0), mark=True, sg=-1)
    arc((-CX, CYH), 180, 270)
    b = np.array(pts, dtype=float); n = np.array(nrm, dtype=float)
    seg = np.linalg.norm(np.diff(np.vstack([b, b[:1]]), axis=0), axis=1)
    s = np.concatenate([[0.0], np.cumsum(seg)[:-1]])
    return b, n, s, np.array(slit), np.array(sgn), ly


# ---------------------------------------------------------------- 顶面（菱格网格，切到圆角矩形）
def _top_panel():
    half = [0.0, 0.018, 0.04, 0.07, 0.11, 0.17, 0.25, 0.35]
    sub = sorted(set(half + [0.5] + [1.0 - h for h in half if h > 0]))
    cx = np.array([-IN, IN, -IN, IN]); cy = np.array([YH, YH, YF, YF])
    u_c, v_c = _uv_param(cx, cy)
    U = np.concatenate([k + np.array(sub) for k in range(int(math.floor(u_c.min())) - 1, int(math.ceil(u_c.max())) + 1)])
    V = np.concatenate([k + np.array(sub) for k in range(int(math.floor(v_c.min())) - 1, int(math.ceil(v_c.max())) + 1)])
    UU, VV = np.meshgrid(U, V, indexing='ij')
    X, Y = _xy_param(UU, VV)
    nu, nv = X.shape
    idx = np.arange(nu * nv).reshape(nu, nv)
    a, b_, c, d = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
    Xf, Yf = X.ravel(), Y.ravel()
    q = np.stack([a, b_, c, d], 1)
    qx, qy = Xf[q], Yf[q]
    m = (qx.max(1) > -IN - 1) & (qx.min(1) < IN + 1) & (qy.max(1) > YH - 1) & (qy.min(1) < YF + 1)
    q = q[m]
    used = np.unique(q)
    remap = -np.ones(nu * nv, dtype=np.int64); remap[used] = np.arange(len(used))
    q = remap[q]
    bm = bmesh.new()
    vs = [bm.verts.new((float(Xf[i]), float(Yf[i]), 0.0)) for i in used]
    bm.verts.ensure_lookup_table()
    for f in q:
        bm.faces.new([vs[i] for i in f])
    D = 0.02

    def cut(co, no, clear):
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=D, plane_co=co, plane_no=no, clear_outer=clear)

    for co, no in (((IN, 0, 0), (1, 0, 0)), ((-IN, 0, 0), (-1, 0, 0)), ((0, YH, 0), (0, -1, 0)), ((0, YF, 0), (0, 1, 0))):
        cut(co, no, True)
    for c0, a0 in (((CX, CYH), -90), ((CX, CYF), 0), ((-CX, CYF), 90), ((-CX, CYH), 180)):
        A = np.radians(np.linspace(a0, a0 + 90, N_ARC + 1))
        for i in range(N_ARC):
            am = 0.5 * (A[i] + A[i + 1])
            p = (c0[0] + RC * math.cos(A[i]), c0[1] + RC * math.sin(A[i]), 0.0)
            cut(p, (math.cos(am), math.sin(am), 0.0), True)
    for yl in (HIP, KNEE):
        for o in (-9.0, -6.0, -3.6, -1.6, 0.0, 1.6, 3.6, 6.0, 9.0):
            cut((0, yl + o, 0), (0, 1, 0), False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.01)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=0.01)
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], quad_method='BEAUTY', ngon_method='BEAUTY')
    bm.verts.ensure_lookup_table(); bm.verts.index_update()
    P = np.array([v.co[:2] for v in bm.verts])
    F = [[v.index for v in f.verts] for f in bm.faces]
    # 边界环
    bedges = [e for e in bm.edges if len(e.link_faces) == 1]
    nb = {}
    for e in bedges:
        i, j = e.verts[0].index, e.verts[1].index
        nb.setdefault(i, []).append(j); nb.setdefault(j, []).append(i)
    start = bedges[0].verts[0].index
    loop, prev, cur = [start], None, start
    while True:
        nxt = [k for k in nb[cur] if k != prev]
        if not nxt or nxt[0] == start:
            break
        prev, cur = cur, nxt[0]
        loop.append(cur)
    bm.free()
    loop = np.array(loop)
    lp = P[loop]
    area = 0.5 * np.sum(lp[:, 0] * np.roll(lp[:, 1], -1) - np.roll(lp[:, 0], -1) * lp[:, 1])
    if area < 0:
        loop = loop[::-1]
    if len(loop) != len(nb):
        raise RuntimeError(f'顶面边界不是一个环：{len(loop)} / {len(nb)}')
    # 边界点贴到真正的圆角上（切线多边形离圆弧最多 0.1 mm）
    lp = P[loop]
    ax = np.abs(lp[:, 0])
    corner = (ax > CX) & ((lp[:, 1] < CYH) | (lp[:, 1] > CYF))
    cy = np.where(lp[:, 1] < CYH, CYH, CYF)
    v = np.c_[lp[:, 0] - np.sign(lp[:, 0]) * CX, lp[:, 1] - cy]
    r = np.linalg.norm(v, axis=1)
    lp[corner] = np.c_[np.sign(lp[corner, 0]) * CX, cy[corner]] + v[corner] / r[corner, None] * RC
    P[loop] = lp
    return P, F, loop


def _quilt(P):
    """顶面每个点：压下去的深度、鼓起、到缝线的距离、是不是铰线"""
    x, y = P[:, 0], P[:, 1]
    u, v = _uv_param(x, y)
    gu = np.abs(_frac(u + 0.5) - 0.5) * PITCH
    gv = np.abs(_frac(v + 0.5) - 0.5) * PITCH
    g = np.minimum(gu, gv)                               # SPEC 的公式：横向量
    press_n = GROOVE_D * _smooth_rev(GROOVE_HW, g)
    d_t = np.minimum(_seg_dist(P, *TRACERS[0]), _seg_dist(P, *TRACERS[1]))
    d_h, d_k = np.abs(y - HIP), np.abs(y - KNEE)
    d_tr = np.minimum(d_t, np.minimum(d_h, d_k))
    press_t = TRACER_D * _smooth_rev(TRACER_HW, d_tr)
    edge = _edge_dist(x, y)
    press = np.maximum(press_n, press_t) * _smoothstep(0.0, 6.0, edge)
    cell = np.clip(np.sin(np.pi * _frac(u)) * np.sin(np.pi * _frac(v)), 0, 1) ** 0.6
    puff = PUFF * cell * _smoothstep(0, 30, d_h) * _smoothstep(0, 30, d_k) * _smoothstep(0.0, 12.0, edge)
    seam = np.minimum(g * COS_T, d_tr)
    tracer = (d_tr <= g * COS_T + 0.01).astype(float)
    return press, puff, seam * MM, tracer


# ---------------------------------------------------------------- 放平的整套网格
class _Part:
    def __init__(self, name):
        self.name = name
        self.V = []      # 放平位置（毫米）
        self.F = []      # 面（各自从 0 编号）
        self.mat = []    # 每个面的材质号
        self.uv = []     # 每个点的 UV（米）
        self.isR = []    # 重排时取缝哪一边（y > 935 那边）
        self.seam = None
        self.tracer = None


MAT_KEYS = ['ticking', 'airmesh', 'base_knit', 'godet', 'piping_ivory']   # 包边：第二轮评审改成和床面同色系深一档
M_TICK, M_AIR, M_BASE, M_GODET, M_PIPE = range(5)


def _mat_for_z(z):
    return np.where(z > Z_COMF, M_TICK, np.where(z > Z_ZIP, M_AIR, M_BASE))


def _build_rest():
    out = {}
    # ---- 顶面 + 半段卷边
    P2, F, loop = _top_panel()
    press, puff, seam, tracer = _quilt(P2)
    Z = TOP - press + puff
    V = np.c_[P2, Z]
    lp = P2[loop]
    nl = _plan_normal(lp[:, 0], lp[:, 1])
    nL = len(loop)
    rows = [loop]
    Vr = [V]
    base = len(V)
    for phi in np.radians([11.25, 22.5, 33.75, 45.0]):
        ring = np.c_[lp + nl * R_ROLL * math.sin(phi), np.full(nL, TOP - R_ROLL + R_ROLL * math.cos(phi))]
        Vr.append(ring)
        rows.append(np.arange(base, base + nL)); base += nL
    V = np.vstack(Vr)
    F = list(F)
    for r in range(4):
        a, b_ = rows[r], rows[r + 1]
        for j in range(nL):
            k = (j + 1) % nL
            F.append([a[j], b_[j], b_[k], a[k]])
    top = _Part('顶面')
    top.V = V; top.F = F
    top.mat = [M_TICK] * len(F)
    # UV：平的部分 = (x, y)；卷边沿外法向展开
    uv = np.zeros((len(V), 2)); uv[:len(P2)] = P2 * MM
    for r in range(1, 5):
        phi = math.radians(11.25 * r)
        uv[rows[r]] = (lp + nl * R_ROLL * phi) * MM
    top.uv = uv
    top.isR = V[:, 1] > HIP
    sd = np.ones(len(V)); sd[:len(P2)] = seam
    tr = np.zeros(len(V)); tr[:len(P2)] = tracer
    top.seam, top.tracer = sd, tr
    out['top'] = top

    # ---- 侧边带
    b, n, s, slit, sgn, ly = _perimeter()
    dx, zr, bul = _profile()
    fb = np.where(np.abs(n[:, 0]) > 0.5, _smoothstep(0.0, 60.0, np.abs(b[:, 1] - HIP)), 1.0)
    # 床尾挡条（y 2000…2012、z −25…40，围板模块建）贴着床尾面：那一段往里让 0.6，不和挡条的面重合
    foot = np.clip(n[:, 1], 0.0, 1.0) ** 4
    recess = -0.6 * _smoothstep(0.0, 6.0, zr) * (1.0 - _smoothstep(42.0, 52.0, zr))
    keepoff = 1.0 - _smoothstep(45.0, 68.0, zr)      # 那一段侧面也不往外鼓
    M, R = len(b), len(dx)
    i170 = int(np.where(np.abs(zr - Z_COMF) < 1e-9)[0][0])
    A_cols = np.where(slit == 1)[0]
    idx = np.zeros((R, M), dtype=np.int64)
    Vs, uvs, isR = [], [], []
    for i in range(R):
        for j in range(M):
            if slit[j] == 2 and i <= i170:
                idx[i, j] = idx[i, j - 1]
                continue
            y_off = 0.0
            if slit[j]:
                g = float(_g0(zr[i])) if i > i170 else 0.0
                y_off = (-g if slit[j] == 1 else g) * sgn[j]
            p = b[j] + n[j] * (dx[i] + bul[i] * fb[j] * (1.0 - foot[j] * keepoff[i]) + recess[i] * foot[j]) + np.array([0.0, y_off])
            idx[i, j] = len(Vs)
            Vs.append((p[0], p[1], zr[i]))
            uvs.append((s[j] * MM, zr[i] * MM))
            isR.append(p[1] > HIP + 1e-9)
    Fs, ms = [], []
    zmid = 0.5 * (zr[:-1] + zr[1:])
    mz = _mat_for_z(zmid)
    for i in range(R - 1):
        for j in range(M):
            k = (j + 1) % M
            if slit[j] == 1:          # A → B 之间是缝，由褶片补
                continue
            f = [idx[i, j], idx[i + 1, j], idx[i + 1, k], idx[i, k]]
            Fs.append(f); ms.append(int(mz[i]))
    side = _Part('侧边')
    side.V = np.array(Vs); side.F = Fs; side.mat = ms; side.uv = np.array(uvs); side.isR = np.array(isR)
    side.seam = np.ones(len(Vs)); side.tracer = np.zeros(len(Vs))
    out['side'] = side
    out['side_idx'] = idx
    out['side_info'] = dict(b=b, n=n, s=s, slit=slit, sgn=sgn, dx=dx, z=zr, i170=i170, A=A_cols)

    # ---- 底面（髋处两半，中间是槽）
    tau = np.linspace(-1, 1, NH)
    a_h = np.radians(np.linspace(-90, 0, N_ARC + 1))
    y_head = CYH + RC * np.sin(a_h)
    y_foot = (CYF + RC * np.sin(np.radians(np.linspace(0, 90, N_ARC + 1))))
    g_b = float(_g0(0.0))
    inner = ly[1:-1]
    rows_y = np.concatenate([y_head, inner[inner < HIP], [HIP - g_b], [HIP + g_b], inner[inner > HIP], y_foot])
    xmax = np.where(rows_y < CYH, CX + np.sqrt(np.maximum(RC ** 2 - (CYH - rows_y) ** 2, 0)),
                    np.where(rows_y > CYF, CX + np.sqrt(np.maximum(RC ** 2 - (rows_y - CYF) ** 2, 0)), IN))
    nr = len(rows_y)
    Vb = np.zeros((nr, NH, 3))
    Vb[:, :, 0] = tau[None, :] * xmax[:, None]
    Vb[:, :, 1] = rows_y[:, None]
    Vb = Vb.reshape(-1, 3)
    gi = np.arange(nr * NH).reshape(nr, NH)
    ihip = int(np.where(np.abs(rows_y - (HIP - g_b)) < 1e-9)[0][0])
    Fb = []
    for r in range(nr - 1):
        if r == ihip:
            continue
        for k in range(NH - 1):
            Fb.append([gi[r, k], gi[r + 1, k], gi[r + 1, k + 1], gi[r, k + 1]])
    bot = _Part('底面')
    bot.V = Vb; bot.F = Fb; bot.mat = [M_BASE] * len(Fb); bot.uv = Vb[:, :2] * MM
    bot.isR = Vb[:, 1] > HIP
    bot.seam = np.ones(len(Vb)); bot.tracer = np.zeros(len(Vb))
    out['bottom'] = bot

    # ---- 槽壁（底面切缝，到 z 170 合拢）
    rings = list(range(i170, R))            # 从顶点那一圈往下到底面
    xs_r = IN + dx[rings]
    Vl, uvl, isRl = [], [], []
    li = np.zeros((2, len(rings), NH), dtype=np.int64)
    for wi, sg in ((0, -1.0), (1, 1.0)):
        for q, i in enumerate(rings):
            for k in range(NH):
                if q == 0 and wi == 1:
                    li[1, 0, k] = li[0, 0, k]
                    continue
                g = float(_g0(zr[i])) if i > i170 else 0.0
                li[wi, q, k] = len(Vl)
                Vl.append((tau[k] * xs_r[q], HIP + sg * g, zr[i]))
                uvl.append((tau[k] * xs_r[q] * MM, zr[i] * MM))
                isRl.append(wi == 1)
    Fl = []
    for q in range(len(rings) - 1):
        for k in range(NH - 1):
            # 左壁（y < 935）朝 +y，右壁朝 −y
            Fl.append([li[0, q, k], li[0, q, k + 1], li[0, q + 1, k + 1], li[0, q + 1, k]])
            Fl.append([li[1, q, k], li[1, q + 1, k], li[1, q + 1, k + 1], li[1, q, k + 1]])
    liner = _Part('槽壁')
    liner.V = np.array(Vl); liner.F = Fl; liner.mat = [M_BASE] * len(Fl); liner.uv = np.array(uvl); liner.isR = np.array(isRl)
    liner.seam = np.ones(len(Vl)); liner.tracer = np.zeros(len(Vl))
    out['liner'] = liner

    # ---- 织标（床尾正中，z 102…132，x ±40，厚 0.6，四边压薄）
    lx = np.linspace(-40, 40, 17); lz = np.linspace(102, 132, 7)
    LX, LZ = np.meshgrid(lx, lz, indexing='ij')
    border = (np.abs(LX) > 39.9) | (LZ < 102.1) | (LZ > 131.9)
    t = np.where(border, 0.15, 0.6)
    yb = YF + R_ROLL + _bulge(LZ.ravel()).reshape(LX.shape)
    front = np.stack([LX, yb + t, LZ], -1).reshape(-1, 3)
    nfx, nfz = LX.shape
    fi = np.arange(nfx * nfz).reshape(nfx, nfz)
    Fl2 = []
    for i in range(nfx - 1):
        for k in range(nfz - 1):
            Fl2.append([fi[i, k], fi[i, k + 1], fi[i + 1, k + 1], fi[i + 1, k]])
    # 一圈边：从正面外缘往回落到侧面上
    ring = [fi[i, 0] for i in range(nfx)] + [fi[nfx - 1, k] for k in range(1, nfz)] + \
           [fi[i, nfz - 1] for i in range(nfx - 2, -1, -1)] + [fi[0, k] for k in range(nfz - 2, 0, -1)]
    back = front[ring].copy(); back[:, 1] -= 0.15 + 0.4
    nf = len(front)
    Vlab = np.vstack([front, back])
    for q in range(len(ring)):
        q2 = (q + 1) % len(ring)
        Fl2.append([ring[q], ring[q2], nf + q2, nf + q])
    lab = _Part('织标')
    lab.V = Vlab; lab.F = Fl2; lab.mat = [M_AIR] * len(Fl2); lab.uv = Vlab[:, [0, 2]] * MM
    lab.isR = np.ones(len(Vlab), bool)
    lab.seam = np.ones(len(Vlab)); lab.tracer = np.zeros(len(Vlab))
    out['label'] = lab
    _check_rest_winding(out)
    return out


def _face_normals(V, F):
    """每个面的（未归一）法向与中心；按边数分组向量化"""
    V = np.asarray(V, dtype=float)
    n = np.zeros((len(F), 3)); c = np.zeros((len(F), 3))
    sizes = np.array([len(f) for f in F])
    for k in np.unique(sizes):
        sel = np.where(sizes == k)[0]
        I = np.array([F[q] for q in sel])
        p = V[I]
        cc = p.mean(1)
        acc = np.zeros((len(sel), 3))
        for i in range(k):
            acc += np.cross(p[:, i] - cc, p[:, (i + 1) % k] - cc)
        n[sel] = acc; c[sel] = cc
    return n, c


def _check_rest_winding(parts):
    """放平时每片的面都朝外（面法向和「离开床垫中心」的方向同号）；槽壁朝槽里"""
    for key in ('top', 'side', 'bottom', 'label'):
        pt = parts[key]
        n, c = _face_normals(pt.V, pt.F)
        ref = np.c_[np.clip(c[:, 0], -545, 545), np.clip(c[:, 1], 55, 1945), np.full(len(c), 110.0)]
        if key == 'label':
            ref = np.tile([0.0, 1990.0, 117.0], (len(c), 1))
        dots = np.einsum('ij,ij->i', n, c - ref)
        bad = (dots < 0).sum()
        if bad:
            raise RuntimeError(f'{key} 有 {bad} 个面朝里')
    pt = parts['liner']
    n, c = _face_normals(pt.V, pt.F)
    want = np.where(c[:, 1] < HIP, 1.0, -1.0)
    ok = n[:, 1] * want >= -1e-9
    if (~ok).sum():
        raise RuntimeError('槽壁朝向错了')


def _rest():
    global _REST
    if _REST is None:
        _REST = _build_rest()
    return _REST


# ---------------------------------------------------------------- 侧边带下部的重排（缝张开）
class _Remap:
    def __init__(self, field):
        self.field = field
        X = np.asarray(field.xs, dtype=float)
        Z = np.linspace(0.0, Z_COMF, 35)
        Y = np.linspace(0.0, LEN, 801)
        dy = Y[1] - Y[0]
        ym = 0.5 * (Y[:-1] + Y[1:])
        XX, ZZ, YY = np.meshgrid(X, Z, Y, indexing='ij')
        G = np.stack([XX, YY, ZZ], -1).reshape(-1, 3)
        Pp = field.apply(G).reshape(len(X), len(Z), len(Y), 3)
        s = np.linalg.norm(np.diff(Pp, axis=2), axis=3) / dy           # (nx, nz, ny−1)
        s170 = s[:, -1:, :]
        r = 1.0 + (s170 - 1.0) * (Z / Z_COMF)[None, :, None]
        win = np.clip((ym - 550.0) / 100.0, 0, 1) * np.clip((1350.0 - ym) / 100.0, 0, 1)
        e = win[None, None, :] * np.maximum(0.0, s - r)
        m = s - e
        A = np.concatenate([np.zeros(s.shape[:2] + (1,)), np.cumsum(s * dy, axis=2)], axis=2)
        Mc = np.concatenate([np.zeros(s.shape[:2] + (1,)), np.cumsum(m * dy, axis=2)], axis=2)
        DL = np.zeros(A.shape); DR = np.zeros(A.shape)
        for a in range(len(X)):
            for c in range(len(Z)):
                aa = A[a, c]
                sl = Mc[a, c]
                sr = aa[-1] - (Mc[a, c, -1] - Mc[a, c])
                DL[a, c] = np.interp(sl, aa, Y) - Y
                DR[a, c] = np.interp(sr, aa, Y) - Y
        self.X, self.Z, self.Y, self.DL, self.DR = X, Z, Y, DL, DR
        self.gap = None

    def delta(self, P, isR):
        """z < 170 的点沿 y 的重排量（毫米）"""
        x = np.clip(P[:, 0], self.X[0], self.X[-1])
        z = np.clip(P[:, 2], 0.0, Z_COMF)
        y = np.clip(P[:, 1], 0.0, LEN)
        i = np.clip(np.searchsorted(self.X, x) - 1, 0, len(self.X) - 2)
        tx = (x - self.X[i]) / (self.X[i + 1] - self.X[i])
        fz = z / (self.Z[1] - self.Z[0]); k = np.clip(fz.astype(int), 0, len(self.Z) - 2); tz = fz - k
        fy = y / (self.Y[1] - self.Y[0]); j = np.clip(fy.astype(int), 0, len(self.Y) - 2); ty = fy - j
        out = np.zeros(len(P))
        for D, sel in ((self.DL, ~isR), (self.DR, isR)):
            if not sel.any():
                continue
            ii, kk, jj = i[sel], k[sel], j[sel]
            a, c, b_ = tx[sel], tz[sel], ty[sel]
            acc = np.zeros(sel.sum())
            for di, wi in ((0, 1 - a), (1, a)):
                for dk, wk in ((0, 1 - c), (1, c)):
                    for dj, wj in ((0, 1 - b_), (1, b_)):
                        acc += wi * wk * wj * D[ii + di, kk + dk, jj + dj]
            out[sel] = acc
        return out

    def pose(self, P, isR):
        Q = np.array(P, dtype=float, copy=True)
        low = Q[:, 2] < Z_COMF
        if low.any():
            Q[low, 1] += self.delta(Q[low], np.asarray(isR)[low])
        return self.field.apply(Q)


# ---------------------------------------------------------------- 每个姿态
def _godet(rest, remap, side_posed):
    """两侧褶片：缝两边取侧边带上已经搬好的点，中间按缝宽决定褶深"""
    info = rest['side_info']; idx = rest['side_idx']
    b, n, zr, i170 = info['b'], info['n'], info['z'], info['i170']
    field = remap.field
    V, F, uv, R = [], [], [], []
    tcol = np.linspace(0, 1, 4 * N_PLEAT + 1)
    tri = 1.0 - np.abs(2.0 * _frac(N_PLEAT * tcol) - 1.0)
    tri[0] = tri[-1] = 0.0
    for jA in info['A']:
        jB = jA + 1
        sg = info['sgn'][jA]
        apex = len(V)
        V.append(side_posed[idx[i170, jA]]); uv.append((0.0, Z_COMF * MM))
        R.append((b[jA, 0] + n[jA, 0] * R_ROLL, HIP, Z_COMF))
        prev = None
        for i in range(i170 + 1, len(zr)):
            PA, PB = side_posed[idx[i, jA]], side_posed[idx[i, jB]]
            e = PB - PA
            G = float(np.linalg.norm(e))
            W = GODET_W0 * (1.0 - zr[i] / Z_COMF)
            dep = min(PLEAT_MAX, math.sqrt(max(0.0, W * W - G * G)) / 10.0)
            q = np.array([[b[jA, 0] + n[jA, 0] * (R_ROLL), HIP, zr[i]], [b[jA, 0] + n[jA, 0] * (R_ROLL - 10.0), HIP, zr[i]]])
            qq = field.apply(q)
            w = qq[1] - qq[0]
            if G > 1e-9:
                eh = e / G
                w = w - (w @ eh) * eh
            w = w / max(np.linalg.norm(w), 1e-9)
            row = []
            for t, h in zip(tcol, tri):
                row.append(len(V))
                if t == 0.0:
                    V.append(PA)
                elif t == 1.0:
                    V.append(PB)
                else:
                    V.append(PA + t * e + w * dep * h)
                uv.append((t * W * MM * sg, zr[i] * MM))
                R.append((b[jA, 0] + n[jA, 0] * R_ROLL, HIP + (t - 0.5) * W * sg, zr[i]))
            if prev is None:
                for c in range(len(row) - 1):
                    F.append([apex, row[c], row[c + 1]])
            else:
                for c in range(len(row) - 1):
                    F.append([prev[c], row[c], row[c + 1], prev[c + 1]])
            prev = row
    # 面的绕向和侧边带一样（行往下、列沿周长），所以和侧边带一样朝外
    return np.array(V), F, np.array(uv), np.array(R)


def _tube(C, Nr, r, closed, nseg=12):
    """沿折线 C 扫一个圆截面；Nr 是参考的「朝外」方向，避免扭转。开口的两头收成半球（包边的线头塞进缝里）"""
    T = np.zeros_like(C)
    if closed:
        T = np.roll(C, -1, 0) - np.roll(C, 1, 0)
    else:
        T[1:-1] = C[2:] - C[:-2]; T[0] = C[1] - C[0]; T[-1] = C[-1] - C[-2]
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = Nr - np.einsum('ij,ij->i', Nr, T)[:, None] * T
    N /= np.linalg.norm(N, axis=1)[:, None]
    rad = np.full(len(C), float(r))
    if not closed:
        th = np.radians([30.0, 55.0, 75.0])
        hs = [C[0] - T[0] * r * np.sin(t) for t in th[::-1]]
        he = [C[-1] + T[-1] * r * np.sin(t) for t in th]
        C = np.vstack([hs, C, he])
        T = np.vstack([np.repeat(T[:1], 3, 0), T, np.repeat(T[-1:], 3, 0)])
        N = np.vstack([np.repeat(N[:1], 3, 0), N, np.repeat(N[-1:], 3, 0)])
        rad = np.concatenate([r * np.cos(th[::-1]), rad, r * np.cos(th)])
    B = np.cross(T, N)
    a = np.linspace(0, 2 * np.pi, nseg, endpoint=False)
    V = (C[:, None, :] + rad[:, None, None] * (np.cos(a)[None, :, None] * N[:, None, :] + np.sin(a)[None, :, None] * B[:, None, :])).reshape(-1, 3)
    nC = len(C)
    F = []
    for i in range(nC if closed else nC - 1):
        i2 = (i + 1) % nC
        for k in range(nseg):
            k2 = (k + 1) % nseg
            F.append([i * nseg + k, i * nseg + k2, i2 * nseg + k2, i2 * nseg + k])
    if not closed:
        tip = r * (1.0 - np.sin(np.radians(75.0)))
        V = np.vstack([V, C[0] - T[0] * tip, C[-1] + T[-1] * tip])
        c0, c1 = len(V) - 2, len(V) - 1
        for k in range(nseg):
            k2 = (k + 1) % nseg
            F.append([c0, k2, k])
            F.append([c1, (nC - 1) * nseg + k, (nC - 1) * nseg + k2])
    nr = (nC if closed else nC - 1) * nseg
    n, c = _face_normals(V, F[:nr])
    if np.median(np.einsum("ij,ij->i", n, c - np.repeat(C, nseg, 0)[:nr])) < 0:
        raise RuntimeError('包边管朝里')
    return V, F


def _trim(C, N, d):
    """开口的折线两头各剪掉沿线长 d（包边头上的半球正好落在缝边上）"""
    seg = np.linalg.norm(np.diff(C, axis=0), axis=1)
    s = np.concatenate([[0.0], np.cumsum(seg)])
    L = s[-1]
    keep = (s > d) & (s < L - d)
    def at(t):
        i = int(np.clip(np.searchsorted(s, t) - 1, 0, len(s) - 2))
        w = (t - s[i]) / max(seg[i], 1e-9)
        return C[i] * (1 - w) + C[i + 1] * w, N[i] * (1 - w) + N[i + 1] * w
    c0, n0 = at(d); c1, n1 = at(L - d)
    return np.vstack([c0, C[keep], c1]), np.vstack([n0, N[keep], n1])


def _ring_normals(S, Sd, cols, closed):
    """侧边带一圈点 S（按 cols 顺序）与往下一圈 Sd：外法向 = 往下 × 沿圈"""
    P = S[cols]
    if closed:
        Tr = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    else:
        Tr = np.gradient(P, axis=0)
    Td = Sd[cols] - P
    N = np.cross(Td, Tr)
    return P, N / np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]


def _cords(rest, side_posed):
    """三道包边：从这个姿态搬好（翻身时还松弛过）的侧边带点圈直接生成，所以每个姿态都贴在床垫上"""
    info = rest['side_info']; idx = rest['side_idx']
    slit, zr, i170 = info['slit'], info['z'], info['i170']
    i70 = int(np.where(np.abs(zr - Z_ZIP) < 1e-9)[0][0])
    M = len(slit)
    S = lambda i: side_posed[idx[i]]
    keep = np.where(slit != 2)[0]
    parts = []
    # z 220 那道（45° 卷边上，⌀8）、z 170 那道（⌀6）：闭合
    for i, (r, off), ns in ((0, CORD_TOP, 14), (i170, CORD_MID, 12)):
        P, N = _ring_normals(S(i), S(i + 1), keep, True)
        parts.append(_tube(P + N * off, N, r, True, ns))
    # z 70 那道（⌀6）：在两条缝处断开，头上收半球
    r, off = CORD_MID
    j1, j2 = info['A']
    for cols in (np.arange(j1 + 1, j2 + 1), np.concatenate([np.arange(j2 + 1, M), np.arange(0, j1 + 1)])):
        P, N = _ring_normals(S(i70), S(i70 + 1), cols, False)
        C, Nn = _trim(P + N * off, N, r)
        parts.append(_tube(C, Nn, r, False, 12))
    V, F = [], []
    o = 0
    for pv, pf in parts:
        V.append(pv); F.extend([[o + i for i in f] for f in pf]); o += len(pv)
    return np.vstack(V), F


def _edges(F, off=0):
    E = []
    for f in F:
        k = len(f)
        for i in range(k):
            E.append((f[i] + off, f[(i + 1) % k] + off))
    E = np.array(E, dtype=np.int64)
    E = np.sort(E, axis=1)
    return np.unique(E, axis=0)


def _det_field(field, P, h=2.0):
    cols = []
    for k in range(3):
        e = np.zeros(3); e[k] = h
        cols.append((field.apply(P + e) - field.apply(P - e)) / (2 * h))
    return np.linalg.det(np.stack(cols, -1))


def _relax(rest, field, top_posed, side_posed):
    """翻身时远侧床边髋处，变形场把顶面和侧边上段压得太狠（局部行列式到 0 以下，面会翻折）。
    只在那一小块（舒适层以上、压缩比 < 0.65 的地方，边上渐变）做位置的拉普拉斯松弛，把翻折抹成一道软褶。
    z 170 那一圈和它以下（褶片、槽壁、底面）不动，所以和别的布片的接缝不变。"""
    top, side = rest['top'], rest['side']
    info = rest['side_info']; idx = rest['side_idx']
    nt = len(top.V)
    Prest = np.vstack([top.V, side.V])
    det = _det_field(field, Prest)
    m0 = _smoothstep(0.65, 0.2, det)
    ring = np.full(len(side.V), 10 ** 6)
    for i in range(idx.shape[0]):
        ring[idx[i]] = np.minimum(ring[idx[i]], i)
    movable = np.concatenate([np.ones(nt, bool), ring < info['i170']])
    m0 = np.where(movable, m0, 0.0)
    if m0.max() < 1e-3:
        return top_posed, side_posed, 0
    key = ('relax_edges',)
    if key not in rest:
        E = np.vstack([_edges(top.F), _edges(side.F, nt)])
        # 顶面最外一圈（45°）和侧边带第一圈在同一条线上：各连到对面最近的点，松弛时一起动
        seam_t = np.where(np.abs(top.V[:, 2] - (TOP - R_ROLL + R_ROLL * math.cos(math.radians(45)))) < 1e-6)[0]
        seam_s = np.unique(idx[0])
        from_t = seam_s[np.argmin(np.linalg.norm(top.V[seam_t][:, None, :2] - side.V[seam_s][None, :, :2], axis=2), axis=1)]
        from_s = seam_t[np.argmin(np.linalg.norm(side.V[seam_s][:, None, :2] - top.V[seam_t][None, :, :2], axis=2), axis=1)]
        E = np.vstack([E, np.c_[seam_t, from_t + nt], np.c_[from_s, seam_s + nt]])
        rest[key] = E
    E = rest[key]
    nv = len(Prest)
    # 掩码往外渐变一圈
    m = m0.copy()
    for _ in range(10):
        s_ = np.zeros(nv); c_ = np.zeros(nv)
        np.add.at(s_, E[:, 0], m[E[:, 1]]); np.add.at(s_, E[:, 1], m[E[:, 0]])
        np.add.at(c_, E[:, 0], 1); np.add.at(c_, E[:, 1], 1)
        m = np.maximum(m, 0.85 * s_ / np.maximum(c_, 1)) * movable
    act = m > 1e-3
    Ea = E[act[E[:, 0]] | act[E[:, 1]]]
    deg = np.zeros(nv); np.add.at(deg, Ea[:, 0], 1); np.add.at(deg, Ea[:, 1], 1)
    P = np.vstack([top_posed, side_posed])
    lam = 0.5 * m[:, None]
    for _ in range(120):
        acc = np.zeros_like(P)
        np.add.at(acc, Ea[:, 0], P[Ea[:, 1]]); np.add.at(acc, Ea[:, 1], P[Ea[:, 0]])
        avg = acc / np.maximum(deg, 1)[:, None]
        P = np.where(act[:, None], P + lam * (avg - P), P)
    return P[:nt], P[nt:], int(act.sum())


def _convex_pieces(pose):
    """床板和机构的凸块：每块的包围盒与各面的 (面心, 外法向)"""
    out = []
    src = [(b['V'], b['F']) for b in pose['boards']]
    for pt in pose['parts']:
        src += [(pc['V'], pc['F']) for pc in pt['pieces']]
    for V, F in src:
        V = np.asarray(V, dtype=float)
        c0 = V.mean(0)
        cs, ns = [], []
        for f in F:
            p = V[f]; c = p.mean(0)
            nn = np.zeros(3)
            for i in range(len(f)):
                nn += np.cross(p[i] - c, p[(i + 1) % len(f)] - c)
            ln = np.linalg.norm(nn)
            if ln < 1e-9:
                continue
            nn /= ln
            if (c - c0) @ nn < 0:
                nn = -nn
            cs.append(c); ns.append(nn)
        out.append((V.min(0), V.max(0), np.array(cs), np.array(ns)))
    return out


def _pushout(pieces, P, R, up, radius=40.0, clear=0.3):
    """P = 搬好的点，R = 它们放平时的位置。压进床板或机构件里的点沿出来最近的那个面推出去，
    周围 radius 以内（按放平时的距离）跟着推一部分，床垫底面像压在板上一样是一片平滑的面，不是一圈台阶。
    同一个位置的点（几块布的接缝）推的量一样，接缝不开。"""
    corr = np.zeros_like(P)
    best = np.zeros(len(P))
    for lo, hi, cs, ns in pieces:
        m = np.where(np.all((P > lo - 0.5) & (P < hi + 0.5), axis=1))[0]
        if not len(m):
            continue
        Q = P[m]
        D = -((Q[:, None, :] - cs[None]) * ns[None]).sum(2)     # 各面往里的深度
        inside = D.min(1) > 0
        # 只往床垫「上」的方向推出去（朝上的面），不往旁边的板里推
        face_up = (ns[None] * up[m][:, None, :]).sum(2) > 0.3
        Du = np.where(face_up, D, np.inf)
        k = np.argmin(Du, axis=1)
        dep = Du[np.arange(len(m)), k]
        ins = inside & np.isfinite(dep) & (dep < 40.0)
        if not ins.any():
            continue
        mi, di = m[ins], dep[ins] + clear
        upd = di > best[mi]
        mi, di, kk = mi[upd], di[upd], k[ins][upd]
        best[mi] = di
        corr[mi] = ns[kk] * di[:, None]
    hit = np.where(best > 0)[0]
    if not len(hit):
        return P, 0
    # 按放平时的位置往外摊：每个点取周围压进去的点里「量 × 衰减」最大的那个
    cell = radius
    keys = np.floor(R[hit] / cell).astype(np.int64)
    table = {}
    for q, kk in enumerate(map(tuple, keys)):
        table.setdefault(kk, []).append(q)
    allk = np.floor(R / cell).astype(np.int64)
    near = np.zeros(len(P), bool)
    for kk in table:
        lo = np.array(kk) - 1; hi = np.array(kk) + 1
        near |= np.all((allk >= lo) & (allk <= hi), axis=1)
    cand = np.where(near)[0]
    out = np.zeros((len(cand), 3)); mag = np.zeros(len(cand))
    ck = allk[cand]
    for kk, qs in table.items():
        sel = np.where(np.all(np.abs(ck - np.array(kk)) <= 1, axis=1))[0]
        if not len(sel):
            continue
        Rh = R[hit[qs]]; Ch = corr[hit[qs]]; Mh = best[hit[qs]]
        d = np.linalg.norm(R[cand[sel]][:, None, :] - Rh[None], axis=2)
        t = np.clip(1.0 - d / radius, 0, 1); w = t * t * (3 - 2 * t)
        sc = w * Mh[None]
        j = np.argmax(sc, axis=1)
        v = sc[np.arange(len(sel)), j]
        upd = v > mag[sel]
        mag[sel[upd]] = v[upd]
        out[sel[upd]] = Ch[j[upd]] / Mh[j[upd], None] * v[upd, None]
    P = P.copy()
    P[cand] += out
    return P, len(hit)


def _board_tops(pose):
    """每块床板朝上的那个面：(面上的点, 外法向, 面内两个轴, 二维多边形)"""
    out = []
    for bd in pose['boards']:
        V = np.asarray(bd['V'], dtype=float)
        c0 = V.mean(0)
        best = None
        for f in bd['F']:
            p = V[f]; c = p.mean(0)
            nn = np.zeros(3)
            for i in range(len(f)):
                nn += np.cross(p[i] - c, p[(i + 1) % len(f)] - c)
            area = np.linalg.norm(nn)
            if area < 1e-9:
                continue
            nn /= area
            if (c - c0) @ nn < 0:
                nn = -nn
            if best is None or nn[2] > best[1][2]:
                best = (p, nn, c)
        p, nn, c = best
        e1 = p[1] - p[0]; e1 -= (e1 @ nn) * nn; e1 /= np.linalg.norm(e1)
        e2 = np.cross(nn, e1)
        poly = np.c_[(p - c) @ e1, (p - c) @ e2]
        out.append((c, nn, e1, e2, poly))
    return out


def _in_convex(poly, q):
    n = len(poly)
    sg = None
    ok = np.ones(len(q), bool)
    area = 0.5 * np.sum(poly[:, 0] * np.roll(poly[:, 1], -1) - np.roll(poly[:, 0], -1) * poly[:, 1])
    s = 1.0 if area > 0 else -1.0
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        cr = (b[0] - a[0]) * (q[:, 1] - a[1]) - (b[1] - a[1]) * (q[:, 0] - a[0])
        ok &= cr * s >= -1e-6
    return ok


def _settle(tops, P, R, radius=40.0, reach=12.0):
    """变形场在板与板之间渐变，床垫底面有的地方离板面浮起几毫米。底下那一层（放平时 z = 0）
    离某块板的上面 0…reach 以内、而且正在那块板上方的点落到板面上，周围按放平时的距离加权平均地跟着落。"""
    bot = np.where(R[:, 2] < 0.01)[0]          # 只有底面那一层（卷边不压平）
    corr = np.zeros((len(P), 3)); hit = np.zeros(len(P), bool)
    gap = np.full(len(P), np.inf)
    for c, nn, e1, e2, poly in tops:
        Q = P[bot] - c
        h = Q @ nn
        m = (h > 0.05) & (h < reach)
        if not m.any():
            continue
        inside = _in_convex(poly, np.c_[Q[m] @ e1, Q[m] @ e2])
        ii = bot[np.where(m)[0][inside]]
        hh = h[m][inside]
        upd = hh < gap[ii]
        ii, hh = ii[upd], hh[upd]
        gap[ii] = hh
        corr[ii] = -nn * (hh - 0.05)[:, None]
        hit[ii] = True
    hi = np.where(hit)[0]
    if not len(hi):
        return P, 0
    cell = radius
    keys = np.floor(R[hi] / cell).astype(np.int64)
    allk = np.floor(R / cell).astype(np.int64)
    table = {}
    for q, kk in enumerate(map(tuple, keys)):
        table.setdefault(kk, []).append(q)
    acc = np.zeros((len(P), 3)); wsum = np.zeros(len(P)); wmax = np.zeros(len(P))
    for kk, qs in table.items():
        sel = np.where(np.all(np.abs(allk - np.array(kk)) <= 1, axis=1))[0]
        Rh = R[hi[qs]]; Ch = corr[hi[qs]]
        d = np.linalg.norm(R[sel][:, None, :] - Rh[None], axis=2)
        t = np.clip(1.0 - d / radius, 0, 1); w = t * t * (3 - 2 * t)
        acc[sel] += w @ Ch; wsum[sel] += w.sum(1); wmax[sel] = np.maximum(wmax[sel], w.max(1))
    out = np.where(wsum[:, None] > 1e-9, acc / np.maximum(wsum, 1e-9)[:, None] * wmax[:, None], 0.0)
    out[hi] = corr[hi]
    return P + out, len(hi)


# ---------------------------------------------------------------- 建 Blender 物体
def _cover_board_edges(pose, rest, posed, reach=45.0, clear=2.0):
    """2026-12-18 评审：翻身时板条、侧板绕斜线转出床宽（|x| 到 637–646），床垫侧面停在 ±613–630，
    侧面下面露出一排深色板端，像一排牙。真床垫的侧边是软的、跟着压在下面的板走：
    侧边上的点（放平时 |x| ≥ 585、z ≤ 150）离某块板的外沿不到 reach 时，往外挪到那条外沿再外 clear。
    挪的量按 z 往上渐消（z 150 处为 0），顶上的包边与绗缝不动。"""
    from mathutils.kdtree import KDTree
    samp = []
    for bd in pose['boards']:
        V = np.asarray(bd['V'], float)
        for f in bd['F']:
            for i in range(len(f)):
                p0, p1 = V[f[i]], V[f[(i + 1) % len(f)]]
                n = max(1, int(np.linalg.norm(p1 - p0) / 15.0))
                for t in np.linspace(0, 1, n + 1):
                    samp.append(p0 + (p1 - p0) * t)
    samp = np.array(samp)
    samp = samp[np.abs(samp[:, 0]) > 500.0]
    if not len(samp):
        return 0
    kd = KDTree(len(samp))
    for i, q in enumerate(samp):
        kd.insert(q, i)
    kd.balance()
    R = np.asarray(rest['side'].V, float)
    P = posed['side']
    cnt = 0
    for i in np.where((np.abs(R[:, 0]) >= 585.0) & (R[:, 2] <= 150.0))[0]:
        sg = 1.0 if R[i, 0] > 0 else -1.0
        hits = kd.find_range(P[i], reach)
        if not hits:
            continue
        xo = max(sg * samp[h[1]][0] for h in hits if samp[h[1]][0] * sg > 0) if any(samp[h[1]][0] * sg > 0 for h in hits) else None
        if xo is None:
            continue
        need = xo + clear - sg * P[i, 0]
        if need > 0:
            w = float(np.clip((150.0 - R[i, 2]) / 80.0, 0, 1))
            P[i, 0] += sg * need * w
            cnt += 1
    posed['side'] = P
    return cnt


def _mesh_object(name, V_mm, F, mat_idx, mats, collection, uv=None, attrs=None):
    me = bpy.data.meshes.new(name)
    V = np.asarray(V_mm, dtype=np.float64) * MM
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', V.astype(np.float32).ravel())
    sizes = np.array([len(f) for f in F], dtype=np.int32)
    loops = np.concatenate([np.asarray(f, dtype=np.int32) for f in F])
    me.loops.add(len(loops))
    me.loops.foreach_set('vertex_index', loops)
    me.polygons.add(len(F))
    starts = np.concatenate([[0], np.cumsum(sizes)[:-1]]).astype(np.int32)
    me.polygons.foreach_set('loop_start', starts)
    me.polygons.foreach_set('material_index', np.asarray(mat_idx, dtype=np.int32))
    if uv is not None:
        lay = me.uv_layers.new(name='UVMap')
        lay.data.foreach_set('uv', np.asarray(uv, dtype=np.float32)[loops].ravel())
    for nm, (dom, vals) in (attrs or {}).items():
        if vals.ndim == 1:
            at = me.attributes.new(nm, 'FLOAT', 'POINT'); at.data.foreach_set('value', vals.astype(np.float32))
        else:
            at = me.attributes.new(nm, 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', vals.astype(np.float32).ravel())
    me.update(calc_edges=True)
    me.validate(clean_customdata=False)
    for m in mats:
        me.materials.append(m)
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    collection.objects.link(ob)
    return ob


def build(ctx):
    rest = _rest()
    remap = _Remap(ctx.field)
    c = coll(f'床垫·{ctx.key}', ctx.posed)
    mats = [ctx.mats[k] for k in MAT_KEYS]
    Vs, Fs, Ms, UVs, SD, TR, RS = [], [], [], [], [], [], []
    o = 0
    posed = {k: remap.pose(np.asarray(rest[k].V, dtype=float), np.asarray(rest[k].isR, bool))
             for k in ('top', 'side', 'bottom', 'liner', 'label')}
    posed['top'], posed['side'], n_relax = _relax(rest, ctx.field, posed['top'], posed['side'])
    if n_relax:
        print(f'[mattress] {ctx.key}: 髋处压折的一块松弛了 {n_relax} 个点')
    # 压进床板 / 机构件的点推出来（变形场在板与板之间是渐变的，背抬起、翻身时底面会陷进板里几毫米到十几毫米）
    pieces = _convex_pieces(ctx.pose)
    low = ('side', 'bottom', 'liner', 'label')
    Pall = np.vstack([posed[k] for k in low]); Rall = np.vstack([np.asarray(rest[k].V, dtype=float) for k in low])
    sub = np.where(Rall[:, 2] < 60.0)[0]           # 只有底下 60 mm 以内会碰到板
    # 推、落的量按放平时的距离往外摊；髋处横槽两边是两块布，摊的时候不能跨过槽（把右边那块在 y 上挪开）
    isR = np.concatenate([np.asarray(rest[k].isR, bool) for k in low])
    Rk = Rall.copy(); Rk[isR, 1] += 300.0
    Ps, Rs = Pall[sub], Rk[sub]
    lo, hi = Ps.min(0) - 50, Ps.max(0) + 50
    pieces = [pc for pc in pieces if np.all(pc[1] > lo) and np.all(pc[0] < hi)]
    up = ctx.field.apply(Rall[sub] + np.array([0.0, 0.0, 5.0])) - ctx.field.apply(Rall[sub])
    up /= np.maximum(np.linalg.norm(up, axis=1), 1e-9)[:, None]
    Ps, n_settle = _settle(_board_tops(ctx.pose), Ps, Rs)
    if n_settle:
        print(f'[mattress] {ctx.key}: 底面浮在板上的 {n_settle} 个点落到板面')
    n_push = 0
    for _ in range(5):
        Ps, n = _pushout(pieces, Ps, Rs, up)
        n_push = max(n_push, n)
        if n == 0:
            break
    Pall[sub] = Ps
    o2 = 0
    for k in low:
        posed[k] = Pall[o2:o2 + len(rest[k].V)]; o2 += len(rest[k].V)
    if n_push:
        print(f'[mattress] {ctx.key}: 底面陷进床板 / 机构件的 {n_push} 个点推了出来')
    if ctx.key != 'flat':
        n_out = _cover_board_edges(ctx.pose, rest, posed)
        if n_out:
            print(f'[mattress] {ctx.key}: 侧边往外让过转出去的板边 {n_out} 个点')
    side_posed = posed['side']
    for key in ('top', 'side', 'bottom', 'liner', 'label'):
        pt = rest[key]
        Pp = posed[key]
        Vs.append(Pp); Fs.extend([[o + i for i in f] for f in pt.F]); Ms.extend(pt.mat)
        UVs.append(np.asarray(pt.uv)); SD.append(pt.seam); TR.append(pt.tracer); RS.append(np.asarray(pt.V) * MM)
        o += len(Pp)
    gV, gF, guv, gR = _godet(rest, remap, side_posed)
    Vs.append(gV); Fs.extend([[o + i for i in f] for f in gF]); Ms.extend([M_GODET] * len(gF))
    UVs.append(guv); SD.append(np.ones(len(gV))); TR.append(np.zeros(len(gV)))
    RS.append(gR * MM)
    V = np.vstack(Vs)
    ob = _mesh_object(f'床垫外套·{ctx.key}', V, Fs, Ms, mats[:4], c, uv=np.vstack(UVs),
                      attrs={'seamDist': ('POINT', np.concatenate(SD)), 'isTracer': ('POINT', np.concatenate(TR)),
                             'rest': ('POINT', np.vstack(RS))})
    cV, cF = _cords(rest, side_posed)
    ob2 = _mesh_object(f'床垫包边·{ctx.key}', cV, cF, [0] * len(cF), [mats[M_PIPE]], c)
    # 顶面最高处（格子中间鼓起）z 222、顶上那道包边最高 221：床品要放在这之上
    ctx.extra['mattress'] = {'cover': ob, 'piping': ob2, 'top_max_mm': TOP + PUFF}
    return [ob, ob2]
