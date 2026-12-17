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
BEVEL = {'powder': 1.2, 'zinc': 0.5, 'steel': 0.4, 'alu': 0.8, 'housing': 1.5, 'motor': 0.8, 'rubber': 1.0, 'ply': 1.2}


def build_mechanism(pose, mats, parent, name='机构'):
    c = coll(name, parent)
    groups = defaultdict(list)
    for pt in pose['parts']:
        for pc in pt['pieces']:
            key = pc.get('m') or PART_DEFAULT.get(pt['id'], 'zinc')
            groups[key].append(pc)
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
