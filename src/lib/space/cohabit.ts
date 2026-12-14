/**
 * 项目二 · 人猫同台（Lab 2-14，2026-10-06 开工：待办第一步 1–3 + 第二步 4–5 —— 两种代价 · 五条规则 ·
 * 四类相遇事件 · 人与猫在同一间房、同一片单元）——纯模型零 DOM。
 *
 * 这台把此前分开的两台接到一起：2-11 的访客（地面走、视野留痕迹、让位）与 2-12 的住户猫（住在单元上、
 * 脚下钉住、下一落点先成形）共用**同一个痕迹读数与同一组单元**。机制一个数不改——痕迹 / 读法 / 响应 /
 * 行走 / 让位全部引用 unit-activation（同一份 TraceField / Catchment / Activation / Walker）。
 * 这里新写的是**规则层**（项目二_空间规则草案.md §3 §4 §6，作者 2026-10-04 / 10-06 拍板）：
 *
 *   通行代价（§3.1，两档）：程度 ≥ WALL_AT 的单元对人 = 墙，只能绕；对猫不是障碍（猫在单元上活动）。
 *     人沿过道图走（格线交叉点为节点），BFS 绕开墙。
 *   停留代价（§3.2）：人对人——站着时另一访客进到陌生人距离 1.35 m 以内就走（42 国调查，日志 2026-07-27）；
 *     猫对人——最近访客 < 1 m 算代价 1（Mertens & Turner 1988 的 1 m 档，日志 2026-07-28），能忍 TOLERATE 秒，
 *     超过就退到离人最远的邻格，之后 LATENCY 秒内不再选靠人的落点（C1/C6 潜伏期的演示值）；
 *     有人站着盯着它看（专注驻留）时，按 APPROACH_P 的几率走到台面边缘靠近那个人（1/3 取自
 *     M&T「人主动互动时接触占三分之一」——**是时间占比不是概率，这里当演示映射用，标推断**）。
 *   五条规则（§4）：R1 空间只写单元状态；R2 个体只读两个代价；R3 去向是个体自己选的；R4 目的只按
 *     四类事件评；R5 谁都不被困住——要成墙的单元若切断任一在场访客到任一门的路，就钉在墙线以下不落。
 *   空间的目的（§6 第 1 条，促成人猫相遇，**建议写法、待作者过目**）：对每只猫，它的四邻里人的痕迹读数
 *     最高的那一格由空间补满读数——把猫能走的路铺向人多的地方；去不去仍是猫的事（R3）。
 *   四类相遇事件（正文「交互事件的形式化定义」）：共视 = 双方互相看着对方（站方口径：各自视线对准对方
 *     ±GAZE_HALF，≤ GAZE_D，持续 ≥ 1 s）· 共温 = 一方在另一方 0.5–1.5 m 带内停留 ≥ 2 s 无接触 ·
 *     共触 = 距离 < 0.5 m（舒适带的内缘，升级态）· 交接 = 一方走着穿过另一方的 1.5 m 身体域。
 *     空事件要「招引」这个动作，人的行为预设里没有，**不记**。
 *
 * 三档「空间」给对照（待办第 6 条）：live 会动 · fixed 钉死（隔行落下，连通性不受影响）· empty 空房间
 *   （没有单元，猫在地面走）。基准钉哪个形态直接影响结论，这里写明：fixed = 偶数行全落。
 *
 * 演示装置不是行为规则：访客的漫步（随机目标 + 站 8–45 s + 一半几率去看猫）、猫的节奏（坐 3 s / 卧 18 s）
 * 与各个秒数常量都是演示值，带种子逐位可复现（守门用）。
 *
 * 触发两档（作者 2026-10-07：「以可以坐的地方作为据点，人有行走、站定、坐着的状态区别，行走不触发，坐着
 * 全力触发，站定按条件部分触发……引导的重心放在猫身上」+「先以 8×8 设计，座位不贴墙、摆在空间中间」）：
 *   trace 痕迹（旧口径，模块默认 ⇒ 守门与对照逐位不变）：视野留痕迹，单元跟痕迹，S2 把猫的路铺向人多处。
 *   posture 走 · 站 · 坐（台架默认）：房间里摆家具（COHABIT.SEATS，标准布置四张沙发两把椅子），家具上方也挂着单元；人**走着不触发**、
 *     **站定**（停住满 3 s 且看着一只猫）空间朝他给猫铺**一步**、**坐着**空间从最近一只猫脚下一步一步铺到
 *     这个座位前方那台（离座位 1.0–1.5 m = 猫不付停留代价、又在共温带里）。地面不再留痕迹。
 *     猫仍自己决定走不走（R3）：它优先走空间递过来的那一台（坐满 3 s 就可能挪过去），不走就照旧卧着。
 */
import { RING } from './skin-ring';
import { SQUARE, SQUARE_PEAK, buildSquareOrder, squareHalfSide } from './skin-square';
import { ringOuter } from './skin-grid';
import {
  Activation,
  PLAN,
  TraceField,
  Walker,
  blockedUnits,
  buildCatchment,
  keepOut,
  nearestUnit,
  planLayout,
  unitInputs,
  wrapAngle,
  type Catchment,
  type PlanLayout,
  type PlanUnit,
  type Reading,
  type ResponseMode,
} from './unit-activation';
import { makeRng } from './crowd-plan';
import { CAT_DEMO } from './cat-rules';

export type SpaceMode = 'live' | 'fixed' | 'empty';
export const SPACE_MODES = [
  { key: 'live', zh: '会动的单元', en: 'Live units' },
  { key: 'fixed', zh: '单元钉死', en: 'Fixed units' },
  { key: 'empty', zh: '空房间', en: 'Empty room' },
] as const satisfies readonly { key: SpaceMode; zh: string; en: string }[];

/** 让路两档（台架控件与差分清单同源）：只收挡路的带 = COHABIT.FACES；整个单元 = 2-11 的让位闸（旧口径） */
export type FaceMode = 'bands' | 'whole';
export const FACE_MODES = [
  { key: 'bands', zh: '只收挡路的带', en: 'only the bands in the way' },
  { key: 'whole', zh: '整个单元', en: 'whole unit' },
] as const satisfies readonly { key: FaceMode; zh: string; en: string }[];

/** 猫的常量（COHABIT.CAT 的可改副本）：每个仿真一份，台架 / 研究脚本按方案换 */
export type CatCfg = { [K in keyof typeof COHABIT.CAT]: number };

export type GuideTarget = 'meet' | 'side' | 'meetThenSide';
export interface GuideCfg {
  target: GuideTarget;
  sideAfter: number;
  /** 整条路一次铺好（true）还是一次只落下一步（false，§11 的做法） */
  whole: boolean;
}
export const GUIDE_TARGETS = [
  { key: 'meet', zh: '座位前方', en: 'in front of the seat' },
  { key: 'side', zh: '座位旁边', en: 'beside the seat' },
  { key: 'meetThenSide', zh: '先前方再旁边', en: 'front, then beside' },
] as const satisfies readonly { key: GuideTarget; zh: string; en: string }[];

/** 触发两档（台架「规则」开关与差分清单同源）：「走 · 站 · 坐」 = COHABIT.SEATS；痕迹 = 旧口径（模块默认） */
export type TriggerMode = 'posture' | 'trace';
export const TRIGGER_MODES = [
  { key: 'posture', zh: '走 · 站 · 坐', en: 'Walk, stand, sit' },
  { key: 'trace', zh: '痕迹（旧）', en: 'Trace (earlier)' },
] as const satisfies readonly { key: TriggerMode; zh: string; en: string }[];

/**
 * 案例页「设计立场」「对照结果」两节里那几组数的场景（2026-10-25）。Lab 2-14 一键按它重开一场，
 * 起始布置走 populateCohabit、种子取对照 32 个种子里的第一个（101）：台架上一场 = 对照里的一个种子，不是均值。
 *   trace：起点（单元跟随痕迹）在 4×4 下的对照，scripts/cohabit/compare.mjs 300 32 3 1 4 1 - trace
 *   crowd3 / 6 / 12：现行规则的三档客流，与 scripts/cohabit/case-compare.mjs 的 SCENES 同（守门对 cohabit-compare.data.json）
 * 格数 8 = COHABIT.SEATS.GRID（「走 · 站 · 坐」规则只有 8×8）。
 */
export const CASE_SEED = 101;
export const CASE_SCENES = [
  { key: 'trace', trigger: 'trace', grid: 4, people: 3, cats: 1, zh: '起点 · 痕迹 4×4 · 3 人 1 猫', en: 'Starting rule · trace 4×4 · 3 people, 1 cat', btnZh: '起点 · 痕迹', btnEn: 'Starting rule' },
  { key: 'crowd3', trigger: 'posture', grid: 8, people: 3, cats: 1, zh: '3 人 1 猫', en: '3 people, 1 cat', btnZh: '3 人 1 猫', btnEn: '3 people, 1 cat' },
  { key: 'crowd6', trigger: 'posture', grid: 8, people: 6, cats: 2, zh: '6 人 2 猫', en: '6 people, 2 cats', btnZh: '6 人 2 猫', btnEn: '6 people, 2 cats' },
  { key: 'crowd12', trigger: 'posture', grid: 8, people: 12, cats: 3, zh: '12 人 3 猫', en: '12 people, 3 cats', btnZh: '12 人 3 猫', btnEn: '12 people, 3 cats' },
] as const satisfies readonly { key: string; trigger: TriggerMode; grid: number; people: number; cats: number; zh: string; en: string; btnZh: string; btnEn: string }[];
export type CaseScene = (typeof CASE_SCENES)[number];

export type EventKind = 'gaze' | 'warmth' | 'touch' | 'pass';
export const EVENT_KINDS = [
  { key: 'gaze', zh: '共视', en: 'Co-gaze' },
  { key: 'warmth', zh: '共温', en: 'Co-warmth' },
  { key: 'touch', zh: '共触', en: 'Contact' },
  { key: 'pass', zh: '交接', en: 'Crossing' },
] as const satisfies readonly { key: EventKind; zh: string; en: string }[];

export const COHABIT = {
  /** 2-8 那间、4×4 真实单元（待办第 4 条） */
  GRID_DEF: 4,
  /** 人数上限：6 → 12（作者 2026-10-08「人多档取 12 人」；Hirsch 等 2025 那家猫咖 60 m² 的厅同时最多 14 位，按面积
   *  换到这间 44 m² 约 10 位，12 位略挤于它） */
  MAX_PEOPLE: 12,
  /** 猫数上限：3 → 8（作者 2026-11-08 把标准场景改成 6 人 4 猫，「把猫的上限放开」） */
  MAX_CATS: 8,
  /** 人对人的三档距离（m）：42 国近体距离调查（日志 2026-07-27）；猫咖访客彼此是陌生人 ⇒ 用 stranger */
  PERSON_D: { stranger: 1.35, familiar: 0.92, close: 0.32 },
  /** 猫对人：Mertens & Turner 1988 的 1 m 档（日志 2026-07-28）；0.78 是「人不理猫时猫在 1 m 外的时间占比」，
   *  只当 HUD 的参照读数，**不进规则** */
  CAT_NEAR: 1.0,
  CAT_FAR_SHARE_REF: 0.78,
  /** 舒适带（正文「共温」0.5–1.5 m）；< near = 接触 */
  BAND: { near: 0.5, far: 1.5 },
  /** 共视口径（站方）：距离上限、人与猫各自视线对准对方的半角 */
  GAZE_D: 3.0,
  GAZE_HALF: { person: (25 * Math.PI) / 180, cat: (35 * Math.PI) / 180 },
  /** 事件最短持续（s）：共视 1、共温 2 */
  MIN_S: { gaze: 1, warmth: 2 },
  /** 单元程度 ≥ 这个值对人算墙（演示值；规则草案 §3.1 待定项，建议与成形同一阈值 ⇒ 这里取一半） */
  WALL_AT: 0.5,
  /** 猫（演示值，除 bodyR / 速度取 Lab 2-12 的既有数） */
  CAT: {
    bodyR: 0.14,
    speed: CAT_DEMO.walkSpeed,
    prepare: 1,
    /** 代价 1 能忍多久（s）：没人理 / 有人在看着它 */
    tolerate: 6,
    tolerateAttended: 14,
    /** 退开后多久不再选靠人的落点（s）——C1/C6 潜伏期的演示值 */
    latency: 15,
    /** 有人专注驻留时，猫靠过去的几率（M&T 1/3，推断） */
    approachP: 1 / 3,
    /** 没人看它时，猫走到一个静止访客 passiveD 处停下的几率（每秒判一次）——M&T 1988 被动条件：人坐着看书、
     *  不理猫，猫仍有 22% 的时间在 1 m 内、接触只占 2%。模块默认 0 = 不启用（旧口径逐位不变） */
    passiveP: 0,
    passiveD: 0.75,
    /** 有人看着时靠过去，停在 passiveD 处（不接触）的那一份——M&T 主动条件：1 m 内 66% 里接触占 33%、
     *  另一半停在 0.5–1 m。模块默认 0 = 都走到跟前（旧口径） */
    approachMid: 0,
    /** 靠近完一段之后走开去别处的几率（其余留在原地坐卧）——M&T 主动条件里猫 66% 的时间待在 1 m 内，
     *  要猫靠近后多留一会儿。模块默认 = roamP（旧口径逐位不变） */
    roamAfterApproach: 0.5,
    /** 台上的猫「靠近」怎么走：0 = 只挪到本台边缘（旧口径）；1 = 沿已经落着的台一台一台走到离那个人最合适的
     *  那台再挪到台边——与地面上的猫「朝人走过去」同一条规则（2026-10-07 第二轮查明两种地面口径不一致后加） */
    approachTravel: 0,
    /** 走在半路、下一台还在往下落时最多等多久（s） */
    homeWait: 3,
    /** 人群中的开阔处停留代价（作者 07-27 日志定性：「猫可以走到人群中的开阔处，但不会久留」；Hirsch 2025 的方向：
     *  客流高时猫上高处）——只作用于地面上的猫：1.5 m 内每多一位访客（第二位起），能忍的秒数乘一次这个数。
     *  没有实测数，模块默认 1 = 不启用；研究里做敏感性扫描 */
    crowdTolMul: 1,
    /**
     * 休息与醒着两层节奏（2026-11-27 试验，默认 0 = 不启用，逐位不变）：猫在「醒着」与「休息」之间交替，各取 min–max（s）。
     * 休息 = 卧着不动：不靠近人、不接递过来的台、不换位置；人在 1 m 内忍够了照旧退开，退开即醒。醒着 = 原有的全部规则
     * （Mertens 与 Turner 那组数是对醒着的猫标的）。时长另用一串随机数。
     */
    restMin: 0,
    restMax: 0,
    awakeMin: 0,
    awakeMax: 0,
    /**
     * 猫能下地（`catFloor` 开着时：会动 / 钉死两档的猫也能下地，作者 2026-10-08）。每次「去哪」的决定（换格、退开）先选层：
     * 上台的几率 = logistic(upBias + upCrowd · n)，n = 猫 1.5 m 内的访客数。方向来自 Hirsch 等 2025（同一家猫咖：客流高
     * 时猫多在层架上、客流低时地面与家具偏多），幅度没有实测——upBias 按「钉死档（= 有固定层架的普通猫咖）· 6 人时
     * 台上时间 ≈ 49%」标定（Hirsch 的「高层 49.3%」，原文没写清分母），upCrowd 做敏感性扫描。
     * 下来不费力；上去：从家具（沙发 / 椅子）上借道 = 只等 prepare，从地面直接跳 1.1 m 以上的台 = 多等 jumpUpS 秒
     * （Sicuto de Oliveira 等 2015：挂在 1.0 m 的躲藏箱没有一只猫用，作者推测是跳的代价）。被人看着要靠近时：落着的台
     * 能把它送到离那个人 platformSlack 以内就走台，否则下地走过去（与空房间同一条规则）。模块默认 0 = 不起作用
     */
    upBias: 0,
    upCrowd: 0,
    jumpUpS: 10,
    /** 上台候选：离猫多远以内的台（m） */
    upReach: 2,
    /** 台上走得到「离那个人 stop 处」的误差容许（m）：超过就下地走过去 */
    platformSlack: 0.3,
    /** 坐 / 卧（Lab 2-12 演示值） */
    sit: CAT_DEMO.sitSeconds,
    lie: CAT_DEMO.lieSeconds,
    /** 卧完有多大几率换一格（演示值） */
    roamP: 0.5,
    /**
     * 坐着的人身边给猫多成一层的台（有顶的半边、茶几上面那层，见 CohabitOpts.roof）：猫坐满后，旁边落着的台里有这样的，
     * 走过去的几率乘这个比值（0.5 × 1.66 = 0.83）。
     * 出处：Parrales Zambrano 等 2024（Centro Sur 8(3):145–165），30 只同处一室的收容所猫，箱子被用 282 次、层板 170 次。
     * 只有 CohabitOpts.roof 给了才起作用（作者 2026-11-28「用 0.83 写」）。
     */
    roofPull: 282 / 170,
    /** 等落点成形最多等多久（s），空间不给就另选 */
    waitMax: 10,
  },
  /** 访客（演示值，步速与站立时长取 Lab 2-11） */
  VISITOR: {
    speed: 0.7,
    pause: { min: 8, max: 45 },
    /** 下一站有多大几率去看猫（猫咖访客是来看猫的） */
    toCatP: 0.5,
    /** 看猫站多久（s） */
    watch: { min: 10, max: 30 },
    /** 别人进到 1.35 m 以内要持续这么久才走（s；「上升的快慢」草案待定，演示值） */
    crowdS: 2,
  },
  /**
   * 让路只收挡路的带（作者 2026-10-07「人从两个单元之间穿过，只收相对的两个面就够了」+「松键之后多余的布可以往上去，
   * 就像它还没成型之前那样」= 引擎一条带一条带的回程 `retractStep(1.0)`，布沿杆收直、挑出回到芯半径）：
   * 一个单元 BANDS 条带（与圆筒环同 20 条、18° 一条），**挡在人身边或人路上的带各自收回到芯上，其余照落**；
   * 猫身下的带不收。让位从「整个单元落不落」变成「这一条带落不落」，R5 从「不许落」变成「开一道门」。
   * 模块默认关（守门与对照的旧口径逐位不变），台架默认开。
   */
  FACES: {
    BANDS: 20,
    /** 收回 / 落回的速率（程度 / 秒）：与单元跟随档同一对数——收回 = 放、落回 = 收（回程快慢作者 10-06「不纠结」） */
    open: PLAN.RESPONSE.fall,
    close: PLAN.RESPONSE.rise,
    /** 沿路线提前开门：路程 = 步速 × 收回时长 + 这个余量（m）——人走到门口门正好开 */
    ahead: 0.5,
    /** 猫身周围再多护住的距离（m）：猫身下与它要去的那几条带不收 */
    catMargin: 0.1,
    /** 门没开就在门口等；等超过这么久（s）就另选路（猫可能在计划之后坐到了门上） */
    waitMax: 4,
  },
  /**
   * 「走 · 站 · 坐」（触发档 posture，作者 2026-10-07）。家具是**独立的一层**（作者同日纠正「不会因为座椅摆在那，那边的
   * 单元就被取消掉」）：单元照常挂在家具上方，家具只挡地面上的人走；有人坐下时，平台盖到他头顶的那几台不落
   * （平台底离地 1.08 m，低于坐着的头顶 ≈1.25 m）。家具可以加减、拖动；下面这套是**标准布置**——摆在房间中间、
   * 不贴墙，像真实猫咖的散座：四件分在四个象限、点对称，两扇门之间那条横向过道留空。「走 · 站 · 坐」只在 8×8 下用
   * （4×4 的一台平台 ⌀1.04 m，一张沙发底下就压着一整台）。
   */
  SEATS: {
    GRID: 8,
    /** 标准布置：at = 8×8 过道格距的倍数（房间中心为原点，y 向下），face = 坐着的人朝哪。
     *  进深方向多挪 0.1 格：前缘离前一排过道交叉点 0.27 m（≥ 身体半径 0.22），人能站到座位跟前再坐下 */
    // 2026-10-08 加座（作者「要」：人多档 12 人，6 个座不够）：两把椅子换成沙发、两把椅子挪到上下正中，
    // 四张沙发 + 两把椅子 = 10 座，仍点对称、离墙 ≥ 0.83 m、两门之间的横向过道留空。旧布置（两沙发两椅 6 座）见 git
    FURNITURE: [
      { kind: 'sofa', at: [-2, -2.1], face: [0, 1] },
      { kind: 'sofa', at: [2, -2.1], face: [0, 1] },
      { kind: 'sofa', at: [2, 2.1], face: [0, -1] },
      { kind: 'sofa', at: [-2, 2.1], face: [0, -1] },
      { kind: 'chair', at: [0, -3.5], face: [0, 1] },
      { kind: 'chair', at: [0, 3.5], face: [0, -1] },
    ],
    /**
     * 单元铺满整间房时的标准布置（cover: 'room'）：at = 格距（房间 / 8 = 0.83 m）的倍数，face 可斜放。2026-11-08 重排（作者「有点松散，
     * 不太符合正常猫咖」+「增加椅子和沙发的数量，并多样化它们的角度」）——旧布置是 10-27 按「前缘离交叉点 0.27 m、每座一个入口」排的：
     * 四张沙发各自对着一张茶几、背后离墙 0.6 m，两把餐椅侧放在房间中间，看不出组。新布置照三条资料排（出处见 项目二_人猫同台lab.md §14.26）：
     *   - 座位成组、围着桌子坐，不沿墙排成一排也不散放单件：Sommer 与 Ross 1958 在一间老年病房的日间室把沿墙一排的椅子
     *     改成围小桌的小组，短暂与持续的交谈都变多（Osmond 1957 把前者叫离心式、后者叫向心式座位）。
     *   - 会客组靠墙、中间留给猫和走动：猫咖案例普遍把客席放在周边，中间是猫的活动区与猫爬架（Meow Parlour 沿墙卡座 + 中央木树；
     *     恵比寿 2009 年那家「客席は隅っこ」）。
     *   - 走动绕着组走、不穿过组：主通道约 0.8–0.9 m（HGTV「3 英尺」、Coohom「30–36 英寸」，都是行业惯例），格距 0.83 m 正好
     *     一条；两扇门口各留一格缓冲。
     * 排法（点对称，左上 = 右下转 180°，右上 = 左下）：
     *   - 左上：转角 L 形会客区——两张双人沙发分别靠上墙、左墙，共用转角前那一台（−1.5, −1.5 格）当茶几，4 座。
     *   - 右上：右墙一张双人沙发 + 一张斜放 45° 的单人沙发，两件共用一台茶几（1.5, −1.5 格），3 座；墙角一张靠墙二人桌
     *     （两把餐椅隔最外一排的单元对坐，那台当餐桌），2 座。
     *   - 中间：一张小桌配一把面朝房间中心的餐椅（−0.5, −0.5 格那台当桌子），1 座。
     *   六张双人沙发 + 两张单人沙发 + 六把餐椅 = 20 座（原来 10 座），茶几 0.42 m、餐桌 0.74 m 两种桌高都在。
     * 格子定死的几件：沙发背后离墙 0.48 m（茶几规则要台边离沙发前缘 ≤ 0.46 m，台心又只能在格心，贴墙放茶几就远到 0.88 m）；
     * L 形两张沙发之间的墙角围出一个人到不了的交叉点（furnishRoom 按死角处理，真实店里那个角放猫爬架）；
     * 二人桌两把餐椅、中间那把餐椅的椅心正好落在格心（离桌心 0.83 m，台边离靠背 0.70 m）——再近一点就把旁边的交叉点挤成站不了人。
     * 代价（§14.26 实测）：座位多了、人坐得散，按「人 × 猫」成对累加的共温比旧布置少（6 人 2 猫 655 → 488 s），由作者定取舍。
     */
    FURNITURE_ROOM: [
      // 左上：转角 L 形会客区，两张双人沙发共用茶几（单元 −1.5, −1.5 格；台边离沙发前缘 0.45 m）
      { kind: 'sofa', at: [-1.5, -2.944212], face: [0, 1] },
      { kind: 'sofa', at: [-2.944212, -1.5], face: [1, 0] },
      // 右上：右墙双人沙发 + 斜放 45° 的单人沙发，共用茶几（单元 1.5, −1.5 格）。单人沙发朝着台角：台角离前缘 0.38 m
      { kind: 'sofa', at: [2.944212, -1.5], face: [-1, 0] },
      { kind: 'armchair', at: [0.415479, -2.584521], face: [Math.SQRT1_2, Math.SQRT1_2] },
      // 右上墙角：靠墙二人桌（桌 = 单元 2.5, −3.5 格），两把餐椅左右对坐
      { kind: 'chair', at: [1.501701, -3.5], face: [1, 0] },
      { kind: 'chair', at: [3.498299, -3.5], face: [-1, 0] },
      // 中间：一张小桌（单元 −0.5, −0.5 格）配一把餐椅，坐的人面朝房间中心
      { kind: 'chair', at: [-1.498299, -0.5], face: [1, 0] },
      // 右下 = 左上转 180°
      { kind: 'sofa', at: [1.5, 2.944212], face: [0, -1] },
      { kind: 'sofa', at: [2.944212, 1.5], face: [-1, 0] },
      // 左下 = 右上转 180°
      { kind: 'sofa', at: [-2.944212, 1.5], face: [1, 0] },
      { kind: 'armchair', at: [-0.415479, 2.584521], face: [-Math.SQRT1_2, -Math.SQRT1_2] },
      { kind: 'chair', at: [-1.501701, 3.5], face: [-1, 0] },
      { kind: 'chair', at: [-3.498299, 3.5], face: [1, 0] },
      { kind: 'chair', at: [1.498299, 0.5], face: [-1, 0] },
    ],
    /** 尺寸（m）：w 沿宽、d 进深；seats = 座位离中线的偏移；座位点 = 坐着的人躯干中心 = 家具中心往前 SEAT_IN
     *  （负 = 往靠背那边：人靠着靠背坐，躯干在靠背前约 0.25 m；首版取 +0.1 等于坐在沙发前沿，2026-10-07 改正） */
    KINDS: {
      sofa: { w: 1.4, d: 0.8, seats: [-0.35, 0.35] },
      chair: { w: 0.75, d: 0.75, seats: [0] },
      armchair: { w: 0.75, d: 0.75, seats: [0] },
    },
    SEAT_IN: -0.15,
    /**
     * 按人体工学重定的尺寸（2026-10-27，作者「沙发和椅子的大小参考人体工学数据」）。只给单元铺满整间房的那套（Lab 2-15，
     * FurnSpec.ergo）——2-14 与案例页对照图仍按上面那套跑，改它们会让正文引用的读数跟着变。
     * 沙发（QB/T 1952.1 分级表：双人座前宽 ≥ 0.96 m、座深 0.48–0.60、座前高 0.37–0.48）：外形不变 1.40 × 0.80；
     *   扶手各 0.12 ⇒ 扶手之间 1.16，两座中心 ±0.29；靠背 0.20 厚 ⇒ 座深 0.60；躯干中心在靠背前 0.12 ⇒ 座位点在中心后 0.08。
     * 椅子：原来 0.75 见方是单人扶手椅的尺寸、配不上桌子，改成餐椅 0.50 × 0.52（座深 0.42 小于国人坐深第 5 百分位附近，
     *   膝窝不顶座面前缘）；靠背 0.04 ⇒ 座位点在中心后 0.10。
     */
    KINDS_ERGO: {
      sofa: { w: 1.4, d: 0.8, seats: [-0.29, 0.29], seatIn: -0.08, back: 0.12 },
      chair: { w: 0.5, d: 0.52, seats: [0], seatIn: -0.1, back: 0.12 },
      // 单人沙发（扶手椅，2026-11-08 加：作者「增加椅子和沙发的数量，多样化它们的角度」）：与双人沙发同一副做法——座高 0.43、
      // 座深 0.60（靠背 0.20）、扶手 0.12 宽，外形 0.80 见方 ⇒ 扶手之间 0.56（QB/T 1952.1 单人座前宽 ≥ 0.48）；配茶几，
      // 能和双人沙发共用一张茶几，斜着围过去成一组
      armchair: { w: 0.8, d: 0.8, seats: [0], seatIn: -0.08, back: 0.12 },
    },
    /** 家具离墙、彼此之间至少留多远（m） */
    GAP: 0.05,
    /** 站定的部分触发：停住满这么久（s）、且看着一只猫（≤ GAZE_D、视线 ±GAZE_HALF.person）⇒ 空间朝这个人给猫铺一步 */
    STAND_S: 3,
    /** 漫步时选座的几率（有空座时；演示值） */
    SIT_P: 0.5,
    /** 坐多久（s；演示值） */
    SIT: { min: 90, max: 240 },
  },
  /**
   * 人坐下，面前那台落下来当桌子（作者 2026-10-27「不是随便落下来的，应该有相应规则」）。只给人体工学那套家具
   * （FurnSpec.ergo，单元铺满整间房的 Lab 2-15）；2-14 与案例页对照图没有这条。规则按「谁 · 哪一台 · 什么时候」三件定：
   *
   * 哪一台（placeSeats 时按几何定死，家具一挪就重算；量的都是方台全落时的方形，半边 platR）：
   *   - 台面横向盖住座位中线（座位点在台面宽度之内），在人面前；不盖任何座位上的人的头顶；落到桌子高度时不压家具
   *     （台面离家具留 FURN_GAP）。
   *   - 沙发 = 茶几：台面近边离沙发前缘 SOFA_GAP（0.30–0.46 m）。家居设计通行的茶几间距是 14–18 英寸（0.36–0.46 m，
   *     Homestyler、Wayfair、Ideal Home 等，理由是「伸手够得着杯子、又留得下腿和起身」；没找到一手人体工学出处，下限取 12 英寸
   *     给小客厅留余地）。坐在沙发上够茶几要往前探身——上肢前伸长女性第 5 百分位 0.712 m（GB/T 13547-1992，从背靠面量到中指尖），
   *     而台边离靠背面 0.93 m——这是茶几本来的用法，不是本条规则多出来的代价。
   *   - 餐椅 = 餐桌，但台面有 0.15 m 厚：落到 0.74 m 时台底 0.59，比座面只高 0.14，放不下大腿（座面到桌底要 0.18–0.20，
   *     即 7–8 英寸，见家具购买指南；GB/T 10000 坐姿大腿厚男性第 95 百分位约 0.15）。所以腿不进桌下，台边要落在膝盖前面：
   *     离靠背面 ≥ 臀膝距男性第 95 百分位 0.595 + 0.02，≤ 上肢前伸长女性第 5 百分位 0.712（不探身也够得着台边）——CHAIR_EDGE。
   *     2026-10-29 立体那边台面改成 6.5 cm（cohabit-solid UNIT_SHAPE），台底 0.67、比座面高 0.22，腿已经伸得进；这条没跟着改，
   *     台边仍落在膝盖前。改成盖住大腿要连餐椅的摆位一起动，由作者定（项目二_2-15单元形态方案.md §9）。
   *   - 同一台只给同一种家具（桌高相同）：一张沙发两个座位共用正前方那一台（它正好在两座中间）；L 形的两张沙发共用转角那台茶几、
   *     二人桌的两把餐椅共用中间那台（2026-11-08 起，此前是一台只给一件家具）。沙发与餐椅要的高度不同，不共用，先到先得（placeSeats 按件号）。
   *
   * 谁：只有坐着的人（「走 · 站 · 坐」里坐 = 全力）。站着、走着不触发。
   *
   * 什么时候：人一坐下就落、最后一个用这张桌子的人一站起来就收。依据 Lee、Wu、Reyes、Saakes 2019（CHI，自动升降桌、12 人
   *   Wizard-of-Oz）：在人换事的那个间隙里动（人走近桌子时就开始动、开始干活前到位）挫败感最低、被偏好；开始干活 10 秒后再动，
   *   多数人第一下被吓到、停手，挫败感显著更高。坐下与起身正是那个间隙，所以不加延迟。动得多快见 cohabit-solid 的 TABLE_MOVE。
   *   桌子有人用着时不再变高度（同一研究：人会把手、身体压在桌上，桌子这时一动就不舒服）。
   */
  TABLE: {
    SOFA_GAP: [0.3, 0.46],
    CHAIR_EDGE: [0.615, 0.712],
    FURN_GAP: 0.03,
  },
  /**
   * 猫的停留代价按 Mertens & Turner 1988 标定（2026-10-07，`scripts/cohabit/calibrate-mt.mjs`）：仓库里唯一的
   * 人猫实测（19 只猫各见 12 位陌生人，人坐着；被动 = 看书不理猫，主动 = 互动，工作日志原稿 2026-07-28）。
   * 场景复现 = 空房间 · 一位陌生人坐着 · 一只猫在地面 · 600 s；网格搜索取误差最小的一组，读数（8 种子）对参照：
   *   被动  > 1 m 78.1%（78）· 接触 1.3%（2）· > 2 m 62.8%（约 40，取决于房间大小）· 首次接触 504 s（279，出处只在 AI 摘要里）
   *   主动  > 1 m 37.1%（34）· 0.5–1 m 27.4%（33）· 接触 35.5%（33）· 首次接触 96 s（74）
   * 「接触」= 猫停着、离人 < 0.5 m（走过身边不算）。七个参数对五个目标，是**标定不是验证**：只说明这组常量能
   * 复现那一个实验的聚合读数，不说明猫咖里的猫就这样。「走 · 站 · 坐」规则的台架用这一组；COHABIT.CAT 保留演示值（痕迹档与守门用）。
   */
  CAT_MT: {
    tolerate: 60,
    tolerateAttended: 480,
    latency: 30,
    approachP: 0.1,
    approachMid: 0.8,
    passiveP: 0.005,
    passiveD: 0.75,
    roamAfterApproach: 0.2,
    approachTravel: 1,
  },
  /**
   * 猫上台几率的三组参数（2026-10-08，`scripts/cohabit/calibrate-levels.mjs`）：钉死档 · 6 人（social 开）· 1 猫 · 600 s · 24 种子下，
   * 猫在台上的时间占比贴近 Hirsch 等 2025 的 49%。upCrowd（人多更想上台的力度）没有实测，三档各自标定 upBias：
   *   随人数中等升高（mid，台架默认）upCrowd 0.5 → 49.3% · 随人数明显升高（steep）upCrowd 1 → 48.5% ·
   *   不随人数变（flat）upCrowd 0 → 到不了 49%，最多 ≈ 46%：
   *   被人看着、台又送不到他跟前时猫会下地走过去，这部分时间不归这两个数管。
   * 与 CAT_MT 一起用（接在它后面覆盖）。
   */
  CAT_LEVELS: {
    mid: { upBias: 0.5, upCrowd: 0.5 },
    steep: { upBias: 0, upCrowd: 1 },
    flat: { upBias: 1, upCrowd: 0 },
  },
  /**
   * 引导方式（「走 · 站 · 坐」 · 会动的单元，2026-10-07 起研究用的旋钮）：坐着的人把猫引到哪一台。
   *   meet = 座位前方那台（坐着的人面前、离座位 1.0–1.5 m，猫在台面中心不付停留代价、又在共温带里）；
   *   side = 座位旁边那台（平台不盖头顶的最近一台，猫走到台边离人最近——共触只可能发生在这儿）；
   *   meetThenSide = 先到座位前方那台，坐着的人看着它满 sideAfter 秒，再递一步到座位旁边那台（让猫自己走近最后一段）。
   */
  GUIDE: { target: 'meet' as GuideTarget, sideAfter: 10, whole: false },
  /** 一开场放谁（场地坐标按 pitch4 的倍数；猫按单元下标） */
  OPENING: { people: [{ x: 0, y: 1 }], cats: [0] },
  /**
   * 访客的身体、结伴与陌生人距离（`social`；作者 2026-10-08：人按真人大小有身体、人会聚堆、陌生人距离改成软的）。模块默认关（`social`），
   * 「走 · 站 · 坐」规则的台架与研究默认开。三件：
   *   身体：一个交叉点同一时刻只站一个人；走到下一个交叉点之前先占住它，占不到就在原地等，等满 YIELD_S 绕开另选路。
   *     8×8 的过道芯到芯只有 0.49 m，两人错不开身，只能在交叉点让——这条不是参数，是几何（身体直径 0.44 m）。
   *   结伴：GROUP_SHARE 的人结伴来（Moussaïd 等 2010，图卢兹商业街 4559 人：周末约 70%、两人一组最多），
   *     一组一起走、一起停、站在离领头 ≤ 熟人距离 0.92 m 的交叉点（Sorokowska 等 2017）、一起坐、一起看同一只猫。
   *   陌生人：不再「有人进到 1.35 m 就走」，改成选站位 / 座位时避开——离陌生人 ≥ PREFER（1.35 m，Sorokowska 等 2017
   *     问卷里的社交距离）优先，其次 ≥ ACCEPT（1.0 m：Küpper & Seyfried 2023 的等车实验里陌生人实际站开 1.0–1.2 m，
   *     且「选定的位置很少再换」），再不行取最远。选定以后不因旁人走近而离开：Felipe & Sommer 1966 里陌生人
   *     贴身坐下，30 分钟后才有约七成离开（对照组 13%，二手来源）——侵入引起的离开是几十分钟的量级，一次停留里
   *     轮不到；而有了身体，非同伴本来就到不了 0.6 m 以内。
   */
  SOCIAL: {
    GROUP_SHARE: 0.7,
    PREFER: 1.35,
    ACCEPT: 1.0,
    /** 组内：站在离领头这么近以内（m）；坐：同组的座位彼此在 PARTY_SEAT 以内（一张沙发两座相距 0.7 m） */
    PARTY_D: 0.92,
    PARTY_SEAT: 1.6,
    /** 让行：等满这么久（s）绕开另选路（演示值） */
    YIELD_S: 1.5,
    /** 错身时画面上让开的最快速度（m/s，只影响画面；约侧身挪一步的快慢，演示值） */
    SIDESTEP: 1.5,
  },
} as const;

const BANDS = COHABIT.FACES.BANDS;
/** 第 j 条带的中心方位角（弧度，房间坐标）——与圆筒环的带序同向 */
export function bandAngle(j: number): number {
  return ((j + 0.5) * 2 * Math.PI) / BANDS;
}
/** 点到线段的距离 */
export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const L2 = vx * vx + vy * vy;
  const t = L2 > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L2)) : 0;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

// ── 方形单元（Lab 2-15 用）──────────────────────────────────────────────────────

/**
 * 方形单元比圆台大多少（装置自身坐标系的均匀缩放）。作者 2026-10-25：「我们采用的单元形态是方形的……圆形只做过程推演，
 * 拿来给观众演示造型过程；方形才是拿来具体使用的。」一台方形单元 = Lab 2-7 方形环平档那三张键谱（面 / 边 / 角三档挑出，
 * 二十条带按方位分档），尺寸取「方形峰值时的半边长 = 圆台的峰值半径」：平面模型一直在用的那个平台圆（platR）正好是
 * 方形的内切圆，猫卧着的那一圈台面与圆台时一样宽，多出来的是四个角。
 */
export const SQUARE_SCALE = ringOuter(RING.RADIUS_DEF) / squareHalfSide(SQUARE_PEAK);

/**
 * 方形单元的平面布局：每条带全落时的长度按它所在的档（面 / 边 / 角）给（峰值，与 platR 同一口径）。
 * 凡是问「平台会不会碰到人」的地方（墙、开门、站不站得了人、坐着的人头顶）都按每条带自己的长度算；
 * 台面一定盖到的地方（猫的落脚、台边）仍按 platR，那是方形的内切圆。plan 的带序 j 与方形环的位次同角（(j + 0.5)·18°）。
 */
export function squarePlanLayout(l: PlanLayout): PlanLayout {
  const a = squareHalfSide(SQUARE_PEAK);
  const bandReach = buildSquareOrder(BANDS).map((t) => (l.platR * (SQUARE.RADIUS + SQUARE_PEAK[t])) / a);
  return { ...l, bandReach, reachMax: Math.max(...bandReach) };
}

/** 第 u 台全落时会不会伸进以 (x,y) 为心、半径 rad 的圆。圆台 = 芯距 < platR + rad（旧口径）；方台 = 任一条带的径向段离 (x,y) < rad */
export function unitReaches(l: PlanLayout, u: PlanUnit, x: number, y: number, rad: number): boolean {
  if (!l.bandReach) return Math.hypot(u.x - x, u.y - y) < l.platR + rad;
  if (Math.hypot(u.x - x, u.y - y) >= (l.reachMax ?? l.platR) + rad) return false;
  for (let j = 0; j < BANDS; j++) {
    const a = bandAngle(j);
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    if (segDist(x, y, u.x + cx * l.mastR, u.y + cy * l.mastR, u.x + cx * l.bandReach[j], u.y + cy * l.bandReach[j]) < rad) return true;
  }
  return false;
}

/**
 * 方台：这组落着、收不回去的单元（formed[u] 非零），它们的带伸到哪些交叉点 BODY_R + 0.05 以内——那些点站不了、也过不去。
 * 方台的四个角正对交叉点（8×8 下角尖离交叉点只剩 7 cm），圆台的台缘离交叉点 0.17 m、只擦到 5 cm，旧口径不算它；
 * 不是方台（没有 bandReach）一律返回原样。与 hardNodes 同一个距离。
 */
export function cornerNodes(l: PlanLayout, g: AisleGraph, formed: ArrayLike<number>, out: Uint8Array = new Uint8Array(g.nodes.length)): Uint8Array {
  if (!l.bandReach) return out;
  const lim = PLAN.BODY_R + 0.05;
  for (const u of l.units) {
    if (!formed[u.i]) continue;
    for (let i = 0; i < g.door[0]; i++) {
      const q = g.nodes[i];
      if (out[i] || Math.hypot(q.x - u.x, q.y - u.y) > (l.reachMax ?? l.platR) + lim) continue;
      for (let j = 0; j < BANDS; j++) {
        const a = bandAngle(j);
        const cx = Math.cos(a);
        const cy = Math.sin(a);
        if (segDist(q.x, q.y, u.x + cx * l.mastR, u.y + cy * l.mastR, u.x + cx * l.bandReach[j], u.y + cy * l.bandReach[j]) < lim) {
          out[i] = 1;
          break;
        }
      }
    }
  }
  return out;
}

/** 每条边的通行条件：空余宽度 ≥ 一个身体直径 */
const BODY_W = PLAN.BODY_R * 2;
const MAX_SUB_DT = 0.05;

// ── 过道图：格线交叉点为节点，门为两个附加节点 ───────────────────────────────

// ── 家具（「走 · 站 · 坐」）──────────────────────────────────────────────────────────

export type FurnKind = keyof typeof COHABIT.SEATS.KINDS;

/** 一件家具：种类、中心（m，房间坐标）、坐着的人朝哪；ergo = 用人体工学那套尺寸（COHABIT.SEATS.KINDS_ERGO，单元铺满整间房时） */
export interface FurnSpec {
  kind: FurnKind;
  x: number;
  y: number;
  face: readonly [number, number];
  ergo?: true;
}

/** 这件家具用哪套尺寸 */
export function furnKind(f: { kind: FurnKind; ergo?: true }): { w: number; d: number; seats: readonly number[]; seatIn: number; back?: number } {
  return f.ergo ? COHABIT.SEATS.KINDS_ERGO[f.kind] : { ...COHABIT.SEATS.KINDS[f.kind], seatIn: COHABIT.SEATS.SEAT_IN };
}

export interface FurnRect {
  kind: FurnKind;
  ergo?: true;
  cx: number;
  cy: number;
  /** 外接的轴对齐框（斜放的家具 = 四个角的外包；正放的就是占位本身） */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** 朝向（单位向量；斜放时任意角度） */
  face: readonly [number, number];
  /** 斜放（朝向不是上下左右四个之一）：判定一律按带朝向的矩形算，hu = 半宽（沿与朝向垂直的方向）、hv = 半进深（沿朝向） */
  tilted?: true;
  hu?: number;
  hv?: number;
}

/** 地面上的一块占位：正放只用外接框；斜放另带朝向与半宽、半进深（FurnRect 的子集，单元一侧的判定也用它） */
export type FurnBox = Pick<FurnRect, 'x0' | 'x1' | 'y0' | 'y1'> & Partial<Pick<FurnRect, 'tilted' | 'cx' | 'cy' | 'face' | 'hu' | 'hv'>>;

/** 房间里的家具：rects = 地面上的占位；nodeOff = 这个交叉点站不了人（在家具里）。家具上方的单元照常在（独立一层） */
export interface Furnishing {
  rects: FurnRect[];
  nodeOff: Uint8Array;
}

export interface Seat {
  i: number;
  /** 属于哪件家具、是它的第几个座位 */
  furn: number;
  slot: number;
  /** 座位点（坐着的人的身体中心） */
  x: number;
  y: number;
  face: readonly [number, number];
  /** 入口：座位跟前那个交叉点（坐下前站这儿、起身后从这儿走；R5 按它判） */
  node: number;
  /** 座位前方那台：坐着的人面前、离座位 CAT_NEAR–BAND.far 的那台（猫在台面中心不付停留代价、又在共温带里） */
  meet: number;
  /** 座位旁边那台：平台不盖坐着的人头顶（中心离座位 > 平台半径 + 身体）的最近一台；与入口四角不重合时优先 */
  side: number;
  /** 坐下时落下来当桌子的那台（COHABIT.TABLE；−1 = 没有合格的，或不是人体工学那套家具） */
  table: number;
  /** retarget：meet / side 的候选，按挑 meet / side 时的先后排好（第一台就是 meet / side）；引导时取第一台此刻落得下来的 */
  meets: readonly number[];
  sides: readonly number[];
}

/** 斜放家具的局部坐标：u = 沿宽（与朝向垂直，t = (−fy, fx)）、v = 沿朝向 */
function furnLocal(r: FurnBox, x: number, y: number): [number, number] {
  const [fx, fy] = r.face!;
  const dx = x - r.cx!;
  const dy = y - r.cy!;
  return [-fy * dx + fx * dy, fx * dx + fy * dy];
}

/** 点到家具占位的距离（正放 = 轴对齐矩形，算式与 2026-11-08 之前逐位相同；斜放 = 带朝向的矩形） */
export function rectDist(r: FurnBox, x: number, y: number): number {
  if (!r.tilted) return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));
  const [u, v] = furnLocal(r, x, y);
  return Math.hypot(Math.max(Math.abs(u) - r.hu!, 0), Math.max(Math.abs(v) - r.hv!, 0));
}

/** 点到线段的距离 */
function pointSegDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const L2 = vx * vx + vy * vy;
  const t = L2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L2)) : 0;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

/** 线段（过道边）到家具占位的距离：正放 = 两个轴对齐盒子之间的距离（旧算式）；斜放 = 线段与带朝向矩形之间的最短距离 */
function segRectDist(r: FurnBox, ax: number, ay: number, bx: number, by: number): number {
  if (!r.tilted) {
    const dx = Math.max(0, r.x0 - Math.max(ax, bx), Math.min(ax, bx) - r.x1);
    const dy = Math.max(0, r.y0 - Math.max(ay, by), Math.min(ay, by) - r.y1);
    return Math.hypot(dx, dy);
  }
  const [au, av] = furnLocal(r, ax, ay);
  const [bu, bv] = furnLocal(r, bx, by);
  const hu = r.hu!;
  const hv = r.hv!;
  // 线段与矩形相交 ⇒ 0（Liang–Barsky 裁剪）
  let t0 = 0;
  let t1 = 1;
  const du = bu - au;
  const dv = bv - av;
  const clip = (p: number, q: number) => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };
  if (clip(-du, au + hu) && clip(du, hu - au) && clip(-dv, av + hv) && clip(dv, hv - av) && t0 <= t1) return 0;
  const box = (u: number, v: number) => Math.hypot(Math.max(Math.abs(u) - hu, 0), Math.max(Math.abs(v) - hv, 0));
  let d = Math.min(box(au, av), box(bu, bv));
  for (const [cu, cv] of [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]]) d = Math.min(d, pointSegDist(cu, cv, au, av, bu, bv));
  return d;
}

/** 一块占位在方向 (ax, ay)（单位向量）上的投影半长 */
function boxExtent(r: FurnBox, ax: number, ay: number): number {
  if (!r.tilted) return (Math.abs(ax) * (r.x1 - r.x0) + Math.abs(ay) * (r.y1 - r.y0)) / 2;
  const [fx, fy] = r.face!;
  return r.hu! * Math.abs(-fy * ax + fx * ay) + r.hv! * Math.abs(fx * ax + fy * ay);
}
function boxCenter(r: FurnBox): [number, number] {
  return r.tilted ? [r.cx!, r.cy!] : [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
}

/** 两块占位是否叠上（彼此留 gap）。两块都正放 = 旧的轴对齐判法；有斜放的按分离轴判（四条轴：两块各自的宽向与朝向） */
export function boxesOverlap(r: FurnBox, q: FurnBox, gap: number): boolean {
  if (!r.tilted && !q.tilted) return r.x0 < q.x1 + gap && q.x0 < r.x1 + gap && r.y0 < q.y1 + gap && q.y0 < r.y1 + gap;
  const [rcx, rcy] = boxCenter(r);
  const [qcx, qcy] = boxCenter(q);
  const axes: [number, number][] = [[1, 0], [0, 1]];
  for (const b of [r, q]) if (b.tilted) axes.push([-b.face![1], b.face![0]], [b.face![0], b.face![1]]);
  for (const [ax, ay] of axes) {
    const sep = Math.abs((rcx - qcx) * ax + (rcy - qcy) * ay) - boxExtent(r, ax, ay) - boxExtent(q, ax, ay);
    if (sep >= gap) return false;
  }
  return true;
}

/** (x, y) 落在这块占位里 */
export function boxContains(r: FurnBox, x: number, y: number): boolean {
  if (!r.tilted) return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
  const [u, v] = furnLocal(r, x, y);
  return Math.abs(u) <= r.hu! && Math.abs(v) <= r.hv!;
}

/** 朝向转一个角（弧度，平面 y 向下：正角 = 屏幕上顺时针）；转完落回正方向时取整成 (0, ±1) / (±1, 0) */
export function turnFace(face: readonly [number, number], rad: number): [number, number] {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  let x = face[0] * c - face[1] * s;
  let y = face[0] * s + face[1] * c;
  const n = Math.hypot(x, y);
  x /= n;
  y /= n;
  if (Math.abs(x) < 1e-9) return [0, Math.sign(y)];
  if (Math.abs(y) < 1e-9) return [Math.sign(x), 0];
  return [x, y];
}

/** 一件家具在地面上的占位。正放（朝上下左右）与此前逐位相同；斜放另记朝向（单位化）、半宽、半进深 */
export function furnRect(f: FurnSpec): FurnRect {
  const k = furnKind(f);
  if (f.face[0] === 0 || f.face[1] === 0) {
    const alongX = f.face[0] === 0; // 面朝 ±y ⇒ 宽沿 x
    const hw = (alongX ? k.w : k.d) / 2;
    const hd = (alongX ? k.d : k.w) / 2;
    return { kind: f.kind, ...(f.ergo ? { ergo: true as const } : {}), cx: f.x, cy: f.y, x0: f.x - hw, x1: f.x + hw, y0: f.y - hd, y1: f.y + hd, face: f.face };
  }
  const n = Math.hypot(f.face[0], f.face[1]);
  const face: [number, number] = [f.face[0] / n, f.face[1] / n];
  const hu = k.w / 2;
  const hv = k.d / 2;
  const ex = hu * Math.abs(face[1]) + hv * Math.abs(face[0]);
  const ey = hu * Math.abs(face[0]) + hv * Math.abs(face[1]);
  return { kind: f.kind, ...(f.ergo ? { ergo: true as const } : {}), cx: f.x, cy: f.y, x0: f.x - ex, x1: f.x + ex, y0: f.y - ey, y1: f.y + ey, face, tilted: true, hu, hv };
}

/**
 * 标准布置（COHABIT.SEATS.FURNITURE，位置按 8×8 格距的米数——换格数家具不跟着缩）。
 * 单元铺满整间房（cover: 'room'）时用 FURNITURE_ROOM，按新格距排。
 */
export function standardFurniture(l: PlanLayout): FurnSpec[] {
  if (l.cover === 'room') {
    const p = l.roomM / COHABIT.SEATS.GRID;
    return COHABIT.SEATS.FURNITURE_ROOM.map((f) => ({ kind: f.kind, x: f.at[0] * p, y: f.at[1] * p, face: f.face, ergo: true as const }));
  }
  const p8 = l.fieldM / (COHABIT.SEATS.GRID - 1 + (2 * l.platR) / l.pitchM);
  return COHABIT.SEATS.FURNITURE.map((f) => ({ kind: f.kind, x: f.at[0] * p8, y: f.at[1] * p8, face: f.face }));
}

export function furnishRoom(l: PlanLayout, specs: readonly FurnSpec[] = standardFurniture(l)): Furnishing {
  const rects = specs.map(furnRect);
  const near = (x: number, y: number) => (rects.length ? Math.min(...rects.map((r) => rectDist(r, x, y))) : Infinity);
  const n = l.n;
  const nodeOff = new Uint8Array((n + 1) * (n + 1));
  for (let r = 0; r <= n; r++)
    for (let c = 0; c <= n; c++) nodeOff[r * (n + 1) + c] = near((c - n / 2) * l.pitchM, (r - n / 2) * l.pitchM) < PLAN.BODY_R ? 1 : 0;
  // 单元铺满整间房：外侧一圈交叉点就在墙上，站不了人、也不从那儿走（门另有门道接到里面一圈）
  if (l.cover === 'room')
    for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) if (r === 0 || c === 0 || r === n || c === n) nodeOff[r * (n + 1) + c] = 1;
  // 死角：四邻全被家具或墙封住的单个交叉点（如转角 L 形沙发背后那一格墙角）人到不了，按家具占位算——真实店里放猫爬架或绿植。
  // 只认孤立的一个点；更大的围死区域仍由 furnitureFits 拒绝（家具不许把一块地面挡死）
  const off = (c: number, r: number) => c < 0 || r < 0 || c > n || r > n || nodeOff[r * (n + 1) + c] === 1;
  const dead: number[] = [];
  if (rects.length)
    for (let r = 0; r <= n; r++)
      for (let c = 0; c <= n; c++) if (!off(c, r) && off(c - 1, r) && off(c + 1, r) && off(c, r - 1) && off(c, r + 1)) dead.push(r * (n + 1) + c);
  for (const k of dead) nodeOff[k] = 1;
  return { rects, nodeOff };
}

export interface AisleGraph {
  n: number;
  /** 交叉点坐标 (c,r) → 下标 r·(n+1)+c；门在最后两个 */
  nodes: { x: number; y: number }[];
  door: [number, number];
  /** 邻接：每条边 [a, b, 两侧单元下标（−1 = 房间墙）] */
  edges: { a: number; b: number; sideA: number; sideB: number }[];
  adj: number[][];
  /** 家具（「走 · 站 · 坐」；省略 = 空房间，旧口径逐位不变） */
  furn?: Furnishing;
}

export function aisleGraph(l: PlanLayout, furn?: Furnishing): AisleGraph {
  const n = l.n;
  const p = l.pitchM;
  const nodes: { x: number; y: number }[] = [];
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) nodes.push({ x: (c - n / 2) * p, y: (r - n / 2) * p });
  const id = (c: number, r: number) => r * (n + 1) + c;
  const unit = (c: number, r: number) => (c >= 0 && c < n && r >= 0 && r < n ? r * n + c : -1);
  const edges: AisleGraph['edges'] = [];
  for (let r = 0; r <= n; r++)
    for (let c = 0; c < n; c++) edges.push({ a: id(c, r), b: id(c + 1, r), sideA: unit(c, r - 1), sideB: unit(c, r) });
  for (let r = 0; r < n; r++)
    for (let c = 0; c <= n; c++) edges.push({ a: id(c, r), b: id(c, r + 1), sideA: unit(c - 1, r), sideB: unit(c, r) });
  // 门：左右墙正中，接到最靠近 y=0 的外侧交叉点；门道在外侧线之外，没有单元夹它。
  // 单元铺满整间房时外侧交叉点就在门口（墙上），门道改接里面一圈，夹在最外一列的两台单元之间
  const rMid = Math.round(n / 2);
  const left = nodes.length;
  nodes.push({ x: -l.roomM / 2, y: 0 });
  nodes.push({ x: l.roomM / 2, y: 0 });
  if (l.cover === 'room') {
    edges.push({ a: left, b: id(1, rMid), sideA: unit(0, rMid - 1), sideB: unit(0, rMid) });
    edges.push({ a: left + 1, b: id(n - 1, rMid), sideA: unit(n - 1, rMid - 1), sideB: unit(n - 1, rMid) });
  } else {
    edges.push({ a: left, b: id(0, rMid), sideA: -1, sideB: -1 });
    edges.push({ a: left + 1, b: id(n, rMid), sideA: -1, sideB: -1 });
  }
  const adj: number[][] = nodes.map(() => []);
  edges.forEach((e, k) => {
    adj[e.a].push(k);
    adj[e.b].push(k);
  });
  return furn ? { n, nodes, door: [left, left + 1], edges, adj, furn } : { n, nodes, door: [left, left + 1], edges, adj };
}

/**
 * 一条边两侧各留多少空：单元那一侧 = 半格距 − 障碍半径（墙 = 平台、没落 = 芯）；房间墙那一侧 = 外侧线到墙的距离。
 * 给了 `bandWall`（让路只收挡路的带：每单元 BANDS 条带各自是不是墙）就逐条带算——朝这条边的每条墙带外缘点在边法向上的
 * 投影取最大（平台半径 × cos(带向 − 边法向)），没有墙带时只剩芯；收回的带不挡。
 */
function sideClear(l: PlanLayout, u: number, wall: Uint8Array | null, bandWall: Uint8Array | null, mx: number, my: number): number {
  if (u < 0) return l.roomM / 2 - (l.n / 2) * l.pitchM;
  // 方台（bandReach）：整台是墙时按二十条带一起投影（四个角比 platR 远），圆台照旧取 platR
  const all = !bandWall && l.bandReach && wall && wall[u];
  if (!bandWall && !all) {
    const r = wall && wall[u] ? l.platR : l.mastR;
    return l.pitchM / 2 - r;
  }
  const c = l.units[u];
  const phi = Math.atan2(my - c.y, mx - c.x);
  let r = l.mastR;
  for (let j = 0; j < BANDS; j++) {
    if (bandWall && !bandWall[u * BANDS + j]) continue;
    const cs = Math.cos(bandAngle(j) - phi);
    if (cs > 0) r = Math.max(r, (l.bandReach ? l.bandReach[j] : l.platR) * cs);
  }
  return l.pitchM / 2 - r;
}

/** 这条边人能不能过：两侧空余之和 ≥ 身体直径。`bandWall` 给了就逐条带算（见 sideClear）。
 *  有家具时：端点站不了人的边不通；每件家具按它在边的哪一侧，把那一侧的空余封顶到「边到家具的距离」 */
export function edgeOpen(l: PlanLayout, g: AisleGraph, k: number, wall: Uint8Array | null, bandWall: Uint8Array | null = null): boolean {
  const e = g.edges[k];
  if (e.sideA === -1 && e.sideB === -1 && e.a >= g.door[0]) return true; // 门道
  const A = g.nodes[e.a];
  const B = g.nodes[e.b];
  const mx = (A.x + B.x) / 2;
  const my = (A.y + B.y) / 2;
  const f = g.furn;
  let ca = sideClear(l, e.sideA, wall, bandWall, mx, my);
  let cb = sideClear(l, e.sideB, wall, bandWall, mx, my);
  if (f) {
    if (f.nodeOff[e.a] || f.nodeOff[e.b]) return false;
    // A 侧 = 坐标小的一侧（横边 = 上方 −y、竖边 = 左方 −x）
    const alongX = Math.abs(B.x - A.x) > Math.abs(B.y - A.y);
    for (const r of f.rects) {
      const d = segRectDist(r, A.x, A.y, B.x, B.y);
      if ((alongX ? r.cy - my : r.cx - mx) < 0) ca = Math.min(ca, d);
      else cb = Math.min(cb, d);
    }
  }
  return ca + cb >= BODY_W - 1e-9;
}

/** 离 (x,y) 最近的交叉点（不含门；有家具时跳过站不了人的） */
export function nearestNode(g: AisleGraph, x: number, y: number): number {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < g.door[0]; i++) {
    if (g.furn && g.furn.nodeOff[i]) continue;
    const d = Math.hypot(g.nodes[i].x - x, g.nodes[i].y - y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** BFS：从 from 到 goals 里任一节点的最短路（节点序列，含两端）；不通 = null。
 *  `avoid`（可省）：站不了人的交叉点（起点除外）——只收挡路的带时，被猫护住的带伸到交叉点身体半径以内 */
export function shortestPath(l: PlanLayout, g: AisleGraph, from: number, goals: ReadonlySet<number>, wall: Uint8Array | null, bandWall: Uint8Array | null = null, avoid: Uint8Array | null = null): number[] | null {
  if (goals.has(from)) return [from];
  const prev = new Int32Array(g.nodes.length).fill(-1);
  const seen = new Uint8Array(g.nodes.length);
  const q: number[] = [from];
  seen[from] = 1;
  for (let h = 0; h < q.length; h++) {
    const v = q[h];
    for (const k of g.adj[v]) {
      if (!edgeOpen(l, g, k, wall, bandWall)) continue;
      const e = g.edges[k];
      const w = e.a === v ? e.b : e.a;
      if (seen[w] || (avoid && avoid[w])) continue;
      seen[w] = 1;
      prev[w] = v;
      if (goals.has(w)) {
        const path = [w];
        let cur = w;
        while (cur !== from) {
          cur = prev[cur];
          path.push(cur);
        }
        return path.reverse();
      }
      q.push(w);
    }
  }
  return null;
}

/** R5：这组墙之下，每个在场访客都还有路到某扇门 */
export function everyoneHasExit(l: PlanLayout, g: AisleGraph, people: readonly { x: number; y: number; present: boolean }[], wall: Uint8Array, bandWall: Uint8Array | null = null): boolean {
  const doors = new Set(g.door);
  for (const p of people) {
    if (!p.present) continue;
    if (!shortestPath(l, g, nearestNode(g, p.x, p.y), doors, wall, bandWall)) return false;
  }
  return true;
}

/** 从门出发、这组墙之下能走到的交叉点 */
export function doorReach(l: PlanLayout, g: AisleGraph, wall: Uint8Array | null, bandWall: Uint8Array | null = null, avoid: Uint8Array | null = null): Uint8Array {
  const seen = new Uint8Array(g.nodes.length);
  const q: number[] = [...g.door];
  for (const d of g.door) seen[d] = 1;
  for (let h = 0; h < q.length; h++) {
    const v = q[h];
    for (const k of g.adj[v]) {
      if (!edgeOpen(l, g, k, wall, bandWall)) continue;
      const e = g.edges[k];
      const w = e.a === v ? e.b : e.a;
      if (seen[w] || (avoid && avoid[w])) continue;
      seen[w] = 1;
      q.push(w);
    }
  }
  return seen;
}

/**
 * 座位：沙发两个、椅子一个。入口 = 门可达、能站人的交叉点里离「座位 + 朝向·0.6 m」最近的那个。
 * 座位前方那台 = 坐着的人**面前**（朝向那一侧）、离座位 CAT_NEAR–BAND.far（1.0–1.5 m）最近的一台——猫卧在台面中心
 * 不付停留代价、又落在共温带里；不取入口四角那几台（整个单元让路时它一落就堵住坐着的人自己的出口）；等距取离
 * 房间中心近的；一台都没有就取面前最近的，再没有取最近的。
 */
export function placeSeats(l: PlanLayout, g: AisleGraph): Seat[] {
  const f = g.furn;
  if (!f) return [];
  const reach = doorReach(l, g, null);
  const seats: Seat[] = [];
  f.rects.forEach((r, fi) => {
    const tx = -r.face[1];
    const ty = r.face[0];
    const kd = furnKind(r);
    kd.seats.forEach((o, slot) => {
      const x = r.cx + tx * o + r.face[0] * kd.seatIn;
      const y = r.cy + ty * o + r.face[1] * kd.seatIn;
      const gx = x + r.face[0] * 0.6;
      const gy = y + r.face[1] * 0.6;
      let node = -1;
      let bd = Infinity;
      for (let i = 0; i < g.door[0]; i++) {
        if (f.nodeOff[i] || !reach[i]) continue;
        const d = Math.hypot(g.nodes[i].x - gx, g.nodes[i].y - gy);
        if (d < bd) {
          bd = d;
          node = i;
        }
      }
      const fn = g.nodes[node];
      const corner = (u: PlanUnit) => Math.abs(u.x - fn.x) < l.pitchM * 0.75 && Math.abs(u.y - fn.y) < l.pitchM * 0.75;
      const cand = l.units
        .map((u) => ({ u, d: Math.hypot(u.x - x, u.y - y), c: Math.hypot(u.x, u.y), front: (u.x - x) * r.face[0] + (u.y - y) * r.face[1] > 0 }))
        .sort((a, b) => Math.round(a.d * 1e6) - Math.round(b.d * 1e6) || a.c - b.c);
      const inBand = (q: (typeof cand)[number]) => q.front && q.d >= COHABIT.CAT_NEAR && q.d < COHABIT.BAND.far && !corner(q.u);
      const pick = cand.find(inBand) ?? cand.find((q) => q.front && q.d >= COHABIT.CAT_NEAR) ?? cand[0];
      const headR = l.platR + PLAN.BODY_R;
      // 方台：四个角比 platR 远，按每条带的长度问「盖不盖到头顶」；圆台照旧比芯距
      const clear = (q: { u: PlanUnit; d: number }) => (l.bandReach ? !unitReaches(l, q.u, x, y, PLAN.BODY_R) : q.d > headR);
      const side = cand.find((q) => clear(q) && !corner(q.u)) ?? cand.find((q) => clear(q)) ?? cand[cand.length - 1];
      // 候选：同一条挑法的全部合格台（面前 1.0–1.5 m 不取入口四角 / 不盖自己头顶的近台），meet / side 本身排第一
      const list = (first: number, ok: (q: (typeof cand)[number]) => boolean) => [first, ...cand.filter((q) => ok(q) && q.u.i !== first).map((q) => q.u.i)];
      const meets = list(pick.u.i, inBand);
      const sides = [...new Set([side.u.i, ...cand.filter((q) => clear(q) && !corner(q.u) && q.d < COHABIT.BAND.far).map((q) => q.u.i), ...cand.filter((q) => clear(q) && q.d < COHABIT.BAND.far).map((q) => q.u.i)])];
      seats.push({ i: seats.length, furn: fi, slot, x, y, face: r.face, node, meet: pick.u.i, side: side.u.i, table: -1, meets, sides });
    });
  });
  // 桌子要等所有座位点都定了才能挑（不许盖到任何一个座位上的人的头顶）；同一台只给同一种家具（桌高相同），不同种按件号先到先得
  const owner = new Map<number, number>();
  for (const s of seats) {
    const u = tableFor(l, f.rects, seats, s, owner);
    if (u < 0) continue;
    s.table = u;
    owner.set(u, s.furn);
  }
  return seats;
}

/** 方台落到桌子高度时会不会压到家具：台面（全落的方形，半边 platR）与家具占位按轴对齐矩形判，留 gap */
export function platformClear(l: Pick<PlanLayout, 'platR'>, u: { x: number; y: number }, rects: readonly FurnBox[], gap: number = COHABIT.TABLE.FURN_GAP): boolean {
  const h = l.platR + gap;
  return rects.every((r) => {
    if (!r.tilted) return u.x + h <= r.x0 || u.x - h >= r.x1 || u.y + h <= r.y0 || u.y - h >= r.y1;
    // 斜放：方台（轴对齐、半边 platR）与带朝向的矩形按分离轴判，留 gap
    const plat: FurnBox = { x0: u.x - l.platR, x1: u.x + l.platR, y0: u.y - l.platR, y1: u.y + l.platR };
    return !boxesOverlap(plat, r, gap);
  });
}

/** 一件家具要的桌子高度类：餐椅 = 餐桌，双人沙发、单人沙发 = 茶几。同一类的家具能共用一台（高度相同） */
export function tableClass(kind: FurnKind): 'dining' | 'coffee' {
  return kind === 'chair' ? 'dining' : 'coffee';
}

/**
 * 坐在 s 上的人用哪一台当桌子（COHABIT.TABLE 的「哪一台」）。owner = 已经分给别的家具的台（台下标 → 件号）。
 * 候选里取横向偏得最少的，再取台边离得近的；一台都不合格返回 −1。不是人体工学那套家具（没有 back）一律 −1。
 */
export function tableFor(l: PlanLayout, rects: readonly FurnRect[], seats: readonly Pick<Seat, 'x' | 'y'>[], s: Pick<Seat, 'x' | 'y' | 'face' | 'furn'>, owner: ReadonlyMap<number, number> = new Map()): number {
  const r = rects[s.furn];
  const kd = furnKind(r);
  if (kd.back === undefined) return -1;
  const T = COHABIT.TABLE;
  const [fx, fy] = s.face;
  // 座位点到家具前缘、到靠背面的距离（沿朝向）
  const front = kd.d / 2 - kd.seatIn;
  let best = -1;
  let bl = Infinity;
  let be = Infinity;
  for (const u of l.units) {
    const o = owner.get(u.i);
    if (o !== undefined && o !== s.furn && tableClass(rects[o].kind) !== tableClass(r.kind)) continue;
    const along = (u.x - s.x) * fx + (u.y - s.y) * fy;
    const lat = Math.abs(-(u.x - s.x) * fy + (u.y - s.y) * fx);
    // 方台（轴对齐）沿座位朝向、沿横向的投影半长：正放 = platR；斜放 45° 时是台角，platR·√2
    const ext = l.platR * (Math.abs(fx) + Math.abs(fy));
    if (along <= 0 || lat >= ext) continue;
    const edge = along - ext; // 座位点到台面近边（沿座位中线）
    if (r.kind !== 'chair') {
      // 双人沙发、单人沙发 = 茶几
      const gap = edge - front;
      if (gap < T.SOFA_GAP[0] || gap > T.SOFA_GAP[1]) continue;
    } else {
      const fromBack = edge + kd.back;
      if (fromBack < T.CHAIR_EDGE[0] || fromBack > T.CHAIR_EDGE[1]) continue;
    }
    if (!platformClear(l, u, rects)) continue;
    if (seats.some((q) => unitReaches(l, u, q.x, q.y, PLAN.BODY_R))) continue;
    if (lat < bl - 1e-9 || (Math.abs(lat - bl) <= 1e-9 && edge < be)) {
      best = u.i;
      bl = lat;
      be = edge;
    }
  }
  return best;
}

// ── 身体 ─────────────────────────────────────────────────────────────────────

export type BodyMode = 'auto' | 'held' | 'manual';

export interface Visitor {
  id: number;
  walker: Walker;
  mode: BodyMode;
  lastX: number;
  lastY: number;
  moving: boolean;
  /** 站着的倒计时（s） */
  pause: number;
  /** 正在看的猫（专注驻留）；null = 没在看 */
  watching: number | null;
  /** 这一程的起点与直线距离（算绕行用） */
  legFrom: { x: number; y: number } | null;
  legPath: number;
  /** 别人进到 1.35 m 以内持续了多久（s）——停留代价要撑过 CROWD_S 才算（演示值） */
  crowdedFor: number;
  /** 在还没开的门口等了多久（s，只收挡路的带时） */
  waitFor: number;
  /** 累计：走过的路程里，比直线多走的部分（m） */
  detour: number;
  straight: number;
  /** 「走 · 站 · 坐」：要去 / 正坐着的座位（null = 不坐）；是否已经坐下；累计坐了多久（s） */
  seat: number | null;
  seated: boolean;
  seatedTime: number;
  /** 站定看着一只猫持续了多久（s）——满 STAND_S 空间给一步 */
  watchFor: number;
  /** 这次站定空间递出的那一步（猫从 from 到 unit）；offered = 这次站定已经给过了（只给一次） */
  offer: { cat: number; from: number; unit: number } | null;
  offered: boolean;
  /** 不理猫（Mertens & Turner 1988 的「被动」条件：人坐着看书、不看猫）——坐着时不转头看猫。默认 false */
  ignores: boolean;
  /** 节奏里给了 attend 时：坐着的这一段（看猫 / 不看猫）还剩多久（s），到 0 就换另一段 */
  attendLeft: number;
  /** attend.near / activities.near：上一步在 near 以内的猫（按 cats 里的序号记位） */
  nearCats: number;
  /** 节奏里给了 activities 时：坐着此刻在做什么（null = 没坐着） */
  activity: 'cat' | 'talk' | 'phone' | null;
  /** 坐着时：被引来的猫已经在座位前方那台上、他也看着它，累计了多久（s；meetThenSide 用） */
  meetHeld: number;
  /** social 开着时：同组编号（单人 = 自己的 id；组里排在最前的在场者是领头）、这一程要去的交叉点（−1 = 没有）、
   *  下一个交叉点被别人占着已经等了多久（s） */
  party: number;
  goalNode: number;
  yieldFor: number;
}

/** 空间此刻为谁给哪只猫铺的路（画虚线用）：sit = 坐着（一路铺到座位前方那台）、stand = 站定（只一步） */
export interface Guide {
  kind: 'sit' | 'stand';
  person: number;
  cat: number;
  /** 单元下标序列：猫脚下 → … → 目标 */
  path: number[];
}

export type CatState = 'sit' | 'lie' | 'walk' | 'approach' | 'retreat' | 'wait' | 'held';

export interface Cat {
  id: number;
  walker: Walker;
  mode: BodyMode;
  /** CatCfg.restMax > 0 时：正在休息；这一段（休息 / 醒着）还剩多久（s） */
  resting: boolean;
  restLeft: number;
  /** 脚下单元（空房间档为 null：猫在地面） */
  unit: PlanUnit | null;
  /** 下一落点（等它成形） */
  pending: PlanUnit | null;
  /** 转移中：起落两台都维持展开 */
  transfer: { from: PlanUnit; to: PlanUnit } | null;
  state: CatState;
  phaseTime: number;
  /** 代价 1 已经忍了多久（s） */
  tolerated: number;
  /** 退开后的潜伏倒计时（s） */
  latency: number;
  /** 等落点成形等了多久（s） */
  waited: number;
  /** 正在靠近的访客 */
  approaching: number | null;
  /** 下一次判「被动靠近」还要等多久（s） */
  passiveIn: number;
  /** 台上靠近：正朝哪个访客走、要停在离他多远、等下一台落下等了多久（approachTravel = 1 时用） */
  homing: { person: number; stop: number; wait: number } | null;
  /** catFloor：正要上哪台、到了台下还要等多久才跳得上去（need）、已经等了多久 */
  climb: { unit: PlanUnit; need: number; wait: number } | null;
  /** 在地面上的时长（空房间档恒等于在场时长） */
  floorTime: number;
  /** 统计：最近访客 > 1 m 的时长、在场时长、在一格上安稳待着的时长 */
  farTime: number;
  presentTime: number;
  settledTime: number;
  transfers: number;
}

export interface Ledger {
  counts: Record<EventKind, number>;
  seconds: Record<EventKind, number>;
}

interface PairState {
  active: Record<EventKind, boolean>;
  hold: Record<EventKind, number>;
  /** 共用单元（CohabitSim.coUse）：这一对此刻连续共用了多久、记上了没有 */
  share: { hold: number; active: boolean };
}

export interface Link {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: EventKind;
}

function emptyLedger(): Ledger {
  return { counts: { gaze: 0, warmth: 0, touch: 0, pass: 0 }, seconds: { gaze: 0, warmth: 0, touch: 0, pass: 0 } };
}

export interface CohabitOpts {
  grid?: number;
  radius?: number;
  space?: SpaceMode;
  reading?: Reading;
  reach?: number;
  threshold?: number;
  fade?: number | null;
  decay?: number;
  mode?: ResponseMode;
  fov?: number;
  clearance?: number | null;
  lane?: boolean;
  look?: boolean;
  fill?: number;
  seed?: number;
  /** 一开场放不放人 / 猫（默认按 OPENING） */
  opening?: boolean;
  auto?: boolean;
  /** 空间的目的「促成相遇」规则开关（默认开；关 = 单元只跟痕迹） */
  goal?: boolean;
  /** 让路只收挡路的带（COHABIT.FACES）；默认关 = 整个单元让位的旧口径 */
  faces?: boolean;
  /** 触发档（默认 trace = 旧口径；posture = 「走 · 站 · 坐」，格数默认随之取 COHABIT.SEATS.GRID） */
  trigger?: TriggerMode;
  /** 引导方式（「走 · 站 · 坐」 · 会动的单元；省略 = COHABIT.GUIDE） */
  guide?: Partial<GuideCfg>;
  /** 猫的常量：省略 = COHABIT.CAT（演示值）；部分覆盖逐项替换 */
  cat?: Partial<CatCfg>;
  /** 访客有身体、结伴、挑位置时离陌生人远一点（COHABIT.SOCIAL）；默认关 = 旧口径逐位不变 */
  social?: boolean;
  /** 猫能下地：会动 / 钉死两档的猫也能下地、再跳上台（COHABIT.CAT.upBias…）；默认关 = 猫只在台上（旧口径） */
  catFloor?: boolean;
  /** 单元外形：省略 = round 圆台（旧口径逐位不变）；square = 方形单元（squarePlanLayout，Lab 2-15 用） */
  unit?: 'round' | 'square';
  /**
   * 单元铺到哪：省略 = field（Lab.12 那块场地居中，旧口径逐位不变）；room = 铺满整间房、台数不变（planLayout 的 cover，
   * 2026-10-27 Lab 2-15 用）。只配「走 · 站 · 坐」规则：落在墙上的那圈交叉点要靠家具层的 nodeOff 关掉。
   */
  cover?: 'field' | 'room';
  /** 人坐下、面前那台落下来当桌子（COHABIT.TABLE）；省略 = 单元铺满整间房时开（只有那套家具有桌子可落），否则关 */
  tables?: boolean;
  /**
   * 错身（2026-10-28，作者确认「两侧单元都收在天花板上时，人可以侧身错过」）：social 开着时，一个交叉点四周的单元都没落成墙、
   * 也不在家具里，这个点就是一片空地——走着的人可以从站在那儿的人身边过去（只路过、不停下），规划路线也不再把它当成堵死。
   * 空地上两个人错得开身（铺满整间房时过道芯到芯 0.83 m，两个身体 0.88 m，单元收着时地面是空的）；四周有单元落着就照旧一点一个人。
   * 画面上让走着的那个往旁边让开（`drawPos`），模型里的距离照旧按格线上的位置算。省略 = 单元铺满整间房时开，否则关（研究与案例页对照图逐位不变）
   */
  squeeze?: boolean;
  /** 访客的节奏（站多久、看猫多久、去不去坐、坐多久）：省略 = COHABIT.VISITOR / SEATS 那几个演示值（研究与案例页对照图用的）；部分覆盖逐项替换 */
  pace?: Partial<VisitorPace>;
  /*
   * 2026-11-08 规则审阅（项目二_人猫同台lab.md §14.29）改掉的四处，各自一个开关。省略 = 单元铺满整间房时开（Lab 2-14 自由演示、
   * 2-15、标准场景研究），否则关 ⇒ 案例页对照图与「正文对照」四钮（场地居中）逐位不变。
   */
  /**
   * 第 5 条 · 每个访客、每只猫各用一串随机数（种子由场次种子与它的编号定）。关着时所有人和猫共用一串：引导开 / 关两档只要有一只猫
   * 做了不同的决定，后面所有访客的站、坐、去哪都跟着换一批随机数，同种子配对只配上了开头一段。开着时空间不同造成的差别照样在，
   * 访客自己的随机安排两档相同。不改任何规则。
   */
  streams?: boolean;
  /**
   * 第 1 条 · 引导每一步都现挑去哪台：座位前方 / 旁边的候选里，第一台此刻不盖任何坐着的人头顶的（它落得下来）；一台都没有就不引。
   * 关着时每个座位固定一台，而 20 座的标准布置里 16 座的前方那台盖着邻座的头，邻座一有人它就落不下来，猫被这次引导占着、
   * 最后一步却到不了（审阅时量到坐着引猫的步里 51% 指向这种台）。
   */
  retarget?: boolean;
  /**
   * 人身边的台更吸引猫（2026-11-28，作者「人周围能够碰触到的单元更吸引猫，其他单元都是通道形式的和平台形式的」）：
   * 一台开始落下时，它在一位坐着的人身边（共温带 1.5 m 内，或正当他的茶几），就给猫多成一层，猫更愿意走过去（cat.roofPull）；
   * 别处的台只成平台。这个函数在一台开始落下时问一次：多成的那一层敞开那半圈朝哪（平面方位角），不成 = null。
   * 由立体层给（cohabit-solid 的 roofToward，与 2-15 定形是同一个函数）。不给 = 全是平台，逐位不变。
   */
  roof?: (u: PlanUnit, sim: CohabitSim) => number | null;
  /**
   * 第 3 条 · 同伴没坐上（座被抢、门口等太久另选了路、猫占着的台盖在座位头顶）：每次站着停满一段（pace.pause）就再找一次领头
   * 座位附近（PARTY_SEAT 以内）的空座。关着时只在领头去坐那一刻派一次座，没坐上就在领头身边站满整段。
   */
  seatRetry?: boolean;
  /**
   * 第 10 条 · R5 只拦「加了它，本来有路的人就没路」的那台。关着时只要此刻有人没路，这一步所有要成墙的单元都被钉在墙线以下——
   * 而坐着的人面前的桌子一落成墙（桌子带在用、收不了），他的入口常被桌子与家具围住，判成「没路」（他起身桌子就收，并没有被困住），
   * 于是他坐着的整段里房间一台新的都落不下来（猫只上落满的台）。2026-11-08 量到：标准场景会动档 37% 的时间步是这样。
   */
  exitDiff?: boolean;
  /**
   * 感知层（2026-11-18，`cohabit-sense.ts`）：空间每一步做决定时读的人和猫换成传感器给得出的那一份（位置误差、被挡丢失、
   * 头朝向误差，读不到的意图换成看得见的量）。人和猫自己的行为、记账仍按真值。省略 = 空间读真值（此前的口径，逐位不变）。
   */
  sense?: SpaceSense;
}

/**
 * 感知层的接口：每一步空间做决定之前 `observe` 一次，空间这一步读 `seenPeople` / `seenCats`（与 sim.people / sim.cats
 * 同序、同 id；读不到的字段由实现换掉，空间写回的字段落到哪里也由实现决定）。
 */
export interface SpaceSense {
  observe(sim: CohabitSim, dt: number): void;
  seenPeople(): Visitor[];
  seenCats(): Cat[];
}

/** 访客的节奏：站着停多久 · 看猫站多久 · 下一站去看猫的几率 · 下一站去坐的几率 · 坐多久（秒） */
export interface VisitorPace {
  pause: { min: number; max: number };
  watch: { min: number; max: number };
  toCatP: number;
  sitP: number;
  sit: { min: number; max: number };
  /**
   * 坐着的人看猫与不看猫交替（秒）：坐下先看 look 那么久，再有 away 那么久不看（面朝座位的朝向、不转头，即 Visitor.ignores），如此往复。
   * 省略 = 坐着时一直看 3 m 内最近的那只猫（旧口径，逐位不变）。站着看猫不受它影响。
   */
  attend?: {
    look: { min: number; max: number };
    away: { min: number; max: number };
    /** 有猫来到这么近（m）以内（上一步还在外面）：正在不看的人立刻转去看它，重新计一段「看」。省略 = 只按时长交替 */
    near?: number;
  };
  /**
   * 试验（2026-11-27，没有实测支撑）：坐着的人在几种活动之间切换，给了它就不用 attend。看猫（cat）时才算注视；
   * 和同伴说话（talk，同组有人坐着才有，面朝同伴）与看手机（phone）都不看猫。一段做完按权重 w 抽下一种，时长取 dur；
   * 坐下先看猫；near 同 attend.near。权重与时长都是试验值，见 PACE_ACTIVITIES_TRIAL。
   */
  activities?: {
    near?: number;
    cat: { w: number; dur: { min: number; max: number } };
    talk: { w: number; dur: { min: number; max: number } };
    phone: { w: number; dur: { min: number; max: number } };
  };
}

/** 研究与案例页对照图用的那一套（COHABIT.VISITOR / SEATS 原值，模块默认） */
export const PACE_STUDY: VisitorPace = {
  pause: COHABIT.VISITOR.pause,
  watch: COHABIT.VISITOR.watch,
  toCatP: COHABIT.VISITOR.toCatP,
  sitP: COHABIT.SEATS.SIT_P,
  sit: COHABIT.SEATS.SIT,
};

/**
 * 台架自由演示用的节奏（2026-10-27，作者看 2-14 / 2-15「人是不是有一点不太爱动」）。PACE_STUDY 下实测（2-15 配置 ·
 * 6 人 2 猫 · 4 种子 × 600 s）：坐着 64% · 原地站着 28% · 真在走 5.6%，平均 75 s 才挪一次——站着停 8–45 s、一半几率去坐、
 * 一坐 90–240 s，三个都是演示值，资料里没有猫咖访客多久挪一次、一次坐多久的实测数。这一套：站着停 3–12 s、去坐的几率 0.35、
 * 一坐 40–120 s，看猫的时长不动（那是有目的的停留，「站」的规则靠它）。同一配置实测：坐着 56% · 站着 27% · 走 14%，约 37 s
 * 挪一次；共温不变（1118 → 1133 s）、坐下时桌子仍全部到位，共触少了约三成（305 → 215 s：坐着的人少了，猫凑到人身边的机会也少）。
 * 2026-10-28 作者「可以坐久一点」：一坐 40–120 → 60–180 s，同时单元铺满整间房时开了错身（CohabitOpts.squeeze）。
 * 实测（6 人 2 猫 · 4 种子 × 600 s，会动 / 钉死 / 空房间）：坐着 62% / 59% / 62%，走 11% / 14% / 12%；
 * 错身关着时同一节奏是 54% / 25% / 44%——钉死与空房间里人大半时间被站着的人堵在原地。
 * 2026-11-08 作者「猫咖里的真实顾客不应该是只坐三分钟的」：一坐 60–180 s → 10–30 分钟（600–1800 s）。没有研究量过猫咖
 * 访客一次坐多久；能查到的只有店家的计时规矩——一次预约 30–60 分钟、也常订 1–2 小时（Hirsch 等 2025 那家店一天约 59 位
 * 顾客，没写停留时长）。10–30 分钟 = 一次 30–60 分钟的到访里坐两三回、中间起身看猫走动几分钟；站着停与看猫的时长不动。
 * 研究的标准场景（6 人 4 猫，scripts/cohabit/guide-effect.mjs）也用这一套。
 * 只给台架的自由演示与新的标准场景研究；案例页对照图与 2-14 的「正文对照」四钮仍用 PACE_STUDY（否则正文引用的读数会跟着变）。
 * 2026-11-27 作者「人不应该 99% 的时间都看着猫」：坐着的人看猫一段（30–90 s）、不看一段（50–160 s）交替（attend）。此前坐着的人
 * 一直看 3 m 内最近的猫，标准场景里猫 90% 的时间有人理，几乎总按 Mertens 与 Turner「人主动互动」那组数走。目标取 Hirsch 等 2025
 * 逐只跟拍的数：44.4% 的时间没有任何人与猫互动，只看或逗 29.0% + 摸 23.2% = 52.2%。按它标定（scripts/cohabit/calibrate-attend.mjs，
 * 标准场景 · 8 种子 × 1800 s，扫不看一段的平均时长）：105 s → 52.6%，120 → 50.6%，135 → 49.3%，150 → 47.3%；取 105（50–160 s）。
 * 每一段多长没有实测，是演示值；比例有出处。猫那组数不用重标：calibrate-mt 本来就是按「不理猫 / 主动互动」两种条件分别标的。
 * 同日作者「先看再不看、如此交替，有点太死板」：加一条——有猫来到 1.5 m 内（上一步还在外面），正在不看的人立刻转去看它、
 * 重新计一段「看」（attend.near）。标定也改到钉死档（Hirsch 那家店是固定层架的普通猫咖，与 calibrate-levels 同一个口径）：
 * 只按时长交替时钉死档是 50.8%（会动 · 引导开 52.6%）；加了这条以后猫来得频繁，看 30–90 s 时把不看拉到平均 200 s 也有 55.1%，
 * 所以连「看一段」一起调：看 20–60 s、不看 70–200 s → 51.8%（8 种子 × 1800 s）。
 */
export const PACE_DEMO: VisitorPace = {
  ...PACE_STUDY,
  pause: { min: 3, max: 12 },
  sitP: 0.35,
  sit: { min: 600, max: 1800 },
  attend: { look: { min: 20, max: 60 }, away: { min: 70, max: 200 }, near: COHABIT.BAND.far },
};

/**
 * 试验用的节奏（2026-11-27，作者「第三个做法试验性质地去做」）：坐着的人在看猫、和同伴说话、看手机之间切换。
 * 没有猫咖访客时间分配的实测，三种活动的时长与权重都是试验值，只有两处有来由：整体比例仍按 Hirsch 等 2025 的
 * 「一只猫约 52% 的时间有人理」调（calibrate-attend.mjs 的 activities 一档）；两人交谈时看手机约占一成
 * （Vanden Abeele 等 2019：100 对学生各谈 10 分钟，62 对里有人用手机，用的那些中位 99 s）。
 * 钉死档标定（8 种子 × 1800 s）：看猫的权重 2.2 / 1 / 0.3 / 0.1 / 0.05 → 猫有人理 79% / 75% / 67% / 55% / 54%。权重压到 0.05 才接近 52%：
 * 坐下先看、猫来到 1.5 m 内就看，这两样已经占了大半，自己想起来去看猫的份额几乎不剩。
 * 台架与标准场景研究不用它，只给对照脚本比三种写法。
 */
export const PACE_ACTIVITIES_TRIAL: VisitorPace = {
  ...PACE_STUDY,
  pause: PACE_DEMO.pause,
  sitP: PACE_DEMO.sitP,
  sit: PACE_DEMO.sit,
  activities: {
    near: COHABIT.BAND.far,
    cat: { w: 0.05, dur: { min: 20, max: 90 } },
    talk: { w: 1, dur: { min: 30, max: 150 } },
    phone: { w: 0.25, dur: { min: 20, max: 100 } },
  },
};

export class CohabitSim {
  readonly layout: PlanLayout;
  readonly graph: AisleGraph;
  /** 人的痕迹（视野内落地） */
  readonly field: TraceField;
  /** 猫的台面痕迹（脚下单元） */
  readonly catField: TraceField;
  readonly act: Activation;
  readonly catchment: Catchment;
  readonly catCatchment: Catchment;
  space: SpaceMode;
  people: Visitor[] = [];
  cats: Cat[] = [];
  ledger: Ledger = emptyLedger();
  /** 此刻各对之间正在发生的事件（画线用） */
  links: Link[] = [];
  reach: number;
  decay: number;
  fade: number | null;
  fov: number;
  clearance: number | null;
  lane: boolean;
  look: boolean;
  auto: boolean;
  goal: boolean;
  speed: number;
  readonly blocked: Uint8Array;
  /** 方台 · 钉死档：落着的单元四个角堵住的交叉点（站不了人，路过可以）；其余情形 null */
  private fixedCorners: Uint8Array | null = null;
  /** 程度 ≥ WALL_AT：对人是墙 */
  readonly wall: Uint8Array;
  /** 被 R5 钉在墙线以下的单元（想落、落了会困住人） */
  readonly heldR5: Uint8Array;
  /** 让路只收挡路的带（faces）：每单元 BANDS 条带各自的收回程度 0–1（1 = 收直到芯上）、本步被请求、猫身下不许收、此刻是墙、
   *  开不了的墙（猫身下 ⇒ 规划与 R5 只认这些） */
  faces: boolean;
  readonly bandOpen: Float32Array;
  readonly bandWant: Uint8Array;
  readonly bandHold: Uint8Array;
  readonly bandWall: Uint8Array;
  readonly bandHard: Uint8Array;
  /** 桌子（COHABIT.TABLE）开关；tableBy = 此刻每台被哪件家具当桌子要着（件号，−1 = 没有）；
   *  tableSeat / tableReady = 坐在有桌子可落的座位上的人·秒、其中桌子已经落到位（对人是墙）的人·秒 */
  readonly tables: boolean;
  /** 错身（CohabitOpts.squeeze） */
  readonly squeeze: boolean;
  /** 规则审阅那四处（CohabitOpts.streams / retarget / seatRetry / exitDiff） */
  readonly streams: boolean;
  readonly retarget: boolean;
  readonly seatRetry: boolean;
  readonly exitDiff: boolean;
  readonly tableBy: Int16Array;
  /**
   * 人身边的台（CohabitOpts.roof）：roofed = 这台这次落下给猫多成了一层（1 = 有顶的半边，2 = 正当茶几、上面多一层；0 = 平台），
   * 开始落下时定、收回天花才清（形不换）；roofFace = 敞开那半圈朝哪
   */
  private readonly roof: ((u: PlanUnit, sim: CohabitSim) => number | null) | null;
  readonly roofed: Uint8Array;
  readonly roofFace: Float64Array;
  private readonly roofSet: Uint8Array;
  /** 感知层（opts.sense）；null = 空间读真值 */
  private readonly sense: SpaceSense | null;
  tableSeat = 0;
  tableReady = 0;
  /**
   * 共用单元（作者 2026-11-28 定）：一台单元已经落成某位坐着的人的桌子，同时有猫停在这台上。
   * 按人和猫逐对记（两个人共用一张桌子就各记一次），连续满 MIN_S.warmth（与共温同一个最短时长）才记一次，之后按秒累计。
   * 只是多记一项，不进四类事件的 ledger，不改任何规则；tables 关着时恒 0。
   */
  coUse = { count: 0, seconds: 0 };
  /** 触发档；「走 · 站 · 坐」下的家具、座位，空间此刻铺的路，累计「猫到了坐着的人座位前方那台」次数 */
  readonly trigger: TriggerMode;
  /** 家具清单（可加减、拖动；「走 · 站 · 坐」默认 = 标准布置）与由它算出的占位 / 座位 */
  furniture: FurnSpec[];
  furn: Furnishing | null;
  seats: Seat[];
  guides: Guide[] = [];
  catArrivals = 0;
  /** 共温 / 共触里人坐着的那部分（人·猫·秒；审阅第 6 条：共触里有不少是人路过猫身边） */
  seatedWarmth = 0;
  seatedTouch = 0;
  guide: GuideCfg;
  /** 猫的常量（构造时从 COHABIT.CAT + opts.cat 拷一份） */
  readonly cat: CatCfg;
  /** 访客的节奏（构造时从 PACE_STUDY + opts.pace 拷一份） */
  readonly pace: VisitorPace;
  /** social 开关；occ = 每个交叉点此刻被谁的身体占着（访客 id，0 = 空；每个子步按位置重建、走动时即时占） */
  readonly social: boolean;
  readonly occ: Int32Array;
  /** catFloor 开关（空房间档无所谓：猫本来就在地面） */
  readonly catFloor: boolean;
  /** social 的读数：访客走着的人·秒、两个不同组的人身体中心离得最近的那一刻（m） */
  walkTime = 0;
  minGap = Infinity;
  t = 0;
  private nextId = 1;
  private readonly seed: number;
  private readonly rng: () => number;
  /** streams 开着时每个访客 / 每只猫自己那串（按编号）；cur = 此刻在替谁做决定（null = 共用那串） */
  private readonly actorRng = new Map<number, () => number>();
  /** 坐着看猫 / 不看猫的时长用的那几串（pickAttend） */
  private readonly attendRng = new Map<number, () => number>();
  /** 猫休息 / 醒着的时长用的那几串（restRand） */
  private readonly restRng = new Map<number, () => number>();
  private cur: (() => number) | null = null;
  /** 此刻盖在某个坐着的人头顶的单元（stepSpace 里算；retarget 挑引导目标时避开） */
  private readonly overSeated: Uint8Array;
  private readonly inputsBuf: Float64Array;
  private readonly catInputsBuf: Float64Array;
  private readonly pairs = new Map<string, PairState>();
  private readonly wallScratch: Uint8Array;
  /** 全落带段只依赖本实例的布局；换网格 / 半径会新建实例。保持 JS double，不经 Float32 舍入。 */
  private readonly fullBandSegments: readonly (readonly [number, number, number, number])[];

  constructor(opts: CohabitOpts = {}) {
    this.trigger = opts.trigger ?? 'trace';
    const posture = this.trigger === 'posture';
    if (opts.cover === 'room' && !posture) throw new Error("cover: 'room' 只配「走 · 站 · 坐」规则（trigger: 'posture'）");
    const base = planLayout(opts.grid ?? (posture ? COHABIT.SEATS.GRID : COHABIT.GRID_DEF), opts.radius ?? RING.RADIUS_DEF, opts.cover ?? 'field');
    this.layout = opts.unit === 'square' ? squarePlanLayout(base) : base;
    this.fullBandSegments = this.layout.units.flatMap((u) => Array.from({ length: BANDS }, (_, j): readonly [number, number, number, number] => {
      const a = bandAngle(j);
      const cx = Math.cos(a);
      const cy = Math.sin(a);
      const R = this.layout.bandReach ? this.layout.bandReach[j] : this.layout.platR;
      return [u.x + cx * this.layout.mastR, u.y + cy * this.layout.mastR, u.x + cx * R, u.y + cy * R];
    }));
    this.furniture = posture ? standardFurniture(this.layout) : [];
    this.furn = posture ? furnishRoom(this.layout, this.furniture) : null;
    this.graph = aisleGraph(this.layout, this.furn ?? undefined);
    this.seats = placeSeats(this.layout, this.graph);
    this.guide = { ...COHABIT.GUIDE, ...opts.guide };
    this.cat = { ...COHABIT.CAT, ...opts.cat };
    this.pace = { ...PACE_STUDY, ...opts.pace };
    this.social = opts.social ?? false;
    this.catFloor = opts.catFloor ?? false;
    this.occ = new Int32Array(this.graph.nodes.length);
    const threshold = opts.threshold ?? PLAN.DEMO.threshold;
    this.fade = opts.fade === undefined ? PLAN.DEMO.fade : opts.fade;
    const cap = this.fade === null ? Infinity : threshold;
    this.field = new TraceField(this.layout.roomM, PLAN.CELL, cap);
    this.catField = new TraceField(this.layout.roomM, PLAN.CELL, cap);
    this.act = new Activation(this.layout.units.length, threshold, opts.mode ?? 'follow', opts.fill ?? PLAN.FILL.def);
    const reading = opts.reading ?? 'nearest';
    this.catchment = buildCatchment(this.layout, this.field, reading);
    // 两场的网格几何和读法完全相同；只共享只读索引表，痕迹数据、cap 和输入缓冲仍各自独立。
    this.catCatchment = this.catchment;
    this.space = opts.space ?? 'live';
    this.reach = opts.reach ?? PLAN.ATTENTION.reach;
    this.decay = opts.decay ?? PLAN.DECAY;
    this.fov = opts.fov ?? PLAN.ATTENTION.fov;
    this.clearance = opts.clearance === undefined ? PLAN.ATTENTION.clearance : opts.clearance;
    this.lane = opts.lane ?? PLAN.ATTENTION.lane;
    this.look = opts.look ?? PLAN.ATTENTION.look;
    this.auto = opts.auto ?? true;
    this.goal = opts.goal ?? true;
    this.speed = COHABIT.VISITOR.speed;
    this.seed = opts.seed ?? 20261006;
    this.rng = makeRng(this.seed);
    const n = this.layout.units.length;
    this.inputsBuf = new Float64Array(n);
    this.catInputsBuf = new Float64Array(n);
    this.blocked = new Uint8Array(n);
    this.wall = new Uint8Array(n);
    this.heldR5 = new Uint8Array(n);
    this.tables = opts.tables ?? opts.cover === 'room';
    this.squeeze = opts.squeeze ?? opts.cover === 'room';
    this.streams = opts.streams ?? opts.cover === 'room';
    this.retarget = opts.retarget ?? opts.cover === 'room';
    this.seatRetry = opts.seatRetry ?? opts.cover === 'room';
    this.exitDiff = opts.exitDiff ?? opts.cover === 'room';
    this.overSeated = new Uint8Array(n);
    this.tableBy = new Int16Array(n).fill(-1);
    this.roof = opts.roof ?? null;
    this.roofed = new Uint8Array(n);
    this.roofFace = new Float64Array(n);
    this.roofSet = new Uint8Array(n);
    this.wallScratch = new Uint8Array(n);
    this.faces = opts.faces ?? false;
    this.sense = opts.sense ?? null;
    this.bandOpen = new Float32Array(n * BANDS);
    this.bandWant = new Uint8Array(n * BANDS);
    this.bandHold = new Uint8Array(n * BANDS);
    this.bandWall = new Uint8Array(n * BANDS);
    this.bandHard = new Uint8Array(n * BANDS);
    this.applySpace();
    if (opts.opening ?? true) {
      for (const o of COHABIT.OPENING.people) {
        const k = nearestNode(this.graph, o.x * this.layout.pitch4, o.y * this.layout.pitch4);
        this.addPerson(this.graph.nodes[k].x, this.graph.nodes[k].y);
      }
      for (const u of COHABIT.OPENING.cats) this.addCat(this.layout.units[Math.min(u, n - 1)]);
    }
  }

  /** 「走 · 站 · 坐」：第 u 台的平台会盖到坐在 (x,y) 的人头顶——平台外缘伸进身体圈（平台底 1.08 m < 坐着的头顶 ≈1.25 m） */
  overHead(u: PlanUnit, x: number, y: number): boolean {
    return unitReaches(this.layout, u, x, y, PLAN.BODY_R);
  }

  /** 这个人在过道图上算在哪个交叉点：坐着 = 座位入口，否则离他最近的能站的那个 */
  nodeOf(p: Visitor): number {
    if (p.seated && p.seat !== null) return this.seats[p.seat].node;
    return nearestNode(this.graph, p.walker.x, p.walker.y);
  }

  /** R5：这组墙之下每个在场访客都还有路到门（「走 · 站 · 坐」按 nodeOf；痕迹档走 everyoneHasExit，逐位不变） */
  private exitOk(wall: Uint8Array, planWall: Uint8Array | null, only: readonly boolean[] | null = null): boolean {
    if (!this.furn) return everyoneHasExit(this.layout, this.graph, this.people.filter((_, i) => !only || only[i]).map((p) => p.walker), wall, planWall);
    const doors = new Set(this.graph.door);
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i];
      if (!p.walker.present || (only && !only[i])) continue;
      if (!shortestPath(this.layout, this.graph, this.nodeOf(p), doors, wall, planWall)) return false;
    }
    return true;
  }

  /** 这组墙之下每个访客（按 people 的顺序）有没有路到门（exitDiff 用：加墙之前谁本来就有路） */
  private exitsOf(wall: Uint8Array, planWall: Uint8Array | null): boolean[] {
    const doors = new Set(this.graph.door);
    return this.people.map((p) => {
      if (!p.walker.present) return false;
      const from = this.furn ? this.nodeOf(p) : nearestNode(this.graph, p.walker.x, p.walker.y);
      return !!shortestPath(this.layout, this.graph, from, doors, wall, planWall);
    });
  }

  // ── 空间三档 ──────────────────────────────────────────────────────────────

  /** 换档：钉死 = 偶数行全落、永不更新；空房间 = 没有单元，猫下到地面 */
  setSpace(m: SpaceMode): void {
    if (m === this.space) return;
    this.space = m;
    this.applySpace();
  }

  private applySpace(): void {
    this.act.reset();
    this.heldR5.fill(0);
    this.resetBands();
    if (this.space === 'fixed') {
      if (!this.furn) {
        for (const u of this.layout.units) if (u.row % 2 === 0) this.act.degree[u.i] = 1;
      } else {
        // 「走 · 站 · 坐」（8×8）：一台落着就堵死四周四条过道，整行落下会把人圈死——偶数行逐台试落，
        // 落了让任一能站的交叉点走不到门的不落（R5 的静态版）；盖到座位头顶的不落（静态的设计不会把平台挂在座位上）
        const fixed = new Uint8Array(this.layout.units.length);
        for (const u of this.layout.units) {
          if (u.row % 2 || this.seats.some((q) => this.overHead(u, q.x, q.y))) continue;
          fixed[u.i] = 1;
          // 方台：落着的四个角把正对的交叉点堵了（站不了，平常也不从那儿走）；圆台的台缘离交叉点 0.17 m，旧口径不算它。
          // 两条都要：每个交叉点（含被堵的）挤得到门口——没有死角；每个还能站的点不路过被堵的点也走得到门口
          const blocked = this.layout.bandReach ? cornerNodes(this.layout, this.graph, fixed) : null;
          const reach = doorReach(this.layout, this.graph, fixed);
          const clean = blocked ? doorReach(this.layout, this.graph, fixed, null, blocked) : reach;
          for (let i = 0; i < this.graph.door[0]; i++)
            if (!this.furn.nodeOff[i] && (!reach[i] || (blocked && !blocked[i] && !clean[i]))) {
              fixed[u.i] = 0;
              break;
            }
        }
        for (let u = 0; u < fixed.length; u++) if (fixed[u]) this.act.degree[u] = 1;
      }
    }
    // 方台 · 钉死档：落着的单元四个角正对交叉点，那些点站不了人、平常也不从那儿走（被困在那儿时挤得出去，见 stepAside）
    this.fixedCorners = this.layout.bandReach && this.space === 'fixed' ? cornerNodes(this.layout, this.graph, this.act.degree) : null;
    for (const c of this.cats) {
      // 换了空间，旧地面路线 / 跨台转移已不再有效。先确定新落点，再一起取消旧任务；
      // 还在同一张合法台面上的猫留在原处，地面上或跨台途中的猫落到最近的合法单元。
      let unit = this.space === 'empty' ? null : c.unit;
      if (this.space !== 'empty' && (!unit || c.transfer || Math.hypot(c.walker.x - unit.x, c.walker.y - unit.y) > this.layout.platR))
        unit = nearestUnit(this.layout, c.walker.x, c.walker.y);
      if (unit && this.space === 'fixed' && this.act.degree[unit.i] < 1) {
        const formed = this.layout.units.filter((u) => this.act.degree[u.i] >= 1);
        unit = formed.length
          ? formed.reduce((b, u) => (Math.hypot(u.x - c.walker.x, u.y - c.walker.y) < Math.hypot(b.x - c.walker.x, b.y - c.walker.y) ? u : b), formed[0])
          : null;
      }
      const keepPosition = !unit || (unit === c.unit && !c.transfer && Math.hypot(c.walker.x - unit.x, c.walker.y - unit.y) <= this.layout.platR);
      c.unit = unit;
      c.walker.place(keepPosition ? c.walker.x : unit!.x, keepPosition ? c.walker.y : unit!.y);
      c.pending = null;
      c.transfer = null;
      c.climb = null;
      c.homing = null;
      c.approaching = null;
      c.waited = 0;
      c.phaseTime = 0;
      c.state = c.mode === 'held' ? 'held' : 'sit';
      this.keepSupport(c);
    }
    this.refreshWalls();
  }

  private refreshWalls(): void {
    for (let u = 0; u < this.wall.length; u++) this.wall[u] = this.act.degree[u] >= COHABIT.WALL_AT ? 1 : 0;
  }

  // ── 放人放猫 ──────────────────────────────────────────────────────────────

  addPerson(x: number, y: number, party?: number): Visitor | null {
    if (this.people.length >= COHABIT.MAX_PEOPLE) return null;
    const half = this.layout.roomM / 2 - PLAN.BODY_R;
    let px = Math.max(-half, Math.min(half, x));
    let py = Math.max(-half, Math.min(half, y));
    // social：身体占一个交叉点——不在空座上就放到最近一个没人站的交叉点
    const onSeat = this.seatAt(px, py);
    if (this.social && !(onSeat >= 0 && this.seatFree(onSeat))) {
      this.rebuildOcc();
      const k = this.freeNodeNear(px, py, -1);
      if (k < 0) return null;
      px = this.graph.nodes[k].x;
      py = this.graph.nodes[k].y;
    }
    const id = this.nextId++;
    const prevCur = this.cur;
    this.cur = this.openStream(id, 'person', this.people.length) ?? prevCur;
    const walker = new Walker(this.speed, this.seed + id * 7919);
    walker.lookAround = this.look;
    walker.place(px, py);
    const v: Visitor = {
      id,
      walker,
      mode: this.auto ? 'auto' : 'manual',
      lastX: px,
      lastY: py,
      moving: false,
      pause: this.pick(this.pace.pause),
      watching: null,
      legFrom: null,
      legPath: 0,
      crowdedFor: 0,
      waitFor: 0,
      detour: 0,
      straight: 0,
      seat: null,
      seated: false,
      seatedTime: 0,
      watchFor: 0,
      offer: null,
      offered: false,
      ignores: false,
      attendLeft: 0,
      nearCats: 0,
      activity: null,
      meetHeld: 0,
      party: party ?? id,
      goalNode: -1,
      yieldFor: 0,
    };
    this.people.push(v);
    // 「走 · 站 · 坐」：放在空座上 = 直接坐下
    const s = this.seatAt(px, py);
    if (s >= 0 && this.seatFree(s, v)) this.sitDown(v, s);
    this.cur = prevCur;
    return v;
  }

  // ── 座位 ──────────────────────────────────────────────────────────────────

  /** (x,y) 落在哪个座位上（座位点 0.3 m 以内）；没有 = −1 */
  seatAt(x: number, y: number): number {
    for (const s of this.seats) if (Math.hypot(s.x - x, s.y - y) < 0.3) return s.i;
    return -1;
  }

  /** 这个座位空着：没人坐、没人正走去坐，且 1.35 m 内没有别的访客坐着或要坐（猫咖访客彼此是陌生人） */
  seatFree(i: number, me?: Visitor): boolean {
    const s = this.seats[i];
    // 有猫占着的那台盖在这个座位头顶：坐不下（猫脚下的平台收不了）
    for (const c of this.cats) for (const u of this.supportOf(c)) if (this.overHead(u, s.x, s.y)) return false;
    for (const p of this.people) {
      if (p === me || p.seat === null) continue;
      if (p.seat === i) return false;
      // social：陌生人不再是硬条件——选座时按离陌生人的远近排（seatsForParty），挤了也能挨着坐
      if (this.social) continue;
      const o = this.seats[p.seat];
      if (Math.hypot(o.x - s.x, o.y - s.y) < COHABIT.PERSON_D.stranger) return false;
    }
    return true;
  }

  private sitDown(p: Visitor, i: number): void {
    const s = this.seats[i];
    p.meetHeld = 0;
    p.walker.place(s.x, s.y);
    p.walker.heading = Math.atan2(s.face[1], s.face[0]);
    p.walker.gaze = p.walker.heading;
    p.lastX = s.x;
    p.lastY = s.y;
    p.seat = i;
    p.seated = true;
    p.goalNode = -1;
    p.yieldFor = 0;
    p.watching = null;
    p.watchFor = 0;
    p.offer = null;
    p.offered = false;
    p.legFrom = null;
    p.pause = this.pick(this.pace.sit);
    // 坐下先看猫一段（attend 没给时不碰 ignores：标定脚本直接设它）
    p.nearCats = 0;
    if (this.pace.activities) this.startActivity(p, 'cat');
    else if (this.pace.attend) {
      p.ignores = false;
      p.attendLeft = this.pickAttend(p, this.pace.attend.look);
    }
  }

  /** 起身：放开座位，返回入口交叉点（下一程从这儿出发） */
  private standUp(p: Visitor): number {
    const node = p.seat !== null ? this.seats[p.seat].node : nearestNode(this.graph, p.walker.x, p.walker.y);
    p.seat = null;
    p.seated = false;
    p.watching = null;
    if (this.pace.attend || this.pace.activities) p.ignores = false;
    p.activity = null;
    return node;
  }

  /**
   * 坐着看猫 / 不看猫的时长另用一串随机数（种子只看场次种子与这是第几个访客）：开不开 attend，访客自己那串（站多久、去哪、
   * 坐多久）抽到的数都一样，同种子的两档能配对比。
   */
  private attendRand(p: Visitor): number {
    let g = this.attendRng.get(p.id);
    if (!g) {
      const index = Math.max(0, this.people.indexOf(p));
      g = makeRng((Math.imul(this.seed, 0x9e3779b1) ^ 0x3c6ef372 ^ Math.imul(index + 1, 0xc2b2ae35)) >>> 0);
      this.attendRng.set(p.id, g);
    }
    return g();
  }

  private pickAttend(p: Visitor, r: { min: number; max: number }): number {
    return r.min + this.attendRand(p) * (r.max - r.min);
  }

  /** 同组里另一位坐着的人（activities 的「和同伴说话」要有他） */
  private seatedMate(p: Visitor): Visitor | null {
    return this.people.find((q) => q !== p && q.party === p.party && q.seated && q.walker.present) ?? null;
  }

  /** activities：开始一种活动（看猫才算注视） */
  private startActivity(p: Visitor, a: 'cat' | 'talk' | 'phone'): void {
    const acts = this.pace.activities!;
    p.activity = a;
    p.ignores = a !== 'cat';
    p.attendLeft = this.pickAttend(p, acts[a].dur);
  }

  /** activities：一段做完，按权重抽下一种（没有坐着的同伴就不抽「说话」） */
  private nextActivity(p: Visitor): 'cat' | 'talk' | 'phone' {
    const acts = this.pace.activities!;
    const talk = this.seatedMate(p) ? acts.talk.w : 0;
    const r = this.attendRand(p) * (acts.cat.w + talk + acts.phone.w);
    return r < acts.cat.w ? 'cat' : r < acts.cat.w + talk ? 'talk' : 'phone';
  }

  // ── 家具（独立一层：可加减、拖动；标准布置随时能回去）─────────────────────

  /** (x,y) 落在哪件家具上；没有 = −1 */
  furnitureAt(x: number, y: number): number {
    if (!this.furn) return -1;
    return this.furn.rects.findIndex((r) => boxContains(r, x, y));
  }

  /**
   * 这套家具摆得下吗：都在房间里、彼此不重叠（各留 GAP），且每个能站人的交叉点都还走得到门——
   * 家具挡死一块地面就不许摆（R5 的静态版：家具不会自己动，摆的时候就不能把人困住）。
   */
  furnitureFits(specs: readonly FurnSpec[]): boolean {
    const G = COHABIT.SEATS.GAP;
    const half = this.layout.roomM / 2 - G;
    const rects = specs.map(furnRect);
    for (let a = 0; a < rects.length; a++) {
      const r = rects[a];
      if (r.x0 < -half || r.x1 > half || r.y0 < -half || r.y1 > half) return false;
      for (let b = 0; b < a; b++) if (boxesOverlap(r, rects[b], G)) return false;
    }
    const f = furnishRoom(this.layout, specs);
    const g: AisleGraph = { ...this.graph, furn: f };
    const reach = doorReach(this.layout, g, null);
    for (let i = 0; i < g.door[0]; i++) if (!f.nodeOff[i] && !reach[i]) return false;
    return true;
  }

  /** 换一套家具：重算占位、过道、座位。`moved` = 被搬动 / 删掉的那件（坐在上面、正走去坐的人起身）；
   *  删掉时后面的件号前移，其余人的座位按（件号, 第几座）对回去 */
  private refurnish(specs: FurnSpec[], moved: number, removed = false): void {
    const old = this.seats;
    this.furniture = specs;
    this.furn = furnishRoom(this.layout, specs);
    this.graph.furn = this.furn;
    this.seats = placeSeats(this.layout, this.graph);
    const standing: Visitor[] = [];
    // 先把所有旧座位号迁移完。standNode 会读取其他人的座位，不能在新旧下标混用时调用。
    for (const p of this.people) {
      if (p.seat === null) continue;
      const o = old[p.seat];
      if (o.furn === moved) {
        // 坐在被搬动的那件上：起身站到最近能站的交叉点；正走去坐的：放弃这个座位
        if (p.seated) {
          p.seated = false;
          standing.push(p);
        }
        p.seat = null;
        continue;
      }
      const fi = removed && o.furn > moved ? o.furn - 1 : o.furn;
      const n = this.seats.find((q) => q.furn === fi && q.slot === o.slot);
      p.seat = n ? n.i : null;
      if (!n) p.seated = false;
    }
    for (const p of standing) {
      const k = this.standNode(p);
      p.walker.place(this.graph.nodes[k].x, this.graph.nodes[k].y);
      p.lastX = p.walker.x;
      p.lastY = p.walker.y;
      p.pause = 0;
    }
    // 站在新占位里的人挪到最近能站的交叉点
    for (const p of this.people) {
      if (p.seated || !this.furn.rects.some((r) => rectDist(r, p.walker.x, p.walker.y) < PLAN.BODY_R * 0.5)) continue;
      const k = this.standNode(p);
      p.walker.place(this.graph.nodes[k].x, this.graph.nodes[k].y);
      p.lastX = p.walker.x;
      p.lastY = p.walker.y;
      p.legFrom = null;
    }
    if (this.space === 'fixed') this.applySpace();
  }

  /**
   * 搬一件家具到 (x,y)，朝向不变（2026-11-08 起：标准布置有斜放、四个方向都有，不再按「上半边朝下、下半边朝上」自动翻；
   * 转朝向用 rotateFurniture）；摆不下 = false、原地不动
   */
  moveFurniture(i: number, x: number, y: number): boolean {
    const f = this.furniture[i];
    if (!f) return false;
    const next = this.furniture.slice();
    next[i] = { ...f, x, y };
    if (!this.furnitureFits(next)) return false;
    this.refurnish(next, i);
    return true;
  }

  /** 一件家具原地转一个角（弧度，正 = 屏幕上顺时针）；转完摆不下 = false、不动 */
  rotateFurniture(i: number, rad: number): boolean {
    const f = this.furniture[i];
    if (!f) return false;
    const next = this.furniture.slice();
    next[i] = { ...f, face: turnFace(f.face, rad) };
    if (!this.furnitureFits(next)) return false;
    this.refurnish(next, i);
    return true;
  }

  /** 加一件：从房间中心往外按 0.3 m 网格找第一个摆得下的位置；一个都没有 = −1 */
  addFurniture(kind: FurnKind): number {
    if (!this.furn) return -1;
    const half = this.layout.roomM / 2;
    const spots: { x: number; y: number }[] = [];
    for (let x = -half; x <= half; x += 0.3) for (let y = -half; y <= half; y += 0.3) spots.push({ x, y });
    spots.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
    for (const sp of spots) {
      const next: FurnSpec[] = [...this.furniture, { kind, x: sp.x, y: sp.y, face: (sp.y < 0 ? [0, 1] : [0, -1]) as [number, number], ...(this.layout.cover === 'room' ? { ergo: true as const } : {}) }];
      if (!this.furnitureFits(next)) continue;
      this.refurnish(next, this.furniture.length);
      return this.furniture.length - 1;
    }
    return -1;
  }

  removeFurniture(i: number): void {
    if (!this.furniture[i]) return;
    const next = this.furniture.filter((_, k) => k !== i);
    this.refurnish(next, i, true);
  }

  /** 回到标准布置（所有人起身） */
  resetFurniture(): void {
    if (!this.furn) return;
    for (const p of this.people) if (p.seat !== null) {
      if (p.seated) {
        p.seated = false;
        const k = this.social ? this.standNode(p) : this.seats[p.seat].node;
        p.walker.place(this.graph.nodes[k].x, this.graph.nodes[k].y);
        p.lastX = p.walker.x;
        p.lastY = p.walker.y;
        p.pause = 0;
      }
      p.seat = null;
      p.seated = false;
    }
    this.refurnish(standardFurniture(this.layout), -1);
  }

  addCat(at?: PlanUnit | { x: number; y: number }): Cat | null {
    if (this.cats.length >= COHABIT.MAX_CATS) return null;
    const id = this.nextId++;
    this.openStream(id, 'cat', this.cats.length);
    const walker = new Walker(this.cat.speed, this.seed + id * 104729);
    walker.lookAround = false;
    let unit: PlanUnit | null = null;
    let x: number;
    let y: number;
    if (this.space === 'empty') {
      x = at?.x ?? 0;
      y = at?.y ?? 0;
    } else {
      unit = at && 'i' in at ? at : nearestUnit(this.layout, at?.x ?? 0, at?.y ?? 0);
      if (this.space === 'fixed' && (this.act.degree[unit.i] < 1 || this.cats.some((k) => k.unit === unit))) {
        // 钉死档：挪到最近一台落着的；先挑上面还没有猫的（审阅第 8 条：原先几只猫会挪到同一台上、开场叠在一起），都有猫了才不挑
        const down = this.layout.units.filter((u) => this.act.degree[u.i] >= 1);
        const empty = down.filter((u) => !this.cats.some((k) => k.unit === u));
        const f = empty.length ? empty : down;
        if (f.length) unit = f.reduce((b, u) => (Math.hypot(u.x - unit!.x, u.y - unit!.y) < Math.hypot(b.x - unit!.x, b.y - unit!.y) ? u : b), f[0]);
      }
      x = unit.x;
      y = unit.y;
    }
    walker.place(x, y);
    const c: Cat = {
      id,
      walker,
      mode: this.auto ? 'auto' : 'manual',
      unit,
      pending: null,
      transfer: null,
      state: 'sit',
      phaseTime: 0,
      tolerated: 0,
      latency: 0,
      waited: 0,
      approaching: null,
      passiveIn: 1,
      homing: null,
      climb: null,
      floorTime: 0,
      farTime: 0,
      presentTime: 0,
      settledTime: 0,
      transfers: 0,
      resting: false,
      restLeft: 0,
    };
    this.cats.push(c);
    if (unit) this.keepSupport(c);
    if (this.cat.restMax > 0) {
      // 开场：按两段各占多少时间抽它此刻在哪一段，这一段已经过了一部分
      const rest = (this.cat.restMin + this.cat.restMax) / 2;
      const awake = (this.cat.awakeMin + this.cat.awakeMax) / 2;
      c.resting = this.restRand(c) < rest / (rest + awake);
      c.restLeft = this.restRand(c) * this.pickRest(c, c.resting);
      if (c.resting) c.state = 'lie';
    }
    return c;
  }

  /** 休息 / 醒着的时长用的那几串随机数（种子只看场次种子与这是第几只猫）：开不开它，猫自己那串抽到的数都一样 */
  private restRand(c: Cat): number {
    let g = this.restRng.get(c.id);
    if (!g) {
      const index = Math.max(0, this.cats.indexOf(c));
      g = makeRng((Math.imul(this.seed, 0x9e3779b1) ^ 0x1b873593 ^ Math.imul(index + 1, 0xcc9e2d51)) >>> 0);
      this.restRng.set(c.id, g);
    }
    return g();
  }

  private pickRest(c: Cat, resting: boolean): number {
    const lo = resting ? this.cat.restMin : this.cat.awakeMin;
    const hi = resting ? this.cat.restMax : this.cat.awakeMax;
    return lo + this.restRand(c) * (hi - lo);
  }

  /**
   * 休息这一层：到点就在休息 / 醒着之间换（正在靠近、退开、上台途中的等它停下再休息）。返回 true = 这一步它在休息，
   * 后面的靠近、被动靠近、换位置都不做。退开（K2）在它之前判，退开了就算醒。
   */
  private restStep(c: Cat, dt: number): boolean {
    if (!(this.cat.restMax > 0)) return false;
    if (c.resting && c.state === 'retreat') {
      c.resting = false;
      c.restLeft = this.pickRest(c, false);
    }
    c.restLeft -= dt;
    if (c.restLeft <= 0) {
      if (c.resting) {
        c.resting = false;
        c.restLeft = this.pickRest(c, false);
        c.state = 'sit';
        c.phaseTime = 0;
      } else if (!c.homing && !c.climb && !c.pending && !c.transfer && c.state !== 'approach' && c.state !== 'retreat') {
        c.resting = true;
        c.restLeft = this.pickRest(c, true);
        c.approaching = null;
      }
    }
    if (!c.resting) return false;
    c.state = 'lie';
    return true;
  }

  /** social：放一组（领头放在 (x,y) 附近，同伴站在离他 PARTY_D 以内的空交叉点）；返回放下的人 */
  addParty(x: number, y: number, size: number): Visitor[] {
    const lead = this.addPerson(x, y);
    if (!lead) return [];
    const out = [lead];
    for (let i = 1; i < size; i++) {
      this.rebuildOcc();
      const k = this.mateSpot(lead, lead.walker.x, lead.walker.y, COHABIT.SOCIAL.PARTY_D, null);
      if (k < 0) break;
      const q = this.addPerson(this.graph.nodes[k].x, this.graph.nodes[k].y, lead.party);
      if (!q) break;
      out.push(q);
    }
    return out;
  }

  removeLastPerson(): void {
    this.people.pop();
  }
  removeLastCat(): void {
    this.cats.pop();
  }
  clearTraces(): void {
    this.field.clear();
    this.catField.clear();
    if (this.space === 'live') {
      this.act.reset();
      this.resetBands();
    }
    for (const c of this.cats) this.keepSupport(c);
    this.refreshWalls();
  }
  resetLedger(): void {
    this.ledger = emptyLedger();
    this.pairs.clear();
    this.catArrivals = 0;
    this.seatedWarmth = 0;
    this.seatedTouch = 0;
    this.coUse = { count: 0, seconds: 0 };
    for (const v of this.people) {
      v.detour = 0;
      v.straight = 0;
      v.seatedTime = 0;
    }
    for (const c of this.cats) {
      c.farTime = 0;
      c.floorTime = 0;
      c.presentTime = 0;
      c.settledTime = 0;
      c.transfers = 0;
    }
    this.t = 0;
  }

  /** 脚下单元直接给支撑（Lab 2-12 D2） */
  private keepSupport(c: Cat): void {
    if (this.space !== 'live') return;
    for (const u of this.supportOf(c)) {
      this.act.degree[u.i] = 1;
      this.act.input[u.i] = this.act.threshold;
    }
  }

  supportOf(c: Cat): PlanUnit[] {
    if (!c.unit) return [];
    return c.transfer ? [c.transfer.from, c.transfer.to] : [c.unit];
  }

  // ── 指针 ──────────────────────────────────────────────────────────────────

  bodyAt(x: number, y: number): { kind: 'person' | 'cat'; id: number } | null {
    for (const c of this.cats) if (Math.hypot(c.walker.x - x, c.walker.y - y) < 0.4) return { kind: 'cat', id: c.id };
    for (const p of this.people) if (Math.hypot(p.walker.x - x, p.walker.y - y) < PLAN.BODY_R * 1.6) return { kind: 'person', id: p.id };
    return null;
  }

  hold(kind: 'person' | 'cat', id: number, x: number, y: number): void {
    if (kind === 'person') {
      const p = this.people.find((v) => v.id === id);
      if (!p) return;
      p.mode = 'held';
      p.watching = null;
      p.legFrom = null;
      p.seat = null;
      p.seated = false;
      p.watchFor = 0;
      p.offer = null;
      p.walker.place(x, y);
    } else {
      const c = this.cats.find((v) => v.id === id);
      if (!c) return;
      c.mode = 'held';
      c.state = 'held';
      c.pending = null;
      c.transfer = null;
      c.approaching = null;
      c.homing = null;
      c.climb = null;
    }
  }

  drag(kind: 'person' | 'cat', id: number, x: number, y: number): void {
    const half = this.layout.roomM / 2;
    const cx = Math.max(-half, Math.min(half, x));
    const cy = Math.max(-half, Math.min(half, y));
    if (kind === 'person') {
      const p = this.people.find((v) => v.id === id);
      if (!p || p.mode !== 'held') return;
      const dx = cx - p.walker.x;
      const dy = cy - p.walker.y;
      if (Math.hypot(dx, dy) > 1e-6) p.walker.heading = Math.atan2(dy, dx);
      p.walker.x = cx;
      p.walker.y = cy;
    } else {
      const c = this.cats.find((v) => v.id === id);
      if (!c || c.mode !== 'held') return;
      if (this.space === 'empty') {
        c.walker.x = cx;
        c.walker.y = cy;
      } else {
        // 拖到哪台就住哪台：拖放即时给支撑（Lab 2-12 的交互约定）
        const u = nearestUnit(this.layout, cx, cy);
        if (this.space === 'fixed' && this.act.degree[u.i] < 1) return;
        c.unit = u;
        c.walker.x = u.x;
        c.walker.y = u.y;
        this.keepSupport(c);
      }
    }
  }

  release(kind: 'person' | 'cat', id: number): void {
    if (kind === 'person') {
      const p = this.people.find((v) => v.id === id);
      if (!p) return;
      p.mode = this.auto ? 'auto' : 'manual';
      p.walker.place(p.walker.x, p.walker.y);
      p.lastX = p.walker.x;
      p.lastY = p.walker.y;
      p.pause = this.pick(this.pace.pause);
      p.goalNode = -1;
      // 「走 · 站 · 坐」：放到空座上 = 坐下
      const s = this.seatAt(p.walker.x, p.walker.y);
      if (s >= 0 && this.seatFree(s, p)) this.sitDown(p, s);
      else if (this.social) {
        // social：身体落在最近一个没人站的交叉点上
        this.rebuildOcc();
        const k = this.freeNodeNear(p.walker.x, p.walker.y, p.id);
        if (k >= 0) p.walker.place(this.graph.nodes[k].x, this.graph.nodes[k].y);
        p.lastX = p.walker.x;
        p.lastY = p.walker.y;
      }
    } else {
      const c = this.cats.find((v) => v.id === id);
      if (!c) return;
      c.mode = this.auto ? 'auto' : 'manual';
      c.state = 'sit';
      c.phaseTime = 0;
      c.walker.place(c.walker.x, c.walker.y);
    }
  }

  setAuto(on: boolean): void {
    this.auto = on;
    for (const p of this.people) if (p.mode !== 'held') p.mode = on ? 'auto' : 'manual';
    for (const c of this.cats) if (c.mode !== 'held') c.mode = on ? 'auto' : 'manual';
  }
  setMode(m: ResponseMode): void {
    this.act.mode = m;
  }
  setThreshold(v: number): void {
    this.act.threshold = v;
    if (this.fade !== null) {
      this.field.cap = v;
      this.catField.cap = v;
    }
  }
  setFade(v: number | null): void {
    this.fade = v;
    const cap = v === null ? Infinity : this.act.threshold;
    this.field.cap = cap;
    this.catField.cap = cap;
  }
  setLook(on: boolean): void {
    this.look = on;
    for (const p of this.people) p.walker.lookAround = on;
  }
  setSpeed(v: number): void {
    this.speed = v;
    for (const p of this.people) p.walker.speed = v;
  }
  /** 让位（m）；null = 关。走廊随让位开关 */
  setClearance(v: number | null): void {
    this.clearance = v;
    this.lane = v !== null;
  }
  /** 「只收挡路的带」开关；关掉时带全部落回 */
  setFaces(on: boolean): void {
    this.faces = on;
    if (!on) this.resetBands();
  }
  private resetBands(): void {
    this.bandOpen.fill(0);
    this.bandWant.fill(0);
    this.bandHold.fill(0);
    this.bandWall.fill(0);
    this.bandHard.fill(0);
  }

  // ── 让路只收挡路的带 ─────────────────────────────────────────────────────────────

  /** 带离身体至少留多远（m）= 身体 + 让位；让位关着时只剩身体 */
  get marginM(): number {
    return PLAN.BODY_R + (this.clearance ?? 0);
  }

  /** 第 u 台第 j 条带的径向段（芯外缘 → 平台外缘）。`full` = 按全落的长度（问「它落下来挡不挡人」），
   *  否则按它此刻的收回程度（问「它现在挡没挡着」）——请求必须按全长判，按现长判会越收越够不着人、刚收又落回 */
  private bandSeg(u: PlanUnit, j: number, full = false): readonly [number, number, number, number] {
    if (full) return this.fullBandSegments[u.i * BANDS + j];
    const a = bandAngle(j);
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    const R = this.layout.bandReach ? this.layout.bandReach[j] : this.layout.platR;
    const r = this.layout.mastR + (R - this.layout.mastR) * (1 - this.bandOpen[u.i * BANDS + j]);
    return [u.x + cx * this.layout.mastR, u.y + cy * this.layout.mastR, u.x + cx * r, u.y + cy * r];
  }

  /** 猫身下（与它正要走去的那一处）的带不许收；转移中起落两台整个护住 */
  private holdBands(): void {
    this.bandHold.fill(0);
    const R = this.cat.bodyR + COHABIT.FACES.catMargin;
    for (const c of this.cats) {
      if (!c.unit) continue;
      if (c.transfer) {
        for (const u of this.supportOf(c)) this.bandHold.fill(1, u.i * BANDS, (u.i + 1) * BANDS);
        continue;
      }
      const spots: { x: number; y: number }[] = [{ x: c.walker.x, y: c.walker.y }];
      if (c.walker.state === 'walk' && c.walker.route.length) spots.push(c.walker.route[0]);
      const u = c.unit;
      for (const s of spots) {
        const dx = s.x - u.x;
        const dy = s.y - u.y;
        const d = Math.hypot(dx, dy);
        if (d < R) {
          this.bandHold.fill(1, u.i * BANDS, (u.i + 1) * BANDS);
          continue;
        }
        const ang = Math.atan2(dy, dx);
        const half = Math.asin(Math.min(1, R / d)) + Math.PI / BANDS;
        for (let j = 0; j < BANDS; j++) if (Math.abs(wrapAngle(bandAngle(j) - ang)) <= half) this.bandHold[u.i * BANDS + j] = 1;
      }
    }
  }

  /**
   * 谁的身边、谁的路上有带，就请求那条带收回：
   *   身边 = 带的径向段离身体中心 < 身体 + 让位；
   *   路上 = 沿还没走的路线往前 `步速 × 收回时长 + 余量` 的路程内，带外缘点落在这条走廊（半宽同上）里。
   * 只请求，收不收还要看猫（holdBands）。
   */
  private requestBands(): void {
    this.bandWant.fill(0);
    const l = this.layout;
    const margin = this.marginM;
    for (const p of this.people) {
      const w = p.walker;
      if (!w.present) continue;
      const ahead = w.state === 'walk' && p.mode !== 'held' ? w.speed / COHABIT.FACES.open + COHABIT.FACES.ahead : 0;
      // 路线折线（从当前位置起），截到 ahead 路程
      const path: { x: number; y: number }[] = [{ x: w.x, y: w.y }];
      if (ahead > 0) {
        let left = ahead;
        let px = w.x;
        let py = w.y;
        for (const wp of w.route) {
          const d = Math.hypot(wp.x - px, wp.y - py);
          if (d <= left) {
            path.push({ x: wp.x, y: wp.y });
            left -= d;
            px = wp.x;
            py = wp.y;
          } else {
            path.push({ x: px + ((wp.x - px) * left) / d, y: py + ((wp.y - py) * left) / d });
            break;
          }
        }
      }
      const near = (l.reachMax ?? l.platR) + margin + ahead + 0.5;
      for (const u of l.units) {
        if (Math.hypot(u.x - w.x, u.y - w.y) > near) continue;
        for (let j = 0; j < BANDS; j++) {
          const [ax, ay, bx, by] = this.bandSeg(u, j, true);
          let hit = segDist(w.x, w.y, ax, ay, bx, by) < margin;
          // 带外缘点（全落的位置）离路线这一段 < 走廊半宽
          for (let k = 1; !hit && k < path.length; k++) hit = segDist(bx, by, path[k - 1].x, path[k - 1].y, path[k].x, path[k].y) < margin;
          if (hit) this.bandWant[u.i * BANDS + j] = 1;
        }
      }
    }
  }

  /** 带按速率收回 / 落回；算出此刻哪些带是墙、哪些是开不了的墙 */
  private advanceBands(dt: number): void {
    const up = COHABIT.FACES.open * dt;
    const down = COHABIT.FACES.close * dt;
    for (let i = 0; i < this.bandOpen.length; i++) {
      const target = this.bandWant[i] && !this.bandHold[i] ? 1 : 0;
      const o = this.bandOpen[i];
      // 到位就停：目标 = 当前时不动（2026-10-27 修：原式把「收满 1.0 且仍要收」落进了「落回」那一支，
      // 收满的带每 4 帧 1.0 → 0.975 → 回升，立体里开门的带在升降帧之间一直抖）
      this.bandOpen[i] = target > o ? Math.min(1, o + up) : target < o ? Math.max(0, o - down) : o;
      const u = (i / BANDS) | 0;
      const wall = this.act.degree[u] * (1 - this.bandOpen[i]) >= COHABIT.WALL_AT ? 1 : 0;
      this.bandWall[i] = wall;
      this.bandHard[i] = wall && this.bandHold[i] ? 1 : 0;
    }
  }

  /** 人正前方贴着一条还是墙的带（门没开）：这一步不往前走 */
  private aheadBlocked(p: Visitor): boolean {
    const w = p.walker;
    // 「前方」= 身体朝向；已经在等了就改按下一个路点的方向——等着时 speed = 0，walker 不更新朝向，
    // 另选的路若掉头，朝向还对着原来那道带，会一直判成被挡（8×8 下实测卡死）
    let hx = Math.cos(w.heading);
    let hy = Math.sin(w.heading);
    const next = w.route[0];
    if (p.waitFor > 0 && next) {
      const d = Math.hypot(next.x - w.x, next.y - w.y);
      if (d > 1e-9) {
        hx = (next.x - w.x) / d;
        hy = (next.y - w.y) / d;
      }
    }
    const lim = PLAN.BODY_R + 0.05;
    for (const u of this.layout.units) {
      if (Math.hypot(u.x - w.x, u.y - w.y) > (this.layout.reachMax ?? this.layout.platR) + lim) continue;
      for (let j = 0; j < BANDS; j++) {
        if (!this.bandWall[u.i * BANDS + j]) continue;
        const [ax, ay, bx, by] = this.bandSeg(u, j);
        if ((bx - w.x) * hx + (by - w.y) * hy <= 0) continue; // 在身后
        if (segDist(w.x, w.y, ax, ay, bx, by) < lim) return true;
      }
    }
    return false;
  }

  // ── 读数 ──────────────────────────────────────────────────────────────────

  /** 抽一个随机数：streams 开着且此刻在替某个访客 / 某只猫做决定时用它自己那串，否则用共用那串（关着时逐位同旧口径） */
  private rand(): number {
    return (this.cur ?? this.rng)();
  }

  /**
   * streams：给编号 id 开一串自己的随机数。种子只看场次种子、是访客还是猫、它是第几个访客 / 第几只猫——同种子各档同一个人
   * 拿到同一串，多放一只猫也不改访客那几串。
   */
  private openStream(id: number, kind: 'person' | 'cat', index: number): (() => number) | null {
    if (!this.streams) return null;
    const salt = (kind === 'person' ? 0x2545f491 : 0x68e31da4) ^ Math.imul(index + 1, 0x85ebca6b);
    const r = makeRng((Math.imul(this.seed, 0x9e3779b1) ^ salt ^ 0x5bd1e995) >>> 0);
    this.actorRng.set(id, r);
    return r;
  }

  private pick(r: { min: number; max: number }): number {
    return r.min + this.rand() * (r.max - r.min);
  }

  get keepOutM(): number {
    return this.clearance === null ? 0 : keepOut(this.layout, this.clearance);
  }

  /** 离 (x,y) 最近的在场访客距离；没人 = ∞ */
  nearestVisitor(x: number, y: number, exceptId = -1): { d: number; p: Visitor | null } {
    let best: Visitor | null = null;
    let bd = Infinity;
    for (const p of this.people) {
      if (p.id === exceptId || !p.walker.present) continue;
      const d = Math.hypot(p.walker.x - x, p.walker.y - y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return { d: bd, p: best };
  }

  /** 哪个访客站着盯着这只猫（专注驻留）：站着、≤ GAZE_D、视线对准 ±GAZE_HALF.person */
  attendingOf(c: Cat): Visitor | null {
    let best: Visitor | null = null;
    let bd = Infinity;
    for (const p of this.people) {
      const w = p.walker;
      if (!w.present || w.state === 'walk' || p.mode === 'held' || p.ignores) continue; // 不理猫的人（看书）从不算盯着
      const dx = c.walker.x - w.x;
      const dy = c.walker.y - w.y;
      const d = Math.hypot(dx, dy);
      if (d > COHABIT.GAZE_D) continue;
      if (Math.abs(wrapAngle(Math.atan2(dy, dx) - w.gaze)) > COHABIT.GAZE_HALF.person) continue;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  /** 离猫最近、没在走、没被拿着、在 GAZE_D 以内的访客（被动靠近的对象）；没有 = null */
  stillVisitor(c: Cat): Visitor | null {
    let best: Visitor | null = null;
    let bd: number = COHABIT.GAZE_D;
    for (const p of this.people) {
      const w = p.walker;
      if (!w.present || w.state === 'walk' || p.mode === 'held') continue;
      const d = Math.hypot(w.x - c.walker.x, w.y - c.walker.y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  /** K3′ 被动靠近：没人看它、潜伏期过了，每秒按 passiveP 判一次 ⇒ 返回要靠近的那个静止访客 */
  private passiveTarget(c: Cat, att: Visitor | null, dt: number): Visitor | null {
    if (att || this.cat.passiveP <= 0 || c.latency > 0 || c.state === 'approach' || c.state === 'retreat') return null;
    c.passiveIn -= dt;
    if (c.passiveIn > 0) return null;
    c.passiveIn = 1;
    const q = this.stillVisitor(c);
    if (!q || this.rand() >= this.cat.passiveP) return null;
    return q;
  }

  /** 猫的四邻（同一排布里上下左右） */
  neighboursOf(u: PlanUnit): PlanUnit[] {
    const { n, units } = this.layout;
    const out: PlanUnit[] = [];
    if (u.col > 0) out.push(units[u.i - 1]);
    if (u.col < n - 1) out.push(units[u.i + 1]);
    if (u.row > 0) out.push(units[u.i - n]);
    if (u.row < n - 1) out.push(units[u.i + n]);
    return out;
  }

  /** 猫沿在场单元（四邻）从 from 到 to 的最短路（单元下标，含两端）；不通 = null */
  unitPath(from: number, to: number, avoid: Uint8Array | null = null): number[] | null {
    if (from === to) return [from];
    const units = this.layout.units;
    const prev = new Int32Array(units.length).fill(-1);
    const q = [from];
    prev[from] = from;
    for (let h = 0; h < q.length; h++) {
      for (const nb of this.neighboursOf(units[q[h]])) {
        if (prev[nb.i] !== -1 || (avoid && avoid[nb.i] && nb.i !== to)) continue;
        prev[nb.i] = q[h];
        if (nb.i === to) {
          const path = [to];
          while (path[path.length - 1] !== from) path.push(prev[path[path.length - 1]]);
          return path.reverse();
        }
        q.push(nb.i);
      }
    }
    return null;
  }

  // ── 推进 ──────────────────────────────────────────────────────────────────

  step(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    let left = Math.min(dt, 1);
    while (left > 1e-12) {
      const h = Math.min(MAX_SUB_DT, left);
      left -= h;
      if (this.social) this.rebuildOcc();
      for (const p of this.people) {
        this.cur = this.actorRng.get(p.id) ?? null;
        this.stepPerson(p, h);
      }
      this.cur = null;
      if (this.social) this.socialReadings(h);
      for (const c of this.cats) {
        this.cur = this.actorRng.get(c.id) ?? null;
        this.stepCat(c, h);
        // 休息着的猫这一步退开了（K2）：当场算醒
        if (c.resting && c.state === 'retreat') {
          c.resting = false;
          c.restLeft = this.pickRest(c, false);
        }
      }
      this.cur = null;
      this.account(h);
      this.t += h;
    }
    // 痕迹衰减与单元响应按整段一次
    if (this.fade !== null) {
      this.field.relax(dt, this.fade);
      this.catField.relax(dt, this.fade);
    } else {
      this.field.decay(dt, this.decay);
      this.catField.decay(dt, this.decay);
    }
    if (!this.sense) {
      this.stepSpace(dt);
      this.roofStep();
      return;
    }
    // 感知层：空间这一步读传感器给的那一份，做完换回真值（人和猫的行为、记账不受影响）
    this.sense.observe(this, dt);
    const people = this.people;
    const cats = this.cats;
    this.people = this.sense.seenPeople();
    this.cats = this.sense.seenCats();
    try {
      this.stepSpace(dt);
      this.roofStep();
    } finally {
      this.people = people;
      this.cats = cats;
    }
  }

  /** 此刻有没有一条已经成墙的带（按它现在的收回程度）伸进 (x, y) 半径 r 以内（感知层量「带碰到人」用；不改任何状态） */
  bandTouch(x: number, y: number, r: number): boolean {
    if (!this.faces || this.space !== 'live') return false;
    const reach = (this.layout.reachMax ?? this.layout.platR) + r;
    for (const u of this.layout.units) {
      if (Math.hypot(u.x - x, u.y - y) > reach) continue;
      for (let j = 0; j < BANDS; j++) {
        if (!this.bandWall[u.i * BANDS + j]) continue;
        const [ax, ay, bx, by] = this.bandSeg(u, j);
        if (segDist(x, y, ax, ay, bx, by) < r) return true;
      }
    }
    return false;
  }

  // ── 访客 ──────────────────────────────────────────────────────────────────

  private stepPerson(p: Visitor, dt: number): void {
    const w = p.walker;
    if (p.mode === 'held') {
      const d = Math.hypot(w.x - p.lastX, w.y - p.lastY);
      w.distance += d;
      w.presentTime += dt;
      w.look(dt, d > 1e-9);
    } else {
      // 方台：收不回去的台角顶进站着的人身体 ⇒ 人挪到最近能站的交叉点（台与猫不动，人让）。圆台的台缘最多擦到 5 cm，旧口径不动
      const halted = w.state !== 'walk' || p.yieldFor > 0 || p.waitFor > 0; // 站着，或在让路 / 等门（停在原地）
      if (this.layout.bandReach && p.mode === 'auto' && !p.seated && p.seat === null && halted && w.present && this.pressed(p)) this.stepAside(p);
      if (p.mode === 'auto') this.wander(p, dt);
      // 坐着：看 3 m 内最近的那只猫（身子跟着转）；没有猫就面朝座位的朝向。节奏里给了 attend 时看一段、不看一段交替
      if ((this.pace.attend || this.pace.activities) && !p.seated) {
        p.ignores = false; // 不看猫只在坐着时：没经 standUp 离座的（座位被挪走等）也在这儿复位
        p.activity = null;
      }
      if (p.seated && p.seat !== null) {
        const at = this.pace.attend;
        const acts = this.pace.activities;
        if (at || acts) {
          // 有猫来到 near 以内（上一步还在外面）：正在不看的人转去看它
          const nearD = acts ? acts.near : at!.near;
          let arrived = false;
          if (nearD !== undefined) {
            let mask = 0;
            for (let i = 0; i < this.cats.length; i++) {
              const c = this.cats[i];
              if (Math.hypot(c.walker.x - w.x, c.walker.y - w.y) < nearD) mask |= 1 << i;
            }
            arrived = (mask & ~p.nearCats) !== 0;
            p.nearCats = mask;
          }
          p.attendLeft -= dt;
          if (acts) {
            if (p.activity === null || (arrived && p.activity !== 'cat')) this.startActivity(p, 'cat');
            else if (p.attendLeft <= 0) this.startActivity(p, this.nextActivity(p));
          } else if (at) {
            if (arrived && p.ignores) {
              p.ignores = false;
              p.attendLeft = this.pickAttend(p, at.look);
            } else if (p.attendLeft <= 0) {
              p.ignores = !p.ignores;
              p.attendLeft = this.pickAttend(p, p.ignores ? at.away : at.look);
            }
          }
        }
        let best: Cat | null = null;
        let bd: number = p.ignores ? -1 : COHABIT.GAZE_D;
        for (const c of this.cats) {
          const d = Math.hypot(c.walker.x - w.x, c.walker.y - w.y);
          if (d <= bd) {
            bd = d;
            best = c;
          }
        }
        p.watching = best ? best.id : null;
        if (!best) {
          const f = this.seats[p.seat].face;
          const mate = p.activity === 'talk' ? this.seatedMate(p) : null;
          w.heading = mate ? Math.atan2(mate.walker.y - w.y, mate.walker.x - w.x) : Math.atan2(f[1], f[0]);
        }
      }
      // 看猫：站着时视线锁住那只猫（专注驻留，C4）
      if (p.watching !== null && w.state !== 'walk') {
        const c = this.cats.find((k) => k.id === p.watching);
        if (c) {
          const g = Math.atan2(c.walker.y - w.y, c.walker.x - w.x);
          w.lookAround = false;
          w.heading = g;
          w.gaze = g;
        } else p.watching = null;
      } else w.lookAround = this.look && !(p.seated && p.ignores); // 不理猫 = 坐着看书，不转头
      // social：下一个交叉点有人站着就在原地等（身体），等满 YIELD_S 绕开另选路；能走时本步最多走到那个交叉点。
      // 只收挡路的带：门还没开就在门口等（等太久另选路——猫可能在计划之后坐到了门上）
      const lim = this.social && w.state === 'walk' ? this.bodyGate(p, dt) : Infinity;
      if (lim < 0) {
        const sp = w.speed;
        w.speed = 0;
        w.step(dt);
        w.speed = sp;
      } else if (this.faces && this.space === 'live' && w.state === 'walk' && this.aheadBlocked(p)) {
        p.waitFor += dt;
        if (p.waitFor > COHABIT.FACES.waitMax) {
          p.waitFor = 0;
          w.place(w.x, w.y);
          p.pause = 0;
          p.goalNode = -1;
        } else {
          const sp = w.speed;
          w.speed = 0;
          w.step(dt);
          w.speed = sp;
        }
      } else {
        p.waitFor = 0;
        if (lim < w.speed * dt) {
          const sp = w.speed;
          w.speed = lim / dt;
          w.step(dt);
          w.speed = sp;
        } else w.step(dt);
      }
    }
    const moved = Math.hypot(w.x - p.lastX, w.y - p.lastY);
    p.moving = moved > 1e-9;
    p.lastX = w.x;
    p.lastY = w.y;
    if (w.present && this.trigger === 'trace') {
      // 只收挡路的带时不挖洞、不开走廊：单元可以落在人身边，挡人的带自己收
      // （「走 · 站 · 坐」下地面不留痕迹：走着不触发，站定 / 坐着由 guide() 直接写单元）
      const hole = this.faces ? 0 : this.keepOutM;
      this.field.imprintShaped(w.x, w.y, this.reach, dt, w.heading, this.fov, hole, !this.faces && this.lane && p.moving ? hole : 0, w.gaze);
    }
    // 一程走完：记绕行
    if (p.legFrom && w.state !== 'walk') {
      const s = Math.hypot(w.x - p.legFrom.x, w.y - p.legFrom.y);
      p.straight += s;
      p.detour += Math.max(0, p.legPath - s);
      p.legFrom = null;
    }
    if (p.legFrom) p.legPath += moved;
    if (this.trigger === 'posture') this.stepPosture(p, dt);
  }

  /** 「走 · 站 · 坐」：走到座位点就坐下；坐着累计时长；站定看着一只猫累计时长（满 STAND_S 空间给一步） */
  private stepPosture(p: Visitor, dt: number): void {
    const w = p.walker;
    if (p.seat !== null && !p.seated && p.mode !== 'held' && w.state !== 'walk') {
      const s = this.seats[p.seat];
      if (Math.hypot(w.x - s.x, w.y - s.y) < 1e-6) this.sitDown(p, p.seat);
      else p.seat = null; // 没走到（门口等太久另选了路）：放弃这个座位
    }
    if (p.seated) p.seatedTime += dt;
    let ok = false;
    if (!p.seated && p.mode !== 'held' && !p.moving && w.state !== 'walk' && p.watching !== null) {
      const c = this.cats.find((k) => k.id === p.watching);
      if (c) {
        const dx = c.walker.x - w.x;
        const dy = c.walker.y - w.y;
        ok = Math.hypot(dx, dy) <= COHABIT.GAZE_D && Math.abs(wrapAngle(Math.atan2(dy, dx) - w.gaze)) <= COHABIT.GAZE_HALF.person;
      }
    }
    if (ok) p.watchFor += dt;
    else {
      p.watchFor = 0;
      p.offer = null;
      p.offered = false;
    }
  }

  /** 漫步（演示装置）：站够了就挑下一站——一半几率去看猫，否则随机一个交叉点；路线沿过道图绕开墙。
   *  停留代价：站着时另一访客进到 1.35 m 以内 ⇒ 这一站提前结束，去一个离别人远的点。 */
  private wander(p: Visitor, dt: number): void {
    if (this.social) {
      this.wanderSocial(p, dt);
      return;
    }
    const w = p.walker;
    if (w.state === 'walk') return;
    let crowded = false;
    let rising = false;
    let from: number;
    if (p.seated) {
      // 坐着：坐够了才起身（坐着的人占着座位，不因旁人靠近就走）
      p.pause -= dt;
      if (p.pause > 0) return;
      from = this.standUp(p);
      rising = true;
    } else {
      const other = this.nearestVisitor(w.x, w.y, p.id);
      p.crowdedFor = other.d < COHABIT.PERSON_D.stranger ? p.crowdedFor + dt : 0;
      crowded = p.crowdedFor >= COHABIT.VISITOR.crowdS;
      p.pause -= dt;
      if (p.pause > 0 && !crowded) return;
      from = nearestNode(this.graph, w.x, w.y);
    }
    p.crowdedFor = 0;
    const g = this.graph;
    let goal = -1;
    let watch: number | null = null;
    let seat: number | null = null;
    if (crowded) goal = this.farthestNode(from, p);
    else {
      // 「走 · 站 · 坐」：有空座时按几率去坐（起身的这一程不再坐回去）
      if (this.seats.length && !rising && this.rand() < this.pace.sitP) {
        const free = this.seats.filter((q) => this.seatFree(q.i, p));
        if (free.length) {
          const q = free[Math.floor(this.rand() * free.length)];
          seat = q.i;
          goal = q.node;
        }
      }
      if (goal < 0 && this.cats.length && this.rand() < this.pace.toCatP) {
        const c = this.cats[Math.floor(this.rand() * this.cats.length)];
        goal = this.spotNear(c, w.x, w.y, from);
        watch = c.id;
      }
    }
    if (goal < 0) goal = this.randomNode(from);
    // 只收挡路的带只在会动的单元上成立：钉死 / 空房间档没有带在动，规划照旧认整个单元的墙（否则人会规划穿过钉死的墙、没人等门）
    const planWall = this.faces && this.space === 'live' ? this.bandHard : null;
    const avoid = planWall || this.fixedCorners ? this.hardNodes() : null;
    const path = shortestPath(this.layout, g, from, new Set([goal]), this.wall, planWall, avoid);
    if (!path || path.length < 2) {
      // 不通（或已在原地）：换一个随机点；仍不通就站着再等
      const alt = this.randomNode(from);
      const p2 = shortestPath(this.layout, g, from, new Set([alt]), this.wall, planWall, avoid);
      if (!p2 || p2.length < 2) {
        p.pause = this.pick({ min: 2, max: 6 });
        return;
      }
      this.follow(p, p2, null, null, avoid);
      return;
    }
    this.follow(p, path, watch, seat, avoid);
  }

  /** 方台 · 会动档：猫若上到第 u 台（整台护住、带收不了），它会不会顶到旁边站着的人。圆台与钉死档一律 false（旧口径不动） */
  private wouldPress(u: PlanUnit): boolean {
    if (!this.layout.bandReach || this.space !== 'live') return false;
    return this.people.some((p) => !p.seated && p.walker.present && unitReaches(this.layout, u, p.walker.x, p.walker.y, PLAN.BODY_R));
  }

  /** 方台：站着的人身体里有没有收不回去的带（会动档 = 猫护住的墙带；钉死档 = 落着的单元的带） */
  private pressed(p: Visitor): boolean {
    const w = p.walker;
    const l = this.layout;
    const lim = PLAN.BODY_R - 0.01;
    const live = this.space === 'live';
    if (!live && this.space !== 'fixed') return false;
    for (const u of l.units) {
      if (!live && this.act.degree[u.i] < 1) continue;
      if (Math.hypot(u.x - w.x, u.y - w.y) > (l.reachMax ?? l.platR) + lim) continue;
      for (let j = 0; j < BANDS; j++) {
        if (live && !this.bandHard[u.i * BANDS + j]) continue;
        const [ax, ay, bx, by] = this.bandSeg(u, j);
        if (segDist(w.x, w.y, ax, ay, bx, by) < lim) return true;
      }
    }
    return false;
  }

  /** 被台角顶着：走到步数最近的、能站、没人、不被顶的交叉点（路上可以路过被堵的点）；还站多久、看的那只猫都不变 */
  private stepAside(p: Visitor): void {
    const w = p.walker;
    const g = this.graph;
    const at = this.nodeExact(w.x, w.y);
    const from = at >= 0 ? at : nearestNode(g, w.x, w.y);
    const avoid = this.social ? this.bodyAvoid(p) : this.hardNodes();
    avoid[from] = 0;
    const planWall = this.faces && this.space === 'live' ? this.bandHard : null;
    const prev = new Int32Array(g.nodes.length).fill(-1);
    prev[from] = from;
    const q = [from];
    let goal = -1;
    for (let h = 0; h < q.length && goal < 0; h++) {
      const v = q[h];
      for (const k of g.adj[v]) {
        if (!edgeOpen(this.layout, g, k, this.wall, planWall)) continue;
        const e = g.edges[k];
        const nb = e.a === v ? e.b : e.a;
        // 被堵的点可以路过（人已经被顶着了，挤出去），但不在那儿停；有人站着的点过不去（身体）
        if (prev[nb] !== -1 || nb >= g.door[0] || (this.occ[nb] && this.occ[nb] !== p.id)) continue;
        prev[nb] = v;
        if (!avoid[nb] && !(this.fixedCorners && this.fixedCorners[nb]) && !(g.furn && g.furn.nodeOff[nb]) && !this.nodeTaken(nb, p)) {
          goal = nb;
          break;
        }
        q.push(nb);
      }
    }
    if (goal < 0) return;
    const path = [goal];
    while (path[path.length - 1] !== from) path.push(prev[path[path.length - 1]]);
    path.reverse();
    const keep = p.pause;
    this.follow(p, path, p.watching, null, avoid);
    p.pause = keep;
    p.goalNode = goal;
  }

  /** 只收挡路的带：被猫护住（收不了）的墙带伸到交叉点 BODY_R + 0.05 以内 ⇒ 这个交叉点站不了人（与 aheadBlocked 同一个距离）。
   *  8×8 下平台外缘离相邻交叉点只有 0.17 m（6×6 0.23 m），猫一坐上去四个角就站不了；4×4 是 0.36 m，永远不会 */
  private hardNodes(): Uint8Array {
    const g = this.graph;
    const out = new Uint8Array(g.nodes.length);
    const lim = PLAN.BODY_R + 0.05;
    const l = this.layout;
    for (const c of this.cats) {
      for (const u of this.supportOf(c)) {
        for (let i = 0; i < g.door[0]; i++) {
          const q = g.nodes[i];
          if (out[i] || Math.hypot(q.x - u.x, q.y - u.y) > (l.reachMax ?? l.platR) + lim) continue;
          for (let j = 0; j < BANDS; j++) {
            if (!this.bandHard[u.i * BANDS + j]) continue;
            const [ax, ay, bx, by] = this.bandSeg(u, j);
            if (segDist(q.x, q.y, ax, ay, bx, by) < lim) {
              out[i] = 1;
              break;
            }
          }
        }
      }
    }
    // 方台 · 钉死档：落着的单元四个角堵住的交叉点同样站不了、不从那儿走（applySpace 里算好的，钉死档不变）
    if (this.fixedCorners) for (let i = 0; i < out.length; i++) if (this.fixedCorners[i]) out[i] = 1;
    return out;
  }

  private follow(p: Visitor, path: number[], watch: number | null, seat: number | null = null, avoid: Uint8Array | null = null): void {
    const w = p.walker;
    const g = this.graph;
    p.legFrom = { x: w.x, y: w.y };
    p.legPath = 0;
    // 第一个点是离人最近的交叉点：人若不在格线上先走过去——那个点站不了人（被猫护住的带挡着）就直接奔下一个
    const start = avoid && path.length > 1 && avoid[path[0]] ? 1 : 0;
    for (let i = start; i < path.length; i++) w.pushTarget({ x: g.nodes[path[i]].x, y: g.nodes[path[i]].y }, i === start);
    p.watching = watch;
    p.seat = seat;
    if (seat !== null) {
      // 入口交叉点之后再走一小步坐进座位；坐多久到坐下那一刻再定（sitDown）
      w.pushTarget({ x: this.seats[seat].x, y: this.seats[seat].y }, false);
      p.pause = 0;
      return;
    }
    p.pause = watch === null ? this.pick(this.pace.pause) : this.pick(this.pace.watch);
  }

  /** 场地内的交叉点（不含外侧线与门；有家具时不含站不了人的）里随机挑一个 */
  private randomNode(not: number): number {
    const n = this.layout.n;
    const inner: number[] = [];
    for (let r = 1; r < n; r++) for (let c = 1; c < n; c++) inner.push(r * (n + 1) + c);
    const pool = inner.filter((i) => i !== not && !(this.furn && this.furn.nodeOff[i]));
    return pool[Math.floor(this.rand() * pool.length)];
  }

  /** 离其他访客最远的交叉点（停留代价高了往哪走：G5） */
  private farthestNode(not: number, me: Visitor): number {
    const n = this.layout.n;
    let best = -1;
    let bd = -1;
    for (let r = 1; r < n; r++)
      for (let c = 1; c < n; c++) {
        const i = r * (n + 1) + c;
        if (i === not || (this.furn && this.furn.nodeOff[i])) continue;
        const node = this.graph.nodes[i];
        const d = this.nearestVisitor(node.x, node.y, me.id).d;
        if (d > bd) {
          bd = d;
          best = i;
        }
      }
    return best;
  }

  /** 看猫的站位：猫脚下单元周围四个交叉点里离访客最近的一个（距猫 ≈ 0.7 格距，落在 0.5–1.5 m 带内） */
  private spotNear(c: Cat, x: number, y: number, not: number): number {
    const n = this.layout.n;
    const u = c.unit ?? nearestUnit(this.layout, c.walker.x, c.walker.y);
    const cands = [
      u.row * (n + 1) + u.col,
      u.row * (n + 1) + u.col + 1,
      (u.row + 1) * (n + 1) + u.col,
      (u.row + 1) * (n + 1) + u.col + 1,
    ].filter((i) => i !== not && !(this.furn && this.furn.nodeOff[i]));
    if (!cands.length) return -1;
    return cands.reduce((b, i) => {
      const a = this.graph.nodes[i];
      const bb = this.graph.nodes[b];
      return Math.hypot(a.x - x, a.y - y) < Math.hypot(bb.x - x, bb.y - y) ? i : b;
    }, cands[0]);
  }

  // ── 访客的身体、结伴、陌生人距离（social，COHABIT.SOCIAL）─────────────────────

  /** 同组在场的人（按加入顺序，第一个是领头） */
  partyOf(p: Visitor): Visitor[] {
    return this.people.filter((q) => q.party === p.party && q.walker.present);
  }

  leaderOf(p: Visitor): Visitor {
    return this.people.find((q) => q.party === p.party && q.walker.present) ?? p;
  }

  /** (x,y) 正好在哪个交叉点上（门也算）；不在 = −1 */
  private nodeExact(x: number, y: number): number {
    const g = this.graph;
    const n = this.layout.n;
    const pm = this.layout.pitchM;
    const c = Math.round(x / pm + n / 2);
    const r = Math.round(y / pm + n / 2);
    if (c >= 0 && c <= n && r >= 0 && r <= n) {
      const k = r * (n + 1) + c;
      const q = g.nodes[k];
      if (Math.abs(q.x - x) < 1e-6 && Math.abs(q.y - y) < 1e-6) return k;
    }
    for (const d of g.door) {
      const q = g.nodes[d];
      if (Math.abs(q.x - x) < 1e-6 && Math.abs(q.y - y) < 1e-6) return d;
    }
    return -1;
  }

  /**
   * 这个人的身体此刻占着哪些交叉点：正好在交叉点上 = 那一个；走在一条过道边上 = 两端；走座位前那一小步 = 座位入口；
   * 别处 = 正要去的那个（还没被挡）或最近的那个。坐着、被拿着、不在场 = 不占。
   */
  private bodyNodes(p: Visitor, out: number[]): boolean {
    out.length = 0;
    const w = p.walker;
    if (!w.present || p.seated || p.mode === 'held') return true;
    const at = this.nodeExact(w.x, w.y);
    if (at >= 0) {
      out.push(at);
      return true;
    }
    const g = this.graph;
    const a = nearestNode(g, w.x, w.y);
    for (const k of g.adj[a]) {
      const e = g.edges[k];
      const b = e.a === a ? e.b : e.a;
      const A = g.nodes[a];
      const B = g.nodes[b];
      const ex = B.x - A.x;
      const ey = B.y - A.y;
      const cross = ex * (w.y - A.y) - ey * (w.x - A.x);
      const dot = ex * (w.x - A.x) + ey * (w.y - A.y);
      if (Math.abs(cross) < 1e-6 && dot > 0 && dot < ex * ex + ey * ey) {
        out.push(a, b);
        return true;
      }
    }
    if (p.seat !== null) {
      out.push(this.seats[p.seat].node);
      return true;
    }
    // 不在格线上（刚从座位起身、被放下）：占正要去的那个点或最近的点——这是「打算」，让站在那儿的人优先（返回 false）
    const next = w.state === 'walk' && p.yieldFor === 0 ? w.route[0] : undefined;
    const k = next ? this.nodeExact(next.x, next.y) : -1;
    out.push(k >= 0 ? k : a);
    return false;
  }

  private readonly bodyScratch: number[] = [];

  /** 每个子步开头按身体重建占位（走动的人在 bodyGate 里即时占下一个） */
  private rebuildOcc(): void {
    this.occ.fill(0);
    // 两遍：先记真站在 / 走在那儿的身体，再记不在格线上的人的「打算」（空着才占）
    for (const strong of [true, false])
      for (const p of this.people) {
        if (this.bodyNodes(p, this.bodyScratch) !== strong) continue;
        for (const k of this.bodyScratch) if (!this.occ[k]) this.occ[k] = p.id;
      }
  }

  /** 交叉点 k 对这个人算不算「有主」：别人的身体占着、别人这一程要去、或是别人（非同组）正坐着 / 要去坐的座位入口 */
  private nodeTaken(k: number, me: Visitor | null): boolean {
    const o = this.occ[k];
    if (o && (!me || o !== me.id)) return true;
    for (const q of this.people) {
      if (me && q.id === me.id) continue;
      if (q.goalNode === k) return true;
      if (q.seat !== null && this.seats[q.seat].node === k && !(me && q.party === me.party)) return true;
    }
    return false;
  }

  /** 离 (x,y) 最近、能站（不在家具里、不是门）、没主的交叉点；没有 = −1 */
  private freeNodeNear(x: number, y: number, exceptId: number): number {
    const me = this.people.find((q) => q.id === exceptId) ?? null;
    const g = this.graph;
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < g.door[0]; i++) {
      if (g.furn && g.furn.nodeOff[i]) continue;
      // 钉死档：落着的方台四角正对的交叉点站不了人（§14.8）——放人 / 起身时也不往那儿放（2026-11-08 补：
      // 此前开场把人放到这种点上，前后两台钉死、身后站着同伴，挤不出去，要等到这一站停完）
      if (this.fixedCorners && this.fixedCorners[i]) continue;
      if (this.nodeTaken(i, me)) continue;
      const d = Math.hypot(g.nodes[i].x - x, g.nodes[i].y - y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  /** 起身 / 家具挪动后站到哪：social 开着 = 最近一个没主的交叉点；否则最近能站的（旧口径） */
  private standNode(p: Visitor): number {
    if (!this.social) return nearestNode(this.graph, p.walker.x, p.walker.y);
    this.rebuildOcc();
    const k = this.freeNodeNear(p.walker.x, p.walker.y, p.id);
    return k >= 0 ? k : nearestNode(this.graph, p.walker.x, p.walker.y);
  }

  /** 离 (x,y) 最近的陌生人（不同组、在场）——走着的按这一程的目标、要去坐的按座位点、其余按身体 */
  private strangerD(x: number, y: number, party: number): number {
    let bd = Infinity;
    for (const q of this.people) {
      if (q.party === party || !q.walker.present) continue;
      let qx = q.walker.x;
      let qy = q.walker.y;
      if (q.seat !== null) {
        qx = this.seats[q.seat].x;
        qy = this.seats[q.seat].y;
      } else if (q.walker.state === 'walk' && q.goalNode >= 0) {
        qx = this.graph.nodes[q.goalNode].x;
        qy = this.graph.nodes[q.goalNode].y;
      }
      bd = Math.min(bd, Math.hypot(qx - x, qy - y));
    }
    return bd;
  }

  /** 陌生人远近分三档：≥ PREFER 优先 = 0 · ≥ ACCEPT 可接受 = 1 · 更近 = 2 */
  private strangerTier(d: number): number {
    return d >= COHABIT.SOCIAL.PREFER ? 0 : d >= COHABIT.SOCIAL.ACCEPT ? 1 : 2;
  }

  /** 交叉点 k 周围 PARTY_D 以内还有几个没主的能站点（给同伴站） */
  private roomAround(k: number, me: Visitor): number {
    const g = this.graph;
    const q = g.nodes[k];
    let n = 0;
    for (let i = 0; i < g.door[0]; i++) {
      if (i === k || (g.furn && g.furn.nodeOff[i])) continue;
      if (Math.hypot(g.nodes[i].x - q.x, g.nodes[i].y - q.y) > COHABIT.SOCIAL.PARTY_D + 1e-9) continue;
      if (!this.nodeTaken(i, me)) n++;
    }
    return n;
  }

  /**
   * 选站位：候选里先按陌生人远近分档（PREFER / ACCEPT / 更近），同档里按 score 取最小（score 省略 = 随机；
   * 最差那档里离陌生人越远越好）；给同伴留得下位置的优先。候选为空 = −1
   */
  private pickSpot(cands: number[], me: Visitor, size: number, score?: (k: number) => number): number {
    if (!cands.length) return -1;
    const rows = cands.map((k) => {
      const q = this.graph.nodes[k];
      const d = this.strangerD(q.x, q.y, me.party);
      const roomy = size <= 1 || this.roomAround(k, me) >= size - 1 ? 0 : 1;
      return { k, d, key: roomy * 3 + this.strangerTier(d) };
    });
    const bestKey = Math.min(...rows.map((r) => r.key));
    let pool = rows.filter((r) => r.key === bestKey);
    if (bestKey % 3 === 2) {
      // 都挨着陌生人：取离陌生人最远的那些
      const far = Math.max(...pool.map((r) => r.d));
      pool = pool.filter((r) => r.d >= far - 1e-9);
    }
    if (!score) return pool[Math.floor(this.rand() * pool.length)].k;
    return pool.reduce((b, r) => (score(r.k) < score(b.k) ? r : b), pool[0]).k;
  }

  /** 能站的候选交叉点：不在家具里、不是门、没主；within = 离 (x,y) 多远以内（省略 = 场地内侧全部） */
  private standCands(me: Visitor, not: number, x?: number, y?: number, within?: number): number[] {
    const g = this.graph;
    const n = this.layout.n;
    const out: number[] = [];
    for (let r = 0; r <= n; r++)
      for (let c = 0; c <= n; c++) {
        const i = r * (n + 1) + c;
        if (i === not || (g.furn && g.furn.nodeOff[i]) || (this.fixedCorners && this.fixedCorners[i]) || this.nodeTaken(i, me)) continue;
        if (within === undefined) {
          if (r === 0 || c === 0 || r === n || c === n) continue; // 漫步只挑场地内侧（与 randomNode 同）
        } else if (Math.hypot(g.nodes[i].x - x!, g.nodes[i].y - y!) > within + 1e-9) continue;
        out.push(i);
      }
    return out;
  }

  /** 给这一组挑座位：领头一座 + 同伴各一座，彼此在 PARTY_SEAT 以内；按离陌生人远近分档、同档随机。坐不下 = null */
  private seatsForParty(me: Visitor, size: number): number[] | null {
    const free = this.seats.filter((q) => this.seatFree(q.i, me) && !this.nodeTaken(q.node, me)).map((q) => q.i);
    const sets: { seats: number[]; d: number }[] = [];
    for (const a of free) {
      const A = this.seats[a];
      const mates = free
        .filter((b) => b !== a && Math.hypot(this.seats[b].x - A.x, this.seats[b].y - A.y) <= COHABIT.SOCIAL.PARTY_SEAT)
        .sort((b, c) => Math.hypot(this.seats[b].x - A.x, this.seats[b].y - A.y) - Math.hypot(this.seats[c].x - A.x, this.seats[c].y - A.y));
      if (mates.length < size - 1) continue;
      const set = [a, ...mates.slice(0, size - 1)];
      const d = Math.min(...set.map((i) => this.strangerD(this.seats[i].x, this.seats[i].y, me.party)));
      sets.push({ seats: set, d });
    }
    if (!sets.length) return null;
    const best = Math.min(...sets.map((r) => this.strangerTier(r.d)));
    let pool = sets.filter((r) => this.strangerTier(r.d) === best);
    if (best === 2) {
      const far = Math.max(...pool.map((r) => r.d));
      pool = pool.filter((r) => r.d >= far - 1e-9);
    }
    return pool[Math.floor(this.rand() * pool.length)].seats;
  }

  /** 规划时绕开的点：被猫护住的交叉点 + 别人站着（没在走）的身体 */
  private bodyAvoid(me: Visitor): Uint8Array {
    const avoid = this.hardNodes();
    for (const q of this.people) {
      if (q === me || q.walker.state === 'walk') continue;
      this.bodyNodes(q, this.bodyScratch);
      for (const k of this.bodyScratch) if (!this.passable(k)) avoid[k] = 1;
    }
    return avoid;
  }

  /** 错身：交叉点 k 四周的单元都没落成墙、也不在家具里 ⇒ 是一片空地，可以从站在那儿的人身边过去（CohabitOpts.squeeze） */
  private passable(k: number): boolean {
    if (!this.squeeze) return false;
    const g = this.graph;
    if (k >= g.door[0]) return false;
    if (g.furn && g.furn.nodeOff[k]) return false;
    const n = this.layout.n;
    const c = k % (n + 1);
    const r = (k - c) / (n + 1);
    for (const [uc, ur] of [[c - 1, r - 1], [c, r - 1], [c - 1, r], [c, r]])
      if (uc >= 0 && uc < n && ur >= 0 && ur < n && this.wall[ur * n + uc]) return false;
    return true;
  }

  /**
   * 画面上的位置（只给台架画人用）：错身时让开，免得两个身体在同一个交叉点上叠在一起。所有没坐着的人一起解：
   * 从格线上的位置出发，每一对按下面的规则让开、当场生效，迭代几轮（几个人挤在一处时，单独按对算会被第三个人推回去）。
   * 模型里的距离、事件、代价一律照旧按格线上的位置算。按仿真时间缓存，同一步里多次取只算一次。
   */
  drawPos(p: Visitor): { x: number; y: number } {
    const w = p.walker;
    if (!this.squeeze || p.seated) return { x: w.x, y: w.y };
    if (this.drawAt !== this.t || this.drawCount !== this.people.length) this.solveDrawPos();
    return this.drawPosCache.get(p.id) ?? { x: w.x, y: w.y };
  }

  private drawAt = -1;
  private drawCount = -1;
  private readonly drawPosCache = new Map<number, { x: number; y: number }>();
  /** 上一次画面上的让开量（相对格线位置）：让开按速率追目标、侧向距离很小时沿用上次分开的那一边，不会一帧跳到另一侧 */
  private readonly drawOff = new Map<number, { x: number; y: number }>();

  private solveDrawPos(): void {
    const dt = this.drawAt < 0 ? 0 : Math.max(0, this.t - this.drawAt);
    this.drawAt = this.t;
    this.drawCount = this.people.length;
    const R2 = 2 * PLAN.BODY_R;
    const ps = this.people.filter((q) => !q.seated && q.walker.present);
    const pos = ps.map((q) => ({ x: q.walker.x, y: q.walker.y }));
    const prev = ps.map((q) => this.drawOff.get(q.id) ?? { x: 0, y: 0 });
    const v = ps.map((q) => (q.moving ? [Math.cos(q.walker.heading), Math.sin(q.walker.heading)] : [0, 0]));
    for (let it = 0; it < 6; it++) {
      let moved = false;
      for (let i = 0; i < ps.length; i++)
        for (let j = i + 1; j < ps.length; j++) {
          const dx = pos[i].x - pos[j].x;
          const dy = pos[i].y - pos[j].y;
          if (dx * dx + dy * dy >= R2 * R2 - 1e-9) continue;
          // 两人的相对运动方向（同一步速）：一走一站 = 走的那个人的朝向；迎面 = 沿路；垂直交叉 = 斜向
          const rx = v[i][0] - v[j][0];
          const ry = v[i][1] - v[j][1];
          const rl = Math.hypot(rx, ry);
          if (rl < 0.3) {
            // 都站着、或同向一起走：沿两人连线各退一半（恰好重合时沿 x 分开）
            const d = Math.hypot(dx, dy);
            const ux = d > 1e-3 ? dx / d : 1;
            const uy = d > 1e-3 ? dy / d : 0;
            const h = (R2 - d) * 0.5;
            pos[i].x += ux * h;
            pos[i].y += uy * h;
            pos[j].x -= ux * h;
            pos[j].y -= uy * h;
            moved = true;
            continue;
          }
          // 在相对运动的坐标系里：沿运动方向还差 along 时，侧向要让到 √(R2² − along²)，两人中心距才不小于两个身宽；
          // 这个量随 along 连续变化，走近渐出、走过渐收。只有走着的人让：一走一站全由走的让，两人都走各让一半、方向相反
          const ax = rx / rl;
          const ay = ry / rl;
          const along = dx * ax + dy * ay;
          const side = -dx * ay + dy * ax;
          const need = Math.sqrt(Math.max(0, R2 * R2 - along * along)) - Math.abs(side);
          if (need <= 1e-6) continue;
          // 侧向距离很小（快要正对上）：沿用上次两人已经分开的那一边；一直没分开过才按 +1
          const pside = -(prev[i].x - prev[j].x) * ay + (prev[i].y - prev[j].y) * ax;
          const sg = Math.abs(side) > 0.05 ? Math.sign(side) : Math.abs(pside) > 1e-4 ? Math.sign(pside) : Math.abs(side) > 1e-6 ? Math.sign(side) : 1;
          const mi = ps[i].moving ? 1 : 0;
          const mj = ps[j].moving ? 1 : 0;
          const si = mi / (mi + mj);
          const sj = mj / (mi + mj);
          pos[i].x += -ay * sg * need * si;
          pos[i].y += ax * sg * need * si;
          pos[j].x -= -ay * sg * need * sj;
          pos[j].y -= ax * sg * need * sj;
          moved = true;
        }
      if (!moved) break;
    }
    // 让开量按速率追目标（侧身挪一步的快慢），不一帧到位
    const lim = COHABIT.SOCIAL.SIDESTEP * dt;
    this.drawPosCache.clear();
    const keep = new Set<number>();
    ps.forEach((q, i) => {
      const tx = pos[i].x - q.walker.x;
      const ty = pos[i].y - q.walker.y;
      const ex = tx - prev[i].x;
      const ey = ty - prev[i].y;
      const e = Math.hypot(ex, ey);
      const k = e > lim ? lim / e : 1;
      const off = { x: prev[i].x + ex * k, y: prev[i].y + ey * k };
      this.drawOff.set(q.id, off);
      keep.add(q.id);
      this.drawPosCache.set(q.id, { x: q.walker.x + off.x, y: q.walker.y + off.y });
    });
    for (const id of [...this.drawOff.keys()]) if (!keep.has(id)) this.drawOff.delete(id);
  }




  /** 让这个人走到 goal（坐座位就再走进座位）；不通 = false */
  private sendSocial(p: Visitor, from: number, goal: number, watch: number | null, seat: number | null): boolean {
    const planWall = this.faces && this.space === 'live' ? this.bandHard : null;
    const avoid = this.bodyAvoid(p);
    avoid[from] = 0;
    const path = shortestPath(this.layout, this.graph, from, new Set([goal]), this.wall, planWall, avoid);
    if (!path) return false;
    p.goalNode = goal;
    p.yieldFor = 0;
    this.follow(p, path, watch, seat, avoid);
    return true;
  }

  /** 下一个交叉点能不能进：有人占着 ⇒ 等（返回 −1，等满 YIELD_S 绕路）；能进 ⇒ 当场占住，返回本步最多能走多远 */
  private bodyGate(p: Visitor, dt: number): number {
    const w = p.walker;
    // follow() 的第一个路点常是脚下这个交叉点（零长度）：看它后面那个
    const route = w.route;
    let i = 0;
    while (i < route.length && Math.hypot(route[i].x - w.x, route[i].y - w.y) < 1e-9) i++;
    const next = route[i];
    if (!next) return Infinity;
    const k = this.nodeExact(next.x, next.y);
    if (k < 0) {
      p.yieldFor = 0;
      return Infinity;
    }
    const o = this.occ[k];
    if (o && o !== p.id) {
      // 错身：四周是空地、不是这一程的终点、过了它下一个点也走得进去 ⇒ 从站着的人身边过去，不占这个点
      //（下一个点要是被堵，就在这个点前面等，不站到别人身上去等）
      const after = route[i + 1];
      const ka = after ? this.nodeExact(after.x, after.y) : -1;
      let afterOk = false;
      if (after) {
        const free = ka < 0 || !(this.occ[ka] && this.occ[ka] !== p.id);
        afterOk = ka === p.goalNode ? free : free || this.passable(ka);
      }
      if (k !== p.goalNode && this.passable(k) && afterOk) {
        p.yieldFor = 0;
        return Math.hypot(next.x - w.x, next.y - w.y);
      }
      p.yieldFor += dt;
      if (p.yieldFor > COHABIT.SOCIAL.YIELD_S) this.reroute(p);
      return -1;
    }
    this.occ[k] = p.id;
    p.yieldFor = 0;
    return Math.hypot(next.x - w.x, next.y - w.y);
  }

  /** 等满 YIELD_S：绕开此刻有人占着的点再规划一次去原目标；目标被占或绕不过去 ⇒ 停下另作打算 */
  private reroute(p: Visitor): void {
    p.yieldFor = 0;
    const w = p.walker;
    const at = this.nodeExact(w.x, w.y);
    const from = at >= 0 ? at : nearestNode(this.graph, w.x, w.y);
    const goal = p.goalNode;
    const seat = p.seat;
    const watch = p.watching;
    if (goal >= 0 && goal !== from && !(this.occ[goal] && this.occ[goal] !== p.id)) {
      const planWall = this.faces && this.space === 'live' ? this.bandHard : null;
      const avoid = this.bodyAvoid(p);
      for (let k = 0; k < this.occ.length; k++) if (this.occ[k] && this.occ[k] !== p.id && !this.passable(k)) avoid[k] = 1;
      avoid[from] = 0;
      const path = shortestPath(this.layout, this.graph, from, new Set([goal]), this.wall, planWall, avoid);
      if (path && path.length >= 2) {
        this.follow(p, path, watch, seat, avoid);
        return;
      }
    }
    w.place(w.x, w.y);
    p.seat = null;
    p.goalNode = -1;
    p.pause = this.pick({ min: 1, max: 3 });
  }

  /** social 开着时的漫步：领头（或单人）挑下一站，同伴跟着去 */
  private wanderSocial(p: Visitor, dt: number): void {
    const w = p.walker;
    if (w.state === 'walk') return;
    const L = this.leaderOf(p);
    if (L !== p) {
      this.followSocial(p, L, dt);
      return;
    }
    p.pause -= dt;
    if (p.pause > 0) return;
    let rising = false;
    let from: number;
    if (p.seated) {
      // 起身：座位入口有人站着就再坐一会儿
      const e = p.seat !== null ? this.seats[p.seat].node : -1;
      if (e >= 0 && this.occ[e] && this.occ[e] !== p.id) {
        p.pause = 2;
        return;
      }
      from = this.standUp(p);
      rising = true;
    } else {
      const at = this.nodeExact(w.x, w.y);
      from = at >= 0 ? at : nearestNode(this.graph, w.x, w.y);
    }
    const party = this.partyOf(p);
    let goal = -1;
    let watch: number | null = null;
    let seats: number[] | null = null;
    if (this.seats.length && !rising && this.rand() < this.pace.sitP) {
      seats = this.seatsForParty(p, party.length);
      if (seats) goal = this.seats[seats[0]].node;
    }
    if (goal < 0 && this.cats.length && this.rand() < this.pace.toCatP) {
      const c = this.cats[Math.floor(this.rand() * this.cats.length)];
      // 看猫的站位：猫 1.5 m 以内能站的点；同档里离猫近、再稍偏离自己近的
      const cands = this.standCands(p, -1, c.walker.x, c.walker.y, COHABIT.BAND.far);
      goal = this.pickSpot(cands, p, party.length, (k) => {
        const q = this.graph.nodes[k];
        return Math.hypot(q.x - c.walker.x, q.y - c.walker.y) + 0.25 * Math.hypot(q.x - w.x, q.y - w.y);
      });
      if (goal >= 0) watch = c.id;
    }
    if (goal < 0) goal = this.pickSpot(this.standCands(p, from), p, party.length);
    if (goal < 0 || !this.sendSocial(p, from, goal, watch, seats ? seats[0] : null)) {
      p.pause = this.pick({ min: 2, max: 6 });
      return;
    }
    // 同伴跟着去：有座就各坐各的，否则站在领头这一站 PARTY_D 以内
    party.forEach((q, i) => {
      if (q === p) return;
      if (seats && seats[i] !== undefined) this.sendMate(q, this.seats[seats[i]].node, watch, seats[i]);
      else this.sendMate(q, this.mateSpot(q, this.graph.nodes[goal].x, this.graph.nodes[goal].y, COHABIT.SOCIAL.PARTY_D, watch), watch, null);
    });
  }

  /** 同伴挑站位：离 (x,y) within 以内、没主的点，按陌生人远近分档、同档离那儿最近；一个都没有就取离那儿最近的空点 */
  private mateSpot(q: Visitor, x: number, y: number, within: number, watch: number | null): number {
    const cands = this.standCands(q, -1, x, y, within);
    const c = watch !== null ? this.cats.find((k) => k.id === watch) : undefined;
    const k = this.pickSpot(cands, q, 1, (i) => {
      const n = this.graph.nodes[i];
      return Math.hypot(n.x - x, n.y - y) + (c ? 0.5 * Math.hypot(n.x - c.walker.x, n.y - c.walker.y) : 0);
    });
    return k >= 0 ? k : this.freeNodeNear(x, y, q.id);
  }

  /** seatRetry：领头座位 PARTY_SEAT 以内、此刻能坐（seatFree、入口没人站）的空座里离领头座位最近的那个；没有 = −1 */
  private mateSeat(q: Visitor, leaderSeat: number): number {
    const A = this.seats[leaderSeat];
    let best = -1;
    let bd = Infinity;
    for (const b of this.seats) {
      if (b.i === leaderSeat || !this.seatFree(b.i, q) || this.nodeTaken(b.node, q)) continue;
      const d = Math.hypot(b.x - A.x, b.y - A.y);
      if (d <= COHABIT.SOCIAL.PARTY_SEAT && d < bd) {
        bd = d;
        best = b.i;
      }
    }
    return best;
  }

  /** 叫一个同伴去 goal：坐着就先起身（入口被别人站着就算了，等下一次 followSocial 再来） */
  private sendMate(q: Visitor, goal: number, watch: number | null, seat: number | null): void {
    if (goal < 0) return;
    let from: number;
    if (q.seated) {
      const e = q.seat !== null ? this.seats[q.seat].node : -1;
      if (e >= 0 && this.occ[e] && this.occ[e] !== q.id) return;
      from = this.standUp(q);
    } else {
      const at = this.nodeExact(q.walker.x, q.walker.y);
      from = at >= 0 ? at : nearestNode(this.graph, q.walker.x, q.walker.y);
    }
    if (!this.sendSocial(q, from, goal, watch, seat)) q.pause = 2;
    else q.pause = 0;
  }

  /** 同伴自己不挑去处：领头坐着 / 要去坐就待着；领头走开了就起身；离领头远了（领头已停下）就靠过去 */
  private followSocial(q: Visitor, L: Visitor, dt: number): void {
    if (q.pause > 0) {
      q.pause -= dt;
      return;
    }
    if (L.walker.state === 'walk' && L.seat === null) return; // 领头还在路上：等他到了再说
    if (q.seated) {
      if (L.seated || L.seat !== null) return;
      // 领头起身走了：跟上
      this.sendMate(q, this.mateSpot(q, L.walker.x, L.walker.y, COHABIT.SOCIAL.PARTY_D, L.watching), L.watching, null);
      return;
    }
    if (q.seat !== null) return; // 正走去坐
    const atSeat = L.seat !== null;
    const cx = atSeat ? this.seats[L.seat!].x : L.walker.x;
    const cy = atSeat ? this.seats[L.seat!].y : L.walker.y;
    const near = atSeat ? 1.3 : COHABIT.SOCIAL.PARTY_D;
    if (Math.hypot(q.walker.x - cx, q.walker.y - cy) <= near + 1e-6) {
      q.watching = L.watching;
      // seatRetry：领头已经坐下、自己没坐上——找领头座位附近的空座，找不到就站满一段（pace.pause）再找
      if (this.seatRetry && L.seated && L.seat !== null) {
        const k = this.mateSeat(q, L.seat);
        if (k >= 0) this.sendMate(q, this.seats[k].node, L.watching, k);
        else q.pause = this.pick(this.pace.pause);
      }
      return;
    }
    const goal = this.mateSpot(q, cx, cy, near, L.watching);
    const at = this.nodeExact(q.walker.x, q.walker.y);
    const from = at >= 0 ? at : nearestNode(this.graph, q.walker.x, q.walker.y);
    if (goal < 0 || goal === from || !this.sendSocial(q, from, goal, L.watching, null)) q.pause = 2;
  }

  /** social 的读数：走着的人·秒；不同的两个人（坐着的、被拿着的不算）身体中心最近离多远 */
  private socialReadings(dt: number): void {
    const ps = this.people;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (!a.walker.present || a.seated || a.mode === 'held') continue;
      if (a.moving) this.walkTime += dt;
      for (let j = 0; j < i; j++) {
        const b = ps[j];
        if (!b.walker.present || b.seated || b.mode === 'held') continue;
        this.minGap = Math.min(this.minGap, Math.hypot(a.walker.x - b.walker.x, a.walker.y - b.walker.y));
      }
    }
  }

  // ── 猫 ────────────────────────────────────────────────────────────────────

  private stepCat(c: Cat, dt: number): void {
    const w = c.walker;
    c.presentTime += dt;
    const near = this.nearestVisitor(w.x, w.y);
    const cost = near.d < COHABIT.CAT_NEAR ? 1 : 0;
    if (!cost) c.farTime += dt;
    if (c.mode === 'held') {
      w.presentTime += dt;
      return;
    }
    c.latency = Math.max(0, c.latency - dt);
    if (cost) c.tolerated += dt;
    else c.tolerated = Math.max(0, c.tolerated - dt);
    // 视线：有人在看就转过去看回去（猫的视线 = 朝向，walker 走着时自己管）
    const att = this.attendingOf(c);
    if (att && w.state !== 'walk') w.heading = Math.atan2(att.walker.y - w.y, att.walker.x - w.x);

    if (this.space === 'empty' || !c.unit) {
      c.floorTime += dt;
      this.stepFloorCat(c, dt, cost, att);
      return;
    }
    // 转移：落点成形了才出发（Lab 2-12 D2）。方台：猫一过去那台就整台护住、带收不了，它的角若会顶到旁边站着的人，
    // 猫先等着（等不到另选，同一条 waitMax）——空间不替猫把人挤开，人也不被台角顶着
    if (c.pending) {
      c.waited += dt;
      if ((this.act.degree[c.pending.i] >= 1 - 1e-9 || this.space === 'fixed') && !this.wouldPress(c.pending)) {
        c.transfer = { from: c.unit!, to: c.pending };
        w.pushTarget({ x: c.pending.x, y: c.pending.y });
        c.state = 'walk';
        c.pending = null;
        c.waited = 0;
      } else if (c.waited > this.cat.waitMax) {
        c.pending = null;
        c.waited = 0;
        c.state = 'sit';
        c.phaseTime = 0;
      }
    }
    w.step(dt);
    if (c.transfer && w.state !== 'walk') {
      c.unit = c.transfer.to;
      c.transfer = null;
      c.transfers++;
      c.state = 'sit';
      c.phaseTime = 0;
      this.keepSupport(c);
      // 「走 · 站 · 坐」：落到了某个正坐着的人座位前方那台
      const at = c.unit.i;
      if (this.people.some((v) => v.seated && v.seat !== null && this.guideTarget(this.seats[v.seat], 'meet') === at)) this.catArrivals++;
    }
    if (c.state === 'approach' && w.state !== 'walk' && c.approaching !== null) {
      // 到了台面边缘：这段靠近算安稳停留
      c.settledTime += dt;
    }
    if (w.state === 'walk' || c.pending) return;
    c.phaseTime += dt;
    if (c.state === 'sit' || c.state === 'lie') c.settledTime += dt;
    if (c.mode !== 'auto') return;

    const tol = att ? this.cat.tolerateAttended : this.cat.tolerate;
    // K2：忍够了就退到离人最远的邻格
    if (cost && c.tolerated > tol && c.state !== 'retreat') {
      const nb = this.neighboursOf(c.unit!);
      const cands = this.space === 'fixed' ? nb.filter((u) => this.act.degree[u.i] >= 1) : nb;
      if (cands.length) {
        const far = cands.reduce((b, u) => (this.nearestVisitor(u.x, u.y).d > this.nearestVisitor(b.x, b.y).d ? u : b), cands[0]);
        if (this.nearestVisitor(far.x, far.y).d > near.d) {
          c.pending = far;
          c.state = 'retreat';
          c.latency = this.cat.latency;
          c.tolerated = 0;
          c.approaching = null;
          return;
        }
      }
      // 没有更远的格子：退到台面远端
      this.toRim(c, near.p ? Math.atan2(w.y - near.p.walker.y, w.x - near.p.walker.x) : w.heading);
      c.state = 'retreat';
      c.latency = this.cat.latency;
      c.tolerated = 0;
      c.homing = null;
      return;
    }
    // 台上靠近走在半路：接着走（不再掷骰）
    if (c.homing && this.homeStep(c, dt)) return;
    if (this.restStep(c, dt)) return;
    // K3：有人站着看它、潜伏期过了 ⇒ 按几率靠过去（旧口径只挪到本台边缘；approachTravel = 1 时沿落着的台走过去）
    if (att && c.latency <= 0 && c.state !== 'approach' && c.phaseTime >= 1) {
      if (this.rand() < this.cat.approachP) {
        if (this.cat.approachTravel > 0) {
          const stop = this.cat.approachMid > 0 && this.rand() < this.cat.approachMid ? this.cat.passiveD : PLAN.BODY_R + this.cat.bodyR;
          // catFloor：落着（或正往下落）的台送不到离他 stop 处 ⇒ 下地走过去（与空房间同一条规则）
          if (this.catFloor && this.homeSearch(c, att.walker.x, att.walker.y, stop, true).err > this.cat.platformSlack) {
            this.goDown(c);
            this.floorApproach(c, att, stop);
            return;
          }
          c.homing = { person: att.id, stop, wait: 0 };
          c.phaseTime = 0;
          if (this.homeStep(c, 0)) return;
        }
        this.toRim(c, Math.atan2(att.walker.y - w.y, att.walker.x - w.x));
        c.state = 'approach';
        c.approaching = att.id;
        c.phaseTime = 0;
        return;
      }
      c.phaseTime = 0;
    }
    // K3′ 被动靠近：旧口径在台面上挪到朝那个人的边缘；approachTravel = 1 时沿落着的台走到离他 passiveD 处
    const pq = this.passiveTarget(c, att, dt);
    if (pq) {
      if (this.catFloor && this.cat.approachTravel > 0 && this.homeSearch(c, pq.walker.x, pq.walker.y, this.cat.passiveD, true).err > this.cat.platformSlack) {
        this.goDown(c);
        this.floorApproach(c, pq, this.cat.passiveD);
        return;
      }
      if (this.cat.approachTravel > 0) {
        c.homing = { person: pq.id, stop: this.cat.passiveD, wait: 0 };
        c.phaseTime = 0;
        if (this.homeStep(c, 0)) return;
      }
      this.toRim(c, Math.atan2(pq.walker.y - w.y, pq.walker.x - w.x));
      c.state = 'approach';
      c.approaching = pq.id;
      c.phaseTime = 0;
      return;
    }
    // 节奏：坐 → 卧 → （一半几率）换一格
    if (c.state === 'sit' && c.phaseTime >= this.cat.sit) {
      // 「走 · 站 · 坐」：坐满了、旁边有一台空间刚递过来的（落着、没别的猫占着）⇒ 按同样的几率挪过去，不走才卧下（R3：走不走仍是猫的事）
      // 旁边落着的台里有人身边给猫多成一层的：去那台，几率乘 roofPull
      const offered = this.offeredNext(c);
      const roofed = offered.filter((u) => this.roofed[u.i]);
      const pool = roofed.length ? roofed : offered;
      if (offered.length && this.rand() < (roofed.length ? this.cat.roamP * this.cat.roofPull : this.cat.roamP)) {
        c.pending = pool[Math.floor(this.rand() * pool.length)];
        c.waited = 0;
        c.state = 'wait';
        return;
      }
      c.state = 'lie';
      c.phaseTime = 0;
    } else if ((c.state === 'lie' && c.phaseTime >= this.cat.lie) || (c.state === 'retreat' && c.phaseTime >= this.cat.sit) || (c.state === 'approach' && c.phaseTime >= this.cat.sit * 2)) {
      const roam = c.state === 'approach' ? this.cat.roamAfterApproach : this.cat.roamP;
      c.approaching = null;
      if (this.rand() < roam) {
        // catFloor：这次去处选在地面（几率 = 1 − 上台几率）⇒ 跳下去，按地面的规矩挑去处
        if (this.catFloor && !this.levelUp(c)) {
          this.goDown(c);
          this.floorRoam(c);
          return;
        }
        const nb = this.neighboursOf(c.unit!);
        const ok = nb.filter((u) => {
          if (this.space === 'fixed' && this.act.degree[u.i] < 1) return false;
          return c.latency > 0 ? this.nearestVisitor(u.x, u.y).d >= COHABIT.CAT_NEAR : true;
        });
        if (ok.length) {
          // 「走 · 站 · 坐」：优先走空间递过来的那一台
          const offered = this.offeredNext(c).filter((u) => ok.includes(u));
          const pool = offered.length ? offered : ok;
          c.pending = pool[Math.floor(this.rand() * pool.length)];
          c.waited = 0;
          c.state = 'wait';
          return;
        }
      }
      c.state = 'sit';
      c.phaseTime = 0;
    }
  }

  /** 「走 · 站 · 坐」 · 会动的单元：猫四邻里此刻落着、又没被别的猫占着 / 订下的那几台（= 空间递过来的路）。其他档恒空 */
  private offeredNext(c: Cat): PlanUnit[] {
    if (this.trigger !== 'posture' || this.space !== 'live' || !c.unit) return [];
    const taken = new Set<number>();
    for (const o of this.cats) {
      if (o === c) continue;
      for (const u of this.supportOf(o)) taken.add(u.i);
      if (o.pending) taken.add(o.pending.i);
    }
    return this.neighboursOf(c.unit).filter((u) => this.act.degree[u.i] >= 1 - 1e-9 && !taken.has(u.i));
  }

  /**
   * 台上靠近走一步（approachTravel = 1）：在已经落着的台里（从脚下沿四邻 BFS）找一台——猫走到它朝那个人的台边时，
   * 离人最接近 homing.stop——就是目的地。目的地是脚下这台 ⇒ 挪到台边、靠近完成；否则订下一跳（已经落着，立刻走）。
   * 有一台更合适的正往下落 ⇒ 等它（≤ homeWait 秒）。那个人走了、离开了 ⇒ 放弃。返回 true = 这一步有动作或在等。
   */
  private homeStep(c: Cat, dt: number): boolean {
    const h = c.homing!;
    const p = this.people.find((v) => v.id === h.person);
    if (!p || !p.walker.present || p.mode === 'held' || !c.unit) {
      c.homing = null;
      return false;
    }
    const units = this.layout.units;
    const px = p.walker.x;
    const py = p.walker.y;
    const { best, prev, start, score } = this.homeSearch(c, px, py, h.stop, false);
    const formed = (i: number) => this.act.degree[i] >= 1 - 1e-9;
    if (best === start) {
      // 有更合适的邻台正在往下落：等一会儿（空间也许正在为它铺这一步）
      const coming = this.neighboursOf(c.unit).some((u) => !formed(u.i) && this.act.degree[u.i] > 0.05 && score(u) < score(c.unit!) - 1e-9);
      if (coming && h.wait < this.cat.homeWait) {
        h.wait += dt;
        return true;
      }
      this.toRim(c, Math.atan2(py - c.walker.y, px - c.walker.x));
      c.state = 'approach';
      c.approaching = p.id;
      c.phaseTime = 0;
      c.homing = null;
      return true;
    }
    let hop = best;
    while (prev[hop] !== start) hop = prev[hop];
    c.pending = units[hop];
    c.waited = 0;
    c.state = 'approach';
    c.approaching = p.id;
    h.wait = 0;
    return true;
  }

  /**
   * 台上靠近的寻路：从猫脚下沿落着的台（coming = 正往下落的也算）BFS，找走到朝那个人的台边时离人最接近 stop 的那台。
   * err = 那台的偏差（m）——猫要不要下地，拿它判「台送不送得到」
   */
  private homeSearch(c: Cat, px: number, py: number, stop: number, coming: boolean): { best: number; prev: Int32Array; start: number; err: number; score: (u: PlanUnit) => number } {
    const units = this.layout.units;
    const rimOff = Math.max(0, this.layout.platR - this.cat.bodyR);
    const score = (u: PlanUnit) => Math.abs(Math.max(0, Math.hypot(u.x - px, u.y - py) - rimOff) - stop);
    const ok = (i: number) => this.act.degree[i] >= 1 - 1e-9 || (coming && this.act.degree[i] > 0.05);
    // BFS 只走落着的台
    const prev = new Int32Array(units.length).fill(-1);
    const start = c.unit!.i;
    prev[start] = start;
    const q = [start];
    let best = start;
    for (let k = 0; k < q.length; k++) {
      const v = q[k];
      if (score(units[v]) < score(units[best]) - 1e-9) best = v;
      for (const nb of this.neighboursOf(units[v])) {
        if (prev[nb.i] !== -1 || !ok(nb.i)) continue;
        prev[nb.i] = v;
        q.push(nb.i);
      }
    }
    return { best, prev, start, err: score(units[best]), score };
  }

  // ── 猫上下台（catFloor）────────────────────────────────────────────────────────

  /** 这次去处选不选在台上：logistic(upBias + upCrowd · 猫 1.5 m 内的访客数) */
  private levelUp(c: Cat): boolean {
    let n = 0;
    for (const v of this.people) if (v.walker.present && Math.hypot(v.walker.x - c.walker.x, v.walker.y - c.walker.y) < COHABIT.BAND.far) n++;
    const p = 1 / (1 + Math.exp(-(this.cat.upBias + this.cat.upCrowd * n)));
    return this.rand() < p;
  }

  /** 跳下台：放开脚下（会动档里那台随之收回），身体留在原地的地面上 */
  private goDown(c: Cat): void {
    c.unit = null;
    c.pending = null;
    c.transfer = null;
    c.homing = null;
    c.climb = null;
    c.walker.place(c.walker.x, c.walker.y);
  }

  /** 地面上朝那个人走过去，停在离他 stop 处 */
  private floorApproach(c: Cat, p: Visitor, stop: number): void {
    const w = c.walker;
    const ang = Math.atan2(p.walker.y - w.y, p.walker.x - w.x);
    const d = Math.hypot(p.walker.x - w.x, p.walker.y - w.y) - stop;
    w.pushTarget({ x: w.x + Math.cos(ang) * Math.max(0, d), y: w.y + Math.sin(ang) * Math.max(0, d) });
    c.state = 'approach';
    c.approaching = p.id;
    c.phaseTime = 0;
  }

  /** 猫在地面上随便挑点的范围（半宽）：场地；单元铺满整间房时场地就是房间，离墙留 0.3 m（旧口径场地本就离墙近一米，逐位不变） */
  private floorHalf(): number {
    return Math.min(this.layout.fieldM / 2, this.layout.roomM / 2 - 0.3);
  }

  /** 地面上换个地方（与空房间档的换格同一条：潜伏期里不去离人 1 m 以内的点）；挑不到就坐下 */
  private floorRoam(c: Cat): void {
    const half = this.floorHalf();
    for (let k = 0; k < 8; k++) {
      const x = (this.rand() * 2 - 1) * half;
      const y = (this.rand() * 2 - 1) * half;
      if (c.latency > 0 && this.nearestVisitor(x, y).d < COHABIT.CAT_NEAR) continue;
      c.walker.pushTarget({ x, y });
      c.state = 'walk';
      c.phaseTime = 0;
      return;
    }
    c.state = 'sit';
    c.phaseTime = 0;
  }

  /** 这台有没有别的猫占着 / 订下 / 正要跳上去 */
  private unitTaken(u: PlanUnit, me: Cat): boolean {
    for (const o of this.cats) {
      if (o === me) continue;
      if (this.supportOf(o).includes(u) || o.pending === u || (o.climb && o.climb.unit === u)) return true;
    }
    return false;
  }

  /** 上台候选：离猫 upReach 以内、此刻落得下来的台（钉死档 = 落着的那几台；会动档 = 不被坐着的人头顶闸住的都行，空间会为它落下） */
  private upCands(c: Cat): PlanUnit[] {
    const w = c.walker;
    return this.layout.units.filter((u) => {
      if (Math.hypot(u.x - w.x, u.y - w.y) > this.cat.upReach) return false;
      if (this.space === 'fixed' ? this.act.degree[u.i] < 1 : this.blocked[u.i]) return false;
      return !this.unitTaken(u, c);
    });
  }

  /** 空间为这只（地面上的）猫铺的路的第一台（「走 · 站 · 坐」 · 会动的单元）；没有 = null */
  private offeredUp(c: Cat): PlanUnit | null {
    const g = this.guides.find((k) => k.cat === c.id);
    return g ? this.layout.units[g.path[0]] : null;
  }

  /** 去台下准备跳上去：从家具上借道只等 prepare，从地面直接跳多等 jumpUpS */
  private startClimb(c: Cat, u: PlanUnit): void {
    const viaFurniture = !!this.furn && this.furn.rects.some((r) => rectDist(r, u.x, u.y) < this.layout.platR + 0.1);
    c.climb = { unit: u, need: this.cat.prepare + (viaFurniture ? 0 : this.cat.jumpUpS), wait: 0 };
    c.walker.pushTarget({ x: u.x, y: u.y });
    c.state = 'wait';
    c.phaseTime = 0;
  }

  /** 在台面上挪到朝某方向的边缘（不离开单元） */
  private toRim(c: Cat, ang: number): void {
    const u = c.unit!;
    const r = Math.max(0, this.layout.platR - this.cat.bodyR);
    c.walker.pushTarget({ x: u.x + Math.cos(ang) * r, y: u.y + Math.sin(ang) * r });
  }

  /** 空房间档：猫在地面走——同一套代价，目标点不受单元约束 */
  private stepFloorCat(c: Cat, dt: number, cost: number, att: Visitor | null): void {
    const w = c.walker;
    w.step(dt);
    if (w.state === 'walk') return;
    // catFloor：到了台下，等够了、那台也落着、没别的猫占着 ⇒ 跳上去；等太久（会动档里那台一直没落下 / 钉死档里它不在）就算了
    const levels = this.catFloor && this.space !== 'empty';
    if (c.climb) {
      const cl = c.climb;
      cl.wait += dt;
      const ready = this.act.degree[cl.unit.i] >= 1 - 1e-9;
      if (ready && cl.wait >= cl.need && !this.unitTaken(cl.unit, c) && !this.wouldPress(cl.unit)) {
        c.unit = cl.unit;
        c.climb = null;
        c.state = 'sit';
        c.phaseTime = 0;
        w.place(cl.unit.x, cl.unit.y);
        this.keepSupport(c);
        const at = cl.unit.i;
        if (this.people.some((v) => v.seated && v.seat !== null && this.guideTarget(this.seats[v.seat], 'meet') === at)) this.catArrivals++;
        return;
      }
      if (cl.wait <= cl.need + this.cat.waitMax && (ready || this.space === 'live')) return;
      c.climb = null;
      c.state = 'sit';
      c.phaseTime = 0;
    }
    c.phaseTime += dt;
    if (c.state === 'sit' || c.state === 'lie') c.settledTime += dt;
    if (c.mode !== 'auto') return;
    const half = this.floorHalf();
    let tol = att ? this.cat.tolerateAttended : this.cat.tolerate;
    if (this.cat.crowdTolMul !== 1) {
      // 人群中的开阔处：1.5 m 内第二位访客起，每多一位能忍的秒数乘一次 crowdTolMul
      let n = 0;
      for (const v of this.people) if (v.walker.present && Math.hypot(v.walker.x - w.x, v.walker.y - w.y) < COHABIT.BAND.far) n++;
      if (n > 1) tol *= this.cat.crowdTolMul ** (n - 1);
    }
    if (cost && c.tolerated > tol && c.state !== 'retreat') {
      // catFloor：这次退开选在台上 ⇒ 上离人最远、比此刻远的那台（高处是退路：AAFP/ISFM 2013 · Hirsch 等 2025）
      if (levels && this.levelUp(c)) {
        const nd = this.nearestVisitor(w.x, w.y).d;
        const cands = this.upCands(c).filter((u) => this.nearestVisitor(u.x, u.y).d > nd);
        if (cands.length) {
          const far = cands.reduce((b, u) => (this.nearestVisitor(u.x, u.y).d > this.nearestVisitor(b.x, b.y).d ? u : b), cands[0]);
          this.startClimb(c, far);
          c.state = 'retreat';
          c.latency = this.cat.latency;
          c.tolerated = 0;
          return;
        }
      }
      let bx = w.x;
      let by = w.y;
      let bd = -1;
      for (let k = 0; k < 12; k++) {
        const x = (this.rand() * 2 - 1) * half;
        const y = (this.rand() * 2 - 1) * half;
        const d = this.nearestVisitor(x, y).d;
        if (d > bd) {
          bd = d;
          bx = x;
          by = y;
        }
      }
      w.pushTarget({ x: bx, y: by });
      c.state = 'retreat';
      c.latency = this.cat.latency;
      c.tolerated = 0;
      c.phaseTime = 0;
      return;
    }
    if (this.restStep(c, dt)) return;
    if (att && c.latency <= 0 && c.state !== 'approach' && c.phaseTime >= 1) {
      if (this.rand() < this.cat.approachP) {
        const ang = Math.atan2(att.walker.y - w.y, att.walker.x - w.x);
        // 一部分停在 passiveD（不接触），其余走到跟前；approachMid = 0 时不多抽随机数（旧口径逐位不变）
        const stop = this.cat.approachMid > 0 && this.rand() < this.cat.approachMid ? this.cat.passiveD : PLAN.BODY_R + this.cat.bodyR;
        const d = Math.hypot(att.walker.x - w.x, att.walker.y - w.y) - stop;
        w.pushTarget({ x: w.x + Math.cos(ang) * Math.max(0, d), y: w.y + Math.sin(ang) * Math.max(0, d) });
        c.state = 'approach';
        c.approaching = att.id;
        c.phaseTime = 0;
        return;
      }
      c.phaseTime = 0;
    }
    // K3′ 被动靠近：走到离那个人 passiveD 处停下（不接触）
    const pq = this.passiveTarget(c, att, dt);
    if (pq) {
      const dx = w.x - pq.walker.x;
      const dy = w.y - pq.walker.y;
      const d = Math.hypot(dx, dy);
      if (d > this.cat.passiveD) {
        const k = this.cat.passiveD / d;
        w.pushTarget({ x: pq.walker.x + dx * k, y: pq.walker.y + dy * k });
        c.state = 'approach';
        c.approaching = pq.id;
        c.phaseTime = 0;
        return;
      }
    }
    if (c.state === 'sit' && c.phaseTime >= this.cat.sit) {
      // catFloor · 「走 · 站 · 坐」 · 会动的单元：坐满了、空间为它递下来一台 ⇒ 按换格的几率跳上去（与台上的猫「优先走递过来的那台」同一条）
      const off = levels && this.space === 'live' ? this.offeredUp(c) : null;
      if (off && this.upCands(c).includes(off) && this.rand() < (this.roofed[off.i] ? this.cat.roamP * this.cat.roofPull : this.cat.roamP)) {
        this.startClimb(c, off);
        return;
      }
      c.state = 'lie';
      c.phaseTime = 0;
    } else if ((c.state === 'lie' && c.phaseTime >= this.cat.lie) || (c.state !== 'lie' && c.state !== 'sit' && c.phaseTime >= this.cat.sit * 2)) {
      const roam = c.state === 'approach' ? this.cat.roamAfterApproach : this.cat.roamP;
      c.approaching = null;
      if (this.rand() < roam) {
        // catFloor：这次去处选在台上 ⇒ 递过来的那台优先，否则身边能上的台里挑一台（潜伏期里不挑离人 1 m 以内的）
        if (levels && this.levelUp(c)) {
          const cands = this.upCands(c).filter((u) => c.latency <= 0 || this.nearestVisitor(u.x, u.y).d >= COHABIT.CAT_NEAR);
          const off = this.offeredUp(c);
          const pick = off && cands.includes(off) ? off : cands.length ? cands[Math.floor(this.rand() * cands.length)] : null;
          if (pick) {
            this.startClimb(c, pick);
            return;
          }
        }
        for (let k = 0; k < 8; k++) {
          const x = (this.rand() * 2 - 1) * half;
          const y = (this.rand() * 2 - 1) * half;
          if (c.latency > 0 && this.nearestVisitor(x, y).d < COHABIT.CAT_NEAR) continue;
          w.pushTarget({ x, y });
          c.state = 'walk';
          c.phaseTime = 0;
          return;
        }
      }
      c.state = 'sit';
      c.phaseTime = 0;
    } else if (c.state === 'walk') {
      c.state = 'sit';
      c.phaseTime = 0;
    }
  }

  /** 人身边的台（CohabitOpts.roof）：一台开始落下的那一步定它给不给猫多成一层，收回天花才清 */
  private roofStep(): void {
    if (!this.roof || this.space !== 'live') return;
    for (let u = 0; u < this.roofed.length; u++) {
      if (this.act.degree[u] <= 1e-4) {
        this.roofed[u] = 0;
        this.roofSet[u] = 0;
      } else if (!this.roofSet[u]) {
        this.roofSet[u] = 1;
        const face = this.roof(this.layout.units[u], this);
        if (face !== null) {
          this.roofed[u] = this.tableBy[u] >= 0 ? 2 : 1;
          this.roofFace[u] = face;
        }
      }
    }
  }

  // ── 空间层：R1 只写单元 · S2 促成相遇 · 让位 · R5 ─────────────────────────

  private stepSpace(dt: number): void {
    this.guides = [];
    if (this.space !== 'live') {
      this.refreshWalls();
      return;
    }
    // 让位：整个单元让路时 = 平台下来会打到人的不落（已经落下的不算：它早就在那儿，人是走到它跟前的）；
    // 只收挡路的带时 = 不闸整个单元，挡人的带各自收回（下面）
    if (this.faces) this.blocked.fill(0);
    else {
      blockedUnits(this.layout, this.people.map((p) => p.walker), this.clearance, this.blocked);
      for (let u = 0; u < this.blocked.length; u++) if (this.wall[u]) this.blocked[u] = 0;
    }
    // 「走 · 站 · 坐」：坐着的人头顶那几台（平台伸进身体圈）不落、已经落下的也收回——两种让路方式都一样，
    // 不按「已经落下的不算」豁免：人坐下时头就在那儿，只收带也收不干净（芯还在）
    this.overSeated.fill(0);
    for (const p of this.people) {
      if (!p.seated) continue;
      for (const u of this.layout.units)
        if (this.overHead(u, p.walker.x, p.walker.y)) {
          this.blocked[u.i] = 1;
          this.overSeated[u.i] = 1;
        }
    }
    // 方台：猫要落脚 / 跳上去的那台会被护住、带收不了，它若会顶到旁边站着的人（台角正对交叉点），空间先不落——
    // 猫等不到会另选（Lab 2-12「等落点成形最多等多久，空间不给就另选」）。圆台没有这一条，旧口径不动
    let pressBlocked = false;
    if (this.layout.bandReach && this.faces) {
      for (const c of this.cats) {
        for (const u of [c.pending, c.climb ? c.climb.unit : null]) {
          if (!u || this.act.degree[u.i] >= COHABIT.WALL_AT) continue;
          if (this.people.some((p) => !p.seated && p.walker.present && unitReaches(this.layout, u, p.walker.x, p.walker.y, PLAN.BODY_R))) {
            this.blocked[u.i] = 1;
            pressBlocked = true;
          }
        }
      }
    }
    const inputs = unitInputs(this.field, this.catchment, this.inputsBuf);
    const peopleIn = Float64Array.from(inputs);
    const catInputs = unitInputs(this.catField, this.catCatchment, this.catInputsBuf);
    for (let u = 0; u < inputs.length; u++) inputs[u] = Math.max(inputs[u], catInputs[u]);
    const thr = this.act.threshold;
    for (const c of this.cats) {
      // catFloor：地面上的猫要跳上去的那台，空间为它落下（与「下一落点先成形」同一条）
      if (c.climb) inputs[c.climb.unit.i] = Math.max(inputs[c.climb.unit.i], thr);
      if (!c.unit) continue;
      // 占用维持展开；下一落点按预备时长加请求（Lab 2-12）
      for (const u of this.supportOf(c)) inputs[u.i] = Math.max(inputs[u.i], thr);
      if (c.pending) inputs[c.pending.i] = Math.max(inputs[c.pending.i], Math.min(thr, c.waited / this.cat.prepare * thr));
      // S2：猫的四邻里人的痕迹最高的那格补满——路铺向人多的地方（痕迹档；「走 · 站 · 坐」走 guide()）
      if (this.goal && this.trigger === 'trace') {
        let best: PlanUnit | null = null;
        let bv = 0.25 * thr;
        for (const nb of this.neighboursOf(c.unit)) {
          const v = peopleIn[nb.i]; // 人的那份
          if (v > bv) {
            bv = v;
            best = nb;
          }
        }
        if (best) inputs[best.i] = Math.max(inputs[best.i], thr);
      }
    }
    this.lastDt = dt;
    if (this.tables) this.tableStep(inputs, thr, dt);
    if (this.goal && this.trigger === 'posture') this.guideStep(inputs, thr);
    const before = Float64Array.from(this.act.degree);
    const gate = (this.clearance !== null && !this.faces) || pressBlocked || this.people.some((p) => p.seated) ? this.blocked : null;
    this.act.update(inputs, this.act.mode === 'follow' ? dt : Infinity, gate);
    if (this.faces) {
      this.holdBands();
      this.requestBands();
      this.advanceBands(dt);
    }
    const planWall = this.faces ? this.bandHard : null;
    // R5：这一步要成墙的单元按读数从高到低逐个试加，加了会困住人的钉回墙线以下
    this.wallScratch.set(this.wall);
    const rising: number[] = [];
    for (let u = 0; u < before.length; u++) {
      if (this.act.degree[u] >= COHABIT.WALL_AT && before[u] < COHABIT.WALL_AT) rising.push(u);
      else if (this.act.degree[u] < COHABIT.WALL_AT) this.wallScratch[u] = 0;
    }
    rising.sort((a, b) => inputs[b] - inputs[a]);
    this.heldR5.fill(0);
    // exitDiff：只看加之前还有路的人（加之前就没路的人——如坐着、面前桌子已落成墙的——这一台加不加都一样，不拿他拦）
    const had = this.exitDiff && rising.length ? this.exitsOf(this.wallScratch, planWall) : null;
    for (const u of rising) {
      this.wallScratch[u] = 1;
      if (!this.exitOk(this.wallScratch, planWall, had)) {
        this.wallScratch[u] = 0;
        this.act.degree[u] = COHABIT.WALL_AT - 1e-3;
        this.heldR5[u] = 1;
      }
    }
    // 猫的脚下不可能被收回（占用钉住），但跟随档下若读数被让位压过——这里再钉一次
    for (const c of this.cats) this.keepSupport(c);
    this.refreshWalls();
  }

  /**
   * 桌子（COHABIT.TABLE）：坐着的人要他座位那台（placeSeats 时定好的 seat.table），一坐下就要、最后一个人起身就放。
   * 一台同时被两件家具的人要着时归先要的那件（上一步已经归谁就还归谁）。被闸住的不要（坐着的人头顶、整个单元让路时
   * 会打到人的——它落不下来）；落不落仍过 R5、仍可被路过的人收带让路（与别的单元同一套空间规则）。
   */
  private tableStep(inputs: Float64Array, thr: number, dt: number): void {
    const prev = Int16Array.from(this.tableBy);
    this.tableBy.fill(-1);
    const users: { u: number; furn: number }[] = [];
    for (const p of this.people) {
      if (!p.seated || p.seat === null) continue;
      const s = this.seats[p.seat];
      if (s.table < 0) continue;
      users.push({ u: s.table, furn: s.furn });
      this.tableSeat += dt;
      if (this.act.degree[s.table] >= COHABIT.WALL_AT && prev[s.table] >= 0 && this.sameTable(prev[s.table], s.furn)) this.tableReady += dt;
    }
    // 先给上一步就要着它的那件家具，再按先后给别的
    users.sort((a, b) => Number(prev[b.u] === b.furn) - Number(prev[a.u] === a.furn));
    for (const { u, furn } of users) {
      if (this.blocked[u]) continue;
      if (this.tableBy[u] >= 0) {
        // 已经归了别的家具：同一种（桌高相同，如二人桌对坐的两把餐椅）就一起用，不同种不给
        if (!this.sameTable(this.tableBy[u], furn)) continue;
      } else this.tableBy[u] = furn;
      inputs[u] = Math.max(inputs[u], thr);
    }
  }

  /** 两件家具能不能共用一张桌子：桌高同一类（tableClass；cohabit-solid tableTopFor 按它定高） */
  private sameTable(a: number, b: number): boolean {
    if (a === b) return true;
    const r = this.furn?.rects;
    return !!r && !!r[a] && !!r[b] && tableClass(r[a].kind) === tableClass(r[b].kind);
  }

  /**
   * 「走 · 站 · 坐」的空间目的（作者 2026-10-07「引导的重心放在猫身上，如何构建空间引导猫向人走去」）：
   *   坐着 = 全力：从最近一只能来的猫（不在潜伏期、没被别的坐着的人引着、没被拿着）脚下沿在场单元一路
   *     找到这个座位前方那台，**只落下一步**（猫到了下一台再落再下一步）——落着的始终只有猫脚下与下一步；
   *   站定 = 部分：停住满 STAND_S 且看着一只猫，朝这个人只给那只猫**一步**（每次站定只给一次；整个单元让路时
   *     落了会打到人的那台不给）；
   *   走着 = 不触发（地面不留痕迹）。
   * 落不落仍过 R5；走不走仍是猫的事（它优先走递过来的那台，见 offeredNext）。
   */
  private lastDt = 0;

  /**
   * 引导引向哪台：retarget 关着 = 座位固定的 meet / side（旧口径）；开着 = 候选里第一台此刻不盖任何坐着的人头顶的
   * （overSeated，stepSpace 每步现算），一台都没有 = −1。HUD 与平面画法的「座位前方那台」也读它。
   */
  guideTarget(seat: Seat, kind: 'meet' | 'side'): number {
    if (!this.retarget) return kind === 'meet' ? seat.meet : seat.side;
    for (const u of kind === 'meet' ? seat.meets : seat.sides) if (!this.overSeated[u]) return u;
    return -1;
  }

  private guideStep(inputs: Float64Array, thr: number): void {
    const S = COHABIT.SEATS;
    const taken = new Set<number>();
    const offer = (u: number) => {
      inputs[u] = Math.max(inputs[u], thr);
    };
    // catFloor 开着时地面上的猫也引（没在准备跳上别的台）：从离它最近、落得下来的那台起铺
    const free = (c: Cat) => !taken.has(c.id) && (!!c.unit || (this.catFloor && !c.climb)) && c.mode !== 'held' && c.latency <= 0;
    const startOf = (c: Cat): number => {
      if (c.unit) return (c.transfer ? c.transfer.to : c.unit).i;
      let best = -1;
      let bd = Infinity;
      for (const u of this.layout.units) {
        if (this.blocked[u.i] || this.unitTaken(u, c)) continue;
        const d = Math.hypot(u.x - c.walker.x, u.y - c.walker.y);
        if (d < bd) {
          bd = d;
          best = u.i;
        }
      }
      return best;
    };
    for (const p of this.people) {
      if (!p.seated || p.seat === null) continue;
      const seat = this.seats[p.seat];
      // 引到哪台（COHABIT.GUIDE）：座位前方 / 座位旁边 / 先到前方那台、看着满 sideAfter 秒再到旁边那台
      const g = this.guide;
      const front = this.guideTarget(seat, 'meet');
      const near = front >= 0 && this.cats.find((c) => c.unit && c.unit.i === front && p.watching === c.id);
      // 满了 sideAfter 就一直引向座位旁边那台（直到起身），否则猫一挪开又被引回座位前方那台、来回打转
      p.meetHeld = near || p.meetHeld >= g.sideAfter ? p.meetHeld + this.lastDt : 0;
      const meet = g.target === 'side' || (g.target === 'meetThenSide' && p.meetHeld >= g.sideAfter) ? this.guideTarget(seat, 'side') : front;
      if (meet < 0) continue; // retarget：前方 / 旁边一台都落不下来——这次不引，不占着猫
      let best: { c: Cat; path: number[] } | null = null;
      for (const c of this.cats) {
        if (!free(c)) continue;
        // 绕开被闸住的单元（坐着的人头顶、整个单元让路时会打到人的）——落不下来的路不铺
        const from = startOf(c);
        if (from < 0) continue;
        const path = this.unitPath(from, meet, this.blocked);
        if (path && (!best || path.length < best.path.length)) best = { c, path };
      }
      if (!best) continue;
      taken.add(best.c.id);
      // whole 关：每次只落下一步；whole 开：从猫脚下到目标一路都落（被猫一台一台走过去）。地面上的猫：第一步 = 它要跳上去的那台
      const first = best.c.unit ? 1 : 0;
      if (best.path.length > first) for (let k = first; k < (this.guide.whole ? best.path.length : first + 1); k++) offer(best.path[k]);
      this.guides.push({ kind: 'sit', person: p.id, cat: best.c.id, path: best.path });
    }
    for (const p of this.people) {
      if (p.seated) continue;
      if (p.offer) {
        const c = this.cats.find((k) => k.id === p.offer!.cat);
        // 猫挪走了（到了这一步或去了别处）、被坐着的人引走了：这一步就收回，这次站定不再给
        if (!c || !c.unit || c.unit.i !== p.offer.from || taken.has(c.id)) {
          p.offer = null;
          continue;
        }
        taken.add(c.id);
        offer(p.offer.unit);
        this.guides.push({ kind: 'stand', person: p.id, cat: c.id, path: [p.offer.from, p.offer.unit] });
        continue;
      }
      if (p.offered || p.watchFor < S.STAND_S || p.watching === null) continue;
      const c = this.cats.find((k) => k.id === p.watching);
      if (!c || !c.unit || !free(c) || c.transfer || c.pending) continue;
      const w = p.walker;
      let pick: PlanUnit | null = null;
      let pd = Math.hypot(c.unit!.x - w.x, c.unit!.y - w.y) - 1e-6;
      for (const nb of this.neighboursOf(c.unit!)) {
        if (this.blocked[nb.i]) continue;
        const d = Math.hypot(nb.x - w.x, nb.y - w.y);
        if (d < pd) {
          pd = d;
          pick = nb;
        }
      }
      if (!pick) continue; // 猫已经在离他最近的那台上：没有可给的一步
      p.offered = true;
      p.offer = { cat: c.id, from: c.unit!.i, unit: pick.i };
      taken.add(c.id);
      offer(pick.i);
      this.guides.push({ kind: 'stand', person: p.id, cat: c.id, path: [c.unit!.i, pick.i] });
    }
  }

  // ── 四类事件记账（R4：只按结果） ──────────────────────────────────────────

  private account(dt: number): void {
    this.links = [];
    const K = COHABIT;
    for (const p of this.people) {
      const w = p.walker;
      if (!w.present) continue;
      for (const c of this.cats) {
        const key = `${p.id}:${c.id}`;
        let st = this.pairs.get(key);
        if (!st) {
          st = { active: { gaze: false, warmth: false, touch: false, pass: false }, hold: { gaze: 0, warmth: 0, touch: 0, pass: 0 }, share: { hold: 0, active: false } };
          this.pairs.set(key, st);
        }
        // 共用单元：p 坐着、他那张桌子已经落好（这台此刻归他那件家具或同一类的），c 停在这台上
        if (this.sharing(p, c)) {
          st.share.hold += dt;
          if (!st.share.active && st.share.hold >= K.MIN_S.warmth) {
            st.share.active = true;
            this.coUse.count++;
          }
          if (st.share.active) this.coUse.seconds += dt;
        } else {
          st.share.hold = 0;
          st.share.active = false;
        }
        const dx = c.walker.x - w.x;
        const dy = c.walker.y - w.y;
        const d = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const standing = w.state !== 'walk' && !p.moving;
        const mutual =
          d <= K.GAZE_D &&
          Math.abs(wrapAngle(ang - w.gaze)) <= K.GAZE_HALF.person &&
          Math.abs(wrapAngle(ang + Math.PI - c.walker.gaze)) <= K.GAZE_HALF.cat;
        const now: Record<EventKind, boolean> = {
          touch: d < K.BAND.near,
          warmth: d >= K.BAND.near && d < K.BAND.far && standing,
          pass: d < K.BAND.far && !standing && d >= K.BAND.near,
          gaze: mutual,
        };
        for (const kind of ['gaze', 'warmth', 'touch', 'pass'] as const) {
          if (now[kind]) {
            st.hold[kind] += dt;
            const min = kind === 'gaze' ? K.MIN_S.gaze : kind === 'warmth' ? K.MIN_S.warmth : 0;
            if (!st.active[kind] && st.hold[kind] >= min) {
              st.active[kind] = true;
              this.ledger.counts[kind]++;
            }
            if (st.active[kind]) {
              this.ledger.seconds[kind] += dt;
              if (p.seated && kind === 'warmth') this.seatedWarmth += dt;
              else if (p.seated && kind === 'touch') this.seatedTouch += dt;
              this.links.push({ x1: w.x, y1: w.y, x2: c.walker.x, y2: c.walker.y, kind });
            }
          } else {
            st.hold[kind] = 0;
            st.active[kind] = false;
          }
        }
      }
    }
  }

  /** 共用单元的判定（coUse）：这台已落成 p 的桌子，c 停在这台上（走着穿过的不算） */
  sharing(p: Visitor, c: Cat): boolean {
    if (!p.seated || p.seat === null || !c.unit || c.walker.state === 'walk') return false;
    const s = this.seats[p.seat];
    const u = s.table;
    if (u < 0 || c.unit.i !== u) return false;
    return this.tableBy[u] >= 0 && this.sameTable(this.tableBy[u], s.furn) && this.act.degree[u] >= 1 - 1e-9;
  }

  // ── 读数汇总 ──────────────────────────────────────────────────────────────

  summary(): CohabitSummary {
    let far = 0;
    let present = 0;
    let settled = 0;
    let transfers = 0;
    let floor = 0;
    for (const c of this.cats) {
      floor += c.floorTime;
      far += c.farTime;
      present += c.presentTime;
      settled += c.settledTime;
      transfers += c.transfers;
    }
    let detour = 0;
    let straight = 0;
    let seatedTime = 0;
    let seated = 0;
    for (const p of this.people) {
      detour += p.detour;
      straight += p.straight;
      seatedTime += p.seatedTime;
      if (p.seated) seated++;
    }
    let held = 0;
    for (let u = 0; u < this.heldR5.length; u++) held += this.heldR5[u];
    let bandsOpen = 0;
    if (this.faces)
      for (let i = 0; i < this.bandOpen.length; i++) if (this.bandOpen[i] >= 0.5 && this.act.degree[(i / BANDS) | 0] >= COHABIT.WALL_AT) bandsOpen++;
    return {
      t: this.t,
      ledger: { counts: { ...this.ledger.counts }, seconds: { ...this.ledger.seconds } },
      catFarShare: present > 0 ? far / present : 1,
      catFloorShare: present > 0 ? floor / present : 0,
      catSettled: settled,
      catTransfers: transfers,
      detour,
      detourShare: straight + detour > 0 ? detour / (straight + detour) : 0,
      formed: this.act.formed().length,
      walls: this.wall.reduce((a, b) => a + b, 0),
      heldR5: held,
      bandsOpen,
      people: this.people.length,
      cats: this.cats.length,
      seated,
      seatedTime,
      catArrivals: this.catArrivals,
      seatedWarmth: this.seatedWarmth,
      seatedTouch: this.seatedTouch,
      guides: this.guides.length,
      parties: new Set(this.people.map((p) => p.party)).size,
      walkTime: this.walkTime,
      minGap: this.minGap,
      tableSeat: this.tableSeat,
      tableReady: this.tableReady,
      coUseCount: this.coUse.count,
      coUseSeconds: this.coUse.seconds,
    };
  }
}

export interface CohabitSummary {
  t: number;
  ledger: Ledger;
  /** 猫与最近访客 > 1 m 的时间占比（M&T 的参照是 0.78） */
  catFarShare: number;
  /** 猫在地面上的时间占比（空房间档恒 1；catFloor 关着时会动 / 钉死档恒 0） */
  catFloorShare: number;
  /** 猫安稳待着（坐 / 卧 / 靠近到位）的秒数 */
  catSettled: number;
  catTransfers: number;
  /** 访客比直线多走的米数与占比 */
  detour: number;
  detourShare: number;
  formed: number;
  walls: number;
  heldR5: number;
  /** 只收挡路的带：此刻收回着的带（在成了墙的单元上）有几条 */
  bandsOpen: number;
  people: number;
  cats: number;
  /** 「走 · 站 · 坐」：此刻坐着几人 · 累计坐了多少人·秒 · 猫落到正坐着的人座位前方那台几次 · 此刻空间在铺几条路 */
  seated: number;
  seatedTime: number;
  catArrivals: number;
  /** 共温 / 共触秒数里人坐着的那部分（人·猫·秒） */
  seatedWarmth: number;
  seatedTouch: number;
  guides: number;
  /** social：几组人 · 访客走着的人·秒 · 两个站着 / 走着的人身体中心离得最近的那一刻（m；social 关着时恒 ∞） */
  parties: number;
  walkTime: number;
  minGap: number;
  /** 桌子（COHABIT.TABLE）：坐在有桌子可落的座位上的人·秒 · 其中桌子已经落到位的人·秒（tables 关着时恒 0） */
  tableSeat: number;
  tableReady: number;
  /** 共用单元：一台已落成某位坐着的人的桌子、同时有猫停在这台上，逐对记的次数与人·猫·秒（CohabitSim.coUse） */
  coUseCount: number;
  coUseSeconds: number;
}

export interface RunOpts extends CohabitOpts {
  seconds?: number;
  dt?: number;
  people?: number;
  cats?: number;
}

/**
 * social：n 个人怎么分组——GROUP_SHARE 的人结伴（四舍五入），组按两人一组排、凑出单数就让一组变三人，其余单独来
 * （Moussaïd 等 2010：两人一组最多）。返回各组人数，组在前、单人在后。
 */
export function partySizes(n: number, share: number = COHABIT.SOCIAL.GROUP_SHARE): number[] {
  let grouped = Math.min(n, Math.round(n * share));
  if (grouped === 1) grouped = n >= 2 ? 2 : 0;
  const out: number[] = [];
  const pairs = Math.floor(grouped / 2);
  for (let i = 0; i < pairs; i++) out.push(2);
  if (grouped % 2 === 1 && out.length) out[out.length - 1] = 3;
  for (let i = grouped; i < n; i++) out.push(1);
  return out;
}

/** 离线跑一场（线稿 / 对照 / 守门用）：固定步长、带种子逐位可复现 */
export function runCohabit(opts: RunOpts = {}): CohabitSummary {
  const sim = new CohabitSim({ ...opts, opening: false });
  populateCohabit(sim, opts.people ?? 2, opts.cats ?? 1);
  const dt = opts.dt ?? 1 / 30;
  const T = opts.seconds ?? 300;
  for (let t = 0; t < T; t += dt) sim.step(dt);
  return sim.summary();
}

/**
 * 离线对照的起始布置：nP 位访客、nC 只猫放进一台没开场（opening: false）的仿真。
 * runCohabit 与 Lab 2-14 的「正文对照」场景共用这一份（2026-10-25），台架上一场 = 对照里的一个种子。
 */
export function populateCohabit(sim: CohabitSim, nP: number, nC: number): void {
  const half = sim.layout.fieldM / 2;
  if (sim.social) {
    // social：按组放，组与组散开（领头的起点沿一圈均分）
    const sizes = partySizes(nP);
    sizes.forEach((sz, i) => {
      const a = (i / sizes.length) * 2 * Math.PI + 0.3;
      sim.addParty(Math.cos(a) * half * 0.6, Math.sin(a) * half * 0.6, sz);
    });
  } else for (let i = 0; i < nP; i++) {
    const x = ((i % 2) * 2 - 1) * half * 0.6;
    const y = (Math.floor(i / 2) - 0.5) * half * 0.6;
    // 「走 · 站 · 坐」：从最近一个能站的交叉点起步（别把人放进家具里）
    const k = sim.furn ? nearestNode(sim.graph, x, y) : -1;
    if (k >= 0) sim.addPerson(sim.graph.nodes[k].x, sim.graph.nodes[k].y);
    else sim.addPerson(x, y);
  }
  for (let i = 0; i < nC; i++) sim.addCat(sim.layout.units[(i * 5) % sim.layout.units.length]);
}

/**
 * 标准场景（2026-11-08 起 6 人 4 猫，`SCENE`）的猫怎么放：按种子在单元里挑 nC 台，彼此离开 ≥ 2 个格距（挑不出就
 * 放宽到 1 个格距、再不行不限）。populateCohabit 把猫固定放在第 0、5、10… 台——房间上部那一两排——猫一多、
 * 场次一短，读数就带着出发点的偏差（2026-11-08 量过：6 人 2 猫 300 s，固定出发点下新旧家具布置差 25%，随机
 * 出发点下差 13%）。populateCohabit 不动：案例页对照图（cohabit-compare.data.json）按它跑。
 */
export function scatterCats(sim: CohabitSim, nC: number, seed: number): void {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s / 4294967296;
  };
  const units = sim.layout.units.slice();
  for (let i = units.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [units[i], units[j]] = [units[j], units[i]];
  }
  const pitch = sim.layout.pitchM;
  for (const gap of [2 * pitch - 1e-6, pitch - 1e-6, 0]) {
    const picked: PlanUnit[] = [];
    for (const u of units) {
      if (picked.length >= nC) break;
      if (picked.every((q) => Math.hypot(q.x - u.x, q.y - u.y) >= gap)) picked.push(u);
    }
    if (picked.length < nC && gap > 0) continue;
    for (const u of picked) sim.addCat(u);
    return;
  }
}
