"""背板两侧的「风琴褶」侧布（SPEC §21.1 可选项，出对照图用；build.py 默认不建，模块列表里写了 gaiter 才建）。

一片软布，上边缝在背板（Pm / Pp）外侧板边的下棱上，下边缝在围挡上沿卷边的里侧肩上（|x| ≈ 677、z ≈ 93），
从髋线附近一直到床头。床放平时布被压成一叠窄褶，斜躺在板边和上沿之间那道缝里；背板一抬，褶像折扇一样拉开，
把床板侧面和上沿之间那块三角形的开口整片盖住。

几何：
- 每个姿态按那一刻的板边现算（板件顶点从导出的 JSON 取，件号和放平时一样）。上下两条缝线之间是一张直纹面，
  褶线顺着从髋那头到床头那头（两头一窄一宽，读起来是一把扇子）。
- 布不能伸长：每一处的布宽按三个姿态里那一处拉得最开时再多 12% 定死，三个姿态共用；
  某一刻两条缝线之间的距离比布宽短多少，就折成多深的褶（褶深 = ½·√(布宽² − 投影宽²)，每一折）。
- 折数取奇数（15 片），挨着板边那一折往外（离床垫）、挨着上沿那一折往里（离围挡），褶不会戳进床垫或围挡；
  褶深两头收到零（缝线处是平的），褶顶是圆的（布有厚度，不是刀口）。
- 两头没缝住的边包一道滚边（⌀4.4）；两条缝线各压一根嵌条（keder），板边那根是炭灰包布的塑料嵌条（压进板侧面的槽里），上沿那根是灰褐布条。
- 材质：和围挡同一块平纹（enclosure.shell_fabric），滚边灰褐斜纹。
名字以「围板·风琴褶」开头：剖视图（render.py）里和围挡一起藏。"""
import math
import numpy as np
import bpy
from .common import MM, coll
from . import enclosure as E

SIDES = (('Pm', -1.0), ('Pp', 1.0))
# 第二轮评审（12-18）：13 道硬褶 + 深色有光泽的布读成相机皮腔 / 汽车防尘套。改成 7 道大而软的褶、浅一档的哑光针织，
# 髋那头留一段不打褶的平布（不收成扇骨的尖），头那头只到 y 480（再往床头两翼已经高过开口、把它挡住了）
K = 7                    # 折数（片数，奇数）
SUB = 14                 # 每片横向分几段（褶顶圆）
Y_HEAD = 480.0           # 布的床头那头（放平时的 y）；两翼上沿在这里约高 260
HIP_FLAT = 0.14          # 髋那头 14% 的长度不打褶
NU = 56                  # 沿长度分几段
SLACK = 1.12             # 布宽 = 最大投影宽 × 1.12
INSET_HIP = 70.0                      # 髋那头离板角缩进（床垫在髋处折弯，侧面往外鼓）
KEDER_OUT = 2.5                      # 嵌条把布压在板侧面外面 2.5
# 上沿那条缝线：卷边里侧 3/4 处（a = 0.75π）
_RW, _RZ = E._roll_pt(0.75 * math.pi)
A_X = E.X_C + _RW + 0.8                # ≈ 677.6（离卷边面 0.8，嵌条压在上面）
A_Z = _RZ + 0.5                        # ≈ 93


def _edge(board_flat, board_pose):
    """板外侧边的下棱（布缝在板侧面的下沿，离床垫底面 25，褶不会碰到床垫）：
    返回 (床头那头, 髋那头) 两点与板侧面朝外的法向（当前姿态），以及放平时两点的 y"""
    Vf = np.asarray(board_flat['V'], float)
    Vp = np.asarray(board_pose['V'], float)
    out = np.nonzero(np.abs(np.abs(Vf[:, 0]) - 600.0) < 0.5)[0]
    bot = out[Vf[out, 2] < -20.0]
    top = out[Vf[out, 2] > -5.0]
    head_b, hip_b = bot[np.argmin(Vf[bot, 1])], bot[np.argmax(Vf[bot, 1])]
    head_t = top[np.argmin(Vf[top, 1])]
    h, p = Vp[head_b], Vp[hip_b]
    # 板侧面法向：沿边方向 × 竖向（从下棱指向上棱），朝外
    e = (h - p) / np.linalg.norm(h - p)
    up = Vp[head_t] - h
    nside = np.cross(e, up)
    nside /= np.linalg.norm(nside)
    sx = np.sign(Vf[head_b, 0])
    if nside[0] * sx < 0:
        nside = -nside
    return h, p, nside, Vf[head_b, 1], Vf[hip_b, 1]


def _lines(data, pose, key, sx):
    """某个姿态、某一侧的两条缝线：A(u)（上沿，固定）与 B(u)（板边），u ∈ [0, 1]，0 = 髋那头、1 = 床头那头"""
    bf = {b['key']: b for b in data['poses'][0]['boards']}[key]
    bp = {b['key']: b for b in pose['boards']}[key]
    h, p, ns, yh, yp = _edge(bf, bp)
    d = (h - p) / np.linalg.norm(h - p)
    B0 = p + d * INSET_HIP + ns * KEDER_OUT
    f = (yp - Y_HEAD) / (yp - yh)                  # 板边上放平时 y = Y_HEAD 那一点（沿板边的比例）
    B1 = p + (h - p) * f + ns * KEDER_OUT
    u = np.linspace(0.0, 1.0, NU + 1)
    # 固定那条缝线：y ≥ 840 缝在围挡上沿卷边的里侧肩上；y < 840 那段是床头板两翼，缝在两翼上沿同一个位置（随两翼的 S 线升高）
    ya = (yp - INSET_HIP) + (Y_HEAD - (yp - INSET_HIP)) * u
    try:
        from .bedding import _wing_top
        lift = np.maximum(_wing_top(ya) - E.Z_RIM, 0.0)
    except Exception:
        lift = np.zeros_like(ya)
    A = np.stack([np.full_like(ya, sx * A_X), ya, A_Z + lift], 1)
    return A, B0 + (B1 - B0) * u[:, None]


def _width_table(data, key, sx):
    """每一处 u 的布宽（三个姿态里最大的投影宽 × SLACK）"""
    D = None
    for pose in data['poses']:
        A, B = _lines(data, pose, key, sx)
        d = np.linalg.norm(B - A, axis=1)
        D = d if D is None else np.maximum(D, d)
    return D * SLACK


def _fold_profile(t):
    """沿横向的褶形：t ∈ [0, K]，整数处是折线；返回 −1…1（奇数折线 +1、偶数 −1），折顶圆一点"""
    # 近似三角波：两片之间是平的布，折顶圆过去（布有厚度，折顶不是刀口）
    return -(2.0 / np.pi) * np.arcsin(0.96 * np.sin(np.pi * (t - 0.5))) / ((2.0 / np.pi) * np.arcsin(0.96))


def _sheet(A, B, W, sx):
    """返回 (n_u+1, n_v+1, 3) 的点阵：直纹面加褶"""
    nv = K * SUB
    v = np.linspace(0.0, 1.0, nv + 1)
    S = A[:, None, :] * (1 - v)[None, :, None] + B[:, None, :] * v[None, :, None]
    # 曲面法向：沿 u 与沿 v 的切向叉乘，朝「离床远、往下」那边（参考方向 (sx, 0, −0.3)）
    Su = np.gradient(S, axis=0)
    Sv = (B - A)[:, None, :] * np.ones((1, nv + 1, 1))
    n = np.cross(Su, Sv)
    n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-12
    ref = np.array([sx, 0.0, -0.3])
    flip = np.sign(np.einsum('ijk,k->ij', n, ref))
    flip[flip == 0] = 1.0
    n *= flip[:, :, None]
    proj = np.linalg.norm(B - A, axis=1)                       # 此刻两条缝线之间的距离
    depth = 0.5 * np.sqrt(np.maximum(0.0, (W / K) ** 2 - (proj / K) ** 2))
    t = v * K
    # 折线编号 k（0 = 上沿，K = 板边）：v 从 A 到 B。要「挨着板边那一折往外、挨着上沿那一折往里」：
    # 第 K−1 折取 +1、第 1 折取 −1（K 奇数时两者奇偶不同）
    prof = _fold_profile(t)            # 奇数折 = −1·…，偶数折 = +1·…
    k1 = _fold_profile(np.array([1.0]))[0]
    if k1 > 0:
        prof = -prof                   # 让第 1 折（挨着上沿）朝里（−n）
    env = np.sin(np.pi * v) ** 0.6     # 两条缝线处褶深收到零
    nu1 = S.shape[0]
    uu = np.linspace(0.0, 1.0, nu1)
    env_u = np.clip((uu - 0.02) / HIP_FLAT, 0.0, 1.0)
    env_u = env_u * env_u * (3 - 2 * env_u)                 # 髋那头一段平布，慢慢起褶
    S = S + n * (depth[:, None] * env_u[:, None] * env[None, :] * prof[None, :])[:, :, None]
    # 布自重：拉开时中间略往外鼓一点（离床），像软布而不是纸
    sag = 0.035 * proj[:, None] * np.sin(np.pi * v)[None, :]
    S = S + n * sag[:, :, None] * 0.25
    return _keep_off_wall(S, A[:, 2] - A_Z)


def _keep_off_wall(S, lift=None, gap=1.5):
    """放平时褶压得最深，挨着上沿的几折会顶进围挡（内壁与卷边）。布碰到软包就贴着它，这里把穿进去的点
    水平推回到离墙面 gap 处（围挡截面：z < 72 是竖直的内壁 |x| 668，以上是 R30 卷边）"""
    S = S.copy()
    x, z = S[..., 0], S[..., 2]
    if lift is not None:
        z = z - np.asarray(lift)[:, None]        # 两翼那段：截面一样，只是整体抬高
    ax = np.abs(x)
    dz = np.clip(z - E.ROLL_ZC, 0.0, E.ROLL_R)
    wall = np.where(z < E.ROLL_ZC, E.X_IN, E.X_C - np.sqrt(np.maximum(0.0, E.ROLL_R ** 2 - dz ** 2))) - gap
    low = z < E.Z_RIM
    over = low & (ax > wall)
    S[..., 0] = np.where(over, np.sign(x) * wall, x)
    return S


def _grid_faces(nu, nv):
    F = []
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            F.append([a, a + 1, a + nv + 2, a + nv + 1])
    return F


def _tube(P, r, n=10, cap=True):
    """沿折线 P (m,3) 的圆管"""
    P = np.asarray(P, float)
    m = len(P)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
    up = np.array([0.0, 0.0, 1.0])
    V, F = [], []
    for i in range(m):
        a = np.cross(T[i], up)
        if np.linalg.norm(a) < 1e-6:
            a = np.cross(T[i], np.array([1.0, 0.0, 0.0]))
        a /= np.linalg.norm(a)
        b = np.cross(T[i], a)
        for k in range(n):
            th = 2 * np.pi * k / n
            V.append(P[i] + r * (math.cos(th) * a + math.sin(th) * b))
    for i in range(m - 1):
        for k in range(n):
            k2 = (k + 1) % n
            F.append([i * n + k, i * n + k2, (i + 1) * n + k2, (i + 1) * n + k])
    if cap:
        F.append(list(range(n))[::-1])
        F.append([(m - 1) * n + k for k in range(n)])
    return V, F


def _binding(S, edge_row, r=2.0):
    """在某一头（u 的第 edge_row 行）沿横向包一条滚边"""
    return _tube(S[edge_row], r, n=8)


def build(ctx):
    c = coll(f'围板·风琴褶·{ctx.key}', ctx.posed)
    fab = ctx.mats.get('gaiter_knit') or E.shell_fabric(ctx)
    bind = ctx.mats.get('twill_taupe') or fab
    keder = ctx.mats.get('charcoal') or bind
    obs = []
    for key, sx in SIDES:
        A, B = _lines(ctx.data, ctx.pose, key, sx)
        W = _width_table(ctx.data, key, sx)
        S = _sheet(A, B, W, sx)
        nu, nv = S.shape[0] - 1, S.shape[1] - 1
        V = S.reshape(-1, 3)
        F = _grid_faces(nu, nv)
        # UV（米）：u 沿褶线方向的长度，v 沿布宽（展开）
        su = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(S[:, nv // 2], axis=0), axis=1))])
        sv = np.concatenate([np.zeros((nu + 1, 1)), np.cumsum(np.linalg.norm(np.diff(S, axis=1), axis=2), axis=1)], axis=1)
        uv = [(su[i] * MM + 0.5, sv[i, j] * MM + 0.5) for i in range(nu + 1) for j in range(nv + 1)]
        side = '−X' if sx < 0 else '+X'
        ob = E._obj(f'围板·风琴褶·{ctx.key}·{side}', V, F, c, [fab], smooth=None, uv=uv)
        ob.data.shade_smooth()
        sol = ob.modifiers.new('布厚', 'SOLIDIFY')
        sol.thickness = 1.1 * MM
        sol.offset = 0.0
        sol.use_even_offset = False      # 褶折得很紧，等厚会在折顶把点甩出去
        # 滚边（两头）与嵌条（两条缝线）
        acc = E._Acc()
        for row in (0, nu):
            Vt, Ft = _binding(S, row, 2.2)
            acc.add([tuple(p) for p in Vt], Ft, 0)
        Vt, Ft = _tube(A, 3.0, n=12)
        acc.add([tuple(p) for p in Vt], Ft, 0)
        Vt, Ft = _tube(B, 2.2, n=12)
        acc.add([tuple(p) for p in Vt], Ft, 1)
        ob2 = E._obj(f'围板·风琴褶·{ctx.key}·{side}·滚边与嵌条', acc.V, acc.F, c, [bind, keder], acc.M, smooth=80.0)
        obs += [ob, ob2]
    return obs
