"""程序化材质（不依赖贴图）。颜色按线性 RGB 写。每个材质只建一次。

第二轮（2026-12-18 作者「金属质感不对」）按真东西分清楚：
- 粉末喷涂、电机外壳的黑漆是「漆」：metallic 0，粗糙度 0.4–0.5，表面一层橘皮（2 mm 左右的起伏）；
- 镀锌是金属：缎面、略偏蓝灰，镀层有一点云状的明暗和极薄的钝化膜（Thin Film，看得出一点点虹彩就够）；
- 镀铬接近镜面；
- 拉丝铝（推杆的铝管）是金属，沿挤出方向拉丝：各向异性的切线给成挤出方向（铝管都顺着 y 走）；
- 塑料、橡胶、聚氨酯、尼龙各按真的样子给（聚氨酯轮和尼龙件有一点透光）。

键名（mechanism_lib() 返回的字典）和材质名照旧，其他模块按键名取；metal() / plastic() 的用法也照旧。
另外 mechanism_lib() 多给一个 'zinc_dark'（暗色钝化镀锌）：mechanism.py 看到字典里已经有这一项就直接用，不再自己用 metal() 建。

纹理坐标一律按米（物体坐标；机构件的物体变换是单位阵，物体坐标 = 世界坐标）。"""
import bpy


def _new(name):
    m = bpy.data.materials.get(name)
    if m is not None:
        return m, None
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree


def _bsdf(nt):
    return nt.nodes['Principled BSDF']


def _set(b, **kw):
    alias = {'base': 'Base Color', 'rough': 'Roughness', 'metal': 'Metallic', 'sheen': 'Sheen Weight', 'sheen_rough': 'Sheen Roughness',
             'coat': 'Coat Weight', 'coat_rough': 'Coat Roughness', 'trans': 'Transmission Weight', 'ior': 'IOR', 'spec': 'Specular IOR Level',
             'sss': 'Subsurface Weight', 'emit': 'Emission Color', 'emit_s': 'Emission Strength', 'aniso': 'Anisotropic', 'alpha': 'Alpha'}
    for k, v in kw.items():
        sock = b.inputs[alias.get(k, k)]
        sock.default_value = (*v, 1.0) if isinstance(v, tuple) and len(v) == 3 else v


def _bump(nt, b, scale, strength, detail=6.0, kind='noise', distance=0.0005):
    n = nt.nodes
    tc = n.new('ShaderNodeTexCoord')
    if kind == 'noise':
        tx = n.new('ShaderNodeTexNoise')
        tx.inputs['Scale'].default_value = scale
        tx.inputs['Detail'].default_value = detail
        out = tx.outputs['Fac']
    else:
        tx = n.new('ShaderNodeTexVoronoi')
        tx.inputs['Scale'].default_value = scale
        out = tx.outputs['Distance']
    nt.links.new(tc.outputs['Object'], tx.inputs['Vector'])
    bp = n.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = strength
    bp.inputs['Distance'].default_value = distance
    nt.links.new(out, bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return bp


def metal(name, base, rough, aniso=0.0, bump=0.0, bump_scale=800.0):
    """通用金属（别的模块拿来建一次性的金属件）：粗糙度带一点细噪声起伏，再加一层极细的凹凸"""
    m, nt = _new(name)
    if nt:
        b = _bsdf(nt)
        _set(b, base=base, metal=1.0, rough=rough, aniso=aniso)
        nb = _nb(nt)
        co = nb.co()
        n = nb.noise(co, 60.0, detail=3.0)
        nb.put(b.inputs['Roughness'], nb.maprange(n.outputs['Fac'], 0.3, 0.7, rough * 0.9, rough * 1.12))
        if bump:
            _bump(nt, b, bump_scale, bump)
    return m


def plastic(name, base, rough, bump=0.0, bump_scale=600.0, coat=0.0):
    m, nt = _new(name)
    if nt:
        b = _bsdf(nt)
        _set(b, base=base, metal=0.0, rough=rough, coat=coat, spec=0.5)
        if bump:
            _bump(nt, b, bump_scale, bump)
    return m


def emitter(name, color, strength):
    m, nt = _new(name)
    if nt:
        b = _bsdf(nt)
        _set(b, base=(0.9, 0.88, 0.84), rough=0.6, emit=color, emit_s=strength)
    return m


# ---------------------------------------------------------------- 机构件
def _nb(nt):
    # 节点小工具在 fabrics 里（fabrics 在模块顶上引用本文件，这里用到时再引用它，不会循环）
    from .fabrics import NB
    nb = NB(nt)
    _bsdf(nt).location = (300, 0)
    return nb


def _fresh(name):
    m, nt = _new(name)
    if nt is None:
        return m, None, None
    return m, _bsdf(nt), _nb(nt)


def _const_vec(nb, v):
    """一个常量方向（给各向异性的切线用：Cycles 会把它投到每个面的切平面上）"""
    c = nb.node('ShaderNodeCombineXYZ')
    c.inputs['X'].default_value, c.inputs['Y'].default_value, c.inputs['Z'].default_value = v
    return c.outputs['Vector']


def _orange_peel(nb, co, strength=0.22, normal=None):
    """喷涂表面的橘皮：2 mm 左右的软起伏（漆面流平不完全），再叠一层 0.4 mm 的细颗粒。
    强度很小，只在反射里看得出来（高光边缘不是一条笔直的线）"""
    n1 = nb.noise(co, 420.0, detail=2.0, rough=0.45)
    nrm = nb.bump(n1.outputs['Fac'], strength, 0.00006, normal=normal, fade=False)
    n2 = nb.noise(co, 2400.0, detail=1.0)
    return nb.bump(n2.outputs['Fac'], strength * 0.35, 0.00002, normal=nrm)


def _paint(name, base, rough, peel=0.22, spec=0.5):
    """粉末喷涂 / 烤漆：漆，不是金属。底色带一点很淡的批次不匀，粗糙度在 ±0.04 里起伏"""
    m, b, nb = _fresh(name)
    if nb is None:
        return m
    co = nb.co()
    nl = nb.noise(co, 25.0, detail=3.0)
    col = nb.mix(1.0, base, nb.maprange(nl.outputs['Fac'], 0.3, 0.7, 0.95, 1.05), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    nr = nb.noise(co, 140.0, detail=2.0)
    nb.put(b.inputs['Roughness'], nb.maprange(nr.outputs['Fac'], 0.3, 0.7, rough - 0.04, rough + 0.04))
    nb.put(b.inputs['Normal'], _orange_peel(nb, co, peel))
    _set(b, metal=0.0, spec=spec, coat=0.0, sheen=0.0)
    return m


def _zinc(name, base, rough, film=(90.0, 130.0)):
    """电镀锌（蓝白钝化）：金属，缎面，略偏蓝灰。镀层厚薄不匀 → 云状的明暗与粗糙度；
    钝化膜几十到一百多纳米厚（Thin Film），在掠射角泛一点点蓝紫"""
    m, b, nb = _fresh(name)
    if nb is None:
        return m
    co = nb.co()
    cl = nb.noise(co, 18.0, detail=4.0, rough=0.6)          # 镀层的云（5 cm 量级）
    fine = nb.noise(co, 900.0, detail=2.0)
    col = nb.mix(1.0, base, nb.maprange(cl.outputs['Fac'], 0.3, 0.7, 0.96, 1.03), blend='MULTIPLY')
    nb.put(b.inputs['Base Color'], col)
    r = nb.math('ADD', nb.maprange(cl.outputs['Fac'], 0.3, 0.7, rough - 0.03, rough + 0.04),
                nb.maprange(fine.outputs['Fac'], 0.3, 0.7, -0.02, 0.02))
    nb.put(b.inputs['Roughness'], r)
    nb.put(b.inputs['Thin Film Thickness'], nb.maprange(cl.outputs['Fac'], 0.25, 0.75, film[0], film[1]))
    b.inputs['Thin Film IOR'].default_value = 1.5
    g = nb.noise(co, 3500.0, detail=2.0)                      # 镀层的细颗粒
    nb.put(b.inputs['Normal'], nb.bump(g.outputs['Fac'], 0.06, 0.00002, fade=False))
    _set(b, metal=1.0, sheen=0.0)
    return m


def _chrome(name, base, rough):
    """镀铬：近镜面，粗糙度只在 0.03–0.05 之间（抛光的细痕）"""
    m, b, nb = _fresh(name)
    if nb is None:
        return m
    co = nb.co()
    n = nb.noise(co, 300.0, detail=2.0)
    nb.put(b.inputs['Roughness'], nb.maprange(n.outputs['Fac'], 0.3, 0.7, rough * 0.8, rough * 1.4))
    _set(b, base=base, metal=1.0, sheen=0.0)
    return m


def _brushed(name, base, rough, aniso, along=(0.0, 1.0, 0.0), streak=0.05):
    """拉丝金属：沿 along 一道道细纹（各向异性的切线 = 纹的方向，高光拉成横过纹路的一条亮带）。
    纹路本身也画一层：沿 along 拉长 60 倍的细噪声，凹凸很浅，颜色差 ±3%"""
    m, b, nb = _fresh(name)
    if nb is None:
        return m
    co = nb.co()
    sc = tuple(0.016 if a > 0.5 else 1.0 for a in (abs(along[0]), abs(along[1]), abs(along[2])))
    lines = nb.noise(nb.mapping(co, scale=sc), 5000.0, detail=3.0, rough=0.7)
    nb.put(b.inputs['Tangent'], _const_vec(nb, along))
    nb.put(b.inputs['Normal'], nb.bump(lines.outputs['Fac'], streak, 0.00002, fade=False))
    nb.put(b.inputs['Base Color'], nb.mix(1.0, base, nb.maprange(lines.outputs['Fac'], 0.3, 0.7, 0.97, 1.03), blend='MULTIPLY'))
    nb.put(b.inputs['Roughness'], nb.maprange(lines.outputs['Fac'], 0.3, 0.7, rough - 0.03, rough + 0.03))
    _set(b, metal=1.0, aniso=aniso, sheen=0.0)
    b.inputs['Anisotropic Rotation'].default_value = 0.0
    return m


def _ground_steel(name, base, rough, aniso):
    """磨削 / 车削的钢件（轴承、推杆耳环、光杆）：缎面，带一点各向异性（切线用默认的那套，绕物体 Z 的圆周）"""
    m, b, nb = _fresh(name)
    if nb is None:
        return m
    co = nb.co()
    n = nb.noise(co, 800.0, detail=2.0)
    nb.put(b.inputs['Roughness'], nb.maprange(n.outputs['Fac'], 0.3, 0.7, rough - 0.03, rough + 0.03))
    nb.put(b.inputs['Normal'], nb.bump(nb.noise(co, 4000.0, detail=1.0).outputs['Fac'], 0.04, 0.00002, fade=False))
    _set(b, base=base, metal=1.0, aniso=aniso, sheen=0.0)
    return m


def _abs(name, base, rough):
    """注塑件（ABS / PA 黑壳）：模具上的细皮纹（VDI 24 一类，0.1–0.3 mm），哑光"""
    m, b, nb = _fresh(name)
    if nb is None:
        return m
    co = nb.co()
    t = nb.noise(co, 7000.0, detail=3.0, rough=0.6)
    nb.put(b.inputs['Normal'], nb.bump(t.outputs['Fac'], 0.25, 0.00003))
    nb.put(b.inputs['Roughness'], nb.math('ADD', nb.math('MULTIPLY', nb.math('SUBTRACT', 1.0, nb.fade()), 0.06), rough))
    _set(b, base=base, metal=0.0, spec=0.5, sheen=0.0)
    return m


def _rubber(name, base, rough):
    """橡胶：很黑、半哑；表面一层「喷霜」的灰（sheen 很淡、很糙），细噪声凹凸"""
    m, b, nb = _fresh(name)
    if nb is None:
        return m
    co = nb.co()
    n = nb.noise(co, 3000.0, detail=2.0)
    nb.put(b.inputs['Normal'], nb.bump(n.outputs['Fac'], 0.08, 0.00003, fade=False))
    _set(b, base=base, metal=0.0, rough=rough, spec=0.4, sheen=0.15, sheen_rough=0.7)
    b.inputs['Sheen Tint'].default_value = (0.5, 0.5, 0.5, 1.0)
    return m


def _cast_pu(name, base, rough):
    """浇注聚氨酯（滚轮胎面）：琥珀色、半透；次表面在几毫米以内"""
    m, b, nb = _fresh(name)
    if nb is None:
        return m
    co = nb.co()
    nb.put(b.inputs['Normal'], nb.bump(nb.noise(co, 2000.0, detail=2.0).outputs['Fac'], 0.05, 0.00002, fade=False))
    _set(b, base=base, metal=0.0, rough=rough, spec=0.5, sss=0.6)
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.15)
    b.inputs['Subsurface Scale'].default_value = 0.004
    return m


def _nylon(name, base, rough):
    """本色尼龙（板条的滑块、卡扣）：乳白、微透"""
    m, b, nb = _fresh(name)
    if nb is None:
        return m
    co = nb.co()
    nb.put(b.inputs['Normal'], nb.bump(nb.noise(co, 5000.0, detail=2.0).outputs['Fac'], 0.1, 0.00002))
    _set(b, base=base, metal=0.0, rough=rough, spec=0.5, sss=0.3)
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.95, 0.85)
    b.inputs['Subsurface Scale'].default_value = 0.002
    return m


def mechanism_lib():
    """机构件用的一套"""
    return {
        # 方钢管床架、托架：石墨色粉末喷涂（漆，不是金属），半哑 0.45，橘皮
        # 第二轮评审：0.034 在剖视里压成纯黑、看不出是漆；提到 0.05（仍是深石墨），橘皮照旧
        'powder': _paint('粉末喷涂钢·石墨', (0.050, 0.051, 0.054), 0.45, peel=0.22),
        # 圆弧槽板、螺杆：蓝白钝化的电镀锌，缎面
        'zinc': _zinc('镀锌钢', (0.60, 0.635, 0.68), 0.30),
        # 黑色钝化镀锌（膝铰、床尾滚轮导轨、调平螺杆）：暗、缎面，膜厚一点，泛一点橄榄紫
        'zinc_dark': _zinc('镀锌钢·暗色钝化', (0.10, 0.10, 0.105), 0.40, film=(200.0, 320.0)),
        'bearing': _ground_steel('轴承钢', (0.56, 0.57, 0.58), 0.14, 0.35),
        'chrome': _chrome('镀铬', (0.62, 0.63, 0.64), 0.035),
        # 推杆铝管：本色阳极的拉丝铝，纹顺着管子（y）
        'alu': _brushed('阳极铝', (0.80, 0.81, 0.82), 0.30, 0.75, along=(0.0, 1.0, 0.0)),
        'housing': _abs('黑色塑料壳', (0.018, 0.018, 0.02), 0.52),
        # 电机外壳：黑色烤漆（漆，metallic 0），比床架亮一点、细一点的橘皮
        'motor': _paint('电机壳·黑', (0.022, 0.022, 0.024), 0.38, peel=0.15),
        'rubber': _rubber('橡胶', (0.013, 0.013, 0.013), 0.78),
        'pu': _cast_pu('聚氨酯', (0.60, 0.30, 0.06), 0.32),
        'nylon': _nylon('尼龙', (0.64, 0.62, 0.57), 0.42),
        'steel': _ground_steel('淬硬钢', (0.53, 0.54, 0.55), 0.20, 0.5),
        'ply': plywood(),
    }


def plywood():
    """床板：桦木多层板，面上一层清漆（Coat）。木纹 = 顺板长拉长的噪声 + 旋切单板的宽纹，漆面下有一点细孔"""
    m, nt = _new('桦木多层板')
    if nt:
        b = _bsdf(nt)
        nb = _nb(nt)
        co = nb.co()
        mp = nb.mapping(co, scale=(1.0, 18.0, 1.0))
        nz = nb.noise(mp, 6.0, detail=8.0, distortion=1.2)
        wide = nb.noise(nb.mapping(co, scale=(1.0, 6.0, 1.0)), 1.5, detail=3.0)
        col = nb.ramp(nz.outputs['Fac'], [(0.0, (0.46, 0.33, 0.20)), (1.0, (0.62, 0.47, 0.30))])
        col = nb.mix(1.0, col, nb.maprange(wide.outputs['Fac'], 0.3, 0.7, 0.92, 1.06), blend='MULTIPLY')
        nb.put(b.inputs['Base Color'], col)
        pores = nb.noise(nb.mapping(co, scale=(1.0, 30.0, 1.0)), 120.0, detail=2.0)
        nb.put(b.inputs['Normal'], nb.bump(pores.outputs['Fac'], 0.06, 0.00005))
        _set(b, rough=0.55, coat=0.35, coat_rough=0.25, spec=0.4)
    return m
