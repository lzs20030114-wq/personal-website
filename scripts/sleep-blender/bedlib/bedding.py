"""床品（SPEC §16、§21.4）：两只箱式枕、箱式隔挡羽绒被、华夫格搭毯。第二轮起用 Blender 布料模拟，建模时跑完、取最后一帧存成静止网格
（.blend 打开就是模拟完的样子，不留缓存）。

为什么改：上一版按公式造形，被子往下垂、角上的锥形褶、堆在床尾的样子都读不对（作者 12-18 意见第 3 条）。

做法：
1. 碰撞体（只在模拟的临时场景里，模拟完删掉）：
   - 床垫：按放平形状造一个圆角盒子，再按床垫外套（mattress.py 建好的那一份）每个点「放平 → 这个姿态」的位移搬过去；
     没建床垫时退回变形场 ctx.field。唤醒、翻身时它带形态键，在模拟里从放平动到这个姿态，被子、枕头跟着滑、跟着堆。
   - 围挡（一圈「浴缸」，数取 layout.py）：两侧内壁 |x| 668、外面 728，上沿 z 100、R30 卷边，床尾内 2070 / 外 2130。
     真正的围挡另有模块在建，这里只是一个形状接近的碰撞外壳。床垫和内壁之间那道缝上另盖一片看不见的板（见 _slot_cap）。
   - 地面 z −300、床头板（一块挡板，枕头别鼓到它里面去）、模拟好的枕头（被子的碰撞体）、模拟好的被子（搭毯的碰撞体）。
2. 布：模拟的是布的中面。被子有厚度，碰撞距离按半个厚度给：被子盖过床垫侧面、搭在围挡上沿，再从外面垂下去
   （作者意见第 1 条：那道缝也被盖住了）。
   叠着的几层不开自碰撞（厚 62 的被子自碰撞距离要比网格边长还大，整张布会抖散），而是一层一层模拟：
   下面那层算完存成碰撞体，上面那层先按它的形状翻过来摆好、和它接着的那一行钉住，再模拟（_sim_part、_fold_over）。
3. 模拟完：被子中面先磨掉比厚度还小的碎起伏（Taubin），再插细、两边各加半个厚度，厚度按 300 一格的隔挡起伏
   （格心鼓、缝线压下去），四周封边薄、包一圈 ⌀5 包边；
   枕头是封闭的鼓气布（体积目标），起始形状按公式造（上片鼓、四角放射小褶），模拟让它压在床垫上、跟着背板走、两只挨着互相挤；
   搭毯纵向三折，模拟三折以后的那一条，按三层的厚度加厚。
4. 姿态：
   - 放平：铺好的床，被头往床尾翻过来 400，两只枕头，搭毯横在床尾。
   - 唤醒、翻身：被子推到床尾叠成三层（先摆成松松的 Z 字，再让它自己塌下去），床垫在模拟里从放平动到这个姿态；
     枕头接着放平的结果，起身前先往床尾挪一点（背抬起来以后离灯檐底面 ≥ 150），床垫从放平动到唤醒；
     翻身的枕头接着唤醒的结果，床垫从唤醒动到翻身。搭毯丢在那一堆最高的地方。
   build.py 按 flat → wake → tip 的顺序建，后一个用到前一个的结果（_STATE）。

确定性：不用随机数（起伏全是固定种子的正弦叠加），同一台机器上重建结果相同。
用时（4 核、和别的任务分着用）：三个姿态共约 8–10 分钟。
"""
import math
import time
import numpy as np
import bpy
import bmesh
from mathutils import kdtree
from .common import MM, coll
from .deform import Field
from . import layout as LY
from .clothsim import Sim, mesh_from, add_shape_anim, vgroup, grid_box, volume
from .solids import Solid, push_out_grid, push_out_points, count_inside

# ---------------------------------------------------------------- 床垫（只读，数照 mattress.py）
TOP = 222.0                 # 放平时床垫顶面最高处（格子中间鼓起 2）

# ---------------------------------------------------------------- 尺寸
# 被子比上一版大：1.2 m 的床垫外面还有一圈 1456 宽的围挡，被子要盖过围挡上沿再垂下去 150 左右
DUVET_W, DUVET_L = 1900.0, 2250.0
# 第二轮评审（12-18）：62 厚读成充气垫。降到 48：真羽绒被平铺约 40–50，垂下去的地方还会再塌一点（见 finish_duvet）
LOFT = 48.0                 # 被子格心的厚度
D_DUV = LOFT / 2 + 3.0      # 被子中面离床垫 / 围挡的距离（半个厚度再留一点）
PILLOW_W, PILLOW_D, GUSSET = 540.0, 380.0, 60.0
# 搭毯加长到 1800：横搭在床尾，两头都越过床边（围挡外面 1456 宽）各垂下 150–250。1300 的那条两头都停在床面上，读成一块板
THROW_L, THROW_W, THROW_T = 1800.0, 650.0, 6.5
STEP = 20.0                 # 被子模拟网格（毫米）

_STATE = {}                 # 前一个姿态的模拟结果（唤醒用放平的，翻身用唤醒的）


# ================================================================ 小工具
def _ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _wave1(seed, lams):
    """一维平滑起伏：几条不同波长的正弦叠起来，幅度约 ±1（固定种子，结果确定）"""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 2 * np.pi, len(lams))
    am = rng.uniform(0.6, 1.0, len(lams))
    am = am / am.sum() * 1.6

    def f(t):
        t = np.asarray(t, float)
        return sum(a * np.sin(2 * np.pi * t / l + p) for a, l, p in zip(am, lams, ph))
    return f


def _wave2(seed, lams):
    rng = np.random.default_rng(seed)
    n = len(lams)
    ph = rng.uniform(0, 2 * np.pi, n)
    ang = rng.uniform(0, np.pi, n)
    am = rng.uniform(0.6, 1.0, n)
    am = am / am.sum() * 1.6

    def f(x, y):
        x = np.asarray(x, float)
        y = np.asarray(y, float)
        return sum(a * np.sin(2 * np.pi * (x * np.cos(t) + y * np.sin(t)) / l + p) for a, l, p, t in zip(am, lams, ph, ang))
    return f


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


# ================================================================ 碰撞体
def _mattress_rest(step=25.0):
    """放平时床垫的外形（毫米）：1200 × 2000 × 222，平面上 R40 圆角，顶棱 R12（椭圆近似）"""
    h = np.array([600.0, 1000.0, TOP / 2])
    c = np.array([0.0, 1000.0, TOP / 2])
    V, F = grid_box(h[0], h[1], h[2], step, center=c)
    r = np.array([40.0, 40.0, 12.0])
    p = V - c
    q = np.clip(p, -(h - r), h - r)
    d = p - q
    k = np.linalg.norm(d / r, axis=1)
    m = k > 1e-9
    p[m] = q[m] + d[m] / k[m, None]
    return p + c, F


class MattressMap:
    """放平坐标（毫米）→ 这个姿态：取床垫外套上离它最近的点（按外套记下的放平位置 rest 找），跟着那一点的位移走。
    外套里有 mattress.py 做过的松弛、推出、让过板边，碰撞体跟真床垫贴得住。没有外套时用变形场。"""

    def __init__(self, ctx):
        self.field = ctx.field
        self.flat = ctx.key == 'flat'
        cover = (ctx.extra.get('mattress') or {}).get('cover')
        self.tree = None
        if cover is not None and 'rest' in cover.data.attributes:
            me = cover.data
            n = len(me.vertices)
            R = np.zeros(n * 3)
            me.attributes['rest'].data.foreach_get('vector', R)
            P = np.zeros(n * 3)
            me.vertices.foreach_get('co', P)
            R = R.reshape(-1, 3) / MM
            self.D = P.reshape(-1, 3) / MM - R
            t = kdtree.KDTree(n)
            for i, v in enumerate(R):
                t.insert(v, i)
            t.balance()
            self.tree = t

    def __call__(self, P):
        P = np.asarray(P, float)
        if self.tree is None:
            return P.copy() if self.flat else self.field.apply(P)
        idx = np.array([self.tree.find(v)[1] for v in P])
        return P + self.D[idx]


def _wing_top(y):
    """床头板两翼上沿在 y 处的高度（毫米）：取 headboard.PROF_WING 侧剖面的顶线；y ≥ 接缝处是围挡上沿"""
    try:
        from . import headboard as HB
        P = HB.PROF_WING
        top = P[3:]
        o = np.argsort(top[:, 0])
        yy, zz = top[o, 0], top[o, 1]
        z = np.interp(np.asarray(y, float), yy, zz, left=float(HB.TOP), right=LY.RIM_Z)
        return np.where(np.asarray(y) >= LY.HB_SEAM_Y, LY.RIM_Z, z)
    except Exception:
        return np.full(np.shape(y), LY.RIM_Z)


def _surround(step=20.0):
    """围挡的碰撞外壳（毫米）：沿 U 形中线扫一个封闭截面（内壁、R30 卷边、外壁、底）"""
    dc = (LY.X_IN + LY.X_OUT) / 2          # 698
    yc = (LY.Y_FOOT_IN + LY.Y_FOOT_OUT) / 2  # 2100
    hw = LY.WALL_T / 2                     # 30
    R = 45.0                               # 床尾转角中线的半径（内 15 / 外 75）
    y0 = -70.0                             # 两侧一直伸到床头板前面
    pts, nrm = [], []
    # 左侧（x = −dc），从床头往床尾
    for y in np.arange(y0, yc - R, step):
        pts.append((-dc, y)); nrm.append((-1.0, 0.0))
    for a in np.linspace(np.pi, np.pi / 2, 9)[:-1]:
        pts.append((-dc + R + R * np.cos(a), yc - R + R * np.sin(a))); nrm.append((np.cos(a), np.sin(a)))
    for x in np.arange(-dc + R, dc - R, step):
        pts.append((x, yc)); nrm.append((0.0, 1.0))
    for a in np.linspace(np.pi / 2, 0, 9)[:-1]:
        pts.append((dc - R + R * np.cos(a), yc - R + R * np.sin(a))); nrm.append((np.cos(a), np.sin(a)))
    for y in np.arange(yc - R, y0 - 1e-6, -step):
        pts.append((dc, y)); nrm.append((1.0, 0.0))
    pts = np.array(pts); nrm = np.array(nrm)
    # 床头那 840 是床头板两翼，不是围挡：上沿顺 S 线从 830 落到 100（第二轮评审：被子从两翼里穿出去，碰撞体不知道两翼）
    top = np.maximum(LY.RIM_Z, _wing_top(pts[:, 1]))
    n = len(pts)
    def prof_at(zt):
        zr = zt - hw
        pr = [(-hw, z) for z in np.linspace(LY.SKIRT_BOTTOM, zr, 12)[:-1]]
        pr += [(hw * np.cos(a), zr + hw * np.sin(a)) for a in np.linspace(np.pi, 0, 13)[:-1]]
        pr += [(hw, z) for z in np.linspace(zr, LY.SKIRT_BOTTOM, 12)[:-1]]
        pr += [(o, LY.SKIRT_BOTTOM) for o in np.linspace(hw, -hw, 4)[:-1]]
        return np.array(pr)
    m = len(prof_at(LY.RIM_Z))
    V = np.zeros((n, m, 3))
    for i in range(n):
        pr = prof_at(top[i])
        V[i, :, 0] = pts[i, 0] + nrm[i, 0] * pr[:, 0]
        V[i, :, 1] = pts[i, 1] + nrm[i, 1] * pr[:, 0]
        V[i, :, 2] = pr[:, 1]
    F = []
    for i in range(n - 1):
        for j in range(m):
            j2 = (j + 1) % m
            F.append([i * m + j, i * m + j2, (i + 1) * m + j2, (i + 1) * m + j])
    return V.reshape(-1, 3), F


def _floor():
    V = [(-2000, -800, LY.FLOOR_Z), (2000, -800, LY.FLOOR_Z), (2000, 3200, LY.FLOOR_Z), (-2000, 3200, LY.FLOOR_Z)]
    return V, [[0, 1, 2, 3]]


def _headboard():
    """床头板挡板：前面 y −55（真床头板离地 690 以下往后让到 −62，上面更靠前一点，这里取中间）"""
    return grid_box(LY.X_OUT, 100.0, 520.0, 200.0, center=(0.0, -155.0, 310.0))


def _slot_cap():
    """床垫和围挡内壁之间那道 68 / 70 的缝上盖一片看不见的板（z 90）。
    为什么：被子厚 62，要钻进这道缝得对折成 U 形，两层加起来 124，塞不进去；但模拟的是一张没有厚度的中面，
    不开自碰撞时它会一路掉进缝里。盖上这一片，被子就照真实的样子从床垫边上弯下来、搭在围挡上沿。"""
    z = LY.RIM_Z - 10.0
    xa, xb = 590.0, LY.X_IN + 4.0
    ya, yb = 1990.0, LY.Y_FOOT_IN + 4.0
    quads = [((-xb, -70.0), (-xa, yb)), ((xa, -70.0), (xb, yb)), ((-xb, ya), (xb, yb))]
    V, F = [], []
    for (x0, y0), (x1, y1) in quads:
        o = len(V)
        V += [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
        F.append([o, o + 1, o + 2, o + 3])
    return V, F


def _static_colliders(sim, with_head=True):
    """围挡（连同缝上的盖板）、地面、床头板"""
    V, F = _surround()
    sim.collider(mesh_from('碰撞·围挡', V, F), 0.004, friction=8.0)
    V, F = _slot_cap()
    sim.collider(mesh_from('碰撞·缝盖', V, F), 0.004, friction=8.0)
    V, F = _floor()
    sim.collider(mesh_from('碰撞·地面', V, F), 0.004, friction=10.0)
    if with_head:
        V, F = _headboard()
        sim.collider(mesh_from('碰撞·床头板', V, F), 0.004, friction=5.0)


# ================================================================ 分段模拟
# 布叠成几层时（翻过来的被头、推到床尾的三层）不开自碰撞：被子厚 62，自碰撞距离要给到 60 多，
# 比网格边长还大，同一层上隔两格的点就互相推，整张布会抖散。所以一层一层地模拟：
# 先模拟最下面一层，存成静止的碰撞体（外侧厚度 = 半个被子厚），再模拟上面一层，它和下面那层接着的那一行钉在下面那层的结果上。
def _rows_mesh(name, P, r0, r1):
    sub = P[r0:r1 + 1]
    nr, nu = sub.shape[:2]
    return mesh_from(name, sub.reshape(-1, 3), _grid_faces_np(nu, nr)), nr, nu


def _sim_part(tag, P, r0, r1, frames, mattress, pin_rows=(), layers=(), extra=(), params=None, head=False, report=24):
    """模拟 P[r0..r1] 这几行（其余行不动）。
    mattress = (起始形状, 终了形状或 None, 开始动的帧, 到位的帧)，都是 _mattress_rest() 那份网格的顶点（毫米）。
    pin_rows：钉住的行（绝对行号），钉在 P 里现在的位置。
    layers：已经模拟好的下面几层 [(起始顶点, 终了顶点或 None, 面, 外侧厚度毫米)]，当碰撞体（和床垫同一段帧里动）。extra：别的碰撞体 [(顶点, 面)]（枕头）。"""
    ob, nr, nu = _rows_mesh(f'{tag}·布', P, r0, r1)
    sim = Sim(tag)
    Vm0, Vm1, f0, f1 = mattress
    _, Fm = _mattress_rest()
    mo = mesh_from(f'{tag}·碰撞·床垫', Vm0, Fm)
    if Vm1 is not None:
        add_shape_anim(mo, Vm0, Vm1, f0, f1)
    sim.collider(mo, 0.002, friction=30.0)
    _static_colliders(sim, with_head=head)
    for k, (V0, V1, F, th) in enumerate(layers):
        lo = mesh_from(f'{tag}·碰撞·下层{k}', V0, F)
        if V1 is not None:
            add_shape_anim(lo, V0, V1, f0, f1)
        sim.collider(lo, th * MM, friction=30.0)
    for k, (V, F) in enumerate(extra):
        sim.collider(mesh_from(f'{tag}·碰撞·枕头{k}', V, F), 0.002, friction=6.0)
    pin = None
    if pin_rows:
        w = np.zeros((nr, nu))
        for r in pin_rows:
            w[r - r0] = 1.0
        vgroup(ob, '钉', w.ravel())
        pin = '钉'
    sim.cloth(ob, frames, pin=pin, **(params or _duvet_sim_params()))
    t = sim.run(frames, report=report)
    Q = P.copy()
    Q[r0:r1 + 1] = sim.result(ob).reshape(nr, nu, 3)
    sim.close()
    print(f'[bedding] {tag}: {frames} 帧 {t:.0f} s（{nu}×{nr} 点）', flush=True)
    return Q


# ================================================================ 被子
def _duvet_grid():
    nu = int(round(DUVET_W / STEP)) + 1
    ns = int(round(DUVET_L / STEP)) + 1
    u = np.linspace(-DUVET_W / 2, DUVET_W / 2, nu)
    s = np.linspace(0.0, DUVET_L, ns)
    U, S = np.meshgrid(u, s)
    return U, S


def _duvet_sim_params(**kw):
    # bending 12 → 4（第二轮评审）：角片像硬纸板一样水平支出去；羽绒被套软，角上应该垂成「狗耳朵」
    p = dict(quality=6, mass=0.15, air=4.0, tension=30.0, compression=30.0, shear=15.0, bending=4.0,
             tension_damp=10.0, shear_damp=10.0, bend_damp=1.0, dist=D_DUV * MM, friction=30.0, coll_quality=2)
    p.update(kw)
    return p


def _fold_over(P, lo, i_nose, direction, rows, gap, end=None):
    """把上面一层摆成「从褶头翻过来、贴着下面一层」的起始形状（模拟前）。
    P：整张布；lo：下面那层已经模拟好；i_nose：褶头那一行（属于下面那层）；direction = +1 / −1：下面那层从褶头往哪个方向延伸（行号增大还是减小）；
    rows：上面这层的行号（从褶头往外排）；gap：两层中面之间的距离；end：下面那层到哪一行为止（不含）。
    褶头处绕一个半圆（半径 gap/2），之后按「离褶头的布长相同」取下面那层的点，沿它的法向抬 gap。下面那层不够长时沿最后的方向接着直伸。"""
    Q = P.copy()
    nu = P.shape[1]
    r = gap / 2
    Ln = lo[i_nose]
    # 下面那层从褶头往里的方向、褶头处朝上的法向（每一列各算）
    T = lo[i_nose + direction] - Ln
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    du = np.gradient(lo[i_nose], axis=0)
    N = np.cross(T, du) * direction
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    N = np.where((N[:, 2] < 0)[:, None], -N, N)
    C = Ln + N * r
    # 下面那层的法向（整层），沿行取的累计布长
    Nl = _normals_grid(lo)
    # 下面那层的法向要和褶头处的 N 同侧
    sgn = np.sign(np.sum(Nl[i_nose] * N, axis=1))
    sgn[sgn == 0] = 1
    Nl = Nl * sgn[None, :, None]
    if end is None:
        end = -1 if direction < 0 else len(lo)
    seq = np.arange(i_nose, end, direction)
    seg = np.linalg.norm(np.diff(lo[seq], axis=0), axis=2)
    acc = np.vstack([np.zeros((1, nu)), np.cumsum(seg, 0)])          # (len(seq), nu)
    step = STEP
    for k, ri in enumerate(rows):
        d = (k + 1) * step                         # 离褶头的布长
        if d <= np.pi * r:
            ph = d / r
            Q[ri] = C + r * (-N * np.cos(ph) - T * np.sin(ph))
            continue
        e = d - np.pi * r
        for j in range(nu):
            a_ = acc[:, j]
            if e <= a_[-1]:
                m = int(np.clip(np.searchsorted(a_, e) - 1, 0, len(a_) - 2))
                t = (e - a_[m]) / max(a_[m + 1] - a_[m], 1e-9)
                p0 = lo[seq[m], j] * (1 - t) + lo[seq[m + 1], j] * t
                n0 = Nl[seq[m], j] * (1 - t) + Nl[seq[m + 1], j] * t
                Q[ri, j] = p0 + gap * n0 / np.linalg.norm(n0)
            else:
                # 下面那层到头了：沿上面这层最后两行的方向直伸
                Q[ri, j] = Q[rows[k - 1], j] + (Q[rows[k - 1], j] - Q[rows[k - 2], j])
    return Q


GAP = 2 * D_DUV + 4.0       # 叠着的两层中面之间的距离

# 放平：被头往床尾翻过来 400，翻折的褶头在 y 600（第二轮评审：原来在 505，低机位里两只枕头全被褶头挡住，床读成一团白）
FLAT = dict(nose=600.0, flap=400.0)
# 唤醒、翻身（第二轮评审改）：原来推到床尾叠成 Z 字三层，模拟出来是一堆揉乱的「香肠」「牛角包」，褶头两侧垂成环。
# 改成整齐地往床尾掀开：被子从床中间（y 1000）往床尾铺、挂过床尾，被头那 880 再往床尾翻回来盖在上面（两层，和放平同一种铺法），
# 像起床掀开以后又顺手理了一下；背板那一段露出床垫
# 翻身时褶头往床尾挪 80：床垫被翻起那侧在髋附近一下子抬高，褶头放在 1000 会在那一角团成一个结、陷进床垫。
# 翻回来的那层同样加长 80，床尾垂下去的长度和唤醒一样（只挪褶头不加长，多出来的布全堆到床尾地上）
TURNED = {'wake': dict(nose=1000.0, flap=880.0), 'tip': dict(nose=1080.0, flap=960.0)}


def _duvet_layer_start(U, S, s0, y0, h, direction=1):
    """一层平摊的起始形状：布长 s0 那一行在 y0，往 direction 方向（+1 = 往床尾）铺开，高 h"""
    wv = _wave2(21, (430.0, 610.0, 270.0))
    Y = y0 + direction * (S - s0)
    H = np.full_like(S, h) + 3.0 * wv(U, S) * _ss(500, 700, np.abs(U))
    X = U + 4.0 * _wave1(23, (700.0, 1100.0))(S)
    return np.stack([X, Y, H], -1)


def sim_duvet_flat(mattress, pillows=(), frames=120, nose=None, flap=None, ride=None, tag='flat', **kw):
    """被头往床尾翻过来一段的铺法。nose / flap：褶头的 y、翻过来的布长（默认 FLAT）；
    ride：给了就先把平摊的起始网格「骑」到这个姿态的床垫上（唤醒、翻身用，床垫不在模拟里动）"""
    nose = FLAT['nose'] if nose is None else nose
    flap = FLAT['flap'] if flap is None else flap
    U, S = _duvet_grid()
    ns, nu = U.shape
    i_n = int(np.argmin(np.abs(S[:, 0] - flap)))
    par = _duvet_sim_params(**kw)
    # 第一段：褶头往床尾的那一层（铺在床垫上、挂过两侧和床尾）
    P = _duvet_layer_start(U, S, S[i_n, 0], nose, TOP + D_DUV + 6.0)
    if ride is not None:
        P = ride(P)
    P = _sim_part(f'被子·{tag}·下层', P, i_n, ns - 1, frames, mattress, extra=pillows, params=par)
    # 第二段：翻过来的那一层，先按下层的形状摆好（贴着它、抬一层），褶头那一行钉住，下层（褶头附近 60 以外）当碰撞体
    P = _fold_over(P, P, i_n, +1, list(range(i_n - 1, -1, -1)), GAP)
    k = int(math.ceil(60.0 / STEP))
    low = P[i_n + k:]
    lay = [(low.reshape(-1, 3), None, _grid_faces_np(nu, len(low)), D_DUV)]
    # 翻边那一层硬一点（弯曲 12）：它两侧角压在下层垂下去的那段上，软了会在褶头两端团成一个结
    P = _sim_part(f'被子·{tag}·翻边', P, 0, i_n, frames // 2, mattress, pin_rows=(i_n,), layers=lay, extra=pillows,
                  params=_duvet_sim_params(**{**kw, 'bending': 12.0}))
    return P, (U, S)


# 唤醒、翻身：被子推到床尾叠成三层（Z 字）。按布长 s（0 = 被头，L = 被尾）分三段：
# 下层 s ∈ [sA, L]：褶头 A 在 y≈1220，往床尾铺、挂过床尾；中层 s ∈ [sB, sA]：在 A 处翻过来、往床尾铺 runB 到褶头 B；
# 上层 s ∈ [0, sB]：在 B 处再翻回来往床头铺，布用完为止，停在褶头 A 之前（不再从 A 上搭下去，那样两侧三层叠着挂的地方会挤成一团）。
# 褶头 A 的位置沿 x 慢慢弯一点（推过去的被子不会齐）。三层的长度按布长凑：yA = 挂 + 2000 + 两个半圆 + 2·runB − 让 − L。
PILE = dict(hang=290.0, runB=520.0, short=90.0)


def _pile_rows(S):
    s = S[:, 0]
    L = s[-1]
    arc = np.pi * GAP / 2
    yA = PILE['hang'] + 2000.0 + 2 * arc + 2 * PILE['runB'] - PILE['short'] - L
    sA = L - (2000.0 - yA) - PILE['hang']
    sB = sA - arc - PILE['runB']
    iA = int(np.argmin(np.abs(s - sA)))
    iB = int(np.argmin(np.abs(s - sB)))
    return iA, iB, yA


def _ride_grid(mmap, P):
    """平摊的起始网格「骑」到这个姿态的床垫上：每点加上它正下方床垫顶面那一点的位移（床垫外的点取最近的床垫边）"""
    Q = P.reshape(-1, 3)
    C = np.stack([np.clip(Q[:, 0], -595.0, 595.0), np.clip(Q[:, 1], 5.0, 1995.0), np.full(len(Q), TOP)], 1)
    return (Q + (mmap(C) - C)).reshape(P.shape)


def sim_duvet_pile(key, mattress, ride=None, frames=(120, 60, 60), **kw):
    """下层先「骑」到这个姿态的床垫上摆好，直接在终了姿态上模拟（第二轮评审：原来床垫在模拟里从放平动到这个姿态，
    动得快、布又没有厚度，下层有八千多个点穿进床垫里一百多毫米，从侧面和缝里挤出来成一串「舌头」）；
    中、上两层按下面那层的结果翻过来摆好，也在终了姿态上模拟。叠的几层折得整齐：弯曲刚度取大（少几道、大一些的软褶）。"""
    U, S = _duvet_grid()
    ns, nu = U.shape
    iA, iB, yA0 = _pile_rows(S)
    par = _duvet_sim_params(**{'bending': 20.0, **kw})
    k = int(math.ceil(60.0 / STEP))
    F = lambda n: _grid_faces_np(nu, n)
    yA = yA0 + 20.0 * _wave1(41, (900.0, 1500.0))(U[0]) + 0.01 * U[0]
    P = _duvet_layer_start(U, S, S[iA, 0], 0.0, TOP + D_DUV + 6.0)
    P[..., 1] += yA[None, :]
    if ride is not None:
        P = ride(P)
    mat_end = mattress if mattress[1] is None else (mattress[1], None, 1, 1)
    P = _sim_part(f'被子·{key}·下层', P, iA, ns - 1, frames[0], mat_end, params=par)
    P = _fold_over(P, P, iA, +1, list(range(iA - 1, iB - 1, -1)), GAP)
    lo = P[iA + k:]
    P = _sim_part(f'被子·{key}·中层', P, iB, iA, frames[1], mat_end, pin_rows=(iA,),
                  layers=[(lo.reshape(-1, 3), None, F(len(lo)), D_DUV)], params=par)
    # 上层贴着中层翻回来，只贴到中层绕褶头 A 往下弯之前（上层本来就比中层短 PILE['short']，到不了那里）
    P = _fold_over(P, P, iB, +1, list(range(iB - 1, -1, -1)), GAP, end=iA - int(math.ceil(np.pi * GAP / 2 / STEP)))
    l1 = P[iA:]
    l2 = P[iB + k:iA + 1]
    P = _sim_part(f'被子·{key}·上层', P, 0, iB, frames[2], mat_end, pin_rows=(iB,),
                  layers=[(l1.reshape(-1, 3), None, F(len(l1)), D_DUV), (l2.reshape(-1, 3), None, F(len(l2)), D_DUV)],
                  params=par)
    return P, (U, S), (iA, iB)


# ================================================================ 被子：加厚度、绗缝
def _upsample(P, k):
    """规则网格上的点按 Catmull-Rom 样条每格插成 k 格（两个方向）"""
    def up(A, axis):
        n = A.shape[axis]
        t = np.linspace(0, n - 1, (n - 1) * k + 1)
        i = np.clip(np.floor(t).astype(int), 0, n - 2)
        f = t - i
        g = lambda j: np.take(A, np.clip(j, 0, n - 1), axis=axis)
        p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2)
        sh = [1] * A.ndim
        sh[axis] = -1
        f = f.reshape(sh)
        return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
    return up(up(P, 0), 1)


def _taubin(P, it=8, lam=0.5, mu=-0.53):
    """规则网格上的 Taubin 平滑（一步收、一步放，不缩）：去掉比被子厚度还小的碎褶。
    62 厚的羽绒被弯不出半径小于半个厚度的褶，模拟网格上那种碎起伏是网格自己的，不是被子的。"""
    Q = P.copy()
    ns, nu = Q.shape[:2]

    def lap(A):
        acc = np.zeros_like(A)
        cnt = np.zeros(A.shape[:2] + (1,))
        acc[1:] += A[:-1]; cnt[1:] += 1
        acc[:-1] += A[1:]; cnt[:-1] += 1
        acc[:, 1:] += A[:, :-1]; cnt[:, 1:] += 1
        acc[:, :-1] += A[:, 1:]; cnt[:, :-1] += 1
        return acc / cnt - A
    for _ in range(it):
        Q = Q + lam * lap(Q)
        Q = Q + mu * lap(Q)
    return Q


def _duvet_t(u, s):
    """被子厚度（毫米），u ∈ [−W/2, W/2]，s ∈ [0, L]（布上的坐标）：四周 50 封边，里面 300 一格的箱式隔挡。
    格心鼓到 LOFT，缝线处压到 LOFT − 20，封边 12…20。每格羽绒多少略有不同（固定种子）。"""
    W, L = DUVET_W, DUVET_L
    de = np.minimum(np.minimum(u + W / 2, W / 2 - u), np.minimum(s, L - s))
    nxc = int(round((W - 100.0) / 300.0))
    nyc = int(round((L - 100.0) / 300.0))
    pu = (W - 100.0) / nxc
    pv = (L - 100.0) / nyc
    fu = (u + W / 2 - 50.0) / pu
    fv = (s - 50.0) / pv
    du = np.abs(fu - np.round(fu)) * pu
    dv = np.abs(fv - np.round(fv)) * pv
    # 隔挡缝：宽 14 深 20 的硬槽读成一格格方气囊；放宽到约 36、压深到 LOFT 的一半多，格心按 sin 鼓（指数 1，不是顶上平的 0.5）
    pinch = np.maximum(np.exp(-(du / 36.0) ** 2), np.exp(-(dv / 36.0) ** 2))
    dome = (np.abs(np.sin(np.pi * fu)) * np.abs(np.sin(np.pi * fv))) ** 1.0
    rng = np.random.default_rng(5)
    jit = rng.uniform(-1, 1, (nyc + 4, nxc + 4))
    iu = np.clip(np.floor(fu).astype(int) + 1, 0, nxc + 3)
    iv = np.clip(np.floor(fv).astype(int) + 1, 0, nyc + 3)
    t_box = LOFT * (0.78 + 0.22 * dome) + 2.5 * jit[iv, iu] * dome - 0.55 * LOFT * pinch
    border = 12.0 + 8.0 * _ss(0, 40, de)
    rise = _ss(45.0, 95.0, de)
    return border * (1 - rise) + t_box * rise


FINE_SMOOTH = {'flat': 30, 'wake': 40, 'tip': 40}   # 插密网格上的 Taubin 次数（网格约 6.7 mm）


def _fold_kappa(M):
    """规则网格中面上每点的弯曲曲率（1/毫米）：沿两个网格方向的法曲率取大，再往四周摊开几格"""
    N = _normals_grid(M)

    def along(ax):
        d2 = np.roll(M, -1, ax) - 2 * M + np.roll(M, 1, ax)
        d1 = 0.5 * (np.roll(M, -1, ax) - np.roll(M, 1, ax))
        kk = np.abs(np.sum(d2 * N, -1)) / np.maximum(np.sum(d1 * d1, -1), 1e-9)
        sl = [slice(None)] * 2
        sl[ax] = [0, -1]
        kk[tuple(sl)] = 0.0
        return kk
    kap = np.maximum(along(0), along(1))
    for _ in range(6):
        kap = np.maximum(kap, 0.5 * (np.roll(kap, 1, 0) + np.roll(kap, -1, 0)))
        kap = np.maximum(kap, 0.5 * (np.roll(kap, 1, 1) + np.roll(kap, -1, 1)))
    return kap


def finish_duvet(key, P, US, col, mats, k=3, solids=(), loft=1.0):
    """模拟出来的中面 → 上下两面 + 一圈圆边的封闭被子。
    solids：真建好的床垫 / 围挡 / 两翼 / 缝（solids.Solid），加厚以后中面离它们不够半个厚度的地方推出来；
    loft：整张被子的厚度倍数（推到床尾叠成几层时，上面的层把下面的压扁，取 0.7）"""
    U, S = US
    M = _upsample(_taubin(P), k)
    # 整合时加（2026-12-18）：唤醒、翻身那一堆在插密的网格上再平滑一遍（约 120 mm 以下的碎褶），
    # 否则每一道碎褶加上厚度都鼓成一根「香肠」；放平那张褶少，只轻轻过一遍
    M = _taubin(M, it=FINE_SMOOTH.get(key, 30))
    Uf = _upsample(U[..., None], k)[..., 0]
    Sf = _upsample(S[..., None], k)[..., 0]
    t = _duvet_t(Uf, Sf) * loft
    # 折得比半个厚度还紧的地方，羽绒被压扁：厚度不超过 1 倍弯曲半径（最薄 8）——折尖塌下去，不是胖圆头
    t = np.minimum(t, np.maximum(1.0 / np.maximum(_fold_kappa(M), 1e-6), 8.0))
    N = _normals_grid(M)
    # 垂下去的那段羽绒往下坠、读起来薄一些：越竖越薄（竖直处 0.72 倍）
    t = t * (0.72 + 0.28 * np.abs(N[..., 2]))
    # 被套比芯略大：布面上一道道很浅的长软褶（1–2 mm，只沿法向）
    wr = _wave2(101, (95.0, 140.0, 210.0, 120.0))
    wr2 = _wave2(113, (60.0, 85.0))
    edge = _ss(0, 30, np.minimum(np.minimum(Uf + DUVET_W / 2, DUVET_W / 2 - Uf), np.minimum(Sf, DUVET_L - Sf)))
    M = M + N * ((1.2 * np.maximum(wr(Uf, Sf * 0.55), 0) ** 1.6 + 0.5 * np.maximum(wr2(Uf, Sf), 0) ** 2) * edge)[..., None]
    if solids:
        # 第二轮评审：模拟的碰撞体是近似外壳，加厚以后被子陷进两翼、围挡、床垫几十毫米。拿真网格量一遍，推出来
        M, left = push_out_grid(M, t / 2 + 1.5, solids)
        print(f'[bedding] 被子·{key}: 推出以后最深还陷 {left:.1f}', flush=True)
    V, F, UVv, rim = _shell(M, t, np.stack([Uf, Sf], -1))
    ob = _make(f'被子·{key}', V, F, col, mats['sateen'], uv=UVv, sub=0)
    # 包边：不再另套一根 ⌀5 的管子（在床头翻折处自交打结），四周那圈圆边本身换成燕麦斜纹，读成一道细包边
    ob.data.materials.append(mats['twill_oat'])
    nf = len(ob.data.polygons)
    mi = np.zeros(nf, dtype=np.int32)
    ngrid = 2 * (M.shape[0] - 1) * (M.shape[1] - 1)
    mi[ngrid:] = 1
    ob.data.polygons.foreach_set('material_index', mi)
    return ob, V[rim], (M, t)


# ================================================================ 枕头
# 两只箱式枕，各 540 × 380、侧墙 60，并排放（床宽 1200）。封闭的鼓气布：起始形状按公式造（上片鼓起、四角放射小褶），
# 布按这个形状裁，模拟里用体积目标保持鼓的样子，压在床垫上、跟着背板走。
# 左边那只先模拟，右边那只把左边的结果当碰撞体（挨着的地方互相挤一下）。
# 唤醒、翻身的枕头接着上一个姿态的结果模拟；只有前面没算过时才用这里的位置重新摆
PILLOW_AT = {'flat': (232.0, 1.5), 'wake': (370.0, 2.5)}    # 中心 y、偏转角（度）
PILLOW_X = 304.0
EAVE = (-45.0, 155.0, 800.0)    # 灯檐底面：y 范围与高度（床头板前面 −45 往床伸 200）
EAVE_GAP = 150.0


def _pillow_local(nx=57, ny=39, nw=9, seed=4):
    """箱式枕的起始形状（本地坐标，毫米；底面平贴 z = 0，中心在原点），按公式造：上片鼓起、四角放射小褶、侧墙外鼓。
    这个形状同时是布料模拟的「静止形状」（布按它的长度裁），模拟只负责压在床垫上、跟着床垫走、挨着的地方互相挤。
    返回 (V, F, UV, (上缝线环序号, 下缝线环序号))"""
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
    dome = 70.0 * F_(X0 / W2) ** 0.8 * F_(Y0 / D2) ** 1.1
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
    return V, F, UV, (J * nx + I, n + J * nx + I)


def _pillow_rest(cx, cy, yaw):
    """一只枕头放在床垫上（毫米）：(V, F, UV, 缝线环)"""
    V, F, UV, loops = _pillow_local()
    c, s_ = np.cos(np.radians(yaw)), np.sin(np.radians(yaw))
    R = np.array([[c, -s_, 0], [s_, c, 0], [0, 0, 1.0]])
    V = V @ R.T + np.array([cx, cy, TOP + 6.0])
    return V, F, UV, loops


def _vol_of(V, F):
    ob = mesh_from('量体积', V, F, recalc=True)
    v = volume(ob)
    me = ob.data
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return v


def _pillow_params(**kw):
    # 碰撞距离 5 → 2（第二轮评审：枕头浮在床垫上 7–14 mm，立面里枕下透光）
    p = dict(quality=6, mass=0.0003, air=3.0, tension=80.0, compression=80.0, shear=40.0, bending=1.5,
             tension_damp=10.0, shear_damp=10.0, bend_damp=0.5, dist=0.002, friction=12.0, coll_quality=2,
             pressure=dict(force=0.0, factor=4.0), shrink=0.0)
    p.update(kw)
    return p


def sim_pillows(key, mattress, starts=None, frames=48, **kw):
    """返回 [(顶点, 面, UV, 缝线环), …] 两只。starts = 上一个姿态的结果（顶点）时从那里接着模拟"""
    out = []
    cy, yaw = PILLOW_AT.get(key, PILLOW_AT['wake'])
    for k, sx in enumerate((-1.0, 1.0)):
        V, F, UV, loops = _pillow_rest(sx * PILLOW_X, cy + 6.0 * sx, sx * yaw)
        if starts is not None:
            V = starts[k]
        ob = mesh_from(f'枕头{k}·模拟', V, F, recalc=True)
        vol = _vol_of(_pillow_rest(0, 0, 0)[0], F)
        sim = Sim(f'枕头{k}·{key}')
        Vm0, Vm1, f0, f1 = mattress
        _, Fm = _mattress_rest()
        mo = mesh_from('碰撞·床垫', Vm0, Fm)
        if Vm1 is not None:
            add_shape_anim(mo, Vm0, Vm1, f0, f1)
        sim.collider(mo, 0.001, friction=20.0)
        hV, hF = _headboard()
        sim.collider(mesh_from('碰撞·床头板', hV, hF), 0.002, friction=4.0)
        for j, (Vo, Fo, _, _) in enumerate(out):
            sim.collider(mesh_from(f'碰撞·枕头{j}', Vo, Fo), 0.002, friction=4.0)
        # 鼓气：体积目标 = 按公式造的那个枕头的体积再多 12%（第二轮评审：×1.02 压在床垫上撑不起来，翻身那张压成了纸片）
        q = _pillow_params(**kw)
        q['pressure'] = dict(force=q['pressure'].get('force', 0.0), factor=q['pressure'].get('factor', 4.0), volume=vol * 1.12)
        sim.cloth(ob, frames, **q)
        t = sim.run(frames, report=frames)
        P = sim.result(ob)
        sim.close()
        print(f'[bedding] 枕头{k} {key}: {frames} 帧 {t:.0f} s', flush=True)
        out.append((P, F, UV, loops))
    return out


def build_pillows(key, col, mats, res):
    for k, (P, F, UV, loops) in enumerate(res):
        _make(f'枕头{"左右"[k]}·{key}', P, F, col, mats['linen'], uv=UV, sub=1)
        for nm, lp in zip(('上', '下'), loops):
            C = _chaikin(P[lp], 2)
            # 包边往外挪一点点（缝线在侧墙和上下片的交界，包边骑在上面）
            c0 = C.mean(0)
            d = C - c0
            d[:, 2] = 0
            C = C + 1.5 * d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
            TV, TF = _tube(C, 2.5, 8, True)
            _make(f'枕头包边{"左右"[k]}{nm}·{key}', TV, TF, col, mats['twill_taupe'], sub=1)


def _eave_dist(P):
    q = np.stack([np.clip(P[:, 0], -600, 600), np.clip(P[:, 1], EAVE[0], EAVE[1]), np.full(len(P), EAVE[2])], 1)
    return np.linalg.norm(P - q, axis=1).min()


def _ride(field, P):
    """估一个放平时搁在床垫上的点到这个姿态的位置：正下方顶面那一点 + 沿那里的（变形后的）朝上方向的高度"""
    P = np.asarray(P, float)
    q1 = np.stack([P[:, 0], P[:, 1], np.full(len(P), 220.0)], 1)
    q0 = q1.copy()
    q0[:, 2] = 192.5
    S = field.apply(q1)
    up = S - field.apply(q0)
    up /= np.linalg.norm(up, axis=1, keepdims=True)
    return S + up * (P[:, 2:3] - 220.0)


def _pillow_shift(ctx, flat_pillows):
    """背抬起来、再翻身以后枕头不能顶到灯檐：起身之前先把放平的枕头往床尾挪 dy（起身时枕头本来也会往下滑一点）。
    唤醒、翻身两个姿态都估一遍，取够用的最小 dy。"""
    fields = [Field(ctx.data, p) for p in ctx.data['poses'] if p['key'] in ('wake', 'tip')]
    for dy in range(0, 401, 10):
        if all(_eave_dist(_ride(f, P + np.array([0.0, dy, 0.0]))) >= EAVE_GAP + 35.0 for f in fields for P in flat_pillows):
            return float(dy)
    return 400.0


# ================================================================ 搭毯
# 陶土华夫格搭毯 1800 × 650，纵向三折成约 217 宽，横搭在床尾，两头越过床边垂下去。
# 模拟的是三折以后的那一条（中面）；碰撞体是已经加好厚度、绗缝鼓包的那张被子（第二轮评审：原来碰的是被子中面 + 固定半个厚度，
# 搭毯架在格心上、陷不进隔挡缝，读成一块硬板）。
THROW_STEP = 15.0
THROW_2 = 2 * THROW_T + 1.0      # 中间那段的厚度：三折的毯子压实了约两层厚；两条长边是折过来的圆边，往边上收薄
THROW_SHIFT = {'flat': 60.0, 'wake': -40.0, 'tip': -40.0}   # 横向偏一点，两头垂下去不一样长


def _throw_grid():
    na = int(round(THROW_L / THROW_STEP)) + 1
    nb = int(round(THROW_W / 3 / THROW_STEP)) + 1
    a = np.linspace(0.0, THROW_L, na)
    b = np.linspace(0.0, THROW_W / 3, nb)
    A, B = np.meshgrid(a, b)
    return A, B


def _throw_params(**kw):
    p = dict(quality=6, mass=0.25, air=3.0, tension=30.0, compression=30.0, shear=10.0, bending=1.5,
             tension_damp=10.0, shear_damp=10.0, bend_damp=1.0, dist=(THROW_2 / 2 + 1.5) * MM, friction=30.0, coll_quality=3)
    p.update(kw)
    return p


def sim_throw(key, mattress, duvet_mesh, y_mid, frames=96, **kw):
    """duvet_mesh = (被子的顶点, 面)，加好厚度的那张，当碰撞体"""
    A, B = _throw_grid()
    nb, na = A.shape
    DV, DF = duvet_mesh
    lay = [(DV, None, DF, 0.5)]
    x0 = -THROW_L / 2 + THROW_SHIFT.get(key, 0.0)
    X = x0 + A
    Y = y_mid - THROW_W / 6 + B + 0.03 * X            # 斜 1.7°，不和床边正交
    # 起始高度：这一条底下被子顶面最高处再高一点
    m = (np.abs(DV[:, 1] - y_mid) < 200) & (np.abs(DV[:, 0]) < 700)
    z0 = DV[m, 2].max() + THROW_2 / 2 + 8.0
    P = np.stack([X, Y, np.full_like(X, z0)], -1)
    P = _sim_part(f'搭毯·{key}', P, 0, nb - 1, frames, mattress, layers=lay, params=_throw_params(**kw), report=frames)
    return P, (A, B)


def finish_throw(key, P, AB, col, mats, solids=()):
    A, B = AB
    M = _upsample(P, 2)
    Af = _upsample(A[..., None], 2)[..., 0]
    Bf = _upsample(B[..., None], 2)[..., 0]
    w = THROW_W / 3
    # 两条长边是折过来的圆边（往边上收到 0.6），两头是单层的布边（收到 0.5、圆头）
    t = THROW_2 * (0.6 + 0.4 * np.sin(np.pi * np.clip(Bf / w, 0, 1)) ** 0.5)
    t = t * (0.5 + 0.5 * _ss(0.0, 60.0, np.minimum(Af, THROW_L - Af)))
    if solids:
        M, left = push_out_grid(M, t / 2 + 0.8, solids, smooth=1)
    V, F, UVv, rim = _shell(M, t, np.stack([Af, Bf], -1))
    return _make(f'搭毯·{key}', V, F, col, mats['waffle'], uv=UVv, sub=1)


class _Slot:
    """床垫和围挡内壁之间那道缝（两侧 |x| 604…668、床尾 y 2004…2070）：缝口当作 z 90 的一块板，缝里的布推回到缝口以上"""
    name = '缝'

    def find(self, P, reach=150.0):
        P = np.asarray(P, float)
        ax, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        zc = LY.RIM_Z - 10.0
        side = (ax > 604.0) & (ax < LY.X_IN) & (y > -62.0) & (y < LY.Y_FOOT_IN)
        foot = (y > 2004.0) & (y < LY.Y_FOOT_IN) & (ax < LY.X_IN)
        m = (side | foot) & (z < zc)
        sd = np.full(len(P), np.inf)
        N = np.zeros((len(P), 3))
        N[:, 2] = 1.0
        sd[m] = np.maximum(z[m] - zc, -100.0)
        return sd, N


def _solids(Vm, with_slot=True):
    """真建好的件当「实体」，模拟以后量穿模：床垫（碰撞体那份圆角盒子，搬到这个姿态）、围挡一圈、床头板两翼、缝"""
    _, Fm = _mattress_rest()
    out = [Solid(V_mm=Vm, F=Fm, name='床垫')]
    for nm in ('围板·一圈', '床头板·左翼', '床头板·右翼'):
        ob = bpy.data.objects.get(nm)
        if ob is not None:
            out.append(Solid(ob))
    if with_slot:
        out.append(_Slot())
    return out


def _rigid_fit(A, B):
    """把点集 A 用一个转动 + 平移贴到 B 上（最小二乘，Kabsch），返回搬过去的 A"""
    ca, cb = A.mean(0), B.mean(0)
    U, _, Wt = np.linalg.svd((A - ca).T @ (B - cb))
    d = np.sign(np.linalg.det(Wt.T @ U.T))
    R = Wt.T @ np.diag([1.0, 1.0, d]) @ U.T
    return (A - ca) @ R.T + cb


def _seat_pillow(V, mat_solid, gap=1.0):
    """枕头沿床垫面的法向挪下去，直到离床垫最近的点只剩 gap（模拟的碰撞距离 + 碰撞体厚度合起来还会浮几毫米）"""
    sd, N = mat_solid.find(V, reach=80.0)
    ok = np.isfinite(sd)
    if not ok.any():
        return V
    i = np.argsort(np.where(ok, sd, np.inf))[:40]
    lo = sd[i[0]]
    n = N[i].mean(0)
    n /= max(np.linalg.norm(n), 1e-9)
    return V - n * (lo - gap)


# ================================================================ 入口
def _pillow_set(res):
    return [(p[0], p[1]) for p in res]


def build(ctx):
    t0 = time.time()
    key = ctx.key
    col = coll(f'床品·{key}', ctx.posed)
    mmap = MattressMap(ctx)
    Vr, _ = _mattress_rest()
    Vm = mmap(Vr)
    solids = _solids(Vm)
    prev = _STATE.get('wake' if key == 'tip' else 'flat')
    if key == 'flat':
        mat = (Vm, None, 1, 1)
        pil = sim_pillows('flat', mat, frames=60)
        P, US = sim_duvet_flat(mat, pillows=_pillow_set(pil))
        y_mid = 1720.0
        loft = 1.0
    else:
        V0 = prev['mattress'] if prev else Vr
        mat = (V0, Vm, 6, 46)
        # 枕头：放平那两只往床尾挪一点（背抬起来以后离灯檐底面够远），再「骑」到这个姿态的床垫上摆好，在终了姿态上模拟
        # （第二轮评审：原来床垫在模拟里从放平动起来，枕头头端翘起、浮在床垫上）
        flat = _STATE.get('flat')
        if flat:
            dy = _pillow_shift(ctx, [p[0] for p in flat['pillows']])
            # 整只枕头当一块刚体搬过去（按「骑」过去的各点拟合一个转动 + 平移），不再在斜面上重新模拟
            # （第三轮：在终了姿态上再模拟 72 帧，枕头鼓不起来、皱成一团）
            pil = []
            for p in flat['pillows']:
                A = p[0] + np.array([0.0, dy, 0.0])
                pil.append((_rigid_fit(A, _ride(ctx.field, A)),) + tuple(p[1:]))
            print(f'[bedding] 起身前枕头往床尾挪 {dy:.0f}', flush=True)
        else:
            pil = sim_pillows(key, mat, frames=48)
        # 被子：往床尾掀开、被头翻回来（两层），直接在这个姿态的床垫上摆好、模拟
        P, US = sim_duvet_flat((Vm, None, 1, 1), pillows=_pillow_set(pil), nose=TURNED[key]['nose'], flap=TURNED[key]['flap'],
                               ride=lambda Q: _ride_grid(mmap, Q), tag=key)
        y_mid = 1560.0
        loft = 0.92
    # 枕头落到床垫上（不浮着）
    pil = [(_seat_pillow(p[0], solids[0]),) + tuple(p[1:]) for p in pil]
    for k, p in enumerate(pil):
        d = _eave_dist(p[0])
        if d < EAVE_GAP:
            print(f'[bedding] 注意：{key} 枕头{k} 离灯檐底面只有 {d:.0f}', flush=True)
    _STATE[key] = dict(mattress=Vm, pillows=pil)
    build_pillows(key, col, ctx.mats, pil)
    duvet, hem, _ = finish_duvet(key, P, US, col, ctx.mats, solids=solids, loft=loft)
    me = duvet.data
    DV = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get('co', DV)
    DV = DV.reshape(-1, 3) / MM
    DF = [tuple(pp.vertices) for pp in me.polygons]
    T, AB = sim_throw(key, (Vm, None, 1, 1), (DV, DF), y_mid=y_mid)
    finish_throw(key, T, AB, col, ctx.mats, solids=[Solid(duvet)] + solids)
    # 穿模统计（第二轮评审要求：被子顶点在两翼 / 围挡 / 床垫里的个数应为 0）
    rep = []
    for sd_ in solids[:4]:
        n_in = count_inside(DV[::3], sd_, deep=150.0)
        rep.append(f'{sd_.name} {n_in}')
    PV = np.vstack([p[0] for p in pil])
    hz = hem[:, 2].min()
    tz = T[..., 2].min() - THROW_2 / 2
    print(f'[bedding] {key}: 被子顶点（每三个取一个）陷在里面的：{"，".join(rep)}', flush=True)
    print(f'[bedding] {key}: 被子下摆最低 z {hz:.1f}，搭毯最低 z {tz:.1f}，枕顶 z {PV[:, 2].max():.1f}，'
          f'床品共用时 {time.time() - t0:.0f} s', flush=True)
    ctx.extra['bedding'] = dict(duvet_hem_min=hz, throw_hem_min=tz, pillow_top=PV[:, 2].max())
