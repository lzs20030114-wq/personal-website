/**
 * 案例页「方法」节的规则图（RuleFigure，2026-11-29）：什么规则让单元动作，按人的状态各一张（行走 · 站着 · 坐着）。
 *
 * 图是页面里现画的，不是截图：线稿用图版的原图（不带记号），记号与平面图是矢量
 * （scripts/moments/web.mjs 用 draw.mjs 出，与决定性瞬间图版同一份画法，存在 rule-figures.data.json），
 * 这里是页面上的字：题头、每格的阶段与一句说明、图例、图注，中英两份。
 * 「30 分钟」的次数取自 scripts/cohabit/io-audit.mjs（2-15 的配置，八个种子各 1800 s，2026-11-28 重跑）。
 *
 * 守门 rule-figures.test.ts：三张的数据与图都在、格数对得上、中英齐全、两侧正文引用同样几张。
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
  /** 同一刻的平面图（一段 SVG） */
  plan: string;
}
export interface RuleRowData {
  pose: 'walk' | 'stand' | 'sit';
  cols: number;
  /** 平面图在页面上多宽（px，出图时按它定线宽与字号） */
  planW: number;
  panels: RulePanelData[];
}
export const RULE_DATA = raw as { icons: Record<string, string>; rows: Record<string, RuleRowData> };

/** 图例里的记号 */
export type LegendKey = 'ahead' | 'walked' | 'down' | 'up' | 'body' | 'gaze' | 'cand' | 'moved' | 'clock' | 'step' | 'ring' | 'dist';

export interface RuleFigureDef {
  /** 图版里的行号（rule-figures.data.json 的键） */
  row: string;
  /** 人的状态 */
  state: Bi;
  /** 这一行的情形 */
  title: Bi;
  /** 单元把它理解成什么 */
  judge: Bi;
  /** 标准场景 30 分钟里落几次台 */
  count: Bi;
  /** 每格：阶段 + 一句说明 */
  panels: { stage: Bi; cap: Bi }[];
  legend: LegendKey[];
  caption: Bi;
}

const SENSE: Bi = { zh: '感知', en: 'Sense' };
const ACT: Bi = { zh: '干预', en: 'Act' };
const EFFECT: Bi = { zh: '作用', en: 'Effect' };

export const RULE_FIGURES: Record<string, RuleFigureDef> = {
  walk: {
    row: '03',
    state: { zh: '人在行走', en: 'Walking' },
    title: { zh: '路线经过落着的单元', en: 'The route passes units that are down' },
    judge: { zh: '路过', en: 'passing by' },
    count: { zh: '落台 0 次', en: 'no unit lowered' },
    panels: [
      { stage: SENSE, cap: { zh: '路线上有落着的台', en: 'Units that are down lie on the route' } },
      { stage: ACT, cap: { zh: '只收挡路的带：离人 0.37 m 以内的，和前方路线上的', en: 'Only the bands in the way retract: those within 0.37 m of the person and those on the route ahead' } },
      { stage: EFFECT, cap: { zh: '人通过，带落回', en: 'The person passes and the bands come back down' } },
    ],
    legend: ['ahead', 'walked', 'up', 'down', 'body'],
    caption: {
      zh: '人在行走。单元不为路过的人落台，只收回挡路的带，人过去后带落回。每格上面是线稿，下面是同一刻的平面，灰块是落着的台。',
      en: 'A person walking. No unit comes down for someone passing by; only the bands in the way retract, and they return once the person has passed. Each cell has the line drawing above and the plan of the same moment below; grey squares are units that are down.',
    },
  },
  stand: {
    row: '05',
    state: { zh: '人站着', en: 'Standing' },
    title: { zh: '注视台上的一只猫', en: 'Looking at a cat on a unit' },
    judge: { zh: '站立注视', en: 'standing and watching' },
    count: { zh: '落台 0.3 次', en: '0.3 units lowered' },
    panels: [
      { stage: SENSE, cap: { zh: '注视满 3 秒', en: 'The gaze has held for 3 seconds' } },
      { stage: ACT, cap: { zh: '猫相邻的台里，朝他落一台', en: 'One of the units next to the cat comes down, on the side toward the person' } },
      { stage: EFFECT, cap: { zh: '猫多一个更近的落脚处，移过去后原来那台收回', en: 'The cat has a closer place to stand; once it moves, the unit it left retracts' } },
    ],
    legend: ['gaze', 'clock', 'cand', 'moved', 'down', 'up', 'walked'],
    caption: {
      zh: '人站着，注视台上的一只猫。满 3 秒，单元在猫相邻的台里朝这个人落一台。去不去由猫决定。标准场景里人多数时间坐着，这条规则很少触发。',
      en: 'A person standing, looking at a cat on a unit. After 3 seconds one of the units next to the cat comes down on the side toward that person. Whether it goes is up to the cat. People in the standard scene sit most of the time, so this rule rarely fires.',
    },
  },
  sit: {
    row: '08',
    state: { zh: '人坐着', en: 'Seated' },
    title: { zh: '猫还没到他面前', en: 'The cat is not yet in front of them' },
    judge: { zh: '落座，猫未到', en: 'seated, cat not there yet' },
    count: { zh: '路上的一步 260 次 · 座位前方那台 33 次', en: 'a step on the way 260 times · the unit in front of the seat 33 times' },
    panels: [
      { stage: SENSE, cap: { zh: '人坐着，猫在地上', en: 'The person is seated, the cat is on the floor' } },
      { stage: ACT, cap: { zh: '只落猫的下一步', en: 'Only the cat’s next step comes down' } },
      { stage: EFFECT, cap: { zh: '猫踏上一步，再落下一步', en: 'The cat steps on and the next step comes down' } },
      { stage: { zh: '相遇', en: 'Meeting' }, cap: { zh: '猫到他面前那台，待在有顶的那一层下面，相距 1.2 m，路上的台收回', en: 'The cat is on the unit in front of the person, under its roofed level, 1.2 m away; the units on the way retract' } },
    ],
    legend: ['step', 'cand', 'moved', 'down', 'up', 'ahead', 'dist', 'ring'],
    caption: {
      zh: '人坐着，猫还没到他面前。单元在猫与座位前方那台之间取一串相邻的台，只落猫的下一步，猫踏上后再落下一步，身后那台收回，直到猫到座位前方那台，人猫相距 1.0–1.5 m。每一步走不走由猫决定。',
      en: 'A person seated, with the cat not yet in front of them. Between the cat and the unit in front of the seat the room takes a chain of neighbouring units and lowers only the cat’s next step; when the cat steps on, the next one comes down and the one behind retracts, until the cat is on the unit in front of the seat, 1.0–1.5 m from the person. Each step is the cat’s to take or not.',
    },
  },
};

export const RULE_LEGEND: Record<LegendKey, Bi> = {
  ahead: { zh: '将要去', en: 'about to go' },
  walked: { zh: '已走过', en: 'already moved' },
  down: { zh: '落下', en: 'coming down' },
  up: { zh: '收回', en: 'retracting' },
  body: { zh: '身体占的地方', en: 'space the body takes' },
  gaze: { zh: '视线', en: 'gaze' },
  cand: { zh: '可以落的台', en: 'unit that may come down' },
  moved: { zh: '这一步调动的台', en: 'unit moved at this step' },
  clock: { zh: '时长', en: 'duration' },
  step: { zh: '引猫的第几步', en: 'step laid for the cat' },
  ring: { zh: '距座位 1.0 与 1.5 m', en: '1.0 and 1.5 m from the seat' },
  dist: { zh: '人猫的距离', en: 'distance between person and cat' },
};

export const RULE_LABELS = {
  judge: { zh: '理解', en: 'Read as' } as Bi,
  count: { zh: '30 分钟', en: '30 min' } as Bi,
};

export function ruleImg(file: string): string {
  return `/work/letting-agent/rules/${file}.webp`;
}
