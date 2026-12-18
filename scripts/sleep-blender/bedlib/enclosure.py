"""外壳下半圈（SPEC §7 §8 §9 §10 §11 §13）：
- 两侧围板 + 床尾围板 + 两个床尾转角：同一个截面（厚 18、高 250，上沿 R8、下沿 R5）沿一条平面路径挤出，整圈一块布；
  两侧从 y −59 起（和床头板底座布带之间留 3 mm 阴影缝，布带由床头板模块建），两侧 y 1150…1400 各有一段可拆的维修段，
  两端各一道 2 mm 竖向阴影缝；外面离上沿 16 mm 一道双针明线（压 0.4 mm 的槽 + 一针一针的线）；里面衬炭灰毛毡；
- 软挂件、磁铁与定位销（围板挂在床架纵梁和床尾横梁上）；
- 起夜灯：围板下沿里面的古铜 U 型槽、琥珀透镜，每侧两盏面光（默认关）；
- 六只床脚下的隔振垫和钢杯；
- 跟着姿态动的：床板分面上材质（板面胶合板、四边炭灰染色、板底炭灰）、小腿板床尾端的挡条、三只触觉换能器（硬件集合）。

坐标同站上（毫米），建网格时由 common.mesh_obj 换成米。静止的件只在 key == 'flat' 时建，挂 ctx.static；其余每个姿态一份。"""
import math
import numpy as np
import bpy
import bmesh
from .common import MM, coll, add_bevel, shade_smooth_by_angle

# ---------------------------------------------------------------- 尺寸（毫米）
X_OUT, X_IN = 600.0, 582.0          # 围板外面、里面
T = X_OUT - X_IN                    # 厚 18
X_C = (X_OUT + X_IN) / 2            # 截面中线 591
Z_TOP, Z_BOT = -50.0, -300.0        # 上沿、下沿
R_TOP, R_BOT = 8.0, 5.0             # 上沿、下沿圆角
Y_START = -59.0                     # 两侧床头端（底座布带前面在 y −62，留 3 mm）
Y_FOOT_IN = 2050.0                  # 床尾围板里面
CORNER = (570.0, 2038.0)            # 转角圆心；外 R30、内 R12
R_CORNER_C = 21.0                   # 截面中线的转角半径
CROWN = 1.8                         # 外面中间略鼓（布绷在海绵上），上下边退 1.8（最外仍是 x 600）
STITCH_Z = (-64.5, -67.5)           # 明线：离上沿 16 mm，两线相隔 3 mm
GROOVE_D, GROOVE_W = 0.55, 0.5      # 明线压出的槽：深、半宽（高斯）
FELT_Z = (-282.0, -72.0)            # 里面毛毡的范围（上下各留布包过来的一段）
SERVICE = (1150.0, 1400.0)          # 维修段（只在 −X 侧有缝，见 _pieces）
GAP = 1.0                           # 维修段两端的缝（原 2，远看读成板缝，改细）
END_R = 0.8                         # 分段端头的圆角（布包过端头）
HEAD_END_R = 2.5                    # 床头端的圆角

NL_SEGS = [(150.0, 940.0), (1023.0, 1900.0)]   # 起夜灯两段（在中间那只脚 y 980 处断开）
FEET_Y = (20.0, 1000.0, 2020.0)
FOOT_X = 558.0
HOUSING_R = 12.0                    # 机构导出的调平脚底盘半径（14 边形，外接 12）


# ---------------------------------------------------------------- 通用小工具
def _rig_matrix(rig):
    """导出的 rigidOf：R 是行主序（frame-rig.ts 第 16 行注释），o 是平移（毫米）→ Blender 4×4（米）。
    注意 common.rigid_matrix 按列主序读，转置了；这里自己写一份。"""
    from mathutils import Matrix
    R, o = rig['R'], rig['o']
    return Matrix(((R[0], R[1], R[2], o[0] * MM), (R[3], R[4], R[5], o[1] * MM), (R[6], R[7], R[8], o[2] * MM), (0, 0, 0, 1)))


def _obj(name, V, F, collection, mats, mat_idx=None, smooth=35.0, uv=None):
    """V 毫米 (n,3)，F 面列表；mats 是材质列表，mat_idx 每个面一个序号"""
    me = bpy.data.meshes.new(name)
    V = np.asarray(V, dtype=np.float64) * MM
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', V.ravel())
    loops = [len(f) for f in F]
    me.loops.add(sum(loops))
    me.polygons.add(len(F))
    me.loops.foreach_set('vertex_index', np.fromiter((i for f in F for i in f), dtype=np.int32))
    starts = np.cumsum([0] + loops[:-1]).astype(np.int32)
    me.polygons.foreach_set('loop_start', starts)
    try:
        me.polygons.foreach_set('loop_total', np.asarray(loops, dtype=np.int32))
    except Exception:
        pass
    me.update(calc_edges=True)
    me.validate(clean_customdata=False)
    for m in mats:
        me.materials.append(m)
    if mat_idx is not None:
        me.polygons.foreach_set('material_index', np.asarray(mat_idx, dtype=np.int32))
    if uv is not None:
        lay = me.uv_layers.new(name='UVMap')
        uvl = np.asarray([uv[i] for f in F for i in f], dtype=np.float32)
        lay.data.foreach_set('uv', uvl.ravel())
    # 法向统一朝外（各件都是闭合的）
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.update()
    ob = bpy.data.objects.new(name, me)
    collection.objects.link(ob)
    if smooth is not None:
        shade_smooth_by_angle(ob, smooth)
    return ob


def _loft(rings, closed=True):
    """rings: (nr, np, 3)，相邻两圈连成四边面；返回 V, F（不封口）"""
    nr, npt, _ = rings.shape
    V = rings.reshape(-1, 3)
    F = []
    for i in range(nr - 1):
        a, b = i * npt, (i + 1) * npt
        for j in range(npt if closed else npt - 1):
            j2 = (j + 1) % npt
            F.append([a + j, a + j2, b + j2, b + j])
    return V, F


def _lathe(prof, n=48, x0=0.0, y0=0.0, a0=0.0):
    """prof: [(r, z)…] 从轴上（r=0）开始、到轴上结束；绕竖轴转一圈。返回 V, F"""
    prof = list(prof)
    th = a0 + np.linspace(0, 2 * np.pi, n, endpoint=False)
    V, F, idx = [], [], []
    for r, z in prof:
        if r <= 1e-9:
            idx.append(len(V))
            V.append((x0, y0, z))
        else:
            idx.append(list(range(len(V), len(V) + n)))
            V.extend((x0 + r * math.cos(t), y0 + r * math.sin(t), z) for t in th)
    for k in range(len(prof) - 1):
        A, B = idx[k], idx[k + 1]
        for j in range(n):
            j2 = (j + 1) % n
            if isinstance(A, int) and isinstance(B, int):
                continue
            if isinstance(A, int):
                F.append([A, B[j2], B[j]])
            elif isinstance(B, int):
                F.append([A[j], A[j2], B])
            else:
                F.append([A[j], A[j2], B[j2], B[j]])
    return V, F


def _arc(cx, cz, r, a0, a1, n):
    t = np.linspace(a0, a1, n + 1)
    return [(cx + r * math.cos(a), cz + r * math.sin(a)) for a in t]


def _box(x0, x1, y0, y1, z0, z1):
    V = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
    return V, F


def _cyl_x(x0, x1, y, z, r, n=24):
    """轴沿 x 的圆柱（两端平）"""
    V, F = _lathe([(0, x0), (r, x0), (r, x1), (0, x1)], n)
    V = [(zz, y + vx, z + vy) for vx, vy, zz in V]
    return V, F


def _cyl_y(y0, y1, x, z, r, n=24):
    V, F = _lathe([(0, y0), (r, y0), (r, y1), (0, y1)], n)
    V = [(x + vx, yy, z + vy) for vx, vy, yy in V]
    return V, F


def _board_matrix(ctx, key, fallback):
    """按这块板放平和当前姿态的顶点直接拟合刚体变换（Kabsch），比导出的 rig 准（rig 在床尾端差约 1 mm）"""
    from mathutils import Matrix
    rest = {b['key']: b for b in ctx.data['poses'][0]['boards']}.get(key)
    cur = {b['key']: b for b in ctx.pose['boards']}.get(key)
    if rest is None or cur is None:
        return _rig_matrix(fallback)
    A, B = np.asarray(rest['V'], float), np.asarray(cur['V'], float)
    ca, cb = A.mean(0), B.mean(0)
    U, _, Vt = np.linalg.svd((A - ca).T @ (B - cb))
    D = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))])
    R = Vt.T @ D @ U.T
    o = cb - R @ ca
    return Matrix(((*R[0], o[0] * MM), (*R[1], o[1] * MM), (*R[2], o[2] * MM), (0, 0, 0, 1)))


class _Acc:
    """把若干小件拼成一个网格，每件一个材质序号"""

    def __init__(self):
        self.V, self.F, self.M = [], [], []

    def add(self, V, F, m=0):
        o = len(self.V)
        self.V.extend(V)
        self.F.extend([[o + i for i in f] for f in F])
        self.M.extend([m] * len(F))


# ---------------------------------------------------------------- 路径（截面中线，平面上）
def _path_parts():
    """返回分段说明与总长。每段 ('line', p0, p1, n) 或 ('arc', c, a0, a1)"""
    cx, cy = CORNER
    segs = [
        ('line', (-X_C, Y_START), (-X_C, cy), (-1.0, 0.0)),
        ('arc', (-cx, cy), math.pi, math.pi / 2),
        ('line', (-cx, cy + R_CORNER_C), (cx, cy + R_CORNER_C), (0.0, 1.0)),
        ('arc', (cx, cy), math.pi / 2, 0.0),
        ('line', (X_C, cy), (X_C, Y_START), (1.0, 0.0)),
    ]
    lens = []
    for s in segs:
        if s[0] == 'line':
            lens.append(math.dist(s[1], s[2]))
        else:
            lens.append(R_CORNER_C * abs(s[3] - s[2]))
    return segs, lens


SEGS, LENS = _path_parts()
CUM = np.concatenate([[0.0], np.cumsum(LENS)])
L_TOTAL = float(CUM[-1])


def path_at(s):
    """s（沿中线的弧长）→ 中线上的点 (x, y)、朝外的水平法向 (nx, ny)、前进方向 (tx, ty)"""
    s = float(np.clip(s, 0, L_TOTAL))
    k = int(np.clip(np.searchsorted(CUM, s, side='right') - 1, 0, len(SEGS) - 1))
    seg, t = SEGS[k], s - CUM[k]
    if seg[0] == 'line':
        p0, p1, n = seg[1], seg[2], seg[3]
        L = LENS[k]
        d = ((p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L)
        return (p0[0] + d[0] * t, p0[1] + d[1] * t), n, d
    c, a0, a1 = seg[1], seg[2], seg[3]
    sg = 1.0 if a1 > a0 else -1.0
    a = a0 + sg * t / R_CORNER_C
    n = (math.cos(a), math.sin(a))
    return (c[0] + R_CORNER_C * n[0], c[1] + R_CORNER_C * n[1]), n, (-sg * n[1], sg * n[0])


def turn_at(s):
    """沿中线走到 s 时一共转过的角度（弧度，两个床尾转角各 π/2）。外面那层布比中线长 u·θ"""
    s = float(np.clip(s, 0, L_TOTAL))
    th = 0.0
    for k, seg in enumerate(SEGS):
        if seg[0] != 'arc':
            continue
        a, b = CUM[k], CUM[k + 1]
        th += (min(s, b) - a) / R_CORNER_C if s > a else 0.0
    return th


def s_of_side_y(y, side):
    """两侧直段上某个 y 对应的弧长；side −1 = −X 侧（起点那侧），+1 = +X 侧"""
    return (y - Y_START) if side < 0 else L_TOTAL - (y - Y_START)


def _ring_s(s0, s1):
    """一段里截面放在哪些弧长上：直段每 150 一圈，转角每 3.75° 一圈"""
    out = [s0, s1]
    for k, seg in enumerate(SEGS):
        a, b = CUM[k], CUM[k + 1]
        lo, hi = max(a, s0), min(b, s1)
        if hi <= lo:
            continue
        if seg[0] == 'arc':
            n = 24
            out.extend(np.linspace(a, b, n + 1))
        else:
            n = max(1, int(math.ceil((hi - lo) / 150.0)))
            out.extend(np.linspace(lo, hi, n + 1))
        out.extend([a, b])
    out = np.array(sorted(x for x in out if s0 - 1e-9 <= x <= s1 + 1e-9))
    keep = [out[0]]
    for x in out[1:]:
        if x - keep[-1] > 0.05:
            keep.append(x)
    keep[-1] = s1
    return np.array(keep)


# ---------------------------------------------------------------- 截面
# 2026-12-17 评审后：上沿从两个 R8 小圆角改成一条软卷边（扁椭圆，往外鼓到 x 600，往里比里面多出约 1.2），
# 卷边和外面之间压一道 1–2 mm 的收口（缝份往里收），卷边下面就有一道细影子，远看读得出「软的上沿」；
# 外面中间比上下边鼓 1.8（原来 0.35），布绷在海绵上的样子，最外仍是 x 600。明线位置不动（SPEC §8），槽深一点、线粗一点。
ROLL_C = (-0.6, Z_TOP - 5.5)        # 卷边椭圆中心（u 从截面中线量、朝外为正；z 绝对）
ROLL_A = (9.6, 5.5)                 # 半轴：u 方向到 x 600，z 方向到上沿 −50
ROLL_A0, ROLL_A1 = -40.0, 198.0     # 卷边从外侧哪个角度起、到里侧哪个角度止（度）
Z_FACE_TOP = Z_TOP - 11.3           # 外面平的那段的最上沿（−61.3），再往上是收口与卷边
Z_IN_TOP = Z_TOP - 11.0             # 里面平的那段的最上沿


def _profile_template():
    """点数固定的截面模板（每个点一个「种类」与参数），_profile(d) 按退进 d 重算位置。
    闭合顺序：外面往上 → 收口 → 卷边（外 → 顶 → 里）→ 里面往下 → 下沿里侧圆角 → 下沿外侧圆角"""
    pts = []
    lo, hi = Z_BOT + R_BOT, Z_FACE_TOP
    zs = list(np.linspace(lo, hi, 26))
    for zc in STITCH_Z:
        zs.extend(zc + np.linspace(-1.5, 1.5, 15))
    zs.extend([-70.5, -73.0, hi - 0.6])
    zs = sorted(set(round(float(z), 4) for z in zs))
    pts += [('out', (z - lo) / (hi - lo)) for z in zs]
    pts += [('crease', k) for k in range(2)]
    pts += [('roll', a) for a in np.linspace(math.radians(ROLL_A0), math.radians(ROLL_A1), 26)]
    pts += [('roll_in', 0)]
    zi = list(np.linspace(Z_IN_TOP, lo, 18))
    for zc in FELT_Z:
        zi.extend(zc + np.linspace(-0.9, 0.9, 7))
    zi = sorted(set(round(float(z), 4) for z in zi if lo < z <= Z_IN_TOP), reverse=True)
    pts += [('in', (z - lo) / (Z_IN_TOP - lo)) for z in zi]
    pts += [('rb_i', a) for a in np.linspace(math.pi, 1.5 * math.pi, 8)]
    pts += [('rb_o', a) for a in np.linspace(1.5 * math.pi, 2 * math.pi, 8)[:-1]]
    return pts


TEMPLATE = _profile_template()


def _groove(z, centers, depth, w):
    g = np.zeros_like(np.asarray(z, dtype=float))
    for c in centers:
        g += depth * np.exp(-((np.asarray(z) - c) / w) ** 2)
    return g


def face_u(z, d=0.0, fade=1.0):
    """外面（含鼓度与明线槽）在高度 z 处的 u"""
    lo, hi = Z_BOT + R_BOT + 0.0, Z_FACE_TOP
    uo_edge, uo_mid = T / 2 - CROWN - d, T / 2 - d
    t = 2 * (np.asarray(z, dtype=float) - lo) / (hi - lo) - 1
    return uo_edge + (uo_mid - uo_edge) * (1 - t * t) - fade * _groove(z, STITCH_Z, GROOVE_D, GROOVE_W)


def _profile(d=0.0):
    """退进 d 的截面：(n,2) 的 (u, z) 与每段（点 i → i+1）的材质序号（0 斜纹 / 1 毛毡）"""
    uo_edge = T / 2 - CROWN - d
    ui = -T / 2 + d
    zb = Z_BOT + d
    rb = R_BOT - d
    fade = max(0.0, 1.0 - d / 0.8)    # 端头圆角上明线、毛毡缝、收口渐渐抹平
    lo = Z_BOT + R_BOT
    au, az = ROLL_A[0] - d, ROLL_A[1] - d
    out = []
    for kind, p in TEMPLATE:
        if kind == 'out':
            z = lo + p * (Z_FACE_TOP - lo)
            out.append((float(face_u(z, d, fade)), z))
        elif kind == 'crease':
            # 外面最上沿 → 收口最深处 → 卷边起点
            a0 = math.radians(ROLL_A0)
            ur, zr = ROLL_C[0] + au * math.cos(a0), ROLL_C[1] + az * math.sin(a0)
            if p == 0:
                out.append((uo_edge - 0.35 * fade - 0.05, Z_FACE_TOP + 0.45))
            else:
                out.append((min(uo_edge, ur) - 0.55 * fade - 0.1, (Z_FACE_TOP + zr) / 2 + 0.25))
        elif kind == 'roll':
            out.append((ROLL_C[0] + au * math.cos(p), ROLL_C[1] + az * math.sin(p)))
        elif kind == 'roll_in':
            out.append((ui - 0.4 * fade - 0.05, Z_IN_TOP + 1.2))
        elif kind == 'in':
            z = lo + p * (Z_IN_TOP - lo)
            u = ui + fade * _groove(z, FELT_Z, 0.3, 0.35)
            out.append((u, z))
        elif kind == 'rb_i':
            out.append((ui + rb + rb * math.cos(p), zb + rb + rb * math.sin(p)))
        elif kind == 'rb_o':
            out.append((uo_edge - rb + rb * math.cos(p), zb + rb + rb * math.sin(p)))
    P = np.array(out)
    n = len(P)
    mat = np.zeros(n, dtype=int)
    for i in range(n):
        a, b = TEMPLATE[i], TEMPLATE[(i + 1) % n]
        if a[0] == 'in' and b[0] == 'in':
            za, zb_ = P[i, 1], P[(i + 1) % n, 1]
            if FELT_Z[0] <= min(za, zb_) and max(za, zb_) <= FELT_Z[1]:
                mat[i] = 1
    return P, mat


def skirt_section(d=0.0):
    """给别的模块（床头板底座布带）抄截面用：(n,2) 的 (o, z)，o = 从外面 x 600 往里量（外面 0、里面 −18）"""
    P, _ = _profile(d)
    return np.stack([P[:, 0] - T / 2, P[:, 1]], axis=1)


def _place(prof, s):
    (px, py), (nx, ny), _ = path_at(s)
    u, z = prof[:, 0], prof[:, 1]
    return np.stack([px + u * nx, py + u * ny, z], axis=1)


def _skirt_piece(s0, s1, r0, r1):
    """一段围板：s0…s1，两端按半径 r0 / r1 收圆、封口。返回 V, F, 面材质, 每点 UV（米：沿路径、沿截面）"""
    rings, ss = [], []
    steps = np.radians([90, 72, 54, 36, 18, 0])
    for ph in steps:                                   # 起端圆角
        P, _ = _profile(r0 * (1 - math.cos(ph)))
        s = s0 + r0 * (1 - math.sin(ph))
        rings.append(_place(P, s)); ss.append(s)
    P0, M = _profile(0.0)
    for s in _ring_s(s0 + r0, s1 - r1)[1:-1]:
        rings.append(_place(P0, s)); ss.append(s)
    for ph in steps[::-1]:                             # 末端圆角
        P, _ = _profile(r1 * (1 - math.cos(ph)))
        s = s1 - r1 * (1 - math.sin(ph))
        rings.append(_place(P, s)); ss.append(s)
    R = np.array(rings)
    V, F = _loft(R)
    nr, npt = R.shape[0], R.shape[1]
    mats = list(M) * (nr - 1)
    # 两端封口（端面那圈已经退进圆角半径，是平的）
    F.append(list(range(npt))[::-1]); mats.append(0)
    last = (nr - 1) * npt
    F.append(list(range(last, last + npt))); mats.append(0)
    # UV 用米：u = 这一点所在那层布沿路径的长度（外面在转角处比中线长 u·θ，斜纹过 R30 转角时不被压扁），
    # v = 沿截面从外面下沿往上量的长度（外面上 v ≈ 离下沿的高度）；u 加 0.5 m 免得出现 (0, 0)（fabrics.uvco 把 0 当成没有 UV）
    seg = np.linalg.norm(np.diff(np.vstack([P0, P0[:1]]), axis=0), axis=1)
    pv = np.concatenate([[0.0], np.cumsum(seg)[:-1]]) * MM
    th = [turn_at(x) for x in ss]
    uv = [((ss[i] + P0[j, 0] * th[i]) * MM + 0.5, pv[j]) for i in range(nr) for j in range(npt)]
    return list(map(tuple, V)), F, mats, uv


def _stitches(s0, s1):
    """双针明线：沿外面槽底一针一针（周期 3.5、占空 65%）。线比原来粗一档（约 1 mm 高），远看连成一道线"""
    per, dash = 3.5, 2.3
    centers = np.arange(s0 + 7.0, s1 - 7.0, per)
    if len(centers) == 0:
        return [], []
    nl, nc = 5, 6
    tl = np.linspace(-0.5, 0.5, nl)
    taper = np.array([0.15, 0.85, 1.0, 0.85, 0.15])
    sink = np.array([0.15, 0.0, 0.0, 0.0, 0.15])
    th = np.linspace(0, 2 * np.pi, nc, endpoint=False)
    a_n, a_z = 0.26, 0.48
    allV, allF = [], []
    base = 0
    for zc in STITCH_Z:
        u_surf = float(face_u(zc))
        uc = u_surf - 0.02
        for c in centers:
            for i, tt in enumerate(tl):
                s = c + tt * dash
                (px, py), (nx, ny), _ = path_at(s)
                r = taper[i]
                for a in th:
                    u = uc - sink[i] + a_n * r * math.cos(a)
                    z = zc + a_z * r * math.sin(a)
                    allV.append((px + u * nx, py + u * ny, z))
            o = base
            for i in range(nl - 1):
                for j in range(nc):
                    j2 = (j + 1) % nc
                    allF.append([o + i * nc + j, o + i * nc + j2, o + (i + 1) * nc + j2, o + (i + 1) * nc + j])
            allF.append([o + j for j in range(nc)][::-1])
            allF.append([o + (nl - 1) * nc + j for j in range(nc)])
            base += nl * nc
    return allV, allF


def _pieces():
    """围板分成三段：−X 前段 · −X 维修段 · 床尾一圈连着整条 +X 侧（2026-12-17：维修缝只留在 −X 一侧，
    白天主图看的 +X 侧是一整块布；+X 侧不再分段，SPEC §8 的「+X 同样分段、螺丝固定」待作者确认）"""
    a, b = SERVICE
    g = GAP / 2
    sA = s_of_side_y(a - g, -1)
    sA2 = s_of_side_y(a + g, -1)
    sB = s_of_side_y(b - g, -1)
    sB2 = s_of_side_y(b + g, -1)
    return [
        (0.0, sA, HEAD_END_R, END_R, '−X 前段'),
        (sA2, sB, END_R, END_R, '−X 维修段'),
        (sB2, L_TOTAL, END_R, HEAD_END_R, '床尾与+X 一圈'),
    ]


def build_skirt(ctx, c):
    mats = [ctx.mats['twill_oat'], ctx.mats['felt']]
    obs = []
    stV, stF = [], []
    for s0, s1, r0, r1, nm in _pieces():
        V, F, M, uv = _skirt_piece(s0, s1, r0, r1)
        ob = _obj(f'围板·{nm}', V, F, c, mats, M, smooth=60.0, uv=uv)
        obs.append(ob)
        sv, sf = _stitches(s0, s1)
        o = len(stV)
        stV.extend(sv)
        stF.extend([[o + i for i in f] for f in sf])
    _obj('围板·明线', stV, stF, c, [ctx.mats['twill_taupe']], smooth=80.0)
    return obs


# ---------------------------------------------------------------- 挂件
def build_mounts(ctx, c):
    acc = _Acc()   # 0 橡胶 1 镀锌 2 镀铬 3 钢
    rail_out, rail_in, zc = 578.0, 538.0, -155.0
    for side in (-1, 1):
        ys = [300.0, 800.0, 1620.0, 1880.0]
        for y in ys:
            V, F = _cyl_x(rail_out, X_IN - 0.02, y, zc, 10.0, 28)
            acc.add([(side * v[0], v[1], v[2]) for v in V], F, 0)
            # 纵梁里面的 M5 台阶螺钉头（扁圆头，带垫圈）
            V, F = _lathe([(0, 0), (8.0, 0), (8.0, 1.0), (0, 1.0)], 24)
            acc.add([(side * (rail_in - 1.0 + vz), y + vx, zc + vy) for vx, vy, vz in [(v[0], v[1], v[2]) for v in V]], F, 1)
            V, F = _lathe([(0, 0), (4.6, 0), (4.6, 1.2), (3.8, 2.6), (0, 2.9)], 20)
            acc.add([(side * (rail_in - 1.0 - vz), y + vx, zc + vy) for vx, vy, vz in V], F, 1)
        if side < 0:
            # −X 维修段：四颗钕磁铁（钢杯磁铁，贴在纵梁外面，对着围板里面的铁片）+ 两颗定位销
            for y in (1185.0, 1365.0):
                for z in (-145.0, -165.0):
                    V, F = _cyl_x(rail_out, rail_out + 3.2, y, z, 6.0, 24)
                    acc.add([(-v[0], v[1], v[2]) for v in V], F, 2)
                    V, F = _cyl_x(X_IN - 0.6, X_IN, y, z, 7.0, 24)
                    acc.add([(-v[0], v[1], v[2]) for v in V], F, 3)
            for y in (1235.0, 1315.0):
                V, F = _cyl_x(rail_out - 6.0, X_IN, y, zc, 2.5, 16)          # 销（插进纵梁上的孔）
                acc.add([(-v[0], v[1], v[2]) for v in V], F, 3)
                V, F = _cyl_x(rail_out, rail_out + 0.8, y, zc, 4.2, 20)       # 孔口的尼龙衬套
                acc.add([(-v[0], v[1], v[2]) for v in V], F, 0)
    # 床尾横梁（外面 y 2040）→ 围板里面 y 2050：钢垫柱 6 + 橡胶 4
    for x in (-300.0, 300.0):
        V, F = _cyl_y(2040.0, 2046.0, x, -155.0, 8.0, 24)
        acc.add(V, F, 3)
        V, F = _cyl_y(2046.0, Y_FOOT_IN - 0.02, x, -155.0, 10.0, 28)
        acc.add(V, F, 0)
    ob = _obj('围板·软挂件与磁铁', acc.V, acc.F, c,
              [ctx.mats['rubber_iso'], ctx.mats['zinc'], ctx.mats['chrome'], ctx.mats['steel']], acc.M, smooth=45.0)
    add_bevel(ob, 0.4, segments=2, angle_deg=40)
    return ob


# ---------------------------------------------------------------- 起夜灯
def _channel_segments(side):
    """起夜灯槽按围板分段断开：只有 −X 侧有维修段的缝"""
    a, b = SERVICE
    g = GAP / 2
    segs = []
    for y0, y1 in NL_SEGS:
        cuts = [y0]
        for gc in ((a, b) if side < 0 else ()):
            if y0 < gc < y1:
                cuts += [gc - g - 0.5, gc + g + 0.5]
        cuts.append(y1)
        segs += [(cuts[i], cuts[i + 1]) for i in range(0, len(cuts), 2)]
    return segs


def build_night_light(ctx, c):
    acc = _Acc()       # 0 古铜 1 琥珀透镜 2 炭灰（灯板）
    for side in (-1, 1):
        for y0, y1 in _channel_segments(side):
            # U 型槽：x 570…582、z −300…−288，壁厚 1，开口朝下
            sec = [(582, -300), (582, -288), (570, -288), (570, -300), (571, -300), (571, -289), (581, -289), (581, -300)]
            ring0 = [(side * x, y0 + 1.0, z) for x, z in sec]
            ring1 = [(side * x, y1 - 1.0, z) for x, z in sec]
            V, F = _loft(np.array([ring0, ring1], dtype=float))
            n = len(sec)
            F.append(list(range(n))[::-1])
            F.append(list(range(n, 2 * n)))
            acc.add(list(map(tuple, V)), F, 0)
            # 两端的封板
            for ya, yb in ((y0, y0 + 1.2), (y1 - 1.2, y1)):
                V, F = _box(570.0, 582.0, ya, yb, -300.0, -288.0)
                acc.add([(side * v[0], v[1], v[2]) for v in V], F, 0)
            # 灯板（炭灰）与磨砂透镜：退进槽里 6 mm，透镜下面略鼓
            V, F = _box(571.2, 580.8, y0 + 1.2, y1 - 1.2, -290.0, -289.0)
            acc.add([(side * v[0], v[1], v[2]) for v in V], F, 2)
            sec = [(571.3, -290.0), (571.3, -293.6), (572.6, -294.3), (576.0, -294.6), (579.4, -294.3), (580.7, -293.6), (580.7, -290.0)]
            ring0 = [(side * x, y0 + 1.2, z) for x, z in sec]
            ring1 = [(side * x, y1 - 1.2, z) for x, z in sec]
            V, F = _loft(np.array([ring0, ring1], dtype=float))
            n = len(sec)
            F.append(list(range(n))[::-1])
            F.append(list(range(n, 2 * n)))
            acc.add(list(map(tuple, V)), F, 1)
    ob = _obj('起夜灯·槽与透镜', acc.V, acc.F, c, [ctx.mats['bronze'], ctx.mats['amber'], ctx.mats['charcoal']], acc.M, smooth=40.0)
    add_bevel(ob, 0.3, segments=2, angle_deg=40)
    # 每段两盏面光，朝下，默认关（hide_render）；夜景里把 hide_render 关掉、amber 发光强度调到 2。
    # 2026-12-17 评审：原来一盏 0.79 × 0.01、spread 70°、1800 K，地上的光斑上沿是一道硬边、发红像霓虹。
    # 改成 2200 K：一盏窄条 spread 120°（主光），一盏宽一点、很弱的 spread 170°（把光斑的边抹开，往外 200–300 mm 慢慢暗下去）
    lc = coll('起夜灯·灯光', c)
    for side in (-1, 1):
        for k, (y0, y1) in enumerate(NL_SEGS):
            for nm, sy, spread, e, z in (('', 0.01, 120, 1.6, -0.299), ('·柔光', 0.024, 170, 0.7, -0.2985)):
                L = bpy.data.lights.new(f'起夜灯·{"−X" if side < 0 else "+X"}·{k + 1}{nm}', 'AREA')
                L.shape = 'RECTANGLE'
                L.size = (y1 - y0) * MM
                L.size_y = sy
                L.energy = e
                L.spread = math.radians(spread)
                try:
                    L.use_temperature = True
                    L.temperature = 2200
                except Exception:
                    L.color = (1.0, 0.56, 0.24)
                L.use_shadow = True
                o = bpy.data.objects.new(L.name, L)
                lc.objects.link(o)
                o.location = (side * 0.576, (y0 + y1) / 2 * MM, z)
                o.rotation_euler = (0.0, 0.0, math.pi / 2)   # 面光默认朝 −Z；长边转到沿 y
                o.hide_render = True
                o.hide_viewport = True
                try:
                    o.visible_camera = False      # 低机位时不让面光本身被看到（只看到地上的光）
                except Exception:
                    pass
                o['夜景打开'] = 'hide_render = False；材质 amber 的 Emission Strength = 2'
    return ob


# ---------------------------------------------------------------- 床脚隔振垫
def _rrect(hx, hy, r, n=6):
    """以原点为中心、半宽 hx、半深 hy、圆角 r 的圆角矩形（逆时针）"""
    pts = []
    for cx, cy, a0 in ((hx - r, hy - r, 0.0), (-hx + r, hy - r, 0.5 * math.pi), (-hx + r, -hy + r, math.pi), (hx - r, -hy + r, 1.5 * math.pi)):
        for t in np.linspace(a0, a0 + 0.5 * math.pi, n):
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts


def _ring_solid(levels, cx, cy):
    """levels: [(半宽, 圆角, z)…] 沿截面走一圈（外面往上、再从里面往下），首尾相连成一个闭合的方环"""
    rings = []
    for h, r, z in levels:
        rings.append([(cx + x, cy + y, z) for x, y in _rrect(h, h, r)])
    R = np.array(rings, dtype=float)
    nr, npt, _ = R.shape
    V = R.reshape(-1, 3)
    F = []
    for i in range(nr):
        a, b = i * npt, ((i + 1) % nr) * npt
        for j in range(npt):
            j2 = (j + 1) % npt
            F.append([a + j, a + j2, b + j2, b + j])
    return list(map(tuple, V)), F


def build_isolators(ctx, c):
    """隔振垫与钢杯（杯子改成黑色粉末喷涂：2026-12-17 评审，亮银的杯沿读成办公桌五金），
    另在方管脚底套一圈 10 mm 高的香槟古铜方箍（脚读成有意做的家具脚，而不是管子）"""
    acc = _Acc()   # 0 橡胶 1 黑钢 2 古铜
    rr = HOUSING_R + 0.7      # 垫子顶面的凹坑，调平脚底盘坐在里面
    pad = [(0, -398.95), (32.5, -398.95), (34.4, -398.5), (35.1, -397.2), (35.35, -393.0), (35.1, -389.0), (34.3, -387.6),
           (33.0, -387.0), (rr + 1.6, -387.0), (rr + 0.4, -387.5), (rr, -388.6), (rr, -389.6), (rr - 0.6, -390.0), (0, -390.0)]
    cup = [(0, -399.95), (35.6, -399.95), (36.4, -399.7), (36.7, -399.0), (36.7, -396.6), (36.45, -395.95), (35.9, -395.75),
           (35.55, -396.1), (35.45, -398.9), (35.4, -398.98), (0, -398.98)]
    # 方箍：管子 40 × 40（外面 R1），箍厚 1.1、高 10，上口一道 0.4 的倒角
    ferrule = [(21.1, 1.6, -372.0), (21.1, 1.6, -362.4), (20.7, 1.3, -362.0), (20.02, 1.0, -362.0), (20.02, 1.0, -372.0)]
    for sx in (-1, 1):
        for y in FEET_Y:
            V, F = _lathe(pad, 56, sx * FOOT_X, y)
            acc.add(V, F, 0)
            V, F = _lathe(cup, 56, sx * FOOT_X, y)
            acc.add(V, F, 1)
            V, F = _ring_solid(ferrule, sx * FOOT_X, y)
            acc.add(V, F, 2)
    ob = _obj('床脚·隔振垫与钢杯', acc.V, acc.F, c, [ctx.mats['rubber_iso'], ctx.mats['powder'], ctx.mats['bronze']], acc.M, smooth=50.0)
    return ob


# ---------------------------------------------------------------- 防尘底布、床尾回边
def _nonwoven(ctx, key, name, base, rough=1.0, sheen=0.15):
    """无纺布 / 毛毡：借 fabrics 的毛毡做法换个颜色；fabrics 改了接口时退成一块哑光面"""
    if key in ctx.mats:
        return ctx.mats[key]
    try:
        from .fabrics import _felt
        m = _felt(name, base, rough, sheen)
    except Exception:
        from .materials import plastic
        m = plastic(name, base, rough, bump=0.08, bump_scale=2500.0)
    ctx.mats[key] = m
    return m


DUST_Z = -286.0          # 防尘底布：在起夜灯槽（顶 −288）上面一点，钉在围板胶合板里面的下沿
DUST_X = 581.0           # 离围板里面 1 mm
DUST_Y = (-58.0, 2049.0)
LEG_CUT = 535.5          # 床脚、床头板支架处剪开（脚 538…578，支架 540…576，各让 2.5）
LEG_CUT_Y = [(DUST_Y[0], 42.5), (977.5, 1022.5), (1997.5, DUST_Y[1])]


def build_dust_cover(ctx, c):
    """围板圈里面的炭灰防尘无纺布（2026-12-17 评审）：从围板下面那 100 mm 空隙往里看、背板抬起往下看，
    看到的是一块深色的布而不是地面和床脚；床头板的灯照不到地上。六只脚和床头板两个支架的地方剪开。
    中间自重下垂约 7 mm；四边每 75 mm 一个钉，钉与钉之间布略微下垂（扇形）"""
    xs = sorted(set([round(float(v), 3) for v in np.linspace(-DUST_X, DUST_X, 40)] + [-LEG_CUT, LEG_CUT]))
    ys = [round(float(v), 3) for v in np.linspace(DUST_Y[0], DUST_Y[1], 70)]
    for a, b in LEG_CUT_Y:
        ys += [a, b]
    ys = sorted(set(v for v in ys if DUST_Y[0] <= v <= DUST_Y[1]))
    nx, ny = len(xs), len(ys)
    L = DUST_Y[1] - DUST_Y[0]

    def z_at(x, y):
        sag = 7.0 * (1 - (x / DUST_X) ** 2) * math.sin(math.pi * (y - DUST_Y[0]) / L) ** 0.8
        e = min(DUST_X - abs(x), y - DUST_Y[0], DUST_Y[1] - y)
        along = y if (DUST_X - abs(x)) < min(y - DUST_Y[0], DUST_Y[1] - y) else x
        scal = 0.9 * max(0.0, 1 - e / 35.0) * 0.5 * (1 - math.cos(2 * math.pi * along / 75.0))
        return DUST_Z - sag - scal

    def cut(x, y):
        return abs(x) > LEG_CUT + 1e-6 and any(a - 1e-6 <= y <= b + 1e-6 for a, b in LEG_CUT_Y)

    idx = {}
    V, F = [], []
    for j in range(ny - 1):
        for i in range(nx - 1):
            cxm, cym = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
            if cut(cxm, cym):
                continue
            q = []
            for ii, jj in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                k = (ii, jj)
                if k not in idx:
                    idx[k] = len(V)
                    V.append((xs[ii], ys[jj], z_at(xs[ii], ys[jj])))
                q.append(idx[k])
            F.append(q)
    me_ob = _obj('底布·防尘无纺布', V, F, c, [_nonwoven(ctx, 'dustcover', '炭灰无纺布', (0.02, 0.019, 0.018))], smooth=60.0)
    sol = me_ob.modifiers.new('厚度', 'SOLIDIFY')
    sol.thickness = 0.8 * MM
    sol.offset = 0.0
    return me_ob


LIP_Z = (-58.0, -51.0)   # 床尾回边：顶在围板上沿 −50 以下 1 mm（SPEC §19：围板顶面最高点 ≤ −50）
LIP_Y0 = 1996.0          # 往里伸到 y 1996：盖住小腿板床尾端（2000）和挡条下面；小腿板最远滑到 2028，板底 ≥ −25，离回边 ≥ 24
LIP_NOTCH = (519.0, 557.0)   # 床尾滚轮和导轨（x 523…553，滚轮架 529…547）的地方让开


def _lip_plan_corner():
    """+X 转角那段回边的平面轮廓（逆时针）：前沿 y 1996，右边沿两侧围板里面（伸进去 2 mm），绕 R12 内圆（半径放大到 14），
    后边沿床尾围板里面（伸进去 2 mm）回到滚轮让开的地方"""
    r0, x0 = 3.0, LIP_NOTCH[1]
    cx, cy = CORNER
    xo = X_IN + 2.0
    P = [(x0 + r0 - r0 * math.cos(t), LIP_Y0 + r0 - r0 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 5)]
    P += [(xo, LIP_Y0), (xo, cy)]
    P += [(cx + (xo - cx) * math.cos(t), cy + (xo - cx) * math.sin(t)) for t in np.linspace(0, math.pi / 2, 9)[1:]]
    P += [(x0, Y_FOOT_IN + 2.0)]
    return P


def _lip_plan_mid():
    r0, x1 = 3.0, LIP_NOTCH[0]
    P = [(-x1 + r0 - r0 * math.cos(t), LIP_Y0 + r0 - r0 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 5)]
    P += [(x1 - r0 + r0 * math.sin(t), LIP_Y0 + r0 - r0 * math.cos(t)) for t in np.linspace(0, math.pi / 2, 5)]
    P += [(x1, Y_FOOT_IN + 2.0), (-x1, Y_FOOT_IN + 2.0)]
    return P


def build_foot_lip(ctx, c):
    """床尾那道 50 mm 缝的收口（2026-12-17 评审）：不把床尾围板往里挪（小腿板、挡条最远到 2040，围板里面 2050 已经是极限），
    而是在床尾围板里面的上沿往里折一条软包回边，顶面炭灰毛毡，从上往下看就是深色线的一部分，看不到底下的机构和地面。
    在两只床尾滚轮和导轨的地方让开。三段：中间一段 + 两个转角各一段"""
    acc = _Acc()
    corner = _lip_plan_corner()
    for P in (_lip_plan_mid(), corner, [(-x, y) for x, y in corner][::-1]):
        n = len(P)
        V = [(x, y, LIP_Z[0]) for x, y in P] + [(x, y, LIP_Z[1]) for x, y in P]
        F = [list(range(n))[::-1], list(range(n, 2 * n))]
        F += [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        acc.add(V, F, 0)
    ob = _obj('围板·床尾回边', acc.V, acc.F, c, [ctx.mats['felt']], acc.M, smooth=40.0)
    add_bevel(ob, 2.6, segments=3, angle_deg=40)
    return ob


# ---------------------------------------------------------------- 跟着姿态动的
def assign_board_materials(ctx):
    """床板：板面胶合板、四边炭灰染色板边、板底炭灰（逐面上材质，几何不动）。
    导出的板件除了板面以外的面是反着绕的（法向朝里），先统一成朝外，免得倒角修改器的加硬法向和平滑出错。"""
    ply, edge, under = ctx.mats['ply'], ctx.mats['board_edge'], ctx.mats['charcoal']
    for ob in ctx.posed.all_objects:
        if ob.type != 'MESH' or not ob.name.startswith('床板·'):
            continue
        me = ob.data
        if not len(me.polygons):
            continue
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.materials.clear()
        for m in (ply, edge, under):
            me.materials.append(m)
        polys = me.polygons
        big = sorted(polys, key=lambda p: -p.area)[:2]
        nt = np.array(max(big, key=lambda p: p.normal[2]).normal)
        idx = []
        for p in polys:
            d = float(np.dot(np.array(p.normal), nt))
            idx.append(0 if d > 0.9 else (2 if d < -0.9 else 1))
        polys.foreach_set('material_index', idx)
        for m in ob.modifiers:
            if m.type == 'BEVEL':
                m.material = -1
        me.update()


def build_retainer(ctx, c):
    """小腿板床尾端的挡条：12 mm 铝芯包 1 mm 毛毡，y 2000…2012、z −25…40，跟着小腿板。
    2026-12-17 评审：毛毡从炭灰改灰褐（真正近黑的只留那道 50 mm 深色线）；三颗螺钉从朝外的面挪到下面——
    铝芯做成 L 形，下面一条翼板贴在小腿板板底（y 1983…2001），三颗黑色沉头螺钉从下往上拧进板里，站着看不见。
    翼板在两只床尾滚轮架（x 529…547）里面截止"""
    acc = _Acc()   # 0 毛毡 1 黑阳极铝 2 黑螺钉
    w, x1 = 12.0, 585.0
    sec = []
    for x, z in _arc(2006.0, 34.0, 6.0, 0, math.pi, 10):     # 顶上半圆（这里 x 存 y，z 存 z）
        sec.append((x, z))
    sec += [(2000.0, -21.5), (2000.6, -24.4), (2003.0, -25.0), (2009.0, -25.0), (2011.4, -24.4), (2012.0, -21.5)]
    yz = np.array(sec)
    rings = []
    for x, sc in ((-x1, 0.0), (-x1 + 1.5, 0.6), (-x1 + 4.5, 0.9), (-x1 + 9.0, 1.0), (x1 - 9.0, 1.0), (x1 - 4.5, 0.9), (x1 - 1.5, 0.6), (x1, 0.0)):
        cy = 2006.0
        cz = (-25.0 + 40.0) / 2
        ys = cy + (yz[:, 0] - cy) * (0.55 + 0.45 * sc)
        zs = cz + (yz[:, 1] - cz) * (0.93 + 0.07 * sc)
        rings.append(np.stack([np.full(len(yz), x), ys, zs], axis=1))
    V, F = _loft(np.array(rings))
    n = len(yz)
    F.append(list(range(n))[::-1])
    last = (len(rings) - 1) * n
    F.append(list(range(last, last + n)))
    acc.add(list(map(tuple, V)), F, 0)
    # L 形铝芯的翼板：贴在板底（z −25），厚 2.4，两端圆头
    xf = 520.0
    P = _rrect(xf, 9.0, 4.0)
    nP = len(P)
    V = [(x, 1992.0 + y, -27.4) for x, y in P] + [(x, 1992.0 + y, -25.02) for x, y in P]
    F = [list(range(nP))[::-1], list(range(nP, 2 * nP))] + [[i, (i + 1) % nP, nP + (i + 1) % nP, nP + i] for i in range(nP)]
    acc.add(V, F, 1)
    # 三颗 M4 沉头螺钉，从下往上（钉头齐翼板下面，略凸 0.1），内六角
    for x in (-380.0, 0.0, 380.0):
        V, F = _lathe([(0, -27.5), (3.6, -27.5), (3.6, -27.3), (2.0, -26.4), (0, -26.4)], 20, x, 1992.0)
        acc.add(V, F, 2)
    ob = _obj(f'挡条·{ctx.key}', acc.V, acc.F, c,
              [_nonwoven(ctx, 'felt_taupe', '灰褐毛毡', (0.19, 0.15, 0.11), 1.0, 0.35), ctx.mats['alu_dark'], ctx.mats['charcoal']],
              acc.M, smooth=45.0)
    ob.matrix_world = _board_matrix(ctx, 'leg', ctx.pose['bodies']['leg'])
    return ob


# ---------------------------------------------------------------- 背板下面的底布与管口堵头
UNDER_Z = -157.6         # 底布贴在托架最低处（立柱底 −155，堵头 −157）下面
UNDER_X = 451.0          # 托架纵管外面 x 448，让 3
UNDER_Y = (33.0, 760.0)  # 床头端那根立柱前面 40，往后到 760（髋处不动的圆弧槽板从 761 起）
HEAD_FLAP_LOW = -118.0   # 床头端那片布：在 |x| < 394 那段只到 −118（上面是 T、Pp 板底的圆弧槽板，y 24 起）
HEAD_FLAP_X = 394.0


def build_back_undercover(ctx, c):
    """背板抬起以后，托架（方管）从背板床头端下面伸出来、管口是光的（2026-12-17 评审）：
    托架下面钉一块炭灰无纺布，两侧和床头端各折上去一片（两侧钉在纵管外面到 −48，床头端在立柱前面），
    像市面上电动床背板下面的防尘布；立柱顶的方口加黑色塑料堵头。跟着背板托架（body B）动；剖视图里和围板一起藏。
    放平时这块布在床架床头横梁（y 0…25）后面、不动的圆弧槽板（y 761 起）前面，三个姿态都建。"""
    acc = _Acc()   # 0 无纺布 1 塑料堵头
    # 底面 + 两侧：截面沿 x 走一遍，沿 y 放样
    sec = [(-UNDER_X, -48.0), (-UNDER_X, -100.0), (-UNDER_X, -153.0), (-UNDER_X + 1.2, -156.5), (-UNDER_X + 4.5, UNDER_Z)]
    sec += [(x, UNDER_Z) for x in np.linspace(-UNDER_X + 30, UNDER_X - 30, 13)]
    sec += [(UNDER_X - 4.5, UNDER_Z), (UNDER_X - 1.2, -156.5), (UNDER_X, -153.0), (UNDER_X, -100.0), (UNDER_X, -48.0)]
    ys = np.linspace(UNDER_Y[0], UNDER_Y[1], 26)
    rings = []
    for y in ys:
        t = (y - UNDER_Y[0]) / (UNDER_Y[1] - UNDER_Y[0])
        ring = []
        for x, z in sec:
            sag = 0.0
            if z <= UNDER_Z + 0.01:
                # 横管（y 40…70、165…195）之间、离两边越远越垂，最多约 3 mm
                sag = 3.0 * (1 - (x / UNDER_X) ** 2) * (0.6 + 0.4 * math.sin(math.pi * t))
            ring.append((x, y, z - sag))
        rings.append(ring)
    V, F = _loft(np.array(rings), closed=False)
    acc.add(list(map(tuple, V)), F, 0)
    # 床头端那片：沿 x，从底面往上；中间一段只到 −118
    yh = UNDER_Y[0]
    top = [(-UNDER_X, -48.0), (-HEAD_FLAP_X, -48.0), (-HEAD_FLAP_X + 4, HEAD_FLAP_LOW), (HEAD_FLAP_X - 4, HEAD_FLAP_LOW),
           (HEAD_FLAP_X, -48.0), (UNDER_X, -48.0)]
    xs = [p[0] for p in top]
    Vh = [(x, yh, z) for x, z in top] + [(x, yh, UNDER_Z - 0.3) for x in xs]
    nt = len(top)
    Fh = [[i, i + 1, nt + i + 1, nt + i] for i in range(nt - 1)]
    acc.add(Vh, Fh, 0)
    # 立柱顶的堵头（立柱 x 420…448；y 40…70、165…195、790…850；顶 z −45）：凸 2、四边 R1
    for sx in (-1, 1):
        for y0, y1 in ((40.0, 70.0), (165.0, 195.0), (790.0, 850.0)):
            cx, cy = sx * 434.0, (y0 + y1) / 2
            P = _rrect(14.0, (y1 - y0) / 2, 1.2)
            P2 = _rrect(13.4, (y1 - y0) / 2 - 0.6, 1.0)
            nP = len(P)
            V = [(cx + x, cy + y, -45.0) for x, y in P] + [(cx + x, cy + y, -43.6) for x, y in P] + [(cx + x, cy + y, -43.0) for x, y in P2]
            F = [list(range(nP))[::-1], list(range(2 * nP, 3 * nP))]
            F += [[i, (i + 1) % nP, nP + (i + 1) % nP, nP + i] for i in range(nP)]
            F += [[nP + i, nP + (i + 1) % nP, 2 * nP + (i + 1) % nP, 2 * nP + i] for i in range(nP)]
            acc.add(V, F, 1)
    ob = _obj(f'背板底布·{ctx.key}', acc.V, acc.F, c,
              [_nonwoven(ctx, 'dustcover', '炭灰无纺布', (0.02, 0.019, 0.018)), ctx.mats['rubber']], acc.M, smooth=50.0)
    ob.matrix_world = _board_matrix(ctx, 'B', ctx.pose['bodies']['B'])
    return ob


def _puck(cx, cy, d, h):
    """一只触觉换能器（静止坐标）：EPDM 垫片 1.5 · 四耳法兰 · 外壳 · 背面 12 道散热筋 · 出线口 · 4 颗 M5"""
    acc = _Acc()   # 0 黑阳极铝 1 EPDM 2 钢螺钉 3 线缆橡胶 4 铝（散热筋端面亮边）
    R = d / 2
    z0 = -25.0                    # 板底
    zg = z0 - 1.5                 # 垫片下面
    fl = 3.0 if d > 120 else 2.2  # 法兰厚
    zf = zg - fl
    zb = zg - h                   # 最底（散热筋底）
    fin_h = 6.0 if d > 120 else 3.5
    zbody = zb + fin_h            # 外壳底面
    ear_r = R + (14.0 if d > 120 else 9.0)
    ear_w = 18.0 if d > 120 else 12.0
    # 垫片（环形，跟法兰一样外形的近似：圆 + 四耳）
    V, F = _lathe([(0, z0 - 0.02), (R + 1.5, z0 - 0.02), (R + 1.5, zg), (0, zg)], 72, cx, cy)
    acc.add(V, F, 1)
    # 法兰盘 + 外壳：外壳从法兰往下略收，底边倒角，背面中间一个凸台
    ch = 2.5 if d > 120 else 1.6
    body = [(0, zg - 0.01), (R + 1.0, zg - 0.01), (R + 1.0, zf + 0.6), (R + 0.4, zf), (R - 1.0, zf),
            (R - 2.0, zf - 1.0), (R - 2.2, zbody + ch + 2), (R - 2.2 - ch, zbody), (R * 0.32, zbody),
            (R * 0.32, zbody - fin_h * 0.6), (R * 0.26, zbody - fin_h * 0.6 - 0.8), (0, zbody - fin_h * 0.6 - 0.8)]
    V, F = _lathe(body, 72, cx, cy)
    acc.add(V, F, 0)
    # 四只耳（45°），每只一颗 M5 扁圆头螺钉
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        ca, sa = math.cos(a), math.sin(a)
        r0, r1 = R - 4.0, ear_r
        loc = [(r0, -ear_w / 2), (r1 - ear_w / 2, -ear_w / 2)]
        loc += [(r1 - ear_w / 2 + ear_w / 2 * math.cos(t), ear_w / 2 * math.sin(t)) for t in np.linspace(-math.pi / 2, math.pi / 2, 9)[1:-1]]
        loc += [(r1 - ear_w / 2, ear_w / 2), (r0, ear_w / 2)]
        ring0 = [(cx + p * ca - q * sa, cy + p * sa + q * ca, zg - 0.01) for p, q in loc]
        ring1 = [(cx + p * ca - q * sa, cy + p * sa + q * ca, zf) for p, q in loc]
        V, F = _loft(np.array([ring0, ring1]))
        n = len(loc)
        F.append(list(range(n))[::-1])
        F.append(list(range(n, 2 * n)))
        acc.add(list(map(tuple, V)), F, 0)
        # 垫片的耳
        ring0 = [(cx + p * ca - q * sa, cy + p * sa + q * ca, z0 - 0.02) for p, q in loc]
        ring1 = [(cx + p * ca - q * sa, cy + p * sa + q * ca, zg) for p, q in loc]
        V, F = _loft(np.array([ring0, ring1]))
        F.append(list(range(n))[::-1])
        F.append(list(range(n, 2 * n)))
        acc.add(list(map(tuple, V)), F, 1)
        sx, sy = cx + (r1 - ear_w / 2) * ca, cy + (r1 - ear_w / 2) * sa
        hr = 4.6 if d > 120 else 3.8
        V, F = _lathe([(0, zf), (hr, zf), (hr, zf - 0.6), (hr * 0.82, zf - 1.9), (0, zf - 2.3)], 24, sx, sy)
        acc.add(V, F, 2)
        # 内六角
        hx = [(sx + 1.6 * math.cos(t), sy + 1.6 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 7)[:-1]]
        V = [(x, y, zf - 2.35) for x, y in hx] + [(x, y, zf - 1.3) for x, y in hx]
        F = [[0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6]] + [[i, (i + 1) % 6, (i + 1) % 6 + 6, i + 6] for i in range(6)]
        acc.add(V, F, 0)
    # 背面 12 道散热筋（径向），从中间凸台到外壳边
    for k in range(12):
        a = k * math.pi / 6 + math.pi / 12
        ca, sa = math.cos(a), math.sin(a)
        r0, r1, tw = R * 0.30, R - 4.0 - ch, (2.2 if d > 120 else 1.6)
        pts = [(r0, -tw / 2), (r1, -tw / 2), (r1, tw / 2), (r0, tw / 2)]
        ring_hi = [(cx + p * ca - q * sa, cy + p * sa + q * ca, zbody + 0.6) for p, q in pts]
        lo = [zb + 0.0, zb + fin_h * 0.35]          # 筋底外缘抬一点（外形读起来像压铸件）
        ring_lo = [(cx + p * ca - q * sa, cy + p * sa + q * ca, lo[0] if p < r1 - 1 else lo[1]) for p, q in pts]
        V, F = _loft(np.array([ring_lo, ring_hi]), closed=True)
        F.append([0, 1, 2, 3][::-1])
        F.append([4, 5, 6, 7])
        acc.add(list(map(tuple, V)), F, 0)
    # 侧面出线口（一个小凸台 + 一截线）
    a = -math.pi / 2 + math.pi / 4 + math.pi / 8
    ca, sa = math.cos(a), math.sin(a)
    zc = (zf + zbody) / 2
    gl = 7.0 if d > 120 else 5.0
    for (r0, r1, rad, mi) in ((R - 3.0, R + 4.0, gl, 0), (R + 3.5, R + 24.0, gl * 0.45, 3)):
        V, F = _lathe([(0, r0), (rad, r0), (rad, r1), (0, r1)], 20)
        acc.add([(cx + vz * ca - vx * sa, cy + vz * sa + vx * ca, zc + vy) for vx, vy, vz in V], F, mi)
    return acc


def build_pucks(ctx, parent):
    c = coll(f'换能器·{ctx.key}', parent)
    mats = [ctx.mats['alu_dark'], ctx.mats['rubber_iso'], ctx.mats['steel'], ctx.mats['rubber'], ctx.mats['alu']]
    obs = []
    for pk in ctx.pose['pucks']:
        acc = _puck(pk['c'][0], pk['c'][1], pk['d'], pk['h'])
        ob = _obj(f'换能器·{ctx.key}·{pk["piece"]}', acc.V, acc.F, c, mats, acc.M, smooth=40.0)
        add_bevel(ob, 0.5, segments=2, angle_deg=40)
        ob.matrix_world = _board_matrix(ctx, pk['piece'], pk['rig'])
        obs.append(ob)
    return obs


# ---------------------------------------------------------------- 入口
def build(ctx):
    if ctx.key == 'flat':
        c = coll('围板与床脚', ctx.static)
        build_skirt(ctx, c)
        build_foot_lip(ctx, c)
        build_mounts(ctx, c)
        build_night_light(ctx, coll('起夜灯', ctx.static))
        build_isolators(ctx, c)
        build_dust_cover(ctx, c)
    assign_board_materials(ctx)
    build_retainer(ctx, coll(f'挡条·{ctx.key}', ctx.posed))
    build_back_undercover(ctx, coll(f'围板·背板底布·{ctx.key}', ctx.posed))
    build_pucks(ctx, ctx.hardware or ctx.posed)
