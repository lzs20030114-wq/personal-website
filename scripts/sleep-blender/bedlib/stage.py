"""布景（SPEC §17 房间部分）：
- 地面：暖灰微水泥，z −400，铺得很大（边落在地平线上，看不到）；
- 背墙：石灰墙，内面在 y −725（离床头板背面 600），高 3.0 m（地面以上），墙脚一道 8 mm 炭灰凹缝；
- 不做侧墙，远处交给世界色；
- 世界：暖灰，颜色与强度写在世界的自定义属性上，render.py 按三套灯改。

房间只在 key == 'flat' 时建，挂 ctx.static（三个场景共用）；世界每个场景各挂一次（同一份数据）。
另外每个姿态在场景上记一个「翻起侧」（−1 / +1 / 0），render.py 第 3 张图按它把相机放到翻起的那一侧。"""
import bpy
import numpy as np
from .common import MM, coll, mesh_obj

FLOOR_Z = -400.0
WALL_Y = -725.0          # 背墙内面
WALL_TOP = 3000.0        # 地面以上 3.0 m
WALL_HALF = 60000.0      # 墙半宽：60 m，墙的两端缩到灭点上，看不出来
WALL_T = 120.0
GAP_H, GAP_D = 8.0, 12.0  # 墙脚凹缝：高 8、进深 12
FLOOR_HALF = 60000.0     # 地面 120 m 见方，边缘在地平线上

WORLD_NAME = '布景·世界'
WORLD_COLOR = (0.60, 0.565, 0.52)   # 暖灰（线性）
WORLD_STRENGTH = 0.15


def _box(x0, x1, y0, y1, z0, z1):
    V = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
         (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return V, F


def build_room(ctx, c):
    m = ctx.mats
    # 地面：一块平面（法向朝上），从墙脚往前铺
    fl = mesh_obj('布景·地面', [(-FLOOR_HALF, WALL_Y - GAP_D, FLOOR_Z), (FLOOR_HALF, WALL_Y - GAP_D, FLOOR_Z),
                               (FLOOR_HALF, FLOOR_HALF, FLOOR_Z), (-FLOOR_HALF, FLOOR_HALF, FLOOR_Z)],
                  [(0, 1, 2, 3)], c, m['floor'])
    fl.data.shade_flat()
    # 背墙：一块厚 120 的板，底边抬起 8，内面在 y −725
    V, F = _box(-WALL_HALF, WALL_HALF, WALL_Y - WALL_T, WALL_Y, FLOOR_Z + GAP_H, FLOOR_Z + WALL_TOP)
    wl = mesh_obj('布景·背墙', V, F, c, m['wall'])
    wl.data.shade_flat()
    # 墙脚凹缝：退进 12 的炭灰条，上下接墙和地
    V, F = _box(-WALL_HALF, WALL_HALF, WALL_Y - WALL_T, WALL_Y - GAP_D, FLOOR_Z - 1.0, FLOOR_Z + GAP_H + 1.0)
    gp = mesh_obj('布景·墙脚凹缝', V, F, c, m['charcoal'])
    gp.data.shade_flat()
    for ob in (fl, wl, gp):
        ob['布景'] = True
    return fl, wl, gp


def world(scene):
    w = bpy.data.worlds.get(WORLD_NAME)
    if w is None:
        w = bpy.data.worlds.new(WORLD_NAME)
        w.use_nodes = True
        bg = w.node_tree.nodes['Background']
        bg.inputs['Color'].default_value = (*WORLD_COLOR, 1.0)
        bg.inputs['Strength'].default_value = WORLD_STRENGTH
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
    sc.unit_settings.system = 'METRIC'


def build(ctx):
    sc = bpy.data.scenes.get(ctx.key) or bpy.context.scene
    world(sc)
    scene_defaults(sc)
    sc['翻起侧'] = tip_side(ctx.pose)
    if ctx.key == 'flat':
        build_room(ctx, coll('布景·房间', ctx.static))
        print('[stage] 地面、背墙、墙脚凹缝、世界 建好')
