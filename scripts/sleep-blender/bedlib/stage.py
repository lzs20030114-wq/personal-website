"""布景（SPEC §17 房间部分）：
- 地面：微水泥，z −400，铺得很大（边落在地平线上，看不到）；比围板的燕麦斜纹暗一档，床能从地上分出来；
- 背墙：石灰墙，内面在 y −725（离床头板背面 600），墙脚一道 8 mm 炭灰凹缝；
  墙高 5.5 m（SPEC 写 3.0 m：3.0 m 时清晨两张图的墙顶在画面里切出一道黑斜线，抬高只是让墙顶出画，见报告）；
  底色压到线性约 0.30 的灰米色（原 0.55：墙、地、围板、床头板挤在同一档米色里，床从房间里分不出来）；
- 不做侧墙，远处交给世界色（中性灰，不再偏暖：暖色由灯的色温给，世界只是环境）；
- 两件克制的道具，给尺度和档次（2026-12-17 评审）：
  · 床头柜：深色烟熏橡木，500 × 400 × 530，放在 −X 侧床头旁（主图里在床头板左边），离围板 320，避开起夜灯在地上的光带；
    上面一摞两本书和一只哑光陶杯；
  · 地毯：床尾前面一块低绒羊毛毯，只露一条边，不伸进床底（床脚不踩在毯上，起夜灯的光带也落不到毯上）。
  两件都以「布景·」开头：render.py 的整床取景不把它们算进床；哪张图不要它们，在视角里写 hide_props。

材质在这里自己建（「布景·」开头），不再借 fabrics 的 floor / wall：布景的明度由这一个文件管。

房间只在 key == 'flat' 时建，挂 ctx.static（三个场景共用）；世界每个场景各挂一次（同一份数据）。
另外每个姿态在场景上记一个「翻起侧」（−1 / +1 / 0），render.py 第 3 张图按它把相机放到翻起的那一侧。"""
import math
import bpy
import numpy as np
from .common import MM, coll, mesh_obj, add_bevel

FLOOR_Z = -400.0
WALL_Y = -725.0          # 背墙内面
WALL_TOP = 5500.0        # 地面以上 5.5 m（见上）
WALL_HALF = 60000.0      # 墙半宽：60 m，墙的两端缩到灭点上，看不出来
WALL_T = 120.0
GAP_H, GAP_D = 8.0, 12.0  # 墙脚凹缝：高 8、进深 12
FLOOR_HALF = 60000.0     # 地面 120 m 见方，边缘在地平线上

WORLD_NAME = '布景·世界'
WORLD_COLOR = (0.50, 0.50, 0.50)   # 中性灰（线性）
WORLD_STRENGTH = 0.15

# 明度（线性）：墙 0.30 灰米、地 0.17 暖灰（围板燕麦斜纹约 0.41 → 地低一档以上）、毯 0.25 燕麦灰
WALL_RGB = (0.305, 0.292, 0.272)
FLOOR_RGB = (0.175, 0.165, 0.150)
RUG_RGB = (0.060, 0.056, 0.051)     # 深炭灰羊毛：压住浅色的床脚那一头
OAK_RGB = (0.050, 0.034, 0.022)    # 烟熏橡木（深）

# 床头柜（毫米）：−X 侧（主图相机那一侧），围板外面 |x| 600 → 柜子从 |x| 920 起
NS_SIDE = -1
NS_X0, NS_X1 = 920.0, 1420.0
NS_Y0, NS_Y1 = -300.0, 100.0
NS_H = 530.0
# 地毯（毫米）：床尾围板外面约 2080，毯从 2260 起往外
RUG = (-1150.0, 1250.0, 2260.0, 3900.0)
RUG_T = 7.0


def _box(x0, x1, y0, y1, z0, z1):
    V = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
         (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return V, F


# ---------------------------------------------------------------- 材质（自带，按名字取，重复建会复用）
class _N:
    """很小的节点帮手：只用到 Blender 自带节点"""

    def __init__(self, name):
        m = bpy.data.materials.get(name)
        if m is None:
            m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        self.m, self.nt = m, nt
        self.out = nt.nodes.new('ShaderNodeOutputMaterial')
        self.b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        self.b.name = 'Principled BSDF'
        nt.links.new(self.b.outputs[0], self.out.inputs['Surface'])

    def n(self, kind, **kw):
        node = self.nt.nodes.new(kind)
        for k, v in kw.items():
            setattr(node, k, v)
        return node

    def link(self, a, b):
        self.nt.links.new(a, b)

    def co(self):
        return self.n('ShaderNodeTexCoord').outputs['Object']

    def noise(self, vec, scale, detail=4.0, rough=0.5, distortion=0.0):
        t = self.n('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = scale
        t.inputs['Detail'].default_value = detail
        t.inputs['Roughness'].default_value = rough
        t.inputs['Distortion'].default_value = distortion
        self.link(vec, t.inputs['Vector'])
        return t.outputs['Fac']

    def maprange(self, x, a, b, c, d):
        r = self.n('ShaderNodeMapRange', clamp=True)
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = a, b
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = c, d
        self.link(x, r.inputs['Value'])
        return r.outputs['Result']

    def mul(self, a, b):
        r = self.n('ShaderNodeMath', operation='MULTIPLY')
        for i, x in enumerate((a, b)):
            if isinstance(x, (int, float)):
                r.inputs[i].default_value = x
            else:
                self.link(x, r.inputs[i])
        return r.outputs[0]

    def tint(self, rgb, fac):
        """rgb × fac（fac 是一个数值插座）"""
        r = self.n('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
        r.inputs['Factor'].default_value = 1.0
        r.inputs[6].default_value = (*rgb, 1.0)
        c = self.n('ShaderNodeCombineColor')
        for k in ('Red', 'Green', 'Blue'):
            self.link(fac, c.inputs[k])
        self.link(c.outputs[0], r.inputs[7])
        return r.outputs[2]

    def bump(self, h, strength, dist, normal=None):
        bp = self.n('ShaderNodeBump')
        bp.inputs['Strength'].default_value = strength
        bp.inputs['Distance'].default_value = dist
        self.link(h, bp.inputs['Height'])
        if normal is not None:
            self.link(normal, bp.inputs['Normal'])
        return bp.outputs['Normal']


def _mat_wall():
    N = _N('布景·石灰墙')
    co = N.co()
    n1 = N.noise(co, 1.6, detail=6.0, rough=0.6)
    n2 = N.noise(co, 22.0, detail=5.0, distortion=0.3)
    t = N.mul(N.maprange(n1, 0.3, 0.7, 0.95, 1.05), N.maprange(n2, 0.3, 0.7, 0.985, 1.015))
    N.link(N.tint(WALL_RGB, t), N.b.inputs['Base Color'])
    N.link(N.bump(N.noise(co, 140.0, detail=4.0), 0.12, 0.0006), N.b.inputs['Normal'])
    N.b.inputs['Roughness'].default_value = 0.93
    N.b.inputs['Specular IOR Level'].default_value = 0.3
    return N.m


def _mat_floor():
    N = _N('布景·微水泥')
    co = N.co()
    n1 = N.noise(co, 0.9, detail=8.0, rough=0.55)
    sc = N.n('ShaderNodeMapping')
    sc.inputs['Scale'].default_value = (1.0, 2.4, 1.0)
    sc.inputs['Rotation'].default_value = (0.0, 0.0, 0.55)
    N.link(co, sc.inputs['Vector'])
    n2 = N.noise(sc.outputs[0], 9.0, detail=4.0, distortion=0.7)       # 抹刀痕
    t = N.mul(N.maprange(n1, 0.3, 0.7, 0.93, 1.07), N.maprange(n2, 0.35, 0.65, 0.97, 1.03))
    N.link(N.tint(FLOOR_RGB, t), N.b.inputs['Base Color'])
    N.link(N.maprange(n2, 0.3, 0.7, 0.38, 0.62), N.b.inputs['Roughness'])   # 半哑：床脚和围板在地上留一点倒影
    nrm = N.bump(n2, 0.04, 0.0005)
    nrm = N.bump(N.noise(co, 700.0, detail=3.0), 0.05, 0.0001, normal=nrm)
    N.link(nrm, N.b.inputs['Normal'])
    N.b.inputs['Specular IOR Level'].default_value = 0.5
    return N.m


def _mat_rug():
    """低绒羊毛毯：细颗粒（毛头）+ 一点不匀的纱线色"""
    N = _N('布景·羊毛地毯')
    co = N.co()
    yarn = N.noise(co, 380.0, detail=2.0, rough=0.5)
    blot = N.noise(co, 4.0, detail=3.0)
    t = N.mul(N.maprange(yarn, 0.25, 0.75, 0.86, 1.12), N.maprange(blot, 0.3, 0.7, 0.96, 1.04))
    N.link(N.tint(RUG_RGB, t), N.b.inputs['Base Color'])
    N.link(N.bump(N.noise(co, 900.0, detail=2.0), 0.55, 0.0012), N.b.inputs['Normal'])
    N.b.inputs['Roughness'].default_value = 1.0
    N.b.inputs['Sheen Weight'].default_value = 0.5
    N.b.inputs['Sheen Roughness'].default_value = 0.6
    N.b.inputs['Specular IOR Level'].default_value = 0.2
    return N.m


def _mat_oak():
    """烟熏橡木：顺 x 的纹理（Wave 加扰动）+ 射线斑，开放漆、半哑"""
    N = _N('布景·烟熏橡木')
    co = N.co()
    mp = N.n('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.0, 14.0, 6.0)      # 纹理顺着 x 拉长
    N.link(co, mp.inputs['Vector'])
    w = N.n('ShaderNodeTexWave', wave_type='BANDS', bands_direction='Y', wave_profile='SAW')
    w.inputs['Scale'].default_value = 2.2
    w.inputs['Distortion'].default_value = 7.0
    w.inputs['Detail'].default_value = 3.0
    w.inputs['Detail Scale'].default_value = 1.5
    N.link(mp.outputs[0], w.inputs['Vector'])
    grain = w.outputs['Fac']
    fine = N.noise(mp.outputs[0], 60.0, detail=3.0)
    t = N.mul(N.maprange(grain, 0.0, 1.0, 0.78, 1.25), N.maprange(fine, 0.3, 0.7, 0.93, 1.07))
    N.link(N.tint(OAK_RGB, t), N.b.inputs['Base Color'])
    N.link(N.maprange(grain, 0.0, 1.0, 0.42, 0.58), N.b.inputs['Roughness'])
    N.link(N.bump(grain, 0.10, 0.0004), N.b.inputs['Normal'])
    N.b.inputs['Coat Weight'].default_value = 0.15
    N.b.inputs['Coat Roughness'].default_value = 0.35
    return N.m


def _mat_plain(name, rgb, rough, sheen=0.0, spec=0.4):
    N = _N(name)
    N.b.inputs['Base Color'].default_value = (*rgb, 1.0)
    N.b.inputs['Roughness'].default_value = rough
    N.b.inputs['Specular IOR Level'].default_value = spec
    if sheen:
        N.b.inputs['Sheen Weight'].default_value = sheen
    return N.m


def _mat_ceramic():
    """哑光釉陶：釉面很细的颗粒，边沿略亮"""
    N = _N('布景·哑光陶')
    co = N.co()
    t = N.maprange(N.noise(co, 220.0, detail=2.0), 0.3, 0.7, 0.96, 1.04)
    N.link(N.tint((0.62, 0.60, 0.56), t), N.b.inputs['Base Color'])
    N.link(N.bump(N.noise(co, 1500.0, detail=1.0), 0.08, 0.0001), N.b.inputs['Normal'])
    N.b.inputs['Roughness'].default_value = 0.55
    N.b.inputs['Coat Weight'].default_value = 0.2
    N.b.inputs['Coat Roughness'].default_value = 0.4
    return N.m


# ---------------------------------------------------------------- 房间
def build_room(ctx, c):
    wall_m, floor_m = _mat_wall(), _mat_floor()
    charcoal = ctx.mats.get('charcoal') if hasattr(ctx.mats, 'get') else None
    if charcoal is None:
        charcoal = _mat_plain('布景·炭灰', (0.028, 0.027, 0.026), 0.7)
    # 地面：一块平面（法向朝上），从墙脚往前铺
    fl = mesh_obj('布景·地面', [(-FLOOR_HALF, WALL_Y - GAP_D, FLOOR_Z), (FLOOR_HALF, WALL_Y - GAP_D, FLOOR_Z),
                               (FLOOR_HALF, FLOOR_HALF, FLOOR_Z), (-FLOOR_HALF, FLOOR_HALF, FLOOR_Z)],
                  [(0, 1, 2, 3)], c, floor_m)
    fl.data.shade_flat()
    # 背墙：一块厚 120 的板，底边抬起 8，内面在 y −725
    V, F = _box(-WALL_HALF, WALL_HALF, WALL_Y - WALL_T, WALL_Y, FLOOR_Z + GAP_H, FLOOR_Z + WALL_TOP)
    wl = mesh_obj('布景·背墙', V, F, c, wall_m)
    wl.data.shade_flat()
    # 墙脚凹缝：退进 12 的炭灰条，上下接墙和地
    V, F = _box(-WALL_HALF, WALL_HALF, WALL_Y - WALL_T, WALL_Y - GAP_D, FLOOR_Z - 1.0, FLOOR_Z + GAP_H + 1.0)
    gp = mesh_obj('布景·墙脚凹缝', V, F, c, charcoal)
    gp.data.shade_flat()
    for ob in (fl, wl, gp):
        ob['布景'] = True
    return fl, wl, gp


# ---------------------------------------------------------------- 道具
def _rounded_slab(name, x0, x1, y0, y1, z0, z1, mat, c, bevel=3.0, seg=3):
    V, F = _box(x0, x1, y0, y1, z0, z1)
    ob = mesh_obj(name, V, F, c, mat)
    if bevel > 0:
        m = ob.modifiers.new('倒角', 'BEVEL')
        m.width = bevel * MM
        m.segments = seg
        m.limit_method = 'NONE'
        m.miter_outer = 'MITER_ARC'
        ob.data.shade_smooth()
        ob.modifiers.new('加权法向', 'WEIGHTED_NORMAL').keep_sharp = True
    return ob


def _lathe(name, prof, c, mat, n=48):
    """绕竖轴旋转一条 (r, z) 折线（毫米），首尾 r = 0 时自动封口"""
    V, F = [], []
    m = len(prof)
    for i in range(n):
        a = 2.0 * math.pi * i / n
        for r, z in prof:
            V.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(n):
        j = (i + 1) % n
        for k in range(m - 1):
            F.append((i * m + k, j * m + k, j * m + k + 1, i * m + k + 1))
    ob = mesh_obj(name, V, F, c, mat)
    ob.data.shade_smooth()
    bpy.context.view_layer.update()
    # 合并旋转轴上的重点
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.shade_smooth()
    return ob


def build_nightstand(c):
    oak = _mat_oak()
    dark = _mat_plain('布景·柜内深色', (0.018, 0.015, 0.012), 0.8)
    brass = bpy.data.materials.get('布景·拉手铜') or bpy.data.materials.new('布景·拉手铜')
    brass.use_nodes = True
    bb = brass.node_tree.nodes.get('Principled BSDF')
    bb.inputs['Base Color'].default_value = (0.55, 0.40, 0.24, 1.0)
    bb.inputs['Metallic'].default_value = 1.0
    bb.inputs['Roughness'].default_value = 0.32
    x0, x1, y0, y1 = NS_X0, NS_X1, NS_Y0, NS_Y1
    zf = FLOOR_Z
    plinth_h, inset = 60.0, 28.0
    top_t = 24.0
    obs = []
    # 退进去的踢脚（深色），柜身像浮在地上
    obs.append(_rounded_slab('布景·床头柜·踢脚', x0 + inset, x1 - inset, y0 + inset, y1 - inset, zf, zf + plinth_h + 2,
                             dark, c, bevel=1.0, seg=1))
    zb0 = zf + plinth_h
    zt0 = zf + NS_H - top_t
    # 柜身：两侧板与背板合成一块（前面挖出抽屉和开格的位置由前面的件盖住）
    obs.append(_rounded_slab('布景·床头柜·柜身', x0 + 6, x1 - 6, y0 + 6, y1 - 10, zb0, zt0 + 1, oak, c, bevel=2.0))
    # 顶板：比柜身四面各出 6，边 R4
    obs.append(_rounded_slab('布景·床头柜·顶板', x0, x1, y0, y1, zt0, zf + NS_H, oak, c, bevel=4.0, seg=4))
    # 下面开格：一块深色的内腔面（往里退 18），上缘一道横板
    zc0, zc1 = zb0 + 22, zb0 + 200
    obs.append(_rounded_slab('布景·床头柜·开格内腔', x0 + 26, x1 - 26, y1 - 30, y1 - 9, zc0, zc1, dark, c, bevel=0.5, seg=1))
    # 抽屉面：与柜身前面齐，四周 3 mm 缝（缝里是深色）
    zd0, zd1 = zc1 + 26, zt0 - 4
    obs.append(_rounded_slab('布景·床头柜·抽屉缝', x0 + 9, x1 - 9, y1 - 12, y1 - 9.5, zd0 - 3, zd1 + 3, dark, c, bevel=0.3, seg=1))
    obs.append(_rounded_slab('布景·床头柜·抽屉面', x0 + 12, x1 - 12, y1 - 10, y1 + 2, zd0, zd1, oak, c, bevel=1.5, seg=2))
    # 抽屉拉手：顶边一条 120 长的细铜条
    xm = 0.5 * (x0 + x1)
    obs.append(_rounded_slab('布景·床头柜·拉手', xm - 60, xm + 60, y1 + 2, y1 + 8, zd1 - 16, zd1 - 6, brass, c, bevel=1.5, seg=2))
    # 上面的东西：两本书（错开一点）+ 一只哑光陶杯
    ztop = zf + NS_H
    pages = _mat_plain('布景·书页', (0.62, 0.58, 0.50), 0.9)
    cov1 = _mat_plain('布景·书封·墨灰', (0.045, 0.048, 0.052), 0.7, sheen=0.3)
    cov2 = _mat_plain('布景·书封·鼠尾草', (0.16, 0.17, 0.14), 0.75, sheen=0.3)
    bx, by = x0 + 70, y0 + 120

    def book(name, w, d, t, z, rot, cov):
        # 封皮一块 + 页芯一块（页芯缩进 3、比封皮薄 2）
        a = _rounded_slab(name + '·封', -w / 2, w / 2, -d / 2, d / 2, z, z + t, cov, c, bevel=1.2, seg=2)
        b = _rounded_slab(name + '·页', -w / 2 + 5, w / 2 + 0.6, -d / 2 + 3, d / 2 - 3, z + 1.6, z + t - 1.6, pages, c, bevel=0.4, seg=1)
        for o in (a, b):
            o.location = ((bx + w / 2) * MM, (by + d / 2) * MM, 0.0)
            o.rotation_euler = (0.0, 0.0, rot)
        return [a, b]

    obs += book('布景·书1', 240, 170, 26, ztop, math.radians(-4), cov1)
    obs += book('布景·书2', 210, 150, 20, ztop + 26, math.radians(7), cov2)
    cup = _lathe('布景·陶杯', [(0.0, 0.0), (34.0, 0.0), (37.0, 3.0), (39.0, 40.0), (41.0, 86.0), (39.0, 88.0),
                              (37.0, 84.0), (35.0, 8.0), (0.0, 6.0)], c, _mat_ceramic())
    cup.location = ((x1 - 105) * MM, (y1 - 125) * MM, ztop * MM)
    obs.append(cup)
    if NS_SIDE < 0:
        # 上面按 +X 侧建，整组照 x = 0 镜像过去（网格镜像后翻法向，物体位置与转角跟着镜像）
        from mathutils import Matrix
        done = set()
        for o in obs:
            if o.data.name not in done:
                o.data.transform(Matrix.Scale(-1.0, 4, (1.0, 0.0, 0.0)))
                o.data.flip_normals()
                done.add(o.data.name)
            o.location.x = -o.location.x
            o.rotation_euler.z = -o.rotation_euler.z
    for o in obs:
        o['布景'] = True
    return obs


def build_rug(c):
    x0, x1, y0, y1 = RUG
    ob = _rounded_slab('布景·地毯', x0, x1, y0, y1, FLOOR_Z, FLOOR_Z + RUG_T, _mat_rug(), c, bevel=3.0, seg=3)
    ob['布景'] = True
    return ob


def world(scene):
    w = bpy.data.worlds.get(WORLD_NAME)
    if w is None:
        w = bpy.data.worlds.new(WORLD_NAME)
        w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (*WORLD_COLOR, 1.0)
    bg.inputs['Strength'].default_value = WORLD_STRENGTH
    w['颜色'] = list(WORLD_COLOR)
    w['强度'] = WORLD_STRENGTH
    try:
        w.cycles_visibility.diffuse = True
    except Exception:
        pass
    scene.world = w
    return w


def tip_side(pose):
    """翻起的那一侧：比较两侧床边（|x| ≥ 582 那一带）板面的最高点，高出 50 以上的一侧（−1 / +1）；差不多 = 0"""
    top = {-1: -1e9, 1: -1e9}
    for bd in pose['boards']:
        V = np.asarray(bd['V'], dtype=float)
        for s in (-1, 1):
            sel = V[s * V[:, 0] >= 582.0]
            if len(sel):
                top[s] = max(top[s], float(sel[:, 2].max()))
    d = top[1] - top[-1]
    return 0 if abs(d) < 50.0 else (1 if d > 0 else -1)


def scene_defaults(sc):
    """渲染的基本设定（render.py 会再按视角设一遍；这里让 .blend 打开就是对的色彩管理）"""
    sc.render.engine = 'CYCLES'
    try:
        sc.cycles.device = 'CPU'
    except Exception:
        pass
    vs = sc.view_settings
    try:
        vs.view_transform = 'AgX'
    except Exception:
        pass
    for lk in ('AgX - Medium High Contrast', 'Medium High Contrast'):
        try:
            vs.look = lk
            break
        except Exception:
            continue
    try:
        vs.use_white_balance = True
        vs.white_balance_temperature = 5000.0
        vs.white_balance_tint = 0.0
    except Exception:
        pass
    sc.unit_settings.system = 'METRIC'


def build(ctx):
    sc = bpy.data.scenes.get(ctx.key) or bpy.context.scene
    world(sc)
    scene_defaults(sc)
    sc['翻起侧'] = tip_side(ctx.pose)
    if ctx.key == 'flat':
        c = coll('布景·房间', ctx.static)
        build_room(ctx, c)
        pc = coll('布景·道具', ctx.static)
        build_nightstand(pc)
        build_rug(pc)
        print('[stage] 地面、背墙、墙脚凹缝、世界、床头柜、地毯 建好')
