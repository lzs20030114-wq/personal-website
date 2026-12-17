"""出六张图（SPEC §17 灯光与渲染设定、§18 六个视角）。

blender -b <bed.blend> --python scripts/sleep-blender/render.py -- <输出目录> [视角] [采样] [比例%]
  视角：逗号分隔的编号（1–6）或名字（main / wake / tip / cutaway / headboard / night），省略 = 全部六张
  采样：默认 128（试图可以用 16–32）；比例：默认 100（试图可以用 50）
  环境变量 BED_THREADS = 渲染线程数（不给 = 自动）

每张图：切到对应场景（flat / wake / tip）→ 当场建一套灯（白天 / 清晨 / 夜里 / 床头特写），用完删掉 →
床上的灯（床头板模块的「床头板·灯控」、起夜灯）按这套灯开关 → 剖视图隐藏床垫、床品、围板，打开硬件集合 →
相机、镜头、景深 → Cycles 设定 → 写 <输出目录>/NN-名字.png。每张图前后把改过的东西复原，几张图连着出不会互相串。

灯的位置按「床中心 (0, 1.0, 0.1)」取方位：方位角从 +Y（床尾方向）量起，往 −X（主图相机那一侧，床尾左角）为正。"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector

try:
    from bedlib.fabrics import blackbody_rgb, EMIT
except Exception:          # 单独拿出去用时的后备
    EMIT = {'brow_light': ('灯檐发光面',), 'band_light': ('竖灯面背光',), 'amber': ('琥珀起夜光',)}

    def blackbody_rgb(k):
        t = max(1000.0, min(12000.0, k)) / 100.0
        r = 1.0 if t <= 66 else min(1.0, 1.292936 * (t - 60) ** -0.1332)
        g = (0.39008 * math.log(t) - 0.63184) if t <= 66 else 1.12989 * (t - 60) ** -0.0755
        b = 1.0 if t >= 66 else (0.0 if t <= 19 else 0.543207 * math.log(t - 10) - 1.19625)
        return tuple(max(0.0, min(1.0, c)) ** 2.2 for c in (r, g, b))

BED_C = Vector((0.0, 1.0, 0.1))   # 灯的方位都按这个点取

# ---------------------------------------------------------------- 六个视角（米；Z 以床板面为 0，地面 −0.4）
# cam / tgt 以 §18 为起点，按实际取景调过（见各条注释）
VIEWS = [
    # fit：整床取景，保持 §18 给的视线方向，前后推拉到四边留这个比例的空
    dict(n=1, name='main', scene='flat', rig='day', lens=50, res=(1800, 1200),
         cam=(-2.3, 3.7, 0.70), tgt=(0.0, 0.85, 0.10), fit=0.07, bias=(0.0, -0.02)),
    dict(n=2, name='wake', scene='wake', rig='morning', lens=40, res=(1800, 1200),
         cam=(2.6, 1.7, 0.50), tgt=(0.0, 0.8, 0.20), fit=0.06),
    dict(n=3, name='tip', scene='tip', rig='morning', lens=35, res=(1800, 1200),
         cam=(2.4, 2.9, 1.2), tgt=(0.0, 0.9, 0.15), mirror_by_tip=True, fit=0.06),
    dict(n=4, name='cutaway', scene='wake', rig='cutaway', lens=35, res=(1800, 1200),
         cam=(2.0, 3.0, 0.10), tgt=(0.0, 0.9, -0.14), cutaway=True, fit=0.04),
    dict(n=5, name='headboard', scene='flat', rig='closeup', lens=85, res=(1200, 1200),
         cam=(1.12, 1.42, 0.31), tgt=(0.21, 0.0, 0.565), fstop=8.0),
    dict(n=6, name='night', scene='flat', rig='night', lens=85, res=(1200, 1200),
         cam=(1.40, 2.72, -0.30), tgt=(0.60, 2.04, -0.20), fstop=5.6),
]

# ---------------------------------------------------------------- 灯光
# 每盏：名字、方位角（度，0 = +Y，正 = 往 −X）、仰角（度）、距离（米）、尺寸 (a, b)、功率 W、色温 K、对准点
KEY_W = 520.0
RIGS = {
    # 白天：主光 2 × 1.2、4500 K、前左上（45°、40°、3 m）；补光 2 × 2、主光 25%、前右；轮廓光在床头板后上方、30%
    'day': dict(world=0.15, exposure=-1.1, bed=dict(), lights=[
        ('主光', 58.0, 42.0, 3.0, (2.0, 1.2), KEY_W, 4500.0, None),
        ('补光', -60.0, 25.0, 3.2, (2.0, 2.0), KEY_W * 0.25, 5000.0, None),
        ('轮廓光', 180.0, 48.0, 2.2, (1.6, 0.6), KEY_W * 0.30, 4800.0, (0.0, -0.02, 0.80)),
    ]),
    # 剖视：白天这套 + 一盏从下方打上来的补光（贴着地面，朝床底）
    'cutaway': dict(world=0.15, exposure=-1.1, bed=dict(), lights=[
        ('主光', 58.0, 42.0, 3.0, (2.0, 1.2), KEY_W, 4500.0, None),
        ('补光', -60.0, 25.0, 3.2, (2.0, 2.0), KEY_W * 0.25, 5000.0, None),
        ('轮廓光', 180.0, 48.0, 2.2, (1.6, 0.6), KEY_W * 0.30, 4800.0, (0.0, -0.02, 0.80)),
        ('底光', None, (1.15, 1.6, -0.385), None, (0.6, 1.6), 60.0, 5000.0, (0.1, 1.0, -0.10)),
    ]),
    # 清晨：房间主光降到 10%，世界 0.03；灯檐 2700 K 与竖灯面亮
    'morning': dict(world=0.03, exposure=0.0, bed=dict(brow=1.0, band=0.8, cct=2700.0), lights=[
        ('主光', 45.0, 40.0, 3.0, (2.0, 1.2), KEY_W * 0.10, 5200.0, None),
        ('补光', -60.0, 25.0, 3.2, (2.0, 2.0), KEY_W * 0.10 * 0.25, 5500.0, None),
    ]),
    # 床头特写：灯檐 70%、竖灯面 40%，房间 15%
    'closeup': dict(world=0.15 * 0.15, exposure=-1.4, bed=dict(brow=0.7, band=0.4, cct=2700.0), lights=[
        ('主光', 45.0, 40.0, 3.0, (2.0, 1.2), KEY_W * 0.15, 4500.0, None),
        ('补光', -60.0, 25.0, 3.2, (2.0, 2.0), KEY_W * 0.15 * 0.25, 5000.0, None),
    ]),
    # 夜里：只开两侧起夜灯；世界 0.002、偏月光蓝
    # 世界那点光太暗，读不出形，另加一盏很弱的「窗外月光」（冷色、大面积、从 +X 前上方来）
    'night': dict(world=0.002, world_color=(0.30, 0.38, 0.55), exposure=0.3, bed=dict(night=2.0), lights=[
        ('月光', -55.0, 30.0, 4.0, (2.0, 1.5), 30.0, 9000.0, None),
    ]),
}


def _aim(ob, tgt):
    d = Vector(tgt) - ob.location
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def _light_pos(az, el, dist, center=BED_C):
    a, e = math.radians(az), math.radians(el)
    h = dist * math.cos(e)
    return center + Vector((-h * math.sin(a), h * math.cos(a), dist * math.sin(e)))


def build_rig(sc, rig):
    col = bpy.data.collections.new('布景·灯光·临时')
    sc.collection.children.link(col)
    for nm, az, el, dist, size, w, k, tgt in rig['lights']:
        L = bpy.data.lights.new(f'布景·{nm}', 'AREA')
        L.shape = 'RECTANGLE'
        L.size, L.size_y = size
        L.energy = w
        L.color = (1.0, 1.0, 1.0)
        L.use_temperature = True          # Blender 4.5：灯自带黑体色温
        L.temperature = k
        o = bpy.data.objects.new(L.name, L)
        col.objects.link(o)
        o.location = Vector(el) if az is None else _light_pos(az, el, dist)
        _aim(o, tgt if tgt is not None else BED_C)
        o.visible_camera = False
        o.visible_glossy = nm in ('主光', '补光', '轮廓光')   # 主光在古铜、铝上留一道高光
        if nm in NO_FLOOR:
            _exclude_room(o)
    return col


NO_FLOOR = ('底光',)   # 贴地打上去的补光不照地面和墙（否则地上一道硬边）


def _exclude_room(o):
    rc = bpy.data.collections.new('布景·不受此灯')
    for nm in ('布景·地面', '布景·背墙', '布景·墙脚凹缝'):
        r = bpy.data.objects.get(nm)
        if r is not None:
            rc.objects.link(r)
    o.light_linking.receiver_collection = rc
    for it in rc.collection_objects:
        it.light_linking.link_state = 'EXCLUDE'


def drop_rig(col):
    for o in list(col.objects):
        rc = o.light_linking.receiver_collection
        if rc is not None and rc.name.startswith('布景·不受此灯'):
            o.light_linking.receiver_collection = None
            bpy.data.collections.remove(rc)
        L = o.data
        bpy.data.objects.remove(o)
        if L is not None and L.users == 0:
            bpy.data.lights.remove(L)
    bpy.data.collections.remove(col)


# ---------------------------------------------------------------- 世界
def set_world(sc, rig):
    w = sc.world
    if w is None:
        w = bpy.data.worlds.get('布景·世界') or bpy.data.worlds.new('布景·世界')
        w.use_nodes = True
        sc.world = w
    bg = w.node_tree.nodes.get('Background')
    old = (tuple(bg.inputs['Color'].default_value), bg.inputs['Strength'].default_value)
    col = rig.get('world_color') or tuple(w.get('颜色', (0.60, 0.565, 0.52)))
    bg.inputs['Color'].default_value = (*col, 1.0)
    bg.inputs['Strength'].default_value = rig['world']
    return lambda: (bg.inputs['Color'].__setattr__('default_value', old[0]), bg.inputs['Strength'].__setattr__('default_value', old[1]))


# ---------------------------------------------------------------- 床上的灯
def _mat_by_key(key):
    return bpy.data.materials.get(EMIT[key][0])


def _set_emit(key, strength, cct=None):
    m = _mat_by_key(key)
    if m is None or not m.use_nodes:
        return
    b = m.node_tree.nodes.get('Principled BSDF')
    if b is None:
        return
    b.inputs['Emission Strength'].default_value = float(strength)
    if cct is not None:
        b.inputs['Emission Color'].default_value = (*blackbody_rgb(cct), 1.0)


def bed_lights(sc, bed):
    """bed: brow / band = 0…1（灯檐、竖灯面），cct；night = 起夜灯琥珀透镜的发光强度（0 = 关）"""
    brow, band = float(bed.get('brow', 0.0)), float(bed.get('band', 0.0))
    cct = float(bed.get('cct', 2700.0))
    night = float(bed.get('night', 0.0))
    undo = []
    ctrl = bpy.data.objects.get('床头板·灯控')
    if ctrl is not None:
        # 床头板模块：灯与自发光都由这个空物体上的属性驱动
        keep = {k: ctrl[k] for k in ('brow_dim', 'band_dim', 'brow_cct', 'band_cct') if k in ctrl}
        undo.append(lambda: [ctrl.__setitem__(k, v) for k, v in keep.items()])
        ctrl['brow_dim'], ctrl['band_dim'] = brow, band
        ctrl['brow_cct'], ctrl['band_cct'] = cct, cct
    else:
        # 没有灯控时：直接写材质，按名字找面光
        _set_emit('brow_light', 8.0 * brow, cct)
        _set_emit('band_light', 6.0 * band, cct)
        for o in bpy.data.objects:
            if o.type != 'LIGHT':
                continue
            if o.name.startswith('灯·灯檐'):
                o.data.energy = 30.0 * brow
            elif o.name.startswith('灯·竖灯面'):
                o.data.energy = 25.0 * band
    # 起夜灯：enclosure 建的面光默认 hide_render；材质 amber 不挂驱动，直接写
    for o in bpy.data.objects:
        if o.type == 'LIGHT' and (o.name.startswith('起夜灯') or o.name.startswith('灯·起夜')):
            h = o.hide_render
            undo.append(lambda o=o, h=h: setattr(o, 'hide_render', h))
            o.hide_render = night <= 0.0
    m = _mat_by_key('amber')
    if m is not None and m.use_nodes and 'Principled BSDF' in m.node_tree.nodes:
        s = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
        old = s.default_value
        undo.append(lambda s=s, old=old: setattr(s, 'default_value', old))
        s.default_value = night
    # 驱动在换帧时求值：写完属性重设一次当前帧
    sc.frame_set(sc.frame_current)
    return lambda: [u() for u in reversed(undo)]


# ---------------------------------------------------------------- 剖视：隐藏床垫、床品、围板，打开硬件
def cutaway(on):
    undo = []
    if not on:
        # 平常的图：硬件集合（换能器、走线）在床板下面看不见，关掉省算
        for c in bpy.data.collections:
            if c.name.startswith('硬件'):
                old = c.hide_render
                undo.append(lambda c=c, old=old: setattr(c, 'hide_render', old))
                c.hide_render = True
        return lambda: [u() for u in reversed(undo)]
    for c in bpy.data.collections:
        hide = any(t in c.name for t in ('床垫', '床品', '围板'))
        show = c.name.startswith('硬件')
        if hide or show:
            old = c.hide_render
            undo.append(lambda c=c, old=old: setattr(c, 'hide_render', old))
            c.hide_render = hide and not show
    # 围板与床脚在同一个集合时：上面已整个隐掉，床脚与隔振垫要露出来 → 集合改为不隐，只隐围板物体
    for c in bpy.data.collections:
        if '围板' in c.name and '床脚' in c.name:
            c.hide_render = False
            for o in c.all_objects:
                if '围板' in o.name or '转角' in o.name or '布带' in o.name:
                    h = o.hide_render
                    undo.append(lambda o=o, h=h: setattr(o, 'hide_render', h))
                    o.hide_render = True
    # 硬件集合里的物体自己若被隐了，也打开
    for c in bpy.data.collections:
        if c.name.startswith('硬件'):
            for o in c.all_objects:
                if o.hide_render and o.type != 'LIGHT':
                    undo.append(lambda o=o: setattr(o, 'hide_render', True))
                    o.hide_render = False
    return lambda: [u() for u in reversed(undo)]


# ---------------------------------------------------------------- Cycles 与色彩
def cycles_setup(sc, spp, scale, res):
    r = sc.render
    r.engine = 'CYCLES'
    cy = sc.cycles
    cy.device = 'CPU'
    cy.samples = spp
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02
    cy.use_denoising = True
    try:
        cy.denoiser = 'OPENIMAGEDENOISE'
        cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    except Exception:
        pass
    cy.max_bounces = 8
    cy.diffuse_bounces, cy.glossy_bounces, cy.transmission_bounces = 4, 4, 8
    cy.transparent_max_bounces = 8
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.sample_clamp_direct = 0.0
    cy.sample_clamp_indirect = 5.0
    cy.blur_glossy = 1.0
    r.use_persistent_data = True
    th = os.environ.get('BED_THREADS')
    if th:
        r.threads_mode = 'FIXED'
        r.threads = int(th)
    else:
        r.threads_mode = 'AUTO'
    r.resolution_x, r.resolution_y = res
    r.resolution_percentage = scale
    r.film_transparent = False
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.color_depth = '8'
    vs = sc.view_settings
    vs.view_transform = 'AgX'
    for lk in ('AgX - Medium High Contrast', 'Medium High Contrast'):
        try:
            vs.look = lk
            break
        except Exception:
            continue
    vs.gamma = 1.0
    sc.display_settings.display_device = 'sRGB'


def camera(sc, v, cam, tgt):
    data = bpy.data.cameras.new(f'相机·{v["name"]}')
    data.lens = v['lens']
    data.sensor_width = 36.0
    data.sensor_fit = 'AUTO'
    data.clip_start = 0.02
    data.clip_end = 200.0
    o = bpy.data.objects.new(data.name, data)
    sc.collection.objects.link(o)
    o.location = Vector(cam)
    _aim(o, tgt)
    if v.get('fstop'):
        data.dof.use_dof = True
        data.dof.aperture_fstop = v['fstop']
        data.dof.focus_distance = (Vector(tgt) - Vector(cam)).length
    old = sc.camera
    sc.camera = o

    def undo():
        sc.camera = old
        bpy.data.objects.remove(o)
        bpy.data.cameras.remove(data)
    return undo


# ---------------------------------------------------------------- 整床取景（第 1–3 张）
def _bed_points(sc):
    """这一场景里床的包围盒角点（世界坐标）：除了布景、灯、相机、空物体，全算"""
    pts = []
    for o in sc.objects:
        if o.type not in ('MESH', 'CURVE') or o.hide_render or o.name.startswith('布景'):
            continue
        if any(c.hide_render for c in o.users_collection):
            continue
        mw = o.matrix_world
        pts.extend(mw @ Vector(c) for c in o.bound_box)
    return pts


def fit_whole(sc, o, margin, bias=(0.0, 0.0)):
    """保持视线方向，只前后推拉相机、在像面里平移，直到整张床落在画面里、四边留 margin（画幅的比例）。
    bias：床在画面里的偏移（画幅比例，+ 往右 / 往上）"""
    from bpy_extras.object_utils import world_to_camera_view
    pts = _bed_points(sc)
    if not pts:
        return
    sc.view_layers[0].update()          # 新建的相机要先求值一次，matrix_world 才是对的
    R = o.rotation_euler.to_matrix()
    right, up, fwd = R.col[0].normalized(), R.col[1].normalized(), -R.col[2].normalized()
    for _ in range(12):
        sc.view_layers[0].update()
        uv = [world_to_camera_view(sc, o, p) for p in pts]
        u0, u1 = min(p.x for p in uv), max(p.x for p in uv)
        v0, v1 = min(p.y for p in uv), max(p.y for p in uv)
        k = max((u1 - u0) / (1 - 2 * margin), (v1 - v0) / (1 - 2 * margin))
        cu, cv = (u0 + u1) / 2 - 0.5 - bias[0], (v0 + v1) / 2 - 0.5 - bias[1]
        # 当前到床中心的距离
        mid = sum(pts, Vector()) / len(pts)
        d = (mid - o.location).dot(fwd)
        w = 2 * d * math.tan(o.data.angle_x / 2) if sc.render.resolution_x >= sc.render.resolution_y else 2 * d * math.tan(o.data.angle_y / 2) * sc.render.resolution_x / sc.render.resolution_y
        h = w * sc.render.resolution_y / sc.render.resolution_x
        o.location += right * (cu * w) + up * (cv * h)
        o.location -= fwd * (d * (k - 1.0) * 0.85)
        if abs(k - 1.0) < 0.004 and abs(cu) < 0.002 and abs(cv) < 0.002:
            break


def tip_side():
    sc = bpy.data.scenes.get('tip')
    if sc is not None and '翻起侧' in sc:
        return int(sc['翻起侧'])
    # 后备：比较 tip 场景里两侧床板的最高点
    top = {-1: -9.0, 1: -9.0}
    if sc is not None:
        dg = bpy.context.evaluated_depsgraph_get()
        for o in sc.objects:
            if o.type == 'MESH' and o.name.startswith('床板·tip'):
                for p in o.data.vertices:
                    w = o.matrix_world @ p.co
                    if abs(w.x) >= 0.582:
                        s = 1 if w.x > 0 else -1
                        top[s] = max(top[s], w.z)
    d = top[1] - top[-1]
    return 0 if abs(d) < 0.05 else (1 if d > 0 else -1)


def render_view(v, outdir, spp, scale):
    sc = bpy.data.scenes.get(v['scene'])
    if sc is None:
        print(f'[render] 没有场景 {v["scene"]}，跳过 {v["name"]}')
        return None
    if bpy.context.window is not None:
        bpy.context.window.scene = sc
    cam, tgt = list(v['cam']), list(v['tgt'])
    if v.get('mirror_by_tip'):
        s = tip_side() or 1
        cam[0] = s * abs(cam[0])
        tgt[0] = s * abs(tgt[0])
    rig = RIGS[v['rig']]
    undos = []
    col = build_rig(sc, rig)
    undos.append(lambda: drop_rig(col))
    undos.append(set_world(sc, rig))
    undos.append(bed_lights(sc, rig.get('bed', {})))
    undos.append(cutaway(v.get('cutaway', False)))
    cycles_setup(sc, spp, scale, v['res'])
    if v.get('cutaway'):
        # 留着的渲染数据认不出集合的显隐改动，剖视这张从头同步
        sc.render.use_persistent_data = False
    undos.append(camera(sc, v, cam, tgt))
    if v.get('fit'):
        fit_whole(sc, sc.camera, v['fit'], v.get('bias', (0.0, 0.0)))
        print(f'[render] {v["name"]} 相机取景后在', tuple(round(c, 3) for c in sc.camera.location))
    sc.view_settings.exposure = rig.get('exposure', 0.0) + v.get('exposure', 0.0)
    out = os.path.join(outdir, f'{v["n"]:02d}-{v["name"]}.png')
    sc.render.filepath = out
    try:
        bpy.ops.render.render(write_still=True, scene=sc.name)
        print('[render] 写出', out)
    finally:
        for u in reversed(undos):
            u()
    return out


def main(argv):
    outdir = os.path.abspath(argv[0]) if argv else os.path.abspath('renders')
    os.makedirs(outdir, exist_ok=True)
    want = argv[1] if len(argv) > 1 and argv[1] else ''
    spp = int(argv[2]) if len(argv) > 2 else 128
    scale = int(argv[3]) if len(argv) > 3 else 100
    views = VIEWS
    if want and want != 'all':
        keys = [w.strip() for w in want.split(',') if w.strip()]
        views = [v for v in VIEWS if str(v['n']) in keys or v['name'] in keys]
    for v in views:
        render_view(v, outdir, spp, scale)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
