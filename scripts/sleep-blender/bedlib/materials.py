"""程序化材质（不依赖贴图）。颜色按线性 RGB 写。每个材质只建一次。"""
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
    m, nt = _new(name)
    if nt:
        b = _bsdf(nt)
        _set(b, base=base, metal=1.0, rough=rough, aniso=aniso)
        if bump:
            _bump(nt, b, bump_scale, bump)
    return m


def plastic(name, base, rough, bump=0.0, bump_scale=600.0, coat=0.0):
    m, nt = _new(name)
    if nt:
        b = _bsdf(nt)
        _set(b, base=base, metal=0.0, rough=rough, coat=coat)
        if bump:
            _bump(nt, b, bump_scale, bump)
    return m


def emitter(name, color, strength):
    m, nt = _new(name)
    if nt:
        b = _bsdf(nt)
        _set(b, base=(0.9, 0.88, 0.84), rough=0.6, emit=color, emit_s=strength)
    return m


def mechanism_lib():
    """机构件用的一套"""
    return {
        'powder': plastic('粉末喷涂钢·石墨', (0.035, 0.036, 0.038), 0.42, bump=0.08, bump_scale=900.0),
        'zinc': metal('镀锌钢', (0.62, 0.64, 0.66), 0.32, bump=0.04),
        'bearing': metal('轴承钢', (0.55, 0.56, 0.57), 0.16, aniso=0.3),
        'chrome': metal('镀铬', (0.8, 0.8, 0.8), 0.04),
        'alu': metal('阳极铝', (0.72, 0.73, 0.74), 0.34, aniso=0.5),
        'housing': plastic('黑色塑料壳', (0.018, 0.018, 0.02), 0.55, bump=0.05),
        'motor': metal('电机壳·黑', (0.03, 0.03, 0.032), 0.38),
        'rubber': plastic('橡胶', (0.012, 0.012, 0.012), 0.86),
        'pu': plastic('聚氨酯', (0.55, 0.28, 0.05), 0.45),
        'nylon': plastic('尼龙', (0.62, 0.6, 0.55), 0.5),
        'steel': metal('淬硬钢', (0.5, 0.5, 0.51), 0.26),
        'ply': plywood(),
    }


def plywood():
    """床板：桦木多层板，面上清漆。木纹用拉长的噪声"""
    m, nt = _new('桦木多层板')
    if nt:
        n = nt.nodes
        b = _bsdf(nt)
        tc = n.new('ShaderNodeTexCoord')
        mp = n.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (1.0, 18.0, 1.0)
        nz = n.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 6.0
        nz.inputs['Detail'].default_value = 8.0
        nz.inputs['Distortion'].default_value = 1.2
        ramp = n.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = (0.46, 0.33, 0.2, 1)
        ramp.color_ramp.elements[1].color = (0.62, 0.47, 0.3, 1)
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
        nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
        _set(b, rough=0.45, coat=0.2, coat_rough=0.3)
    return m
