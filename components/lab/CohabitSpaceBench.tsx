'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBenchLang, useLabText } from './LabLanguage';
import { LabControlLabel } from './LabControlLabel';
import { attachLabCamera } from './labCameraInput';
import { LabPause, LabReadout, LabViewDock, useLabReadoutSlot } from './LabCtl';
import { RuleReadout } from './RuleReadout';
import { planFromHash } from './planHash';
import { useBenchLoop } from './useBenchLoop';
import { DARK_A, DARK_B, LITE_A, LITE_B, MEM_DARK, MEM_LITE, RAIL_DARK, RAIL_LITE, ROOM_DARK, ROOM_LITE } from './SkinSolidBench';
import { COATS, OUTFITS, catColor, coatOf, dealLooks, outfitOf, personColor } from './figurePalette';
import { FlatRenderer, bakeIndexed, type MeshPlace } from '../../src/lib/linkage/gl3d';
import { SOLID, type SolidTopology } from '../../src/lib/space/skin-solid';
import { MECH } from '../../src/lib/space/unit-mechanism';
import type { RingUnitDef } from '../../src/lib/space/skin-ring';
import { OrbitCamera } from '../../src/lib/linkage/camera3d';
import type { Vec3 } from '../../src/lib/linkage/solver3d';
import { COHABIT_BAKE_URL, unpackTrajectories } from '../../src/lib/space/cohabit-bake-format';
import { fetchMeshBuffer, forgetMeshBuffer } from '../../src/lib/linkage/mesh-fetch';
import { STILL_SCENES, VIGNETTES, VignetteSim, vignetteLayout, vignetteScript, type SpaceSimLike, type VignetteKey } from '../../src/lib/space/cohabit-vignette';
import { DESIGN, SOURCES, formText, roleName, type Source, type UnitDesign } from '../../src/lib/space/cohabit-design';
import { logicalToCss, projectLogical } from '../../src/lib/linkage/machine-behavior';
import { ruleReadout, unitReasons, type RuleHit, type RuleRow } from '../../src/lib/space/cohabit-reasons';
import { ReadoutFeed, ReadoutLabels, ReadoutTracker, feedText, readoutSnapshot, unitMarks, type FeedText, type ReadoutSnap } from '../../src/lib/space/cohabit-readout';
import { COHABIT, CohabitSim, SPACE_MODES, bandAngle, type EventKind, type SpaceMode } from '../../src/lib/space/cohabit';
import { FIGURE, RING_GRID_AXON, ROOM, ringGridViewMatrix, type RingGridView } from '../../src/lib/space/skin-grid';
import { CAT, CAT_HEAD_YAW_MAX, clampHeadYaw, catRig, humanRig, strideOf, styleKey, type Rig as BodyRig, type Tone } from '../../src/lib/space/figure';
import {
  COHABIT_PIVOT,
  FRAMES,
  SHELTER,
  DUAL_RISE,
  shelterBands,
  UNIT_DUAL_DEFS,
  UNIT_DUAL_OPTS,
  bakedGet,
  bakedKey,
  bakedPut,
  type BakeJob,
  type BakeOpts,
  type BakeReply,
  SCENE,
  STEADY,
  standardSceneSim,
  STOWED_STRIDE,
  TABLE_MOVE,
  TABLE_TOP,
  UNITS_PER_M,
  UNIT_ORDER,
  UNIT_TIERS,
  TrajectoryBaker,
  UnitBaker,
  bakeBand,
  bakeMembrane,
  bakeUnit,
  bakeUnitSkin,
  bandCursors,
  bandPaths,
  bandTopology,
  boxesMesh,
  catPlacement,
  cohabitCamScale,
  decimateTrajectory,
  figureYaw,
  furnitureBoxes,
  membraneJoins,
  shellJoins,
  pickUnitBands,
  bandTop,
  DOOR_EPS,
  bakeBandKeys,
  bakeHanger,
  bakeShellCover,
  bakeShellGore,
  bakeUnitKeys,
  bakeUnitMech,
  bakeUnitShell,
  liftTrajectory,
  SHELL_END_LOW,
  platesMesh,
  platformBand,
  platformSide,
  postsMesh,
  resetBandCursors,
  rigFor,
  rigYForTop,
  roomMesh,
  seatSpecOf,
  tableTopFor,
  unitDrop,
  unitFootY,
  unitTopY,
  type BandPaths,
  type BandTrajectory,
  type Rig,
} from '../../src/lib/space/cohabit-solid';

/**
 * Lab 2-15 · 人猫同台的立体演示（2026-10-21 立项）。
 *
 * **不解新物理**：驱动它的是 Lab 2-14 那套仿真（`CohabitSim`，与案例页对照图同一份配置——
 * 「走 · 站 · 坐」规则 · 8×8 · 只收挡路的带 · 访客有身体结伴 · 猫能下地 · 猫按 Mertens & Turner 1988 标定），
 * 画的是 Lab 2-8 那间房里的 64 个单元。**单元是方形的**（作者 2026-10-25：「圆形只做过程推演，方形才是拿来具体使用的」）：
 * 每台 = Lab 2-7 方形环平档的面 / 边 / 角三档，按格距等比缩小，再放大到「方形的内切圆 = 原来的圆台」；平面模型按方形
 * 每条带的长度判墙与开门（`unit: 'square'`）。带子的形状取自三条引擎预烘的关键帧（每档一条：正向协议 + 松键回程），
 * 每条带按所在单元的成形程度与这条带收回了几成取它那一档的帧（`pickUnitBands`，src/lib/space/cohabit-solid.ts 头注有这笔账）。
 * 人与猫是方块风的比例参考（figure.ts，配色 figurePalette.ts）：人有走 / 站 / 坐（按座面解出来、看猫时前倾）与转头、
 * 每人一件不同颜色的上衣，猫在台上顺着内切圆那一圈绕着立杆待。
 *
 * **两段触发（2026-10-23 作者纠偏）**：非触发的单元收在天花下（整束布贴着天花方板缩成一团），触发才沿立杆
 * 落到工位、再压缩成形——程度 < `HOIST.dropAt` 是升降段（整束布的高度与长度一起插值），之上是成形段。
 * 挡路的带各自收回（2026-10-30 起）：走引擎的收直回程、平贴在芯上，多出来的布卷进上夹环——一台单元的二十条带始终上接
 * 同一个夹环、下接同一个钉住端（此前借了整台升降的帧，收回的带压成一小团漂在半空）。立杆也随单元伸缩：
 * 下端跟着布束底走，收起时只剩天花下一小截（作者「中间这根棍子也得缩上去」）；天花方板仍是静件。
 *
 * 画法上两件为了帧率：静止态（收起 / 直带子 / 成形）的单元整台烘成一份静态网格、按单元摆（gl3d.drawMeshAt），
 * 只有正在升降、成形、收回、开门的带子才逐条摆；房间、立杆、天花方板、家具都是烘一次的静件。收在天花下的那一团
 * 用抽稀的轨迹（看不出细节，64 台全按满分辨率画要两百多万个三角形）。
 * 带与带之间的膜（2026-10-25 随方形单元补上，没有它方台俯视是一把放射状的窄带）：静止态整台烘一份；过渡中的单元逐对摆，
 * 两侧帧相同的取缓存、不同的现烘。半透明，在实体之后从远到近画。
 *
 * **蒙皮（2026-10-30，作者「蒙皮和这个绿色的布只是设计阶段的临时状态……设计一个真正的蒙皮在上面作为单元的外表面，可以开可以关」）**：
 * 一层连续、不透明的外皮把整台包住（cohabit-solid `SHELL`：每条带一片盖片 + 相邻两条带之间一片接缝片，两头塞进上下夹环），
 * 默认开。开着时：静止态的单元只画外皮（带子、键、带间的膜都在皮里面，不画）；有带子在让路的单元，门那里接缝片张开，
 * 带子与键照画，从门口看得见里面。关掉 = 回到结构视图（带子 + 键 + 半透明的膜）。
 *
 * **按用途定形（2026-11-28 改）**：当桌子的那台按家具定高；落在坐着的人身边 1.5 m 内的台成有顶的一台（338 节布全部铺出去成
 * 上下两块方台，上台只盖半圈，下台 0.90 m 给猫，敞开那半圈朝那个人，猫坐进有顶那半边看他）；别处的台只成平台
 * （cohabit-solid `unitFormPlan`，平面模型用同一个判断记在 `CohabitSim.roofed`）。两组轨迹（平台三档、两层六条，
 * 都带让路回程与键）在后台线程里烘（cohabit-bake.worker.ts），两层那组烘完之前全照平台落。抽签用仿真的种子，不动仿真的随机数，
 * 平面模型逐位不变。两层的单元逐条摆（不进整台网格），上夹环、芯、吊杆、键、外皮都按它自己那组轨迹（`orders[u]`）取。
 *
 * 案例页主图与主页预览用同一台（`controls={false}`）：没有控制条，拖拽旋转照常。
 */
const VIEWS = [
  { key: 'axon', label: '轴测' },
  { key: 'front', label: '正' },
  { key: 'side', label: '侧' },
  { key: 'top', label: '顶' },
] as const;
type ViewKey = (typeof VIEWS)[number]['key'];

/**
 * 机构件的颜色（2026-10-30 网页模型细化，件与读法照 项目二_单元建模.md §2）：夹圈与吊杆 = 拉丝铝（浅），辐条、中心套、芯 = 深灰阳极，
 * 键座与撑杆外套 = 石墨，扣上的内杆 = 橙（与台架的键线同色同义）
 */
const ALU_DARK: [number, number, number] = [0.3, 0.32, 0.34];
const ALU_LITE: [number, number, number] = [0.8, 0.82, 0.84];
const MECH_DARK: [number, number, number] = [0.06, 0.065, 0.07];
const MECH_LITE: [number, number, number] = [0.3, 0.32, 0.34];
const PAD_DARK: [number, number, number] = [0.04, 0.045, 0.05];
const PAD_LITE: [number, number, number] = [0.2, 0.21, 0.23];
const ROD_DARK: [number, number, number] = [0.4, 0.16, 0.07];
const ROD_LITE: [number, number, number] = [0.95, 0.5, 0.28];
/**
 * 蒙皮的颜色（作者「要有高科技感，也不要特别抢眼」→ 看过钛灰后「暖色吧还是」）：低饱和的暖灰（偏香槟的哑光金属）。
 * 冷色先试过四档（石墨与房间混成一片、珍珠白最抢眼、带青的深潭色与「颜色只表示项目」混，取了钛灰），暖色再试四档：
 * 香槟、暖灰、古铜、砂岩——古铜与香槟饱和度一高就读成木头或纸板，砂岩最亮最抢眼；取暖灰往香槟挪一点。
 * 比夹环的拉丝铝暖、亮度相近（夹环靠冷暖分开），比房间亮得多（单元从暗背景里读得出形），比家具浅一档。
 * 接缝片比盖片暗约一成，一圈二十道细缝读成分片的外壳，不另画线
 */
export const SHELL_DARK: [number, number, number] = [0.185, 0.17, 0.15];
export const SHELL_LITE: [number, number, number] = [0.74, 0.695, 0.625];
export const SEAM_DARK: [number, number, number] = [0.167, 0.153, 0.135];
export const SEAM_LITE: [number, number, number] = [0.666, 0.626, 0.563];
const FURN_DARK: [number, number, number] = [0.16, 0.15, 0.13];
const FURN_LITE: [number, number, number] = [0.52, 0.48, 0.42];
/** 事件连线（与平面台架同一套配色：绿 共视 / 紫 共温 / 莲粉 共触 / 墨 交接） */
const LINK_COLOR: Record<EventKind, [number, number, number]> = {
  gaze: [0.42, 0.76, 0.58],
  warmth: [0.62, 0.5, 0.86],
  touch: [0.9, 0.5, 0.6],
  pass: [0.75, 0.78, 0.76],
};
/** 仿真单帧封顶（与 Lab 2-14 台架同）：切后台回来不炸 */
const MAX_SIM_DT = 0.05;
/** 时间倍速（2026-10-27 作者「立体模拟也加上时间倍数，比如 8 倍、10 倍、20 倍」）：每帧的仿真时长 = 实际帧长（封顶 MAX_SIM_DT）× 倍速，
 *  按 MAX_SIM_DT 一段一段推（×1 时就是原来那一次调用，逐位不变）。
 *  2026-11-08 加 ×40 / ×60（作者「加更高的时间倍数档」：访客一坐 10–30 分钟，×20 下坐一回也要 30–90 s）。
 *  实测 6 人 4 猫每仿真秒约 5.5 ms ⇒ ×60 时每秒真实时间约 0.33 s 的 CPU */
const TIME_SCALES = [1, 8, 10, 20, 40, 60] as const;
/** 小样一段 26–68 s。2026-11-10 作者「给每一个小样的时间加速倍数都提高」：档位 ×1 / ×2 / ×4 → ×1 … ×16，
 *  开场默认 ×4（一段 7–17 s 演完）。脚本按时间取值、与步长无关，快了只是少画几帧 */
const VIG_TIME_SCALES = [1, 2, 4, 8, 16] as const;
const VIG_TIME_DEF = 4;
const VIG_COPY = {
  zh: {
    title: '小样 · 2×2 / 3×3',
    sub: (name: string, n: number, side: number) => `${name} · ${n}×${n} · 场地 ${side.toFixed(2)} m 见方 · 与实验 2-15 同一种方台、同一个格距`,
    hint: '拖拽旋转 · 按脚本演，不跑仿真：人和猫在哪、哪一台什么时候落是写好的；每台成什么形由对应函数按之前的研究给出 · 设计提案，不是研究结果',
    baking: (p: number) => `算带子轨迹 ${Math.round(p * 100)}%（平台与两层两组）`,
    clock: (t: number, d: number) => `${Math.floor(t)} / ${d} s`,
    pick: '小样',
    aria: '从实验 2-15 那间房里取 2×2 或 3×3 的一小块，同一种方台按脚本落下成形，演一个人与猫的小场景',
    legend: '每台在这件事里做什么、成什么形、用上了之前哪几台研究（形由对应函数给，与 2-15 以后要接的是同一个）',
    every: (s: string) => `每一台都用：${s}`,
  },
  en: {
    title: 'Small studies · 2×2 / 3×3',
    sub: (name: string, n: number, side: number) => `${name} · ${n}×${n} · ${side.toFixed(2)} m square · the Lab 2-15 square unit at the same spacing`,
    hint: 'Drag to orbit · scripted, not simulated: where the visitor and cats go and when each unit descends are written in advance; each unit’s shape is worked out from the earlier labs by one function · a design proposal, not a research result',
    baking: (p: number) => `baking band trajectories ${Math.round(p * 100)}% (flat and two-level)`,
    clock: (t: number, d: number) => `${Math.floor(t)} / ${d} s`,
    pick: 'study',
    aria: 'A 2×2 or 3×3 patch cut from the Lab 2-15 room; the same square units descend and form on a script to stage one small scene with a visitor and cats',
    legend: 'What each unit does here, the shape it takes, and which earlier labs that shape comes from (shapes come from the same function Lab 2-15 will use)',
    every: (s: string) => `Every unit uses: ${s}`,
  },
} as const;
const TIME_DEF = 1;
/** 烘轨迹时每帧给的主线程预算（ms） */
const BAKE_BUDGET_MS = 12;
/** 带与带之间那层膜的不透明度（Lab 2-5 / 2-8 的蒙皮滑块默认 0.35；方台要读得出是一张台面，取高一点，待作者真机看） */
const SKIN_ALPHA = 0.5;
const BANDS = COHABIT.FACES.BANDS;

const COPY = {
  zh: {
    title: '人猫同台 · 立体',
    sub: (side: number, roomH: number) => `8×8 · 方台边长 ${side.toFixed(2)} m · 房高 ${roomH.toFixed(2)} m · ${SCENE.people} 位访客 · ${SCENE.cats} 只猫`,
    hint: '拖拽旋转 · 单元平时收在天花下，按实验 2-14 的规则落下成形、收回、给人让路 · 控制在实验室',
    hintCtl: '拖拽旋转 · 空间三档对照 · 单元平时收在天花下，按实验 2-14 的规则落下成形、收回，挡路的带各自收回 · 坐着的人身边的台给猫多成一层（半圈有顶的两层、朝那个人敞开），猫更愿意走过去；别处的台只成平台 · 当桌子的台照家具定高，沙发前的茶几背后半圈多一层给猫 · 蒙皮可关掉看里面的带子与键 · 带子形状取自引擎烘好的关键帧 · 访客的穿着与猫的花色每一场随机、不重样',
    baking: (p: number) => `算带子轨迹 ${Math.round(p * 100)}%`,
    line: (t: number, formed: number, total: number, c: Record<EventKind, number>, roofed: number, coUse: number) =>
      `t ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} · 成形 ${formed} / ${total}${roofed ? ` · 有顶的台 ${roofed}` : ''} · 共视 ${c.gaze} · 共温 ${c.warmth} · 共触 ${c.touch} · 交接 ${c.pass} · 共用单元 ${coUse}`,
    aria: '一间房里 8×8 个方形的收缩张紧外皮单元平时收在天花下，六位访客在地上走、站、坐，四只猫在方台上；单元按人猫同台的规则落下成形、收回，挡路的带各自收回',
    space: '空间',
    shell: '蒙皮',
    run: '运转',
    time: '时间',
    reset: '重来',
    view: '视角',
  },
  en: {
    title: 'People and cats together, in 3D',
    sub: (side: number, roomH: number) => `8×8 · square platform ${side.toFixed(2)} m · room ${roomH.toFixed(2)} m high · ${SCENE.people} visitors · ${SCENE.cats} cats`,
    hint: 'Drag to orbit · units rest stowed at the ceiling, then descend, form, retract and give way under the Lab 2-14 rules · controls in the lab',
    hintCtl: 'Drag to orbit · three spaces to compare · units rest stowed at the ceiling, then descend and form under the Lab 2-14 rules, bands in the way retract on their own · a unit that comes down beside a seated visitor gets a second level for the cat, roofed at the back and open toward that visitor, and cats are more willing to move onto it; units elsewhere are flat platforms · units used as tables keep the height set by the furniture, and a coffee table gets an upper shelf for a cat over its back half · turn the skin off to see the bands and keys inside · band shapes come from baked engine keyframes · outfits and coats are dealt at random each run, no two alike',
    baking: (p: number) => `baking band trajectory ${Math.round(p * 100)}%`,
    line: (t: number, formed: number, total: number, c: Record<EventKind, number>, roofed: number, coUse: number) =>
      `t ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} · formed ${formed} / ${total}${roofed ? ` · roofed ${roofed}` : ''} · co-gaze ${c.gaze} · co-warmth ${c.warmth} · contact ${c.touch} · crossing ${c.pass} · shared unit ${coUse}`,
    aria: 'A room with an 8×8 field of square contracting-skin units stowed at the ceiling; six visitors walk, stand and sit on the floor, four cats live on the square platforms; units descend, form and retract under the cohabitation rules and bands in the way retract on their own',
    space: 'space',
    shell: 'skin',
    run: 'run',
    time: 'time',
    reset: 'restart',
    view: 'view',
  },
} as const;

/** 标准场景（cohabit-solid 的 standardSceneSim，与 Lab 2-14「放一场 6 人 4 猫」同一份） */
function makeSim(space: SpaceMode, seed: number): CohabitSim {
  return standardSceneSim(space, seed);
}

/** 步态相位分几格（每格一份静态网格，画面上看不出跳格） */
const WALK_FRAMES = { person: 24, cat: 16 } as const;
/** 速度过这条线算在走（m/s，按仿真时间平滑；低于它画站 / 坐） */
const MOVING = { person: 0.15, cat: 0.06 } as const;
/** 速度平滑的时间常数（s）：等让路时一停一走，不让小人在走 / 站之间闪 */
const SPEED_TAU = 0.25;

/**
 * 小样放进案例页正文时用（components/site/case/figs/CloseupsLive，2026-12-07）：只出画布与台上的字母，
 * 放哪一个、从第几秒起、多快、停不停、镜头取哪一段都由外层给。不给 = 实验室里原来的样子，逐位不变。
 */
export interface VignetteEmbed {
  scene: VignetteKey;
  label: string;
  /** 从脚本的第几秒开始 */
  from?: number;
  speed?: number;
  /** 停在 from 那一刻（减弱动态效果） */
  still?: boolean;
  /** 镜头：画面中心离地几米；每米多少逻辑像素（画布逻辑尺寸 700 × 520）；从哪个方向看（弧度，不给 = 轴测那个角） */
  aim?: { h: number; px: number; yaw?: number };
  onTime?: (t: number, duration: number) => void;
  /** 放完一遍 */
  onEnd?: () => void;
}

interface Api {
  step: (dt: number) => void;
  redraw: () => void;
  setSpace: (m: SpaceMode) => void;
  setVignette: (k: VignetteKey) => void;
  restart: () => void;
  viewTo: (k: ViewKey) => void;
  viewHome: () => void;
}

export function CohabitSpaceBench({
  active = true,
  onLight = false,
  controls = true,
  workspace = false,
  lang: explicitLang,
  vignette = false,
  embed,
}: {
  /** 小样放进正文时由外层驱动，见 VignetteEmbed；只和 vignette 一起用 */
  embed?: VignetteEmbed;
  /** 小样模式（Lab 2-16，2026-11-09）：不跑仿真，按 cohabit-vignette 的脚本演 2×2 / 3×3 的小场地；画法与 2-15 一行不改 */
  vignette?: boolean;
  active?: boolean;
  onLight?: boolean;
  controls?: boolean;
  workspace?: boolean;
  /** HUD 语言——案例页有中英切换，主图只能有一份，故由外层壳读语言再传进来 */
  lang?: 'zh' | 'en';
}) {
  const lang = useBenchLang(explicitLang);
  const tx = useLabText(lang);
  const t = COPY[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apiRef = useRef<Api | null>(null);
  const runningRef = useRef(true);
  const [running, setRunning] = useState(true);
  const timeRef = useRef<number>(vignette ? VIG_TIME_DEF : TIME_DEF);
  const [timeScale, setTimeScale] = useState<number>(vignette ? VIG_TIME_DEF : TIME_DEF);
  const [space, setSpace] = useState<SpaceMode>('live');
  const [vigKey, setVigKey] = useState<VignetteKey>('guide');
  /** 小样的台上标签（每帧按台面此刻的高度投到画布上） */
  const tagsRef = useRef<HTMLDivElement | null>(null);
  /**
   * 规则读数（2026-11-23，与 Lab 2-14 同一套：cohabit-reasons 读理由、cohabit-readout 出读数与最近触发、RuleReadout 画）。
   * 面板给了 readout 时说明栏里出读数；画面上每台正在落的单元头顶挂一枚记号（与读数行同一个），最近触发的那一台亮一下。
   * 案例页主图、首页预览没有这个插槽，逐位不变。
   */
  const readoutSlot = useLabReadoutSlot();
  const showReadoutRef = useRef(false);
  showReadoutRef.current = !!readoutSlot && !vignette;
  /** 读数一直记账（说明栏收着或在「说明」那一页时也记，翻回来时累计与最近触发接得上），只在读数那一页显示时画 */
  const hasReadoutRef = useRef(false);
  hasReadoutRef.current = readoutSlot !== undefined && !vignette;
  const langRef = useRef(lang);
  langRef.current = lang;
  const embedRef = useRef(embed);
  embedRef.current = embed;
  const ruleTagsRef = useRef<HTMLDivElement | null>(null);
  const focusRowRef = useRef<RuleRow | null>(null);
  const pinnedRowRef = useRef<RuleRow | null>(null);
  const [pinnedRow, setPinnedRow] = useState<RuleRow | null>(null);
  const feedUnitRef = useRef<number | null>(null);
  const [readout, setReadout] = useState<{ snap: ReadoutSnap | null; feed: FeedText[] }>({ snap: null, feed: [] });
  const shellRef = useRef(true);
  const [shell, setShell] = useState(true);
  const [view, setView] = useState<ViewKey>('axon');
  const [hud, setHud] = useState<{ t: number; formed: number; total: number; counts: Record<EventKind, number>; bake: number; note: string; side: number; roomH: number; roofed: number; coUse: number; beat: { zh: string; en: string } | null; dur: number; field: number }>({
    field: 0,
    beat: null,
    dur: 0,
    roofed: 0,
    coUse: 0,
    t: 0,
    formed: 0,
    total: COHABIT.SEATS.GRID * COHABIT.SEATS.GRID,
    counts: { gaze: 0, warmth: 0, touch: 0, pass: 0 },
    bake: 0,
    note: '',
    side: 0,
    roomH: (ROOM.FLOOR_Y / UNITS_PER_M),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // 默认运转（2026-10-26 用户拍板：Lab 默认勾选运转，不随「减弱动态效果」关掉，MAPPING §68）
    const preset = vignette ? null : (planFromHash('2-15', SPACE_MODES.map((m) => m.key)) as SpaceMode | null);
    let spaceKey: SpaceMode = preset ?? 'live';
    if (preset) setSpace(preset);
    const vigPreset = embedRef.current ? embedRef.current.scene : vignette ? (planFromHash('2-16', [...VIGNETTES, ...STILL_SCENES].map((v) => v.key)) as VignetteKey | null) : null;
    let vigKeyNow: VignetteKey = vigPreset ?? 'guide';
    if (vigPreset) setVigKey(vigPreset);
    let seed = SCENE.seed;
    // 小样：按脚本演（VignetteSim），读数与 CohabitSim 同一个形状
    const newSim = (): SpaceSimLike => (vignette ? new VignetteSim(vigKeyNow) : makeSim(spaceKey, seed));
    let sim: SpaceSimLike = newSim();
    /** 正文里的小样从 from 那一秒开始放 */
    const seek = (): void => {
      const at = embedRef.current?.from ?? 0;
      if (at > 0 && sim instanceof VignetteSim) sim.step(at);
    };
    seek();
    let layout = sim.layout;
    let roomM = layout.roomM;

    let viewKey: ViewKey = 'axon';
    /** 镜头对准哪里：正文里由外层给，其余照房间大小取 */
    const aim = (): { pivot: Vec3; scale: number } => {
      const a = embedRef.current?.aim;
      return a ? { pivot: { x: 0, y: ROOM.FLOOR_Y - a.h * UNITS_PER_M, z: 0 }, scale: a.px / UNITS_PER_M } : { pivot: COHABIT_PIVOT, scale: cohabitCamScale(roomM, viewKey as RingGridView) };
    };
    const cam = new OrbitCamera({
      cx: 350,
      cy: 260,
      ...aim(),
      pitch0: RING_GRID_AXON.pitch,
      yaw0: embedRef.current?.aim?.yaw ?? RING_GRID_AXON.yaw,
      zoomMin: 0.5,
      zoomMax: 3,
      autoYaw: 0,
      mode: 'turntable',
    });

    let renderer: FlatRenderer | null = null;
    try {
      renderer = new FlatRenderer(canvas, 700, 520, 1200);
    } catch (error) {
      setHud((h) => ({ ...h, note: `3D preview unavailable · ${error instanceof Error ? error.message : 'WebGL 不可用'}` }));
      return;
    }
    const R = renderer;
    const IDENT = { ux: 1, uy: 0, uz: 0, ex: 0, ey: 1, ez: 0, fx: 0, fy: 0, fz: 1, o: { x: 0, y: 0, z: 0 } };

    // ── 静件：房间、家具（随仿真重建）────────────────────────────────────────
    const bakeRoom = (): void => {
      const room = roomMesh(roomM);
      R.addMesh('room', bakeIndexed(room.verts, room.idx));
    };
    bakeRoom();
    const bakeFurniture = (): void => {
      const f = sim.furn ? boxesMesh(furnitureBoxes(sim.furn.rects)) : null;
      R.addMesh('furniture', f ? bakeIndexed(f.verts, f.idx) : new Float32Array(0));
    };
    bakeFurniture();

    // ── 带子轨迹：平台三档（面 / 边 / 角）在后台线程里烘，烘完才开始跑仿真（否则头一秒里成形的单元没有形可画）────
    // 烘完之前用预览（引擎初始摆位压成的收起态，三档相同）先把立杆、天花方板、收着的单元画出来，画面不空等
    const pre = new TrajectoryBaker(UNIT_TIERS[0]).preview();
    const topo = bandTopology(pre.n);
    const topos = new Map<number, SolidTopology>([[pre.n, topo]]);
    const topoOf = (n: number): SolidTopology => {
      let t = topos.get(n);
      if (!t) topos.set(n, (t = bandTopology(n)));
      return t;
    };
    let trajs: BandTrajectory[] | null = null;
    // 轨道（带子按哪条轨迹取帧）：0–2 = 平台三档；3–5 = 两块都成、6–8 = 只成下台（三档，两个结构那组烘完才有，见 takeDual）
    let tracks: BandTrajectory[] = [];
    let paths: BandPaths[] | null = null;
    const DUAL_BOTH = 3;
    const DUAL_LOWER = 6;
    let rig: Rig = rigFor(layout, pre);
    setHud((h) => ({ ...h, side: platformSide(rig), total: layout.units.length, field: roomM }));
    const bakePlates = (): void => {
      const plates = platesMesh(rig);
      R.addMesh('plates', bakeIndexed(plates.verts, plates.idx));
    };
    {
      const flat = UNIT_ORDER.map(() => 0);
      const preLow = decimateTrajectory(pre, STOWED_STRIDE);
      const idle = bakeUnit([preLow], 1, bandTopology(preLow.n), flat); // 预览的第 1 帧 = 收起态（抽稀）
      R.addMesh('ring-stowed-a', idle.a);
      R.addMesh('ring-stowed-b', idle.b);
      R.addMesh('skin-stowed', bakeUnitSkin([preLow], 1, flat));
      const preShell = bakeUnitShell([preLow], 1, flat, SHELL_END_LOW);
      R.addMesh('shell-stowed-c', preShell.cover);
      R.addMesh('shell-stowed-g', preShell.gore);
      bakePlates();
    }
    // 立杆随单元伸缩（作者「中间这根棍子也得缩上去」）：下端跟着布束底走，哪一帧变了哪一帧重烘，静止时不重传
    let postBottoms = new Float32Array(layout.units.length).fill(-1);
    let postNext = new Float32Array(layout.units.length);
    // 每台此刻的台面高度（米，离地）：朝它要去的高度匀速走（TABLE_MOVE m/s）；收在天花下时直接换成目标，落下来就是对的高度
    let tableTop = new Float32Array(layout.units.length).fill(TABLE_TOP.stand);
    let tableWant = new Float32Array(layout.units.length);
    /** 小样：每台台面此刻的世界 y（标签挂在它上方；placeTags 读） */
    let tagY: number[] = [];
    let tableT = 0;
    const syncPosts = (): void => {
      let dirty = false;
      for (let u = 0; u < postNext.length && !dirty; u++) if (Math.abs(postNext[u] - postBottoms[u]) > 1e-3) dirty = true;
      if (!dirty) return;
      postBottoms.set(postNext);
      const posts = postsMesh(rig, layout, postBottoms);
      R.addMesh('posts', bakeIndexed(posts.verts, posts.idx));
    };
    // 逐条摆的带子网格按（档, 帧）烘一次、留在显存里；让路的带按（档, 帧, 上夹环所在帧）烘——多出来的布卷进夹环那一截截掉
    const FRAME_KEY = 256;
    const bandMeshDone = new Set<number>();
    const ensureBand = (key: number): void => {
      if (!trajs || bandMeshDone.has(key)) return;
      const tier = Math.floor(key / FRAME_KEY) % FRAME_KEY;
      const frame = key % FRAME_KEY;
      const reel = Math.floor(key / (FRAME_KEY * FRAME_KEY)) - 1;
      const tr = tracks[tier];
      // 同一组轨迹（平台三档 / 两层六条）带顶同高，按这条自己那组量上夹环
      const reelPy = reel >= 0 ? bandTop(tracks[baseOf(tier)], reel) : undefined;
      const m = bakeBand(tr, frame, topoOf(tr.n), reelPy);
      R.addMesh(`band-${key}-a`, m.a);
      R.addMesh(`band-${key}-b`, m.b);
      const k = bakeBandKeys(tr, frame, reelPy);
      R.addMesh(`band-${key}-k`, k.pad);
      R.addMesh(`band-${key}-r`, k.rod);
      R.addMesh(`band-${key}-s`, bakeShellCover(tr, frame, reelPy));
      bandMeshDone.add(key);
    };
    // 每台的上下夹环与芯只随「上夹环在哪一帧」变（pickUnitBands 给的那一帧），按帧烘一次留着
    // key = 那组轨迹的第一条（平台 0 / 两层 3）× FRAME_KEY + 帧：两层的带更长，夹环与芯按它自己那组量
    const mechDone = new Set<number>();
    const ensureMech = (key: number): void => {
      if (!trajs || mechDone.has(key)) return;
      const m = bakeUnitMech(tracks[Math.floor(key / FRAME_KEY)], key % FRAME_KEY);
      R.addMesh(`mech-${key}-alu`, m.alu);
      R.addMesh(`mech-${key}-dark`, m.dark);
      mechDone.add(key);
    };
    // 逐块摆的膜：两侧带子帧相同就按（档 A, 档 B, 帧）烘一次留着，帧不同的逐帧现算
    const skinDone = new Set<string>();
    const ensureSkin = (ta: number, tb: number, k: number): string => {
      const id = `skin-${ta}-${tb}-${k}`;
      if (trajs && !skinDone.has(id)) {
        R.addMesh(id, bakeMembrane(tracks[ta], k, tracks[tb], k));
        skinDone.add(id);
      }
      return id;
    };
    // 逐片摆的接缝片：两侧帧相同、都没被上夹环截时按（档 A, 档 B, 帧）烘一次留着，其余逐帧现算（与膜同一套）
    const goreDone = new Set<string>();
    const ensureGore = (ta: number, tb: number, k: number): string => {
      const id = `gore-${ta}-${tb}-${k}`;
      if (trajs && !goreDone.has(id)) {
        R.addMesh(id, bakeShellGore(tracks[ta], k, tracks[tb], k));
        goreDone.add(id);
      }
      return id;
    };
    const onBaked = (list: BandTrajectory[]): void => {
      trajs = list;
      tracks = [...trajs];
      paths = tracks.map((t) => bandPaths(t));
      rig = rigFor(layout, trajs[0]);
      // 三个静止态各烘一份整台：收起（换成 r = R0 自然松弛形压成的，与预览差十几 px，肉眼几乎看不出；抽稀）/ 直带子 / 成形
      const low = trajs.map((t) => decimateTrajectory(t, STOWED_STRIDE));
      const stowed = bakeUnit(low, STEADY.stowed, bandTopology(low[0].n));
      const straight = bakeUnit(trajs, STEADY.straight, topo);
      const formed = bakeUnit(trajs, STEADY.formed, topo);
      R.addMesh('ring-stowed-a', stowed.a);
      R.addMesh('ring-stowed-b', stowed.b);
      R.addMesh('ring-straight-a', straight.a);
      R.addMesh('ring-straight-b', straight.b);
      R.addMesh('ring-formed-a', formed.a);
      R.addMesh('ring-formed-b', formed.b);
      // 键（键座、撑杆外套、扣上的内杆）：直带子与成形态各一份整台；收起态是压成一团的布，不画
      for (const [id, frame] of [['straight', STEADY.straight], ['formed', STEADY.formed]] as const) {
        const k = bakeUnitKeys(trajs, frame);
        R.addMesh(`ring-${id}-k`, k.pad);
        R.addMesh(`ring-${id}-r`, k.rod);
      }
      R.addMesh('hanger', bakeHanger());
      // 三个静止态的膜各烘一份整台
      R.addMesh('skin-stowed', bakeUnitSkin(low, STEADY.stowed));
      R.addMesh('skin-straight', bakeUnitSkin(trajs, STEADY.straight));
      R.addMesh('skin-formed', bakeUnitSkin(trajs, STEADY.formed));
      // 三个静止态的蒙皮（盖片 / 接缝片）各烘一份整台；收起态用抽稀的那份
      for (const [id, src, frame, end] of [
        ['stowed', low, STEADY.stowed, SHELL_END_LOW],
        ['straight', trajs, STEADY.straight, undefined],
        ['formed', trajs, STEADY.formed, undefined],
      ] as const) {
        const sh = bakeUnitShell(src, frame, UNIT_ORDER, end);
        R.addMesh(`shell-${id}-c`, sh.cover);
        R.addMesh(`shell-${id}-g`, sh.gore);
      }
      bakeP = 0;
      bakeGroup(UNIT_DUAL_DEFS, UNIT_DUAL_OPTS, (p) => {
        bakeP = p;
      }, takeDual, COHABIT_BAKE_URL.dual);
    };

    // ── 两组轨迹都在后台线程里烘（cohabit-bake.worker.ts，2026-10-31 轻量化：平台三档原先在主线程上分片烘）：
    // 平台三档先烘，烘完仿真就开跑；两个结构那组（两层的台用，六条 338 节）接着烘，烘完之前给猫落的台全照平台落。
    // 同一标签页里烘过的按配置缓存直接用；起不来后台线程就退回主线程的空闲时间里慢慢烘。
    let disposed = false;
    let dualReady = false;
    let bakeP = 0;
    let worker: Worker | null = null;
    let jobId = 0;
    let idleId: number | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const bakeOnIdle = (b: UnitBaker, done: (list: BandTrajectory[]) => void, progress: (p: number) => void): void => {
      const tick = (deadline?: IdleDeadline): void => {
        idleId = null;
        idleTimer = null;
        if (disposed) return;
        // 页面一直不空闲时 timeout 也会叫一次，此时剩余为 0——至少推 2ms，保证慢慢有进展
        if (b.work(deadline ? Math.max(2, Math.min(BAKE_BUDGET_MS, deadline.timeRemaining())) : 4)) return done(b.trajectories as BandTrajectory[]);
        progress(b.progress);
        if (typeof window.requestIdleCallback === 'function') idleId = window.requestIdleCallback(tick, { timeout: 1000 });
        else idleTimer = setTimeout(tick, 50);
      };
      tick();
    };
    // 2026-11-10：构建时已经把两组轨迹算好存成文件（scripts/cohabit-bake/generate.mjs）。先取文件、同时后台线程照旧现算，
    // 谁先到用谁——网快的一两秒就开演，文件取不到（或键对不上）的照旧等现算。此前只有现算一条路，三十来秒里
    // Lab 2-16 的小样不开演、画面里没有人也没有猫。
    function bakeGroup(defs: readonly RingUnitDef[], opts: readonly BakeOpts[] | undefined, progress: (p: number) => void, done: (list: BandTrajectory[]) => void, url?: string): void {
      const key = bakedKey(defs, FRAMES);
      const cached = bakedGet(key);
      if (cached) return done(cached);
      let settled = false;
      const finish = (list: BandTrajectory[]): void => {
        if (disposed || settled) return;
        settled = true;
        bakedPut(key, list);
        done(list);
      };
      if (url)
        fetchMeshBuffer(url)
          .then((buf) => {
            if (disposed || settled) return;
            const list = unpackTrajectories(buf, key);
            forgetMeshBuffer(url); // 解出来的轨迹另有缓存（bakedPut），原始字节不留着
            if (!list) return;
            // 现算的那一份不要了：线程正埋头算这一组，停掉它，下一组另起
            jobId++;
            worker?.terminate();
            worker = null;
            if (idleId !== null) window.cancelIdleCallback?.(idleId);
            if (idleTimer !== null) clearTimeout(idleTimer);
            idleId = idleTimer = null;
            finish(list);
          })
          .catch(() => {
            /* 取不到就等现算 */
          });
      const fallback = (): void => {
        worker?.terminate();
        worker = null;
        if (!disposed && !settled) bakeOnIdle(new UnitBaker(defs, FRAMES, opts), finish, progress);
      };
      if (typeof Worker === 'undefined') return fallback();
      try {
        worker ??= new Worker(new URL('../../src/lib/space/cohabit-bake.worker.ts', import.meta.url), { type: 'module' });
        const id = ++jobId;
        worker.onmessage = (ev: MessageEvent<BakeReply>) => {
          const m = ev.data;
          if (m.id !== id) return;
          if (m.kind === 'progress') progress(m.p);
          else if (m.kind === 'done') finish(m.trajs);
          else fallback();
        };
        worker.onerror = () => fallback();
        worker.postMessage({ id, defs: [...defs], frames: FRAMES, opts: opts && [...opts] } satisfies BakeJob);
      } catch {
        fallback();
      }
    }
    const takeDual = (list: BandTrajectory[]): void => {
      bakeP = 1;
      worker?.terminate(); // 两组都烘完了，线程不再留着
      worker = null;
      if (disposed || !trajs) return;
      tracks = [...trajs, ...list];
      liftIdx.clear();
      liftBase.clear();
      paths = tracks.map((t) => bandPaths(t));
      dualReady = true;
      canvas.dataset.roof = 'ready'; // 截图脚本等它（scripts/case-frames/capture.mjs）：烘完之前两层的台还照平台落
    };

    // ── 人与猫：按「姿态 + 步态相位格」各烘一份静态网格（每种颜色一件，身子与头分开），摆放走 drawMeshAt，每帧不重烘 ──
    // 穿着与花色：每一场（开场与每次「重来」）洗一副牌、按出场顺序发，同一场里人不撞衫、猫不重样（2026-10-28 作者「随机，不要重复就行」）
    const newLooks = (): { people: { deal: () => number; got: WeakMap<object, number> }; cats: { deal: () => number; got: WeakMap<object, number> } } => ({
      people: { deal: dealLooks(OUTFITS.length), got: new WeakMap() },
      cats: { deal: dealLooks(COATS.length), got: new WeakMap() },
    });
    let looks = newLooks();
    const lookOf = (who: object, pool: { deal: () => number; got: WeakMap<object, number> }): number => {
      let i = pool.got.get(who);
      if (i === undefined) pool.got.set(who, (i = pool.deal()));
      return i;
    };
    const rigs = new Map<string, BodyRig>();
    const rigOf = (key: string, make: () => BodyRig): BodyRig => {
      let r = rigs.get(key);
      if (!r) {
        r = make();
        rigs.set(key, r);
        // 方块零件按面着色（每个面一个明暗）
        for (const part of r.parts) R.addMesh(`${key}:${part.on}:${part.tone}`, bakeIndexed(part.mesh.verts, part.mesh.idx));
      }
      return r;
    };
    // 每个人 / 猫走过的路程与平滑后的速度（按仿真时间）：路程推步态相位，速度定走还是站
    const motion = new WeakMap<object, { x: number; y: number; t: number; dist: number; speed: number }>();
    const track = (who: object, x: number, y: number): { dist: number; speed: number } => {
      const m = motion.get(who);
      if (!m || sim.t < m.t) {
        const fresh = { x, y, t: sim.t, dist: 0, speed: 0 };
        motion.set(who, fresh);
        return fresh;
      }
      const dt = sim.t - m.t;
      if (dt > 0) {
        const d = Math.hypot(x - m.x, y - m.y);
        if (d < 1) {
          m.dist += d;
          const k = 1 - Math.exp(-dt / SPEED_TAU);
          m.speed += (d / dt - m.speed) * k;
        }
        m.x = x;
        m.y = y;
        m.t = sim.t;
      }
      return m;
    };
    const STRIDE_M = strideOf(FIGURE.HEIGHT) / UNITS_PER_M;
    const frac = (v: number): number => v - Math.floor(v);
    /** 同一份网格、同一套配色的一批摆放（人按穿着、猫按花色上色；paintKey 区分配色） */
    type Paint = (tone: Tone) => [[number, number, number], [number, number, number]];
    type Batch = { r: BodyRig; key: string; paint: Paint; body: MeshPlace[]; head: MeshPlace[] };
    /** 一副 Rig 摆一处：身子 yaw + 平移，头绕枢轴再转 headTurn（世界坐标） */
    const placeBoth = (batches: Map<string, Batch>, r: BodyRig, key: string, paintKey: string, paint: Paint, x: number, y: number, z: number, yaw: number, headTurn: number): void => {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const id = `${key}#${paintKey}`;
      let b = batches.get(id);
      if (!b) batches.set(id, (b = { r, key, paint, body: [], head: [] }));
      b.body.push({ yaw, x, y, z });
      b.head.push({ yaw: yaw + r.headYaw + headTurn, x: r.pivot[0] * c - r.pivot[2] * s + x, y: r.pivot[1] + y, z: r.pivot[0] * s + r.pivot[2] * c + z });
    };
    const drawBatches = (batches: Map<string, Batch>): void => {
      for (const b of batches.values())
        for (const part of b.r.parts) {
          const [dark, lite] = b.paint(part.tone);
          R.drawMeshAt(`${b.key}:${part.on}:${part.tone}`, part.on === 'body' ? b.body : b.head, dark, lite);
        }
    };

    // 每条带在成形段两条路上走到哪一格（stepBandCursor：涨走正向路、退走回程路，反向时跳到另一条路上形状最近的格）
    let cursors = bandCursors(layout.units.length * BANDS);
    let frameOf = new Int32Array(layout.units.length * BANDS);
    // 每台落下时的形（平面模型定，CohabitSim.roofed）：坐着的人身边的台给猫多成一层，别处只成平台。
    // 排法在开始落下那一刻定、收回天花之前不换（作者 10-06「换形先收回再落」）。roofOn = 两层；
    // roofToward = 有顶的那台敞开那半圈朝哪（小样的整圈两层是 NaN）；
    // orders[u][j] = 这台第 j 条带取哪条轨迹（平台 = UNIT_ORDER；两层 = 两块都成 / 只成下台那三档）
    let roofOn = new Uint8Array(layout.units.length);
    let planSet = new Uint8Array(layout.units.length);
    let roofToward = new Float32Array(layout.units.length);
    // 茶几兼猫台（teaShelfToward，2026-11-28）：沙发前的茶几那台落下时，朝座位那半圈只成下台、背后半圈两块都成，猫站上台
    let teaOn = new Uint8Array(layout.units.length);
    let orders: (readonly number[])[] = layout.units.map(() => UNIT_ORDER);
    /** 换了场地（小样换一个）：按新的格数重摆所有逐台的东西 */
    const relayout = (): void => {
      layout = sim.layout;
      roomM = layout.roomM;
      const U = layout.units.length;
      rig = rigFor(layout, trajs ? trajs[0] : pre);
      postBottoms = new Float32Array(U).fill(-1);
      postNext = new Float32Array(U);
      tableTop = new Float32Array(U).fill(TABLE_TOP.stand);
      tableWant = new Float32Array(U);
      tagY = [];
      cursors = bandCursors(U * BANDS);
      frameOf = new Int32Array(U * BANDS);
      roofOn = new Uint8Array(U);
      planSet = new Uint8Array(U);
      roofToward = new Float32Array(U);
      teaOn = new Uint8Array(U);
      orders = layout.units.map(() => UNIT_ORDER);
      bakeRoom();
      bakePlates();
      {
        const a = aim();
        cam.retarget(a.pivot, a.scale);
      }
      setHud((h) => ({ ...h, side: platformSide(rig), total: U, field: roomM }));
    };
    let roofed = 0;
    // 抬高过的带（liftTrajectory）按（原轨迹, 抬多少毫米）缓存，接在 tracks 后面当新的轨迹用
    const liftIdx = new Map<string, number>();
    /** 抬高过的轨迹 → 它从哪一条抬来的（夹环、带顶按原来那条量）；其余就是它自己 */
    const liftBase = new Map<number, number>();
    const baseOf = (i: number): number => liftBase.get(i) ?? i;
    const liftedTrack = (base: number, liftM: number): number => {
      const q = Math.round(liftM * 1000);
      if (q <= 0 || !paths) return base;
      const key = `${base}|${q}`;
      let i = liftIdx.get(key);
      if (i === undefined) {
        const t = liftTrajectory(tracks[base], ((q / 1000) * UNITS_PER_M) / (rig.s * SOLID.SCALE));
        i = tracks.length;
        tracks.push(t);
        paths.push(bandPaths(t));
        liftIdx.set(key, i);
        liftBase.set(i, base);
      }
      return i;
    };

    // 膜的摆放（本帧收集、实体画完后再画）
    let skinStowed: MeshPlace[] = [];
    let skinStraight: MeshPlace[] = [];
    let skinFormed: MeshPlace[] = [];
    const skinPerKey = new Map<string, MeshPlace[]>();
    const skinLoose: { data: Float32Array; place: MeshPlace }[] = [];
    // 蒙皮的摆放（不透明，实体那一轮里画）
    const coverPerKey = new Map<number, MeshPlace[]>();
    const gorePerKey = new Map<string, MeshPlace[]>();
    const goreLoose: { data: Float32Array; place: MeshPlace }[] = [];
    const render = (): void => {
      const shellOn = shellRef.current;
      R.beginFrame(cam);
      skinStowed = [];
      skinStraight = [];
      skinFormed = [];
      R.drawMesh('room', IDENT, ROOM_DARK, ROOM_LITE);
      R.drawMesh('furniture', IDENT, FURN_DARK, FURN_LITE);
      if (sim.space !== 'empty') {
        R.drawMesh('plates', IDENT, RAIL_DARK, RAIL_LITE);
        const stowedPlaces: MeshPlace[] = [];
        const straightPlaces: MeshPlace[] = [];
        const formedPlaces: MeshPlace[] = [];
        const perFrame = new Map<number, MeshPlace[]>();
        const mechPlaces = new Map<number, MeshPlace[]>();
        const hangerPlaces: MeshPlace[] = [];
        skinPerKey.clear();
        skinLoose.length = 0;
        coverPerKey.clear();
        gorePerKey.clear();
        goreLoose.length = 0;
        const at = (c: { x: number; z: number }, yaw: number, y: number): MeshPlace => ({ yaw, x: c.x, y, z: c.z, s: rig.s });
        // 这一帧每台该落到哪个高度：平面模型此刻把它当谁的桌子（COHABIT.TABLE、sim.tableBy）就落到那件家具的桌子高度，其余落到站着用的高度
        tableWant.fill(TABLE_TOP.stand);
        if (sim.topOf) for (let u = 0; u < layout.units.length; u++) tableWant[u] = sim.topOf(u);
        else if (sim.furn) for (let u = 0; u < layout.units.length; u++) if (sim.tableBy[u] >= 0) tableWant[u] = tableTopFor(sim.furn.rects[sim.tableBy[u]]);
        const dtT = Math.max(0, Math.min(0.1 * timeRef.current, sim.t - tableT));
        tableT = sim.t;
        roofed = 0;
        for (let u = 0; u < layout.units.length; u++) {
          const c = rig.cells[u];
          // 轨迹还没烘完：仿真没开跑，全场都收在天花下
          if (!trajs) {
            stowedPlaces.push(at(c, 0, rig.stowY));
            postNext[u] = unitFootY(rig, pre.footY, 0);
            continue;
          }
          const deg = sim.act.degree[u];
          if (deg <= 1e-4) {
            planSet[u] = 0;
            roofOn[u] = 0;
            teaOn[u] = 0;
            orders[u] = UNIT_ORDER;
          } else if (!planSet[u]) {
            planSet[u] = 1;
            // 成什么形由平面模型定（CohabitSim.roofed，cohabit-solid unitFormPlan 的判断）：坐着的人身边的台给猫多成一层，别处只成平台
            const plan = !dualReady
              ? null
              : sim.formOf
                ? sim.formOf(u)
                : sim instanceof CohabitSim && sim.roofed[u]
                  ? { form: sim.roofed[u] === 2 ? 'tea' : 'half', toward: sim.roofFace[u], bands: shelterBands(sim.roofFace[u], BANDS) }
                  : null;
            if (plan && plan.bands) {
              const bands = plan.bands;
              roofOn[u] = 1;
              roofToward[u] = plan.toward ?? NaN;
              teaOn[u] = (plan as { form?: string }).form === 'tea' ? 1 : 0;
              orders[u] = UNIT_ORDER.map((t, j) => (bands[j] ? DUAL_BOTH : DUAL_LOWER) + t);
            }
            // 小样的续坡 / 先低后高：平台三档，各条带的台面各抬一点（liftTrajectory，纯平移）
            const lift = (plan as { lift?: readonly number[] } | null)?.lift;
            if (lift && !(plan && plan.bands)) orders[u] = UNIT_ORDER.map((t, j) => liftedTrack(t, lift[j]));
          }
          const roof = roofOn[u] === 1;
          if (roof) {
            // 小样的台面高度由脚本给（茶几那台的下台 0.42 m），不按 2-15 给猫的两层台的 0.90 m
            // 茶几兼猫台的下台就是茶几：有人用着按家具定高；人走了、猫还在上面时停在原来的高度，不动
            if (sim.topOf) roofed++;
            else if (teaOn[u]) tableWant[u] = sim.furn && sim.tableBy[u] >= 0 ? tableTopFor(sim.furn.rects[sim.tableBy[u]]) : tableTop[u];
            else {
              tableWant[u] = SHELTER.lowerTop;
              roofed++;
            }
          }
          const order = orders[u];
          // 整束布的高度跟单元的升降程度走；让路的带走收直回程、按上夹环截（pickUnitBands）；立杆下端跟布束底
          const drop = unitDrop(deg);
          if (drop <= 1e-3) tableTop[u] = tableWant[u];
          else {
            const d = tableWant[u] - tableTop[u];
            tableTop[u] += Math.sign(d) * Math.min(Math.abs(d), TABLE_MOVE * dtT);
          }
          // 台面高度按哪条轨迹量：平台按平台；两层的按下台（两组轨迹的钉住端不在同一处，各按各的）
          const workY = rigYForTop(rig, tracks[order[0]], tableTop[u]);
          const top = unitTopY(rig, drop, workY);
          // 小样的标签：台面此刻在哪个高度（落下途中跟着走）
          tagY[u] = ROOM.FLOOR_Y - tableTop[u] * UNITS_PER_M + (top - workY);
          let allStowed = true;
          let allStraight = true;
          let allFormed = true;
          // 每条带取哪一帧、上夹环在哪（让路的带走引擎的收直回程，多出来的布卷进夹环；见 pickUnitBands）
          const reel = pickUnitBands(u, deg, sim.bandOpen, tracks, paths as BandPaths[], cursors, frameOf, order);
          // 上夹环的高度按没抬高的那条带量（抬高过的带顶在它上面，多出来的那截卷进夹环）
          const reelTop = bandTop(tracks[baseOf(order[0])], reel);
          // 机构：上夹环在带顶（reel 那一帧）、下夹环在钉住端、芯在两者之间（按帧缓存的一份）；吊杆从天花方板下沿（y 0）拉到上夹环法兰顶
          const mk = (roof ? DUAL_BOTH : 0) * FRAME_KEY + reel;
          let mp = mechPlaces.get(mk);
          if (!mp) mechPlaces.set(mk, (mp = []));
          mp.push(at(c, 0, top));
          const flangeTop = top + rig.s * (-reelTop * SOLID.SCALE - MECH.TOP - MECH.FLANGE_H);
          if (flangeTop > 1e-3) hangerPlaces.push({ yaw: 0, x: c.x, y: 0, z: c.z, s: rig.s, sy: flangeTop / rig.s });
          for (let j = 0; j < BANDS; j++) {
            const k = frameOf[u * BANDS + j];
            if (k !== STEADY.stowed) allStowed = false;
            if (k !== STEADY.straight) allStraight = false;
            if (k !== STEADY.formed) allFormed = false;
          }
          // 整台一份网格只有平台有（两层的逐条摆：同时最多四五台，同一条轨迹同一帧的带子仍合成一次画）
          // 整台一份的网格只有平台三档按标准排法时才对得上（两层的、带子各抬一点的都逐条摆）
          const plain = order === UNIT_ORDER;
          if (allStowed && plain) stowedPlaces.push(at(c, 0, top));
          else if (allStraight && plain) straightPlaces.push(at(c, 0, top));
          else if (allFormed && plain) formedPlaces.push(at(c, 0, top));
          else {
            // 蒙皮开着时，带子与键只在有门的单元里画（从门口看得见里面）；其余全包在皮里
            let door = false;
            for (let j = 0; j < BANDS && !door; j++) if (sim.bandOpen[u * BANDS + j] > DOOR_EPS) door = true;
            const bandsShow = !shellOn || door;
            for (let j = 0; j < BANDS; j++) {
              const fk = frameOf[u * BANDS + j];
              const clip = bandTop(tracks[order[j]], fk) > reelTop + 1e-9 ? reel + 1 : 0;
              const k = (clip * FRAME_KEY + order[j]) * FRAME_KEY + fk;
              if (bandsShow) {
                let list = perFrame.get(k);
                if (!list) perFrame.set(k, (list = []));
                list.push(at(c, bandAngle(j), top));
              }
              if (shellOn) {
                let list = coverPerKey.get(k);
                if (!list) coverPerKey.set(k, (list = []));
                list.push(at(c, bandAngle(j), top));
              }
              // 带 j 与带 j+1 之间：蒙皮开着画接缝片，关着画膜
              const j2 = (j + 1) % BANDS;
              const ka = frameOf[u * BANDS + j];
              const kb = frameOf[u * BANDS + j2];
              const doorA = sim.bandOpen[u * BANDS + j] > DOOR_EPS;
              const doorB = sim.bandOpen[u * BANDS + j2] > DOOR_EPS;
              if (shellOn) {
                // 接缝片只在门的边上张开（一侧让路、一侧没让）；两侧都在让路照连
                if (!shellJoins(ka, kb, undefined, doorA, doorB)) continue;
                const clipB = bandTop(tracks[order[j2]], kb) > reelTop + 1e-9;
                if (ka === kb && !clip && !clipB) {
                  const id = ensureGore(order[j], order[j2], ka);
                  let gl = gorePerKey.get(id);
                  if (!gl) gorePerKey.set(id, (gl = []));
                  gl.push(at(c, bandAngle(j), top));
                } else goreLoose.push({ data: bakeShellGore(tracks[order[j]], ka, tracks[order[j2]], kb, reelTop), place: at(c, bandAngle(j), top) });
                continue;
              }
              // 让路的带两侧不拉膜：那里是门（拉了就是一片从平贴的带斜扯到台缘的布）
              if (!membraneJoins(ka, kb, undefined, doorA, doorB)) continue;
              if (ka === kb) {
                const id = ensureSkin(order[j], order[j2], ka);
                let sl = skinPerKey.get(id);
                if (!sl) skinPerKey.set(id, (sl = []));
                sl.push(at(c, bandAngle(j), top));
              } else skinLoose.push({ data: bakeMembrane(tracks[order[j]], ka, tracks[order[j2]], kb), place: at(c, bandAngle(j), top) });
            }
          }
        }
        if (trajs) {
          R.drawMeshAt('hanger', hangerPlaces, ALU_DARK, ALU_LITE);
          for (const [mk, places] of mechPlaces) {
            ensureMech(mk);
            R.drawMeshAt(`mech-${mk}-alu`, places, ALU_DARK, ALU_LITE);
            R.drawMeshAt(`mech-${mk}-dark`, places, MECH_DARK, MECH_LITE);
          }
        } else {
          // 轨迹烘完之前（仿真没开跑）：沿用一根方杆的预览
          syncPosts();
          R.drawMesh('posts', IDENT, RAIL_DARK, RAIL_LITE);
        }
        if (shellOn) {
          // 静止态整台只画蒙皮（带子、键、膜都包在里面）
          for (const [id, places] of [['stowed', stowedPlaces], ['straight', straightPlaces], ['formed', formedPlaces]] as const) {
            R.drawMeshAt(`shell-${id}-c`, places, SHELL_DARK, SHELL_LITE);
            R.drawMeshAt(`shell-${id}-g`, places, SEAM_DARK, SEAM_LITE);
          }
        } else {
          R.drawMeshAt('ring-stowed-a', stowedPlaces, DARK_A, LITE_A);
          R.drawMeshAt('ring-stowed-b', stowedPlaces, DARK_B, LITE_B);
          R.drawMeshAt('ring-straight-a', straightPlaces, DARK_A, LITE_A);
          R.drawMeshAt('ring-straight-b', straightPlaces, DARK_B, LITE_B);
          R.drawMeshAt('ring-formed-a', formedPlaces, DARK_A, LITE_A);
          R.drawMeshAt('ring-formed-b', formedPlaces, DARK_B, LITE_B);
          R.drawMeshAt('ring-straight-k', straightPlaces, PAD_DARK, PAD_LITE);
          R.drawMeshAt('ring-formed-k', formedPlaces, PAD_DARK, PAD_LITE);
          R.drawMeshAt('ring-formed-r', formedPlaces, ROD_DARK, ROD_LITE);
          skinStowed = stowedPlaces;
          skinStraight = straightPlaces;
          skinFormed = formedPlaces;
        }
        for (const [k, places] of perFrame) {
          ensureBand(k);
          R.drawMeshAt(`band-${k}-a`, places, DARK_A, LITE_A);
          R.drawMeshAt(`band-${k}-b`, places, DARK_B, LITE_B);
          R.drawMeshAt(`band-${k}-k`, places, PAD_DARK, PAD_LITE);
          R.drawMeshAt(`band-${k}-r`, places, ROD_DARK, ROD_LITE);
        }
        for (const [k, places] of coverPerKey) {
          ensureBand(k);
          R.drawMeshAt(`band-${k}-s`, places, SHELL_DARK, SHELL_LITE);
        }
        for (const [id, places] of gorePerKey) R.drawMeshAt(id, places, SEAM_DARK, SEAM_LITE);
        for (const l of goreLoose) R.drawDynamicMesh(l.data, SEAM_DARK, SEAM_LITE, undefined, [l.place]);
      }
      // 人：走（步态按走过的路程推相位）/ 站 / 坐（按这张家具的座面解出来；看着猫时前倾）；头随视线转，夹在 ±75°
      const people = new Map<string, Batch>();
      // 小样的场地只有两三格：还没走进房间（或已经走出去）的人和猫不画，免得站在地板外面的空处
      const inRoom = (x: number, y: number): boolean => !vignette || (Math.abs(x) < roomM / 2 + 0.12 && Math.abs(y) < roomM / 2 + 0.12);
      for (const p of sim.people) {
        if (!inRoom(p.walker.x, p.walker.y)) continue;
        const variant = lookOf(p, looks.people);
        const style = outfitOf(variant).style;
        const sk = styleKey(style);
        const mo = track(p, p.walker.x, p.walker.y);
        const seat = p.seated && p.seat !== null ? sim.seats[p.seat] : null;
        const rect = seat && sim.furn ? sim.furn.rects[seat.furn] : null;
        let key = `p-stand|${sk}`;
        let r: BodyRig;
        let heading = p.walker.heading;
        let { x, y } = sim.drawPos(p);
        if (seat && rect) {
          const s = seatSpecOf(rect, seat);
          const lean = p.watching !== null && !p.ignores;
          key = `p-sit-${s.front.toFixed(3)}-${s.back.toFixed(3)}-${lean ? 1 : 0}|${sk}`;
          r = rigOf(key, () =>
            humanRig({
              height: FIGURE.HEIGHT,
              pose: 'sit',
              lean,
              style,
              seat: { top: s.top * UNITS_PER_M, front: s.front * UNITS_PER_M, back: s.back * UNITS_PER_M, thick: s.thick * UNITS_PER_M, backTop: s.backTop * UNITS_PER_M },
            }),
          );
          heading = Math.atan2(seat.face[1], seat.face[0]);
          x = seat.x;
          y = seat.y;
        } else if (mo.speed > MOVING.person) {
          const k = Math.floor(frac(mo.dist / STRIDE_M) * WALK_FRAMES.person) % WALK_FRAMES.person;
          key = `p-walk-${k}|${sk}`;
          r = rigOf(key, () => humanRig({ height: FIGURE.HEIGHT, pose: 'walk', phase: k / WALK_FRAMES.person, style }));
        } else r = rigOf(key, () => humanRig({ height: FIGURE.HEIGHT, pose: 'stand', style }));
        placeBoth(people, r, key, `v${variant}`, (tone) => personColor(tone, variant), x * UNITS_PER_M, ROOM.FLOOR_Y, y * UNITS_PER_M, figureYaw(heading), clampHeadYaw(p.walker.gaze - heading));
      }
      drawBatches(people);
      // 猫：台上的顺着方台内切圆那一圈坐 / 蜷 / 走（身子绕着立杆弯过去，不穿杆）、跨台时贴着芯的一侧跳过去；地面上的照平面位置。
      // 成形段才有台面（落到位的直筒还没有平台）：脚下的台程度到顶才把猫画在平台面上
      const band = trajs ? platformBand(rig, trajs) : null;
      const cats = new Map<string, Batch>();
      sim.cats.forEach((c) => {
        // 小样：带子烘完才开演，之前台子还收着，猫不画（不然它悬在台子该在的高度上）
        if (vignette && !dualReady) return;
        if (!inRoom(c.walker.x, c.walker.y)) return;
        const look = coatOf(lookOf(c, looks.cats));
        const mo = track(c, c.walker.x, c.walker.y);
        const support = sim.space === 'empty' ? [] : sim.supportOf(c);
        const formed = band !== null && support.length > 0 && support.every((u) => sim.act.degree[u.i] >= 1 - 1e-3);
        // 有顶的一台：猫坐进有顶那半边，头转过去看敞开那一侧（整圈两层没有朝向，照平台的摆法）
        const roof = formed && support.length === 1 && roofOn[support[0].i] && !Number.isNaN(roofToward[support[0].i]) ? roofToward[support[0].i] : undefined;
        const pl = catPlacement({ x: c.walker.x, y: c.walker.y, heading: c.walker.heading, state: c.state }, support, formed, mo.speed > MOVING.cat, layout, band ?? { R: 0 }, roof);
        const k = pl.pose === 'walk' ? Math.floor(frac(mo.dist / CAT.STRIDE) * WALK_FRAMES.cat) % WALK_FRAMES.cat : 0;
        const key = `c-${pl.pose}-${pl.tail}-${pl.bend.toFixed(3)}-${k}|${look.coat}`;
        const r = rigOf(key, () => catRig({ unit: UNITS_PER_M, pose: pl.pose, tail: pl.tail, bend: pl.bend, phase: k / WALK_FRAMES.cat, coat: look.coat }));
        // 台上的猫站在自己那台的台面上（各台高度不同；两层的是下台）；跨台时按走到几成在两台之间插值
        // 茶几兼猫台：猫站的是上台（下台是人的茶几）
        const catTop = (i: number): number => tableTop[i] + (teaOn[i] ? DUAL_RISE : 0);
        const under = c.h !== undefined ? c.h :
          support.length === 2 && pl.t !== undefined
            ? catTop(support[0].i) + (catTop(support[1].i) - catTop(support[0].i)) * pl.t
            : support.length
              ? Math.max(...support.map((u) => catTop(u.i)))
              : TABLE_TOP.stand;
        // 地面上的猫照旧踩地；小样里正在跳上跳下的猫按脚本给的高度（c.h），2-15 的猫没有 h，逐位不变
        const footY = pl.onPlatform ? ROOM.FLOOR_Y - under * UNITS_PER_M - pl.lift * UNITS_PER_M : ROOM.FLOOR_Y - (c.h ?? 0) * UNITS_PER_M;
        placeBoth(cats, r, key, look.coat, (tone) => catColor(tone, look), pl.x * UNITS_PER_M, footY, pl.y * UNITS_PER_M, figureYaw(pl.heading), clampHeadYaw(pl.headTurn, CAT_HEAD_YAW_MAX));
      });
      drawBatches(cats);
      // 膜：半透明，实体（带子、立杆、人、猫、家具）都画完之后再画；整台的按视深从远到近
      if (sim.space !== 'empty' && trajs) {
        const M = cam.matrix;
        const far = (a: MeshPlace, b: MeshPlace): number => M[6] * a.x + M[8] * a.z - (M[6] * b.x + M[8] * b.z);
        R.drawMeshAt('skin-stowed', skinStowed.sort(far), MEM_DARK, MEM_LITE, SKIN_ALPHA);
        R.drawMeshAt('skin-straight', skinStraight.sort(far), MEM_DARK, MEM_LITE, SKIN_ALPHA);
        R.drawMeshAt('skin-formed', skinFormed.sort(far), MEM_DARK, MEM_LITE, SKIN_ALPHA);
        for (const [id, places] of skinPerKey) R.drawMeshAt(id, places, MEM_DARK, MEM_LITE, SKIN_ALPHA);
        for (const l of skinLoose) R.drawDynamicMesh(l.data, MEM_DARK, MEM_LITE, SKIN_ALPHA, [l.place]);
      } else if (sim.space !== 'empty' && !shellOn) R.drawMeshAt('skin-stowed', skinStowed, MEM_DARK, MEM_LITE, SKIN_ALPHA);
      // 四类事件的连线（胸口高度），颜色照平面台架
      if (sim.links.length) {
        const byKind = new Map<EventKind, { a: Vec3; b: Vec3 }[]>();
        const y = ROOM.FLOOR_Y - 0.9 * UNITS_PER_M;
        for (const l of sim.links) {
          let segs = byKind.get(l.kind);
          if (!segs) byKind.set(l.kind, (segs = []));
          segs.push({ a: { x: l.x1 * UNITS_PER_M, y, z: l.y1 * UNITS_PER_M }, b: { x: l.x2 * UNITS_PER_M, y, z: l.y2 * UNITS_PER_M } });
        }
        for (const [kind, segs] of byKind) R.drawLines(segs, LINK_COLOR[kind], 0.004);
      }
    };

    /**
     * 小样的台上标签：每台一个字母，挂在台面上方（两层的挂在上层上方、斜的挂在最高处上方），随台子落下、收回走；
     * 与 gl3d 同一个投影（projectLogical → 画布 CSS 像素），台子收着时不显示。
     */
    const placeTags = (): void => {
      const root = tagsRef.current;
      if (!root || !vignette) return;
      const cr = canvas.getBoundingClientRect();
      const rr = root.getBoundingClientRect();
      const view = { m: cam.matrix, pivot: cam.pivotPoint, scale: cam.viewScale, pan: cam.pan, persp: 0 };
      for (const el of root.querySelectorAll<HTMLElement>('[data-u]')) {
        const u = Number(el.dataset.u);
        const d = u < sim.act.degree.length ? sim.act.degree[u] : 0;
        const y0 = tagY[u];
        if (!dualReady || d <= 0.02 || y0 === undefined || !rig.cells[u]) {
          el.style.opacity = '0';
          continue;
        }
        const above = Number(el.dataset.above) || 0;
        const c = rig.cells[u];
        const q = logicalToCss(projectLogical(view, { x: c.x, y: y0 - (above + 0.16) * UNITS_PER_M, z: c.z }), cr.width, cr.height);
        el.style.transform = `translate(${(cr.left - rr.left + q.x).toFixed(1)}px, ${(cr.top - rr.top + q.y).toFixed(1)}px) translate(-50%, -100%)`;
        el.style.opacity = String(Math.min(1, d * 2.5));
      }
    };

    // ── 规则读数（只在 /lab 的面板给了读数插槽时算；小样不算） ──
    const labels = new ReadoutLabels();
    const tracker = new ReadoutTracker(sim.t);
    const feed = new ReadoutFeed();
    let hits: RuleHit[] = [];
    let marks: ReturnType<typeof unitMarks> = [];
    /** 最近一条触发是哪一次、什么时候（墙钟）出现的：出现后 3 s 内那台的记号亮着 */
    let feedTop = 0;
    let feedTopAt = 0;
    let readoutAt = 0;
    const ruleLive = (): boolean => sim instanceof CohabitSim && sim.space === 'live';
    const readRules = (): void => {
      if (!(sim instanceof CohabitSim)) return;
      labels.sync(sim);
      if (!ruleLive()) {
        hits = [];
        marks = [];
        tracker.account(hits, sim.t);
        return;
      }
      const why = unitReasons(sim);
      hits = ruleReadout(sim);
      marks = unitMarks(why, langRef.current);
      tracker.account(hits, sim.t);
      feed.account(sim.t, why, hits);
      const top = feed.list[0]?.id ?? 0;
      if (top !== feedTop) {
        feedTop = top;
        feedTopAt = performance.now();
      }
    };
    const pushReadout = (): void => {
      if (!(sim instanceof CohabitSim)) return;
      const lng = langRef.current;
      setReadout({ snap: readoutSnapshot(hits, tracker, sim, labels, lng), feed: feed.list.map((e) => feedText(e, labels, lng)) });
      readoutAt = performance.now();
    };
    const resetRules = (): void => {
      labels.reset();
      tracker.reset(sim.t);
      feed.reset();
      hits = [];
      marks = [];
      feedTop = 0;
    };
    /**
     * 台上的规则记号：每台正在落的单元头顶一枚（与读数行同一个记号），挂在台面上方（两层的挂在上台上方）；
     * 读数里悬停或钉住一行时只留这一行的；悬停一条最近触发、或最近一条触发出现后 3 s 内，那一台的记号亮着。
     */
    const placeRuleTags = (): void => {
      const root = ruleTagsRef.current;
      if (!root) return;
      const on = showReadoutRef.current && ruleLive() && trajs !== null;
      root.style.display = on ? '' : 'none';
      if (!on) return;
      const cr = canvas.getBoundingClientRect();
      const rr = root.getBoundingClientRect();
      const view = { m: cam.matrix, pivot: cam.pivotPoint, scale: cam.viewScale, pan: cam.pan, persp: 0 };
      const focus = focusRowRef.current ?? pinnedRowRef.current;
      const now = performance.now();
      const hot = feedUnitRef.current ?? (feedTop && now - feedTopAt < 3000 ? feed.list[0]?.unit ?? null : null);
      const els = root.children;
      for (let u = 0; u < els.length; u++) {
        const el = els[u] as HTMLElement;
        const mk = marks[u];
        const d = u < sim.act.degree.length ? sim.act.degree[u] : 0;
        const y0 = tagY[u];
        if (!mk || d <= 0.02 || y0 === undefined || !rig.cells[u]) {
          el.style.opacity = '0';
          continue;
        }
        if (el.textContent !== mk.mark) el.textContent = mk.mark;
        if (el.dataset.kind !== mk.kind) el.dataset.kind = mk.kind;
        const isHot = hot === u;
        if (isHot) el.dataset.hot = '1';
        else delete el.dataset.hot;
        const above = roofOn[u] === 1 ? DESIGN.UPPER + DESIGN.PLATE : 0;
        const c = rig.cells[u];
        const q = logicalToCss(projectLogical(view, { x: c.x, y: y0 - (above + 0.16) * UNITS_PER_M, z: c.z }), cr.width, cr.height);
        el.style.transform = `translate(${(cr.left - rr.left + q.x).toFixed(1)}px, ${(cr.top - rr.top + q.y).toFixed(1)}px) translate(-50%, -100%)`;
        const dim = focus !== null && focus !== mk.row && !isHot;
        el.style.opacity = String(Math.min(1, d * 2.5) * (dim ? 0.15 : 1));
      }
    };

    let lastHud = '';
    const pushHud = (): void => {
      const s = sim.summary();
      const ready = vignette ? (dualReady ? 1 : trajs ? 0.5 + bakeP / 2 : bakeP / 2) : trajs ? 1 : bakeP;
      const beat = sim instanceof VignetteSim ? sim.beat() : null;
      const coUse = sim instanceof CohabitSim ? sim.coUse.count : 0;
      const key = `${Math.floor(s.t)}|${s.formed}|${roofed}|${coUse}|${s.ledger.counts.gaze}|${s.ledger.counts.warmth}|${s.ledger.counts.touch}|${s.ledger.counts.pass}|${Math.round(ready * 20)}|${beat ? beat.t : ''}`;
      if (key === lastHud) return;
      lastHud = key;
      setHud((h) => ({ ...h, t: s.t, formed: s.formed, roofed, coUse, counts: { ...s.ledger.counts }, bake: ready, beat, dur: sim instanceof VignetteSim ? sim.script.duration : 0 }));
    };

    bakeGroup(
      UNIT_TIERS,
      undefined,
      (p) => {
        bakeP = p;
      },
      (list) => {
        onBaked(list);
        render();
        pushHud();
      },
      COHABIT_BAKE_URL.tiers,
    );

    const step = (dt: number): void => {
      // 小样要两组轨迹都烘完才开演（茶几、腔、有顶的台都是两层的）
      const em = embedRef.current;
      if (trajs && (!vignette || dualReady) && runningRef.current && !em?.still) {
        let left = Math.min(MAX_SIM_DT, dt) * (em?.speed ?? timeRef.current);
        while (left > 1e-9) {
          const h = Math.min(MAX_SIM_DT, left);
          sim.step(h);
          left -= h;
        }
      }
      if (em && sim instanceof VignetteSim) {
        em.onTime?.(sim.t, sim.script.duration);
        if (sim.loops > 0) {
          sim.loops = 0;
          em.onEnd?.();
        }
      }
      cam.tick(dt);
      render();
      placeTags();
      if (hasReadoutRef.current) readRules();
      placeRuleTags();
      if (showReadoutRef.current && performance.now() - readoutAt > 120) pushReadout();
      pushHud();
    };

    const rebuild = (): void => {
      const before = layout;
      sim = newSim();
      if (sim.layout.units.length !== before.units.length || sim.layout.roomM !== before.roomM) relayout();
      looks = newLooks();
      bakeFurniture();
      resetBandCursors(cursors);
      tableTop.fill(TABLE_TOP.stand);
      roofOn.fill(0);
      planSet.fill(0);
      orders.fill(UNIT_ORDER);
      resetRules();
      lastHud = '';
      render();
      pushHud();
    };

    apiRef.current = {
      step,
      redraw: render,
      setSpace: (m) => {
        spaceKey = m;
        rebuild();
      },
      restart: () => {
        seed += 1;
        rebuild();
      },
      setVignette: (k) => {
        vigKeyNow = k;
        rebuild();
        if (embedRef.current) {
          // 每个小样有自己的视角：换的时候转回去
          const y = embedRef.current.aim?.yaw ?? RING_GRID_AXON.yaw;
          const [c, s, C, S] = [Math.cos(RING_GRID_AXON.pitch), Math.sin(RING_GRID_AXON.pitch), Math.cos(y), Math.sin(y)];
          cam.reset();
          cam.setOrientation([C, 0, S, s * S, c, -s * C, -c * S, s, c * C]);
          seek();
          render();
        }
      },
      viewTo: (k) => {
        viewKey = k;
        cam.setOrientation(ringGridViewMatrix(k as RingGridView));
        cam.retarget(COHABIT_PIVOT, cohabitCamScale(roomM, k as RingGridView));
        render();
      },
      viewHome: () => {
        cam.reset();
        viewKey = 'axon';
        cam.retarget(COHABIT_PIVOT, cohabitCamScale(roomM, viewKey));
        render();
      },
    };

    const onCtx = (ev: Event): void => ev.preventDefault();
    const onDown = (ev: PointerEvent): void => {
      cam.pointerDown(ev.pointerId, ev.clientX, ev.clientY, ev.button === 2);
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch {
        /* 合成事件无活跃 pointerId */
      }
    };
    const onMove = (ev: PointerEvent): void => cam.pointerMove(ev.pointerId, ev.clientX, ev.clientY);
    const onUp = (ev: PointerEvent): void => cam.pointerUp(ev.pointerId);
    // 正文里不接滚轮：页面照常滚
    const detachCamera = embedRef.current ? () => undefined : attachLabCamera(canvas, { wheel: (delta) => cam.wheel(delta), home: () => { setView('axon'); apiRef.current?.viewHome(); } });
    canvas.addEventListener('contextmenu', onCtx);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    render();
    pushHud();
    return () => {
      apiRef.current = null;
      disposed = true;
      worker?.terminate();
      if (idleId !== null) window.cancelIdleCallback(idleId);
      if (idleTimer !== null) clearTimeout(idleTimer);
      canvas.removeEventListener('contextmenu', onCtx);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      detachCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useBenchLoop(canvasRef, (dt) => apiRef.current?.step(dt), [], active);

  // 空间三档：换档 = 重建仿真（同一种子），首次由主 effect 建
  const spaceRef = useRef<SpaceMode | null>(null);
  useEffect(() => {
    if (spaceRef.current === null) {
      spaceRef.current = space;
      return;
    }
    if (spaceRef.current === space) return;
    spaceRef.current = space;
    apiRef.current?.setSpace(space);
  }, [space]);

  // 小样：换一个 = 换场地重摆（首次由主 effect 建）
  const vigRef = useRef<VignetteKey | null>(null);
  useEffect(() => {
    if (!vignette) return;
    if (vigRef.current === null) {
      vigRef.current = vigKey;
      return;
    }
    if (vigRef.current === vigKey) return;
    vigRef.current = vigKey;
    apiRef.current?.setVignette(vigKey);
  }, [vigKey, vignette]);

  // 正文里换一个小样：外层换 scene
  const embedScene = embed?.scene;
  const embedSceneRef = useRef(embedScene);
  useEffect(() => {
    if (embedScene === undefined || embedSceneRef.current === embedScene) return;
    embedSceneRef.current = embedScene;
    setVigKey(embedScene);
  }, [embedScene]);

  const goView = useCallback((k: ViewKey) => {
    setView(k);
    apiRef.current?.viewTo(k);
  }, []);

  const vt = VIG_COPY[lang];
  const vigMeta = [...VIGNETTES, ...STILL_SCENES].find((v) => v.key === vigKey)!;
  // 小样的标签与图例：每台在这件事里做什么、成什么形、用上了哪几台研究（形由 cohabit-design 给，见 cohabit-vignette）
  const vigTags = useMemo(() => {
    if (!vignette) return [];
    const s = vignetteScript(vigKey);
    const half = vignetteLayout(s.n).platR;
    const rows: { u: number; tag: string; design: UnitDesign; above: number; half: number }[] = [];
    s.units.forEach((x, u) => {
      if (!x) return;
      const d = x.design;
      const above = d.open !== null ? DESIGN.UPPER + DESIGN.PLATE : d.form.lift ? Math.max(...d.form.lift) : 0;
      rows.push({ u, tag: x.tag, design: d, above, half });
    });
    return rows.sort((a, b) => a.tag.localeCompare(b.tag));
  }, [vignette, vigKey]);
  const srcLine = (k: Source): string => `${SOURCES[k].lab} · ${lang === 'zh' ? SOURCES[k].zh : SOURCES[k].en}`;
  const canvas = <canvas ref={canvasRef} width={1400} height={1040} aria-label={embed ? embed.label : vignette ? vt.aria : t.aria} role={embed ? 'img' : undefined} />;
  const kicker = tx(vignette ? 'Lab 2-16 / Project II' : 'Lab 2-15 / Project II');
  if (embed)
    return (
      <div className="vig-embed">
        {canvas}
        <div ref={tagsRef} className="vig-embed__tags" aria-hidden="true">
          {vigTags.map((r) => (
            <span key={`${vigKey}-${r.u}`} data-u={r.u} data-above={r.above.toFixed(3)} style={{ opacity: 0 }}>
              {r.tag}
            </span>
          ))}
        </div>
      </div>
    );
  return (
    <div className={`lab-wrap${onLight ? ' on-light' : ''}${workspace && controls ? ' solid-workbench' : ''}`}>
      {!vignette && (
        <LabReadout>
          <RuleReadout
            lang={lang}
            snap={readout.snap}
            status={space === 'live' ? 'ok' : 'still'}
            pinned={pinnedRow}
            card={null}
            pickable={false}
            onHover={(row) => {
              focusRowRef.current = row;
            }}
            onPin={(row) => {
              const next = pinnedRowRef.current === row ? null : row;
              pinnedRowRef.current = next;
              setPinnedRow(next);
            }}
            onCloseCard={() => undefined}
            feed={readout.feed}
            onFeedHover={(u) => {
              feedUnitRef.current = u;
            }}
          />
        </LabReadout>
      )}
      <div className="lab-fig">
        {workspace && controls ? <div className="solid-map">{canvas}</div> : canvas}
        {vignette ? (
          <div ref={tagsRef} className="vig-tags" aria-hidden="true">
            {vigTags.map((r) => (
              <span key={`${vigKey}-${r.u}`} data-u={r.u} data-above={r.above.toFixed(3)} style={{ opacity: 0 }}>
                {r.tag}
              </span>
            ))}
          </div>
        ) : null}
        {readoutSlot !== undefined && !vignette ? (
          <div ref={ruleTagsRef} className="vig-tags rule-tags" aria-hidden="true">
            {Array.from({ length: hud.total }, (_, u) => (
              <span key={u} style={{ opacity: 0 }} />
            ))}
          </div>
        ) : null}
        <div className="lab-hud tl">
          <div style={{ color: 'var(--accent-2)' }}>{kicker}</div>
          <div>{vignette ? vt.title : t.title}</div>
          <div className="dim">{vignette ? vt.sub(lang === 'zh' ? vigMeta.zh : vigMeta.en, vigMeta.n, hud.field) : t.sub(hud.side, hud.roomH)}</div>
        </div>
        {vignette ? (
          <div className="lab-hud br" style={{ maxWidth: '46%', textAlign: 'right' }}>
            {hud.bake < 1 ? (
              <div className="dim">{vt.baking(hud.bake)}</div>
            ) : (
              <>
                <div className="dim">{vt.clock(hud.t, hud.dur)}</div>
                <div>{hud.beat ? (lang === 'zh' ? hud.beat.zh : hud.beat.en) : ''}</div>
              </>
            )}
          </div>
        ) : (
          <div className="lab-hud br">
            <div className="dim">{hud.bake < 1 ? t.baking(hud.bake) : t.line(hud.t, hud.formed, hud.total, hud.counts, hud.roofed, hud.coUse)}</div>
          </div>
        )}
        <div className="lab-hud bl dim" style={vignette ? { maxWidth: '46%' } : undefined}>{hud.note ? tx('3D preview unavailable') : vignette ? vt.hint : controls ? t.hintCtl : t.hint}</div>
      </div>
      {vignette ? (
        <div className="vig-legend">
          <div className="vig-legend__head">{vt.legend}</div>
          <ol>
            {vigTags.map((r) => (
              <li key={`${vigKey}-${r.u}`}>
                <b className="vig-legend__tag">{r.tag}</b>
                <div>
                  <div>
                    {roleName(r.design, lang)} <span className="vig-legend__form">· {formText(r.design, lang, r.half)}</span>
                  </div>
                  {r.design.uses.map((k) => (
                    <div key={k} className="vig-legend__src">
                      {srcLine(k)}
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <div className="vig-legend__foot">{vt.every(srcLine('square'))}</div>
        </div>
      ) : null}
      {controls ? (
        <div className="lab-ctl lab-ctl--tiered">
          <div className="lab-ctl__row lab-ctl__solve">
            {vignette ? (
              <div className="grp">
                <LabControlLabel help={['六个小样：坐下，把地上的猫引过来（3×3）、茶几兼猫台（3×3）、两台连成一条腔（2×2）、站桌下给猫一层（2×2）、先低后高（2×2）、交叉点让路（2×2）。每台的形由对应函数按之前的研究给出，台上的字母对图例。', 'Six small studies: sitting down draws a cat up from the floor (3×3), coffee table and cat shelf (3×3), two units forming one cavity (2×2), a shelf under the standing counter (2×2), low half then high half (2×2), giving way at a crossing (2×2). Each unit’s shape is worked out from the earlier labs by one function; the letters on the units match the legend.']}>{vt.pick}</LabControlLabel>
                <span className="seg">
                  {VIGNETTES.map((v) => (
                    <button key={v.key} type="button" className={v.key === vigKey ? 'active' : undefined} onClick={() => setVigKey(v.key)}>
                      {lang === 'zh' ? v.zh : v.en}
                    </button>
                  ))}
                </span>
              </div>
            ) : (
              <div className="grp">
                <LabControlLabel help={['三档对照：会动的单元 / 单元钉死（偶数行落着）/ 空房间。', 'Three spaces to compare: live units, units fixed (even rows formed), an empty room.']}>{t.space}</LabControlLabel>
                <span className="seg">
                  {SPACE_MODES.map((m) => (
                    <button key={m.key} type="button" className={m.key === space ? 'active' : undefined} onClick={() => setSpace(m.key)}>
                      {lang === 'zh' ? m.zh : m.en}
                    </button>
                  ))}
                </span>
              </div>
            )}
          </div>
          <div className="lab-ctl__row">
            <div className="grp">
              <LabPause lang={lang} paused={!running} onChange={(p) => { runningRef.current = !p; setRunning(!p); }} />
              <button type="button" onClick={() => { apiRef.current?.restart(); runningRef.current = true; setRunning(true); }}>
                {t.reset}
              </button>
            </div>
            <div className="grp">
              <label title={lang === 'zh' ? '单元的外表面；关掉可看里面的带子、键与带间的膜' : 'The units’ outer surface; turn it off to see the bands, keys and membranes inside'}>
                <input
                  type="checkbox"
                  checked={shell}
                  onChange={(e) => {
                    shellRef.current = e.target.checked;
                    setShell(e.target.checked);
                    apiRef.current?.redraw();
                  }}
                />
                {t.shell}
              </label>
            </div>
            <div className="grp">
              <LabControlLabel help={['仿真播放倍速。', 'Simulation playback rate.']}>{t.time}</LabControlLabel>
              <span className="seg">
                {(vignette ? VIG_TIME_SCALES : TIME_SCALES).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={k === timeScale ? 'active' : undefined}
                    onClick={() => {
                      timeRef.current = k;
                      setTimeScale(k);
                    }}
                  >
                    ×{k}
                  </button>
                ))}
              </span>
            </div>
            {/* 视角搬到底栏（LabCtl）；底栏「归位」= 这里原来那颗 */}
            <LabViewDock>
              <LabControlLabel help={['切换轴测、正面、侧面或顶视图，不改变模型。', 'Switch camera views without changing the model.']}>{t.view}</LabControlLabel>
              <span className="seg">
                {VIEWS.map((v) => (
                  <button key={v.key} type="button" className={v.key === view ? 'active' : undefined} onClick={() => goView(v.key)}>
                    {tx(v.label)}
                  </button>
                ))}
              </span>
            </LabViewDock>
          </div>
        </div>
      ) : null}
    </div>
  );
}
