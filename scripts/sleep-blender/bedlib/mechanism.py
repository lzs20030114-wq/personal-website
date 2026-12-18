"""床架机构与床板：照 export.mjs 导出的凸块原样建（几何不改），按件号与块上的材料标记分材质，加小倒角。"""
from collections import defaultdict
from .common import coll, mesh_obj, merge_pieces, add_bevel, add_weighted_normals

# 件号 → 默认材料（块上没写 m 时）
PART_DEFAULT = {
    0: 'powder', 1: 'powder', 20: 'powder',  # 床架、托架、座板框：方钢管喷粉
    2: 'zinc', 5: 'zinc', 8: 'zinc', 10: 'zinc',  # 圆弧槽板：镀锌钢板
    3: 'steel', 4: 'steel',  # 推杆两端耳环
    6: 'steel', 7: 'zinc', 9: 'zinc', 11: 'zinc', 12: 'zinc', 13: 'zinc',
}
BEVEL = {'powder': 1.2, 'zinc': 0.5, 'zinc_dark': 0.5, 'steel': 0.4, 'alu': 0.8, 'housing': 1.5, 'motor': 0.8, 'rubber': 1.0, 'ply': 1.2}


# 看得见的地方换成暗色镀锌（只换材质，几何不动；2026-12-17 评审）：
# 床脚下面的调平螺杆与螺母（件 0 上标了 zinc 的块，站着就看得见，亮银读成办公桌五金）、
# 膝铰的铰页（件 12，在板面上，剖视里读成四道白光）、床尾滚轮和导轨（件 13，就在床尾那道深色缝里）。
DARK_PARTS = {12, 13}


def _zinc_dark(mats):
    """暗色镀锌（黑色钝化的镀锌钢，缎面）；材料表里没有这一项，第一次用时建"""
    if 'zinc_dark' not in mats:
        from .materials import metal
        mats['zinc_dark'] = metal('镀锌钢·暗色钝化', (0.085, 0.085, 0.09), 0.42, bump=0.03)
    return mats['zinc_dark']


def material_key(pt, pc):
    key = pc.get('m') or PART_DEFAULT.get(pt['id'], 'zinc')
    if key == 'zinc' and (pt['id'] in DARK_PARTS or pt['id'] == 0):
        return 'zinc_dark'
    return key


def build_mechanism(pose, mats, parent, name='机构'):
    c = coll(name, parent)
    _zinc_dark(mats)
    groups = defaultdict(list)
    for pt in pose['parts']:
        for pc in pt['pieces']:
            groups[material_key(pt, pc)].append(pc)
    obs = []
    for key, pcs in sorted(groups.items()):
        V, F = merge_pieces(pcs)
        ob = mesh_obj(f'{name}·{key}', V, F, c, mats[key], smooth_angle=32)
        if key in BEVEL:
            add_bevel(ob, BEVEL[key], segments=2, angle_deg=50)
        add_weighted_normals(ob)
        obs.append(ob)
    return c, obs


def build_boards(pose, mats, parent, name='床板'):
    c = coll(name, parent)
    obs = []
    for bd in pose['boards']:
        ob = mesh_obj(f'{name}·{bd["key"]}', bd['V'], bd['F'], c, mats['ply'], smooth_angle=30)
        add_bevel(ob, 1.5, segments=2, angle_deg=50)
        obs.append(ob)
    return c, obs
