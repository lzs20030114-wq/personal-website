"""围挡（第二轮，SPEC §21.1）：一圈软包的「浴缸」，床垫坐进去 100。

- 围挡壁：两侧内壁 |x| 668、外面 728（壁厚 60），床尾内壁 y 2070、外面 2130；上沿 z 100（床板面以上 100），
  下沿 z −200（离地 100 的空隙照旧）。同一个截面沿一条平面路径挤出：两侧从床头板前面（y −62）起，
  走过床尾两个转角（内 R40、外 R100，同一个圆心 (±628, 2030)），整圈一块布。
  截面：里面是 20 厚软包，面上是炭灰毛毡（往缝里看只看到深色）；上沿是 R30 的卷边，顶点 z 100，朝外那半边低 4
  （顶面朝外微斜）；外面布绷在海绵上中间略鼓，离卷边 14 一道双针明线；底面炭灰，靠外有一道 14 宽的凹槽，起夜灯装在里面。
  外面一整块布不断；维修从里面进：−X 侧内壁 y 1150…1400 一块磁铁吸住的毛毡板，背板抬起后取下。
- 结构：胶合板盒子，用钢支架挂在床架六只脚上（不落地）。支架在 z −192…−178，
  比床板底面（−25）低 150 以上：会动的床板边往下走的那一段（−25…−175）里没有任何硬件（SPEC §21.1 防夹）。
- 防尘底布：铺在围挡圈里面的底下（z ≈ −194），六只脚的地方剪开；从缝里往下看、从下面那道 100 的空隙往里看，都是深色的布。
- 起夜灯：两侧围挡底面凹槽里的古铜 U 型槽 + 琥珀透镜，每段两盏面光，默认关。
- 床脚：六只脚底的隔振垫（导出的脚已经落到地面 z −300，垫子做成套在它外面的一圈）与方箍。
- 跟着姿态动的：床板分面上材质、小腿板床尾的挡条、背板托架下面的底布、三只触觉换能器（硬件集合）。

不再有：18 厚的薄围板、床尾回边（新围挡离床尾 70，不用再收口）、纵梁上的软挂件。

坐标同站上（毫米），建网格时换成米。静止的件只在 key == 'flat' 时建，挂 ctx.static；其余每个姿态一份。
剖视图（render.py）按名字藏件：围挡壁、明线叫「围板·…」，起夜灯、底布照旧；钢支架另放在「围挡·钢支架」集合里，剖视里看得到。"""
import math
import numpy as np
import bpy
import bmesh
from .common import MM, coll, add_bevel, shade_smooth_by_angle
from . import layout as L

# ---------------------------------------------------------------- 尺寸（毫米，全局数从 layout 取）
X_IN, X_OUT = L.X_IN, L.X_OUT              # 两侧内壁 668、外面 728
WALL_T = L.WALL_T                          # 壁厚 60
X_C = X_IN + WALL_T / 2                    # 截面中线 698
Y_FOOT_IN = L.Y_FOOT_IN                    # 床尾内壁 2070
Z_RIM = L.RIM_Z                            # 上沿最高点 100
Z_BOT = L.SKIRT_BOTTOM                     # 下沿 −200
FLOOR = L.FLOOR_Z                          # 地面 −300
# 两侧壁从哪里起：床头板模块若在 layout 里写了接缝位置（HB_SEAM_Y），就从那里起；否则从床头板让位面 y −62 起
Y_START = (float(L.HB_SEAM_Y) + float(getattr(L, 'HB_SEAM_GAP', 1.5)) / 2) if hasattr(L, 'HB_SEAM_Y') else -62.0
R_IN = 40.0                                # 床尾转角内圆角（外 R100，同一个圆心）
CORNER = (X_IN - R_IN, Y_FOOT_IN - R_IN)   # 转角圆心 (628, 2030)
R_CORNER_C = R_IN + WALL_T / 2             # 截面中线的转角半径 70

# 截面（w = 离截面中线的距离，朝外为正：里面 −30、外面 +30）
HW = WALL_T / 2
ROLL_R = 30.0                              # 上沿卷边 R30
ROLL_ZC = Z_RIM - 28.0                     # 卷边圆心 z 72（朝外那半边再往下压，见 _roll）
ROLL_DROP = 4.0                            # 顶面朝外微斜：外侧切点比里侧低 4
SEAM_OUT_Z = ROLL_ZC - ROLL_DROP - 2.0     # 外面和卷边之间的收口 z 66
FELT_TOP = 58.0                            # 里面：58 以下是炭灰毛毡，以上是卷边包下来的面料，交界处一道收口
CROWN = 1.5                                # 外面中间鼓 1.5（最外仍是 x 728）
STITCH_Z = (SEAM_OUT_Z - 14.0, SEAM_OUT_Z - 17.0)   # 双针明线：离收口 14，两线相隔 3
GROOVE_D, GROOVE_W = 0.5, 0.5              # 明线压出的槽
R_BOT_IN, R_BOT_OUT = 8.0, 12.0            # 下沿里侧、外侧圆角
NOTCH = (-6.0, 8.0, 10.0)                  # 底面凹槽（起夜灯）：w −6…8（x 692…706）、深 10
HEAD_END_R = 1.0                           # 床头端（接床头板两翼）的圆角：第二轮评审改 1（只留一道细缝，不是凹槽）

# 床架的脚（导出几何，见 bed.json 件 0）：x 538…578、y 0…40 / 980…1020 / 2000…2040，管子 z −272…−175，脚底到地面
LEG_X = (538.0, 578.0)
LEG_Y = ((0.0, 40.0), (980.0, 1020.0), (2000.0, 2040.0))
FOOT_X = 558.0
FEET_Y = (20.0, 1000.0, 2020.0)
TUBE_BOTTOM = -272.0                       # 方管下端（下面是调平螺杆和导出的橡胶垫）

# 钢支架：z −192…−178（比床板底面低 153，SPEC §21.1：床板外缘以下 150 之内不放硬件）；胶合板里面在里面软包之后 |x| 688
BR_Z = (-192.0, -178.0)
PLY_IN = X_IN + 20.0                       # 688
PLY_FOOT_IN = Y_FOOT_IN + 20.0             # 2090

NL_SEGS = [(150.0, 940.0), (1020.0, 1900.0)]   # 起夜灯两段，在中间那只脚 y 980 处断开（各自一路电源）
NL_X = X_C + 1.0                               # 灯槽中线 |x| 699（凹槽 692…706）

DUST_Z = Z_BOT + 6.0                       # 防尘底布 z −194：钉在胶合板盒子下沿的里面
HOUSING_R = 21.7                           # 导出的脚底橡胶片（⌀43.4，z −300…−290）


# ---------------------------------------------------------------- 通用小工具
def _rig_matrix(rig):
    """导出的 rigidOf：R 是行主序（frame-rig.ts 第 16 行注释），o 是平移（毫米）→ Blender 4×4（米）"""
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


def _rrect(hx, hy, r, n=6):
    """以原点为中心、半宽 hx、半深 hy、圆角 r 的圆角矩形（逆时针）"""
    pts = []
    for cx, cy, a0 in ((hx - r, hy - r, 0.0), (-hx + r, hy - r, 0.5 * math.pi), (-hx + r, -hy + r, math.pi), (hx - r, -hy + r, 1.5 * math.pi)):
        for t in np.linspace(a0, a0 + 0.5 * math.pi, n):
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts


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


# ---------------------------------------------------------------- 面料
def shell_fabric(ctx):
    """围挡外面的面料：羊毛混纺平纹，暖灰褐（和床头板外壳同一块布，见床头板终稿 §9）。
    材料表里没有这一项时在这里建一份，登记成 ctx.mats['shell_plain']，床头板、风琴褶可以取同一个。
    做法：两组互相垂直的细波纹（经纬，0.55 mm 一根纱）沿 (1,1,1) 方向转过去，在三个坐标面上都看得到纹路；
    混色纱的深浅纤维点、几厘米的明暗起伏、sheen 表现羊毛的绒感。fabrics 的辅助类不在时退成斜纹。"""
    for k in ('shell_plain', 'shell'):
        if k in ctx.mats:
            return ctx.mats[k]
    base, rough, sheen = (0.15, 0.13, 0.11), 0.85, 0.4
    m = None
    try:
        from .fabrics import NB, _fresh, _rot_to
        from .materials import _set
        m, nt, b = _fresh('围挡平纹·暖灰褐')
        if nt is not None:
            nb = NB(nt)
            co = nb.co()
            r1 = nb.mapping(co, rot=_rot_to((1.0, 1.0, 1.0)))
            r2 = nb.mapping(co, rot=_rot_to((1.0, -1.0, 1.0)))
            per = 0.00055
            w1 = nb.wave(r1, per, direction='X', profile='SIN', distortion=0.6, detail=1.5)
            w2 = nb.wave(r2, per * 1.08, direction='X', profile='SIN', distortion=0.6, detail=1.5)
            weave = nb.math('MULTIPLY', w1, w2)
            # 混色纱（heather）：0.5 mm 量级的深浅纤维点，羊毛混纺的那种「麻灰」，不要长条纹（长条纹远看像刮痕）
            hz = nb.noise(co, 1900.0, detail=4.0, rough=0.7)
            hz2 = nb.noise(nb.mapping(co, loc=(0.31, 0.17, 0.53)), 900.0, detail=3.0, rough=0.6)
            heath = nb.math('MULTIPLY', nb.maprange(hz.outputs['Fac'], 0.32, 0.68, 0.80, 1.16),
                            nb.maprange(hz2.outputs['Fac'], 0.35, 0.65, 0.96, 1.04))
            col = nb.mix(1.0, base, nb.math('MULTIPLY', heath, nb.maprange(weave, 0.0, 1.0, 0.90, 1.04)), blend='MULTIPLY')
            n2 = nb.noise(co, 22.0, detail=2.0)
            col = nb.mix(1.0, col, nb.maprange(n2.outputs['Fac'], 0.35, 0.65, 0.975, 1.025), blend='MULTIPLY')
            nb.put(b.inputs['Base Color'], col)
            fib = nb.noise(co, 3200.0, detail=6.0, rough=0.65)
            nrm = nb.bump(weave, 0.35, 0.00025)
            nrm = nb.bump(hz.outputs['Fac'], 0.18, 0.0003, normal=nrm)
            nrm = nb.bump(fib.outputs['Fac'], 0.10, 0.0002, normal=nrm)
            nb.put(b.inputs['Normal'], nrm)
            nb.put(b.inputs['Roughness'], nb.maprange(weave, 0.0, 1.0, rough + 0.04, rough - 0.04))
            _set(b, metal=0.0, sheen=sheen, sheen_rough=0.5, spec=0.35)
            b.inputs['Sheen Tint'].default_value = (*[min(1.0, c * 2.6) for c in base], 1.0)
    except Exception:
        m = None
    if m is None:
        try:
            from .fabrics import _twill
            m = _twill('围挡平纹·暖灰褐', base, rough, sheen)
        except Exception:
            m = ctx.mats.get('twill_taupe') or ctx.mats['twill_oat']
    ctx.mats['shell_plain'] = m
    return m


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


def _mat(ctx, *keys):
    for k in keys:
        if k in ctx.mats:
            return ctx.mats[k]
    raise KeyError(keys)


# ---------------------------------------------------------------- 路径（截面中线，平面上）
def _path_parts():
    cx, cy = CORNER
    segs = [
        ('line', (-X_C, Y_START), (-X_C, cy), (-1.0, 0.0)),
        ('arc', (-cx, cy), math.pi, math.pi / 2),
        ('line', (-cx, cy + R_CORNER_C), (cx, cy + R_CORNER_C), (0.0, 1.0)),
        ('arc', (cx, cy), math.pi / 2, 0.0),
        ('line', (X_C, cy), (X_C, Y_START), (1.0, 0.0)),
    ]
    lens = [math.dist(s[1], s[2]) if s[0] == 'line' else R_CORNER_C * abs(s[3] - s[2]) for s in segs]
    return segs, lens


SEGS, LENS = _path_parts()
CUM = np.concatenate([[0.0], np.cumsum(LENS)])
L_TOTAL = float(CUM[-1])


def path_at(s):
    """s（沿中线的弧长）→ 中线上的点 (x, y)、朝外的水平法向 (nx, ny)、前进方向"""
    s = float(np.clip(s, 0, L_TOTAL))
    k = int(np.clip(np.searchsorted(CUM, s, side='right') - 1, 0, len(SEGS) - 1))
    seg, t = SEGS[k], s - CUM[k]
    if seg[0] == 'line':
        p0, p1, n = seg[1], seg[2], seg[3]
        Ln = LENS[k]
        d = ((p1[0] - p0[0]) / Ln, (p1[1] - p0[1]) / Ln)
        return (p0[0] + d[0] * t, p0[1] + d[1] * t), n, d
    c, a0, a1 = seg[1], seg[2], seg[3]
    sg = 1.0 if a1 > a0 else -1.0
    a = a0 + sg * t / R_CORNER_C
    n = (math.cos(a), math.sin(a))
    return (c[0] + R_CORNER_C * n[0], c[1] + R_CORNER_C * n[1]), n, (-sg * n[1], sg * n[0])


def turn_at(s):
    """沿中线走到 s 时一共转过的角度（两个转角各 π/2）。离中线 w 那层布比中线长 w·θ"""
    s = float(np.clip(s, 0, L_TOTAL))
    th = 0.0
    for k, seg in enumerate(SEGS):
        if seg[0] != 'arc':
            continue
        a, b = CUM[k], CUM[k + 1]
        th += (min(s, b) - a) / R_CORNER_C if s > a else 0.0
    return th


def _ring_s(s0, s1):
    """截面放在哪些弧长上：直段每 120 一圈，转角每 3.75° 一圈"""
    out = [s0, s1]
    for k, seg in enumerate(SEGS):
        a, b = CUM[k], CUM[k + 1]
        lo, hi = max(a, s0), min(b, s1)
        if hi <= lo:
            continue
        if seg[0] == 'arc':
            out.extend(np.linspace(a, b, 25))
        else:
            n = max(1, int(math.ceil((hi - lo) / 120.0)))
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
def _groove(z, centers, depth, w):
    g = np.zeros_like(np.asarray(z, dtype=float))
    for c in centers:
        g += depth * np.exp(-((np.asarray(z) - c) / w) ** 2)
    return g


def face_w(z, fade=1.0):
    """外面（含鼓度与明线槽）在高度 z 处的 w"""
    lo, hi = Z_BOT + R_BOT_OUT, SEAM_OUT_Z - 1.5
    t = 2 * (np.asarray(z, dtype=float) - lo) / (hi - lo) - 1
    return HW - CROWN + CROWN * (1 - t * t) - fade * _groove(z, STITCH_Z, GROOVE_D, GROOVE_W)


def _roll_pt(a):
    """上沿卷边：a 从 0（外侧切点）到 π（里侧切点）；朝外那半边按 (1+cos a)/2 往下压，顶面朝外微斜"""
    return (ROLL_R * math.cos(a), ROLL_ZC + ROLL_R * math.sin(a) - ROLL_DROP * (1 + math.cos(a)) / 2)


def _profile_base():
    """闭合截面（w, z）与每段（点 i → i+1）的材质：0 面料 · 1 毛毡 · 2 炭灰底面。
    顺序：外面往上 → 收口 → 卷边（外 → 顶 → 里）→ 里面往下（58 处收口，以下毛毡）→ 里侧下圆角 → 底面（含凹槽）→ 外侧下圆角"""
    P, M = [], []

    def add(w, z, m):
        P.append((float(w), float(z)))
        M.append(m)

    # 外面
    lo, hi = Z_BOT + R_BOT_OUT, SEAM_OUT_Z - 1.5
    zs = list(np.linspace(lo, hi, 28))
    for zc in STITCH_Z:
        zs.extend(zc + np.linspace(-1.4, 1.4, 11))
    for z in sorted(set(round(float(z), 4) for z in zs)):
        add(face_w(z), z, 0)
    # 收口：外面最上沿 → 往里收 1.2 → 卷边外侧切点
    add(HW - 1.4, SEAM_OUT_Z - 0.4, 0)
    add(HW - 1.3, SEAM_OUT_Z + 0.9, 0)
    # 卷边
    for a in np.linspace(0.06, math.pi, 34):
        add(*_roll_pt(a), 0)
    # 里面往下：从卷边里侧切点（z 72）到毛毡收口，再到下圆角
    for z in np.linspace(ROLL_ZC - 2.0, FELT_TOP + 2.0, 4):
        add(-HW, z, 0)
    add(-HW + 0.7, FELT_TOP + 0.6, 0)        # 收口：往外（墙里）退 0.7，不往缝里凸
    add(-HW + 0.7, FELT_TOP - 0.6, 1)
    for z in np.linspace(FELT_TOP - 2.0, Z_BOT + R_BOT_IN, 16):
        add(-HW, z, 1)
    for a in np.linspace(math.pi, 1.5 * math.pi, 7)[1:]:
        add(-HW + R_BOT_IN + R_BOT_IN * math.cos(a), Z_BOT + R_BOT_IN + R_BOT_IN * math.sin(a), 1 if a < 1.45 * math.pi else 2)
    # 底面（炭灰）与起夜灯凹槽
    n0, n1, nd = NOTCH
    add(n0 - 0.8, Z_BOT, 2)
    add(n0, Z_BOT + 0.8, 2)
    add(n0, Z_BOT + nd, 2)
    add(n1, Z_BOT + nd, 2)
    add(n1, Z_BOT + 0.8, 2)
    add(n1 + 0.8, Z_BOT, 2)
    for a in np.linspace(1.5 * math.pi, 2 * math.pi, 7):
        add(HW - R_BOT_OUT + R_BOT_OUT * math.cos(a), Z_BOT + R_BOT_OUT + R_BOT_OUT * math.sin(a), 2 if a < 1.7 * math.pi else 0)
    return np.array(P), np.array(M, dtype=int)


PROF, PROF_M = _profile_base()


def _profile(d=0.0):
    """往里退 d 的截面（端头圆角用）：每个点沿截面的外法向往里挪 d；明线槽、收口随 d 抹平"""
    if d <= 1e-9:
        return PROF.copy()
    P = PROF
    n = len(P)
    prv, nxt = np.roll(P, 1, axis=0), np.roll(P, -1, axis=0)
    t = nxt - prv
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-12
    nrm = np.stack([t[:, 1], -t[:, 0]], axis=1)
    # 外法向：用面积符号定方向
    area = 0.5 * np.sum(P[:, 0] * nxt[:, 1] - nxt[:, 0] * P[:, 1])
    if area < 0:
        nrm = -nrm
    return P - nrm * d


def wall_section():
    """给别的模块（床头板两翼与围挡接缝处）抄截面：(n,2) 的 (u, z)，u = 从内壁往外量（内壁 0、外面 60）"""
    return np.stack([PROF[:, 0] + HW, PROF[:, 1]], axis=1)


def _place(prof, s):
    (px, py), (nx, ny), _ = path_at(s)
    w, z = prof[:, 0], prof[:, 1]
    return np.stack([px + w * nx, py + w * ny, z], axis=1)


def _wall_piece(s0, s1, r0, r1):
    """一段围挡：s0…s1，两端按半径 r0 / r1 收圆、封口。返回 V, F, 面材质, UV（米：沿路径、沿截面）"""
    rings, ss = [], []
    steps = np.radians([90, 70, 50, 30, 12, 0])
    for ph in steps:
        P = _profile(r0 * (1 - math.cos(ph)))
        s = s0 + r0 * (1 - math.sin(ph))
        rings.append(_place(P, s)); ss.append(s)
    for s in _ring_s(s0 + r0, s1 - r1)[1:-1]:
        rings.append(_place(PROF, s)); ss.append(s)
    for ph in steps[::-1]:
        P = _profile(r1 * (1 - math.cos(ph)))
        s = s1 - r1 * (1 - math.sin(ph))
        rings.append(_place(P, s)); ss.append(s)
    R = np.array(rings)
    V, F = _loft(R)
    nr, npt = R.shape[0], R.shape[1]
    mats = list(PROF_M) * (nr - 1)
    F.append(list(range(npt))[::-1]); mats.append(0)
    last = (nr - 1) * npt
    F.append(list(range(last, last + npt))); mats.append(0)
    seg = np.linalg.norm(np.diff(np.vstack([PROF, PROF[:1]]), axis=0), axis=1)
    pv = np.concatenate([[0.0], np.cumsum(seg)[:-1]]) * MM
    th = [turn_at(x) for x in ss]
    uv = [((ss[i] + PROF[j, 0] * th[i]) * MM + 0.5, pv[j] + 0.5) for i in range(nr) for j in range(npt)]
    return list(map(tuple, V)), F, mats, uv


def _stitches(s0, s1):
    """双针明线：沿外面槽底一针一针（周期 3.5、占空 65%）"""
    per, dash = 3.5, 2.3
    centers = np.arange(s0 + 8.0, s1 - 8.0, per)
    if len(centers) == 0:
        return [], []
    nl, nc = 5, 6
    tl = np.linspace(-0.5, 0.5, nl)
    taper = np.array([0.15, 0.85, 1.0, 0.85, 0.15])
    sink = np.array([0.15, 0.0, 0.0, 0.0, 0.15])
    th = np.linspace(0, 2 * np.pi, nc, endpoint=False)
    a_n, a_z = 0.26, 0.46
    allV, allF = [], []
    base = 0
    for zc in STITCH_Z:
        wc = float(face_w(zc)) - 0.02
        for c in centers:
            for i, tt in enumerate(tl):
                (px, py), (nx, ny), _ = path_at(c + tt * dash)
                r = taper[i]
                for a in th:
                    w = wc - sink[i] + a_n * r * math.cos(a)
                    allV.append((px + w * nx, py + w * ny, zc + a_z * r * math.sin(a)))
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
    """围挡外面是一整块布、一圈不断（第一轮的外侧维修缝在主图里读成三块拼板，取消）；
    维修从里面进：见 build_service_hatch"""
    return [(0.0, L_TOTAL, HEAD_END_R, HEAD_END_R, '一圈')]


def build_walls(ctx, c):
    mats = [shell_fabric(ctx), ctx.mats['felt'], _mat(ctx, 'charcoal')]
    obs = []
    stV, stF = [], []
    for s0, s1, r0, r1, nm in _pieces():
        V, F, M, uv = _wall_piece(s0, s1, r0, r1)
        ob = _obj(f'围板·{nm}', V, F, c, mats, M, smooth=55.0, uv=uv)
        obs.append(ob)
        sv, sf = _stitches(s0, s1)
        o = len(stV)
        stV.extend(sv)
        stF.extend([[o + i for i in f] for f in sf])
    _obj('围板·明线', stV, stF, c, [_mat(ctx, 'twill_taupe', 'twill_oat')], smooth=80.0)
    return obs


# ---------------------------------------------------------------- 维修口（里面）
HATCH_Y = (1150.0, 1400.0)       # −X 侧，两只脚之间
HATCH_Z = (-160.0, 40.0)


def build_service_hatch(ctx, c):
    """−X 侧内壁上一块可拆的毛毡软包板（250 × 200，四颗磁铁吸在胶合板上），背板抬起后伸手从缝里取下来，
    够得到控制盒和推杆的线。从外面看不到；里面只看到一圈 1.2 宽的细缝（深色橡胶压条），压条贴着内壁面"""
    acc = _Acc()
    x = -(X_IN - 0.6)           # 压条面比内壁面往缝里多 0.6（0.08 时和内壁共面闪烁；缝 28 → 27.4，仍 ≥ 25）
    y0, y1 = HATCH_Y
    z0, z1 = HATCH_Z
    w, r = 1.2, 6.0
    # 圆角矩形的中线，沿 y-z 平面
    hy, hz = (y1 - y0) / 2, (z1 - z0) / 2
    cy, cz = (y0 + y1) / 2, (z0 + z1) / 2
    outer = _rrect(hy + w / 2, hz + w / 2, r + w / 2, 6)
    inner = _rrect(hy - w / 2, hz - w / 2, r - w / 2, 6)
    n = len(outer)
    V = [(x, cy + p, cz + q) for p, q in outer] + [(x, cy + p, cz + q) for p, q in inner]
    F = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    acc.add(V, F, 0)
    return _obj('围板·维修口压条', acc.V, acc.F, c, [ctx.mats['rubber']], acc.M, smooth=None)


# ---------------------------------------------------------------- 钢支架
def _bolt_x(acc, x_face, y, z, sgn, m_head, m_wash):
    """沿 x 打的六角头螺栓（带垫圈），头在 x_face 外侧（sgn = 头朝哪边）"""
    V, F = _lathe([(0, 0), (6.0, 0), (6.0, 1.2), (0, 1.2)], 24)
    acc.add([(x_face + sgn * vz, y + vx, z + vy) for vx, vy, vz in V], F, m_wash)
    hx = [(4.6 * math.cos(t), 4.6 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 7)[:-1]]
    V = [(x_face + sgn * 1.2, y + p, z + q) for p, q in hx] + [(x_face + sgn * 4.6, y + p, z + q) for p, q in hx]
    F = [[5, 4, 3, 2, 1, 0], [6, 7, 8, 9, 10, 11]] + [[i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i] for i in range(6)]
    acc.add(V, F, m_head)


def _bolt_y(acc, y_face, x, z, sgn, m_head, m_wash):
    V, F = _lathe([(0, 0), (6.0, 0), (6.0, 1.2), (0, 1.2)], 24)
    acc.add([(x + vx, y_face + sgn * vz, z + vy) for vx, vy, vz in V], F, m_wash)
    hx = [(4.6 * math.cos(t), 4.6 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 7)[:-1]]
    V = [(x + p, y_face + sgn * 1.2, z + q) for p, q in hx] + [(x + p, y_face + sgn * 4.6, z + q) for p, q in hx]
    F = [[5, 4, 3, 2, 1, 0], [6, 7, 8, 9, 10, 11]] + [[i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i] for i in range(6)]
    acc.add(V, F, m_head)


def _arm(acc, a0, a1, axis, cy, cz, hw, hz, t, m):
    """矩形空心管（壁厚 t），沿 axis（'x' 或 'y'）从 a0 到 a1；截面中心 (cy, cz)（另两个坐标），半宽 hw、半高 hz、四角 R2"""
    outer = _rrect(hw, hz, 2.0, 4)
    inner = _rrect(hw - t, hz - t, 1.0, 4)
    n = len(outer)
    rings = []
    for a in (a0, a1):
        for P in (outer,):
            rings.append([(a, cy + p, cz + q) for p, q in P])
    V = rings[0] + rings[1] + [(a0, cy + p, cz + q) for p, q in inner] + [(a1, cy + p, cz + q) for p, q in inner]
    F = []
    for i in range(n):
        j = (i + 1) % n
        F.append([i, j, n + j, n + i])                       # 外壁
        F.append([2 * n + j, 2 * n + i, 3 * n + i, 3 * n + j])  # 内壁
        F.append([2 * n + i, 2 * n + j, j, i])               # 起端端面
        F.append([n + i, n + j, 3 * n + j, 3 * n + i])        # 末端端面
    if axis == 'y':
        V = [(p, a, q) for a, p, q in V]
    acc.add(V, F, m)


def _vbolt(acc, x, y, z, m=1):
    """竖着的 M6 螺钉头（从下往上拧），头在 z 下面"""
    V, F = _lathe([(0, z - 3.6), (5.0, z - 3.6), (5.0, z), (0, z)], 20, x, y)
    acc.add(V, F, m)


def build_brackets(ctx, c):
    """围挡挂在床架上（第二轮评审改）：
    - 支臂不再从软包内壁穿进去（那是人坐的地方，22 高的法兰、两颗并排的螺钉，没有力臂），改从围挡看不见的底面进：
      一根 30 × 12 扁钢在围挡下沿以下（z −214…−202）横过去，末端一块竖角钢（x 688…692，高 110，z −202…−92）
      贴着胶合板芯的里面，两颗木螺钉上下相隔 80（力臂够）；
    - 挂点：两侧中间那只脚（y 1000）与床尾两只脚（y 2020）各一个，另从纵梁下面在 y 1500 各加一个；
      床尾壁中间从床尾横梁下面加一个。床头那两只脚（y 20）不挂：那里是床头板的两翼，归床头板的挂件；
    - 全在 z −214…−175：床板外缘以下 150 之内没有硬件（SPEC §21.1）。钢件炭灰粉末喷涂，螺钉暗色镀锌"""
    acc = _Acc()   # 0 粉末喷涂 1 暗镀锌 2 橡胶
    za, zb = -214.0, -202.0          # 扁钢
    zt0, zt1 = -202.0, -92.0         # 竖角钢
    xt0, xt1 = PLY_IN, PLY_IN + 4.0  # 688…692（起夜灯凹槽从 692 起）
    plate_z = (-232.0, -180.0)
    def side_arm(sx, yc, from_leg):
        if from_leg:
            # 夹板（脚外面 x 578…583），两颗螺栓
            V, F = _box(LEG_X[1], LEG_X[1] + 5.0, yc - 18.0, yc + 18.0, *plate_z)
            acc.add([(sx * v[0], v[1], v[2]) for v in V], F, 0)
            for zz in (-221.0, -192.0):
                _bolt_x_s(acc, sx, LEG_X[1] + 5.0, yc, zz)
            x0 = LEG_X[1]
        else:
            # 从纵梁底面吊下来：方管垫块 + 橡胶垫 + 两颗 M6
            V, F = _box(LEG_X[0] + 4.0, LEG_X[1] - 4.0, yc - 13.0, yc + 13.0, zb, -179.0)
            acc.add([(sx * v[0], v[1], v[2]) for v in V], F, 0)
            V, F = _box(LEG_X[0] + 4.0, LEG_X[1] - 4.0, yc - 13.0, yc + 13.0, -179.0, -175.0)
            acc.add([(sx * v[0], v[1], v[2]) for v in V], F, 2)
            for bx in (550.0, 566.0):
                _vbolt(acc, sx * bx, yc, za)
            x0 = LEG_X[0] + 4.0
        V, F = _box(x0, xt1, yc - 15.0, yc + 15.0, za, zb)
        acc.add([(sx * v[0], v[1], v[2]) for v in V], F, 0)
        V, F = _box(xt0, xt1, yc - 15.0, yc + 15.0, zt0, zt1)
        acc.add([(sx * v[0], v[1], v[2]) for v in V], F, 0)
        for zz in (-180.0, -100.0):
            _bolt_x_s(acc, sx, xt0, yc, zz, head=False)
    for sx in (-1, 1):
        side_arm(sx, sum(LEG_Y[1]) / 2, True)
        side_arm(sx, sum(LEG_Y[2]) / 2, True)
        side_arm(sx, 1500.0, False)
    # 床尾壁中间：从床尾横梁（y 1989…2041）下面吊一个，往 +y 走到床尾壁胶合板芯
    yb0 = 2041.0 - 4.0
    V, F = _box(-13.0, 13.0, 1993.0, yb0, zb, -179.0)
    acc.add(V, F, 0)
    V, F = _box(-13.0, 13.0, 1993.0, yb0, -179.0, -175.0)
    acc.add(V, F, 2)
    V, F = _box(-15.0, 15.0, 1993.0, PLY_FOOT_IN + 4.0, za, zb)
    acc.add(V, F, 0)
    V, F = _box(-15.0, 15.0, PLY_FOOT_IN, PLY_FOOT_IN + 4.0, zt0, zt1)
    acc.add(V, F, 0)
    for zz in (-180.0, -100.0):
        _bolt_y(acc, PLY_FOOT_IN, 0.0, zz, -1, 1, 1)
    for by in (2005.0, 2025.0):
        _vbolt(acc, 0.0, by, za)
    ob = _obj('围挡·钢支架', acc.V, acc.F, c,
              [ctx.mats['powder'], _mat(ctx, 'zinc_dark', 'zinc'), ctx.mats['rubber_iso']], acc.M, smooth=40.0)
    add_bevel(ob, 0.6, segments=2, angle_deg=40)
    return ob


def _bolt_x_s(acc, sx, x_face, y, z, head=True):
    """在 ±x 侧打螺栓：头朝外（远离床中线）；head=False 时是法兰板上的木螺钉（扁头，朝床里）"""
    if head:
        sub = _Acc()
        _bolt_x(sub, x_face, y, z, 1, 1, 1)
        o = len(acc.V)
        acc.V.extend([(sx * v[0], v[1], v[2]) for v in sub.V])
        acc.F.extend([[o + i for i in f] for f in sub.F])
        acc.M.extend(sub.M)
    else:
        V, F = _lathe([(0, 0), (5.0, 0), (4.6, 1.0), (0, 1.6)], 20)
        acc.add([(sx * (x_face - vz), y + vx, z + vy) for vx, vy, vz in V], F, 1)


# ---------------------------------------------------------------- 起夜灯
def _channel_segments(side):
    """起夜灯槽：两段，在中间那只脚（y 980）处断开，各走一路电源"""
    return list(NL_SEGS)


def build_night_light(ctx, c):
    """灯槽装在围挡底面的凹槽里（x 692…706），开口朝下；灯板退进 6，磨砂透镜略鼓。
    站着看不到灯珠，只看到围挡外面地上一道琥珀色的光"""
    acc = _Acc()       # 0 古铜 1 琥珀透镜 2 炭灰（灯板）
    x0, x1 = NL_X - 6.0, NL_X + 6.0
    zb = Z_BOT + 0.6
    zt = zb + 9.0
    for side in (-1, 1):
        for y0, y1 in _channel_segments(side):
            sec = [(x1, zb), (x1, zt), (x0, zt), (x0, zb), (x0 + 1, zb), (x0 + 1, zt - 1), (x1 - 1, zt - 1), (x1 - 1, zb)]
            ring0 = [(side * x, y0 + 1.0, z) for x, z in sec]
            ring1 = [(side * x, y1 - 1.0, z) for x, z in sec]
            V, F = _loft(np.array([ring0, ring1], dtype=float))
            n = len(sec)
            F.append(list(range(n))[::-1])
            F.append(list(range(n, 2 * n)))
            acc.add(list(map(tuple, V)), F, 0)
            for ya, yb in ((y0, y0 + 1.2), (y1 - 1.2, y1)):
                V, F = _box(x0, x1, ya, yb, zb, zt)
                acc.add([(side * v[0], v[1], v[2]) for v in V], F, 0)
            V, F = _box(x0 + 1.2, x1 - 1.2, y0 + 1.2, y1 - 1.2, zt - 2.0, zt - 1.0)
            acc.add([(side * v[0], v[1], v[2]) for v in V], F, 2)
            zl = zt - 6.0
            sec = [(x0 + 1.3, zt - 2.0), (x0 + 1.3, zl), (x0 + 2.6, zl - 0.7), (NL_X, zl - 1.0), (x1 - 2.6, zl - 0.7), (x1 - 1.3, zl), (x1 - 1.3, zt - 2.0)]
            ring0 = [(side * x, y0 + 1.2, z) for x, z in sec]
            ring1 = [(side * x, y1 - 1.2, z) for x, z in sec]
            V, F = _loft(np.array([ring0, ring1], dtype=float))
            n = len(sec)
            F.append(list(range(n))[::-1])
            F.append(list(range(n, 2 * n)))
            acc.add(list(map(tuple, V)), F, 1)
    ob = _obj('起夜灯·槽与透镜', acc.V, acc.F, c, [ctx.mats['bronze'], ctx.mats['amber'], _mat(ctx, 'charcoal')], acc.M, smooth=40.0)
    add_bevel(ob, 0.3, segments=2, angle_deg=40)
    # 每段两盏面光，朝下，默认关（hide_render）；夜景里把 hide_render 关掉、amber 发光强度调到 2。
    # 一盏窄条 spread 120°（主光），一盏宽一点、很弱的 spread 170°（把光斑的边抹开）
    lc = coll('起夜灯·灯光', c)
    for side in (-1, 1):
        for k, (y0, y1) in enumerate(NL_SEGS):
            for nm, sy, spread, e, dz in (('', 0.01, 120, 1.6, -0.6), ('·柔光', 0.024, 170, 0.7, -0.4)):
                Lt = bpy.data.lights.new(f'起夜灯·{"−X" if side < 0 else "+X"}·{k + 1}{nm}', 'AREA')
                Lt.shape = 'RECTANGLE'
                Lt.size = (y1 - y0) * MM
                Lt.size_y = sy
                Lt.energy = e
                Lt.spread = math.radians(spread)
                try:
                    Lt.use_temperature = True
                    Lt.temperature = 2200
                except Exception:
                    Lt.color = (1.0, 0.56, 0.24)
                Lt.use_shadow = True
                o = bpy.data.objects.new(Lt.name, Lt)
                lc.objects.link(o)
                o.location = (side * NL_X * MM, (y0 + y1) / 2 * MM, (Z_BOT + dz) * MM)
                o.rotation_euler = (0.0, 0.0, math.pi / 2)
                o.hide_render = True
                o.hide_viewport = True
                try:
                    o.visible_camera = False
                except Exception:
                    pass
                o['夜景打开'] = 'hide_render = False；材质 amber 的 Emission Strength = 2'
    return ob


# ---------------------------------------------------------------- 床脚隔振垫
def _ring_solid(levels, cx, cy):
    """levels: [(半宽, 圆角, z)…] 沿截面走一圈，首尾相连成一个闭合的方环"""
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
    """导出的脚底是一片 ⌀43 的橡胶（z −300…−290），这里在它外面套一圈：⌀70 的氯丁橡胶垫（中间让出那片），
    垫在一只 1 mm 黑色钢杯里（杯沿 3 mm）；方管脚底套一圈 10 高的香槟古铜方箍"""
    acc = _Acc()   # 0 橡胶 1 黑钢 2 古铜
    f = FLOOR
    rr = HOUSING_R + 0.3
    pad = [(rr, f + 0.6), (33.6, f + 0.6), (34.6, f + 1.4), (35.0, f + 3.5), (34.8, f + 7.6), (34.0, f + 9.4),
           (32.6, f + 10.0), (rr + 2.0, f + 10.0), (rr + 0.6, f + 9.7), (rr, f + 9.0)]
    cup = [(rr, f + 0.02), (35.6, f + 0.02), (36.4, f + 0.25), (36.7, f + 1.0), (36.7, f + 3.4), (36.45, f + 4.05),
           (35.9, f + 4.25), (35.55, f + 3.9), (35.45, f + 1.1), (35.4, f + 0.6), (rr, f + 0.6)]
    ferrule = [(21.1, 1.6, TUBE_BOTTOM), (21.1, 1.6, TUBE_BOTTOM + 9.6), (20.7, 1.3, TUBE_BOTTOM + 10.0),
               (20.02, 1.0, TUBE_BOTTOM + 10.0), (20.02, 1.0, TUBE_BOTTOM)]
    for sx in (-1, 1):
        for y in FEET_Y:
            for prof, m in ((pad, 0), (cup, 1)):
                V, F = _lathe(prof + [prof[0]], 56, sx * FOOT_X, y)
                acc.add(V, F, m)
            V, F = _ring_solid(ferrule, sx * FOOT_X, y)
            acc.add(V, F, 2)
    # 方箍改哑光黑漆（第二轮评审：古铜亮环把视线拉到地面，读成五金件）
    return _obj('床脚·隔振垫与钢杯', acc.V, acc.F, c, [ctx.mats['rubber_iso'], ctx.mats['powder'], ctx.mats['motor']], acc.M, smooth=50.0)


# ---------------------------------------------------------------- 防尘底布
DUST_X = X_IN - 1.0                 # 离软包内壁 1
DUST_Y = (-60.0, Y_FOOT_IN - 1.0)   # 从床头板让位面（y −62）铺到床尾内壁；两侧壁从哪里起不影响它
LEG_CUT = LEG_X[0] - 2.5            # 床脚处剪开（脚 538…578，各让 2.5）
LEG_CUT_Y = [(DUST_Y[0], LEG_Y[0][1] + 2.5), (LEG_Y[1][0] - 2.5, LEG_Y[1][1] + 2.5), (LEG_Y[2][0] - 2.5, LEG_Y[2][1] + 2.5)]


def build_dust_cover(ctx, c):
    """围挡圈里面底下的炭灰防尘无纺布：从缝里往下看、从下面那 100 mm 空隙往里看，看到的是一块深色的布，
    看不到地面、床脚和机构。六只脚的地方剪开（剪口套一圈橡胶护边）。中间自重下垂约 5 mm（最低仍在围挡下沿以上）；四边每 75 mm 一个钉，钉之间略垂"""
    xs = sorted(set([round(float(v), 3) for v in np.linspace(-DUST_X, DUST_X, 44)] + [-LEG_CUT, LEG_CUT]))
    ys = [round(float(v), 3) for v in np.linspace(DUST_Y[0], DUST_Y[1], 72)]
    for a, b in LEG_CUT_Y:
        ys += [a, b]
    ys = sorted(set(v for v in ys if DUST_Y[0] <= v <= DUST_Y[1]))
    nx, ny = len(xs), len(ys)
    Ly = DUST_Y[1] - DUST_Y[0]

    def z_at(x, y):
        sag = 5.0 * (1 - (x / DUST_X) ** 2) * math.sin(math.pi * (y - DUST_Y[0]) / Ly) ** 0.8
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
    ob = _obj('底布·防尘无纺布', V, F, c, [_nonwoven(ctx, 'dustcover', '炭灰无纺布', (0.02, 0.019, 0.018))], smooth=60.0)
    sol = ob.modifiers.new('厚度', 'SOLIDIFY')
    sol.thickness = 0.8 * MM
    sol.offset = 0.0
    return ob


# ---------------------------------------------------------------- 跟着姿态动的
def assign_board_materials(ctx):
    """床板：板面胶合板、四边炭灰染色板边、板底炭灰（逐面上材质，几何不动）。
    导出的板件除了板面以外的面是反着绕的（法向朝里），先统一成朝外，免得倒角修改器的加硬法向和平滑出错。"""
    ply, edge, under = ctx.mats['ply'], ctx.mats['board_edge'], _mat(ctx, 'charcoal')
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
    """小腿板床尾端的挡条：12 mm 铝芯包 1 mm 灰褐毛毡，y 2000…2012、z −25…40，跟着小腿板（最远滑到 y 2040，离床尾内壁 30）。
    铝芯做成 L 形，下面一条翼板贴在小腿板板底，三颗黑色沉头螺钉从下往上拧进板里，站着看不见"""
    acc = _Acc()   # 0 毛毡 1 黑阳极铝 2 黑螺钉
    x1 = 585.0
    sec = [(x, z) for x, z in _arc(2006.0, 34.0, 6.0, 0, math.pi, 10)]
    sec += [(2000.0, -21.5), (2000.6, -24.4), (2003.0, -25.0), (2009.0, -25.0), (2011.4, -24.4), (2012.0, -21.5)]
    yz = np.array(sec)
    rings = []
    for x, sc in ((-x1, 0.0), (-x1 + 1.5, 0.6), (-x1 + 4.5, 0.9), (-x1 + 9.0, 1.0), (x1 - 9.0, 1.0), (x1 - 4.5, 0.9), (x1 - 1.5, 0.6), (x1, 0.0)):
        cy, cz = 2006.0, (-25.0 + 40.0) / 2
        ys = cy + (yz[:, 0] - cy) * (0.55 + 0.45 * sc)
        zs = cz + (yz[:, 1] - cz) * (0.93 + 0.07 * sc)
        rings.append(np.stack([np.full(len(yz), x), ys, zs], axis=1))
    V, F = _loft(np.array(rings))
    n = len(yz)
    F.append(list(range(n))[::-1])
    last = (len(rings) - 1) * n
    F.append(list(range(last, last + n)))
    acc.add(list(map(tuple, V)), F, 0)
    P = _rrect(520.0, 9.0, 4.0)
    nP = len(P)
    V = [(x, 1992.0 + y, -27.4) for x, y in P] + [(x, 1992.0 + y, -25.02) for x, y in P]
    F = [list(range(nP))[::-1], list(range(nP, 2 * nP))] + [[i, (i + 1) % nP, nP + (i + 1) % nP, nP + i] for i in range(nP)]
    acc.add(V, F, 1)
    for x in (-380.0, 0.0, 380.0):
        V, F = _lathe([(0, -27.5), (3.6, -27.5), (3.6, -27.3), (2.0, -26.4), (0, -26.4)], 20, x, 1992.0)
        acc.add(V, F, 2)
    ob = _obj(f'挡条·{ctx.key}', acc.V, acc.F, c,
              [_nonwoven(ctx, 'felt_taupe', '灰褐毛毡', (0.19, 0.15, 0.11), 1.0, 0.35), ctx.mats['alu_dark'], _mat(ctx, 'charcoal')],
              acc.M, smooth=45.0)
    ob.matrix_world = _board_matrix(ctx, 'leg', ctx.pose['bodies']['leg'])
    return ob


UNDER_Z = -157.6         # 底布贴在托架最低处（立柱底 −155，堵头 −157）下面
UNDER_X = 451.0          # 托架纵管外面 x 448，让 3
UNDER_Y = (33.0, 760.0)  # 床头端那根立柱前面 40，往后到 760（髋处不动的圆弧槽板从 761 起）
HEAD_FLAP_LOW = -118.0   # 床头端那片布：在 |x| < 394 那段只到 −118（上面是 T、Pp 板底的圆弧槽板）
HEAD_FLAP_X = 394.0


def build_back_undercover(ctx, c):
    """背板托架（方管）下面钉一块炭灰无纺布，两侧和床头端各折上去一片，像电动床背板下面的防尘布；
    立柱顶的方口加黑色塑料堵头。跟着背板托架（body B）动；剖视图里和围挡一起藏"""
    acc = _Acc()   # 0 无纺布 1 塑料堵头
    sec = [(-UNDER_X, -48.0), (-UNDER_X, -100.0), (-UNDER_X, -153.0), (-UNDER_X + 1.2, -156.5), (-UNDER_X + 4.5, UNDER_Z)]
    sec += [(x, UNDER_Z) for x in np.linspace(-UNDER_X + 30, UNDER_X - 30, 13)]
    sec += [(UNDER_X - 4.5, UNDER_Z), (UNDER_X - 1.2, -156.5), (UNDER_X, -153.0), (UNDER_X, -100.0), (UNDER_X, -48.0)]
    ys = np.linspace(UNDER_Y[0], UNDER_Y[1], 26)
    rings = []
    for y in ys:
        t = (y - UNDER_Y[0]) / (UNDER_Y[1] - UNDER_Y[0])
        ring = []
        for x, z in sec:
            sag = 3.0 * (1 - (x / UNDER_X) ** 2) * (0.6 + 0.4 * math.sin(math.pi * t)) if z <= UNDER_Z + 0.01 else 0.0
            ring.append((x, y, z - sag))
        rings.append(ring)
    V, F = _loft(np.array(rings), closed=False)
    acc.add(list(map(tuple, V)), F, 0)
    yh = UNDER_Y[0]
    top = [(-UNDER_X, -48.0), (-HEAD_FLAP_X, -48.0), (-HEAD_FLAP_X + 4, HEAD_FLAP_LOW), (HEAD_FLAP_X - 4, HEAD_FLAP_LOW),
           (HEAD_FLAP_X, -48.0), (UNDER_X, -48.0)]
    xs = [p[0] for p in top]
    Vh = [(x, yh, z) for x, z in top] + [(x, yh, UNDER_Z - 0.3) for x in xs]
    nt = len(top)
    acc.add(Vh, [[i, i + 1, nt + i + 1, nt + i] for i in range(nt - 1)], 0)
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
    acc = _Acc()   # 0 黑阳极铝 1 EPDM 2 钢螺钉 3 线缆橡胶 4 铝
    R = d / 2
    z0 = -25.0
    zg = z0 - 1.5
    fl = 3.0 if d > 120 else 2.2
    zf = zg - fl
    zb = zg - h
    fin_h = 6.0 if d > 120 else 3.5
    zbody = zb + fin_h
    ear_r = R + (14.0 if d > 120 else 9.0)
    ear_w = 18.0 if d > 120 else 12.0
    V, F = _lathe([(0, z0 - 0.02), (R + 1.5, z0 - 0.02), (R + 1.5, zg), (0, zg)], 72, cx, cy)
    acc.add(V, F, 1)
    ch = 2.5 if d > 120 else 1.6
    body = [(0, zg - 0.01), (R + 1.0, zg - 0.01), (R + 1.0, zf + 0.6), (R + 0.4, zf), (R - 1.0, zf),
            (R - 2.0, zf - 1.0), (R - 2.2, zbody + ch + 2), (R - 2.2 - ch, zbody), (R * 0.32, zbody),
            (R * 0.32, zbody - fin_h * 0.6), (R * 0.26, zbody - fin_h * 0.6 - 0.8), (0, zbody - fin_h * 0.6 - 0.8)]
    V, F = _lathe(body, 72, cx, cy)
    acc.add(V, F, 0)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        ca, sa = math.cos(a), math.sin(a)
        r0, r1 = R - 4.0, ear_r
        loc = [(r0, -ear_w / 2), (r1 - ear_w / 2, -ear_w / 2)]
        loc += [(r1 - ear_w / 2 + ear_w / 2 * math.cos(t), ear_w / 2 * math.sin(t)) for t in np.linspace(-math.pi / 2, math.pi / 2, 9)[1:-1]]
        loc += [(r1 - ear_w / 2, ear_w / 2), (r0, ear_w / 2)]
        n = len(loc)
        for za, zz, mi in ((zg - 0.01, zf, 0), (z0 - 0.02, zg, 1)):
            ring0 = [(cx + p * ca - q * sa, cy + p * sa + q * ca, za) for p, q in loc]
            ring1 = [(cx + p * ca - q * sa, cy + p * sa + q * ca, zz) for p, q in loc]
            V, F = _loft(np.array([ring0, ring1]))
            F.append(list(range(n))[::-1])
            F.append(list(range(n, 2 * n)))
            acc.add(list(map(tuple, V)), F, mi)
        sx, sy = cx + (r1 - ear_w / 2) * ca, cy + (r1 - ear_w / 2) * sa
        hr = 4.6 if d > 120 else 3.8
        V, F = _lathe([(0, zf), (hr, zf), (hr, zf - 0.6), (hr * 0.82, zf - 1.9), (0, zf - 2.3)], 24, sx, sy)
        acc.add(V, F, 2)
        hx = [(sx + 1.6 * math.cos(t), sy + 1.6 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 7)[:-1]]
        V = [(x, y, zf - 2.35) for x, y in hx] + [(x, y, zf - 1.3) for x, y in hx]
        F = [[0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6]] + [[i, (i + 1) % 6, (i + 1) % 6 + 6, i + 6] for i in range(6)]
        acc.add(V, F, 0)
    for k in range(12):
        a = k * math.pi / 6 + math.pi / 12
        ca, sa = math.cos(a), math.sin(a)
        r0, r1, tw = R * 0.30, R - 4.0 - ch, (2.2 if d > 120 else 1.6)
        pts = [(r0, -tw / 2), (r1, -tw / 2), (r1, tw / 2), (r0, tw / 2)]
        ring_hi = [(cx + p * ca - q * sa, cy + p * sa + q * ca, zbody + 0.6) for p, q in pts]
        lo = [zb, zb + fin_h * 0.35]
        ring_lo = [(cx + p * ca - q * sa, cy + p * sa + q * ca, lo[0] if p < r1 - 1 else lo[1]) for p, q in pts]
        V, F = _loft(np.array([ring_lo, ring_hi]), closed=True)
        F.append([3, 2, 1, 0])
        F.append([4, 5, 6, 7])
        acc.add(list(map(tuple, V)), F, 0)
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
        build_walls(ctx, c)
        build_service_hatch(ctx, c)
        build_isolators(ctx, c)
        build_dust_cover(ctx, c)
        build_brackets(ctx, coll('围挡·钢支架', ctx.static))
        build_night_light(ctx, coll('起夜灯', ctx.static))
    assign_board_materials(ctx)
    build_retainer(ctx, coll(f'挡条·{ctx.key}', ctx.posed))
    build_back_undercover(ctx, coll(f'围板·背板底布·{ctx.key}', ctx.posed))
    build_pucks(ctx, ctx.hardware or ctx.posed)
