#!/usr/bin/env python3
"""项目二作品集素材板（Claude Design 画布）的生成脚本。

用法：
  python3 scripts/portfolio-board/board.py stage <workdir>
      把素材转成 webp 放进 <workdir>/stage/<编号>.webp，写 <workdir>/manifest.json
      与 <workdir>/batches.json（每批 10 个，给 upload_asset 用）。
  python3 scripts/portfolio-board/board.py build <workdir>
      读 scripts/portfolio-board/uploads.json（编号 → 画布里的 /_blob/ 地址），
      写 <workdir>/root/project/canvas.json 与各画板的 .dc.html。

素材清单只有这一份（GROUPS）。加素材：在这里加一行，stage → 上传 → 把地址记进
uploads.json → build → 发布。颜色与字取自站上的设计系统（Portfolio）。
"""
import json
import math
import os
import re
import shutil
import sys

from PIL import Image

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__))
UPLOADS = os.path.join(HERE, 'uploads.json')

# ── 颜色：设计系统 Paper 主题（tokens.json 的 oklch 换成 hex） ──────────────

def oklch_hex(L, C, H):
    h = math.radians(H)
    a, b = C * math.cos(h), C * math.sin(h)
    l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s_ = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    r = 4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_
    g = -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_
    bl = -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_

    def enc(x):
        x = max(0.0, min(1.0, x))
        x = 12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055
        return round(x * 255)

    return '#%02x%02x%02x' % (enc(r), enc(g), enc(bl))


C = {
    'paper': oklch_hex(0.965, 0.01, 115),
    'surface': oklch_hex(0.955, 0.009, 118),
    'ink': oklch_hex(0.235, 0.025, 215),
    'ink_soft': oklch_hex(0.43, 0.013, 192),
    'graphite': oklch_hex(0.51, 0.014, 180),
    'hairline': oklch_hex(0.84, 0.01, 135),
    'p2': oklch_hex(0.42, 0.09, 282),  # project-ii（Paper）
}

# ── 素材清单 ────────────────────────────────────────────────────────────

DRAW = 'e47df643-dc40-4466-ae09-d64ee5e39a7e'  # 「Letting Agent 视觉语言 · 试画」画布


def f(title, path):
    return {'title': title, 'path': path}


def blob(title, blob_id, w, h, where):
    return {'title': title, 'blob': blob_id, 'w': w, 'h': h, 'where': where}


def seq(prefix, d, names):
    return [f(t, f'{d}/{n}') for n, t in names]


M = '项目二_单元建模'
DM = '项目二_决定性瞬间'
FR = 'public/work/letting-agent/frames'
LOG = 'public/log'

RULE_ROWS = [
    ('01', '单元的动作', 4, False), ('02', '猫的落脚处', 3, False), ('03', '人在行走 · 让路', 3, True),
    ('04', '人站着 · 台角', 3, True), ('05', '人站着 · 注视给一台', 3, True), ('06', '人坐着 · 桌子', 3, False),
    ('07', '人坐着 · 头顶', 2, True), ('08', '人坐着 · 只落猫的下一步，到相遇', 4, True),
]

GROUPS = [
    # ── A 效果图与渲染 ──
    dict(code='A1', row='A', cols=2, w=1800, title='猫咖效果图',
         meta='6 张 · 2026-11-08 · Blender Cycles · 1920 px',
         desc='Lab 2-15 的同一刻（12 人 3 猫 · 种子 14 · 第 158 秒）搬进 Blender 渲染。单元外皮、机构高度、家具、人和猫的位置来自仿真，房间、日光和三个手势是布景。写实的立体渲染，和 11-26 的出图原则（只出平面的图）是两种画法，进不进作品集还没定。源文件 项目二_单元建模/猫咖效果图.blend，说明在 项目二_单元建模.md §13。',
         subs=[(None, [
             f('H1 · 一点透视 · 窗前的沙发与猫', f'{M}/效果图/H1·一点透视·窗前的沙发与猫.png'),
             f('H2 · 两点透视 · 整间房', f'{M}/效果图/H2·两点透视·整间房.png'),
             f('H3 · 过肩 · 看有顶台里的黑猫', f'{M}/效果图/H3·过肩·看有顶台里的黑猫.png'),
             f('H4 · 轴测剖切 · 整间房', f'{M}/效果图/H4·轴测剖切·整间房.png'),
             f('H5 · 摸奶牛猫与拍照', f'{M}/效果图/H5·摸奶牛猫与拍照.png'),
             f('H6 · 逗窗边有顶台里的狸花', f'{M}/效果图/H6·逗窗边有顶台里的狸花.png'),
         ])]),
    dict(code='A2', row='A', cols=4, w=1800, title='图纸风研究稿',
         meta='13 张 · 2026-11-09 · 三种底子 × 四种图',
         desc='同一刻换画法：线稿、白模、平涂三种底子，各出透视、轴测剖切、平面、剖面。作者看后说线稿方向不要，留在这里作对照。说明在 项目二_单元建模.md §14。',
         subs=[(name, [
             f(f'{name} · 一点透视 · 窗前的沙发与猫', f'{M}/图纸风/{k}·H1·一点透视·窗前的沙发与猫.png'),
             f(f'{name} · 轴测剖切 · 整间房', f'{M}/图纸风/{k}·H4·轴测剖切·整间房.png'),
             f(f'{name} · 平面 · 剖切 1.9 m', f'{M}/图纸风/{k}·P1·平面·剖切 1.9 m.png'),
             f(f'{name} · 剖面 · 穿过 y = 1.24 那一排', f'{M}/图纸风/{k}·S1·剖面·穿过 y = 1.24 那一排.png'),
         ]) for k, name in (('line', '线稿'), ('clay', '白模'), ('flat', '平涂'))] + [
             ('对照表', [f('三种底子 × 四种图 对照表', f'{M}/图纸风/对照表.png')])]),
    dict(code='A3', row='A', cols=4, w=1800, title='单元机构渲染',
         meta='11 张 · 2026-10-29 / 10-30 · Blender · 1920 px',
         desc='一台单元的机构：天花机箱、伸缩吊杆、上下夹环、键。带子的形状由站上的引擎现算，机构的读法是建模假设，还等作者确认。另有三段视频（方台一个完整循环、四张键谱、平台到通道）在 项目二_单元建模/视频/，画布放不了视频，没有搬进来。说明在 项目二_单元建模.md §2–§12。',
         subs=[('A · 方台一个循环', [
             f('收起', f'{M}/渲染/A_收起.webp'), f('成形中', f'{M}/渲染/A_成形中.webp'),
             f('成形后', f'{M}/渲染/A_成形后.webp'), f('天花机箱剖切', f'{M}/渲染/A_天花机箱剖切.webp'),
             f('上夹环特写', f'{M}/渲染/A_上夹环特写.webp'), f('下夹环特写', f'{M}/渲染/A_下夹环特写.webp'),
             f('键特写', f'{M}/渲染/A_键特写.webp')]),
             ('B · 四张键谱，同一套机构', [f('四张键谱', f'{M}/渲染/B_四张键谱.webp')]),
             ('C · 同一条布换程序', [
                 f('平台', f'{M}/渲染/C_平台.webp'), f('通道', f'{M}/渲染/C_通道.webp'),
                 f('通道 · 画出全部键', f'{M}/渲染/C_通道_全部键.webp')])]),

    # ── B 试画定稿 ──
    dict(code='B1', row='B', cols=2, w=1800, title='试画第七轮 · G1 高调 + 新线',
         meta='6 张 · 2026-11-25 之后 · 现行画法',
         desc='七轮试画最后定下来的画法：黑白为主，明度用作者选的 G1 高调，颜色只给单元，外轮廓粗、单元里面的结构线细一档。画的是 12 人 3 猫 · 种子 3 · 第 132.5 秒。第六、七轮是另一个会话做的，出图代码不在仓库里，这几张是从试画画布搬过来的成图。',
         subs=[('定稿', [
             blob('G1 高调 · 整台淡橙 · 局部轴测', '7421b651d048a6b2a40b5f320623c3d0', 1888, 1062, '第七轮 · 一'),
             blob('G1 高调 · 整台淡橙 · 剖透视', 'e386535462c049ad5358350578e96154', 1888, 1062, '第七轮 · 一'),
             blob('G1 · 只给猫的台 · 局部轴测', '5758f02fe82916da42fcba44ac8560b5', 916, 515, '第七轮 · 一'),
             blob('G1 · 只给猫的台 · 剖透视', '1ae704eb71a90cf31f29ee6c1e1817b6', 916, 515, '第七轮 · 一')]),
             ('放大', [
                 blob('局部轴测放大 · 外轮廓粗，内部结构线细', '7f3984ff2ddc9d00f412128c6bac2519', None, None, '第七轮 · 〇'),
                 blob('剖透视放大 · 外皮连续，单元里面的线细一档', 'b03dd1765103b9bf8b16831bbb47e671', None, None, '第七轮 · 〇')])]),
    dict(code='B2', row='B', cols=4, w=1800, title='试画第六轮 · 明度与颜色的备选',
         meta='10 张 · 第六轮的线（改线宽之前）',
         desc='没选的几条明度曲线和颜色点法，排版时要换深浅可以回来对照：G2 中调、G3 低调、G4 黑白加一档中间调，以及淡蓝和不带色。线还是第六轮的，没有按第七轮重出。',
         subs=[('明度曲线', [
             blob('G2 中调 · 整台淡橙 · 局部轴测', 'ef5897849185ade3bc5397e9ba9d37c5', None, None, '第六轮 · 一'),
             blob('G2 中调 · 整台淡橙 · 剖透视', '37b55f0d36afc2c62bf7d673a99d8bdd', None, None, '第六轮 · 一'),
             blob('G3 低调 · 局部轴测', '161b7eca11df5ff321ff5b8897073875', None, None, '第六轮 · 一'),
             blob('G3 低调 · 剖透视', '59eb6b287fc4a86dd32b8b4060d51699', None, None, '第六轮 · 一'),
             blob('G4 黑、白、一档中间调 · 局部轴测', 'f2b446a2d62402b47fb3405d36b8730d', None, None, '第六轮 · 一'),
             blob('G4 黑、白、一档中间调 · 剖透视', '44e404f5a123b3a569b2a85a52592f6a', None, None, '第六轮 · 一')]),
             ('颜色', [
                 blob('G2 · 整台淡蓝 · 局部轴测', 'af0be8b03e89f7ca7b69911264420712', None, None, '第六轮 · 三'),
                 blob('G2 · 整台淡蓝 · 剖透视', '70ff1b3dbcde7e71499dcfd8df883d58', None, None, '第六轮 · 三'),
                 blob('G2 · 不带色 · 局部轴测', '9548243aa6ddbc952ce9e534b73b48d6', None, None, '第六轮 · 三'),
                 blob('G2 · 不带色 · 剖透视', '438aff18a582f79dd283b6df78153822', None, None, '第六轮 · 三')])]),
    dict(code='B3', row='B', cols=2, w=1800, title='人和猫的画法',
         meta='2 张 · 第三轮的人 · 第一轮的猫',
         desc='线稿人十六个姿态，按真人比例画（scripts/unit-blender/drawing/linefig.py 与 poses.py）。猫八种姿态，每行五种画法：铅笔狸花、铅笔奶牛、铅笔黑猫、线稿、黑剪影。',
         subs=[(None, [
             blob('线稿人 · 十六个姿态', '78430e9c93e62f930bf61a2f83cacbd7', None, None, '第三轮 · 一'),
             blob('猫 · 八种姿态 × 五种画法', '7c1050f5819d885eb43d4bf1cc617db3', None, None, '第一轮 · 二')])]),

    # ── C 规则图版 ──
    dict(code='C1', row='C', cols=1, w=1240, title='规则图版 · 整张',
         meta='1 张 · 2026-11-26 版 · 2400 × 8970 px',
         desc='规则文档第 4、5 节每条规则画成一行：感知、干预、作用。四章八行。版头的关系图和图例上有中文。',
         subs=[(None, [f('决定性瞬间 · 图版', f'{DM}/图版.png')])]),
    dict(code='C2', row='C', cols=4, w=1800, title='规则图版 · 带记号的单格',
         meta='25 张 · 2026-11-25 / 11-26',
         desc='每格是台架在那一秒的黑白线稿，上面加了记号：竖箭头是落下或收回，虚线框里的叉是不落，弧线和折线是猫或人的移动。单格上只有记号和数，没有成句的字。出图脚本 scripts/moments/。',
         subs=[(f'{no} · {name}', [f(f'{no}-{k} · {name}', f'{DM}/带记号/{no}-{k}.png') for k in range(1, n + 1)])
               for no, name, n, _ in RULE_ROWS]),
    dict(code='C3', row='C', cols=6, w=1800, title='规则图版 · 放大的平面图',
         meta='16 张 · 2026-11-26',
         desc='让路、台角、注视、头顶、引猫五行另配的平面图，按真实尺寸画：台面 0.69 m、人的身体 ⌀0.44 m。人是公共标识那种小人，猫是猫头。',
         subs=[(f'{no} · {name}', [f(f'{no}-{k} · 平面', f'{DM}/带记号/{no}-{k}-plan.png') for k in range(1, n + 1)])
               for no, name, n, plan in RULE_ROWS if plan]),
    dict(code='C4', row='C', cols=5, w=1800, title='规则图版 · 不带记号的线稿',
         meta='25 张 · 2026-11-23 起',
         desc='同一组时刻的干净线稿，画到天花板，没有记号和平面图。要重新标注或换裁切时从这一组起。',
         subs=[(f'{no} · {name}', [f(f'{no}-{k} · {name}', f'{DM}/panels/{no}-{k}.png') for k in range(1, n + 1)])
               for no, name, n, _ in RULE_ROWS]),

    # ── D 平面线稿 ──
    dict(code='D1', row='D', cols=2, w=1800, title='成形过程',
         meta='4 张 · 2026-11-26 · 另有 SVG',
         desc='一台单元从收在天花下到成台。起止尺寸现跑引擎，中间过程是按布长不变画的光滑示意。按出图原则画：平面、黑白为主，橙是键，绿是布里变成台面的那段。SVG 在 项目二_成形过程/，脚本 scripts/unit-forming/draft.mjs。',
         subs=[(None, [
             f('B · 键怎么把布折成台', '项目二_成形过程/forming-b-unrolled.png'),
             f('D · 六个时刻挂在天花线下', '项目二_成形过程/forming-d-timeline.png'),
             f('A · 八个时刻叠画', '项目二_成形过程/forming-a-strobe.png'),
             f('E · 十个时刻的平面与剖面', '项目二_成形过程/forming-e-sequence.png')])]),
    dict(code='D2', row='D', cols=4, w=1800, title='单元形态研究',
         meta='7 张 · 2026-11-16',
         desc='只看一台单元自己：二十条带各编一段程序能长成什么形。46 种形加两张组合格，每条带引擎现跑。说明在 项目二_单元形态研究.md。',
         subs=[(None, [
             f('词汇 · 一条带能编什么', '项目二_单元形态研究/unit-vocab.png'),
             f('轮廓', '项目二_单元形态研究/unit-outline.png'),
             f('剖面', '项目二_单元形态研究/unit-section.png'),
             f('缺口与高低', '项目二_单元形态研究/unit-gap-height.png'),
             f('组合', '项目二_单元形态研究/unit-mix.png'),
             f('组合格 · 轮廓 × 高低', '项目二_单元形态研究/unit-matrix-outline-height.png'),
             f('组合格 · 剖面 × 取舍', '项目二_单元形态研究/unit-matrix-section-select.png')])]),
    dict(code='D3', row='D', cols=3, w=1800, title='空间形态研究',
         meta='3 张 · 2026-11-16 · 另有 SVG',
         desc='不涉及人猫行为，只看一间 8 × 8 的房里单元能排成什么空间：一台单元的四种状态与竖向尺寸，二十二种排法。说明在 项目二_空间形态研究.md。',
         subs=[(None, [
             f('一台单元的四种状态与竖向尺寸', '项目二_空间形态研究/space-unit.png'),
             f('二十二种排法 · 一', '项目二_空间形态研究/space-types-1.png'),
             f('二十二种排法 · 二', '项目二_空间形态研究/space-types-2.png')])]),
    dict(code='D4', row='D', cols=3, w=1800, title='形态怎么用进房间',
         meta='5 张 · 2026-10-29 至 11-16',
         desc='2-15 单元形态方案的三张线稿（同一条布能成的截面、放进房间、按用途定形），和形态与组合的连接两张（一台落下时替谁做什么）。',
         subs=[('项目二_2-15单元形态方案', [
             f('同一条布能成的截面', '项目二_2-15单元形态方案/form-sections.png'),
             f('放进 2-15 的房间', '项目二_2-15单元形态方案/form-room.png'),
             f('按用途定形', '项目二_2-15单元形态方案/form-uses.png')]),
             ('项目二_形态与组合的连接', [
                 f('引猫的几回 · 每一步落哪台', '项目二_形态与组合的连接/guide-episodes.png'),
                 f('一间房的平面 · 每台替谁做什么', '项目二_形态与组合的连接/room-floor.png')])]),
    dict(code='D5', row='D', cols=3, w=1800, title='感知层',
         meta='5 张 · 2026-11-18 / 11-19',
         desc='空间凭什么知道人和猫在哪：方案 A 是四个上角的摄像头加称重和座位压力，方案 B 是量到四个固定点的距离。传感器误差全是建模假设。说明在 项目二_感知层.md。',
         subs=[('线稿', [
             f('方案 A 与方案 B 的原理', '项目二_感知层/explain-a-b.png'),
             f('摄像头布置的覆盖率', '项目二_感知层/camera-coverage.png')]),
             ('Lab 2-17 截图', [
                 f('方案 A · 普通摄像头', '项目二_感知层/lab-2-17-a.png'),
                 f('方案 A · 深度相机', '项目二_感知层/lab-2-17-depth.png'),
                 f('方案 B · 量距离', '项目二_感知层/lab-2-17-b.png')])]),

    # ── E 台架截图 ──
    dict(code='E1', row='E', cols=6, w=1800, title='案例页分镜',
         meta='31 张 · 2026-10-28 至 11-09 · 站上在用',
         desc='案例页「单元的构成与运动」一节的分镜，同一台台架在几个时刻的截图，深色底。读数和每格说明在 src/lib/site/case-frames.ts，重截用 scripts/case-frames/capture.mjs。',
         subs=[
             ('Lab 2-1 · 四张键谱成形', seq('', f'{FR}/strip-forming', [
                 ('s0000.webp', '步 0 · 芯开始收缩'), ('s0200.webp', '步 201 · 富余往外鼓'),
                 ('s0400.webp', '步 401 · 各自拉成自己的形'), ('s0700.webp', '步 700 · 袋和阶梯方箱扣上'),
                 ('s0800.webp', '步 801 · 蘑菇挑台和直挑台扣上'), ('s1500.webp', '步 1500 · 芯停住')])),
             ('Lab 2-4 · 目录渐变 / 裂成两片台', [f('渐变 · 步 1500 · 终态', f'{FR}/series-gradient/s1500.webp')] + seq('', f'{FR}/series-split', [
                 ('s0200.webp', '捏分 · 步 200'), ('s0400.webp', '捏分 · 步 400'), ('s0500.webp', '捏分 · 步 500'),
                 ('s0600.webp', '捏分 · 步 600'), ('s0700.webp', '捏分 · 步 700'), ('s1500.webp', '捏分 · 步 1500 · 终态')])),
             ('Lab 2-5 · 一圈平台成形', seq('', f'{FR}/ring-forming', [
                 ('s0000.webp', '步 0 · 一圈直垂的带'), ('s0300.webp', '步 300 · 富余鼓成一圈褶'),
                 ('s0450.webp', '步 451 · 褶往外伸'), ('s0550.webp', '步 550 · 伸到最远'),
                 ('s0650.webp', '步 650 · 键扣上'), ('s1500.webp', '步 1500 · 一圈平台')])),
             ('Lab 2-7 · 由圆到方', seq('', f'{FR}/round-to-square', [
                 ('o1.webp', '圆'), ('o2.webp', '微方'), ('o3.webp', '半方'), ('o4.webp', '近方'), ('o5.webp', '方')])),
             ('Lab 2-15 · 茶几落下、成形、收回 / 正视剖面', seq('', f'{FR}/room-cycle', [
                 ('t008_75.webp', '0:08.8 · 两人走到沙发前'), ('t009_20.webp', '0:09.2 · 坐下，面前那台落下'),
                 ('t009_65.webp', '0:09.7 · 落到茶几高度'), ('t010_25.webp', '0:10.3 · 茶几成形'),
                 ('t1220_85.webp', '20:20.9 · 起身，桌子往上收'), ('t1222_65.webp', '20:22.7 · 收回天花板下')]) + [
                 f('1:40 · 正视剖面 · 茶几与猫的台', f'{FR}/two-uses/t100-front.webp')]),
         ]),
    dict(code='E2', row='E', cols=4, w=1800, title='首页封面与实验缩略图',
         meta='16 张 · 站上在用',
         desc='首页项目二卡片的封面（Lab 2-15 定帧）和首屏方块场里十五台实验的缩略图，深色底。',
         subs=[('封面', [f('首页封面 · Lab 2-15 定帧', 'public/home/cover-letting-agent.webp')]),
               ('实验缩略图', [f(f'Lab 2-{i} · {n}', f'public/home/field/lab2-{i}.webp') for i, n in enumerate([
                   '二维皮肤单元', '立体带', '双结构带', '序列', '圆筒环', '单元内的多层台', '方形环', '环阵列场地',
                   '单元关系', '一个人走过', '几个人在场', '一只猫在场', '单元组合', '人猫同台', '立体演示'], 1)])]),
    dict(code='E3', row='E', cols=4, w=1800, title='工作日志里的图',
         meta='24 张 · 2026-09-03 至 10-30 · 日志页在用',
         desc='挂在工作日志条目上的线稿和台架截图，都是较早的阶段：单元关系、激活平面（痕迹那一版，后来在对照里输给固定层架）、朝向与身体。其中「相切的织物网」那种跨单元的蒙皮 10-25 已删。',
         subs=[
             ('09-03 · 单元关系（Lab 2-9）', [
                 f('线稿 · 单元定义', f'{LOG}/2026-09-03-unit-cluster-unit.webp'),
                 f('线稿 · 关系维度', f'{LOG}/2026-09-03-unit-cluster-dimensions.webp'),
                 f('线稿 · 2、3、4、9 个单元 × 五种关系', f'{LOG}/2026-09-03-unit-cluster-matrix.webp'),
                 f('台架 · 一对 · 交叠错层', f'{LOG}/2026-09-03-unit-cluster-pair-interleaved.webp'),
                 f('台架 · 九宫 · 错相中段', f'{LOG}/2026-09-03-unit-cluster-nine-staggered.webp'),
                 f('台架 · 相切的织物网（已删）', f'{LOG}/2026-09-03-unit-cluster-touch-web.webp')]),
             ('09-04 · 一个人走过 / 几个人在场（Lab 2-10、2-11）', [
                 f('线稿 · 密度与单元大小', f'{LOG}/2026-09-04-walk-plan-densities.webp'),
                 f('线稿 · 五种行为 × 三种密度', f'{LOG}/2026-09-04-walk-plan-matrix.webp'),
                 f('线稿 · 影响半径扫描', f'{LOG}/2026-09-04-walk-plan-reach.webp'),
                 f('线稿 · 驻留五时刻', f'{LOG}/2026-09-04-walk-plan-hysteresis.webp'),
                 f('台架 · 站定成形', f'{LOG}/2026-09-04-live-bench-formed.webp'),
                 f('台架 · 人走后收回', f'{LOG}/2026-09-04-live-bench-withdrawn.webp'),
                 f('台架 · 五个人在场', f'{LOG}/2026-09-04-live-bench-crowd.webp')]),
             ('09-05 · 人有朝向、有身体', [
                 f('线稿 · attention-body', f'{LOG}/2026-09-05-attention-body.webp'),
                 f('线稿 · attention-walk', f'{LOG}/2026-09-05-attention-walk.webp'),
                 f('线稿 · attention-dwell', f'{LOG}/2026-09-05-attention-dwell.webp'),
                 f('线稿 · attention-shape', f'{LOG}/2026-09-05-attention-shape.webp'),
                 f('台架 · bench-gaze', f'{LOG}/2026-09-05-bench-gaze.webp'),
                 f('台架 · bench-fill', f'{LOG}/2026-09-05-bench-fill.webp')]),
             ('09-28 至 10-30', [
                 f('09-28 · 日志原图 · process', f'{LOG}/space-20260928-original-process.png'),
                 f('09-28 · 日志原图 · terminal', f'{LOG}/space-20260928-original-terminal.png'),
                 f('10-29 · Blender · 方台成形后', f'{LOG}/2026-10-29-unit-blender-formed.webp'),
                 f('10-29 · Blender · 通道的跨腔键', f'{LOG}/2026-10-29-unit-blender-channel-bonds.webp'),
                 f('10-30 · Lab 2-15 侧视 · 两种用法', f'{LOG}/2026-10-30-room-two-uses-side.webp')]),
         ]),
]

ROWS = [
    ('A', 'A · 效果图与渲染（Blender）'),
    ('B', 'B · 试画定稿：黑白为主的画法'),
    ('C', 'C · 规则图版：决定性瞬间'),
    ('D', 'D · 平面线稿：成形 · 形态 · 空间 · 感知'),
    ('E', 'E · 台架截图：案例页、首页、日志'),
]

STICKY = (
    '这块板只收素材，不排版。\n\n'
    '每张图左下角有编号（如 A1-03），排版时说编号就行。编号下面一行是它在仓库里的路径和像素尺寸，'
    'B 行是从「试画」画布搬来的，写的是它在那块画布的哪一页。\n\n'
    '没搬进来的：三段单元视频和两个 .blend（画布放不了）；试画前五轮和没选的配色；'
    '别人的图（「作品集图版参考」「视觉语言素材」两块画布，只作参考）。\n\n'
    '要加素材：改 scripts/portfolio-board/board.py 里的清单，重新生成。'
)


def items():
    for g in GROUPS:
        n = 0
        for label, its in g['subs']:
            for it in its:
                n += 1
                it['code'] = f"{g['code']}-{n:02d}"
                yield g, it


# ── stage ───────────────────────────────────────────────────────────────

def stage(work):
    sd = os.path.join(work, 'stage')
    os.makedirs(sd, exist_ok=True)
    man, files = {}, []
    for g, it in items():
        if 'blob' in it:
            man[it['code']] = {'blob': it['blob']}
            continue
        src = os.path.join(REPO, it['path'])
        im = Image.open(src)
        w, h = im.size
        ext = os.path.splitext(src)[1].lower()
        dst = os.path.join(sd, it['code'] + '.webp')
        if not os.path.exists(dst):
            if ext == '.webp':
                shutil.copyfile(src, dst)
            else:
                photo = '/效果图/' in it['path'] or '/图纸风/' in it['path']
                rgb = im.convert('RGB')
                if photo:
                    rgb.save(dst, 'WEBP', quality=92, method=6)
                else:
                    rgb.save(dst, 'WEBP', lossless=True, quality=80, method=4)
        man[it['code']] = {'file': dst, 'w': w, 'h': h, 'bytes': os.path.getsize(dst)}
        files.append({'name': it['code'] + '.webp', 'path': dst})
    json.dump(man, open(os.path.join(work, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)
    batches = [files[i:i + 10] for i in range(0, len(files), 10)]
    json.dump(batches, open(os.path.join(work, 'batches.json'), 'w'), ensure_ascii=False)
    tot = sum(m.get('bytes', 0) for m in man.values())
    print(f'{len(files)} 个文件 · {tot / 1e6:.1f} MB · {len(batches)} 批；另有 {len(man) - len(files)} 张从试画画布搬')


# ── build ───────────────────────────────────────────────────────────────

PAD, GAP = 56, 24
MONO = "'JetBrains Mono', ui-monospace, monospace"
SANS = "'Archivo', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif"


def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')


def text_w(s, px, mono=False):
    w = 0.0
    for ch in s:
        if ord(ch) > 0x2e7f:
            w += px
        elif mono:
            w += px * 0.6
        else:
            w += px * (0.3 if ch in ' .,·' else 0.56)
    return w


def lines(s, px, width, mono=False):
    return max(1, math.ceil(text_w(s, px, mono) * 1.08 / width))


def board_html(g, man, up):
    W, cols = g['w'], g['cols']
    inner = W - 2 * PAD
    cw = (inner - GAP * (cols - 1)) / cols
    out, y = [], PAD

    # 题头
    desc_w = inner - 620 - 56
    dl = lines(g['desc'], 15, desc_w)
    head_h = max(18 + 10 + 50 + 12 + 18, dl * 26) + 22 + 20
    out.append(
        f'<div style="display: grid; grid-template-columns: 620px minmax(0, 1fr); column-gap: 56px; align-items: end; '
        f'border-top: 2px solid {C["ink"]}; border-bottom: 1px solid {C["hairline"]}; padding: 20px 0 22px">'
        f'<div style="display: flex; flex-direction: column; gap: 10px">'
        f'<div style="font-family: {MONO}; font-size: 12px; line-height: 18px; color: {C["graphite"]}">'
        f'Letting Agent · 素材 · <span style="color: {C["p2"]}">{g["code"]}</span></div>'
        f'<h1 style="margin: 0; font-size: 42px; line-height: 50px; font-weight: 600; letter-spacing: -0.02em">{esc(g["title"])}</h1>'
        f'<div style="font-family: {MONO}; font-size: 12px; line-height: 18px; color: {C["graphite"]}">{esc(g["meta"])}</div>'
        f'</div>'
        f'<p style="margin: 0; font-size: 15px; line-height: 26px; color: {C["ink_soft"]}">{esc(g["desc"])}</p>'
        f'</div>')
    y += head_h + 28

    for label, its in g['subs']:
        if label:
            out.append(
                f'<div style="font-family: {MONO}; font-size: 12px; line-height: 18px; color: {C["ink"]}; '
                f'padding-top: 4px">{esc(label)}</div>')
            y += 22 + 28
        cells, row_h = [], []
        for i, it in enumerate(its):
            m = man[it['code']]
            url = up[it['code']]['url']
            iw, ih = up[it['code']].get('w') or m.get('w') or it.get('w'), up[it['code']].get('h') or m.get('h') or it.get('h')
            dh = round(cw * ih / iw)
            sub = f"{it['path']} · {iw} × {ih}" if 'path' in it else f"试画画布 · {it['where']}"
            tl = lines(it['code'] + '  ' + it['title'], 14, cw)
            sl = lines(sub, 11, cw, mono=True)
            ch = dh + 12 + tl * 20 + 4 + sl * 17
            if i % cols == 0:
                row_h.append(0)
            row_h[-1] = max(row_h[-1], ch)
            dark = it.get('path', '').startswith(('public/work', 'public/home'))
            cells.append(
                f'<div style="display: flex; flex-direction: column; gap: 12px; min-width: 0">'
                f'<img src="{url}" alt="{esc(it["title"])}" style="display: block; width: 100%; height: {dh}px; object-fit: contain; '
                f'background: {"#10181c" if dark else "#ffffff"}; outline: 1px solid {C["hairline"]}">'
                f'<div style="display: flex; flex-direction: column; gap: 4px">'
                f'<div style="font-size: 14px; line-height: 20px; font-weight: 600">'
                f'<span style="font-family: {MONO}; font-size: 12px; font-weight: 500; color: {C["p2"]}; margin-right: 8px">{it["code"]}</span>'
                f'{esc(it["title"])}</div>'
                f'<div style="font-family: {MONO}; font-size: 11px; line-height: 17px; color: {C["graphite"]}; overflow-wrap: anywhere">{esc(sub)}</div>'
                f'</div></div>')
        out.append(
            f'<div style="display: grid; grid-template-columns: repeat({cols}, minmax(0, 1fr)); gap: 32px {GAP}px; '
            f'align-items: start">{"".join(cells)}</div>')
        y += sum(row_h) + 32 * (len(row_h) - 1) + 28
    H = int(y + PAD)
    html = f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>{esc(g["code"])} {esc(g["title"])}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..700&amp;family=JetBrains+Mono:wght@400;500&amp;family=Noto+Sans+SC:wght@400;500;700&amp;display=swap">
<style>
body{{margin:0}}
</style>
</helmet>
<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: {PAD}px; background: {C["paper"]}; color: {C["ink"]}; font-family: {SANS}; display: flex; flex-direction: column; gap: 28px">
{chr(10).join(out)}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{W},"height":{H}}}}}'>
class Component extends DCLogic {{
  renderVals() {{
    return {{}};
  }}
}}
</script>
</body>
</html>
'''
    return html, H


def build(work):
    man = json.load(open(os.path.join(work, 'manifest.json')))
    up = json.load(open(UPLOADS))
    root = os.path.join(work, 'root', 'project')
    os.makedirs(root, exist_ok=True)
    list(items())
    boards, order, notes = {}, [], {}
    y = 0
    for rk, rname in ROWS:
        x, hmax = 0, 0
        for g in [g for g in GROUPS if g['row'] == rk]:
            html, H = board_html(g, man, up)
            name = f"{g['code']}.dc.html" if g['code'] != 'A1' else 'Main.dc.html'
            open(os.path.join(root, name), 'w').write(html)
            boards[name] = {'x': x, 'y': y, 'w': g['w'], 'h': H, 'title': f"{g['code']} · {g['title']}", 'page': 'assets'}
            order.append(name)
            x += g['w'] + 80
            hmax = max(hmax, H)
        notes['t' + rk] = {'kind': 'title1', 'x': 0, 'y': y - 300, 'text': rname, 'maxW': x - 80, 'page': 'assets'}
        y += hmax + 120 + 320
    notes['howto'] = {'x': -620, 'y': 0, 'w': 500, 'text': STICKY, 'fill': 'gray', 'size': 22, 'page': 'assets'}
    canvas = {
        'v': 3,
        'createdOnFiles': {'v': 1, 'at': '2026-12-07T08:30:00Z'},
        'title': 'Letting Agent · 作品集素材板',
        'launch': {'view': 'canvas', 'page': 'assets'},
        'pages': [{'id': 'assets', 'name': '素材'}],
        'boards': boards,
        'order': order,
        'notes': notes,
        'designSystems': [{
            'title': 'Portfolio', 'namespace': 'portfolio',
            'artifact': 'https://claude.ai/artifact/1vSoTFWC3EQZfYYbrqzd4J',
            'version': '1793077829-46b9', 'copiedAt': '2026-12-07T08:30:00Z'}],
    }
    json.dump(canvas, open(os.path.join(root, 'canvas.json'), 'w'), ensure_ascii=False, indent=1)
    for k, b in boards.items():
        print(f"{k:16s} {b['w']} × {b['h']}  @ {b['x']},{b['y']}  {os.path.getsize(os.path.join(root, k)) / 1024:.0f} KB")


if __name__ == '__main__':
    cmd, work = sys.argv[1], os.path.abspath(sys.argv[2])
    {'stage': stage, 'build': build}[cmd](work)
