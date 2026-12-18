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
另外每个姿态在场景上记一个「翻起侧」（−1 / +1 / 0），render.py 第 3 张图按它把相机放到翻起的那一侧。

第二轮（2026-12-18）：
- 地面跟着 layout.FLOOR_Z（整张床往下放 100，地面 z −300）；床头柜离围板外面（layout.X_OUT）仍留 320，地毯离床尾围板外面留 180；
- 世界加一层「只给反射」的环境：Blender 自带的 studiolights/world/interior.exr（一间有窗的卧室），
  只有光泽反射的光线（Light Path 的 Is Glossy Ray）看得到它；相机、漫反射、透射看到的还是原来那一片灰，
  所以整体曝光和房间的样子不变，金属、漆面、地面里才有东西可映。
  环境的亮度跟着世界的 Background 强度走（反射强度 = Background 强度 × ENV_GAIN，由 render.py 的 set_world 一起写；原来的驱动有依赖环，去掉了），
  render.py 按视角把世界调暗（清晨、夜里）时，反射一起暗下去；
  贴图里窗外太阳那一点有三万多，夹到 ENV_CLAMP，饱和度降到 ENV_SAT（反射里不要出现房间原来的黄椅子绿床罩）；
- 地面微水泥、背墙石灰按真东西重做纹理（见各自的函数）。"""
import math
import os
import bpy
import numpy as np
from .common import MM, coll, mesh_obj, add_bevel
from . import layout as L

FLOOR_Z = L.FLOOR_Z      # −300（第二轮往下放 100）
WALL_Y = -725.0          # 背墙内面
WALL_TOP = 5500.0        # 地面以上 5.5 m（见上）
WALL_HALF = 60000.0      # 墙半宽：60 m，墙的两端缩到灭点上，看不出来
WALL_T = 120.0
GAP_H, GAP_D = 8.0, 12.0  # 墙脚凹缝：高 8、进深 12
FLOOR_HALF = 60000.0     # 地面 120 m 见方，边缘在地平线上

WORLD_NAME = '布景·世界'
WORLD_COLOR = (0.50, 0.50, 0.50)   # 中性灰（线性）
WORLD_STRENGTH = 0.15
# 只给反射的环境（见文件头）
ENV_FILE = 'interior.exr'
ENV_GAIN = 15.0          # 反射里的环境亮度 = 世界 Background 强度 × 15（白天 0.10 → 1.5，贴图平均亮度约 1；和被灯照亮的墙差不多亮）
ENV_CLAMP = 12.0         # 夹掉窗外的太阳（原图 3 万多），不在镀铬上打出萤火虫
ENV_SAT = 0.45
ENV_TINT = (1.0, 0.92, 0.82)   # 约 5000 K 相对 6500 K
ENV_ROT = math.radians(-60.0)   # 绕 z 转：窗子落在主光那一侧（相机右前方），反射里的亮面和主光方向一致

# 明度（线性）：墙 0.30 灰米、地 0.17 暖灰（围板燕麦斜纹约 0.41 → 地低一档以上）、毯 0.25 燕麦灰
WALL_RGB = (0.305, 0.292, 0.272)
FLOOR_RGB = (0.150, 0.147, 0.142)   # 第二轮评审：地面降一档、略偏冷，和暖灰褐的围挡分开
RUG_RGB = (0.115, 0.105, 0.092)     # 第二轮评审：0.06 的深炭灰在主图前景读成一块水泥台阶，改成低反差的燕麦灰羊毛
OAK_RGB = (0.050, 0.034, 0.022)    # 烟熏橡木（深）

# 床头柜（毫米）：−X 侧（主图相机那一侧），离围板外面（|x| 728）320
NS_SIDE = -1
NS_X0 = L.X_OUT + 320.0
NS_X1 = NS_X0 + 500.0
NS_Y0, NS_Y1 = -300.0, 100.0
NS_H = 530.0
# 地毯（毫米）：床尾围板外面 y 2130，毯离它 180
RUG = (-950.0, 1150.0, L.Y_FOOT_OUT + 180.0, L.Y_FOOT_OUT + 1450.0)   # 第二轮评审：缩小，主图左下角只进一小角
RUG_T = 5.0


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
    """石灰墙（手抹石灰 + 石灰水刷面）：
    - 石灰水刷出来的云：大小两层扭过的噪声，明度 ±7%，冷暖一点点不同（干得快的地方偏白偏冷）；
    - 手抹的墙面不平：30 cm 量级的缓起伏（凹凸距离 2 mm，强度很低，只在掠射光下看得出）；
    - 石灰里的细砂：0.5 mm 的颗粒凹凸，离远了淡掉；
    - 极哑：粗糙度 0.92–0.98，镜面反射很低"""
    N = _N('布景·石灰墙')
    co = N.co()
    n1 = N.noise(co, 0.8, detail=8.0, rough=0.62, distortion=0.6)
    n2 = N.noise(co, 6.0, detail=6.0, rough=0.55, distortion=1.2)
    t = N.mul(N.maprange(n1, 0.3, 0.7, 0.93, 1.06), N.maprange(n2, 0.3, 0.7, 0.97, 1.03))
    warm = N.n('ShaderNodeMix', data_type='RGBA', blend_type='MIX')
    N.link(N.maprange(n1, 0.35, 0.65, 0.0, 1.0), warm.inputs['Factor'])
    warm.inputs[6].default_value = (WALL_RGB[0] * 1.015, WALL_RGB[1], WALL_RGB[2] * 0.97, 1.0)
    warm.inputs[7].default_value = (WALL_RGB[0] * 0.99, WALL_RGB[1] * 1.005, WALL_RGB[2] * 1.02, 1.0)
    mul = N.n('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    mul.inputs['Factor'].default_value = 1.0
    N.link(warm.outputs[2], mul.inputs[6])
    c = N.n('ShaderNodeCombineColor')
    for k in ('Red', 'Green', 'Blue'):
        N.link(t, c.inputs[k])
    N.link(c.outputs[0], mul.inputs[7])
    N.link(mul.outputs[2], N.b.inputs['Base Color'])
    und = N.noise(co, 3.0, detail=3.0, rough=0.5)
    nrm = N.bump(und, 0.05, 0.002)
    nrm = N.bump(n2, 0.04, 0.0006, normal=nrm)
    sand = N.noise(co, 2200.0, detail=2.0)
    cd = N.n('ShaderNodeCameraData')
    fade = N.maprange(cd.outputs['View Distance'], 1.5, 5.0, 1.0, 0.0)
    bp = N.n('ShaderNodeBump')
    bp.inputs['Distance'].default_value = 0.00015
    N.link(N.mul(fade, 0.25), bp.inputs['Strength'])
    N.link(sand, bp.inputs['Height'])
    N.link(nrm, bp.inputs['Normal'])
    N.link(bp.outputs['Normal'], N.b.inputs['Normal'])
    N.link(N.maprange(n2, 0.3, 0.7, 0.92, 0.98), N.b.inputs['Roughness'])
    N.b.inputs['Specular IOR Level'].default_value = 0.25
    return N.m


def _mat_floor():
    """微水泥（抹两遍、上一层哑光封闭剂）：
    - 抹刀一刀一刀留下的云：大的明暗团（60–80 cm）± 6%，叠两组方向不同的抹痕（拉长、扭过的噪声，±3%）；
    - 封闭剂磨得亮的地方（抹痕的脊）粗糙度低到 0.42，别处 0.62；
    - 细的砂粒和针孔：稀疏的小暗点（Voronoi，0.6 mm）；
    - 凹凸很浅：抹痕的边 + 细砂，远处淡掉"""
    N = _N('布景·微水泥')
    co = N.co()
    n1 = N.noise(co, 1.3, detail=8.0, rough=0.55, distortion=0.4)
    tr = []
    for rot, sc in ((0.55, (1.0, 2.6, 1.0)), (-0.9, (1.0, 3.2, 1.0))):
        mp = N.n('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = sc
        mp.inputs['Rotation'].default_value = (0.0, 0.0, rot)
        N.link(co, mp.inputs['Vector'])
        tr.append(N.noise(mp.outputs[0], 7.0, detail=5.0, rough=0.6, distortion=1.4))
    stroke = N.n('ShaderNodeMath', operation='MAXIMUM')
    N.link(tr[0], stroke.inputs[0]); N.link(tr[1], stroke.inputs[1])
    stroke = stroke.outputs[0]
    t = N.mul(N.maprange(n1, 0.3, 0.7, 0.93, 1.07), N.maprange(stroke, 0.45, 0.8, 1.03, 0.97))
    vo = N.n('ShaderNodeTexVoronoi')
    vo.inputs['Scale'].default_value = 1600.0
    vo.inputs['Randomness'].default_value = 1.0
    N.link(co, vo.inputs['Vector'])
    spots = N.n('ShaderNodeMath', operation='MULTIPLY')
    N.link(N.maprange(vo.outputs['Distance'], 0.0, 0.09, 1.0, 0.0), spots.inputs[0])
    N.link(N.maprange(N.noise(co, 300.0, detail=1.0), 0.6, 0.7, 0.0, 1.0), spots.inputs[1])   # 稀疏
    t = N.mul(t, N.maprange(spots.outputs[0], 0.0, 1.0, 1.0, 0.6))
    N.link(N.tint(FLOOR_RGB, t), N.b.inputs['Base Color'])
    N.link(N.maprange(stroke, 0.45, 0.85, 0.62, 0.42), N.b.inputs['Roughness'])   # 哑光封闭剂：只留一点模糊的倒影（太光会把反射环境整片映上来，地面发白）
    nrm = N.bump(stroke, 0.03, 0.0004)
    cd = N.n('ShaderNodeCameraData')
    fade = N.maprange(cd.outputs['View Distance'], 1.5, 5.0, 1.0, 0.0)
    bp = N.n('ShaderNodeBump')
    bp.inputs['Distance'].default_value = 0.0001
    N.link(N.mul(fade, 0.06), bp.inputs['Strength'])
    N.link(N.noise(co, 1200.0, detail=3.0), bp.inputs['Height'])
    N.link(nrm, bp.inputs['Normal'])
    N.link(bp.outputs['Normal'], N.b.inputs['Normal'])
    N.b.inputs['Specular IOR Level'].default_value = 0.45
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


def _env_path():
    try:
        d = bpy.utils.system_resource('DATAFILES')
    except Exception:
        d = None
    if d:
        p = os.path.join(d, 'studiolights', 'world', ENV_FILE)
        if os.path.exists(p):
            return p
    return None


def _world_nodes(w):
    """世界的节点（每次都从头建，重复调用结果一样）：
    Background（名字不改，render.py 按视角调它的颜色和强度）——相机、漫反射、透射看到的那一片灰；
    Background.反射 ——环境贴图（夹亮、降饱和、转一下），强度由驱动跟着 Background；
    两份按 Light Path 的 Is Glossy Ray 混：只有光泽反射看得到环境"""
    nt = w.node_tree
    old = nt.nodes.get('Background')
    col = tuple(old.inputs['Color'].default_value) if old else (*WORLD_COLOR, 1.0)
    st = old.inputs['Strength'].default_value if old else WORLD_STRENGTH
    if nt.animation_data:
        nt.animation_data_clear()
    nt.nodes.clear()
    N, Lk = nt.nodes, nt.links
    out = N.new('ShaderNodeOutputWorld'); out.location = (600, 0)
    bg = N.new('ShaderNodeBackground'); bg.name = bg.label = 'Background'; bg.location = (100, 120)
    bg.inputs['Color'].default_value = col
    bg.inputs['Strength'].default_value = st
    path = _env_path()
    if path is None:
        Lk.new(bg.outputs[0], out.inputs['Surface'])
        print('[stage] 找不到', ENV_FILE, '：世界只有一片灰（没有反射环境）')
        return
    img = bpy.data.images.get('布景·反射环境')
    if img is None:
        img = bpy.data.images.load(path, check_existing=True)
        img.name = '布景·反射环境'
    tc = N.new('ShaderNodeTexCoord'); tc.location = (-900, -200)
    mp = N.new('ShaderNodeMapping'); mp.location = (-700, -200)
    mp.inputs['Rotation'].default_value = (0.0, 0.0, ENV_ROT)
    Lk.new(tc.outputs['Generated'], mp.inputs['Vector'])
    env = N.new('ShaderNodeTexEnvironment'); env.location = (-500, -200)
    env.image = img
    Lk.new(mp.outputs['Vector'], env.inputs['Vector'])
    cl = N.new('ShaderNodeVectorMath'); cl.operation = 'MINIMUM'; cl.location = (-300, -200)
    cl.inputs[1].default_value = (ENV_CLAMP, ENV_CLAMP, ENV_CLAMP)
    Lk.new(env.outputs['Color'], cl.inputs[0])
    hs = N.new('ShaderNodeHueSaturation'); hs.location = (-120, -200)
    hs.inputs['Saturation'].default_value = ENV_SAT
    Lk.new(cl.outputs['Vector'], hs.inputs['Color'])
    # 房间里的灯是 5000 K 左右（render.py 白平衡也是 5000 K）：贴图按 D65 存的白，在这里会偏蓝，
    # 乘上 5000 K 相对 6500 K 的颜色，反射里的墙和天花才是中性的白
    tw = N.new('ShaderNodeMix'); tw.data_type = 'RGBA'; tw.blend_type = 'MULTIPLY'; tw.location = (-60, -350)
    tw.inputs['Factor'].default_value = 1.0
    Lk.new(hs.outputs['Color'], tw.inputs[6])
    tw.inputs[7].default_value = (*ENV_TINT, 1.0)
    eb = N.new('ShaderNodeBackground'); eb.name = eb.label = 'Background.反射'; eb.location = (100, -150)
    Lk.new(tw.outputs[2], eb.inputs['Color'])
    eb.inputs['Strength'].default_value = st * ENV_GAIN
    lp = N.new('ShaderNodeLightPath'); lp.location = (100, 400)
    mx = N.new('ShaderNodeMixShader'); mx.location = (380, 0)
    Lk.new(lp.outputs['Is Glossy Ray'], mx.inputs['Fac'])
    Lk.new(bg.outputs[0], mx.inputs[1])
    Lk.new(eb.outputs[0], mx.inputs[2])
    Lk.new(mx.outputs[0], out.inputs['Surface'])
    # 反射强度 = Background 强度 × ENV_GAIN：不再挂驱动（驱动读的是同一棵节点树，Blender 报依赖环），
    # render.py 的 set_world 调世界亮度时一起写这一层


def world(scene):
    w = bpy.data.worlds.get(WORLD_NAME)
    if w is None:
        w = bpy.data.worlds.new(WORLD_NAME)
        w.use_nodes = True
        bg = w.node_tree.nodes.get('Background')
        bg.inputs['Color'].default_value = (*WORLD_COLOR, 1.0)
        bg.inputs['Strength'].default_value = WORLD_STRENGTH
        _world_nodes(w)
    elif w.node_tree.nodes.get('Background.反射') is None:
        _world_nodes(w)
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
