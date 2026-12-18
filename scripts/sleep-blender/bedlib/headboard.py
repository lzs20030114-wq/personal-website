"""床头板（SPEC §21.2；终稿 = 第二轮「包」方案，见 headboard_final.md）。

形：一整块软包壳，四边卷圆，两翼顺一条 S 线落进围挡（y 840 和围挡接缝，截面和围挡侧壁一样：60 厚、上沿整半圆 R30）。
- 平面：两侧 |x| 728，背面一段大圆弧（中间 y −235、两端 −205），后竖角 R80；床那一侧的开口前面 y −62，两个内角凹圆角 R80，
  再往前是两翼内壁 |x| 668；
- 正面（z 290 以上）往床这边多出 15 的软垫层，z 290–302 一个圆鼻；z 380 以上两边往前包 30（凹面心）；
  灯檐下一条横向软枕（z 648–772，往前鼓 26）；竖灯面 z 350–640 退进 2.5；
- 侧剖面：中段顶 830、往床伸出灯檐（底面 800、鼻端 y 157，R11 / R8）；两翼顶 830 平到 y 135，R28 转下去，三次贝塞尔落到 y 760 的上沿 z 100；
- 材质：外壳（两翼、顶、背、灯檐）深一档的平纹，心（软垫面、软枕）浅一档的圈绒，竖灯面透光针织最浅，
  让位面 z 100–290 灰褐斜纹，再往下与两翼内壁 z 70 以下是炭灰毛毡（= 围挡内衬）；三道 ⌀5 包边（z 348、645、774）+ 两翼内壁 y 18 处一道竖包边，
  材质边都落在包边上（网格在这几条线上先切开）。

做法：整块壳是一个「有符号距离场」（毫米，站上坐标），在 3 mm 的格子上算，用 Blender 自带的 openvdb 抽成网格；
抽出来的点再沿梯度往等值面上推两次，法向直接取距离场的梯度（自定法向），所以不用细分也是光的。
壳在 y 170 切成三件（中段 + 两翼，缝 1.5，布包过端头 R4）。灯檐底面嵌乳白扩散条（两端顺 R40 凹圆角弯下去）+ 古铜卡框、
中间古铜岛和扬声器网罩；背面炭灰毛毡维修板（四周 2 缝）、四个转扣、IEC C8 插座；两只按键；三片钢板挂在床架上（不落地，底边离地 100）。

灯：空物体「床头板·灯控」上的 brow_dim / brow_cct / band_dim / band_cct（另有 *_w / *_emit 满亮值）驱动
「灯檐面光」「灯檐面光·左端 / 右端」「竖灯面面光」和两种发光材质（fabrics 的 brow_light / band_light）。默认关。

只在 ctx.key == 'flat' 时建，挂 ctx.static（三个场景共用）。"""
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector
from .common import MM, coll
from . import layout as LY

# ---------------------------------------------------------------- 尺寸（毫米；和 layout.py 共用的从那里取）
BOT = LY.SKIRT_BOTTOM            # −200：床头板与围挡下沿，离地 100
TOP = 830.0                      # 顶
X_OUT, X_IN = LY.X_OUT, LY.X_IN  # 两翼 / 围挡的外面 728、内壁 668
RIM = LY.RIM_Z                   # 围挡上沿 z 100
RIM_R = float(getattr(LY, 'RIM_R', 30.0))        # 上沿卷边半径（60 厚两边各 R30 = 整半圆）
SEAM_Y = float(getattr(LY, 'HB_SEAM_Y', 840.0))  # 两翼和围挡的接缝
SPLIT_Y = float(getattr(LY, 'HB_SPLIT_Y', 170.0))  # 中段和两翼的分件缝
GAP = 0.75                       # 分件缝两边各让 0.75（缝宽 1.5）
END_R = 4.0                      # 分件处布包过端头的圆角（终稿写 R2；3 mm 的格子画不圆 R2，海绵包布的端头实际也在 R3–R5）
GRID = 3.0                       # 距离场取样的格子（毫米）
Y_FACE = -62.0                   # 让位面（z 290 以下）
CUSH = 15.0                      # 软垫层（z 302 以上面到 y −47）
RC = 80.0                        # 开口两个内角的凹圆角
COVE_C = (X_IN - RC, Y_FACE + RC)   # 凹圆角圆心 (588, 18)；y 18 = 两翼内壁的切线
BACK_MID, BACK_END = -235.0, -205.0
# 第二轮评审（12-18）：侧面还是方块拼的——背面笔直、顶面平。背面往后倾约 4.7°（底边中间 y −300、顶上 −215：
# 底厚约 240、顶厚约 170），顶面往两端落 10 的拱，背后顶棱 R85
BACK_LOW, BACK_HIGH = -300.0, -215.0          # 背面中间在底（z −200）、顶（z 830）处的 y
ARCH = 10.0                                   # 顶面的拱：两端（|x| 728）比中间低 10，前后一样（只拱背后那段会在侧面看出一道台阶）
R_BACK_PLAN = 80.0               # 后竖角
BROW_Z = 800.0                   # 灯檐底面
NOSE_Y = 157.0                   # 灯檐鼻端
NOSE_TOP = 826.0
NOSE_R = 13.0                    # 灯檐鼻端上下两个圆角都 R13：800–826 是一个整圆鼻（原来 R11 + R8，读成一片薄边）
WING_TURN = (165.0, 50.0)       # 两翼顶从 y 165 才转下去（R50）：灯檐鼻端（y 170）整段长进两翼，端头不再缺一口
WING_LAND = 760.0
WING_K = (0.40, 0.62)
WING_LEAN = 18.0
FACE_FILLET = 40.0               # 正面 / 两翼内壁 → 灯檐底面的凹圆角
KEYS = [(-430.0, 320.0), (430.0, 320.0)]   # 左键（人躺着的左手边 = −X）一个凸点，右键两个
BAND = (350.0, 640.0)            # 竖灯面
BAND_INSET = 2.5
SAG, SAG_Z0, SAG_Z1, SAG_T0 = 30.0, 380.0, 560.0, 0.0
# 凹面心、上枕过凹圆角时收掉的角度：终稿写的是 50°→90° / 35°→85°，按那个收，凹圆角里 56 mm 弧长要退掉 30 mm，
# 侧光下是一道扭着的折痕；改成从凹圆角一开始（0°）就慢慢收，只少不多（净空只会更大）
ROLL, ROLL_Z0, ROLL_Z1, RT0, RT1 = 26.0, 648.0, 772.0, 20.0, 88.0
WELT_Z = (348.0, 645.0, 774.0)   # 三道横包边
WELT_V = (70.0, 774.0)           # 两翼内壁 y 18 那道竖包边的上下端
WELT_R = 2.5
GROOVE, GROOVE_W = 1.3, 5.0      # 包边两侧布被拉进缝里：深 1.3、半宽约 5 的浅槽
FELT_TOP, WING_FELT_TOP = 100.0, 58.0   # 两翼内壁毛毡到 58，和围挡内壁一样高（接缝两边连得上）
TWILL_TOP = 289.5                # 圆鼻底面以下是斜纹（圆鼻底面本身归圈绒，布从软垫上包下来）

# 灯檐底面嵌件（毫米；s = 沿灯檐底面横向量的弧长，两端顺凹圆角弯下去）
DIFF = dict(S=688.0, Y0=-3.0, Y1=145.0, R=30.0)      # 乳白扩散条
FRAME_W = 2.0                                        # 古铜卡框宽
POCKET_GAP = 0.3
H_FRAME, H_DIFF, H_ISLAND, H_GRILLE, H_POCKET = 0.4, 1.2, 0.6, 0.9, 3.0   # 各件面离灯檐底面往里退多少
ISLAND = dict(cx=0.0, cy=118.0, hx=42.0, hy=25.0, r=8.0, hole=20.6, grille=20.0)
S_ARC0 = BROW_Z - FACE_FILLET    # 760：凹圆角在两翼内壁上的切点高度

# 背面维修板
PANEL = dict(hx=620.0, z0=-150.0, z1=720.0, r=14.0, gap=2.0, t0=0.6, t1=15.6, depth=17.6)
SOCKET = (450.0, -105.0)         # IEC C8 插座（x, z），在维修板下部
TURN_BTN = [(-575.0, -110.0), (575.0, -110.0), (-575.0, 680.0), (575.0, 680.0)]


# ---------------------------------------------------------------- 二维距离场工具
def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, dtype=np.float32) - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def rounded_poly(verts, step=3.0):
    """verts: [(u, v, r)]，闭合；每个角按 r 倒圆，返回加密后的折线 (n,2)"""
    V = np.array([(a, b) for a, b, _ in verts], dtype=float)
    R = [r for _, _, r in verts]
    n = len(V)
    out = []
    for i in range(n):
        p, a0, b0 = V[i], V[i - 1], V[(i + 1) % n]
        r = R[i]
        if r <= 0:
            out.append(p)
            continue
        ua = (a0 - p) / np.linalg.norm(a0 - p)
        ub = (b0 - p) / np.linalg.norm(b0 - p)
        th = math.acos(np.clip(np.dot(ua, ub), -1, 1)) / 2
        t = r / math.tan(th)
        p1, p2 = p + ua * t, p + ub * t
        bis = (ua + ub) / np.linalg.norm(ua + ub)
        c = p + bis * r / math.sin(th)
        a1 = math.atan2(*(p1 - c)[::-1])
        a2 = math.atan2(*(p2 - c)[::-1])
        da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
        m = max(3, int(abs(da) * r / step))
        for k in range(m + 1):
            a = a1 + da * k / m
            out.append(c + r * np.array([math.cos(a), math.sin(a)]))
    return np.array(out)


def sdf_poly(P, U, V):
    """多边形的有符号距离（里面为负）；U、V 可以互相广播"""
    U = np.asarray(U, dtype=np.float32)
    V = np.asarray(V, dtype=np.float32)
    shape = np.broadcast(U, V).shape
    d = np.full(shape, np.inf, dtype=np.float32)
    s = np.ones(shape, dtype=np.float32)
    for i in range(len(P)):
        vi, vj = P[i], P[i - 1]
        ex, ey = vj[0] - vi[0], vj[1] - vi[1]
        ee = ex * ex + ey * ey
        if ee < 1e-12:
            continue
        wx, wy = U - vi[0], V - vi[1]
        t = np.clip((wx * ex + wy * ey) / ee, 0, 1)
        bx, by = wx - ex * t, wy - ey * t
        d = np.minimum(d, bx * bx + by * by)
        c1 = V >= vi[1]
        c2 = V < vj[1]
        c3 = ex * wy > ey * wx
        flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
        s = np.where(flip, -s, s)
    return s * np.sqrt(d)


def r_isect(a, b, r):
    """圆角交：两个面相交的棱按 r 倒圆"""
    ua = np.maximum(r + a, 0)
    ub = np.maximum(r + b, 0)
    return np.minimum(-r, np.maximum(a, b)) + np.sqrt(ua * ua + ub * ub)


def r_union(a, b, r):
    """圆角并：凹进去的角按 r 补一个圆角"""
    ua = np.maximum(r - a, 0)
    ub = np.maximum(r - b, 0)
    return np.maximum(r, np.minimum(a, b)) - np.sqrt(ua * ua + ub * ub)


def rbox2(u, v, hu, hv, r):
    """二维圆角矩形的距离（中心在原点，半宽 hu、hv，角 r）"""
    qx = np.abs(u) - (hu - r)
    qy = np.abs(v) - (hv - r)
    ox, oy = np.maximum(qx, 0), np.maximum(qy, 0)
    return np.sqrt(ox * ox + oy * oy) + np.minimum(np.maximum(qx, qy), 0) - r


# ---------------------------------------------------------------- 剖面
def body_profile():
    """中段侧剖面 (y, z)：底 −200，顶 830，往前伸出灯檐（顶 y 40 后从 830 收到 824，鼻端 R11，前面 y 157）"""
    P = [(-400.0, BOT), (60.0, BOT), (60.0, 700.0), (NOSE_Y, 700.0)]
    for t in np.linspace(0, math.pi / 2, 16):
        P.append((NOSE_Y - NOSE_R + NOSE_R * math.cos(t), NOSE_TOP - NOSE_R + NOSE_R * math.sin(t)))
    for y in np.linspace(NOSE_Y - NOSE_R, 40.0, 36)[1:]:
        P.append((y, TOP - (TOP - NOSE_TOP) * float(smoothstep(40.0, NOSE_Y - NOSE_R, y))))
    P.append((-400.0, TOP))
    return np.array(P)


def wing_profile():
    """两翼侧剖面 (y, z)：顶 830 平到 y 135 → R28 转下去（往床尾斜 18°）→ 三次贝塞尔落到 (760, 100) → 上沿 100 一直往前"""
    ty, tr = WING_TURN
    zc = TOP - tr
    P = [(-400.0, BOT), (SEAM_Y + 200.0, BOT), (SEAM_Y + 200.0, RIM)]
    lean = math.radians(WING_LEAN)
    p3 = np.array([ty + tr * math.cos(lean), zc + tr * math.sin(lean)])
    p0 = np.array([WING_LAND, RIM])
    p1 = p0 + np.array([-(WING_LAND - p3[0]) * WING_K[1], 0.0])
    p2 = p3 + (p3[1] - RIM) * WING_K[0] * np.array([math.sin(lean), -math.cos(lean)])
    for t in np.linspace(0, 1, 160):
        q = (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3
        P.append((float(q[0]), float(q[1])))
    for t in np.linspace(lean, math.pi / 2, 24)[1:]:
        P.append((ty + tr * math.cos(t), zc + tr * math.sin(t)))
    P.append((-400.0, TOP))
    return np.array(P)


def opening_plan():
    """床那一侧的开口（平面 x, y）：前面 y −62，两个 R80 内角，两侧 |x| 668 一直往前"""
    return rounded_poly([(-X_IN, 3000, 0), (-X_IN, Y_FACE, RC), (X_IN, Y_FACE, RC), (X_IN, 3000, 0)], step=2.0)


try:
    from .enclosure import PROF as _EP
    ENC_PROF = np.array(_EP, dtype=float)
except Exception:
    ENC_PROF = None
PROF_BODY = body_profile()
PROF_WING = wing_profile()
PLAN_OPEN = opening_plan()
R_BACK_CIRCLE = (X_OUT ** 2 + (BACK_END - BACK_MID) ** 2) / (2 * (BACK_END - BACK_MID))
BACK_CY = BACK_MID + R_BACK_CIRCLE


def back_shift(z):
    """背面往后倾：高度 z 处的背面比 BACK_MID 那个圆弧挪多少（底 −65、顶 +20）"""
    t = (np.asarray(z, dtype=np.float32) - BOT) / (TOP - BOT)
    return (BACK_LOW - BACK_MID) + (BACK_HIGH - BACK_LOW) * t


def back_y(x, z=None):
    """背面大圆弧在 x 处的 y（给 z 时按往后倾的那个高度算）"""
    y = BACK_CY - np.sqrt(R_BACK_CIRCLE ** 2 - np.asarray(x, dtype=float) ** 2)
    return y if z is None else y + back_shift(z)


def wall_x(y):
    """灯檐两端那一段：开口侧壁在 y 处的 |x|（y 18 以前是凹圆角）"""
    y = np.asarray(y, dtype=float)
    cx, cy = COVE_C
    return np.where(y >= cy, X_IN, cx + np.sqrt(np.clip(RC * RC - (cy - y) ** 2, 0, None)))


def brow_s(ax, a, Z):
    """灯檐底面上的横向弧长坐标 s：平的那段 = |x|，过 R40 凹圆角时按弧长，再往下沿两翼内壁量（a = 离开口侧壁往里多远）"""
    k = np.maximum(FACE_FILLET - a, 0)
    phi = np.arctan2(k, np.maximum(Z - S_ARC0, 0))
    return ax - k + FACE_FILLET * phi + np.maximum(S_ARC0 - Z, 0)


# 软包表面的缓起伏：几组不同方向、不同波长的正弦叠起来（确定的，不随机；按 |x| 算，左右对称）
_RNG = np.random.default_rng(20261218)
NOISE = []
for _k in range(7):
    _d = _RNG.normal(size=3)
    _d /= np.linalg.norm(_d)
    NOISE.append((*_d, float(_RNG.uniform(70.0, 240.0)), float(_RNG.uniform(0, 2 * math.pi)), float(_RNG.uniform(0.10, 0.22))))


def soft_noise(ax, Y, Z):
    n = 0.0
    for dx, dy, dz, lam, ph, amp in NOISE:
        n = n + amp * np.sin((dx * ax + dy * Y + dz * Z) * (2 * math.pi / lam) + ph)
    return n


def shell_sdf(X, Y, Z, piece=None, detail=True):
    """壳的距离场（毫米，里面为负）。X、Y、Z 可以互相广播。
    piece：None = 整块（不切），'mid' = 中段，'wing' = 两翼（y 170 以后）；detail = 包边浅槽、维修板与灯檐嵌件的槽、键孔"""
    X = np.asarray(X, dtype=np.float32)
    ax = np.abs(X)
    Y = np.asarray(Y, dtype=np.float32)
    Z = np.asarray(Z, dtype=np.float32)
    # 平面外框：两侧 + 背面大弧，后竖角 R80
    Yb = Y - back_shift(Z)
    d_back = np.sqrt(ax * ax + (Yb - BACK_CY) ** 2) - R_BACK_CIRCLE
    d_outer = r_isect(ax - X_OUT, d_back, R_BACK_PLAN)
    # 开口与正面那层
    g = sdf_poly(PLAN_OPEN, ax, Y)                 # 开口里面为负
    cx, cy = COVE_C
    theta = np.where(ax > cx, np.degrees(np.arctan2(ax - cx, cy - Y)), 0.0).astype(np.float32)
    tw = 1.0 - smoothstep(15.0, 75.0, theta)
    tw2 = 1.0 - smoothstep(70.0, 88.0, theta)
    # 圆鼻：一般 12 高（z 290–302）；两只键左右 ±30 那一段改成 8 高，键座下沿不压皱布
    kmask = 1.0 - smoothstep(30.0, 42.0, np.abs(ax - abs(KEYS[0][0])))
    hn = 12.0 - 4.0 * kmask
    zz = np.clip((290.0 + hn - Z) / hn, 0, 1)
    tz = np.where(Z < 290.0, 0.0, CUSH * np.sqrt(np.clip(1 - zz * zz, 0, 1)))
    band = smoothstep(BAND[0] - 3, BAND[0] + 3, Z) * (1 - smoothstep(BAND[1] - 3, BAND[1] + 3, Z))
    T = tz * tw - BAND_INSET * band * tw2
    # 第二轮评审：乳白灯面不是一块平板——中间往床这边鼓 9（竖向一道弧，左右不变）
    zb = np.clip((Z - BAND[0]) / (BAND[1] - BAND[0]), 0, 1)
    # 两头收到 0：凹面心两边已经往前包了 30，再叠上鼓会顶到灯箱前面那盏面光（y −8）
    T = T + 9.0 * np.sin(np.pi * zb) * band * tw2 * (1.0 - smoothstep(300.0, 560.0, ax))
    # 凹面心：z 380 以上两边往床这边包，过凹圆角收掉
    T = T + SAG * (np.minimum(ax, cx) / cx) ** 2 * smoothstep(SAG_Z0, SAG_Z1, Z) * (1.0 - smoothstep(720.0, 780.0, Z)) \
        * (1.0 - smoothstep(SAG_T0, 90.0, theta))
    # 上枕：灯檐下一条横向软枕
    zr = np.clip((Z - ROLL_Z0) / (ROLL_Z1 - ROLL_Z0), 0, 1)
    # 两端收一点腰（像一根两端收口的靠枕，不是一条等截面的横板）
    waist = 1.0 - 0.22 * smoothstep(380.0, 600.0, ax)
    T = T + ROLL * waist * np.maximum(np.sin(np.pi * zr), 0) ** 0.7 * (1.0 - smoothstep(RT0, RT1, theta))
    if detail:
        # 包边两侧：布被拉进缝里一道浅槽（横的三道一直走到 y 18 的切线；竖的一道在切线上）
        stop = 1.0 - smoothstep(88.0, 94.0, theta)
        pucker = 1.0 + 0.35 * np.sin(ax * (2 * math.pi / 23.0))      # 缝线把布一针针拽进去：沿缝约 23 一个起伏
        for zw in WELT_Z:
            T = T - GROOVE * pucker * np.exp(-((Z - zw) / GROOVE_W) ** 2) * stop
        e = np.where(ax > cx, (np.radians(theta) - math.pi / 2) * RC, -1e3)
        T = T - GROOVE * np.exp(-(e / GROOVE_W) ** 2) * smoothstep(WELT_V[0] - 8, WELT_V[0] + 4, Z) * (1 - smoothstep(WELT_V[1], WELT_V[1] + 14, Z))
    d_front = r_union(-g - T, BROW_Z - Z, FACE_FILLET)
    d_plan = np.maximum(d_outer, d_front)
    # 侧剖面：中段 / 两翼，顶上一小带互相过渡（灯檐两端长进两翼）
    # 顶面的拱：剖面按抬高了的 Z 查（两端往下落 ARCH）；灯檐底面 800 由正面那层定，不受影响，灯檐两端薄 8
    Zp = Z + ARCH * (ax / X_OUT) ** 2 * smoothstep(740.0, 815.0, Z)
    db = sdf_poly(PROF_BODY, Y, Zp)
    dw = sdf_poly(PROF_WING, Y, Zp)
    # 两种剖面的切换不能正好落在两翼内壁（668）上：布面在那里有零点几毫米的起伏，切换落在面上就会跳出一块块平斑。
    # 切换挪到开口里 4–8 mm 的空处（z 700 以下那里两种剖面都是空的，只差距离的大小）
    s = np.maximum(smoothstep(X_IN - 8.0, X_IN - 4.0, ax), smoothstep(600.0, 690.0, ax) * smoothstep(650.0, 720.0, Z))
    d_side = (1 - s) * db + s * dw
    # 圆角半径场：底 R12，顶 R30，背后顶棱 R60，灯檐鼻端下角 R8
    rt = RIM_R + 55.0 * (1 - smoothstep(-170.0, -110.0, Y - back_shift(Z)))
    r = 12.0 + (rt - 12.0) * smoothstep(-120.0, 20.0, Z)
    L = smoothstep(760.0, 790.0, Z) * smoothstep(-60.0, -20.0, Y) * (1 - smoothstep(560.0, 660.0, ax))
    r = r * (1 - L) + NOSE_R * L
    d = r_isect(d_plan, d_side, r)
    if detail:
        # 软包的布不是 CAD 面：海绵和布有很缓的起伏（零点几毫米，波长一两百毫米）；绷在灯箱上的针织那段只留三成
        calm = 1.0 - 0.7 * band * smoothstep(12.0, -4.0, g)
        d = d + soft_noise(ax, Y, Z) * calm
        # 两个键位：⌀46 的孔，深到 y −66，孔口 R1.5
        for kx, kz in KEYS[1:]:
            cyl = np.maximum(np.sqrt((ax - kx) ** 2 + (Z - kz) ** 2) - 23.0, -66.0 - Y)
            d = r_isect(d, -cyl, 1.5)
        # 背面维修板的槽：板四周留 2，深 17.6（板面比壳面退 0.6）
        P = PANEL
        zc, hz = (P['z0'] + P['z1']) / 2, (P['z1'] - P['z0']) / 2
        fb = rbox2(ax, Z - zc, P['hx'] + P['gap'], hz + P['gap'], P['r'] + P['gap'])
        fb = np.maximum(fb, Yb - (BACK_MID + 60.0))
        d = r_isect(d, np.minimum(d_back + P['depth'], -fb), 1.2)
        # 灯檐底面嵌件的槽：卡框外缘再让 0.3，深 3
        a = -g
        sb = brow_s(ax, a, Z)
        yc, hy = (DIFF['Y0'] + DIFF['Y1']) / 2, (DIFF['Y1'] - DIFF['Y0']) / 2
        o = FRAME_W + POCKET_GAP
        fp = rbox2(sb, Y - yc, DIFF['S'] + o, hy + o, DIFF['R'] + o)
        fp = np.maximum(np.maximum(fp, 720.0 - Z), np.maximum(Z - (BROW_Z + 6.0), g - 5.0))   # 只在灯檐底面和两端内壁那一层
        d = r_isect(d, np.minimum(d + H_POCKET, -fp), 0.6)
    # 两翼最后那一段（y 790 以后，上沿已经落到 100）换成围挡的截面（同一个卷边圆心、外半边低 4、外面鼓 1.5），
    # 接缝两边的布截面一模一样（第二轮评审：两边截面对不上，接缝处一个 V 形豁口）
    if ENC_PROF is not None:
        dwall = sdf_poly(ENC_PROF, ax - (X_IN + LY.WALL_T / 2), Z)
        sw = smoothstep(780.0, 815.0, Y)
        d = (1 - sw) * d + sw * dwall
    # 和围挡的接缝（y 840）：端头不再倒圆（R1.2，只是一道 1.5 的细缝，不是凹槽）；中段和两翼的分件缝（y 170）：布包过端头
    d = r_isect(d, Y - (SEAM_Y - GAP), 1.2)
    if piece == 'mid':
        d = r_isect(d, Y - (SPLIT_Y - GAP), END_R)
    elif piece == 'wing':
        d = r_isect(d, (SPLIT_Y + GAP) - Y, END_R)
    return d


def sdf_pts(P, piece=None, detail=True, chunk=60000):
    P = np.asarray(P, dtype=np.float32)
    out = np.empty(len(P), dtype=np.float32)
    for i in range(0, len(P), chunk):
        q = P[i:i + chunk]
        out[i:i + chunk] = shell_sdf(q[:, 0], q[:, 1], q[:, 2], piece, detail)
    return out


def sdf_grad(P, piece=None, detail=True, eps=0.35):
    P = np.asarray(P, dtype=np.float32)
    G = np.empty_like(P)
    for k in range(3):
        e = np.zeros(3, dtype=np.float32)
        e[k] = eps
        G[:, k] = (sdf_pts(P + e, piece, detail) - sdf_pts(P - e, piece, detail)) / (2 * eps)
    return G


def vdb_mesh(piece, lo, hi, h, mirror, slab=24):
    """在格子上算距离场（按 x 分块，省内存），用 openvdb 抽四边形；返回 (点 毫米, 四边形)"""
    import openvdb as vdb
    xs = np.arange(0.0, hi[0] + h, h) if mirror else np.arange(lo[0], hi[0] + h, h)
    ys = np.arange(lo[1], hi[1] + h, h)
    zs = np.arange(lo[2], hi[2] + h, h)
    D = np.empty((len(xs), len(ys), len(zs)), dtype=np.float32)
    for i in range(0, len(xs), slab):
        D[i:i + slab] = np.broadcast_to(shell_sdf(xs[i:i + slab, None, None], ys[None, :, None], zs[None, None, :], piece),
                                        D[i:i + slab].shape)
    x0 = xs[0]
    if mirror:
        D = np.concatenate([D[:0:-1], D], axis=0)
        x0 = -xs[-1]
    D = np.ascontiguousarray(D)
    grid = vdb.FloatGrid(1e6)
    grid.copyFromArray(D)
    del D
    pts, quads = grid.convertToQuads(0.0)
    pts = np.asarray(pts, dtype=np.float64)
    V = np.empty_like(pts)
    V[:, 0] = x0 + pts[:, 0] * h
    V[:, 1] = ys[0] + pts[:, 1] * h
    V[:, 2] = zs[0] + pts[:, 2] * h
    return V, np.asarray(quads, dtype=np.int64)


def project(V, piece, iters=2):
    """把抽出来的点沿梯度推到等值面上（格子插值的误差约零点几毫米，推两次就贴上了）"""
    V = np.asarray(V, dtype=np.float64)
    for _ in range(iters):
        d = sdf_pts(V, piece).astype(np.float64)
        G = sdf_grad(V, piece).astype(np.float64)
        gg = np.maximum((G * G).sum(1), 0.25)
        step = np.clip(d / gg, -1.5, 1.5)
        V = V - G * step[:, None]
    return V


# ---------------------------------------------------------------- 网格小工具
def make_obj(name, V, F, collection, mats, mat_idx=None, recalc=True, flip=False, smooth=True):
    """V 毫米 (n,3)；recalc = 闭合件统一法向朝外"""
    V = np.asarray(V, dtype=np.float64)
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in (V * MM)], [], [tuple(int(i) for i in f) for f in F])
    for m in mats:
        me.materials.append(m)
    if mat_idx is not None:
        me.polygons.foreach_set('material_index', np.asarray(mat_idx, dtype=np.int32))
    me.validate(clean_customdata=False)
    if recalc or flip:
        bm = bmesh.new()
        bm.from_mesh(me)
        if recalc:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if flip:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    me.update()
    ob = bpy.data.objects.new(name, me)
    collection.objects.link(ob)
    if smooth:
        me.shade_smooth()
    else:
        me.shade_flat()
    return ob


def smooth_angle(ob, deg=35.0):
    ob.data.shade_smooth()
    try:
        ob.data.set_sharp_from_angle(angle=math.radians(deg))
    except Exception:
        pass


def bevel(ob, w, seg=2, ang=40.0):
    m = ob.modifiers.new('倒角', 'BEVEL')
    m.width = w * MM
    m.segments = seg
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(ang)
    m.harden_normals = False
    m.miter_outer = 'MITER_ARC'
    return m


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


def loft_faces(nr, npt, closed_ring=True, closed_rows=False):
    F = []
    rows = nr if closed_rows else nr - 1
    for j in range(rows):
        a, b = j * npt, ((j + 1) % nr) * npt
        for i in range(npt if closed_ring else npt - 1):
            i2 = (i + 1) % npt
            F.append([a + i, a + i2, b + i2, b + i])
    return F


def lathe_y(prof, cx, cz, n=64, closed=False):
    """绕平行于 y 的轴（过 (cx, ·, cz)）转一圈；prof = [(r, y)…]，r=0 的点只放一个"""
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
    """沿折线扫一根圆管（平行移动标架），两端收成圆头"""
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
        for end, sgn in ((0, -1), (len(P) - 1, 1)):
            c = P[end] + sgn * T[end] * r * 0.6
            V.append(c)
            ci = len(V) - 1
            base = end * n
            for j in range(n):
                j2 = (j + 1) % n
                F.append([base + j, base + j2, ci] if sgn > 0 else [base + j2, base + j, ci])
    return V, F


def rrect_loop(hu, v0, v1, r, us, n_arc=10, n_side=4):
    """圆角矩形（u ∈ [−hu, hu]，v ∈ [v0, v1]，角 r）的闭合轮廓，逆时针；长边上的点按 us（只取落在直段里的）放，
    所以同心的内外两圈可以一一对应"""
    a = hu - r
    vb, vt = v0 + r, v1 - r
    ue = [u for u in us if -a < u < a]
    P = [(-a, v0)] + [(u, v0) for u in ue] + [(a, v0)]
    for t in np.linspace(-math.pi / 2, 0, n_arc + 1)[1:]:
        P.append((a + r * math.cos(t), vb + r * math.sin(t)))
    for v in np.linspace(vb, vt, n_side + 1)[1:]:
        P.append((hu, v))
    for t in np.linspace(0, math.pi / 2, n_arc + 1)[1:]:
        P.append((a + r * math.cos(t), vt + r * math.sin(t)))
    P += [(u, v1) for u in ue[::-1]] + [(-a, v1)]
    for t in np.linspace(math.pi / 2, math.pi, n_arc + 1)[1:]:
        P.append((-a + r * math.cos(t), vt + r * math.sin(t)))
    for v in np.linspace(vt, vb, n_side + 1)[1:]:
        P.append((-hu, v))
    for t in np.linspace(math.pi, 1.5 * math.pi, n_arc + 1)[1:-1]:
        P.append((-a + r * math.cos(t), vb + r * math.sin(t)))
    return np.array(P)


def rrect_grid(hu, v0, v1, r, us, nv):
    """圆角矩形里面的格子：按列取 u（us），每列 v 的上下限按角上的圆收；返回 (nu, nv, 2) 的点和四边形"""
    us = np.unique(np.r_[[u for u in us if abs(u) < hu - 0.05], -(hu - 0.05), hu - 0.05])
    a = hu - r
    G = np.empty((len(us), nv, 2))
    for i, u in enumerate(us):
        k = max(abs(u) - a, 0.0)
        dv = r - math.sqrt(max(r * r - k * k, 0.0))
        G[i, :, 0] = u
        G[i, :, 1] = np.linspace(v0 + dv, v1 - dv, nv)
    F = []
    for i in range(len(us) - 1):
        for j in range(nv - 1):
            a0 = i * nv + j
            b0 = (i + 1) * nv + j
            F.append([a0, b0, b0 + 1, a0 + 1])
    return G, F


def slab(G, F, fmap, h0, h1):
    """把 (u,v) 格子沿 h 从 h0 到 h1 做成一块闭合的薄板：fmap(u, v, h) → (n,3)"""
    nu, nv = G.shape[:2]
    U = G[..., 0].ravel()
    Vv = G[..., 1].ravel()
    A = fmap(U, Vv, np.full_like(U, h0))
    B = fmap(U, Vv, np.full_like(U, h1))
    n = len(U)
    Fo = [list(f) for f in F] + [[i + n for i in f[::-1]] for f in F]
    # 四周的边：格子外圈
    ring = [i * nv for i in range(nu)] + [(nu - 1) * nv + j for j in range(1, nv)] + \
           [i * nv + nv - 1 for i in range(nu - 2, -1, -1)] + [j for j in range(nv - 2, 0, -1)]
    for k in range(len(ring)):
        p, q = ring[k], ring[(k + 1) % len(ring)]
        Fo.append([q, p, p + n, q + n])
    return np.vstack([A, B]), Fo


def ring_solid(L_in, L_out, fmap, h_top, h_in, h_out):
    """两圈一一对应的轮廓之间的一圈环：顶面 h_top，内壁到 h_in，外壁到 h_out，底面斜着连起来（闭合）"""
    n = len(L_in)
    rows = [fmap(L_in[:, 0], L_in[:, 1], np.full(n, h_in)), fmap(L_in[:, 0], L_in[:, 1], np.full(n, h_top)),
            fmap(L_out[:, 0], L_out[:, 1], np.full(n, h_top)), fmap(L_out[:, 0], L_out[:, 1], np.full(n, h_out))]
    V = np.vstack(rows)
    F = loft_faces(4, n, closed_ring=True, closed_rows=True)
    return V, F


# ---------------------------------------------------------------- 材质（本模块自己的几种，其余从 ctx.mats 取）
def _node_mat(name):
    m = bpy.data.materials.get(name)
    if m is not None:
        return m, None
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree


def plain_material(ctx):
    """外壳的羊毛混纺平纹（和围挡同一块布）。fabrics / 围挡模块要是已经给了这块布就用它，否则在这里建一份，
    并登记进 ctx.mats['shell_plain']，后面建的围挡可以直接拿"""
    for k in ('shell_plain', 'plain_shell', 'wool_plain', 'plain_weave', 'plain'):
        if k in ctx.mats:
            return ctx.mats[k]
    m, nt = _node_mat('羊毛平纹·外壳')
    if nt is not None:
        N, Ln = nt.nodes, nt.links
        b = N['Principled BSDF']
        base = (0.15, 0.13, 0.11)
        tc = N.new('ShaderNodeTexCoord')
        # 平纹：经纬两组纱一上一下。坐标轴平面上 sin(kx)sin(ky) + … 三项合起来，在任何朝向的面上都读成细格子
        k = 2 * math.pi / 0.0011
        sep = N.new('ShaderNodeSeparateXYZ')
        Ln.new(tc.outputs['Object'], sep.inputs[0])

        def sn(sock):
            mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = k
            Ln.new(sock, mu.inputs[0])
            s_ = N.new('ShaderNodeMath'); s_.operation = 'SINE'
            Ln.new(mu.outputs[0], s_.inputs[0])
            return s_.outputs[0]
        sx, sy, sz = sn(sep.outputs['X']), sn(sep.outputs['Y']), sn(sep.outputs['Z'])

        def mul(a, b_):
            n_ = N.new('ShaderNodeMath'); n_.operation = 'MULTIPLY'
            Ln.new(a, n_.inputs[0]); Ln.new(b_, n_.inputs[1])
            return n_.outputs[0]

        def add(a, b_):
            n_ = N.new('ShaderNodeMath'); n_.operation = 'ADD'
            Ln.new(a, n_.inputs[0]); Ln.new(b_, n_.inputs[1])
            return n_.outputs[0]
        weave = add(add(mul(sx, sy), mul(sy, sz)), mul(sz, sx))
        # 纱支不匀（粗细、毛羽）
        nz = N.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 700.0
        nz.inputs['Detail'].default_value = 4.0
        Ln.new(tc.outputs['Object'], nz.inputs['Vector'])
        hgt = N.new('ShaderNodeMath'); hgt.operation = 'MULTIPLY_ADD'
        hgt.inputs[2].default_value = 0.0
        Ln.new(nz.outputs['Fac'], hgt.inputs[0]); hgt.inputs[1].default_value = 0.8
        hgt2 = add(weave, hgt.outputs[0])
        # 远处不要细凹凸（防摩尔纹）：1.5 m 以内 1、4 m 以外 0
        cd = N.new('ShaderNodeCameraData')
        fd = N.new('ShaderNodeMapRange'); fd.interpolation_type = 'SMOOTHSTEP'
        fd.inputs['From Min'].default_value = 1.5; fd.inputs['From Max'].default_value = 4.0
        fd.inputs['To Min'].default_value = 1.0; fd.inputs['To Max'].default_value = 0.0
        Ln.new(cd.outputs['View Distance'], fd.inputs['Value'])
        st = N.new('ShaderNodeMath'); st.operation = 'MULTIPLY'; st.inputs[1].default_value = 0.22
        Ln.new(fd.outputs['Result'], st.inputs[0])
        bp = N.new('ShaderNodeBump')
        bp.inputs['Distance'].default_value = 0.00025
        Ln.new(st.outputs[0], bp.inputs['Strength'])
        Ln.new(hgt2, bp.inputs['Height'])
        Ln.new(bp.outputs['Normal'], b.inputs['Normal'])
        # 底色：纱色深浅 + 大块的漂色
        n2 = N.new('ShaderNodeTexNoise')
        n2.inputs['Scale'].default_value = 1500.0
        n2.inputs['Detail'].default_value = 3.0
        Ln.new(tc.outputs['Object'], n2.inputs['Vector'])
        n3 = N.new('ShaderNodeTexNoise')
        n3.inputs['Scale'].default_value = 18.0
        Ln.new(tc.outputs['Object'], n3.inputs['Vector'])
        mr = N.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.3; mr.inputs['From Max'].default_value = 0.7
        mr.inputs['To Min'].default_value = 0.88; mr.inputs['To Max'].default_value = 1.08
        Ln.new(n2.outputs['Fac'], mr.inputs['Value'])
        mr2 = N.new('ShaderNodeMapRange')
        mr2.inputs['From Min'].default_value = 0.35; mr2.inputs['From Max'].default_value = 0.65
        mr2.inputs['To Min'].default_value = 0.97; mr2.inputs['To Max'].default_value = 1.03
        Ln.new(n3.outputs['Fac'], mr2.inputs['Value'])
        f = mul(mr.outputs['Result'], mr2.outputs['Result'])
        mc = N.new('ShaderNodeMix'); mc.data_type = 'RGBA'; mc.blend_type = 'MULTIPLY'
        mc.inputs[0].default_value = 1.0
        mc.inputs[6].default_value = (*base, 1.0)
        cc = N.new('ShaderNodeCombineColor')
        Ln.new(f, cc.inputs[0]); Ln.new(f, cc.inputs[1]); Ln.new(f, cc.inputs[2])
        Ln.new(cc.outputs[0], mc.inputs[7])
        Ln.new(mc.outputs[2], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.85
        b.inputs['Metallic'].default_value = 0.0
        b.inputs['Specular IOR Level'].default_value = 0.35
        b.inputs['Sheen Weight'].default_value = 0.4
        b.inputs['Sheen Roughness'].default_value = 0.5
        b.inputs['Sheen Tint'].default_value = (0.42, 0.37, 0.31, 1.0)
    ctx.mats['shell_plain'] = m
    return m


def brushed_bronze(ctx):
    """灯檐卡框、扬声器岛：古铜的副本，拉丝沿 x（各向异性 0.5，切线绕 y 轴）"""
    name = '香槟古铜·拉丝'
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = ctx.mats['bronze'].copy()
    m.name = name
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    if b is not None:
        b.inputs['Anisotropic'].default_value = 0.5
        tg = nt.nodes.new('ShaderNodeTangent')
        tg.direction_type = 'RADIAL'
        tg.axis = 'Y'
        nt.links.new(tg.outputs['Tangent'], b.inputs['Tangent'])
    return m


def powder_material(ctx):
    """挂件钢板：炭灰粉末喷涂（漆，不是金属），细橘皮"""
    if 'powder' in ctx.mats:
        return ctx.mats['powder']
    return ctx.mats['charcoal']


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
    """网罩：深古铜，叠一层六边形排布的 ⌀0.9 微孔（节距 1.5），孔里近黑；只在朝下的面上开孔"""
    name = '香槟古铜·网罩孔'
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = ctx.mats['bronze'].copy()
    m.name = name
    b0 = m.node_tree.nodes.get('Principled BSDF')
    if b0 is not None:
        lk = b0.inputs['Base Color'].links
        for l_ in list(lk):
            m.node_tree.links.remove(l_)
        b0.inputs['Base Color'].default_value = (0.28, 0.22, 0.16, 1.0)
        for l_ in list(b0.inputs['Roughness'].links):
            m.node_tree.links.remove(l_)
        b0.inputs['Roughness'].default_value = 0.55
    p = 1.5e-3
    h = p * math.sqrt(3)

    def mask(nt):
        N = nt.nodes
        L = nt.links
        tc = N.new('ShaderNodeTexCoord')

        def lattice(off):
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
        mr = N.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.00048
        mr.inputs['From Max'].default_value = 0.00041
        L.new(mn.outputs[0], mr.inputs['Value'])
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


# ---------------------------------------------------------------- 壳
MAT_PLAIN, MAT_BOUCLE, MAT_KNIT, MAT_TWILL, MAT_FELT = range(5)
CUTS_Z = (WING_FELT_TOP, FELT_TOP, TWILL_TOP) + WELT_Z


def classify(C):
    """按面中心分面料：开口那一圈（离开口边线 −80…6）里，y ≤ 18 是正面（按高度分），y > 18 是两翼内壁"""
    ax = np.abs(C[:, 0])
    g = sdf_poly(PLAN_OPEN, ax, C[:, 1])
    z = C[:, 2]
    band_ = (g < 6.0) & (g > -80.0) & (z < 790.0)
    heart = band_ & (C[:, 1] <= COVE_C[1] + 1e-3)
    wing = band_ & (C[:, 1] > COVE_C[1] + 1e-3)
    idx = np.full(len(C), MAT_PLAIN, dtype=np.int32)
    idx[heart & (z < FELT_TOP)] = MAT_FELT
    idx[heart & (z >= FELT_TOP) & (z < TWILL_TOP)] = MAT_TWILL
    idx[heart & (z >= TWILL_TOP) & (z < WELT_Z[0])] = MAT_BOUCLE
    idx[heart & (z >= WELT_Z[0]) & (z < WELT_Z[1])] = MAT_KNIT
    idx[heart & (z >= WELT_Z[1]) & (z < WELT_Z[2])] = MAT_BOUCLE
    idx[wing & (z < WING_FELT_TOP)] = MAT_FELT
    return idx


def _cut(bm, co, no, sel):
    """只在跨过这个平面的面上切（快）"""
    faces = [f for f in bm.faces if sel(f)]
    if not faces:
        return
    edges = list({e for f in faces for e in f.edges})
    verts = list({v for f in faces for v in f.verts})
    bmesh.ops.bisect_plane(bm, geom=verts + edges + faces, dist=1e-6, plane_co=co, plane_no=no)


def shell_object(name, V, Q, piece, c, mats, flipx=False):
    """一件壳：推到等值面 → 沿材质线切开 → 分面料 → 法向取距离场的梯度"""
    V = project(V, piece)
    if flipx:
        V = V * np.array([-1.0, 1.0, 1.0])
        Q = Q[:, ::-1]
    me = bpy.data.meshes.new(name)
    me.from_pydata((V * MM).tolist(), [], Q.tolist())
    me.validate(clean_customdata=False)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for zc in CUTS_Z:
        zm = zc * MM

        def sel(f, zm=zm):
            zs_ = [v.co.z for v in f.verts]
            return min(zs_) < zm < max(zs_)
        _cut(bm, (0, 0, zm), (0, 0, 1), sel)
    ym = COVE_C[1] * MM

    def sel_y(f):
        ys_ = [v.co.y for v in f.verts]
        return min(ys_) < ym < max(ys_) and abs(f.verts[0].co.x) > 0.6
    _cut(bm, (0, ym, 0), (0, 1, 0), sel_y)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    n = len(me.polygons)
    C = np.empty(n * 3)
    me.polygons.foreach_get('center', C)
    idx = classify(C.reshape(-1, 3) / MM)
    me.polygons.foreach_set('material_index', idx)
    me.shade_smooth()
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    P = co.reshape(-1, 3) / MM
    Gp = P * np.array([-1.0, 1.0, 1.0]) if flipx else P
    G = sdf_grad(Gp, piece).astype(np.float64)
    if flipx:
        G[:, 0] = -G[:, 0]
    G /= np.maximum(np.linalg.norm(G, axis=1), 1e-9)[:, None]
    me.normals_split_custom_set_from_vertices([tuple(g) for g in G])
    me.update()
    ob = bpy.data.objects.new(name, me)
    c.objects.link(ob)
    return ob, P, G, idx


def build_shell(ctx, c):
    mats = [plain_material(ctx), ctx.mats['boucle'], ctx.mats['knit_light'], ctx.mats['twill_taupe'], ctx.mats['felt']]
    h = GRID
    V, Q = vdb_mesh('mid', (0.0, BACK_LOW - 16.0, BOT - 12.0), (X_OUT + 12.0, SPLIT_Y + 8.0, TOP + 12.0), h, True)
    mid, P, G, idx = shell_object('床头板·中段', V, Q, 'mid', c, mats)
    V, Q = vdb_mesh('wing', (X_IN - 14.0, SPLIT_Y - 8.0, BOT - 12.0), (X_OUT + 12.0, SEAM_Y + 8.0, TOP + 12.0), h, False)
    right, *_ = shell_object('床头板·右翼', V, Q, 'wing', c, mats)
    left, *_ = shell_object('床头板·左翼', V, Q, 'wing', c, mats, flipx=True)
    print(f'[headboard] 壳：中段 {len(mid.data.polygons)} 面，两翼各 {len(right.data.polygons)} 面')
    return mid, P, G, idx


def build_backlight(ctx, c, mid, P, G, idx):
    """竖灯面背后的自发光面：针织那些面往壳里退 3 mm 复制一份（灯箱里的灯板），透光针织后面亮起来"""
    me = mid.data
    keep = np.nonzero(idx == MAT_KNIT)[0]
    if len(keep) == 0:
        return
    nl = len(me.loops)
    vi = np.empty(nl, dtype=np.int64)
    me.loops.foreach_get('vertex_index', vi)
    ls = np.empty(len(me.polygons), dtype=np.int64)
    lt = np.empty(len(me.polygons), dtype=np.int64)
    me.polygons.foreach_get('loop_start', ls)
    me.polygons.foreach_get('loop_total', lt)
    used = {}
    Vn, Fn = [], []
    for f in keep:
        ring = vi[ls[f]:ls[f] + lt[f]]
        out = []
        for v in ring:
            if v not in used:
                used[v] = len(Vn)
                Vn.append(P[v] - G[v] * 3.0)
            out.append(used[v])
        Fn.append(out)
    ob = make_obj('床头板·竖灯面背光', Vn, Fn, c, [ctx.mats['band_light']], recalc=False)
    ob.visible_shadow = False


# ---------------------------------------------------------------- 包边
def opening_path(step=2.0):
    """开口边线上 y ≤ 18 那一段（左切点 → 前面 → 右切点），返回点 (n,2) 与往开口里的单位法向"""
    cx, cy = COVE_C
    P, N = [], []
    for t in np.linspace(math.pi, 1.5 * math.pi, int(RC * math.pi / 2 / step))[:-1]:   # 左凹圆角：从 (−668, 18) 到 (−588, −62)
        P.append((-cx + RC * math.cos(t), cy + RC * math.sin(t)))
        N.append((math.cos(t + math.pi), math.sin(t + math.pi)))
    for x in np.arange(-cx, cx, step):
        P.append((x, Y_FACE)); N.append((0.0, 1.0))
    for t in np.linspace(1.5 * math.pi, 2 * math.pi, int(RC * math.pi / 2 / step)):
        P.append((cx + RC * math.cos(t), cy + RC * math.sin(t)))
        N.append((-math.cos(t), -math.sin(t)))
    return np.array(P), np.array(N)


def march(P0, N0, piece=None, t0=-8.0, t1=70.0, dt=0.25):
    """沿 P0 + N0·t 找壳的表面（距离场从负变正的地方），P0、N0 (n,3)"""
    ts = np.arange(t0, t1 + dt, dt)
    n = len(P0)
    Q = P0[:, None, :] + N0[:, None, :] * ts[None, :, None]
    d = sdf_pts(Q.reshape(-1, 3), piece).reshape(n, len(ts))
    out = np.empty((n, 3))
    for i in range(n):
        k = np.nonzero((d[i, :-1] < 0) & (d[i, 1:] >= 0))[0]
        k = k[0] if len(k) else 0
        a, b = d[i, k], d[i, k + 1]
        t = ts[k] + dt * (-a) / max(b - a, 1e-9)
        out[i] = P0[i] + N0[i] * t
    return out


def build_welts(ctx, c):
    acc = Acc()
    p2, n2 = opening_path(2.0)
    sink = 0.3      # 管心比槽底再往里 0.3：露出来的是一道约 2.2 高的圆棱
    for zw in WELT_Z:
        P0 = np.c_[p2, np.full(len(p2), zw)]
        N0 = np.c_[n2, np.zeros(len(n2))]
        S = march(P0, N0, 'mid')
        S = S - N0 * sink
        v, f = tube(S, WELT_R, 10)
        acc.add(v, f)
    # 两翼内壁 y 18 那道竖的（左右各一）
    zs = np.arange(WELT_V[0], WELT_V[1] + 1e-6, 2.0)
    for sgn in (-1.0, 1.0):
        P0 = np.c_[np.full(len(zs), sgn * X_IN), np.full(len(zs), COVE_C[1]), zs]
        N0 = np.tile([-sgn, 0.0, 0.0], (len(zs), 1))
        S = march(P0, N0, 'mid', t0=-8.0, t1=30.0)
        S = S - N0 * sink
        v, f = tube(S, WELT_R, 10)
        acc.add(v, f)
    ob = make_obj('床头板·包边', acc.V, acc.F, c, [ctx.mats['twill_taupe']], recalc=False)
    smooth_angle(ob, 80.0)
    return ob


def build_wing_stitches(ctx, c):
    """围挡外面离上沿 48 / 51 的那道双针明线，沿两翼的 S 线一直走到床头板后竖角（第二轮评审：明线到接缝就断了，
    读成两件家具顶在一起）。做法：在两翼壁厚中线上沿 z 往下找顶面，得到顶线；顺着它在侧剖面里往里偏 48 / 51，
    再沿 −x 方向贴到外面上，一针针摆（周期 3.5、针长 2.3，和围挡一样）。"""
    ys = np.arange(SEAM_Y - 1.0, -100.0, -1.5)
    xc = X_OUT - LY.WALL_T / 2
    P0 = np.c_[np.full(len(ys), xc), ys, np.full(len(ys), RIM - 40.0)]
    N0 = np.tile([0.0, 0.0, 1.0], (len(ys), 1))
    top = march(P0, N0, None, t0=0.0, t1=TOP - RIM + 70.0, dt=0.5)
    # 顶线在侧剖面里的法向（朝外）
    yz = top[:, 1:]
    tg = np.gradient(yz, axis=0)
    tg /= np.maximum(np.linalg.norm(tg, axis=1, keepdims=True), 1e-9)
    nrm = np.stack([tg[:, 1], -tg[:, 0]], 1)
    nrm = np.where((nrm[:, 1] < 0)[:, None], -nrm, nrm)
    acc = Acc()
    per, dash, nl, nc = 3.5, 2.3, 5, 6
    taper = np.array([0.15, 0.85, 1.0, 0.85, 0.15])
    th = np.linspace(0, 2 * np.pi, nc, endpoint=False)
    for depth in (48.0, 51.0):
        L = yz - nrm * depth
        seg = np.linalg.norm(np.diff(L, axis=0), axis=1)
        cum = np.concatenate([[0.0], np.cumsum(seg)])
        cs = np.arange(4.0, cum[-1] - 4.0, per)
        tl = np.linspace(-0.5, 0.5, nl) * dash
        pts = []
        for cc in cs:
            for tt in tl:
                pts.append(np.interp(cc + tt, cum, L[:, 0]))
                pts.append(np.interp(cc + tt, cum, L[:, 1]))
        pts = np.array(pts).reshape(-1, 2)
        for sgn in (-1.0, 1.0):
            Pq = np.c_[np.full(len(pts), sgn * (X_OUT - 10.0)), pts]
            Nq = np.tile([sgn, 0.0, 0.0], (len(pts), 1))
            S = march(Pq * np.array([sgn, 1.0, 1.0]), Nq * np.array([sgn, 1.0, 1.0]), None, t0=0.0, t1=25.0, dt=0.25)
            S[:, 0] *= sgn
            S[:, 0] += sgn * 0.02
            S = S.reshape(len(cs), nl, 3)
            for k in range(len(cs)):
                o = len(acc.V)
                for i in range(nl):
                    r = taper[i]
                    for a in th:
                        acc.V.append((S[k, i, 0] + sgn * 0.26 * r * math.cos(a), S[k, i, 1], S[k, i, 2] + 0.46 * r * math.sin(a)))
                for i in range(nl - 1):
                    for j in range(nc):
                        j2 = (j + 1) % nc
                        acc.F.append([o + i * nc + j, o + i * nc + j2, o + (i + 1) * nc + j2, o + (i + 1) * nc + j])
                acc.F.append([o + j for j in range(nc)][::-1])
                acc.F.append([o + (nl - 1) * nc + j for j in range(nc)])
    ob = make_obj('床头板·明线', acc.V, acc.F, c, [ctx.mats.get('twill_taupe', ctx.mats['twill_oat'])], recalc=True)
    smooth_angle(ob, 80.0)
    return ob


# ---------------------------------------------------------------- 灯檐底面：扩散条、古铜卡框、古铜岛、网罩
def brow_map(us, vs, hs):
    """(s 带符号, y, 往壳里退 h) → 三维点（毫米）。平的那段在 z 800 + h；过 R40 凹圆角；再往下贴着两翼内壁"""
    us = np.asarray(us, dtype=float)
    y = np.asarray(vs, dtype=float)
    h = np.asarray(hs, dtype=float)
    s = np.abs(us)
    sg = np.where(us < 0, -1.0, 1.0)
    xw = wall_x(y)
    s0 = xw - FACE_FILLET
    arc = FACE_FILLET * math.pi / 2
    x = np.where(s <= s0, s, 0.0)
    z = np.where(s <= s0, BROW_Z + h, 0.0)
    phi = np.clip((s - s0) / FACE_FILLET, 0, math.pi / 2)
    ra = FACE_FILLET + h
    xa = s0 + ra * np.sin(phi)
    za = S_ARC0 + ra * np.cos(phi)
    m_arc = (s > s0) & (s <= s0 + arc)
    m_wall = s > s0 + arc
    x = np.where(m_arc, xa, x)
    z = np.where(m_arc, za, z)
    x = np.where(m_wall, xw + h, x)
    z = np.where(m_wall, S_ARC0 - (s - s0 - arc), z)
    return np.c_[sg * x, y, z]


def flat_map(us, vs, hs):
    return np.c_[us, vs, BROW_Z + np.asarray(hs, dtype=float)]


def build_brow_inlay(ctx, c):
    S, Y0, Y1, R = DIFF['S'], DIFF['Y0'], DIFF['Y1'], DIFF['R']
    # 沿 s 的取样：平的那段疏、两端（凹圆角和圆角）密
    us_f = np.r_[np.arange(-S, -560, 1.5), np.arange(-560, 560, 12.0), np.arange(560, S + 1e-6, 1.5)]
    G, F = rrect_grid(S, Y0, Y1, R, us_f, 14)
    V, Fo = slab(G, F, brow_map, H_DIFF, H_DIFF + 1.5)
    dif = make_obj('灯檐·扩散条', V, Fo, c, [ctx.mats['brow_light']], recalc=True)
    smooth_angle(dif, 40.0)
    # 古铜卡框：扩散条外一圈 2 宽，面退 0.4
    Lin = rrect_loop(S, Y0, Y1, R, us_f, n_arc=14)
    o = FRAME_W
    Lout = rrect_loop(S + o, Y0 - o, Y1 + o, R + o, us_f, n_arc=14)
    V, Fr = ring_solid(Lin, Lout, brow_map, H_FRAME, H_DIFF + 0.4, H_POCKET)
    fr = make_obj('灯檐·古铜卡框', V, Fr, c, [brushed_bronze(ctx)], recalc=True)
    smooth_angle(fr, 50.0)
    # 古铜岛：一块圆角矩形的平板，面退 0.6；网罩是贴在岛面上的一片 ⌀40 的薄圆片，外圈一道 0.6 宽的暗缝
    I = ISLAND
    us_i = np.linspace(-I['hx'], I['hx'], 29)
    G, F = rrect_grid(I['hx'], -I['hy'], I['hy'], I['r'], us_i, 12)
    G = G + np.array([I['cx'], I['cy']])
    V, Fi = slab(G, F, flat_map, H_ISLAND, H_POCKET)
    isl = make_obj('灯檐·古铜岛', V, Fi, c, [brushed_bronze(ctx)], recalc=True)
    smooth_angle(isl, 50.0)
    bevel(isl, 0.3, 2, 50.0)
    th = np.linspace(0, 2 * math.pi, 72, endpoint=False)
    rg = I['grille']

    def disc_rings(prof):
        V_, F_, rings = [], [], []
        for r_, hh in prof:
            if r_ <= 1e-9:
                rings.append(len(V_)); V_.append((I['cx'], I['cy'], BROW_Z + hh))
            else:
                rings.append(list(range(len(V_), len(V_) + len(th))))
                V_.extend((I['cx'] + r_ * math.cos(t), I['cy'] + r_ * math.sin(t), BROW_Z + hh) for t in th)
        n_ = len(th)
        for k in range(len(prof) - 1):
            A, B = rings[k], rings[k + 1]
            for j in range(n_):
                j2 = (j + 1) % n_
                if isinstance(A, int):
                    F_.append([A, B[j], B[j2]])
                elif isinstance(B, int):
                    F_.append([A[j2], A[j], B])
                else:
                    F_.append([A[j], A[j2], B[j2], B[j]])
        return V_, F_
    Vg, Fg = disc_rings([(0.0, H_ISLAND - 0.06), (rg - 0.3, H_ISLAND - 0.06), (rg, H_ISLAND - 0.01), (rg, H_ISLAND + 0.2), (0.0, H_ISLAND + 0.2)])
    gr = make_obj('灯檐·网罩', Vg, Fg, c, [grille_material(ctx)], recalc=True)
    smooth_angle(gr, 50.0)
    Vs, Fs = disc_rings([(rg, H_ISLAND - 0.03), (rg + 0.6, H_ISLAND - 0.03)])
    sl = make_obj('灯檐·网罩缝', Vs, Fs, c, [ctx.mats['charcoal']], recalc=False)
    for p_ in sl.data.polygons:
        if p_.normal.z > 0:
            p_.flip()


# ---------------------------------------------------------------- 背面：维修板、转扣、插座
def panel_map(us, vs, hs):
    us = np.asarray(us, dtype=float)
    return np.c_[us, back_y(us, vs) + np.asarray(hs, dtype=float), np.asarray(vs, dtype=float)]


def build_back(ctx, c):
    Pn = PANEL
    us = np.r_[np.arange(-Pn['hx'], -560, 2.0), np.arange(-560, 560, 20.0), np.arange(560, Pn['hx'] + 1e-6, 2.0)]
    G, F = rrect_grid(Pn['hx'], Pn['z0'], Pn['z1'], Pn['r'], us, 30)
    V, Fo = slab(G, F, panel_map, Pn['t0'], Pn['t1'])
    ob = make_obj('床头板·背面维修板', V, Fo, c, [ctx.mats['felt']], recalc=True)
    smooth_angle(ob, 40.0)
    bevel(ob, 1.5, 2, 40.0)
    # 转扣：⌀16 的炭灰阳极铝圆钮
    acc = Acc()
    for bx, bz in TURN_BTN:
        yb = float(back_y(bx, bz)) + Pn['t0']
        prof = [(0.0, yb - 1.6), (7.0, yb - 1.6), (8.0, yb - 0.8), (8.0, yb + 3.0), (0.0, yb + 3.0)]
        v, f = lathe_y(prof, bx, bz, 40)
        acc.add(v, f)
    tb = make_obj('床头板·维修板转扣', acc.V, acc.F, c, [ctx.mats['alu_dark']], recalc=True)
    smooth_angle(tb, 50.0)
    bevel(tb, 0.3, 2, 40.0)
    # IEC C8 插座：炭灰塑料面框 34 × 26，中间八字形插口（深处近黑），两根针
    sx, sz = SOCKET
    yb = float(back_y(sx, sz)) + Pn['t0']
    Ls = rrect_loop(17.0, -13.0, 13.0, 3.0, np.linspace(-17, 17, 9), n_arc=6, n_side=4)
    ang = np.arctan2(Ls[:, 1], Ls[:, 0])
    # 八字形：两个 r 5 的圆并排（中心距 7），按角度取外轮廓
    fig8 = []
    for a in ang:
        best = None
        for cx_ in (-3.5, 3.5):
            # 从原点沿 a 方向射到圆 (cx_, 0, r 5.2) 的远交点
            dx, dz = math.cos(a), math.sin(a)
            b_ = -2 * cx_ * dx
            cc = cx_ * cx_ - 5.2 * 5.2
            disc = b_ * b_ - 4 * cc
            t = (-b_ + math.sqrt(max(disc, 0))) / 2
            best = t if best is None else max(best, t)
        fig8.append((best * math.cos(a), best * math.sin(a)))
    fig8 = np.array(fig8)

    def smap(us_, vs_, hs_):
        return np.c_[sx + np.asarray(us_), yb + np.asarray(hs_), sz + np.asarray(vs_)]
    V, Fs = ring_solid(fig8, Ls, smap, -1.2, -0.3, 1.0)
    so = make_obj('床头板·插座', V, Fs, c, [ctx.mats.get('housing', ctx.mats['charcoal'])], recalc=True)
    smooth_angle(so, 40.0)
    bevel(so, 0.3, 2, 40.0)
    # 插口：八字形的底（近黑）+ 两根镀锌针
    acc = Acc()
    Vb = [(sx + u, yb - 0.3, sz + v) for u, v in fig8]
    acc.add(Vb, [list(range(len(Vb)))])
    pn = make_obj('床头板·插座插口', acc.V, acc.F, c, [ctx.mats['charcoal']], recalc=False)
    if pn.data.polygons[0].normal.y > 0:
        pn.data.polygons[0].flip()
    acc = Acc()
    for px in (-3.5, 3.5):
        v, f = lathe_y([(0.0, yb - 1.0), (0.9, yb - 0.95), (0.9, yb - 0.2), (0.0, yb - 0.2)], sx + px, sz, 16)
        acc.add(v, f)
    pi_ = make_obj('床头板·插座针', acc.V, acc.F, c, [ctx.mats.get('zinc', ctx.mats['charcoal'])], recalc=True)
    smooth_angle(pi_, 50.0)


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
    a = make_obj('按键·铝座', seat.V, seat.F, c, [ctx.mats['alu_dark']], recalc=False)
    smooth_angle(a, 40.0)
    b = make_obj('按键·键帽', cap.V, cap.F, c, [knurl_material(ctx)], recalc=False)
    smooth_angle(b, 40.0)
    d = make_obj('按键·凸点', dots.V, dots.F, c, [ctx.mats['bronze']], recalc=False)
    smooth_angle(d, 60.0)


# ---------------------------------------------------------------- 挂件：三片钢板挂在床架上，两翼两只软挂件挂在纵梁上
def hexprism_y(cx, cz, y0, y1, af):
    r = af / math.sqrt(3)
    pts = [(r * math.cos(a + math.pi / 6), r * math.sin(a + math.pi / 6)) for a in np.linspace(0, 2 * np.pi, 7)[:-1]]
    V = [(cx + x, y0, cz + z) for x, z in pts] + [(cx + x, y1, cz + z) for x, z in pts]
    F = [list(range(6))[::-1], list(range(6, 12))] + [[i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i] for i in range(6)]
    return V, F


def build_brackets(ctx, c):
    """挂件（第二轮评审改）：
    - 两侧主挂板：8 厚钢板（x ±544…552），从床头脚下端一直到纵梁顶（z −268…−138，高 130），前端翼板夹 4 厚氯丁橡胶垫，
      三颗 M8 竖着排（−252、−205 进床头脚，−155 进纵梁端面）。原来只有 60 高、两颗螺栓并在一起，靠背 1 m 高的床头板
      人一靠就晃（约 230 N·m 只有 40 的力臂）。
    - 中间一片拧在床头横梁背面（不变）。
    - 两翼挂件：从纵梁下面走（z −214…−202，在床板外缘 150 以下，不在手指那道缝里），从两翼的底面进去，
      末端一块 6 厚竖钢片（x ±690…696，z −202…−110）拧在两翼胶合板芯上。原来那两根悬在 x 666、离两翼内壁差 1 mm，什么也没挂上。
    - 两翼和围挡接缝（y 840）里面一块暗钩板，钩住两边的胶合板芯，两翼和两侧壁连成一个硬的 U。"""
    steel = Acc()
    rub = Acc()
    bolt = Acc()
    z0, z1 = -268.0, -138.0
    for s in (-1, 1):
        xa, xb = sorted((s * 544.0, s * 552.0))
        v, f = box(xa, xb, -150.0, -12.0, z0 + 20.0, z1)        # 腹板（往后伸进壳的骨架）
        steel.add(v, f)
        xf0, xf1 = sorted((s * 538.0, s * 578.0))
        v, f = box(xf0, xf1, -12.0, -4.0, z0, z1)               # 翼板
        steel.add(v, f)
        v, f = box(xf0 + 1.0, xf1 - 1.0, -4.0, 0.0, z0 + 1.0, z1 - 1.0)   # 橡胶垫
        rub.add(v, f)
        for bz in (-252.0, -205.0, -155.0):                      # 下两颗进床头脚，上一颗进纵梁端面
            v, f = hexprism_y(s * 558.0, bz, -17.3, -12.0, 13.0)
            bolt.add(v, f)
            v, f = lathe_y([(0, -12.0), (8.0, -12.0), (8.0, -13.6), (0, -13.6)], s * 558.0, bz, 24)
            bolt.add(v, f)
    # 中间一片
    v, f = box(-4.0, 4.0, -150.0, -12.0, -172.0, -138.0)
    steel.add(v, f)
    v, f = box(-40.0, 40.0, -12.0, -4.0, -172.0, -138.0)
    steel.add(v, f)
    v, f = box(-39.0, 39.0, -4.0, 0.0, -171.0, -139.0)
    rub.add(v, f)
    for bx in (-24.0, 24.0):
        v, f = hexprism_y(bx, -155.0, -17.3, -12.0, 13.0)
        bolt.add(v, f)
        v, f = lathe_y([(0, -12.0), (8.0, -12.0), (8.0, -13.6), (0, -13.6)], bx, -155.0, 24)
        bolt.add(v, f)
    # 两翼挂件：纵梁下面一块橡胶垫 + 一根 30×12 扁钢从纵梁底面（z −175 往下 27）走到两翼底面里，末端竖钢片进胶合板芯
    for s in (-1, 1):
        for yy in (420.0, 740.0):
            xa, xb = sorted((s * 540.0, s * 696.0))
            v, f = box(xa, xb, yy - 15.0, yy + 15.0, -214.0, -202.0)
            steel.add(v, f)
            xt0, xt1 = sorted((s * 690.0, s * 696.0))
            v, f = box(xt0, xt1, yy - 15.0, yy + 15.0, -202.0, -110.0)
            steel.add(v, f)
            xr0, xr1 = sorted((s * 542.0, s * 574.0))
            v, f = box(xr0, xr1, yy - 13.0, yy + 13.0, -202.0, -179.0)     # 垫块（方管）：扁钢到纵梁底面
            steel.add(v, f)
            v, f = box(xr0, xr1, yy - 13.0, yy + 13.0, -179.0, -175.0)     # 纵梁底面那层橡胶垫
            rub.add(v, f)
            for bx in (552.0, 564.0):                                       # 两颗 M6 从下往上拧进纵梁
                v, f = lathe_y([(0, -3.0), (5.0, -3.0), (5.0, 3.0), (0, 3.0)], 0.0, 0.0, 16)
                v = [(s * bx + p[0], yy + p[2], -214.0 - 3.0 + (p[1] + 3.0) * 0.5) for p in v]
                bolt.add(v, f)
        # 接缝暗钩板：x ±700…706，y 800…880，z −150…40（藏在两翼 / 围挡的软包里面）
        xh0, xh1 = sorted((s * 700.0, s * 706.0))
        v, f = box(xh0, xh1, SEAM_Y - 40.0, SEAM_Y + 40.0, -150.0, 40.0)
        steel.add(v, f)
    ob = make_obj('床头板·支架', steel.V, steel.F, c, [powder_material(ctx)], recalc=True, smooth=False)
    bevel(ob, 1.0, 2, 40.0)
    rb = make_obj('床头板·支架橡胶垫', rub.V, rub.F, c, [ctx.mats['rubber_iso']], recalc=True, smooth=False)
    bevel(rb, 0.8, 2, 40.0)
    bo = make_obj('床头板·支架螺栓', bolt.V, bolt.F, c, [ctx.mats.get('zinc', ctx.mats['charcoal'])], recalc=True)
    smooth_angle(bo, 30.0)
    bevel(bo, 0.4, 1, 40.0)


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


def _area(c, name, size, loc, aim):
    L = bpy.data.lights.new(name, 'AREA')
    L.shape = 'RECTANGLE'
    L.size, L.size_y = size
    L.energy = 0.0
    ob = bpy.data.objects.new(name, L)
    ob.location = loc
    ob.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
    c.objects.link(ob)
    ob.visible_camera = False
    ob.visible_glossy = False
    return L, ob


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
        'brow_emit': (8.0, 0.0, 100.0, '扩散条自发光满亮时的强度'),
        'band_emit': (6.0, 0.0, 100.0, '竖灯面背光满亮时的强度'),
    }
    for k, (v, lo, hi, desc) in props.items():
        ctrl[k] = float(v)
        ui = ctrl.id_properties_ui(k)
        ui.update(min=lo, max=hi, soft_min=lo, soft_max=hi, description=desc)

    # 灯檐：扩散条下方一盏 1.25 × 0.15 的面光，朝 +Y 偏 30°（几何不斜，转光膜做的）
    up = math.radians(30.0)
    L, lo = _area(c, '灯檐面光', (1.25, 0.15), (0.0, 0.0715, 0.7985), (0.0, math.sin(up), -math.cos(up)))
    L.spread = math.radians(120)
    # 两端顺凹圆角弯下去那两小段：各一盏小面光，朝床中间斜下 45°
    ends = []
    for s, nm in ((-1, '灯檐面光·左端'), (1, '灯檐面光·右端')):
        Le, _ = _area(c, nm, (0.04, 0.15), (s * 0.640, 0.0715, 0.785), (-s * 0.7071, 0.0, -0.7071))
        Le.spread = math.radians(120)
        ends.append(Le)
    # 竖灯面：布面前方一盏 1.32 × 0.29、朝 +Y。凹面心两边往前包了 30，灯放在 y −8（所有布面之前；第二轮灯面中间鼓了 9，往前挪 8），不被布挡住
    L2, lo2 = _area(c, '竖灯面面光', (1.32, 0.29), (0.0, -0.008, 0.495), (0.0, 1.0, 0.0))

    simple = []
    simple.append(_drive(L, 'energy', None, ctrl, 'dim * w', {'dim': 'brow_dim', 'w': 'brow_w'}))
    for Le in ends:
        # 两端那两盏减半（第二轮评审：翻身时它们把两翼内壁照成暖黄，那道缝成了画面里最亮最暖的地方）
        simple.append(_drive(Le, 'energy', None, ctrl, 'dim * w * 0.02', {'dim': 'brow_dim', 'w': 'brow_w'}))
    simple.append(_drive(L2, 'energy', None, ctrl, 'dim * w', {'dim': 'band_dim', 'w': 'band_w'}))
    for ch in range(3):
        for Lx in [L] + ends:
            simple.append(_drive(Lx, 'color', ch, ctrl, _color_expr(ch), {'k': 'brow_cct'}))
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
    mid, P, G, idx = build_shell(ctx, c)
    build_backlight(ctx, c, mid, P, G, idx)
    build_welts(ctx, c)
    build_wing_stitches(ctx, c)
    build_keys(ctx, c)
    build_back(ctx, c)
    build_brackets(ctx, c)
    cb = coll('灯檐', ctx.static)
    build_brow_inlay(ctx, cb)
    build_lights(ctx, cb)
    print('[headboard] 床头板（壳三件、包边、按键、维修板、插座、挂件）、灯檐嵌件、灯 建好')
