"""先看对不对：三个姿态的机构 + 床板 + 一块按变形场搬过去的方床垫（不加外壳、床品）。
blender -b --factory-startup --python scripts/sleep-blender/probe_base.py -- bed.json out_dir"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector
from bedlib.common import load, coll, mesh_obj, MM
from bedlib.materials import mechanism_lib, plastic
from bedlib.mechanism import build_mechanism, build_boards
from bedlib.deform import Field

argv = sys.argv[sys.argv.index('--') + 1:]
data = load(argv[0]); out = argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
mats = mechanism_lib()
foam = plastic('床垫·临时', (0.7, 0.69, 0.66), 0.8)
# 床垫：放平的方块网格（x 30 格 · y 50 格 · z 6 层），只为看变形
xs = np.linspace(-600, 600, 41); ys = np.linspace(0, 2000, 81); zs = np.linspace(0, 220, 9)
def box_grid():
    V, F, idx = [], [], {}
    def vid(p):
        k = tuple(np.round(p, 4))
        if k not in idx: idx[k] = len(V); V.append(list(p))
        return idx[k]
    def face(a, b, c, d): F.append([vid(a), vid(b), vid(c), vid(d)])
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            x0, x1, y0, y1 = xs[i], xs[i + 1], ys[j], ys[j + 1]
            face((x0, y0, 220), (x1, y0, 220), (x1, y1, 220), (x0, y1, 220))
            face((x0, y1, 0), (x1, y1, 0), (x1, y0, 0), (x0, y0, 0))
    for k in range(len(zs) - 1):
        z0, z1 = zs[k], zs[k + 1]
        for i in range(len(xs) - 1):
            x0, x1 = xs[i], xs[i + 1]
            face((x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1))
            face((x1, 2000, z0), (x0, 2000, z0), (x0, 2000, z1), (x1, 2000, z1))
        for j in range(len(ys) - 1):
            y0, y1 = ys[j], ys[j + 1]
            face((600, y0, z0), (600, y1, z0), (600, y1, z1), (600, y0, z1))
            face((-600, y1, z0), (-600, y0, z0), (-600, y0, z1), (-600, y1, z1))
    return np.array(V), F
V0, F0 = box_grid()
for k, pose in enumerate(data['poses']):
    root = coll(f'姿态·{pose["key"]}')
    build_mechanism(pose, mats, root, f'机构·{pose["key"]}')
    build_boards(pose, mats, root, f'床板·{pose["key"]}')
    V = Field(data, pose).apply(V0)
    ob = mesh_obj(f'床垫·{pose["key"]}', V, F0, root, foam)
    ob.data.shade_smooth()
    for o in root.all_objects: o.location.x += k * 1.6
# 地面与灯
bpy.ops.mesh.primitive_plane_add(size=12, location=(1.6, 1.0, -0.4))
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3; so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (0.7, 0.2, 2.4)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
cam.lens = 35
co.location = (5.6, -2.6, 2.6)
d = Vector((1.6, 1.0, -0.1)) - co.location; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True
sc.render.resolution_x = 1400; sc.render.resolution_y = 700
sc.render.filepath = os.path.join(out, 'probe.png')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'probe.blend'))
bpy.ops.render.render(write_still=True)
# 底视：看机构
co.location = (1.6, 1.0, -3.2); co.rotation_euler = (np.pi, 0, 0); cam.lens = 30
sc.render.filepath = os.path.join(out, 'probe_under.png')
bpy.data.objects['Plane'].hide_render = True
bpy.ops.render.render(write_still=True)
