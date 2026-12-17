"""快速看图（给各模块自查用，低采样）：
blender -b <file.blend> --python scripts/sleep-blender/look.py -- <scene> <out.png> <cam x,y,z> <target x,y,z> [镜头mm] [采样] [隐藏的集合名片段,…]
坐标用米（Blender 坐标：x 床宽、y 床头 0→床尾 2、z 床板面 0、地面 −0.4）。场景里没有灯时加一盏顶光和一盏前光。"""
import sys, bpy
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
sc = bpy.data.scenes[a[0]]
bpy.context.window.scene = sc if bpy.context.window else None
out = a[1]
cl = Vector([float(v) for v in a[2].split(',')]); tg = Vector([float(v) for v in a[3].split(',')])
lens = float(a[4]) if len(a) > 4 else 35
spp = int(a[5]) if len(a) > 5 else 24
hide = [h for h in (a[6].split(',') if len(a) > 6 else []) if h]
for c in bpy.data.collections:
    if any(h in c.name for h in hide):
        c.hide_render = True
if True:  # 模块里关着的灯也算灯，所以看图时总是另加两盏
    for nm, loc, e, s in [('顶光', (1.5, -1.0, 2.5), 400, 2.0), ('前光', (-2.0, 3.5, 1.2), 200, 2.0)]:
        L = bpy.data.lights.new(nm, 'AREA'); L.energy = e; L.size = s
        o = bpy.data.objects.new(nm, L); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector((0, 1, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
if sc.world is None:
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.5, 0.52, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.4
cam = bpy.data.cameras.new('看图'); co = bpy.data.objects.new('看图', cam); sc.collection.objects.link(co)
cam.lens = lens; cam.clip_start = 0.01; co.location = cl
co.rotation_euler = (tg - cl).to_track_quat('-Z', 'Y').to_euler()
sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True
sc.render.resolution_x = 1400; sc.render.resolution_y = 900; sc.render.resolution_percentage = 100
sc.render.filepath = out
bpy.ops.render.render(write_still=True, scene=sc.name)
