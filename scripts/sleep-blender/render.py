"""出图（SPEC §17 灯光与渲染设定、§18 视角；2026-12-17 按三份评审改过灯光与视角）。

blender -b <bed.blend> --python scripts/sleep-blender/render.py -- <输出目录> [视角] [采样] [比例%]
  视角：逗号分隔的编号或名字，省略 = 全部：
    01 main · 02 wake · 03 tip · 04 cutaway · 04b cutaway-under · 05 headboard · 06 night ·
    07 flat / 08 wake / 09 tip（同一机位、同一套灯的三联；名字也可以写 triptych 一次出三张）· 10 elevation
  采样：默认 128（试图可以用 16–32）；比例：默认 100（试图可以用 50–75）
  环境变量 BED_THREADS = 渲染线程数（不给 = 自动）

每张图：切到对应场景（flat / wake / tip）→ 当场建一套灯（主光、补光、轮廓光、反光板……），用完删掉 →
床上的灯（床头板模块的「床头板·灯控」、起夜灯）按这套灯开关，床头的灯不照地面（光链接，兜住从底座漏到地上的光）→
剖视图隐藏床垫、床品、围板、起夜灯、挡条，把挡视线的床板换成半透明 → 相机、镜头、景深 → Cycles 设定 →
写 <输出目录>/NN-名字.png。每张图前后把改过的东西复原，几张图连着出不会互相串。

物体和集合一律按名字片段找，找不到就跳过：外壳、床品、机构各模块改了件以后这里不用跟着改。

灯的方位：
- 绝对方位：按「床中心 (0, 1.0, 0.1)」取，方位角从 +Y（床尾方向）量起，往 −X 为正；
- 相对方位（('cam', 偏角)）：从相机的方位角起量，正 = 往相机右手边转。主光一律放在相机右手边 55–70°，
  这样受光面和背光面分得开（原来主光离相机方向只有 18°，等于正面打光，什么形都出不来）。"""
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

# ---------------------------------------------------------------- 视角（米；Z 以床板面为 0，地面 −0.3）
# 2026-12-18 第二轮：床往下放 100（地面 −0.3）、围挡外面总宽 1.456、床头板两翼伸到 y 0.84。取景大多靠 fit 自动推拉，
# 写死位置的几处（剖视二的低机位、床头特写、侧立面、贴地的补光）按新尺寸改过
# fit：整床取景，保持视线方向，前后推拉到四边留这个比例的空；bias：床在画面里的偏移
# hide_props：不要床头柜和地毯；ghost：换成半透明的床板（后缀）；wb：白平衡色温
TRI_CAM = dict(cam=(3.0, 2.85, 0.55), tgt=(0.0, 0.9, 0.17), lens=45, fit=0.06, bias=(0.0, -0.01))
VIEWS = [
    dict(n='01', name='main', scene='flat', rig='day', lens=50, res=(1800, 1200),
         cam=(-2.3, 3.7, 0.70), tgt=(0.0, 0.85, 0.10), fit=0.07, bias=(0.03, -0.02),
         hide_rug=True),   # 第二轮评审：地毯在主图前景读成一块水泥台阶、把视线拉走
    # 清晨：机位抬到离地 1.25 m、往床尾挪，床垫面上的绗缝和铰线看得见，床垫侧面挡住背板床头端下面的件
    dict(n='02', name='wake', scene='wake', rig='morning', lens=40, res=(1800, 1200),
         cam=(2.45, 2.2, 0.85), tgt=(0.0, 0.78, 0.16), fit=0.06, hide_props=True),
    dict(n='03', name='tip', scene='tip', rig='morning', lens=35, res=(1800, 1200),
         cam=(2.4, 2.9, 1.2), tgt=(0.0, 0.9, 0.15), mirror_by_tip=True, fit=0.06, hide_props=True),
    # 剖视：从高处斜看下去，背板底面、髋部圆弧槽板和推杆都是 30–40° 斜看，不再贴着板面看成一张薄片；
    # 小腿板、座板、远侧板条换成半透明，膝和髋的圆弧露出来
    dict(n='04', name='cutaway', scene='wake', rig='cutaway', lens=32, res=(1800, 1200),
         cam=(2.1, 1.3, 1.0), tgt=(0.0, 0.75, -0.05), cutaway=True, fit=0.05, hide_props=True,
         ghost=('leg', 'seat', 'lip', 'far')),
    # 剖视二：低机位往上看背板底面，看到三块换能器和推杆
    dict(n='04b', name='cutaway-under', scene='wake', rig='cutaway_under', lens=28, res=(1800, 1200),
         cam=(1.25, 1.65, -0.27), tgt=(0.0, 0.45, 0.12), cutaway=True, hide_props=True,
         ghost=('leg', 'seat', 'lip', 'far'), exposure=-0.5),   # 第二轮评审：床板大面过曝成纯白，降 0.8 EV
    # 床头特写：取床头板 +X 前角，斜着、略往上看灯檐底面；侧向掠射光让绗线和 17 mm 台阶出影子
    # 第二轮：床头板两翼伸到 y 0.84，原机位 (1.30, 0.95, 0.40) 正好对着 +X 翼的外面；改到翼的上方斜看进去
    dict(n='05', name='headboard', scene='flat', rig='closeup', lens=50, res=(1200, 1200),
         cam=(1.20, 1.85, 0.60), tgt=(0.26, -0.02, 0.48), fstop=11.0, wb=4900.0),
    # 夜里：整床、低机位（离地 0.5 m）、床尾 +X 斜侧；机位高过围板下沿，透镜被围板挡住，只看到地上的光带
    dict(n='06', name='night', scene='flat', rig='night', lens=35, res=(1800, 1200),
         cam=(2.3, 3.6, 0.10), tgt=(0.25, 1.0, -0.12), fit=0.08, bias=(0.0, 0.04), wb=4300.0),
    # 三联：同一机位、同一套灯，只换姿态
    dict(n='07', name='flat', scene='flat', rig='tri', group='tri', **TRI_CAM, res=(1800, 1200)),
    dict(n='08', name='wake', scene='wake', rig='tri', group='tri', **TRI_CAM, res=(1800, 1200)),
    dict(n='09', name='tip', scene='tip', rig='tri', group='tri', **TRI_CAM, res=(1800, 1200)),
    # X 向正交侧立面：放平在上、唤醒在下，拼成一张
    dict(n='10', name='elevation', scene=('flat', 'wake'), rig='elev', res=(1800, 1000),
         cam=(4.5, 0.95, 0.27), tgt=(0.0, 0.95, 0.27), ortho=2.8, hide_props=True),
]
ALIASES = {'triptych': ('07', '08', '09'), 'cutaway_under': ('04b',)}

# ---------------------------------------------------------------- 灯光
# 每盏：名字、方位（度；数 = 绝对，('cam', d) = 相对相机）、仰角（度）、距离（米）、尺寸 (a, b)、功率 W、色温 K、对准点
# 方位为 None 时，仰角那一格直接给位置 (x, y, z)
KEY_W = 520.0
# 背景光：从相机这边高处照背墙（只照墙），墙从床头板后面的亮往两边暗下去
WALL = ('背景光', ('cam', -40.0), 35.0, 3.2, (3.0, 2.0), KEY_W * 0.45, 5000.0, 'wall')
RIM = ('轮廓光', 180.0, 50.0, 2.2, (1.8, 0.5), KEY_W * 0.55, 5200.0, (0.0, -0.02, 0.80))
# 反光板：只在光泽反射里出现（相机、漫射、阴影都看不到），给古铜灯檐、按键、镀锌件一道干净的高光
# 每块：相对相机的方位偏角、仰角、距离、尺寸、亮度
CARDS = [(-25.0, 38.0, 3.2, (1.6, 1.0), 2.5), (35.0, 55.0, 3.0, (1.4, 1.4), 2.0), (175.0, 30.0, 3.0, (2.0, 0.8), 1.5)]
RIGS = {
    # 第二轮：白天三套（白天、三联、侧立面）曝光各降半档：白的床垫和被子原来落在 AgX 曲线的肩上，提花和细褶被压平
    # 白天：主光在相机右手边 65°、仰角 38°，2 × 1.5 柔光箱；补光贴着相机、低、15%；轮廓光在床头板后上方 55%，
    # 勾灯檐鼻端和上段软包的顶卷。灯 5000 K，白平衡 5000 K：白的是白的，米色就是米色。
    # 灯檐开 25%：主图里看得出床头那盏灯是这张床的一部分
    # 第二轮评审（12-18）：灰褐围挡和灰地面明度差不多，床下半截和地面糊成一片、没有主光方向、被子的褶和贡缎的丝光出不来。
    # 加一盏从画面左后方高约 40° 来的暖色大面光（掠过被面，给贡缎一道顺经纱的亮带），一盏贴着围挡上沿的低边缘光
    # 把灰褐色和地面分开；原来的主光降一点当正面的形光
    'day': dict(world=0.10, exposure=-1.55, wb=5000.0, cards=CARDS, bed=dict(brow=0.25, cct=2700.0), lights=[
        ('主光', ('cam', 65.0), 38.0, 3.2, (2.0, 1.5), KEY_W * 0.85, 5000.0, None),
        ('主光·后', ('cam', -130.0), 40.0, 3.4, (3.6, 2.8), KEY_W * 0.75, 4300.0, (0.0, 1.0, 0.25)),   # 面积放大：床投在地上的影子边太硬，主图里读成一块台阶
        ('边缘光', ('cam', 95.0), 10.0, 2.6, (2.6, 0.35), KEY_W * 0.30, 4600.0, (0.0, 1.0, -0.05)),
        ('补光', ('cam', -18.0), 15.0, 3.6, (2.4, 1.6), KEY_W * 0.15, 5600.0, None),
        RIM,
        WALL,
    ]),
    # 剖视：白天这套（主光换到相机左手边上方，照进板底），加一盏从下方打上来的补光
    'cutaway': dict(world=0.10, exposure=-0.9, wb=5000.0, cards=CARDS, bed=dict(), lights=[
        ('主光', ('cam', 55.0), 42.0, 3.2, (2.0, 1.5), KEY_W * 1.0, 5000.0, None),
        ('补光', ('cam', -30.0), 20.0, 3.6, (2.4, 1.6), KEY_W * 0.22, 5600.0, None),
        RIM,
        ('底光', None, (1.2, 1.4, -0.285), None, (0.8, 1.6), 90.0, 5200.0, (0.0, 0.8, -0.10)),
    ]),
    # 剖视二（往上看）：地面上两块朝上的面光照板底，一盏侧光勾轮廓
    'cutaway_under': dict(world=0.10, exposure=-0.9, wb=5000.0, cards=CARDS[:2], bed=dict(), lights=[
        ('底光', None, (0.35, 0.9, -0.29), None, (1.0, 1.4), 110.0, 5000.0, (0.0, 0.6, 0.3)),
        ('底光二', None, (-0.6, 0.5, -0.29), None, (0.8, 1.0), 60.0, 5200.0, (0.0, 0.4, 0.3)),
        ('主光', ('cam', 70.0), 30.0, 3.0, (2.0, 1.5), KEY_W * 0.5, 5000.0, None),
        RIM,
    ]),
    # 清晨：一扇冷色的窗光从床尾 +X 侧斜照进来（6300 K、柔），房间别处很暗；灯檐 2700 K 与竖灯面亮。
    # 白平衡 4400 K：窗光偏冷、床头灯偏暖，冷暖分开
    # 第二轮评审：02 里围挡看着是炭灰，08 同一姿态是灰褐——世界光和窗光太冷，把面料的颜色改掉了。窗光 6300 → 5600 K，世界偏蓝收一半
    'morning': dict(world=0.03, world_color=(0.46, 0.48, 0.52), exposure=-0.2, wb=5000.0, cards=CARDS[:2],
                    bed=dict(brow=1.0, band=0.8, cct=2700.0), lights=[
        ('窗光', 5.0, 24.0, 3.6, (2.2, 1.8), KEY_W * 0.12, 5600.0, (0.0, 1.0, 0.15)),
        ('补光', ('cam', -15.0), 12.0, 3.6, (2.4, 1.6), KEY_W * 0.03, 6000.0, None),
        ('轮廓光', 180.0, 50.0, 2.2, (1.8, 0.5), KEY_W * 0.10, 6000.0, (0.0, -0.02, 0.80)),
    ]),
    # 床头特写：侧向的掠射光从 +X 贴着床头板正面扫过来（光到正面的夹角约 15°），绗线、包边、台阶都出影子；
    # 灯檐 35%（看得出扩散板从根到鼻端的明暗）、竖灯面 70%；房间光很低
    'closeup': dict(world=0.02, exposure=-0.9, wb=3600.0, cards=CARDS[:2], bed=dict(brow=0.35, band=0.7, cct=2700.0), lights=[
        # 第二轮：两翼伸到 y 0.84、高过床面，原来贴着正面的那盏（1.9, 0.28, 0.95）只照得到 +X 翼的外面、把它打爆；
        # 抬高挪到翼的上方，从右上方斜着扫过凹进去的正面
        ('掠射光', None, (0.95, 0.42, 1.25), None, (0.5, 0.8), 55.0, 4800.0, (-0.1, -0.05, 0.50)),
        ('补光', ('cam', -20.0), 15.0, 3.0, (2.0, 1.5), KEY_W * 0.04, 5000.0, None),
        ('轮廓光', 180.0, 55.0, 2.0, (1.8, 0.5), KEY_W * 0.15, 5000.0, (0.0, -0.02, 0.80)),
    ]),
    # 夜里：只开两侧起夜灯；世界 0.002 偏月光蓝；一盏很弱的窗外月光从 +X 前上方来，一盏冷的轮廓光从床头后上方
    # 勾出床头板和床垫的轮廓（夜里也读得出整张床）
    'night': dict(world=0.002, world_color=(0.30, 0.38, 0.55), exposure=0.9, wb=4300.0, bed=dict(night=2.0), lights=[
        ('月光', -55.0, 30.0, 4.0, (2.0, 1.5), 22.0, 9000.0, None),
        ('轮廓光', 175.0, 40.0, 2.4, (2.0, 0.6), 30.0, 9000.0, (0.3, 0.6, 0.2)),
    ]),
    # 三联：白天的灯降一点，床头灯低亮度开着（三张一样）
    'tri': dict(world=0.08, exposure=-1.35, wb=4800.0, cards=CARDS, bed=dict(brow=0.35, band=0.25, cct=2700.0), lights=[
        ('主光', ('cam', 60.0), 38.0, 3.2, (2.0, 1.5), KEY_W * 1.0, 5000.0, None),
        ('补光', ('cam', -18.0), 15.0, 3.6, (2.4, 1.6), KEY_W * 0.15, 5600.0, None),
        RIM,
        WALL,
    ]),
    # 正交侧立面：柔、平，主光从相机右上方，读高度关系，不要戏剧性
    'elev': dict(world=0.15, exposure=-1.4, wb=5000.0, bed=dict(), lights=[
        ('主光', ('cam', 40.0), 45.0, 3.4, (2.4, 2.0), KEY_W * 0.9, 5000.0, None),
        ('补光', ('cam', -40.0), 25.0, 3.4, (2.4, 2.0), KEY_W * 0.35, 5400.0, None),
        RIM,
    ]),
}

FLOOR_NAMES = ('布景·地面', '布景·地毯')
ROOM_NAMES = ('布景·地面', '布景·背墙', '布景·墙脚凹缝', '布景·地毯')


def _aim(ob, tgt):
    d = Vector(tgt) - ob.location
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def _light_pos(az, el, dist, center=BED_C):
    a, e = math.radians(az), math.radians(el)
    h = dist * math.cos(e)
    return center + Vector((-h * math.sin(a), h * math.cos(a), dist * math.sin(e)))


def cam_az(cam):
    """相机相对床中心的方位角（同灯的约定：从 +Y 量起，往 −X 为正）"""
    d = Vector(cam) - BED_C
    return math.degrees(math.atan2(-d.x, d.y))


def _resolve_az(az, caz):
    if isinstance(az, tuple):
        return caz + az[1]
    return az


def _wall_point(cam, wall_y=-0.725, z=0.9, side=0.9):
    """相机看过床中心、落在背墙上的那一点，再往画面左边挪 side 米（主光从右边来，左边那半面墙要补）"""
    c = Vector(cam)
    d = BED_C - c
    t = (wall_y - c.y) / d.y if abs(d.y) > 1e-6 else 1.0
    p = c + d * t
    f = Vector((d.x, d.y, 0.0)).normalized()
    left = Vector((-f.y, f.x, 0.0))          # 相机左手边（水平）
    p += left * side
    return Vector((p.x, wall_y, z))


def _receiver(name, names):
    """光链接：建一个集合，里面这些物体对这盏灯设为不受光"""
    rc = bpy.data.collections.new(name)
    for nm in names:
        r = bpy.data.objects.get(nm)
        if r is not None:
            rc.objects.link(r)
    for it in rc.collection_objects:
        it.light_linking.link_state = 'EXCLUDE'
    return rc


def _card_material():
    m = bpy.data.materials.get('布景·反光板')
    if m is None:
        m = bpy.data.materials.new('布景·反光板')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        e = nt.nodes.new('ShaderNodeEmission')
        o = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(e.outputs[0], o.inputs['Surface'])
    return m


def build_rig(sc, rig, cam):
    col = bpy.data.collections.new('布景·灯光·临时')
    sc.collection.children.link(col)
    caz = cam_az(cam)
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
        o.location = Vector(el) if az is None else _light_pos(_resolve_az(az, caz), el, dist)
        _aim(o, _wall_point(cam) if tgt == 'wall' else (tgt if tgt is not None else BED_C))
        o.visible_camera = False
        o.visible_glossy = nm in ('主光', '补光', '轮廓光', '窗光', '掠射光')
        if nm.startswith('底光'):          # 贴地打上去的补光不照地面和墙（否则地上一道硬边）
            o.light_linking.receiver_collection = _receiver('布景·不受此灯', ROOM_NAMES)
        elif nm.startswith('背景光'):      # 只照背墙：给墙一道从亮到暗的过渡，墙不再半边黑成一片
            rc = _receiver('布景·不受此灯·只照墙', ('布景·背墙',))
            for it in rc.collection_objects:
                it.light_linking.link_state = 'INCLUDE'
            o.light_linking.receiver_collection = rc
    # 反光板
    for i, (daz, el, dist, size, s) in enumerate(rig.get('cards', ())):
        me = bpy.data.meshes.new(f'布景·反光板{i}')
        a, b = size[0] / 2, size[1] / 2
        me.from_pydata([(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0)], [], [(0, 1, 2, 3)])
        mat = _card_material().copy()
        mat.name = f'布景·反光板{i}·临时'
        mat.node_tree.nodes['Emission'].inputs['Strength'].default_value = s
        me.materials.append(mat)
        o = bpy.data.objects.new(me.name, me)
        col.objects.link(o)
        # 放在相机背后上方：以相机位置为中心，方位从相机方位量起
        c = Vector(cam)
        o.location = _light_pos(caz + daz, el, dist, center=c)
        _aim(o, BED_C)
        o.visible_camera = False
        o.visible_diffuse = False
        o.visible_shadow = False
        o.visible_transmission = False
        o.visible_volume_scatter = False
        o.visible_glossy = True
        o['临时材质'] = mat.name
    return col


def drop_rig(col):
    for o in list(col.objects):
        rc = o.light_linking.receiver_collection
        if rc is not None and rc.name.startswith('布景·不受'):
            o.light_linking.receiver_collection = None
            bpy.data.collections.remove(rc)
        data = o.data
        tm = o.get('临时材质')
        bpy.data.objects.remove(o)
        if data is not None and data.users == 0:
            if isinstance(data, bpy.types.Light):
                bpy.data.lights.remove(data)
            elif isinstance(data, bpy.types.Mesh):
                bpy.data.meshes.remove(data)
        if tm and bpy.data.materials.get(tm) is not None:
            bpy.data.materials.remove(bpy.data.materials[tm])
    bpy.data.collections.remove(col)


# ---------------------------------------------------------------- 世界与白平衡
def set_world(sc, rig):
    w = sc.world
    if w is None:
        w = bpy.data.worlds.get('布景·世界') or bpy.data.worlds.new('布景·世界')
        w.use_nodes = True
        sc.world = w
    bg = w.node_tree.nodes.get('Background')
    old = (tuple(bg.inputs['Color'].default_value), bg.inputs['Strength'].default_value)
    col = rig.get('world_color') or (0.5, 0.5, 0.5)
    bg.inputs['Color'].default_value = (*col, 1.0)
    bg.inputs['Strength'].default_value = rig['world']
    # 只给反射的那层环境跟着世界亮度走（原来是挂在同一棵节点树上的驱动，Blender 报依赖环；改成这里直接写）
    eb = w.node_tree.nodes.get('Background.反射')
    old_e = eb.inputs['Strength'].default_value if eb else None
    if eb is not None:
        try:
            from bedlib.stage import ENV_GAIN
        except Exception:
            ENV_GAIN = 15.0
        eb.inputs['Strength'].default_value = rig['world'] * ENV_GAIN

    def undo():
        bg.inputs['Color'].default_value = old[0]
        bg.inputs['Strength'].default_value = old[1]
        if eb is not None:
            eb.inputs['Strength'].default_value = old_e
    return undo


def set_white_balance(sc, k):
    vs = sc.view_settings
    try:
        old = (vs.use_white_balance, vs.white_balance_temperature, vs.white_balance_tint)
    except Exception:
        return lambda: None
    vs.use_white_balance = k is not None
    if k is not None:
        vs.white_balance_temperature = float(k)
        vs.white_balance_tint = 0.0

    def undo():
        vs.use_white_balance, vs.white_balance_temperature, vs.white_balance_tint = old
    return undo


# ---------------------------------------------------------------- 床上的灯
def _mat_by_key(key):
    return bpy.data.materials.get(EMIT[key][0]) if key in EMIT else None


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


def _bed_lamp_objects():
    """床头的灯：灯檐、竖灯面的面光，和挂着这两种发光材质的网格（扩散板、背光面）"""
    emit = {EMIT[k][0] for k in ('brow_light', 'band_light') if k in EMIT}
    out = []
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            if any(t in o.name for t in ('灯檐', '竖灯面')):
                out.append(o)
        elif o.type == 'MESH':
            if any(s.material is not None and s.material.name in emit for s in o.material_slots):
                out.append(o)
    return out


def link_bed_lamps():
    """床头的灯不照地面和地毯：抬起的背板下面是敞开的底座，否则地上会漏出一块暖光（兜底，正经的改法是底座的防尘布）"""
    objs = [o for o in _bed_lamp_objects() if o.light_linking.receiver_collection is None]
    if not objs:
        return lambda: None
    # 第二轮评审：翻身时床头的灯把缝里的床板边、托架、推杆照成暖黄，那道缝成了画面里最亮的地方、把视线往里引。
    # 机构件和床板也不受床灯（它们本来就在床垫下面，床灯照到的只有从缝里露出来的那一截）
    mech = tuple(o.name for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(('机构·', '床板·', '背板底布·')))
    rc = _receiver('布景·不受床灯', FLOOR_NAMES + mech)
    for o in objs:
        o.light_linking.receiver_collection = rc

    def undo():
        for o in objs:
            o.light_linking.receiver_collection = None
        bpy.data.collections.remove(rc)
    return undo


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
            if o.name.startswith('灯·灯檐') or o.name.startswith('灯檐'):
                o.data.energy = 30.0 * brow
            elif o.name.startswith('灯·竖灯面') or o.name.startswith('竖灯面'):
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
    if brow > 0 or band > 0:
        undo.append(link_bed_lamps())
    # 驱动在换帧时求值：写完属性重设一次当前帧
    sc.frame_set(sc.frame_current)
    return lambda: [u() for u in reversed(undo)]


# ---------------------------------------------------------------- 显隐
class Undo(list):
    def hide(self, x, v=True):
        old = x.hide_render
        self.append(lambda x=x, old=old: setattr(x, 'hide_render', old))
        x.hide_render = v

    def run(self):
        for u in reversed(self):
            u()


def _scene_objects(sc):
    return [o for o in sc.objects if o is not None]


def _coll_objects(c):
    """集合（连子集合）里的物体。不用 all_objects：前面删过物体以后它的缓存里会留 None"""
    out = [o for o in c.objects if o is not None]
    for ch in c.children:
        out += _coll_objects(ch)
    return out


def props(sc, show, rug=True):
    """床头柜、地毯（「布景·道具」集合与「布景·」开头的道具件）；rug=False 只藏地毯"""
    u = Undo()
    if not show:
        for c in bpy.data.collections:
            if c.name.startswith('布景·道具'):
                u.hide(c)
    elif not rug:
        o = bpy.data.objects.get('布景·地毯')
        if o is not None:
            u.hide(o)
    return u.run


CUT_HIDE_COLL = ('床垫', '床品', '围板', '起夜灯', '挡条', '防尘', '布景·道具')
CUT_HIDE_OBJ = ('围板', '转角', '布带·', '起夜灯', '挡条', '防尘', '垂边', '毛刷', '刷条', '回边', '底布')
CUT_KEEP_OBJ = ('床脚', '隔振', '脚杯')


def cutaway(sc, on):
    """剖视：隐藏床垫、床品、两侧和床尾围板、起夜灯、挡条（与防尘布、垂边之类挂在外壳上的件），打开硬件集合，床头板保留"""
    u = Undo()
    if not on:
        # 平常的图：硬件集合（换能器、走线）在床板下面看不见，关掉省算
        for c in bpy.data.collections:
            if c.name.startswith('硬件'):
                u.hide(c)
        return u.run
    for c in bpy.data.collections:
        if c.name.startswith('硬件'):
            u.hide(c, False)
            for o in _coll_objects(c):
                if o.type != 'LIGHT':
                    u.hide(o, False)
        elif any(t in c.name for t in CUT_HIDE_COLL):
            # 围板与床脚在同一个集合：集合不隐，只隐床脚以外的件
            if any(k in c.name for k in ('床脚',)):
                u.hide(c, False)
                for o in _coll_objects(c):
                    if not any(k in o.name for k in CUT_KEEP_OBJ):
                        u.hide(o)
            else:
                u.hide(c)
    # 散在别的集合里的外壳件（按名字）
    for o in _scene_objects(sc):
        if o.name.startswith('床头板') or o.name.startswith('灯檐'):
            continue
        if any(t in o.name for t in CUT_HIDE_OBJ) and not any(k in o.name for k in CUT_KEEP_OBJ):
            u.hide(o)
    return u.run


def hide_near_wing(cam):
    """第二轮：床头板两翼一直伸到 y 0.84，剖视时靠相机那一侧的翼挡在背板下面，跟围挡一起隐藏"""
    u = Undo()
    side = '右翼' if cam[0] > 0 else '左翼'
    for o in bpy.data.objects:
        if o.name.startswith('床头板·') and side in o.name:
            u.hide(o)
    return u.run


# ---------------------------------------------------------------- 剖视里半透明的床板
def _ghost_material():
    m = bpy.data.materials.get('剖视·半透明板')
    if m is not None:
        return m
    m = bpy.data.materials.new('剖视·半透明板')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = (0.62, 0.58, 0.50, 1.0)
    b.inputs['Roughness'].default_value = 0.6
    t = nt.nodes.new('ShaderNodeBsdfTransparent')
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    # 正对的面 20% 不透明，斜看的边（板的侧面、轮廓）更实一点，读得出板的边界
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 0.18, 0.65
    nt.links.new(lw.outputs['Facing'], mr.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(mr.outputs['Result'], mx.inputs['Fac'])
    nt.links.new(t.outputs[0], mx.inputs[1])
    nt.links.new(b.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], o.inputs['Surface'])
    try:
        m.blend_method = 'BLEND'
    except Exception:
        pass
    return m


def ghost_boards(sc, which, cam):
    """which：后缀片段 'leg' / 'seat' / 'lip' / 'T' …，'far' = 离相机远的那一侧的板条"""
    u = []
    if not which:
        return lambda: None
    gm = _ghost_material()
    far_neg = cam[0] > 0          # 相机在 +X：远侧是 −X 的板条（s-11…）
    pre = f'床板·{sc.name}·'
    for o in _scene_objects(sc):
        if o.type != 'MESH' or not o.name.startswith(pre):
            continue
        suf = o.name[len(pre):].split('.')[0]
        hit = False
        for w in which:
            if w == 'far':
                if suf.startswith('s') and len(suf) > 1 and suf[1] in '-0123456789' and (suf[1] == '-') == far_neg:
                    hit = True
            elif suf == w or (w in ('lip', 'leg', 'seat') and suf.startswith(w)):
                hit = True
        if not hit:
            continue
        olds = [s.material for s in o.material_slots]
        sh = o.visible_shadow
        u.append(lambda o=o, olds=olds, sh=sh: ([setattr(s, 'material', m) for s, m in zip(o.material_slots, olds)],
                                                 setattr(o, 'visible_shadow', sh)))
        if not o.material_slots:
            o.data.materials.append(gm)
            u.append(lambda o=o: o.data.materials.pop())
        for s in o.material_slots:
            s.material = gm
        o.visible_shadow = False
    return lambda: [f() for f in reversed(u)]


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
    cy.transparent_max_bounces = 16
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
    data.sensor_width = 36.0
    data.sensor_fit = 'AUTO'
    data.clip_start = 0.02
    data.clip_end = 200.0
    if v.get('ortho'):
        data.type = 'ORTHO'
        data.ortho_scale = v['ortho']
    else:
        data.lens = v['lens']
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


# ---------------------------------------------------------------- 整床取景
def _bed_points(sc):
    """这一场景里床的包围盒角点（世界坐标）：除了布景、灯、相机、空物体，全算"""
    pts = []
    for o in sc.objects:
        if o.type not in ('MESH', 'CURVE') or o.hide_render or o.name.startswith('布景') or o.name.startswith('剖视'):
            continue
        if any(c.hide_render for c in o.users_collection):
            continue
        mw = o.matrix_world
        pts.extend(mw @ Vector(c) for c in o.bound_box)
    return pts


def fit_whole(sc, o, margin, bias=(0.0, 0.0), pts=None):
    """保持视线方向，只前后推拉相机、在像面里平移，直到整张床落在画面里、四边留 margin（画幅的比例）。
    bias：床在画面里的偏移（画幅比例，+ 往右 / 往上）；pts：给了就按这些点（三联按三个姿态的并集）"""
    from bpy_extras.object_utils import world_to_camera_view
    pts = pts if pts is not None else _bed_points(sc)
    if not pts:
        return
    sc.view_layers[0].update()          # 新建的相机要先求值一次，matrix_world 才是对的
    R = o.rotation_euler.to_matrix()
    right, up, fwd = R.col[0].normalized(), R.col[1].normalized(), -R.col[2].normalized()
    for _ in range(14):
        sc.view_layers[0].update()
        uv = [world_to_camera_view(sc, o, p) for p in pts]
        u0, u1 = min(p.x for p in uv), max(p.x for p in uv)
        v0, v1 = min(p.y for p in uv), max(p.y for p in uv)
        k = max((u1 - u0) / (1 - 2 * margin), (v1 - v0) / (1 - 2 * margin))
        cu, cv = (u0 + u1) / 2 - 0.5 - bias[0], (v0 + v1) / 2 - 0.5 - bias[1]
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
        for o in sc.objects:
            if o.type == 'MESH' and o.name.startswith('床板·tip'):
                for p in o.data.vertices:
                    w = o.matrix_world @ p.co
                    if abs(w.x) >= 0.582:
                        s = 1 if w.x > 0 else -1
                        top[s] = max(top[s], w.z)
    d = top[1] - top[-1]
    return 0 if abs(d) < 0.05 else (1 if d > 0 else -1)


_GROUP_CAM = {}


def group_camera(v, cam, tgt):
    """三联：三个姿态的床合在一起取一次景，三张用同一个机位"""
    g = v['group']
    if g in _GROUP_CAM:
        return _GROUP_CAM[g]
    pts = []
    for key in ('flat', 'wake', 'tip'):
        s = bpy.data.scenes.get(key)
        if s is not None:
            u = props(s, False)
            pts += _bed_points(s)
            u()
    sc = bpy.data.scenes.get(v['scene'])
    undo = camera(sc, v, cam, tgt)
    cycles_setup(sc, 16, 100, v['res'])
    fit_whole(sc, sc.camera, v['fit'], v.get('bias', (0.0, 0.0)), pts=pts)
    loc = tuple(sc.camera.location)
    undo()
    # 机位推拉过：对准点沿视线平移同样的量，方向不变
    d = Vector(loc) - Vector(cam)
    _GROUP_CAM[g] = (loc, tuple(Vector(tgt) + d))
    print(f'[render] 三联机位', tuple(round(c, 3) for c in loc))
    return _GROUP_CAM[g]


def render_one(v, sc, out, spp, scale, cam, tgt):
    if bpy.context.window is not None:
        bpy.context.window.scene = sc
    rig = RIGS[v['rig']]
    undos = []
    col = build_rig(sc, rig, cam)
    undos.append(lambda: drop_rig(col))
    undos.append(set_world(sc, rig))
    undos.append(bed_lights(sc, rig.get('bed', {})))
    undos.append(cutaway(sc, v.get('cutaway', False)))
    undos.append(props(sc, not v.get('hide_props'), rug=not v.get('hide_rug')))
    undos.append(ghost_boards(sc, v.get('ghost'), cam))
    if v.get('cutaway'):
        undos.append(hide_near_wing(cam))
    cycles_setup(sc, spp, scale, v['res'])
    if v.get('cutaway') or v.get('ghost'):
        # 留着的渲染数据认不出集合的显隐改动，剖视从头同步
        sc.render.use_persistent_data = False
    undos.append(set_white_balance(sc, v.get('wb', rig.get('wb'))))
    undos.append(camera(sc, v, cam, tgt))
    if v.get('fit') and not v.get('group'):
        fit_whole(sc, sc.camera, v['fit'], v.get('bias', (0.0, 0.0)))
        print(f'[render] {v["name"]} 相机取景后在', tuple(round(c, 3) for c in sc.camera.location))
    sc.view_settings.exposure = rig.get('exposure', 0.0) + v.get('exposure', 0.0)
    sc.render.filepath = out
    try:
        bpy.ops.render.render(write_still=True, scene=sc.name)
        print('[render] 写出', out)
    finally:
        for u in reversed(undos):
            u()
    return out


def _stack(paths, out):
    """几张一样宽的图上下拼成一张（正交侧立面：放平在上、唤醒在下）"""
    imgs = [bpy.data.images.load(p) for p in paths]
    w = imgs[0].size[0]
    hs = [im.size[1] for im in imgs]
    H = sum(hs)
    res = bpy.data.images.new('拼图·临时', w, H, alpha=False)
    import numpy as np
    buf = np.zeros((H, w, 4), dtype=np.float32)
    y = H
    for im, h in zip(imgs, hs):
        a = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(a)
        y -= h
        buf[y:y + h] = a.reshape(h, w, 4)       # Blender 图像的行从下往上：第一张放在最上面
    res.pixels.foreach_set(buf.ravel())
    res.filepath_raw = out
    res.file_format = 'PNG'
    res.save()
    for im in imgs + [res]:
        bpy.data.images.remove(im)
    for p in paths:
        try:
            os.remove(p)
        except OSError:
            pass


def render_view(v, outdir, spp, scale):
    out = os.path.join(outdir, f'{v["n"]}-{v["name"]}.png')
    scenes = v['scene'] if isinstance(v['scene'], tuple) else (v['scene'],)
    parts = []
    for key in scenes:
        sc = bpy.data.scenes.get(key)
        if sc is None:
            print(f'[render] 没有场景 {key}，跳过 {v["name"]}')
            continue
        cam, tgt = list(v['cam']), list(v['tgt'])
        if v.get('mirror_by_tip'):
            s = tip_side() or 1
            cam[0] = s * abs(cam[0])
            tgt[0] = s * abs(tgt[0])
        if v.get('group'):
            cam, tgt = group_camera(v, cam, tgt)
        o = out if len(scenes) == 1 else os.path.join(outdir, f'.{v["n"]}-{key}.png')
        parts.append(render_one(v, sc, o, spp, scale, cam, tgt))
    if len(scenes) > 1 and parts:
        _stack(parts, out)
        print('[render] 拼成', out)
    return out


def main(argv):
    outdir = os.path.abspath(argv[0]) if argv else os.path.abspath('renders')
    os.makedirs(outdir, exist_ok=True)
    want = argv[1] if len(argv) > 1 and argv[1] else ''
    spp = int(argv[2]) if len(argv) > 2 else 128
    scale = int(argv[3]) if len(argv) > 3 else 100
    views = VIEWS
    if want and want != 'all':
        keys = set()
        for w in (w.strip() for w in want.split(',') if w.strip()):
            keys.update(ALIASES.get(w, (w,)))
        views = [v for v in VIEWS
                 if v['n'] in keys or v['n'].lstrip('0') in keys or f'{v["n"]}-{v["name"]}' in keys
                 or (v['name'] in keys and v['n'] not in ('08', '09', '07'))]
    for v in views:
        render_view(v, outdir, spp, scale)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
