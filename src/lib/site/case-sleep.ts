import RAW from './case-sleep.data.json';

/**
 * 项目三案例页的图用的数与字（2026-12-02）。两部分：
 * ① 问卷汇总（对象是谁、控制类功能的差值）；② 床的方案（唤醒时序、一天里各硬件的分工、三个参照人体），
 *    照 2607 仓库 2026-12-01 的《时序总表》v0.2、《硬件范围与需求》v1.2、《折线位置表》抄录，不另取数。
 *
 * 数 = case-sleep.data.json，由 scripts/sleep-survey/aggregate.py 从两份问卷答卷算出，只含汇总
 * （答卷在 2607 仓库，带逐人信息，不进本仓库）。这里只放图上的字：中英两份，照问卷题项原文缩写，
 * 不另起名字。口径：起床困难组 = 题 19【睡后】勾选「起床困难」；功能评分只有 B 卷有（1–5 分）。
 */

export type Lang = 'en' | 'zh';
type Bi = { en: string; zh: string };

type Gap = { key: string; wake: number; rest: number; delta: number };
type Data = {
  n: { a: number; b: number; all: number; wake: number; wakeB: number; restB: number };
  bedtime: { key: string; all: number; wake: number }[];
  compare: { key: string; all: number; wake: number }[];
  signs: { key: string; pct: number }[];
  causes: { key: string; pct: number }[];
  gaps: Gap[];
  gapBase: { wake: number; rest: number };
  keep: { key: string; pct: number }[];
};
export const SLEEP = RAW as Data;

/** 上床时间五档（题 13）。时间写法两种语言相同，只有两端要译。 */
export const BED_LABEL: Record<string, Bi> = {
  '21:00前': { en: 'before 21:00', zh: '21:00 前' },
  '21:00–22:30': { en: '21:00–22:30', zh: '21:00–22:30' },
  '22:30–0:00': { en: '22:30–0:00', zh: '22:30–0:00' },
  '0:00–1:30': { en: '0:00–1:30', zh: '0:00–1:30' },
  '1:30以后': { en: 'after 1:30', zh: '1:30 以后' },
};

/** 差值图上写出名字的四项（题号_第几项），其余六十项只画点。前两项用项目色。 */
export const GAP_NOTED: { key: string; marked: boolean; label: Bi }[] = [
  {
    key: 'q66_4',
    marked: true,
    label: {
      en: 'I can choose whether dream records are used in the sleep analysis',
      zh: '可以选择梦境记录是否参与睡眠分析',
    },
  },
  {
    key: 'q69_2',
    marked: true,
    label: {
      en: 'Before changing a setting, the system gives its reason and lets me accept, modify or undo',
      zh: '调整设置前说明原因，由我选择接受、修改或撤销',
    },
  },
  {
    key: 'q60_1',
    marked: false,
    label: { en: 'Suggestions for getting ready for bed', zh: '生成睡前准备建议' },
  },
  {
    key: 'q63_1',
    marked: false,
    label: { en: 'Watching over a child who sleeps in a separate room', zh: '孩子分房睡时的守护' },
  },
];

export const gapOf = (key: string): Gap => {
  const g = SLEEP.gaps.find((x) => x.key === key);
  if (!g) throw new Error(`case-sleep: 没有 ${key} 这一项`);
  return g;
};

/** 图的题头、图例与无障碍说明。 */
export const SLEEP_COPY = {
  field: {
    en: {
      title: 'Who lists difficulty getting up',
      sub: `one square per response · filled = difficulty getting up · ${SLEEP.n.wake} of ${SLEEP.n.all}`,
      aria: `${SLEEP.n.all} survey responses arranged by bedtime; the ${SLEEP.n.wake} who list difficulty getting up are filled in.`,
      of: 'of',
    },
    zh: {
      title: '谁把起床困难列为主要问题',
      sub: `一格一份答卷 · 涂实 = 起床困难 · ${SLEEP.n.all} 人里 ${SLEEP.n.wake} 人`,
      aria: `${SLEEP.n.all} 份答卷按上床时间排开，把起床困难列为睡后主要问题的 ${SLEEP.n.wake} 人涂实。`,
      of: '/',
    },
  },
  gap: {
    en: {
      title: 'Where this group differs from everyone else',
      sub: `64 rated functions · group mean minus the rest · n = ${SLEEP.n.wakeB} vs ${SLEEP.n.restB}`,
      base: 'average over all 64',
      axis: 'difference on a 1–5 scale',
      cols: ['this group', 'the rest', 'difference'],
      aria: 'Each dot is one of 64 rated functions, placed by how much higher the difficulty-getting-up group rated it than the other respondents',
    },
    zh: {
      title: '这一组和其余人差在哪',
      sub: `64 项功能评分 · 本组均值减其余人均值 · n = ${SLEEP.n.wakeB} 对 ${SLEEP.n.restB}`,
      base: '64 项平均',
      axis: '1–5 分量表上的差值',
      cols: ['本组', '其余', '差值'],
      aria: '每个点是 64 项功能里的一项，位置是起床困难组比其余答卷人高出的分数',
    },
  },
} as const;

/* ───────────────────────── 床的方案 ───────────────────────── */

/**
 * 早上的唤醒过程（主图）。时间以「到点」为 0，单位分钟。
 * 抄录的数：窗口 30 分钟；床头灯渐亮曲线上的四个点（开灯后 5 / 15 / 24 / 30 分钟）；峰值 250–300 lux。
 * 示意的数（图注里写明）：体动出现的时刻、按推迟的时刻、离床的时刻、弱振动的间隔；赖床余地取四档里的 10 分钟。
 * 赖床最晚到「按下的时刻 + 余地」和「到点 + 余地」中较早的一个，这里按下在到点之后，所以是到点 + 余地。
 */
export const WAKE = {
  window: 30,
  /** 开灯后的分钟数 → lux */
  ramp: [
    { min: 0, lux: 0 },
    { min: 5, lux: 1 },
    { min: 15, lux: 13 },
    { min: 24, lux: 78 },
    { min: 30, lux: 250 },
  ],
  peak: '250–300',
  stirAt: -4,
  snoozeAt: 3,
  margin: 10,
  leaveAt: 13,
  pulseEvery: 3,
} as const;

/** 主图上的字。行 = 四种手段；上方 = 六个时刻；下方 = 四段。 */
export const WAKE_COPY = {
  en: {
    aria:
      'Timeline of the wake-up sequence: the headboard light ramps up over 30 minutes with weak vibration; on body movement a melody and one movement of the bed join; at the set time a fallback tone and strong vibration join if the person is still asleep; after the snooze margin runs out everything starts once more; leaving the bed ends it.',
    rows: ['headboard light', 'haptic layer', 'speaker', 'bed movement'],
    events: ['window opens', 'body movement', 'set time', 'snooze pressed', 'margin used up', 'out of bed'],
    phases: ['weak stimulus', 'active wake', 'snooze', 'again'],
    unit: 'min',
    lux: 'lux',
    ends: ['window opens', 'out of bed'],
  },
  zh: {
    aria:
      '唤醒过程的时间线：床头灯在 30 分钟里渐亮，弱振动间歇给出；出现体动后旋律音和一次床体动作加入；到点仍未醒时保底音和强振动加入；赖床的余地用完再启动一次；离床结束。',
    rows: ['床头灯', '触觉层', '扬声器', '床体动作'],
    events: ['窗口开始', '体动', '到点', '按推迟', '余地用完', '离床'],
    phases: ['弱刺激', '主动唤醒', '赖床', '再启动'],
    unit: '分钟',
    lux: 'lux',
    ends: ['窗口开始', '离床'],
  },
} as const;

/**
 * 一天里各硬件什么时候工作（《时序总表》v0.2 第二节）。1 = 工作，c = 条件满足时才做，0 = 不工作。
 * 列 = 十一个时段，行 = 七件硬件。「背板」在靠坐时算工作（停在用户调的位置）；「操作件」算的是这一段里有没有可用的操作。
 */
export const DAY_COLS: { key: string; group: 0 | 1 | 2 | 3; en: string[]; zh: string[] }[] = [
  { key: 'day', group: 0, en: ['day'], zh: ['白天'] },
  { key: 'sit', group: 1, en: ['sitting', 'up'], zh: ['靠坐'] },
  { key: 'wind', group: 1, en: ['winding', 'down'], zh: ['收束'] },
  { key: 'onset', group: 1, en: ['sleep', 'onset'], zh: ['入睡'] },
  { key: 'asleep', group: 2, en: ['asleep'], zh: ['睡中'] },
  { key: 'up', group: 2, en: ['up at', 'night'], zh: ['起夜'] },
  { key: 'weak', group: 3, en: ['weak', 'stimulus'], zh: ['弱刺激'] },
  { key: 'active', group: 3, en: ['active', 'wake'], zh: ['主动唤醒'] },
  { key: 'snooze', group: 3, en: ['snooze'], zh: ['赖床'] },
  { key: 'again', group: 3, en: ['again'], zh: ['再启动'] },
  { key: 'leave', group: 3, en: ['out of', 'bed'], zh: ['离床'] },
];
export const DAY_GROUPS: Bi[] = [
  { en: '', zh: '' },
  { en: 'before sleep', zh: '睡前' },
  { en: 'night', zh: '夜里' },
  { en: 'morning', zh: '早上' },
];
type Cell = 0 | 1 | 'c';
export const DAY_ROWS: { key: string; label: Bi; cells: Cell[] }[] = [
  { key: 'sensor', label: { en: 'sensor strip', zh: '传感条' }, cells: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { key: 'back', label: { en: 'backrest and legs', zh: '背板与腿部' }, cells: [0, 1, 1, 'c', 0, 0, 0, 1, 0, 1, 0] },
  { key: 'light', label: { en: 'headboard light', zh: '床头灯' }, cells: [0, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0] },
  { key: 'floor', label: { en: 'under-bed light', zh: '起夜光' }, cells: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
  { key: 'haptic', label: { en: 'haptic layer', zh: '触觉层' }, cells: [0, 0, 0, 0, 0, 0, 1, 'c', 0, 1, 0] },
  { key: 'speaker', label: { en: 'speaker', zh: '扬声器' }, cells: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0] },
  { key: 'controls', label: { en: 'bedside controls', zh: '实体操作件' }, cells: [0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0] },
];

/**
 * 三个参照人体仰卧、髋关节沿床长对齐时，各点距床头端的毫米数（《折线位置表》第一节）。
 * 身高范围取自 GB/T 10000-2023（下端女 P5，上端男 P95）；髋关节高取 0.51 × 身高是原表写明的外推。
 */
export const BODY_STATURES = [1499, 1668, 1837] as const;
export const BODY_BED = { length: 2000, hip: 935 } as const;
export const BODY_POINTS: { key: string; label: Bi; at: [number, number, number]; spread: number; noted?: boolean }[] = [
  { key: 'top', label: { en: 'head top', zh: '头顶' }, at: [212, 130, 48], spread: 164 },
  { key: 'eye', label: { en: 'eye', zh: '眼位' }, at: [347, 270, 193], spread: 153 },
  { key: 'neck', label: { en: 'cervicale', zh: '颈椎点' }, at: [432, 362, 292], spread: 140, noted: true },
  { key: 'shoulder', label: { en: 'shoulder', zh: '肩' }, at: [494, 428, 361], spread: 133, noted: true },
  { key: 'hip', label: { en: 'hip', zh: '髋' }, at: [935, 935, 935], spread: 0 },
  { key: 'knee', label: { en: 'knee', zh: '膝' }, at: [1305, 1334, 1363], spread: 58, noted: true },
  { key: 'ankle', label: { en: 'ankle', zh: '踝' }, at: [1641, 1721, 1801], spread: 159 },
  { key: 'sole', label: { en: 'sole', zh: '足底' }, at: [1700, 1786, 1872], spread: 172 },
];
/**
 * 两端的人相差多少毫米：原表第二节「两端相差」一列。位置是取整后的数，
 * 直接相减会和这一列差 1（眼位、踝），以原表为准。
 */
export const bodySpread = (key: string): number => {
  const p = BODY_POINTS.find((x) => x.key === key);
  if (!p) throw new Error(`case-sleep: 没有 ${key} 这个点`);
  return p.spread;
};

export const BED_COPY = {
  day: {
    en: {
      title: 'Which part works when',
      sub: 'filled = working · outlined = only if a condition is met',
      aria: 'Grid of seven hardware parts against eleven segments of the day; almost nothing works while the person is asleep, most parts work in the morning',
    },
    zh: {
      title: '一天里哪一件在工作',
      sub: '涂实 = 工作 · 空心 = 条件满足时才做',
      aria: '七件硬件对十一个时段的方格图。人睡着时几乎都不工作，早上大多在工作',
    },
  },
  body: {
    en: {
      title: 'Three reference bodies, hips aligned',
      sub: 'supine · distance from the head end of a 2000 mm mattress · mm',
      stature: 'stature',
      spread: 'difference between the two ends',
      aria: 'Three reference bodies of stature 1499, 1668 and 1837 mm lying with hip joints aligned; shoulders differ by 133 mm, cervicale by 140 mm, knees by 58 mm',
    },
    zh: {
      title: '三个参照人体，髋关节对齐',
      sub: '仰卧 · 各点距床头端 · 床垫长 2000 mm · 单位 mm',
      stature: '身高',
      spread: '两端的人相差',
      aria: '身高 1499、1668、1837 mm 的三个参照人体仰卧、髋关节对齐。肩相差 133 mm，颈椎点 140 mm，膝 58 mm',
    },
  },
} as const;
