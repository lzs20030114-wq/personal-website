"""布料模拟的小工具（床品模块用）：在一个临时场景里摆碰撞体和布，逐帧推进，取最后一帧的形状，再把临时的东西全部删掉。

- 模拟一律按米（毫米尺度下重力和布料刚度都不对）。传进传出的坐标是毫米的 numpy 数组，和别的模块一样。
- 结果是静止的网格：.blend 打开就是模拟完的样子，不留缓存。
- 同一份输入、同一台机器上逐次结果相同（不用随机数；布料求解器本身是确定的）。
"""
import time
import numpy as np
import bpy
import bmesh
from .common import MM


def mesh_from(name, V_mm, F, col=None, recalc=False):
    """毫米顶点 + 面（列表或 (n, k) 数组）→ 一个物体（不放材质）。recalc：把面的朝向理顺（封闭的鼓气布要朝外）"""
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
    me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(sizes)[:-1]]).astype(np.int32))
    me.update(calc_edges=True)
    me.validate(clean_customdata=False)
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    ob = bpy.data.objects.new(name, me)
    if col is not None:
        col.objects.link(ob)
    return ob


def verts_mm(ob, depsgraph=None):
    """物体的顶点（毫米，世界坐标 = 物体坐标，临时物体都不带变换）；给 depsgraph 时取求值后的"""
    if depsgraph is not None:
        ev = ob.evaluated_get(depsgraph)
        me = ev.to_mesh()
        co = np.zeros(len(me.vertices) * 3)
        me.vertices.foreach_get('co', co)
        ev.to_mesh_clear()
    else:
        me = ob.data
        co = np.zeros(len(me.vertices) * 3)
        me.vertices.foreach_get('co', co)
    return co.reshape(-1, 3) / MM


def add_shape_anim(ob, P0_mm, P1_mm, f0, f1):
    """给物体加形态键：基形 P0，第 f0 帧之前不动，到第 f1 帧变成 P1（缓入缓出）。
    碰撞体靠这个从一个姿态动到另一个姿态（布在上面跟着滑、跟着堆）。"""
    me = ob.data
    me.vertices.foreach_set('co', (np.asarray(P0_mm, float) * MM).ravel())
    ob.shape_key_add(name='基形', from_mix=False)
    kb = ob.shape_key_add(name='到位', from_mix=False)
    kb.data.foreach_set('co', (np.asarray(P1_mm, float) * MM).ravel())
    kb.value = 0.0
    kb.keyframe_insert('value', frame=f0)
    kb.value = 1.0
    kb.keyframe_insert('value', frame=f1)
    me.update()


class Sim:
    """一个临时场景。用法：
        s = Sim('被子·flat')
        s.collider(ob, 0.03, friction=5)
        m = s.cloth(ob, mass=…, …)
        s.run(120)
        P = s.result(ob)
        s.close()
    """

    def __init__(self, name, fps=24):
        self.scene = bpy.data.scenes.new(f'模拟·{name}')
        self.scene.render.fps = fps
        self.scene.frame_start = 1
        self.scene.use_gravity = True
        self.scene.gravity = (0.0, 0.0, -9.81)
        self.col = self.scene.collection
        self.temp = []
        self.cloths = []
        self.name = name

    def add(self, ob):
        if ob.name not in self.col.objects:
            self.col.objects.link(ob)
        self.temp.append(ob)
        return ob

    def collider(self, ob, thick, friction=5.0, damping=0.1, inner=None, single=False):
        """thick = 外侧厚度（米）：布中面离这个面的最小距离（被子就按它半个厚度给）"""
        self.add(ob)
        ob.modifiers.new('碰撞', 'COLLISION')
        c = ob.collision
        c.thickness_outer = thick
        c.thickness_inner = inner if inner is not None else 0.02
        c.cloth_friction = friction
        c.damping = damping
        c.use_culling = False
        c.use_normal = single
        ob.hide_render = True
        return ob

    def cloth(self, ob, frames, quality=6, mass=0.002, air=1.0, tension=15.0, compression=15.0, shear=5.0,
              bending=0.5, tension_damp=5.0, shear_damp=5.0, bend_damp=0.5, dist=0.01, friction=5.0,
              self_dist=0.0, self_group=None, self_friction=5.0, pin=None, pin_stiff=1.0, pressure=None,
              shrink=0.0, coll_quality=2, internal=None, vel_max=None):
        """加布料修改器。pressure = dict(force=…, scale=…) 时是封闭的鼓气布（枕头）"""
        self.add(ob)
        m = ob.modifiers.new('布料', 'CLOTH')
        s = m.settings
        s.quality = int(quality)
        s.mass = mass
        s.air_damping = air
        s.tension_stiffness = tension
        s.compression_stiffness = compression
        s.shear_stiffness = shear
        s.bending_stiffness = bending
        s.tension_damping = tension_damp
        s.compression_damping = tension_damp
        s.shear_damping = shear_damp
        s.bending_damping = bend_damp
        s.bending_model = 'ANGULAR'
        s.shrink_min = shrink
        s.time_scale = 1.0
        if pin is not None:
            s.vertex_group_mass = pin
            s.pin_stiffness = pin_stiff
        if pressure is not None:
            s.use_pressure = True
            s.uniform_pressure_force = pressure.get('force', 5.0)
            s.pressure_factor = pressure.get('factor', 1.0)
            s.target_volume = pressure.get('volume', 0.0)
            s.use_pressure_volume = pressure.get('volume', 0.0) > 0
        if internal is not None:
            s.use_internal_springs = True
            s.internal_spring_max_length = internal
            s.internal_tension_stiffness = 15.0
            s.internal_compression_stiffness = 15.0
        c = m.collision_settings
        c.use_collision = True
        c.collision_quality = int(coll_quality)
        c.distance_min = dist
        c.friction = friction
        c.impulse_clamp = 0.0
        if self_dist > 0:
            c.use_self_collision = True
            c.self_distance_min = self_dist
            c.self_friction = self_friction
            c.self_impulse_clamp = 0.0
            if self_group is not None:
                c.vertex_group_self_collisions = self_group
        else:
            c.use_self_collision = False
        m.point_cache.frame_start = 1
        m.point_cache.frame_end = frames
        self.cloths.append(m)
        return m

    def run(self, frames, report=None):
        win = bpy.context.window
        old = win.scene if win else None
        if win:
            win.scene = self.scene
        self.scene.frame_end = frames
        for m in self.cloths:
            m.point_cache.frame_end = max(m.point_cache.frame_end, frames)
        t0 = time.time()
        for f in range(1, frames + 1):
            self.scene.frame_set(f)
            if report and (f % report == 0 or f == frames):
                print(f'[clothsim] {self.name}: 第 {f}/{frames} 帧，{time.time() - t0:.1f} s', flush=True)
        self.dg = self.scene.view_layers[0].depsgraph
        self.seconds = time.time() - t0
        self._old = old
        return self.seconds

    def result(self, ob):
        return verts_mm(ob, self.dg)

    def close(self, keep=()):
        """删掉临时场景和临时物体（keep 里的物体留下，只去掉修改器与形态键）"""
        win = bpy.context.window
        if win and self._old_scene_ok():
            win.scene = self._old
        keep = set(id(o) for o in keep)
        for ob in self.temp:
            if id(ob) in keep:
                for md in list(ob.modifiers):
                    ob.modifiers.remove(md)
                if ob.data.shape_keys:
                    ob.shape_key_clear()
                self.col.objects.unlink(ob)
                continue
            me = ob.data
            bpy.data.objects.remove(ob, do_unlink=True)
            if me is not None and me.users == 0:
                bpy.data.meshes.remove(me)
        bpy.data.scenes.remove(self.scene)

    def _old_scene_ok(self):
        try:
            return getattr(self, '_old', None) is not None and self._old.name in bpy.data.scenes
        except ReferenceError:
            return False


def volume(ob):
    """封闭网格的体积（立方米）"""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    v = bm.calc_volume(signed=True)
    bm.free()
    return v


def set_verts(ob, P_mm):
    ob.data.vertices.foreach_set('co', (np.asarray(P_mm, float) * MM).ravel())
    ob.data.update()


def vgroup(ob, name, weights):
    """按顶点给权重（0…1）建一个顶点组"""
    g = ob.vertex_groups.new(name=name)
    w = np.asarray(weights, float)
    for val in np.unique(np.round(w, 3)):
        if val <= 0:
            continue
        idx = np.where(np.round(w, 3) == val)[0].tolist()
        g.add(idx, float(val), 'REPLACE')
    return g


def grid_box(hx, hy, hz, step, center=(0.0, 0.0, 0.0)):
    """一个封闭的长方盒子网格（毫米），每面按 step 分格，四边共用顶点。返回 (V, F)"""
    bm = bmesh.new()
    nx = max(2, int(round(2 * hx / step)))
    ny = max(2, int(round(2 * hy / step)))
    nz = max(2, int(round(2 * hz / step)))
    xs = np.linspace(-hx, hx, nx + 1)
    ys = np.linspace(-hy, hy, ny + 1)
    zs = np.linspace(-hz, hz, nz + 1)

    def face(P):          # P: (a, b, 3)
        a, b = P.shape[:2]
        vv = [[bm.verts.new(P[i, j]) for j in range(b)] for i in range(a)]
        for i in range(a - 1):
            for j in range(b - 1):
                bm.faces.new((vv[i][j], vv[i + 1][j], vv[i + 1][j + 1], vv[i][j + 1]))

    X, Y = np.meshgrid(xs, ys, indexing='ij')
    face(np.stack([X, Y, np.full_like(X, hz)], -1))
    face(np.stack([X, Y, np.full_like(X, -hz)], -1)[:, ::-1])
    X, Z = np.meshgrid(xs, zs, indexing='ij')
    face(np.stack([X, np.full_like(X, -hy), Z], -1))
    face(np.stack([X, np.full_like(X, hy), Z], -1)[:, ::-1])
    Y, Z = np.meshgrid(ys, zs, indexing='ij')
    face(np.stack([np.full_like(Y, hx), Y, Z], -1))
    face(np.stack([np.full_like(Y, -hx), Y, Z], -1)[:, ::-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    V = np.array([v.co[:] for v in bm.verts]) + np.asarray(center)
    F = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return V, F
