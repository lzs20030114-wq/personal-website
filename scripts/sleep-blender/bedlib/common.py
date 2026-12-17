"""公共：单位（JSON 是毫米，Blender 里用米）、读 JSON、建网格、集合。

坐标与站上一致：x 横跨床宽（±600），y 从床头 0 到床尾 2000，z = 床板面为 0、向上为正，地面 z = −400。
Blender 里原样照搬（右手系、Z 朝上），只把毫米换成米。
"""
import json
import bpy
import bmesh
import numpy as np

MM = 0.001


def load(path):
    with open(path, encoding='utf8') as f:
        return json.load(f)


def coll(name, parent=None):
    """取或建一个集合，挂在 parent（默认场景根）下"""
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
    return c


def mesh_obj(name, verts, faces, collection, mat=None, smooth_angle=None):
    """verts 用毫米；建一个物体"""
    me = bpy.data.meshes.new(name)
    v = np.asarray(verts, dtype=np.float64) * MM
    me.from_pydata([tuple(p) for p in v], [], [tuple(f) for f in faces])
    me.validate(clean_customdata=False)
    me.update()
    ob = bpy.data.objects.new(name, me)
    collection.objects.link(ob)
    if mat is not None:
        me.materials.append(mat)
    if smooth_angle is not None:
        shade_smooth_by_angle(ob, smooth_angle)
    return ob


def shade_smooth_by_angle(ob, angle_deg=35.0):
    me = ob.data
    me.shade_smooth()
    try:
        me.set_sharp_from_angle(angle=np.radians(angle_deg))
    except Exception:
        pass


def add_bevel(ob, width_mm, segments=2, angle_deg=40.0, harden=True):
    m = ob.modifiers.new('倒角', 'BEVEL')
    m.width = width_mm * MM
    m.segments = segments
    m.limit_method = 'ANGLE'
    m.angle_limit = np.radians(angle_deg)
    m.harden_normals = harden
    m.miter_outer = 'MITER_ARC'
    return m


def add_weighted_normals(ob):
    m = ob.modifiers.new('加权法向', 'WEIGHTED_NORMAL')
    m.keep_sharp = True
    return m


def merge_pieces(pieces):
    """若干凸块（顶点毫米 + 面环）拼成一份 (verts, faces)"""
    V, Fc = [], []
    for pc in pieces:
        o = len(V)
        V.extend(pc['V'])
        Fc.extend([[o + i for i in f] for f in pc['F']])
    return V, Fc


def rigid_apply(rig, p):
    """rigidOf 的结果（R 是行主序的 3×3，o = 原点的像）作用在一点（毫米）上"""
    R, o = rig['R'], rig['o']
    x, y, z = p
    return [o[0] + R[0] * x + R[1] * y + R[2] * z, o[1] + R[3] * x + R[4] * y + R[5] * z, o[2] + R[6] * x + R[7] * y + R[8] * z]


def rigid_matrix(rig):
    """rigidOf（行主序，见 frame-rig.ts）→ Blender 4×4（米）"""
    from mathutils import Matrix
    R, o = rig['R'], rig['o']
    return Matrix((
        (R[0], R[1], R[2], o[0] * MM),
        (R[3], R[4], R[5], o[1] * MM),
        (R[6], R[7], R[8], o[2] * MM),
        (0, 0, 0, 1),
    ))
