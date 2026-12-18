"""外壳、床垫外套、床品、布景用的材质（规格 SPEC.md §15）。

键名、材质名、envelope_lib() / set_light() 的用法和占位版相同，其他模块照旧按键名取。
每个材质的主节点仍叫「Principled BSDF」（床头板模块按这个名字挂驱动、读底色、复制古铜）。

纹理坐标：
- 一律按米。默认用物体坐标（静止件的物体变换是单位阵，物体坐标 = 世界坐标）。
- 物体上有顶点属性 rest（床垫外套写的「放平时的位置」）就改用它，三个姿态的布纹贴在布上不漂。
- 被子、枕套、搭毯这种有方向的布用 UV「UVMap」（床品模块写的是米）；没有 UV 时退回上面那套坐标。
- 波纹（Wave）的周期按真实尺寸给：规格里的「scale N/m」按「周期 1/N 米」理解（例如斜纹 600/m = 1.67 mm 一道）。
  Blender 的 Wave 纹理在 scale = 1 时周期是 2π/20 ≈ 0.314，所以节点上的 scale = 0.314 × N。

防摩尔纹：织物的细凹凸都乘一个系数，Camera Data 的 View Distance 1.5 m → 1、4 m → 0（夹在 0…1）。

床垫绗缝线：读 mattress 写的 seamDist（到最近一道缝的距离，米）与 isTracer。属性不存在时 Attribute 节点给 0，
所以「有线」的条件写成 1e-7 < seamDist < 半宽：缺属性时一处线都不画（正好在顶点上的一个点除外，看不见）。

发光：brow_light / band_light / amber 的 Emission Color 与 Emission Strength 两个输入不接线，
床头板模块的驱动直接写这两个值；set_light() 也写这两个值，颜色按黑体色温算（与床头板 2700 K / 1800 K 两档一致）。
空间上的渐变（灯檐根部 1.0 → 鼻端 0.85、竖灯面上下各暗 15%）不接在这两个输入上，
而是和一份「不发光的同一块面」按渐变系数混，所以驱动照样起作用。"""
import math
import bpy
from mathutils import Matrix, Vector
from .materials import _new, _bsdf, _set

# 键名 → (中文名, 线性 RGB, 粗糙度, 金属, sheen)。只当登记表和后备，具体做法在下面各个函数里
TABLE = {
    'boucle': ('燕麦圈绒', (0.52, 0.46, 0.37), 0.92, 0, 0.65),
    'twill_oat': ('燕麦斜纹', (0.47, 0.41, 0.33), 0.85, 0, 0.45),
    'twill_taupe': ('灰褐斜纹', (0.19, 0.15, 0.11), 0.80, 0, 0.40),
    'knit_light': ('透光针织', (0.68, 0.63, 0.55), 0.90, 0, 0.30),
    'bronze': ('香槟古铜', (0.39, 0.28, 0.17), 0.36, 1, 0),
    'alu_dark': ('炭灰阳极铝', (0.12, 0.10, 0.085), 0.40, 1, 0),   # 评审：深圈读成舷窗，调成暖灰褐阳极，和按键条接近
    'opal': ('乳白扩散', (0.85, 0.83, 0.80), 0.30, 0, 0),
    'ticking': ('象牙提花', (0.78, 0.74, 0.66), 0.75, 0, 0.50),
    'airmesh': ('透气网布', (0.34, 0.30, 0.25), 0.85, 0, 0.50),
    'base_knit': ('深色防滑针织', (0.22, 0.185, 0.15), 0.88, 0, 0.35),   # 评审：床尾叠成一大片近黑，提到灰褐一档
    'godet': ('褶片炭灰', (0.17, 0.135, 0.10), 0.85, 0, 0.45),   # 评审：0.07 读成床垫裂开的黑洞，改灰褐并带一点光泽
    'charcoal': ('炭灰', (0.028, 0.027, 0.026), 0.65, 0, 0),
    'board_edge': ('炭灰染色板边', (0.028, 0.027, 0.026), 0.6, 0, 0),
    'felt': ('炭灰毛毡', (0.03, 0.029, 0.028), 1.0, 0, 0.2),
    'rubber_iso': ('隔振橡胶', (0.014, 0.014, 0.014), 0.78, 0, 0),
    'sateen': ('暖白贡缎', (0.78, 0.755, 0.70), 0.60, 0, 0.35),   # 评审：0.45 读成硅胶，粗糙度提到 0.6
    'linen': ('亚麻棉', (0.56, 0.51, 0.43), 0.82, 0, 0.25),   # 评审：枕套和被套同一个白，压暗一档成燕麦色
    'waffle': ('陶土华夫格羊毛', (0.37, 0.14, 0.075), 0.95, 0, 0.60),
    'floor': ('暖灰微水泥', (0.30, 0.28, 0.25), 0.6, 0, 0),
    'wall': ('石灰墙', (0.55, 0.52, 0.48), 0.95, 0, 0),
}
# 发光的：键名 → (中文名, 发光颜色, 默认强度, 默认色温 K)
EMIT = {
    'brow_light': ('灯檐发光面', (1.0, 0.72, 0.42), 0.0, 2700.0),
    'band_light': ('竖灯面背光', (1.0, 0.72, 0.42), 0.0, 2700.0),
    'amber': ('琥珀起夜光', (1.0, 0.45, 0.12), 0.0, 1800.0),
}

TAU20 = 2.0 * math.pi / 20.0     # Wave 纹理 scale = 1 时一个周期的长度


def wave_scale(period_m):
    """周期（米）→ Wave 节点的 scale"""
    return TAU20 / period_m


# ---------------------------------------------------------------- 黑体色（与床头板 CCT 表在 2700 / 1800 K 两点一致）
def blackbody_rgb(k):
    """色温 K → 线性 RGB（红通道归一到 1）。
    用 Planck 谱乘 CIE 1931 配色函数（Wyman 2013 的解析拟合）积分 → XYZ → 线性 Rec.709，
    规格 §15 给的两档（2700 K = 1.0/0.72/0.42，1800 K = 1.0/0.45/0.12）比纯 Planck 色白一些（相当于做过白平衡）：
    两档之间按对数插值，两档之外用最近那一档的比例校正，往高色温走时校正渐渐退到 1（6500 K 时就是纯 Planck）。"""
    def raw(t):
        def g(x, mu, s1, s2):
            s = s1 if x < mu else s2
            return math.exp(-0.5 * ((x - mu) / s) ** 2)
        X = Y = Z = 0.0
        for nm in range(380, 781, 5):
            x = nm
            xb = 1.056 * g(x, 599.8, 37.9, 31.0) + 0.362 * g(x, 442.0, 16.0, 26.7) - 0.065 * g(x, 501.1, 20.4, 26.2)
            yb = 0.821 * g(x, 568.8, 46.9, 40.5) + 0.286 * g(x, 530.9, 16.3, 31.1)
            zb = 1.217 * g(x, 437.0, 11.8, 36.0) + 0.681 * g(x, 459.0, 26.0, 13.8)
            lam = nm * 1e-9
            b = 1.0 / (lam ** 5 * (math.exp(1.4388e-2 / (lam * t)) - 1.0))
            X += xb * b; Y += yb * b; Z += zb * b
        r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z
        gg = -0.9689 * X + 1.8758 * Y + 0.0415 * Z
        bb = 0.0557 * X - 0.2040 * Y + 1.0570 * Z
        r, gg, bb = max(r, 1e-9), max(gg, 0.0), max(bb, 0.0)
        return (1.0, gg / r, bb / r)
    k = float(min(max(k, 1000.0), 12000.0))
    A = {1800.0: (1.0, 0.45, 0.12), 2700.0: (1.0, 0.72, 0.42)}
    if 1800.0 <= k <= 2700.0:
        # 两档之间：在对数里线性插
        w = (k - 1800.0) / 900.0
        out = tuple(math.exp((1 - w) * math.log(A[1800.0][i]) + w * math.log(A[2700.0][i])) for i in range(3))
    else:
        t0 = 1800.0 if k < 1800.0 else 2700.0
        r0 = raw(t0)
        corr = [A[t0][i] / max(r0[i], 0.01) for i in range(3)]
        if k > 2700.0:
            # 越往高色温越接近纯 Planck（6500 K 时校正为 1）
            e = 1.0 - min(max((math.log(k) - math.log(2700.0)) / (math.log(6500.0) - math.log(2700.0)), 0.0), 1.0)
            corr = [c ** e for c in corr]
        rk = raw(k)
        out = tuple(max(rk[i], 0.0) * corr[i] for i in range(3))
    m = max(out)
    return tuple(v / m for v in out)


# ---------------------------------------------------------------- 节点小工具
class NB:
    """往一棵节点树里加节点、连线的简写。a / b 可以是插口也可以是数"""

    def __init__(self, nt):
        self.nt, self.N, self.L = nt, nt.nodes, nt.links
        self._fade = None
        self._co = None
        self._uv = None
        self._x = -400

    def node(self, kind, inputs=None, **props):
        n = self.N.new(kind)
        n.location = (self._x, 0)
        self._x -= 40
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inputs or {}).items():
            self.put(n.inputs[k], v)
        return n

    def put(self, sock, v):
        if v is None:
            return
        if hasattr(v, 'is_output') or isinstance(v, bpy.types.NodeSocket):
            self.L.new(v, sock)
        elif isinstance(v, (tuple, list)):
            dv = sock.default_value
            n = len(dv)
            vv = list(v) + [1.0] * (n - len(v))
            sock.default_value = vv[:n]
        else:
            sock.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.node('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs[1], b)
        if c is not None:
            self.put(n.inputs[2], c)
        return n.outputs[0]

    def vmath(self, op, a, b=None, scale=None):
        n = self.node('ShaderNodeVectorMath', operation=op)
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs[1], b)
        if scale is not None:
            self.put(n.inputs['Scale'], scale)
        return n.outputs['Value'] if op in ('LENGTH', 'DOT_PRODUCT', 'DISTANCE') else n.outputs['Vector']

    def maprange(self, x, a0, a1, b0, b1, clamp=True, interp='LINEAR'):
        n = self.node('ShaderNodeMapRange', interpolation_type=interp, clamp=clamp)
        self.put(n.inputs['Value'], x)
        n.inputs['From Min'].default_value = a0
        n.inputs['From Max'].default_value = a1
        n.inputs['To Min'].default_value = b0
        n.inputs['To Max'].default_value = b1
        return n.outputs['Result']

    def mix(self, fac, a, b, blend='MIX', kind='RGBA'):
        n = self.node('ShaderNodeMix', data_type=kind, blend_type=blend)
        if kind == 'RGBA':
            self.put(n.inputs[0], fac)
            self.put(n.inputs[6], a)
            self.put(n.inputs[7], b)
            return n.outputs[2]
        if kind == 'FLOAT':
            self.put(n.inputs[0], fac)
            self.put(n.inputs[2], a)
            self.put(n.inputs[3], b)
            return n.outputs[0]
        self.put(n.inputs[0], fac)          # VECTOR
        self.put(n.inputs[4], a)
        self.put(n.inputs[5], b)
        return n.outputs[1]

    def ramp(self, fac, stops):
        """stops: [(位置, (r,g,b)), …]"""
        n = self.node('ShaderNodeValToRGB')
        self.put(n.inputs['Fac'], fac)
        el = n.color_ramp.elements
        while len(el) < len(stops):
            el.new(0.5)
        for e, (p, col) in zip(el, stops):
            e.position = p
            e.color = (*col, 1.0)
        return n.outputs['Color']

    # ---- 坐标
    def co(self):
        """米制坐标：有 rest 属性用 rest，否则物体坐标"""
        if self._co is None:
            tc = self.node('ShaderNodeTexCoord')
            at = self.node('ShaderNodeAttribute', attribute_name='rest', attribute_type='GEOMETRY')
            has = self.math('GREATER_THAN', self.vmath('LENGTH', at.outputs['Vector']), 1e-6)
            self._co = self.mix(has, tc.outputs['Object'], at.outputs['Vector'], kind='VECTOR')
        return self._co

    def uvco(self):
        """UV（米）；物体没有 UV 时（UV 恒为 0）退回 co()"""
        if self._uv is None:
            uv = self.node('ShaderNodeUVMap', uv_map='UVMap')
            has = self.math('GREATER_THAN', self.vmath('LENGTH', uv.outputs['UV']), 1e-7)
            self._uv = self.mix(has, self.co(), uv.outputs['UV'], kind='VECTOR')
        return self._uv

    def mapping(self, vec, scale=(1, 1, 1), rot=(0, 0, 0), loc=(0, 0, 0)):
        n = self.node('ShaderNodeMapping', vector_type='POINT')
        self.put(n.inputs['Vector'], vec)
        n.inputs['Scale'].default_value = scale
        n.inputs['Rotation'].default_value = rot
        n.inputs['Location'].default_value = loc
        return n.outputs['Vector']

    def fade(self):
        """离相机 1.5 m 以内 1，4 m 以外 0"""
        if self._fade is None:
            cd = self.node('ShaderNodeCameraData')
            self._fade = self.maprange(cd.outputs['View Distance'], 1.5, 4.0, 1.0, 0.0, interp='SMOOTHSTEP')
        return self._fade

    # ---- 纹理
    def noise(self, vec, scale, detail=2.0, rough=0.5, distortion=0.0, dims='3D'):
        n = self.node('ShaderNodeTexNoise', noise_dimensions=dims,
                      inputs={'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': distortion})
        return n

    def voronoi(self, vec, scale, feature='F1', metric='EUCLIDEAN', rand=1.0):
        return self.node('ShaderNodeTexVoronoi', feature=feature, distance=metric,
                         inputs={'Vector': vec, 'Scale': scale, 'Randomness': rand})

    def wave(self, vec, period_m, direction='X', profile='SIN', distortion=0.0, detail=2.0, dscale=1.0, kind='BANDS'):
        n = self.node('ShaderNodeTexWave', wave_type=kind, bands_direction=direction, rings_direction=direction
                      if direction in ('X', 'Y', 'Z') else 'SPHERICAL', wave_profile=profile,
                      inputs={'Vector': vec, 'Scale': wave_scale(period_m), 'Distortion': distortion,
                              'Detail': detail, 'Detail Scale': dscale})
        return n.outputs['Fac']

    def bump(self, height, strength, distance, normal=None, fade=True):
        """强度乘防摩尔纹系数；normal 接上一层 Bump 的输出就是串联"""
        s = self.math('MULTIPLY', self.fade(), strength) if fade else strength
        n = self.node('ShaderNodeBump', inputs={'Height': height, 'Strength': s, 'Distance': distance})
        if normal is not None:
            self.put(n.inputs['Normal'], normal)
        return n.outputs['Normal']


def _rot_to(d, up=(0.0, 0.0, 1.0)):
    """Mapping 用的欧拉角：转完以后的 X 轴 = 方向 d（p' = R p，R 第一行 = d）"""
    d = Vector(d).normalized()
    a = Vector(up)
    if abs(a.dot(d)) > 0.95:
        a = Vector((0.0, 1.0, 0.0))
    e1 = (a - d * a.dot(d)).normalized()
    e2 = d.cross(e1)
    R = Matrix((d, e1, e2))
    return tuple(R.to_euler('XYZ'))


def _fresh(name):
    """同名材质已经有了就复用（和占位版一样：一个 .blend 里每种材质只建一次）"""
    m, nt = _new(name)
    if nt is None:
        return m, None, None
    b = _bsdf(nt)
    b.location = (300, 0)
    return m, nt, b


# ---------------------------------------------------------------- 各材质
def _boucle(name, base, rough, sheen):
    """燕麦圈绒：一粒粒软圈（约 2.6 mm，夹着 1.6 mm 的小圈），圈顶亮、圈缝暗；
    圈的形用 Voronoi F1 的圆顶（不是格边的折痕，那样像拉毛的灰泥），坐标先用噪声扭一下，圈不成排"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    # 扭坐标：0.8 mm 量级
    wn = nb.noise(co, 300.0, detail=2.0)
    wv = nb.vmath('SUBTRACT', wn.outputs['Color'], (0.5, 0.5, 0.5))
    cw = nb.vmath('ADD', co, nb.vmath('SCALE', wv, scale=0.0016))
    v1 = nb.voronoi(cw, 380.0)
    v2 = nb.voronoi(nb.mapping(cw, loc=(0.37, 0.11, 0.53)), 620.0)
    d1 = nb.maprange(v1.outputs['Distance'], 0.0, 0.80, 1.0, 0.0, interp='SMOOTHSTEP')
    d2 = nb.maprange(v2.outputs['Distance'], 0.0, 0.75, 1.0, 0.0, interp='SMOOTHSTEP')
    hgt = nb.math('MAXIMUM', d1, nb.math('MULTIPLY', d2, 0.8))
    # 纤维：细噪声
    n3 = nb.noise(co, 2600.0, detail=4.0, rough=0.6)
    fib = n3.outputs['Fac']
    # 颜色：圈缝暗、圈顶亮，每个圈纱色略有深浅
    col = nb.ramp(hgt, [(0.0, (0.34, 0.30, 0.235)), (0.45, (0.45, 0.40, 0.32)), (0.9, base)])
    tint = nb.math('MULTIPLY_ADD', nb.node('ShaderNodeSeparateColor', inputs={'Color': v1.outputs['Color']}).outputs[0], 0.07, 0.965)
    n1 = nb.noise(co, 1400.0, detail=6.0)
    nf = nb.maprange(n1.outputs['Fac'], 0.3, 0.7, 0.90, 1.05)
    col = nb.mix(1.0, col, nb.math('MULTIPLY', nf, tint), blend='MULTIPLY')
    n2 = nb.noise(co, 60.0, detail=3.0)
    col = nb.mix(1.0, col, nb.maprange(n2.outputs['Fac'], 0.3, 0.7, 0.97, 1.03), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    nrm = nb.bump(hgt, 0.55, 0.0015)
    nrm = nb.bump(fib, 0.25, 0.0003, normal=nrm)
    nb.put(b.inputs['Normal'], nrm)
    nb.put(b.inputs['Roughness'], nb.maprange(hgt, 0.0, 1.0, 0.98, rough - 0.03))
    _set(b, metal=0.0, sheen=sheen, sheen_rough=0.35, spec=0.3)
    b.inputs['Sheen Tint'].default_value = (*[min(1.0, c * 1.7) for c in base], 1.0)
    return m


def _twill(name, base, rough, sheen, nap=False):
    """斜纹：沿 (1,1,1) 方向的条纹。这样在三个坐标平面（顶面、两侧、床尾）上看都是 45° 的斜纹，
    绕过转角也是连续的，没有竖接缝"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    rv = nb.mapping(co, rot=_rot_to((1.0, 1.0, 1.0)))
    # 规格：600/m（一道 1.67 mm）。在坐标平面上的间距是 d/√(2/3)，所以按 1.67 × √(2/3) 给
    per = (1.0 / 600.0) * math.sqrt(2.0 / 3.0)
    rib = nb.wave(rv, per, direction='X', profile='SIN', distortion=0.8, detail=2.0, dscale=1.5)
    # 纱支不匀：沿纱方向拉长的噪声，让斜纹深浅有一点起伏
    slub = nb.noise(nb.mapping(rv, scale=(1.0, 0.08, 0.08)), 900.0, detail=3.0)
    n9 = nb.noise(co, 900.0, detail=3.0)
    tone = nb.maprange(n9.outputs['Fac'], 0.3, 0.7, 0.96, 1.04)
    rib_t = nb.maprange(rib, 0.0, 1.0, 0.95, 1.03)
    col = nb.mix(1.0, base, nb.math('MULTIPLY', tone, rib_t), blend='MULTIPLY')
    # 大块的明暗：布面在柔光下的漂色
    n2 = nb.noise(co, 25.0, detail=2.0)
    col = nb.mix(1.0, col, nb.maprange(n2.outputs['Fac'], 0.35, 0.65, 0.985, 1.015), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    hgt = nb.math('ADD', rib, nb.math('MULTIPLY', slub.outputs['Fac'], 0.4))
    nrm = nb.bump(hgt, 0.2, 0.00025)
    if nap:
        # 灰褐：一层沿 x 拉长 8:1 的噪声当绒毛方向
        nz = nb.noise(nb.mapping(co, scale=(0.125, 1.0, 1.0)), 1200.0, detail=4.0)
        nrm = nb.bump(nz.outputs['Fac'], 0.1, 0.0003, normal=nrm)
    nb.put(b.inputs['Normal'], nrm)
    nb.put(b.inputs['Roughness'], nb.maprange(rib, 0.0, 1.0, rough + 0.04, rough - 0.04))
    _set(b, metal=0.0, sheen=sheen, sheen_rough=0.4, spec=0.4)
    b.inputs['Sheen Tint'].default_value = (*[min(1.0, c * 2.5) for c in base], 1.0)
    return m


def _knit_light(name, base, rough, sheen):
    """透光针织：Principled 与同色 Translucent 按 0.45 混；罗纹 = 竖的线圈列 + 横的线圈行"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    # 竖（线圈列，沿 z 走，按 x 变）0.9 mm，横（线圈行）1.1 mm
    wx = nb.wave(co, 1.0 / 1100.0, direction='X', profile='SIN', distortion=0.15, detail=1.0)
    wz = nb.wave(co, 1.0 / 900.0, direction='Z', profile='SIN', distortion=0.1, detail=1.0)
    # 线圈像一串 V：列的峰上叠行的起伏
    hgt = nb.math('MULTIPLY', wx, nb.maprange(wz, 0.0, 1.0, 0.55, 1.0))
    nz = nb.noise(co, 800.0, detail=3.0)
    col = nb.mix(1.0, base, nb.maprange(nz.outputs['Fac'], 0.3, 0.7, 0.96, 1.03), blend='MULTIPLY')
    col = nb.mix(1.0, col, nb.maprange(hgt, 0.0, 1.0, 0.92, 1.04), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    nrm = nb.bump(hgt, 0.22, 0.0003)
    nb.put(b.inputs['Normal'], nrm)
    _set(b, rough=rough, metal=0.0, sheen=sheen, sheen_rough=0.4, spec=0.35)
    b.inputs['Sheen Tint'].default_value = (1.0, 0.97, 0.92, 1.0)
    tr = nb.node('ShaderNodeBsdfTranslucent')
    nb.put(tr.inputs['Color'], col)
    nb.put(tr.inputs['Normal'], nrm)
    _out_mix(nb, b, tr.outputs[0], 0.45)
    return m


def _out_mix(nb, b, other, fac):
    """材质输出 = Mix(fac, Principled, other)"""
    out = next(n for n in nb.N if n.type == 'OUTPUT_MATERIAL')
    for lk in list(out.inputs['Surface'].links):
        nb.L.remove(lk)
    mx = nb.node('ShaderNodeMixShader')
    mx.inputs['Fac'].default_value = fac
    nb.L.new(b.outputs['BSDF'], mx.inputs[1])
    nb.L.new(other, mx.inputs[2])
    nb.L.new(mx.outputs['Shader'], out.inputs['Surface'])
    out.location = (700, 0)
    mx.location = (500, 0)
    return mx


def _bronze(name, base, rough):
    """香槟古铜（喷砂）：粗糙度 0.33…0.40 的细噪声，沿 x 极淡的挤出纹，凸棱粗糙度降到 0.24"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    n8 = nb.noise(co, 8000.0, detail=2.0)
    r = nb.maprange(n8.outputs['Fac'], 0.3, 0.7, 0.33, 0.40)
    geo = nb.node('ShaderNodeNewGeometry')
    edge = nb.maprange(geo.outputs['Pointiness'], 0.52, 0.56, 0.0, 1.0, interp='SMOOTHSTEP')
    r = nb.mix(edge, r, 0.24, kind='FLOAT')
    nb.put(b.inputs['Roughness'], r)
    # 挤出纹：沿 x 拉长的噪声（在任何含 x 方向的面上都是一道道顺 x 的细纹）
    ex = nb.noise(nb.mapping(co, scale=(0.02, 1.0, 1.0)), 2500.0, detail=2.0)
    nrm = nb.bump(ex.outputs['Fac'], 0.03, 0.0001, fade=False)
    sb = nb.noise(co, 9000.0, detail=1.0)
    nrm = nb.bump(sb.outputs['Fac'], 0.02, 0.00005, normal=nrm, fade=False)
    nb.put(b.inputs['Normal'], nrm)
    # 底色极淡的不匀（阳极 / 涂装批次），棱上略亮
    nl = nb.noise(co, 40.0, detail=2.0)
    col = nb.mix(1.0, base, nb.maprange(nl.outputs['Fac'], 0.35, 0.65, 0.97, 1.03), blend='MULTIPLY')
    col = nb.mix(nb.math('MULTIPLY', edge, 0.25), col, (0.55, 0.43, 0.29))
    nb.put(b.inputs['Base Color'], col)
    _set(b, metal=1.0, sheen=0.0)
    return m


def _alu_dark(name, base, rough):
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    n6 = nb.noise(co, 6000.0, detail=2.0)
    nb.put(b.inputs['Normal'], nb.bump(n6.outputs['Fac'], 0.03, 0.0001, fade=False))
    geo = nb.node('ShaderNodeNewGeometry')
    edge = nb.maprange(geo.outputs['Pointiness'], 0.52, 0.56, 0.0, 1.0, interp='SMOOTHSTEP')
    nb.put(b.inputs['Roughness'], nb.mix(edge, rough, 0.28, kind='FLOAT'))
    # 阳极黑铝在暗处带一点灰：底色在 0.03 上提一点点（金属的底色就是反射率）
    nb.put(b.inputs['Base Color'], nb.mix(edge, base, (0.09, 0.088, 0.085)))
    _set(b, metal=1.0, sheen=0.0)
    return m


def _opal_surface(nb, b, base):
    """乳白扩散面（灯檐底面、透镜）：次表面 0.2，表面极细的磨砂"""
    co = nb.co()
    n = nb.noise(co, 5000.0, detail=2.0)
    nb.put(b.inputs['Normal'], nb.bump(n.outputs['Fac'], 0.02, 0.00005))
    _set(b, base=base, rough=0.30, metal=0.0, sss=0.2, spec=0.5)
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.9, 0.75)
    b.inputs['Subsurface Scale'].default_value = 0.004


def _opal(name, base):
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    _opal_surface(nb, b, base)
    return m


def _ticking(name, base, rough, sheen):
    """象牙提花：Manhattan Voronoi 的暗纹 ±3%，1300/m 罗纹；绗缝线按 seamDist / isTracer 画"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    sep = nb.node('ShaderNodeSeparateXYZ', inputs={'Vector': co})
    # 提花暗纹：曼哈顿距离的 Voronoi，到格边的距离画成细细的暗纹
    vm = nb.voronoi(co, 260.0, feature='DISTANCE_TO_EDGE', metric='MANHATTAN', rand=0.85)
    jq = nb.maprange(vm.outputs['Distance'], 0.0, 0.16, 0.935, 1.0, interp='SMOOTHSTEP')
    vm2 = nb.voronoi(co, 260.0, feature='F1', metric='MANHATTAN', rand=0.85)
    jq2 = nb.maprange(nb.node('ShaderNodeSeparateColor', inputs={'Color': vm2.outputs['Color']}).outputs[0], 0.0, 1.0, 0.985, 1.015)
    rib = nb.wave(co, 1.0 / 1300.0, direction='Y', profile='SIN', distortion=0.3, detail=1.0)
    col = nb.mix(1.0, base, nb.math('MULTIPLY', jq, jq2), blend='MULTIPLY')
    col = nb.mix(1.0, col, nb.maprange(rib, 0.0, 1.0, 0.965, 1.015), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)

    # ---- 绗缝线
    sd = nb.node('ShaderNodeAttribute', attribute_name='seamDist', attribute_type='GEOMETRY').outputs['Fac']
    tr = nb.node('ShaderNodeAttribute', attribute_name='isTracer', attribute_type='GEOMETRY').outputs['Fac']
    istr = nb.math('GREATER_THAN', tr, 0.5)
    present = nb.math('GREATER_THAN', sd, 1e-7)
    # 普通缝：单线，半宽 0.45 mm；铰线：双针，两道线各离中线 3 mm，半宽 0.5 mm
    one = nb.math('MULTIPLY', present, nb.maprange(sd, 0.00015, 0.00050, 1.0, 0.0, interp='SMOOTHSTEP'))
    dd = nb.math('ABSOLUTE', nb.math('SUBTRACT', sd, 0.003))
    two = nb.math('MULTIPLY', present, nb.maprange(dd, 0.00012, 0.00040, 1.0, 0.0, interp='SMOOTHSTEP'))
    line = nb.mix(istr, one, two, kind='FLOAT')
    # 虚线：针脚 3.5 mm 一个，占 60%。缝线有两族斜线（偏 y 轴 29°）和髋 y 935、膝 y 1334 两道横线；
    # 斜线上按 y 量（换算到沿线长度），横线上按 x 量
    y = sep.outputs['Y']
    x = sep.outputs['X']
    near_h = nb.math('MAXIMUM',
                     nb.math('LESS_THAN', nb.math('ABSOLUTE', nb.math('SUBTRACT', y, 0.935)), 0.009),
                     nb.math('LESS_THAN', nb.math('ABSOLUTE', nb.math('SUBTRACT', y, 1.334)), 0.009))
    near_h = nb.math('MULTIPLY', near_h, istr)
    s_diag = nb.math('DIVIDE', y, 0.874)
    s = nb.mix(near_h, s_diag, x, kind='FLOAT')
    ph = nb.math('FRACT', nb.math('DIVIDE', s, 0.0035))
    # 每针两头圆一点（线头钻进布里）
    # 针脚占 60%，两头收成尖（线从布里钻出来又钻进去）：sin 的半个周期再开方
    dash = nb.math('POWER', nb.math('MAXIMUM', nb.math('SINE', nb.math('MULTIPLY', nb.math('MINIMUM', ph, 0.6), math.pi / 0.6)), 0.0), 0.35)
    thread = nb.math('MULTIPLY', line, dash)
    # 线色：普通缝同色线（比布深一点、带一点光泽），铰线灰褐
    tcol = nb.mix(istr, (0.60, 0.56, 0.48), (0.19, 0.15, 0.11))
    # 针眼：虚线的空当里线钻进布，留一点暗
    hole = nb.math('MULTIPLY', line, nb.math('SUBTRACT', 1.0, dash))
    col = nb.mix(nb.math('MULTIPLY', hole, 0.25), col, (0.45, 0.42, 0.36))
    col = nb.mix(thread, col, tcol)
    nb.put(b.inputs['Base Color'], col)

    # 凹凸：罗纹 + 线鼓起来一点
    nrm = nb.bump(rib, 0.15, 0.0002)
    # 提花织出来的起伏：花纹的线略凹
    nrm = nb.bump(nb.math('MINIMUM', vm.outputs['Distance'], 0.16), 0.25, 0.0004, normal=nrm)
    th = nb.math('MULTIPLY', thread, nb.math('SINE', nb.math('MULTIPLY', ph, math.pi / 0.6)))
    nrm = nb.bump(th, 0.6, 0.0004, normal=nrm, fade=False)
    nb.put(b.inputs['Normal'], nrm)
    nb.put(b.inputs['Roughness'], nb.mix(thread, rough, 0.55, kind='FLOAT'))
    _set(b, metal=0.0, sheen=sheen, sheen_rough=0.35, spec=0.4)
    b.inputs['Sheen Tint'].default_value = (1.0, 0.98, 0.94, 1.0)
    return m


def _mesh_knit(name, lo, hi, period, rough, sheen, dots=0.08, bumpk=0.25):
    """透气网布 / 深色针织：沿 z 的横罗纹，杂色，Voronoi 的暗点（网眼）"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    rib = nb.wave(co, period, direction='Z', profile='SIN', distortion=0.25, detail=1.0)
    nz = nb.noise(co, 1800.0, detail=3.0)
    col = nb.mix(nb.maprange(nz.outputs['Fac'], 0.3, 0.7, 0.0, 1.0), lo, hi)
    vo = nb.voronoi(co, 900.0)
    hole = nb.maprange(vo.outputs['Distance'], 0.08, 0.20, 1.0, 0.0, interp='SMOOTHSTEP')
    col = nb.mix(nb.math('MULTIPLY', hole, dots), col, (0.0, 0.0, 0.0))
    col = nb.mix(1.0, col, nb.maprange(rib, 0.0, 1.0, 0.92, 1.04), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    hgt = nb.math('SUBTRACT', rib, nb.math('MULTIPLY', hole, 0.5))
    nb.put(b.inputs['Normal'], nb.bump(hgt, bumpk, 0.0004))
    nb.put(b.inputs['Roughness'], nb.maprange(rib, 0.0, 1.0, rough + 0.04, rough - 0.04))
    _set(b, metal=0.0, sheen=sheen, sheen_rough=0.4, spec=0.35)
    return m


def _godet(name, base, rough, sheen):
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    w = nb.wave(co, 1.0 / 1500.0, direction='Z', profile='SIN', distortion=0.2, detail=1.0)
    nz = nb.noise(co, 1200.0, detail=3.0)
    col = nb.mix(1.0, base, nb.math('MULTIPLY', nb.maprange(w, 0.0, 1.0, 0.92, 1.05),
                                    nb.maprange(nz.outputs['Fac'], 0.3, 0.7, 0.94, 1.06)), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    nb.put(b.inputs['Normal'], nb.bump(w, 0.08, 0.0003))
    _set(b, rough=rough, metal=0.0, sheen=sheen, sheen_rough=0.45, spec=0.35)
    return m


def _charcoal(name, base, rough):
    """炭灰（槽、里衬、床脚、支架）：哑光，极细的橘皮纹"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    n3 = nb.noise(co, 3000.0, detail=3.0)
    nb.put(b.inputs['Normal'], nb.bump(n3.outputs['Fac'], 0.05, 0.0001))
    nl = nb.noise(co, 30.0, detail=2.0)
    nb.put(b.inputs['Base Color'], nb.mix(1.0, base, nb.maprange(nl.outputs['Fac'], 0.3, 0.7, 0.92, 1.08), blend='MULTIPLY'))
    nb.put(b.inputs['Roughness'], nb.maprange(nl.outputs['Fac'], 0.3, 0.7, rough - 0.05, rough + 0.05))
    _set(b, metal=0.0, spec=0.45)
    return m


def _board_edge(name, base, rough):
    """炭灰染色的多层板边：沿 z 一层 1.5 mm，层与层明暗差 ±6%，层线有一点起伏、不完全等厚"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    lay = nb.wave(co, 0.0015, direction='Z', profile='SIN', distortion=0.6, detail=2.0, dscale=0.3)
    # 每层的染色深浅不同（沿 z 的低频噪声），面板和芯板的纹路不同
    nz = nb.noise(nb.mapping(co, scale=(0.05, 0.05, 1.0)), 500.0, detail=2.0)
    t = nb.math('MULTIPLY_ADD', lay, 0.12, nb.maprange(nz.outputs['Fac'], 0.3, 0.7, 0.94, 0.98))
    col = nb.mix(1.0, base, t, blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    # 层线处略凹（胶层），端面的木纤维孔
    pores = nb.noise(nb.mapping(co, scale=(0.1, 0.1, 1.0)), 3000.0, detail=2.0)
    nrm = nb.bump(nb.math('ADD', lay, nb.math('MULTIPLY', pores.outputs['Fac'], 0.5)), 0.12, 0.0002, fade=False)
    nb.put(b.inputs['Normal'], nrm)
    nb.put(b.inputs['Roughness'], nb.maprange(lay, 0.0, 1.0, rough + 0.05, rough - 0.05))
    _set(b, metal=0.0, spec=0.4)
    return m


def _felt(name, base, rough, sheen):
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    n = nb.noise(co, 2500.0, detail=8.0, rough=0.65, distortion=0.4)
    nl = nb.noise(co, 80.0, detail=3.0)
    nb.put(b.inputs['Base Color'], nb.mix(1.0, base, nb.math('MULTIPLY',
                                       nb.maprange(nl.outputs['Fac'], 0.3, 0.7, 0.9, 1.1),
                                       nb.maprange(n.outputs['Fac'], 0.3, 0.7, 0.85, 1.15)), blend='MULTIPLY'))
    nb.put(b.inputs['Normal'], nb.bump(n.outputs['Fac'], 0.1, 0.0004))
    _set(b, rough=rough, metal=0.0, sheen=sheen, sheen_rough=0.6, spec=0.3)
    return m


def _rubber(name, base, rough):
    """隔振橡胶：掠射角粗糙度降到 0.55（橡胶的油光），细噪声凹凸"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    lw = nb.node('ShaderNodeLayerWeight', inputs={'Blend': 0.35})
    nb.put(b.inputs['Roughness'], nb.mix(lw.outputs['Facing'], rough, 0.55, kind='FLOAT'))
    n = nb.noise(co, 5000.0, detail=2.0)
    nb.put(b.inputs['Normal'], nb.bump(n.outputs['Fac'], 0.04, 0.0001, fade=False))
    nb.put(b.inputs['Base Color'], base)
    _set(b, metal=0.0, spec=0.5)
    return m


def _sateen(name, base, rough, sheen):
    """暖白贡缎：沿 UV 的 u 各向异性 0.35（经纱浮长的那道光），0.29 mm 的经纹太细，只给极轻的凹凸"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    uv = nb.uvco()
    tg = nb.node('ShaderNodeTangent', direction_type='UV_MAP', uv_map='UVMap')
    nb.put(b.inputs['Tangent'], tg.outputs['Tangent'])
    w = nb.wave(uv, 1.0 / 3500.0, direction='Y', profile='SIN', distortion=0.5, detail=1.0)
    nrm = nb.bump(w, 0.03, 0.00005)
    # 洗涤以后布面的细小起伏（几毫米的软皱）
    nz = nb.noise(uv, 220.0, detail=3.0)
    nrm = nb.bump(nz.outputs['Fac'], 0.05, 0.0004, normal=nrm)
    cr = nb.noise(nb.mapping(uv, scale=(1.0, 0.45, 1.0)), 45.0, detail=4.0, rough=0.55, distortion=0.8)
    nrm = nb.bump(cr.outputs['Fac'], 0.28, 0.002, normal=nrm, fade=False)
    nb.put(b.inputs['Normal'], nrm)
    nb.put(b.inputs['Roughness'], nb.maprange(cr.outputs['Fac'], 0.3, 0.7, rough - 0.04, rough + 0.04))
    nl = nb.noise(nb.co(), 30.0, detail=2.0)
    nb.put(b.inputs['Base Color'], nb.mix(1.0, base, nb.maprange(nl.outputs['Fac'], 0.3, 0.7, 0.985, 1.015), blend='MULTIPLY'))
    _set(b, metal=0.0, sheen=sheen, sheen_rough=0.3, spec=0.5, aniso=0.15)
    b.inputs['Anisotropic Rotation'].default_value = 0.0
    return m


def _linen(name, base, rough, sheen):
    """亚麻棉：沿 u 拉长 20:1 的竹节 + 平纹（0.6 mm 一根纱），颜色 ±5%"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    uv = nb.uvco()
    slub = nb.noise(nb.mapping(uv, scale=(0.05, 1.0, 1.0)), 400.0, detail=3.0, rough=0.6)
    slub2 = nb.noise(nb.mapping(uv, scale=(1.0, 0.05, 1.0)), 380.0, detail=3.0, rough=0.6)
    s = nb.math('MAXIMUM', slub.outputs['Fac'], nb.math('MULTIPLY', slub2.outputs['Fac'], 0.9))
    wu = nb.wave(uv, 0.0006, direction='X', profile='SIN', distortion=0.6, detail=1.0)
    wv = nb.wave(uv, 0.00065, direction='Y', profile='SIN', distortion=0.6, detail=1.0)
    weave = nb.math('MULTIPLY', wu, wv)
    tone = nb.maprange(s, 0.40, 0.70, 0.94, 1.06)
    col = nb.mix(1.0, base, nb.math('MULTIPLY', tone, nb.maprange(weave, 0.0, 1.0, 0.95, 1.02)), blend='MULTIPLY')
    nl = nb.noise(nb.co(), 25.0, detail=2.0)
    col = nb.mix(1.0, col, nb.maprange(nl.outputs['Fac'], 0.3, 0.7, 0.975, 1.025), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    nrm = nb.bump(nb.maprange(s, 0.4, 0.8, 0.0, 1.0), 0.18, 0.0004)
    nrm = nb.bump(weave, 0.12, 0.0002, normal=nrm)
    cr = nb.noise(uv, 40.0, detail=5.0, rough=0.6, distortion=1.0)
    nrm = nb.bump(cr.outputs['Fac'], 0.35, 0.0015, normal=nrm, fade=False)
    nb.put(b.inputs['Normal'], nrm)
    _set(b, rough=rough, metal=0.0, sheen=sheen, sheen_rough=0.45, spec=0.35)
    return m


def _waffle(name, base, rough, sheen):
    """陶土华夫格羊毛：u、v 两个 9 mm 周期取大 → 格子的棱，格心凹下去 3 mm；
    棱是软的毛纱（坐标先用噪声扭一点，格子不像模压出来的），格底有一层细的平纹，毛纱细噪声"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    uv = nb.uvco()
    wn = nb.noise(uv, 120.0, detail=2.0)
    uvw = nb.vmath('ADD', uv, nb.vmath('SCALE', nb.vmath('SUBTRACT', wn.outputs['Color'], (0.5, 0.5, 0.5)), scale=0.0012))
    wu = nb.wave(uvw, 0.009, direction='X', profile='TRI', distortion=0.0, detail=0.0)
    wv = nb.wave(uvw, 0.009, direction='Y', profile='TRI', distortion=0.0, detail=0.0)
    rid = nb.math('MAXIMUM', wu, wv)
    # 棱宽约 1/3 格，格心是一个浅的软凹
    depth = nb.maprange(rid, 0.38, 0.95, 0.0, 1.0, interp='SMOOTHSTEP')
    col = nb.ramp(depth, [(0.0, (0.29, 0.103, 0.055)), (0.7, base), (1.0, (0.39, 0.15, 0.082))])
    nl = nb.noise(uv, 18.0, detail=2.0)
    col = nb.mix(1.0, col, nb.maprange(nl.outputs['Fac'], 0.3, 0.7, 0.96, 1.04), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    nrm = nb.bump(depth, 0.6, 0.0022)
    fu = nb.wave(uvw, 0.0012, direction='X', profile='SIN', distortion=0.4, detail=1.0)
    fv = nb.wave(uvw, 0.0012, direction='Y', profile='SIN', distortion=0.4, detail=1.0)
    nrm = nb.bump(nb.math('MULTIPLY', fu, fv), 0.15, 0.0003, normal=nrm)
    nz = nb.noise(uv, 3000.0, detail=6.0, rough=0.6)
    nrm = nb.bump(nz.outputs['Fac'], 0.2, 0.0006, normal=nrm)
    nb.put(b.inputs['Normal'], nrm)
    nb.put(b.inputs['Roughness'], rough)
    _set(b, metal=0.0, sheen=sheen, sheen_rough=0.55, spec=0.3)
    b.inputs['Sheen Tint'].default_value = (1.0, 0.62, 0.45, 1.0)
    return m


def _floor(name, base, rough):
    """暖灰微水泥：两层大小不同的噪声做抹痕 ±6%，粗糙度 0.5…0.7"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    n1 = nb.noise(co, 3.0, detail=10.0, rough=0.55)
    n2 = nb.noise(nb.mapping(co, scale=(1.0, 2.2, 1.0), rot=(0, 0, 0.6)), 40.0, detail=4.0, distortion=0.6)
    t = nb.math('MULTIPLY', nb.maprange(n1.outputs['Fac'], 0.3, 0.7, 0.94, 1.06), nb.maprange(n2.outputs['Fac'], 0.35, 0.65, 0.97, 1.03))
    nb.put(b.inputs['Base Color'], nb.mix(1.0, base, t, blend='MULTIPLY'))
    nb.put(b.inputs['Roughness'], nb.maprange(n2.outputs['Fac'], 0.3, 0.7, 0.5, 0.7))
    n3 = nb.noise(co, 900.0, detail=3.0)
    nrm = nb.bump(n2.outputs['Fac'], 0.05, 0.0005, fade=False)
    nrm = nb.bump(n3.outputs['Fac'], 0.04, 0.0001, normal=nrm)
    nb.put(b.inputs['Normal'], nrm)
    _set(b, metal=0.0, spec=0.5)
    return m


def _wall(name, base, rough):
    """石灰墙：Noise 6 + 60，±4%，Bump 0.15"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    co = nb.co()
    n1 = nb.noise(co, 6.0, detail=6.0, rough=0.6)
    n2 = nb.noise(co, 60.0, detail=5.0, distortion=0.4)
    t = nb.math('MULTIPLY', nb.maprange(n1.outputs['Fac'], 0.3, 0.7, 0.96, 1.04), nb.maprange(n2.outputs['Fac'], 0.3, 0.7, 0.98, 1.02))
    nb.put(b.inputs['Base Color'], nb.mix(1.0, base, t, blend='MULTIPLY'))
    nb.put(b.inputs['Normal'], nb.bump(n2.outputs['Fac'], 0.15, 0.0008, fade=False))
    _set(b, rough=rough, metal=0.0, spec=0.4)
    return m


def _emitter(key, name, col, strength, cct):
    """发光面：Principled（Emission Color / Strength 不接线，驱动直接写）与一份不发光的同一块面按渐变混"""
    m, nt, b = _fresh(name)
    if nt is None:
        return m
    nb = NB(nt)
    if key == 'amber':
        # 琥珀色的磨砂透镜：关着时是一块暖色半透的塑料
        co = nb.co()
        n = nb.noise(co, 5000.0, detail=2.0)
        nb.put(b.inputs['Normal'], nb.bump(n.outputs['Fac'], 0.02, 0.00005, fade=False))
        _set(b, base=(0.62, 0.30, 0.09), rough=0.40, metal=0.0, sss=0.25, spec=0.5)
        b.inputs['Subsurface Radius'].default_value = (1.0, 0.5, 0.2)
        b.inputs['Subsurface Scale'].default_value = 0.003
    elif key == 'band_light':
        # 竖灯面背光：灯箱里的灯板，藏在透光针织后面
        _set(b, base=(0.85, 0.83, 0.80), rough=0.5, metal=0.0, spec=0.3)
    else:
        _opal_surface(nb, b, (0.85, 0.83, 0.80))
    b.inputs['Emission Color'].default_value = (*blackbody_rgb(cct), 1.0) if col is None else (*col, 1.0)
    b.inputs['Emission Strength'].default_value = strength
    m['cct'] = float(cct)

    if key in ('brow_light', 'band_light'):
        dark = nt.nodes.new('ShaderNodeBsdfPrincipled')
        dark.name = dark.label = '同一块面·不发光'
        dark.location = (300, -700)
        for sd, s in zip(dark.inputs, b.inputs):
            if s.name.startswith('Emission') or not hasattr(s, 'default_value'):
                continue
            try:
                sd.default_value = s.default_value
            except Exception:
                pass
            for lk in s.links:
                nb.L.new(lk.from_socket, sd)
        dark.inputs['Emission Strength'].default_value = 0.0
        gen = nb.node('ShaderNodeTexCoord').outputs['Generated']
        sp = nb.node('ShaderNodeSeparateXYZ', inputs={'Vector': gen})
        if key == 'brow_light':
            # 根部（y 小、靠床头板）1.0 → 鼻端（y 大）0.85
            g = nb.math('MULTIPLY', sp.outputs['Y'], 0.15, clamp=True)
        else:
            # 上下两端各暗 15%：中间平，靠近上下沿渐暗
            e = nb.math('ABSOLUTE', nb.math('SUBTRACT', nb.math('MULTIPLY', sp.outputs['Z'], 2.0), 1.0))
            g = nb.math('MULTIPLY', nb.maprange(e, 0.35, 1.0, 0.0, 1.0, interp='SMOOTHSTEP'), 0.15)
        _out_mix(nb, b, dark.outputs['BSDF'], 0.0)
        mx = next(n for n in nt.nodes if n.type == 'MIX_SHADER')
        nb.put(mx.inputs['Fac'], g)
    return m


def envelope_lib():
    T = TABLE
    out = {}

    def a(k):
        return T[k]

    nm, c, r, _, s = a('boucle'); out['boucle'] = _boucle(nm, c, r, s)
    nm, c, r, _, s = a('twill_oat'); out['twill_oat'] = _twill(nm, c, r, s)
    nm, c, r, _, s = a('twill_taupe'); out['twill_taupe'] = _twill(nm, c, r, s, nap=True)
    nm, c, r, _, s = a('knit_light'); out['knit_light'] = _knit_light(nm, c, r, s)
    nm, c, r, _, s = a('bronze'); out['bronze'] = _bronze(nm, c, r)
    nm, c, r, _, s = a('alu_dark'); out['alu_dark'] = _alu_dark(nm, c, r)
    nm, c, r, _, s = a('opal'); out['opal'] = _opal(nm, c)
    nm, c, r, _, s = a('ticking'); out['ticking'] = _ticking(nm, c, r, s)
    nm, c, r, _, s = a('airmesh')
    out['airmesh'] = _mesh_knit(nm, (0.30, 0.26, 0.21), (0.40, 0.36, 0.30), 1.0 / 500.0, r, s, dots=0.08, bumpk=0.25)
    nm, c, r, _, s = a('base_knit')
    out['base_knit'] = _mesh_knit(nm, (0.19, 0.16, 0.13), (0.25, 0.21, 0.17), 1.0 / 700.0, r, s, dots=0.10, bumpk=0.2)
    nm, c, r, _, s = a('godet'); out['godet'] = _godet(nm, c, r, s)
    nm, c, r, _, s = a('charcoal'); out['charcoal'] = _charcoal(nm, c, r)
    nm, c, r, _, s = a('board_edge'); out['board_edge'] = _board_edge(nm, c, r)
    nm, c, r, _, s = a('felt'); out['felt'] = _felt(nm, c, r, s)
    nm, c, r, _, s = a('rubber_iso'); out['rubber_iso'] = _rubber(nm, c, r)
    nm, c, r, _, s = a('sateen'); out['sateen'] = _sateen(nm, c, r, s)
    nm, c, r, _, s = a('linen'); out['linen'] = _linen(nm, c, r, s)
    nm, c, r, _, s = a('waffle'); out['waffle'] = _waffle(nm, c, r, s)
    nm, c, r, _, s = a('floor'); out['floor'] = _floor(nm, c, r)
    nm, c, r, _, s = a('wall'); out['wall'] = _wall(nm, c, r)
    for k, (nm, col, st, cct) in EMIT.items():
        out[k] = _emitter(k, nm, col, st, cct)
    return out


def set_light(mats, key, strength, cct=None):
    """调灯：brow_light / band_light / amber 的自发光强度；给 cct（K）时颜色按黑体色温换。
    写的是「Principled BSDF」节点的 Emission Strength / Emission Color（和床头板模块的驱动是同一处）"""
    m = mats[key]
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Strength'].default_value = float(strength)
    if cct is not None:
        b.inputs['Emission Color'].default_value = (*blackbody_rgb(cct), 1.0)
        m['cct'] = float(cct)
