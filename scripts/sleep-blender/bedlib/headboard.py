"""床头板（SPEC §1–§6 与床头板自己的那段 §2）：
- 上段软包（D 形剖面、7 道竖绗线、两条前竖角包边），竖灯面（透光针织绕过前角包到两侧 20 mm、背后自发光板），
  按键条（17 mm 台阶、两个按键处往里推 0.8 mm），下段让位面（灰褐斜纹 y −62），深色槽，底座布带（和围板同一个截面，一圈）；
- 背面炭灰毛毡板（四周留 2 mm 缝），背面 IEC C8 插座；
- 灯檐：古铜型材一体（前角 R15、后角 R40），底面嵌乳白扩散板，中间让出古铜岛放扬声器网罩（六边形孔由着色器画）；
- 两个按键（铝座、古铜键帽、碟面、凸点）；
- 两侧各两片钢支架（夹橡胶垫）挂在床架床头脚上；
- 两盏面光（灯檐、竖灯面），由空物体「床头板·灯控」上的 brow_dim / brow_cct / band_dim / band_cct 驱动，默认关。

床头板不随姿态动，只在 ctx.key == 'flat' 时建，挂 ctx.static。坐标用毫米（站上坐标），建网格时换成米。

做法：每一段都是「一圈圈平面圆角矩形」叠起来（放样）：侧剖面给出每一层的高度 z、前面 y、两侧退进多少，
平面上前角 R12、后角 R40，所以软包的卷边在两侧也是卷的，前竖角的圆角在每一层都一样。"""
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from .common import MM, coll, shade_smooth_by_angle

# ---------------------------------------------------------------- 尺寸（毫米）
XH = 600.0            # 半宽
YB = -125.0           # 背面
RF, RB = 12.0, 40.0   # 平面前角、后角
Y_IN = -109.0         # 各段背面在缝里那道内壁（毛毡背板 y −125…−110 盖住它）
PANEL_X = 558.0       # 背板半宽（和各段 R40 后角之间留 2 mm）
PEAK = -47.0          # 鼓起顶点
TUFT_X = [-450.0, -300.0, -150.0, 0.0, 150.0, 300.0, 450.0]
KEYS = [(-430.0, 320.0), (430.0, 320.0)]   # 左键（人躺着的左手边 = −X）一个凸点，右键两个
PIPE_R = 2.5

# 底座布带的截面：照围板（enclosure.py）抄的同一组数，围板改了这里也要跟着改
BAND_T = 18.0
BAND_TOP, BAND_BOT = -50.0, -300.0
BAND_RT, BAND_RB = 8.0, 5.0
BAND_CROWN = 0.35
STITCH_Z = (-64.5, -67.5)
GROOVE_D, GROOVE_W = 0.4, 0.42


# ---------------------------------------------------------------- 小工具
def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, dtype=float) - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def turtle(start, heading, segs):
    """侧剖面 (y, z) 用「走路」的方式写：('L', 长, 点数) 直线；('A', 半径, 转角°, 点数) 圆弧，转角正 = 往左（逆时针）。
    返回点 (n,2)、每点的前进方向（度）、每点属于第几段"""
    p = np.array(start, dtype=float)
    h = float(heading)
    P, H, S = [p.copy()], [h], [0]
    for k, sg in enumerate(segs):
        if sg[0] == 'L':
            _, ln, n = sg
            d = np.array([math.cos(math.radians(h)), math.sin(math.radians(h))])
            for t in np.linspace(0, ln, n + 1)[1:]:
                P.append(p + d * t); H.append(h); S.append(k)
            p = p + d * ln
        else:
            _, r, turn, n = sg
            s = 1.0 if turn > 0 else -1.0
            hr = math.radians(h)
            c = p + s * r * np.array([-math.sin(hr), math.cos(hr)])
            for t in np.linspace(0, turn, n + 1)[1:]:
                a = math.radians(h + t)
                P.append(c - s * r * np.array([-math.sin(a), math.cos(a)])); H.append(h + t); S.append(k)
            h += turn
            a = math.radians(h)
            p = c - s * r * np.array([-math.sin(a), math.cos(a)])
    return np.array(P), np.array(H), np.array(S)


def back_half(xh, ys, yb, rb, nside, nbc, back, xb=None):
    """从右侧 (xh, ys) 往后：右侧直段 → 右后角 → 背面 → 左后角 → 左侧直段回到 (−xh, ys)。
    back = 'reveal'：背面这段是两道 2 mm 缝的侧壁 + 缝里一道内壁；'full'：背面一整条。
    返回点与每点到下一点那条边的标记（F 正面布 / R 缝壁 / I 内壁 / B 背面）"""
    rbe = min(rb, ys - yb - 0.5)
    P, T = [], []
    for y in np.linspace(ys, yb + rbe, nside + 1):
        P.append((xh, y)); T.append('F')
    cx, cy = xh - rbe, yb + rbe
    for a in np.radians(np.linspace(0, -90, nbc + 1)[1:]):
        P.append((cx + rbe * math.cos(a), cy + rbe * math.sin(a))); T.append('F')
    if back == 'reveal':
        T[-1] = 'R'
        P.append((cx, Y_IN)); T.append('I')
        P.append((-cx, Y_IN)); T.append('R')
    else:
        T[-1] = 'B'
        for x in sorted(xb, reverse=True):
            P.append((x, yb)); T.append('B')
    for a in np.radians(np.linspace(-90, -180, nbc + 1)):
        P.append((-cx + rbe * math.cos(a), cy + rbe * math.sin(a))); T.append('F')
    for y in np.linspace(yb + rbe, ys, nside + 1)[1:]:
        P.append((-xh, y)); T.append('F')
    return P, T


def ring(yf, xh, xs, rf=RF, yb=YB, rb=RB, nfc=10, nside=10, nbc=14, back='reveal', xb=None):
    """一层平面轮廓（闭合）：前直段 → 右前角 → back_half → 左前角。另返回「前直段」的标记"""
    a = xh - rf
    P = [(-a, yf)] + [(x, yf) for x in xs] + [(a, yf)]
    T = ['F'] * len(P)
    front = [True] * len(P)
    for t in np.radians(np.linspace(90, 0, nfc + 1)[1:-1]):
        P.append((a + rf * math.cos(t), yf - rf + rf * math.sin(t))); T.append('F'); front.append(False)
    bp, bt = back_half(xh, yf - rf, yb, rb, nside, nbc, back, xb)
    P += bp; T += bt; front += [False] * len(bp)
    for t in np.radians(np.linspace(180, 90, nfc + 1)[1:-1]):
        P.append((-a + rf * math.cos(t), yf - rf + rf * math.sin(t))); T.append('F'); front.append(False)
    return P, T, front


def xs_list(lim, step, extra=()):
    xs = set(np.round(np.arange(-lim, lim + 1e-6, step), 3))
    for e in extra:
        if abs(e) < lim:
            xs.add(round(float(e), 3))
    xs = sorted(x for x in xs if -lim <= x <= lim)
    out = [xs[0]]
    for x in xs[1:]:
        if x - out[-1] > 0.2:
            out.append(x)
    return out


def loft_faces(nr, npt, closed_ring=True, closed_rows=False):
    F = []
    rows = nr if closed_rows else nr - 1
    for j in range(rows):
        a, b = j * npt, ((j + 1) % nr) * npt
        for i in range(npt if closed_ring else npt - 1):
            i2 = (i + 1) % npt
            F.append([a + i, a + i2, b + i2, b + i])
    return F


def make_obj(name, V, F, collection, mats, mat_idx=None, smooth=35.0, recalc=True, flip=False, uv=True):
    """V 毫米 (n,3)；recalc = 闭合件统一法向朝外"""
    V = np.asarray(V, dtype=np.float64)
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in (V * MM)], [], [tuple(f) for f in F])
    for m in mats:
        me.materials.append(m)
    if mat_idx is not None:
        me.polygons.foreach_set('material_index', np.asarray(mat_idx, dtype=np.int32))
    me.validate(clean_customdata=False)
    bm = bmesh.new()
    bm.from_mesh(me)
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if flip:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    if uv:
        box_uv(me)
    me.update()
    ob = bpy.data.objects.new(name, me)
    collection.objects.link(ob)
    if smooth is not None:
        shade_smooth_by_angle(ob, smooth)
    return ob


def box_uv(me):
    """1 m 方块投影：按面的主法向取两根轴"""
    lay = me.uv_layers.new(name='UVMap')
    co = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    nl = len(me.loops)
    vi = np.zeros(nl, dtype=np.int64)
    me.loops.foreach_get('vertex_index', vi)
    pn = np.zeros(len(me.polygons) * 3)
    me.polygons.foreach_get('normal', pn)
    pn = np.abs(pn.reshape(-1, 3))
    ls = np.zeros(len(me.polygons), dtype=np.int64)
    lt = np.zeros(len(me.polygons), dtype=np.int64)
    me.polygons.foreach_get('loop_start', ls)
    me.polygons.foreach_get('loop_total', lt)
    ax = np.argmax(pn, axis=1)
    lax = np.repeat(ax, lt)
    p = co[vi]
    uv = np.where(lax[:, None] == 0, p[:, [1, 2]], np.where(lax[:, None] == 1, p[:, [0, 2]], p[:, [0, 1]]))
    lay.data.foreach_set('uv', uv.astype(np.float32).ravel())


def apply_mods(ob):
    """把修改器结果烘进网格（后台模式下不用 ops）"""
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    me.name = old.name
    bpy.data.meshes.remove(old)


class Acc:
    def __init__(self):
        self.V, self.F, self.M = [], [], []

    def add(self, V, F, m=0):
        o = len(self.V)
        self.V.extend([tuple(v) for v in V])
        self.F.extend([[o + i for i in f] for f in F])
        self.M.extend([m] * len(F))


def box(x0, x1, y0, y1, z0, z1):
    V = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
    return V, F


def lathe_y(prof, cx, cz, n=64, closed=False):
    """绕平行于 y 的轴（过 (cx, ·, cz)）旋转一圈；prof = [(r, y)…]，r=0 的点只放一个；closed = 剖面首尾相接（环）"""
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    V, idx = [], []
    for r, y in prof:
        if r <= 1e-9:
            idx.append(len(V)); V.append((cx, y, cz))
        else:
            idx.append(list(range(len(V), len(V) + n)))
            V.extend((cx + r * math.cos(t), y, cz + r * math.sin(t)) for t in th)
    F = []
    for k in range(len(prof) if closed else len(prof) - 1):
        A, B = idx[k], idx[(k + 1) % len(prof)]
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


def tube(path, r, n=12, caps=True):
    """沿折线扫一根圆管（平行移动标架）"""
    P = np.asarray(path, dtype=float)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    up = np.array([0.0, 0.0, 1.0]) if abs(T[0, 2]) < 0.9 else np.array([1.0, 0.0, 0.0])
    N = np.cross(T[0], up); N /= np.linalg.norm(N)
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    V = []
    for i in range(len(P)):
        if i:
            N = N - T[i] * np.dot(N, T[i]); N /= np.linalg.norm(N)
        B = np.cross(T[i], N)
        for t in th:
            V.append(P[i] + r * (math.cos(t) * N + math.sin(t) * B))
    F = loft_faces(len(P), n)
    if caps:
        # 两端收成圆头
        for end, sgn in ((0, -1), (len(P) - 1, 1)):
            c = P[end] + sgn * T[end] * r * 0.6
            V.append(c)
            ci = len(V) - 1
            base = end * n
            for j in range(n):
                j2 = (j + 1) % n
                F.append([base + j, base + j2, ci] if sgn > 0 else [base + j2, base + j, ci])
    return V, F


# ---------------------------------------------------------------- 各段的侧剖面
def bolster_profile():
    """上段软包：底 z 642 收进包边槽 → R12 → 下半段大弧 → 顶点 (−47, 715) → 上半段大弧 → R60 卷到 (−72, 794) → R10 转平，塞进灯檐下。
    返回 (yf, z, 两侧退进量, 前进方向)"""
    dl, du = 2.5, 3.0
    # 下半：R12 转 (90−dl)，大弧 Rl 转 dl，到顶点竖直
    rl = (715.0 - 642.0 - 12.0 * (1 - math.sin(math.radians(dl)))) / math.sin(math.radians(dl))
    dy_low = 12.0 * math.cos(math.radians(dl)) + rl * (1 - math.cos(math.radians(dl)))
    # 上半：大弧 Ru 转 du，R60 转 th，使 R60 末点 = (−72, 794)；再 R10 转平
    best = None
    a = 90.0 + du
    for th in np.linspace(20, 80, 6001):
        b = a + th
        ru = (25.0 + 60.0 * (math.sin(math.radians(b)) - math.sin(math.radians(a)))) / (1 - math.cos(math.radians(du)))
        if ru <= 0:
            continue
        z = 715.0 + ru * math.sin(math.radians(du)) + 60.0 * (math.cos(math.radians(a)) - math.cos(math.radians(b)))
        if best is None or abs(z - 794.0) < best[0]:
            best = (abs(z - 794.0), th, ru)
    _, th, ru = best
    rest = 180.0 - (90.0 + du + th)
    segs = [('A', 12.0, 90.0 - dl, 16), ('A', rl, dl, 22), ('A', ru, du, 18), ('A', 60.0, th, 22), ('A', 10.0, rest, 8)]
    P, H, S = turtle((PEAK - dy_low, 642.0), 0.0, segs)
    # 两侧退进：R12 卷边相对它末点、R60 + R10 相对 R60 起点
    y_lowjoin = P[S == 0][-1, 0]
    y_upjoin = P[S == 2][-1, 0]
    roll = np.where(S == 0, y_lowjoin - P[:, 0], np.where(S >= 3, y_upjoin - P[:, 0], 0.0))
    roll[0] = y_lowjoin - P[0, 0]
    return P[:, 0], P[:, 1], np.maximum(roll, 0.0), H


def rail_profile():
    """按键条：z 290 平底从 −62 往前 → R8 四分之一圆 → 竖向略鼓的面（顶点 −47） → R10 卷回到 z 348。
    底下平的那段（−62 … R8 起点）是封底面的一部分"""
    segs = [('A', 8.0, 88.0, 12), ('A', 1.0, 4.0, 2), ('A', 10.0, 88.0, 12)]
    # 先按大弧半径 1 试走，求出大弧半径让总高 = 58
    rise_fixed = 8.0 * (math.cos(0) - math.cos(math.radians(88))) + 10.0 * (math.cos(math.radians(92)) - math.cos(math.radians(180)))
    rb = (58.0 - rise_fixed) / (math.cos(math.radians(88)) - math.cos(math.radians(92)))
    segs = [('A', 8.0, 88.0, 12), ('A', rb, 4.0, 24), ('A', 10.0, 88.0, 12)]
    P, H, S = turtle((0.0, 290.0), 0.0, segs)
    P[:, 0] += PEAK - P[:, 0].max()
    y_join = P[S == 1][-1, 0]
    roll = np.where(S == 2, y_join - P[:, 0], 0.0)
    return P[:, 0], P[:, 1], np.maximum(roll, 0.0), H


def knit_profile():
    """竖灯面：z 350 从包边槽里 (−58) 出来 → R4 → 绷紧的面（中间 −49、上下边 −49.5）→ R4 → 回到 z 640 的槽里"""
    sag = 0.5
    chord = 640.0 - 350.0 - 8.0
    R = chord * chord / (8 * sag)
    turn = math.degrees(2 * math.asin(chord / 2 / R))
    segs = [('L', 5.0, 3), ('A', 4.0, 90.0 - turn / 2, 8), ('A', R, turn, 60), ('A', 4.0, 90.0 - turn / 2, 8), ('L', 5.0, 3)]
    P, H, S = turtle((0.0, 350.0), 0.0, segs)
    P[:, 0] += -49.0 - P[:, 0].max()
    y_join0 = P[S == 1][-1, 0]
    y_join1 = P[S == 2][-1, 0]
    roll = np.where(S <= 1, y_join0 - P[:, 0], np.where(S >= 3, y_join1 - P[:, 0], 0.0))
    return P[:, 0], P[:, 1], np.maximum(roll, 0.0), H


def lower_profile():
    """下段让位面：z −25…290，面在 −62，上下 R2"""
    segs = [('A', 2.0, 90.0, 5), ('L', 311.0, 30), ('A', 2.0, 90.0, 5)]
    P, H, S = turtle((-64.0, -25.0), 0.0, segs)
    roll = np.where(S != 1, -62.0 - P[:, 0], 0.0)
    return P[:, 0], P[:, 1], np.maximum(roll, 0.0), H


# ---------------------------------------------------------------- 放样一段
def loft_section(name, coll_, prof, xs, mats, tagmat, cap_mat=0, back='reveal', xb=None, displace=None, attr=None):
    yf, z, roll, H = prof
    rings, tags, fronts = [], None, None
    for k in range(len(z)):
        P, T, fr = ring(yf[k], XH - roll[k], xs, back=back, xb=xb)
        rings.append([(x, y, z[k]) for x, y in P])
        tags, fronts = T, fr
    R = np.array(rings)
    nr, npt = R.shape[:2]
    if displace is not None:
        displace(R, np.array(fronts), H)
    V = R.reshape(-1, 3)
    F = loft_faces(nr, npt)
    M = [tagmat[t] for t in tags] * (nr - 1)
    F.append(list(range(npt))[::-1]); M.append(cap_mat)
    F.append(list(range((nr - 1) * npt, nr * npt))); M.append(cap_mat)
    ob = make_obj(name, V, F, coll_, mats, M, smooth=40.0)
    if attr is not None:
        attr(ob, V)
    return ob, R


# ---------------------------------------------------------------- 床头板本体
def build_bolster(ctx, c):
    prof = bolster_profile()
    extra = []
    for k in TUFT_X:
        extra += [k + d for d in (-14, -10, -7, -5, -4, -3, -2.4, -1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8, 2.4, 3, 4, 5, 7, 10, 14)]
    xs = xs_list(555.0, 9.0, extra)
    tuft = np.array(TUFT_X)

    def displace(R, front, H):
        # 沿剖面法向往里压：绗线 6 mm（半宽 4），两线之间软垫往线上收 2 mm（衰减 45）
        nrm = np.stack([np.sin(np.radians(H)), -np.cos(np.radians(H))], axis=1)   # (ny, nz) 朝外
        x = R[:, front, 0]
        d = np.min(np.abs(x[..., None] - tuft[None, None, :]), axis=2)
        push = 6.0 * smoothstep(4.0, 0.0, d) + 2.0 * smoothstep(45.0, 0.0, d)
        R[:, front, 1] -= push * nrm[:, 0:1]
        R[:, front, 2] -= push * nrm[:, 1:2]

    def attr(ob, V):
        d = np.min(np.abs(V[:, 0:1] - tuft[None, :]), axis=1)
        # 不在前直段（前角、两侧、背面）的点给个大数
        far = np.abs(V[:, 0]) > 555.5
        d = np.where(far, 1000.0, d) * MM
        a = ob.data.attributes.new('seamDist', 'FLOAT', 'POINT')
        a.data.foreach_set('value', d.astype(np.float32))

    mats = [ctx.mats['boucle'], ctx.mats['charcoal']]
    ob, R = loft_section('床头板·上段软包', c, prof, xs, mats, {'F': 0, 'R': 1, 'I': 1, 'B': 1},
                         cap_mat=0, displace=displace, attr=attr)
    return ob, prof, R


def build_rail(ctx, c):
    prof = rail_profile()
    extra = []
    for kx, _ in KEYS:
        extra += list(kx + np.arange(-44, 45, 2.0))
    xs = xs_list(570.0, 12.0, extra)

    def displace(R, front, H):
        # 两个键周围往里推 0.8，衰减 12（从 ⌀48 的孔边量起）
        for kx, kz in KEYS:
            r = np.hypot(R[:, :, 0] - kx, R[:, :, 2] - kz)
            push = 0.8 * (1 - smoothstep(24.0, 36.0, r))
            R[:, :, 1] -= push * (R[:, :, 1] > -60)

    mats = [ctx.mats['twill_taupe'], ctx.mats['charcoal']]
    ob, R = loft_section('床头板·按键条', c, prof, xs, mats, {'F': 0, 'R': 1, 'I': 1, 'B': 1}, displace=displace)
    # 键位挖 ⌀48 的孔（孔壁是同一块布往里收）
    cut = Acc()
    for kx, kz in KEYS:
        v, f = lathe_y([(0, -70.0), (24.0, -70.0), (24.0, -40.0), (0, -40.0)], kx, kz, 64)
        cut.add(v, f)
    cutter = make_obj('_挖键孔', cut.V, cut.F, c, [], smooth=None)
    m = ob.modifiers.new('键孔', 'BOOLEAN')
    m.operation = 'DIFFERENCE'
    m.solver = 'EXACT'
    m.object = cutter
    apply_mods(ob)
    bpy.data.objects.remove(cutter)
    shade_smooth_by_angle(ob, 40.0)
    return ob, prof


def build_lower(ctx, c):
    xs = xs_list(570.0, 20.0)
    mats = [ctx.mats['twill_taupe'], ctx.mats['charcoal']]
    ob, _ = loft_section('床头板·下段让位面', c, lower_profile(), xs, mats, {'F': 0, 'R': 1, 'I': 1, 'B': 1})
    return ob


def build_lamp(ctx, c):
    """竖灯面：针织布一张（开口面）+ 后面的灯箱体（两侧灰褐、里面炭灰）+ 自发光板"""
    prof = knit_profile()
    yf, z, roll, H = prof
    xs = xs_list(560.0, 12.0)
    rings = []
    for k in range(len(z)):
        xh = XH - roll[k]
        a = xh - RF
        P = [(-xh, y) for y in np.linspace(-81.0, yf[k] - RF, 5)]
        P += [(-a + RF * math.cos(t), yf[k] - RF + RF * math.sin(t)) for t in np.radians(np.linspace(180, 90, 13)[1:-1])]
        P += [(-a, yf[k])] + [(x, yf[k]) for x in xs] + [(a, yf[k])]
        P += [(a + RF * math.cos(t), yf[k] - RF + RF * math.sin(t)) for t in np.radians(np.linspace(90, 0, 13)[1:-1])]
        P += [(xh, y) for y in np.linspace(yf[k] - RF, -81.0, 5)]
        rings.append([(x, y, z[k]) for x, y in P])
    R = np.array(rings)
    # 2026-12-18 评审：灯面关着时读成一块刷了漆的板。绷在铝框上的针织布中间会微微鼓出 2.5 mm
    # （只动正面那一片，四周包边处为 0；鼓起后最前到 y −46.5，仍在 −45 之后）
    zz = R[:, :, 2]
    front = np.abs(R[:, :, 1] - np.asarray(yf)[:, None]) < 1e-6
    ux = np.clip(1 - (np.abs(R[:, :, 0]) / (XH - 20.0)) ** 4, 0, 1)
    uz = np.clip(1 - ((zz - 495.0) / 140.0) ** 4, 0, 1)
    R[:, :, 1] += np.where(front, 2.5 * ux * uz, 0.0)
    nr, npt = R.shape[:2]
    F = loft_faces(nr, npt, closed_ring=False)
    knit = make_obj('床头板·竖灯面', R.reshape(-1, 3), F, c, [ctx.mats['knit_light']], smooth=50.0, recalc=False)
    # 朝外（+y）检查
    me = knit.data
    i = len(me.polygons) // 2
    if me.polygons[i].normal.y < 0:
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free(); me.update()

    # 灯箱体：一圈（两侧与背面），前面是退到 y −90 的炭灰内壁；和上下两段在 z 348 / 642 接上
    bp, bt = back_half(XH, -83.0, YB, RB, 6, 14, 'reveal')
    P = list(bp) + [(-584.0, -83.0), (-584.0, -90.0), (584.0, -90.0), (584.0, -83.0)]
    T = list(bt[:-1]) + ['K', 'K', 'K', 'K', 'K']
    rings = [[(x, y, zz) for x, y in P] for zz in (348.0, 642.0)]
    Rb = np.array(rings)
    npt = len(P)
    F = loft_faces(2, npt)
    M = [{'F': 0, 'R': 1, 'I': 1, 'K': 1}[t] for t in T]
    F.append(list(range(npt))[::-1]); M.append(1)
    F.append(list(range(npt, 2 * npt))); M.append(1)
    make_obj('床头板·灯箱', Rb.reshape(-1, 3), F, c, [ctx.mats['twill_taupe'], ctx.mats['charcoal']], M, smooth=30.0)

    # 自发光板（y −88，朝 +y）
    V = [(-583, -88, 352), (583, -88, 352), (583, -88, 638), (-583, -88, 638)]
    em = make_obj('床头板·竖灯面背光', V, [[0, 1, 2, 3]], c, [ctx.mats['band_light']], smooth=None, recalc=False)
    if em.data.polygons[0].normal.y < 0:
        em.data.flip_normals()
    return knit, prof


def build_slot(ctx, c):
    """深色槽：z −50…−25，退进 10（前 −72、两侧 ±590、背 −115），上下各伸进相邻件 0.5"""
    xs = xs_list(570.0, 40.0)
    xb = xs_list(540.0, 40.0)
    rings = []
    for zz in (-50.5, -24.5):
        P, T, _ = ring(-72.0, 590.0, xs, rf=2.0, yb=-115.0, rb=30.0, nfc=4, nside=4, nbc=10, back='full', xb=xb)
        rings.append([(x, y, zz) for x, y in P])
    R = np.array(rings)
    npt = R.shape[1]
    F = loft_faces(2, npt)
    F.append(list(range(npt))[::-1]); F.append(list(range(npt, 2 * npt)))
    return make_obj('床头板·深色槽', R.reshape(-1, 3), F, c, [ctx.mats['charcoal']], smooth=30.0)


def band_profile():
    """底座布带截面 (o, z)：o = 从外面往里量（外面 0、里面 −18），外面略鼓 0.35，离上沿 16 一对明线槽；闭合"""
    lo, hi = BAND_BOT + BAND_RB, BAND_TOP - BAND_RT
    zs = list(np.linspace(lo, hi, 26))
    for zc in STITCH_Z:
        zs += list(zc + np.linspace(-1.4, 1.4, 11))
    zs = sorted(set(round(float(v), 4) for v in zs))
    pts = []
    for zz in zs[:-1]:
        t = 2 * (zz - lo) / (hi - lo) - 1
        g = sum(GROOVE_D * math.exp(-((zz - zc) / GROOVE_W) ** 2) for zc in STITCH_Z)
        pts.append((-BAND_CROWN * t * t - g, zz))
    rt, rb = BAND_RT, BAND_RB
    pts += [(-BAND_CROWN - rt + rt * math.cos(a), hi + rt * math.sin(a)) for a in np.linspace(0, math.pi / 2, 10)]
    pts += [(-BAND_T + rt + rt * math.cos(a), hi + rt * math.sin(a)) for a in np.linspace(math.pi / 2, math.pi, 10)]
    for zz in np.linspace(hi, lo, 20)[1:-1]:
        pts.append((-BAND_T, zz))
    pts += [(-BAND_T + rb + rb * math.cos(a), lo + rb * math.sin(a)) for a in np.linspace(math.pi, 1.5 * math.pi, 8)]
    pts += [(-BAND_CROWN - rb + rb * math.cos(a), lo + rb * math.sin(a)) for a in np.linspace(1.5 * math.pi, 2 * math.pi, 8)[:-1]]
    return np.array(pts)


def build_band(ctx, c):
    """底座布带：前 y −62、两侧 ±600、背 y −125 一圈，截面同围板"""
    prof = band_profile()
    xs = xs_list(565.0, 15.0)
    xb = xs_list(540.0, 15.0)
    rings = []
    for o, zz in prof:
        P, T, _ = ring(-62.0 + o, XH + o, xs, rf=max(RF + o, 0.5), yb=YB - o, rb=max(RB + o, 0.5), nfc=8, nside=6, nbc=12,
                       back='full', xb=xb)
        rings.append([(x, y, zz) for x, y in P])
    R = np.array(rings)
    nr, npt = R.shape[:2]
    F = loft_faces(nr, npt, closed_rows=True)
    ob = make_obj('床头板·底座布带', R.reshape(-1, 3), F, c, [ctx.mats['twill_oat']], smooth=60.0)
    # 背面插座的方口（布包进口里）
    v, f = box(428.0, 472.0, -131.0, -118.0, -284.0, -256.0)
    cutter = make_obj('_挖插座口', v, f, c, [], smooth=None)
    m = ob.modifiers.new('插座口', 'BOOLEAN')
    m.operation = 'DIFFERENCE'
    m.solver = 'EXACT'
    m.object = cutter
    apply_mods(ob)
    bpy.data.objects.remove(cutter)
    shade_smooth_by_angle(ob, 60.0)
    mb = ob.modifiers.new('口边倒角', 'BEVEL')
    mb.width = 1.5 * MM
    mb.segments = 3
    mb.limit_method = 'ANGLE'
    mb.angle_limit = math.radians(60)

    # 双针明线：外面槽底一针一针（周期 3.5、占空 60%），沿外面那圈走
    P0, _, _ = ring(-62.0, XH, xs, back='full', xb=xb)
    path = np.array(P0 + [P0[0]])
    seg = np.linalg.norm(np.diff(path, axis=0), axis=1)
    cum = np.concatenate([[0.0], np.cumsum(seg)])
    L = cum[-1]
    nrm = []
    for i in range(len(P0)):
        a, b = path[i - 1] if i else path[-2], path[i + 1]
        t = (b - a) / np.linalg.norm(b - a)
        nrm.append((-t[1], t[0]))
    nrm = np.array(nrm + [nrm[0]])

    def at(s):
        k = int(np.clip(np.searchsorted(cum, s, side='right') - 1, 0, len(seg) - 1))
        f = (s - cum[k]) / seg[k]
        p = path[k] * (1 - f) + path[k + 1] * f
        n = nrm[k] * (1 - f) + nrm[k + 1] * f
        return p, n / np.linalg.norm(n)

    st = Acc()
    per, dash = 3.5, 2.1
    tl = np.linspace(-0.5, 0.5, 5)
    taper = [0.15, 0.85, 1.0, 0.85, 0.15]
    sink = [0.12, 0, 0, 0, 0.12]
    th = np.linspace(0, 2 * np.pi, 6, endpoint=False)
    for zc in STITCH_Z:
        t = 2 * (zc - (BAND_BOT + BAND_RB)) / ((BAND_TOP - BAND_RT) - (BAND_BOT + BAND_RB)) - 1
        u0 = -BAND_CROWN * t * t - GROOVE_D - 0.04
        for cs in np.arange(2.0, L - 2.0, per):
            V = []
            for i, tt in enumerate(tl):
                p, n = at(cs + tt * dash)
                for a in th:
                    u = u0 - sink[i] + 0.17 * taper[i] * math.cos(a)
                    V.append((p[0] + n[0] * u, p[1] + n[1] * u, zc + 0.30 * taper[i] * math.sin(a)))
            F = loft_faces(5, 6)
            F.append([j for j in range(6)][::-1]); F.append([24 + j for j in range(6)])
            st.add(V, F)
    make_obj('床头板·底座布带明线', st.V, st.F, c, [ctx.mats['twill_taupe']], smooth=80.0)
    return ob


def build_back(ctx, c):
    """背面：12 mm 胶合板 + 3 mm 炭灰毛毡，y −125…−110，四周 R1"""
    V, F = box(-PANEL_X, PANEL_X, -125.0, -110.0, -25.0, 796.0)
    ob = make_obj('床头板·背板毛毡', V, F, c, [ctx.mats['felt']], smooth=30.0)
    m = ob.modifiers.new('倒角', 'BEVEL')
    m.width = 1.2 * MM
    m.segments = 2
    m.limit_method = 'ANGLE'
    # 背面 IEC C8 插座：沉在底座布带背面挖出的方口里（口底 y −118），面板面在 y −121.5，比背面 −125 退进 3.5
    acc = Acc()
    v, f = box(431.0, 469.0, -121.5, -117.5, -281.0, -259.0)
    acc.add(v, f, 0)
    for dx in (-3.6, 3.6):   # 8 字形插口：两个半圆加中间一段
        v, f = lathe_y([(0, -121.6), (3.6, -121.6), (3.6, -120.0), (0, -120.0)], 450.0 + dx, -270.0, 24)
        acc.add(v, f, 1)
    v, f = box(446.4, 453.6, -121.6, -120.0, -272.6, -267.4)
    acc.add(v, f, 1)
    ins = make_obj('床头板·电源插座', acc.V, acc.F, c, [ctx.mats['housing'], ctx.mats['charcoal']], acc.M, smooth=40.0)
    m = ins.modifiers.new('倒角', 'BEVEL')
    m.width = 0.8 * MM
    m.segments = 2
    m.limit_method = 'ANGLE'
    return ob


def build_piping(ctx, c, bolster_R, bprof):
    """⌀5 灰褐包边：z 641（软包/灯面）、z 349（灯面/按键条）各一圈（前面、前角、两侧到后角）；软包两条前竖角"""
    acc = Acc()
    yp, xp = -49.0 - PIPE_R, XH - PIPE_R
    rc = RF - PIPE_R
    for zz in (641.0, 349.0):
        P = []
        cx, cy = XH - RB, YB + RB
        rr = RB - PIPE_R
        P += [(cx + rr * math.cos(a), cy + rr * math.sin(a)) for a in np.radians(np.linspace(-90, 0, 14))]
        P += [(xp, y) for y in np.linspace(cy, -61.0, 12)[1:]]
        P += [(XH - RF + rc * math.cos(a), -61.0 + rc * math.sin(a)) for a in np.radians(np.linspace(0, 90, 12))[1:]]
        P += [(x, yp) for x in np.linspace(XH - RF, -(XH - RF), 120)[1:]]
        P += [(-(XH - RF) + rc * math.cos(a), -61.0 + rc * math.sin(a)) for a in np.radians(np.linspace(90, 180, 12))[1:]]
        P += [(-xp, y) for y in np.linspace(-61.0, cy, 12)[1:]]
        P += [(-cx + rr * math.cos(a), cy + rr * math.sin(a)) for a in np.radians(np.linspace(180, 270, 14))[1:]]
        v, f = tube([(x, y, zz) for x, y in P], PIPE_R, 12)
        acc.add(v, f)
    # 前竖角：每层圆角的 45° 点往外 1.5
    yf, z, roll, _ = bprof
    for s in (-1, 1):
        path = []
        for k in range(len(z)):
            xh = XH - roll[k]
            cx, cy = s * (xh - RF), yf[k] - RF
            path.append((cx + s * (RF - 1.0) * math.cos(math.radians(45)), cy + (RF - 1.0) * math.sin(math.radians(45)), z[k]))
        path = np.array(path)
        # 从 z 641 那圈接起
        path = np.vstack([[path[0, 0], path[0, 1] + 1.0, 641.0], path])
        v, f = tube(path, PIPE_R, 12)
        acc.add(v, f)
    return make_obj('床头板·包边', acc.V, acc.F, c, [ctx.mats['twill_taupe']], smooth=60.0)


# ---------------------------------------------------------------- 灯檐
def brow_X(y):
    """灯檐平面外轮廓的半宽：前角 R15（y > 140）、后角 R40（y < −85）"""
    y = np.asarray(y, dtype=float)
    X = np.full_like(y, XH)
    f = y > 140.0
    X[f] = XH - 15.0 + np.sqrt(np.maximum(225.0 - (y[f] - 140.0) ** 2, 0.0))
    b = y < -85.0
    X[b] = XH - 40.0 + np.sqrt(np.maximum(1600.0 - (y[b] + 85.0) ** 2, 0.0))
    return X


def brow_chains():
    ys = list(np.linspace(-125.0, -85.0, 16))
    ys += list(np.linspace(-85.0, 130.0, 44))
    ys += list(130.0 + 25.0 * np.sin(np.linspace(0, math.pi / 2, 18)))
    ys += list(152.0 + 3.0 * np.sin(np.linspace(0, math.pi / 2, 6)))
    ys += [140.0, -42.0, -41.0, 91.0, 92.0, 150.0, 151.0, 152.0, 154.6, 154.9]
    # 鼻端不收成一个点（收成点时端面那里会出一块退化的三角，渲出来一个黑斑），停在 154.97，前面留一道 ~3 mm 高的竖棱
    ys = np.array(sorted(set(np.round(np.minimum(ys, 154.97), 4))))
    zb = np.where(ys <= 152.0, 800.0, 803.0 - np.sqrt(np.maximum(9.0 - (ys - 152.0) ** 2, 0.0)))
    zt = np.where(ys <= 130.0, 830.0, 803.0 + 27.0 * np.sqrt(np.maximum(1.0 - ((ys - 130.0) / 25.0) ** 2, 0.0)))
    return ys, zb, zt


def build_brow(ctx, c):
    ys, zb, zt = brow_chains()
    K = len(ys)
    # 剖面一圈：底面（y 递增）→ 鼻端那道竖棱 → 顶面（y 递减）
    loop = [(ys[k], zb[k]) for k in range(K)] + [(ys[k], zt[k]) for k in range(K - 1, -1, -1)]
    L = len(loop)
    cols = np.concatenate([[-1.0, -0.9995, -0.998], np.linspace(-0.99, 0.99, 61), [0.998, 0.9995, 1.0]])
    V = []
    for s in cols:
        for y, z in loop:
            V.append((s * float(brow_X(y)), y, z))
    nc = len(cols)
    F = []
    for j in range(nc - 1):
        a, b = j * L, (j + 1) * L
        for i in range(L):
            i2 = (i + 1) % L
            F.append([a + i, a + i2, b + i2, b + i])

    # 两端端面：底链与顶链之间按 y 逐列连成条
    def cap(col):
        base = col * L
        bot = [base + k for k in range(K)]
        # 顶链在 loop 里的序号：k=0 → L−1 … k=K−2 → K
        top = [base + (2 * K - 1 - k) for k in range(K)]
        return [[bot[k], bot[k + 1], top[k + 1], top[k]] for k in range(K - 1)]

    F += cap(0) + cap(nc - 1)
    ob = make_obj('灯檐·古铜型材', V, F, c, [brow_material(ctx)], smooth=None)

    # 底面开口（扩散板，绕开古铜岛）与网罩外圈的细缝：布尔挖掉
    poly = [(-592, -42), (592, -42), (592, 151), (40, 151), (40, 92), (-40, 92), (-40, 151), (-592, 151)]
    cv = [(x, y, 795.0) for x, y in poly] + [(x, y, 803.0) for x, y in poly]
    n = len(poly)
    cf = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    cutter = make_obj('_挖扩散板口', cv, cf, c, [], smooth=None)
    v, f = lathe_y([(0, 0), (27.0, 0), (27.0, 1), (0, 1)], 0.0, 0.0, 96)
    v = [(x, z + 125.0, y * 6.0 + 795.0) for x, y, z in v]   # 轴改成竖的：圆柱 z 795…801
    hole = make_obj('_挖网罩缝', v, f, c, [], smooth=None)
    for nm, cu in (('扩散板口', cutter), ('网罩缝', hole)):
        m = ob.modifiers.new(nm, 'BOOLEAN')
        m.operation = 'DIFFERENCE'
        m.solver = 'EXACT'
        m.object = cu
    apply_mods(ob)
    for cu in (cutter, hole):
        bpy.data.objects.remove(cu)
    me = ob.data
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(30))
    m = ob.modifiers.new('倒角', 'BEVEL')
    m.width = 0.6 * MM
    m.segments = 2
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(35)
    m.harden_normals = True
    m.miter_outer = 'MITER_ARC'

    # 乳白扩散板：x ±591、y −41…150，让开岛（四周 1 mm 缝），底面 z 800.1。
    # 规格写 ±594；那样开口在前角处离 R15 的外轮廓只剩 0.6 mm，倒角一吃就透了，所以两端各收 3 mm
    dp = [(-591, -41), (591, -41), (591, 150), (41, 150), (41, 91), (-41, 91), (-41, 150), (-591, 150)]
    dv = [(x, y, 800.1) for x, y in dp] + [(x, y, 801.6) for x, y in dp]
    n = len(dp)
    df = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    dif = make_obj('灯檐·扩散板', dv, df, c, [ctx.mats['brow_light']], smooth=None)
    # 开口里看上去的那层：导光板与转光膜背后的暗腔（防止从缝里看穿）
    tv = [(-592.6, -42.6, 802.5), (592.6, -42.6, 802.5), (592.6, 151.6, 802.5), (-592.6, 151.6, 802.5)]
    make_obj('灯檐·开口内腔', tv, [[0, 1, 2, 3]], c, [ctx.mats['charcoal']], smooth=None, recalc=False)

    # 网罩：⌀53、底面 z 800.05（和 ⌀54 的缝之间留 0.5）
    v, f = lathe_y([(0, 0.0), (25.8, 0.0), (26.5, 0.35), (26.5, 0.9), (0, 0.9)], 0.0, 0.0, 96)
    v = [(x, z + 125.0, 800.05 + y) for x, y, z in v]
    grille = make_obj('灯檐·扬声器网罩', v, f, c, [grille_material(ctx)], smooth=30.0)
    # 2026-12-18 评审：灯檐悬在 6 mm 阴影缝上、看不到是什么托着它。SPEC §3：两片 10 mm 钢支撑板在 x ±420，
    # 插进型材的 T 槽、往下螺栓固定在骨架上（空心，灯线和扬声器线从里面走）。看得见的只是缝里那一截和背面的两颗沉头螺钉
    sv, sf = [], []
    for sx in (-1, 1):
        x0 = sx * 420.0 - 5.0
        v_, f_ = box(x0, x0 + 10.0, -118.0, -84.0, 786.0, 803.0)
        o = len(sv); sv += v_; sf += [[o + i for i in q] for q in f_]
    make_obj('灯檐·支撑板', sv, sf, c, [ctx.mats['charcoal']], smooth=30.0)
    return ob, dif, grille


def _insert_mix(mat, mask_socket_fn, other_fn):
    """在材质输出前插一个 Mix Shader：原来的 Surface 与 other 按 mask 混"""
    nt = mat.node_tree
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
    lk = out.inputs['Surface'].links[0]
    src = lk.from_socket
    nt.links.remove(lk)
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(mask_socket_fn(nt), mix.inputs['Fac'])
    nt.links.new(src, mix.inputs[1])
    nt.links.new(other_fn(nt), mix.inputs[2])
    nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])


def grille_material(ctx):
    """网罩：古铜材质的副本，叠一层六边形排布的 ⌀0.9 孔（节距 1.5），孔里近黑"""
    name = '香槟古铜·网罩孔'
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = ctx.mats['bronze'].copy()
    m.name = name
    p = 1.5e-3
    h = p * math.sqrt(3)

    def mask(nt):
        N = nt.nodes
        L = nt.links
        tc = N.new('ShaderNodeTexCoord')

        def lattice(off):
            # 到矩形格 (p, h) 最近格心的距离（格心偏移 off）
            a = N.new('ShaderNodeVectorMath'); a.operation = 'SUBTRACT'
            a.inputs[1].default_value = (off[0], off[1], 0.0)
            L.new(tc.outputs['Object'], a.inputs[0])
            d = N.new('ShaderNodeVectorMath'); d.operation = 'DIVIDE'
            d.inputs[1].default_value = (p, h, 1.0)
            L.new(a.outputs[0], d.inputs[0])
            o = N.new('ShaderNodeVectorMath'); o.operation = 'ADD'
            o.inputs[1].default_value = (0.5, 0.5, 0.0)
            L.new(d.outputs[0], o.inputs[0])
            fr = N.new('ShaderNodeVectorMath'); fr.operation = 'FRACTION'
            L.new(o.outputs[0], fr.inputs[0])
            s = N.new('ShaderNodeVectorMath'); s.operation = 'SUBTRACT'
            s.inputs[1].default_value = (0.5, 0.5, 0.0)
            L.new(fr.outputs[0], s.inputs[0])
            mu = N.new('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY'
            mu.inputs[1].default_value = (p, h, 0.0)
            L.new(s.outputs[0], mu.inputs[0])
            ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
            L.new(mu.outputs[0], ln.inputs[0])
            return ln.outputs['Value']

        d1 = lattice((0.0, 0.0))
        d2 = lattice((p / 2, h / 2))
        mn = N.new('ShaderNodeMath'); mn.operation = 'MINIMUM'
        L.new(d1, mn.inputs[0]); L.new(d2, mn.inputs[1])
        # 孔边 0.42…0.48 mm 之间过渡（少锯齿）
        mr = N.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.00048
        mr.inputs['From Max'].default_value = 0.00041
        L.new(mn.outputs[0], mr.inputs['Value'])
        # 只在底面（法向朝下）开孔，侧面那圈不开
        nz = N.new('ShaderNodeSeparateXYZ')
        geo = N.new('ShaderNodeNewGeometry')
        L.new(geo.outputs['Normal'], nz.inputs[0])
        dn = N.new('ShaderNodeMath'); dn.operation = 'LESS_THAN'
        dn.inputs[1].default_value = -0.9
        L.new(nz.outputs['Z'], dn.inputs[0])
        r = N.new('ShaderNodeMath'); r.operation = 'MULTIPLY'
        L.new(mr.outputs['Result'], r.inputs[0]); L.new(dn.outputs[0], r.inputs[1])
        mask.out = r.outputs[0]
        return r.outputs[0]

    def hole(nt):
        b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        b.inputs['Base Color'].default_value = (0.008, 0.007, 0.006, 1)
        b.inputs['Roughness'].default_value = 0.9
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.4
        bp.inputs['Distance'].default_value = 0.0002
        bp.invert = True
        nt.links.new(mask.out, bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
        return b.outputs['BSDF']

    _insert_mix(m, mask, hole)
    return m


def brow_material(ctx):
    """灯檐型材：古铜副本，在 x ±594 画一道 0.3 mm 的暗缝，读出两端机加工的端盖"""
    name = '香槟古铜·灯檐'
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = ctx.mats['bronze'].copy()
    m.name = name

    def mask(nt):
        N, L = nt.nodes, nt.links
        tc = N.new('ShaderNodeTexCoord')
        sp = N.new('ShaderNodeSeparateXYZ')
        L.new(tc.outputs['Object'], sp.inputs[0])
        ab = N.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'
        L.new(sp.outputs['X'], ab.inputs[0])
        d = N.new('ShaderNodeMath'); d.operation = 'SUBTRACT'
        d.inputs[1].default_value = 0.5942
        L.new(ab.outputs[0], d.inputs[0])
        a2 = N.new('ShaderNodeMath'); a2.operation = 'ABSOLUTE'
        L.new(d.outputs[0], a2.inputs[0])
        mr = N.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.00022
        mr.inputs['From Max'].default_value = 0.00012
        L.new(a2.outputs[0], mr.inputs['Value'])
        # 前角 R15 和这道缝的平面相切的地方（面朝 ±x）缝会摊开成一块，那里淡掉
        geo = N.new('ShaderNodeNewGeometry')
        gn = N.new('ShaderNodeSeparateXYZ')
        L.new(geo.outputs['Normal'], gn.inputs[0])
        gx = N.new('ShaderNodeMath'); gx.operation = 'ABSOLUTE'
        L.new(gn.outputs['X'], gx.inputs[0])
        fd = N.new('ShaderNodeMapRange')
        fd.inputs['From Min'].default_value = 0.35
        fd.inputs['From Max'].default_value = 0.6
        fd.inputs['To Min'].default_value = 1.0
        fd.inputs['To Max'].default_value = 0.0
        L.new(gx.outputs[0], fd.inputs['Value'])
        mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'
        L.new(mr.outputs['Result'], mu.inputs[0]); L.new(fd.outputs['Result'], mu.inputs[1])
        return mu.outputs[0]

    def gap(nt):
        b = nt.nodes.new('ShaderNodeBsdfDiffuse')
        b.inputs['Color'].default_value = (0.012, 0.010, 0.008, 1)
        return b.outputs['BSDF']

    _insert_mix(m, mask, gap)
    return m


def knurl_material(ctx):
    """键帽：古铜副本，帽沿（侧面）上一圈直纹滚花"""
    name = '香槟古铜·键帽滚花'
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = ctx.mats['bronze'].copy()
    m.name = name
    src = ctx.mats['bronze'].node_tree.nodes.get('Principled BSDF')
    base = tuple(src.inputs['Base Color'].default_value) if src else (0.39, 0.28, 0.17, 1)

    def mask(nt):
        N, L = nt.nodes, nt.links
        geo = N.new('ShaderNodeNewGeometry')
        sp = N.new('ShaderNodeSeparateXYZ')
        L.new(geo.outputs['Normal'], sp.inputs[0])
        ab = N.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'
        L.new(sp.outputs['Y'], ab.inputs[0])
        lt = N.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'
        lt.inputs[1].default_value = 0.5
        L.new(ab.outputs[0], lt.inputs[0])
        return lt.outputs[0]

    def knurl(nt):
        N, L = nt.nodes, nt.links
        tc = N.new('ShaderNodeTexCoord')
        sp = N.new('ShaderNodeSeparateXYZ')
        L.new(tc.outputs['Object'], sp.inputs[0])
        at = N.new('ShaderNodeMath'); at.operation = 'ARCTAN2'
        L.new(sp.outputs['Z'], at.inputs[0]); L.new(sp.outputs['X'], at.inputs[1])
        mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'
        mu.inputs[1].default_value = 120.0
        L.new(at.outputs[0], mu.inputs[0])
        sn = N.new('ShaderNodeMath'); sn.operation = 'SINE'
        L.new(mu.outputs[0], sn.inputs[0])
        bp = N.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.6
        bp.inputs['Distance'].default_value = 0.0002
        L.new(sn.outputs[0], bp.inputs['Height'])
        b = N.new('ShaderNodeBsdfPrincipled')
        b.inputs['Base Color'].default_value = base
        b.inputs['Metallic'].default_value = 1.0
        b.inputs['Roughness'].default_value = 0.42
        L.new(bp.outputs['Normal'], b.inputs['Normal'])
        return b.outputs['BSDF']

    _insert_mix(m, mask, knurl)
    return m


# ---------------------------------------------------------------- 按键
def build_keys(ctx, c):
    seat = Acc()
    cap = Acc()
    dots = Acc()
    for k, (kx, kz) in enumerate(KEYS):
        # 铝座：外圈 ⌀44，前面 y −48.2（比布面退一点），内孔 ⌀36.8
        sp = [(18.4, -66.0), (18.4, -48.9), (18.8, -48.3), (21.3, -48.3)]
        sp += [(21.3 + 0.7 * math.sin(a), -48.3 - 0.7 + 0.7 * math.cos(a)) for a in np.linspace(0.2, math.pi / 2, 5)]
        sp += [(22.0, -66.0)]
        v, f = lathe_y(sp, kx, kz, 64, closed=True)
        seat.add(v, f)
        # 键帽：⌀36，外圈顶面 y −47，中间碟面凹 0.8，帽沿倒圆 0.5
        cp = [(0.0, -47.8)]
        for r in np.linspace(1.0, 15.5, 16):
            cp.append((r, -47.0 - 0.8 * (1 - (r / 15.5) ** 2) ** 2))
        cp += [(17.5, -47.0)]
        cp += [(17.5 + 0.5 * math.sin(a), -47.0 - 0.5 + 0.5 * math.cos(a)) for a in np.linspace(0.3, math.pi / 2, 4)]
        cp += [(18.0, -60.0), (0.0, -60.0)]
        v, f = lathe_y(cp, kx, kz, 64)
        cap.add(v, f)
        # 凸点：左键一个，右键两个（⌀1.5 半球）
        offs = [0.0] if k == 0 else [-2.2, 2.2]
        for dx in offs:
            r0 = abs(dx)
            yb_ = -47.0 - 0.8 * (1 - (r0 / 15.5) ** 2) ** 2 - 0.15
            hp = [(0.0, yb_ + 0.75 + 0.15)] + [(0.75 * math.sin(a), yb_ + 0.15 + 0.75 * math.cos(a)) for a in np.linspace(0.25, math.pi / 2, 6)]
            hp += [(0.75, yb_), (0.0, yb_)]
            v, f = lathe_y(hp, kx + dx, kz, 20)
            dots.add(v, f)
    make_obj('按键·铝座', seat.V, seat.F, c, [ctx.mats['alu_dark']], smooth=40.0)
    make_obj('按键·键帽', cap.V, cap.F, c, [knurl_material(ctx)], smooth=40.0)
    make_obj('按键·凸点', dots.V, dots.F, c, [ctx.mats['bronze']], smooth=60.0)


# ---------------------------------------------------------------- 钢支架
def hexprism_y(cx, cz, y0, y1, af):
    r = af / math.sqrt(3)
    pts = [(r * math.cos(a + math.pi / 6), r * math.sin(a + math.pi / 6)) for a in np.linspace(0, 2 * np.pi, 7)[:-1]]
    V = [(cx + x, y0, cz + z) for x, z in pts] + [(cx + x, y1, cz + z) for x, z in pts]
    F = [list(range(6))[::-1], list(range(6, 12))] + [[i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i] for i in range(6)]
    return V, F


def build_brackets(ctx, c):
    """每侧两片 8 mm 钢板（L 形）：翼板贴在床头脚 / 纵梁的背面（y 0），中间夹 4 mm 橡胶垫，腹板往后伸进床头板骨架。
    上片 z −170…−110，下片 z −290…−230"""
    steel = Acc()
    rub = Acc()
    bolt = Acc()
    trim = Acc()
    for s in (-1, 1):
        for z0, z1, zb in ((-290.0, -230.0, -260.0), (-170.0, -110.0, -155.0)):
            xa, xb = sorted((s * 540.0, s * 576.0))
            v, f = box(xa, xb, -12.0, -4.0, z0, z1)           # 翼板
            steel.add(v, f)
            xw0, xw1 = sorted((s * 540.0, s * 548.0))
            v, f = box(xw0, xw1, -100.0, -11.0, z0, z1)       # 腹板
            steel.add(v, f)
            for bx in (s * 558.0, s * 570.0):
                v, f = lathe_y([(0, -4.0), (7.0, -4.0), (7.0, 0.0), (0, 0.0)], bx, zb, 24)   # 橡胶垫 ⌀14 × 4
                rub.add(v, f)
                v, f = hexprism_y(bx, zb, -17.3, -12.0, 13.0)                                 # M8 螺栓头
                bolt.add(v, f)
                v, f = lathe_y([(0, -12.0), (8.0, -12.0), (8.0, -13.6), (0, -13.6)], bx, zb, 24)  # 垫圈
                bolt.add(v, f)
            # 腹板穿过底座布带的地方，一圈炭灰收边
            tx0, tx1 = sorted((s * 536.0, s * 552.0))
            v, f = box(tx0, tx1, -63.2, -61.4, z0 - 4.0, z1 + 4.0)
            trim.add(v, f)
    ob = make_obj('床头板·支架', steel.V, steel.F, c, [ctx.mats['charcoal']], smooth=30.0)
    m = ob.modifiers.new('倒角', 'BEVEL')
    m.width = 1.0 * MM
    m.segments = 2
    m.limit_method = 'ANGLE'
    rb_ = make_obj('床头板·支架橡胶垫', rub.V, rub.F, c, [ctx.mats['rubber_iso']], smooth=40.0)
    bo = make_obj('床头板·支架螺栓', bolt.V, bolt.F, c, [ctx.mats['zinc']], smooth=30.0)
    m = bo.modifiers.new('倒角', 'BEVEL')
    m.width = 0.4 * MM
    m.segments = 1
    m.limit_method = 'ANGLE'
    tr = make_obj('床头板·支架收边', trim.V, trim.F, c, [ctx.mats['charcoal']], smooth=30.0)
    m = tr.modifiers.new('倒角', 'BEVEL')
    m.width = 0.6 * MM
    m.segments = 2
    m.limit_method = 'ANGLE'


# ---------------------------------------------------------------- 灯与驱动
CCT = {2700: (1.0, 0.72, 0.42), 1800: (1.0, 0.45, 0.12)}


def _var(drv, name, ob, prop):
    v = drv.variables.new()
    v.name = name
    v.type = 'SINGLE_PROP'
    v.targets[0].id_type = 'OBJECT'
    v.targets[0].id = ob
    v.targets[0].data_path = f'["{prop}"]'


def _drive(idblock, path, index, ctrl, expr, props):
    fc = idblock.driver_add(path, index) if index is not None else idblock.driver_add(path)
    d = fc.driver
    d.type = 'SCRIPTED'
    for nm, pr in props.items():
        _var(d, nm, ctrl, pr)
    d.expression = expr
    return d


def _color_expr(ch):
    a, b = CCT[2700][ch], CCT[1800][ch]
    return f'{a} + ({b} - {a}) * min(max((2700 - k) / 900, 0), 1)'


def build_lights(ctx, c):
    ctrl = bpy.data.objects.new('床头板·灯控', None)
    ctrl.empty_display_type = 'PLAIN_AXES'
    ctrl.empty_display_size = 0.05
    ctrl.location = (0, -0.2, 0.9)
    c.objects.link(ctrl)
    props = {
        'brow_dim': (0.0, 0.0, 1.0, '灯檐亮度 0…1'),
        'brow_cct': (2700.0, 1800.0, 2700.0, '灯檐色温 K（2700…1800 两路混）'),
        'band_dim': (0.0, 0.0, 1.0, '竖灯面亮度 0…1'),
        'band_cct': (2700.0, 1800.0, 2700.0, '竖灯面色温 K'),
        'brow_w': (30.0, 0.0, 500.0, '灯檐面光满亮时的功率 W'),
        'band_w': (25.0, 0.0, 500.0, '竖灯面面光满亮时的功率 W'),
        'brow_emit': (8.0, 0.0, 100.0, '扩散板自发光满亮时的强度'),
        'band_emit': (6.0, 0.0, 100.0, '竖灯面背光满亮时的强度'),
    }
    for k, (v, lo, hi, desc) in props.items():
        ctrl[k] = float(v)
        ui = ctrl.id_properties_ui(k)
        ui.update(min=lo, max=hi, soft_min=lo, soft_max=hi, description=desc)

    # 灯檐：扩散板下方一盏 1.18 × 0.19 的面光，朝 +Y 偏 30°
    L = bpy.data.lights.new('灯檐面光', 'AREA')
    L.shape = 'RECTANGLE'
    L.size, L.size_y = 1.18, 0.19
    L.spread = math.radians(120)
    L.energy = 0.0
    lo = bpy.data.objects.new('灯檐面光', L)
    lo.location = (0.0, 0.0545, 0.7985)
    lo.rotation_euler = (math.radians(30), 0.0, 0.0)
    c.objects.link(lo)
    # 竖灯面：布面前方一盏 1.2 × 0.29、朝 +Y
    L2 = bpy.data.lights.new('竖灯面面光', 'AREA')
    L2.shape = 'RECTANGLE'
    L2.size, L2.size_y = 1.2, 0.29
    L2.energy = 0.0
    lo2 = bpy.data.objects.new('竖灯面面光', L2)
    lo2.location = (0.0, -0.0455, 0.495)
    lo2.rotation_euler = (math.radians(90), 0.0, 0.0)
    c.objects.link(lo2)
    for ob in (lo, lo2):
        ob.visible_camera = False
        ob.visible_glossy = False

    simple = []
    simple.append(_drive(L, 'energy', None, ctrl, 'dim * w', {'dim': 'brow_dim', 'w': 'brow_w'}))
    simple.append(_drive(L2, 'energy', None, ctrl, 'dim * w', {'dim': 'band_dim', 'w': 'band_w'}))
    for ch in range(3):
        simple.append(_drive(L, 'color', ch, ctrl, _color_expr(ch), {'k': 'brow_cct'}))
        simple.append(_drive(L2, 'color', ch, ctrl, _color_expr(ch), {'k': 'band_cct'}))
    # 自发光材质（fabrics 的 brow_light / band_light）也挂同一组驱动
    for key, dim, cct, e in (('brow_light', 'brow_dim', 'brow_cct', 'brow_emit'), ('band_light', 'band_dim', 'band_cct', 'band_emit')):
        nt = ctx.mats[key].node_tree
        b = nt.nodes.get('Principled BSDF')
        if b is None:
            continue
        p = 'nodes["Principled BSDF"].inputs["Emission Strength"].default_value'
        simple.append(_drive(nt, p, None, ctrl, 'dim * e', {'dim': dim, 'e': e}))
        pc = 'nodes["Principled BSDF"].inputs["Emission Color"].default_value'
        for ch in range(3):
            simple.append(_drive(nt, pc, ch, ctrl, _color_expr(ch), {'k': cct}))
    bad = [d.expression for d in simple if not d.is_simple_expression]
    if bad:
        print('[headboard] 有驱动不是简单表达式（后台渲染时不会算）：', bad)
    return ctrl


# ---------------------------------------------------------------- 入口
def build(ctx):
    if ctx.key != 'flat':
        return
    c = coll('床头板', ctx.static)
    bol, bprof, bR = build_bolster(ctx, c)
    build_lamp(ctx, c)
    build_rail(ctx, c)
    build_lower(ctx, c)
    build_slot(ctx, c)
    build_band(ctx, c)
    build_back(ctx, c)
    build_piping(ctx, c, bR, bprof)
    build_keys(ctx, c)
    cb = coll('灯檐', ctx.static)
    build_brow(ctx, cb)
    build_brackets(ctx, c)
    build_lights(ctx, cb)
    print('[headboard] 床头板、灯檐、按键、支架、两盏灯 建好')
