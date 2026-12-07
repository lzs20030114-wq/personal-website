/**
 * 案例页的规则图（RuleFigure，2026-11-29 三张，2026-12-07 补到六张并按重写后的正文改字）：单元怎么动作、什么情形下落下。
 *
 * 图是页面里现画的，不是截图：线稿用图版的原图或为这一页另画的格（都不带记号），记号与平面图是矢量
 * （scripts/moments/web.mjs 用 draw.mjs 出，与决定性瞬间图版同一份画法，存在 rule-figures.data.json），
 * 这里是页面上的字：题头、每格的阶段与一句说明、图例、图注，中英两份，用词与正文一致。
 * 图例只列、并且列全这张图里画了的记号；数字与单位之间用不换行空格（\u00a0）。
 *
 * 守门 rule-figures.test.ts：每张的数据与图都在、格数对得上、中英齐全、两侧正文引用同样几张。
 */
import raw from './rule-figures.data.json';

export type Bi = { en: string; zh: string };

export interface RulePanelData {
  /** public/work/letting-agent/rules/<file>.webp */
  file: string;
  w: number;
  h: number;
  /** 画在线稿上的记号（一段 SVG，viewBox 与线稿同大） */
  overlay: string;
  /** 同一刻的平面图（一段 SVG）；空 = 这一行不配平面图 */
  plan: string;
}
export interface RuleRowData {
  pose: 'walk' | 'stand' | 'sit' | 'unit' | 'cat';
  cols: number;
  /** 平面图在页面上多宽（px，出图时按它定线宽与字号） */
  planW: number;
  panels: RulePanelData[];
}
export const RULE_DATA = raw as { icons: Record<string, string>; rows: Record<string, RuleRowData> };

/** 图例里的记号 */
export type LegendKey = 'who' | 'ahead' | 'walked' | 'down' | 'up' | 'spread' | 'notch' | 'body' | 'near' | 'gaze' | 'cand' | 'moved' | 'held' | 'clock' | 'step' | 'ring' | 'dist';

export interface RuleFigureDef {
  /** 图版里的行号（rule-figures.data.json 的键） */
  row: string;
  /** 人的状态 */
  state: Bi;
  /** 这一行的情形 */
  title: Bi;
  /** 单元把它理解成什么（只讲动作的图没有） */
  judge?: Bi;
  /** 每格：阶段 + 一句说明 */
  panels: { stage: Bi; cap: Bi }[];
  legend: LegendKey[];
  caption: Bi;
}

const SENSE: Bi = { zh: '感知', en: 'Sensing' };
const ACT: Bi = { zh: '干预', en: 'Intervention' };
const EFFECT: Bi = { zh: '作用', en: 'Effect' };

export const RULE_FIGURES: Record<string, RuleFigureDef> = {
  actions: {
    row: '01',
    state: { zh: '单元', en: 'Unit' },
    title: { zh: '落下、成形与收回', en: 'Coming down, forming and retracting' },
    panels: [
      { stage: { zh: '收起', en: 'Held' }, cap: { zh: '收在天花板下', en: 'Beneath the ceiling' } },
      { stage: { zh: '落下', en: 'Coming down' }, cap: { zh: '吊杆放长，单元降到所需的高度', en: 'The suspension rod extends and lowers the unit to the required height' } },
      { stage: { zh: '成形', en: 'Forming' }, cap: { zh: '布带折成方形布台', en: 'The bands fold into a square platform' } },
      { stage: { zh: '收回', en: 'Retracting' }, cap: { zh: '布带松开，单元回到天花板下', en: 'The bands release and the unit returns beneath the ceiling' } },
    ],
    legend: ['down', 'up', 'spread'],
    caption: {
      zh: '一台单元从收起到成形、再收回的四个时刻。',
      en: 'Four moments of one unit, from held beneath the ceiling to formed and back.',
    },
  },
  walk: {
    row: '03',
    state: { zh: '访客行走', en: 'Walking' },
    title: { zh: '路线经过落下的单元', en: 'The route crosses lowered units' },
    judge: { zh: '路过', en: 'passing by' },
    panels: [
      { stage: SENSE, cap: { zh: '前方路线上有落下的单元', en: 'Lowered units lie on the route ahead' } },
      { stage: ACT, cap: { zh: '只收起挡路的几条布带，包括离人 0.37\u00a0m 以内的', en: 'Only the bands in the way are drawn up, including those within 0.37\u00a0m of the person' } },
      { stage: EFFECT, cap: { zh: '人通过以后，布带再放下', en: 'The bands come down again once the person has passed' } },
    ],
    legend: ['who', 'ahead', 'walked', 'up', 'down', 'notch', 'body', 'near'],
    caption: {
      zh: '访客经过时的避让。每格上面是线稿，下面是同一时刻的平面图，灰色方块是落下的单元。',
      en: 'Giving way to a passing visitor. Each cell shows a line drawing with the plan of the same moment below. Grey squares are lowered units.',
    },
  },
  stand: {
    row: '05',
    state: { zh: '访客站立', en: 'Standing' },
    title: { zh: '看着单元上一只没有移动的猫', en: 'Looking at a stationary cat on a unit' },
    judge: { zh: '站立注视', en: 'standing and watching' },
    panels: [
      { stage: SENSE, cap: { zh: '注视满 3 秒', en: 'The visitor has looked at the cat for 3 seconds' } },
      { stage: ACT, cap: { zh: '与猫相邻、离访客更近的一台落下', en: 'The unit next to the cat and nearer to the visitor comes down' } },
      { stage: EFFECT, cap: { zh: '猫移过去，原来的一台收回', en: 'The cat moves over, and the unit it left retracts' } },
    ],
    legend: ['who', 'gaze', 'clock', 'cand', 'moved', 'held', 'down', 'up', 'walked', 'body'],
    caption: {
      zh: '访客站立注视时，单元多落下一台。',
      en: 'One more unit comes down when a visitor stands and watches a cat.',
    },
  },
  table: {
    row: '06',
    state: { zh: '访客坐下', en: 'Sitting down' },
    title: { zh: '坐到一把餐椅上', en: 'On a dining chair' },
    panels: [
      { stage: SENSE, cap: { zh: '访客坐下', en: 'The visitor sits down' } },
      { stage: ACT, cap: { zh: '面前的单元落下', en: 'The unit in front of them comes down' } },
      { stage: EFFECT, cap: { zh: '台面停在 0.74\u00a0m，用作餐桌', en: 'Its surface stops at 0.74\u00a0m and is used as a dining table' } },
    ],
    legend: ['who', 'moved', 'held', 'down', 'body'],
    caption: {
      zh: '访客坐到餐椅上时，面前的单元落下作餐桌。',
      en: 'A unit comes down as a dining table when a visitor sits on a dining chair.',
    },
  },
  sit: {
    row: '08',
    state: { zh: '访客坐着', en: 'Seated' },
    title: { zh: '座位前方的单元上还没有猫', en: 'No cat yet on the unit in front of the seat' },
    judge: { zh: '落座', en: 'taking a seat' },
    panels: [
      { stage: SENSE, cap: { zh: '访客坐着，猫在地面上', en: 'The visitor is seated and the cat is on the floor' } },
      { stage: ACT, cap: { zh: '先落下猫身边的一台', en: 'The unit beside the cat comes down first' } },
      { stage: EFFECT, cap: { zh: '猫踏上以后，下一台落下', en: 'Once the cat steps on, the next unit comes down' } },
      { stage: { zh: '相遇', en: 'Encounter' }, cap: { zh: '猫停在座位前方的两层台上，距访客 1.2\u00a0m，路上的单元收回', en: 'The cat stops on the two-level unit in front of the seat, 1.2\u00a0m from the visitor. The units along the way retract' } },
    ],
    legend: ['who', 'step', 'ahead', 'cand', 'moved', 'held', 'down', 'up', 'body', 'dist', 'ring'],
    caption: {
      zh: '访客落座后的引导，从猫身边的一台开始，到相遇为止。',
      en: 'Guidance after a visitor sits down, from the unit beside the cat to the encounter.',
    },
  },
  move: {
    row: '02',
    state: { zh: '猫在单元上', en: 'Cat on a unit' },
    title: { zh: '有了新的目标位置', en: 'A new destination' },
    judge: { zh: '换位', en: 'change of place' },
    panels: [
      { stage: SENSE, cap: { zh: '猫要去相邻的一台', en: 'The cat is heading for the next unit' } },
      { stage: ACT, cap: { zh: '那一台先落下', en: 'That unit comes down first' } },
      { stage: EFFECT, cap: { zh: '猫过去以后，原来的一台收回', en: 'The previous unit retracts once the cat has crossed' } },
    ],
    legend: ['who', 'ahead', 'walked', 'moved', 'held', 'down', 'up'],
    caption: {
      zh: '猫换位置时，目标位置上的单元先落下。',
      en: 'When a cat changes place, the unit at its destination comes down first.',
    },
  },
};

export const RULE_LEGEND: Record<LegendKey, Bi> = {
  who: { zh: '这一步涉及的人或猫', en: 'person or cat concerned at this step' },
  ahead: { zh: '将要去', en: 'about to go' },
  walked: { zh: '已走过', en: 'already moved' },
  down: { zh: '落下', en: 'coming down' },
  up: { zh: '收起或收回', en: 'drawn up or retracting' },
  spread: { zh: '折成台面', en: 'folding into a platform' },
  notch: { zh: '收起的布带', en: 'bands drawn up' },
  body: { zh: '身体占的位置', en: 'space the body takes' },
  near: { zh: '距访客 0.37\u00a0m', en: '0.37\u00a0m from the visitor' },
  gaze: { zh: '视线', en: 'line of sight' },
  cand: { zh: '可以落下的单元', en: 'unit that may come down' },
  moved: { zh: '这一步涉及的单元', en: 'unit concerned at this step' },
  held: { zh: '收在天花板下的单元', en: 'unit held beneath the ceiling' },
  clock: { zh: '时长', en: 'duration' },
  step: { zh: '引导的第几步', en: 'step of the guidance' },
  ring: { zh: '距座位 1.0 与 1.5\u00a0m', en: '1.0 and 1.5\u00a0m from the seat' },
  dist: { zh: '人与猫的距离', en: 'distance between person and cat' },
};

export const RULE_LABELS = {
  judge: { zh: '理解为', en: 'Interpreted as' } as Bi,
};

export function ruleImg(file: string): string {
  return `/work/letting-agent/rules/${file}.webp`;
}
