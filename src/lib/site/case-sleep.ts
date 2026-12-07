import RAW from './case-sleep.data.json';

/**
 * 项目三案例页的图用的数与字。两部分：
 * ① 问卷汇总（64 项功能的评分差）；② 床的方案（床的侧面、从设定到离床的十格、唤醒顺序、九件硬件、三个参照人体、App 两屏），
 *    数照 2607 仓库 2026-12-01 的《时序总表》v0.2、《硬件范围与需求》v1.2、《折线位置表》抄录，不另取数。
 * 2026-12-07 随正文重写一起重画：规则与用词照正文（起床时间、推迟时间、保底铃声、床体动作……），图里的钟点全是举例，
 * 十格、唤醒顺序和 App 的记录用同一个晚上。
 *
 * 数 = case-sleep.data.json，由 scripts/sleep-survey/aggregate.py 从两份问卷答卷算出，只含汇总
 * （答卷在 2607 仓库，带逐人信息，不进本仓库）。题项的名字照问卷原文缩写，不另起名字。
 * 口径：起床困难组 = 题 19【睡后】勾选「起床困难」；功能评分只有 B 卷有（1–5 分）。
 */

export type Lang = 'en' | 'zh';
type Bi = { en: string; zh: string };

type Gap = { key: string; wake: number; rest: number; delta: number };
type Data = {
  n: { a: number; b: number; all: number; wake: number; wakeB: number; restB: number };
  bedtime: { key: string; all: number; wake: number }[];
  compare: { key: string; all: number; wake: number }[];
  signs: { key: string; pct: number }[];
  /** 起床困难组的构成：不到 30 岁、学生、夜里一个人睡的占比，独居的人数。问卷没有问是否租房。 */
  who: { under30: number; student: number; sleepAlone: number; liveAlone: number };
  causes: { key: string; pct: number }[];
  gaps: Gap[];
  gapBase: { wake: number; rest: number };
  keep: { key: string; pct: number }[];
};
export const SLEEP = RAW as Data;

/** 评分差图上写出名字的两项：高出最多的两项，都与控制有关。其余六十二项只画点。 */
export const GAP_NOTED: { key: string; label: Bi }[] = [
  {
    key: 'q66_4',
    label: { en: 'Choosing whether dream records are used in the sleep analysis', zh: '可以选择梦境记录是否参与睡眠分析' },
  },
  {
    key: 'q69_2',
    label: { en: 'Reason stated before an adjustment, which can be accepted, modified or undone', zh: '系统调整前说明原因，由本人接受、修改或撤销' },
  },
];

export const gapOf = (key: string): Gap => {
  const g = SLEEP.gaps.find((x) => x.key === key);
  if (!g) throw new Error(`case-sleep: 没有 ${key} 这一项`);
  return g;
};

/* ───────────────────────── 床的方案 ───────────────────────── */

/**
 * 床的侧立面用的尺寸，毫米，y 从地面往上。床垫长 / 厚、床面高、床头顶高、床头灯上下沿取自 2607 白模的
 * `bed_whitebox/params.py`（那里的硬件是占位，不是定稿的形）；折线与人体各点取《折线位置表》中点人体。
 */
export const BED = {
  length: 2000,
  thick: 220,
  top: 450,
  headboardTop: 1100,
  lamp: [600, 1020] as [number, number],
  fold: 935,
  knee: 1334,
} as const;

/**
 * 三个参照人体仰卧、髋关节沿床长对齐时，各点距床头端的毫米数（《折线位置表》第一节）。
 * 身高范围取自 GB/T 10000-2023（下端女 P5，上端男 P95）；髋关节高取 0.51 × 身高是原表写明的外推。
 */
export const BODY_STATURES = [1499, 1668, 1837] as const;
export const BODY_BED = { length: 2000, hip: 935 } as const;
export const BODY_POINTS: { key: string; label: Bi; at: [number, number, number]; spread: number; noted?: boolean }[] = [
  { key: 'top', label: { en: 'head top', zh: '头顶' }, at: [212, 130, 48], spread: 164 },
  { key: 'eye', label: { en: 'eye', zh: '眼位' }, at: [347, 270, 193], spread: 153 },
  { key: 'neck', label: { en: 'cervicale', zh: '颈椎点' }, at: [432, 362, 292], spread: 140 },
  { key: 'shoulder', label: { en: 'shoulder', zh: '肩' }, at: [494, 428, 361], spread: 133, noted: true },
  { key: 'hip', label: { en: 'hip', zh: '髋' }, at: [935, 935, 935], spread: 0 },
  { key: 'knee', label: { en: 'knee', zh: '膝' }, at: [1305, 1334, 1363], spread: 58, noted: true },
  { key: 'ankle', label: { en: 'ankle', zh: '踝' }, at: [1641, 1721, 1801], spread: 159 },
  { key: 'sole', label: { en: 'sole', zh: '足底' }, at: [1700, 1786, 1872], spread: 172 },
];
const point = (key: string) => {
  const p = BODY_POINTS.find((x) => x.key === key);
  if (!p) throw new Error(`case-sleep: 没有 ${key} 这个点`);
  return p;
};
/** 第 k 个人（0 = 1.50 m，1 = 1.67 m，2 = 1.84 m）某个点距床头端多少毫米 */
export const bodyAt = (key: string, k: number): number => point(key).at[k];
/** 最高与最矮的人相差多少毫米：原表第二节「两端相差」一列。位置是取整后的数，直接相减会差 1（眼位、踝），以原表为准。 */
export const bodySpread = (key: string): number => point(key).spread;

/* ── 举例的一个早上：十格、唤醒顺序、App 的记录共用 ── */

/**
 * 分钟数以起床时间为 0。抄录的数：默认提前 30 分钟；床头灯渐亮曲线上的四个点（开灯后 5 / 15 / 24 / 30 分钟）；峰值 250–300 lux。
 * 举例的数：起床时间 7:30、推迟时间 10 分钟、7:33 按键（正文同一个例子），体动与离开床的时刻，弱振动的间隔。
 */
export const WAKE = {
  getUp: 7 * 60 + 30,
  lead: 30,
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
  keyAt: 3,
  limit: 10,
  leaveAt: 13,
  pulseEvery: 3,
} as const;
/** 推迟在哪一分钟结束：从按键时起算，过了起床时间才按键，则从起床时间起算 */
export const snoozeEnd = (keyAt: number, limit: number): number => Math.min(keyAt, 0) + limit;
/** 以起床时间为 0 的分钟数 → 钟点 */
export const clock = (min: number): string => {
  const t = (WAKE.getUp + min + 1440) % 1440;
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
const END = snoozeEnd(WAKE.keyAt, WAKE.limit);

/** 唤醒顺序图上的字。行 = 正文的四样：灯光、振动、声音、床体动作；时刻分两排，按设定的时间与按人的反应。 */
export const WAKE_COPY = {
  zh: {
    title: '唤醒顺序',
    meta: `示例：起床时间 ${clock(0)}，推迟时间 ${WAKE.limit} 分钟`,
    kinds: ['人的反应', '设定的时间'],
    set: ['唤醒开始', '起床时间', '推迟结束'],
    person: ['体动', '按「推迟」键', '离开床'],
    rows: ['灯光', '振动', '声音', '床体动作'],
    notes: { weak: '弱振动', strong: '强振动', melody: '旋律', tone: '保底铃声' },
    start: `体动或心率上升时开始，最晚 ${clock(0)}`,
    min: '分钟',
    limit: '推迟时间',
    maybe: '到起床时间仍未醒来时加上',
    aria: `唤醒顺序的时间线。${clock(-30)} 灯开始变亮，触觉层间隔弱振动。${clock(WAKE.stirAt)} 检测到体动，旋律和一次床体动作开始，没有检测到时这两项在 ${clock(0)} 开始。${clock(0)} 仍未醒来，加上保底铃声和强振动。${clock(WAKE.keyAt)} 按「推迟」键，声音和振动停止，灯保持点亮。${clock(END)} 推迟结束，声音和强振动再次开始，床体再动作一次。${clock(WAKE.leaveAt)} 离开床，唤醒停止。`,
  },
  en: {
    title: 'Wake-up sequence',
    meta: `example: get-up time ${clock(0)}, snooze limit ${WAKE.limit} minutes`,
    kinds: ['person’s response', 'set time'],
    set: ['wake-up begins', 'get-up time', 'snooze ends'],
    person: ['body movement', 'Snooze key', 'leaves the bed'],
    rows: ['light', 'vibration', 'sound', 'bed movement'],
    notes: { weak: 'weak vibration', strong: 'strong vibration', melody: 'melody', tone: 'fallback tone' },
    start: `on body movement or a rise in heart rate, ${clock(0)} at the latest`,
    min: 'min',
    limit: 'snooze limit',
    maybe: 'added if the person has not woken by the get-up time',
    aria: `Timeline of the wake-up sequence. At ${clock(-30)} the light starts to brighten and the haptic layer vibrates weakly at intervals. At ${clock(WAKE.stirAt)} body movement is detected, and the melody and one bed movement begin. If nothing is detected, both begin at ${clock(0)}. If the person is still not awake at ${clock(0)}, the fallback tone and strong vibration are added. At ${clock(WAKE.keyAt)} the Snooze key is pressed, sound and vibration stop, and the light stays on. At ${clock(END)} the snooze ends, sound and strong vibration start again, and the bed makes one more movement. At ${clock(WAKE.leaveAt)} the person leaves the bed and the wake-up stops.`,
  },
} as const;

/** 一格里哪几样在工作。lamp 照到眼睛 · lampLow 刚开始变亮 · lampBack 被背板挡成间接光 · lampDim 变暗中 */
export type BedMark = 'phone' | 'lamp' | 'lampLow' | 'lampBack' | 'lampDim' | 'weak' | 'strong' | 'sound' | 'move' | 'sensor' | 'key' | 'floor';

/** 从设定到离床的十格（正文「从设定到离床的使用流程」到「推迟与结束的规则」）。back / knee 是背板与大腿那段抬起的角度，示意。 */
export type NightFrame = { key: string; time: Bi; back: number; knee: number; who: 'lie' | 'stand' | 'walk'; on: BedMark[]; title: Bi; note: Bi };
export const NIGHT: NightFrame[] = [
  {
    key: 'plan', time: { en: 'day', zh: '白天' }, back: 0, knee: 0, who: 'stand', on: ['phone'],
    title: { en: 'Setup in the app', zh: '在 App 里设定' },
    note: { en: `get-up time ${clock(0)}, snooze limit ${WAKE.limit} minutes`, zh: `起床时间 ${clock(0)}，推迟时间 ${WAKE.limit} 分钟` },
  },
  {
    key: 'sit', time: { en: '23:10', zh: '23:10' }, back: 45, knee: 14, who: 'lie', on: ['lampBack'],
    title: { en: 'Sitting against the backrest', zh: '靠坐' },
    note: { en: 'the light shines onto the wall and ceiling', zh: '背板抬起，灯光照向墙面和天花板' },
  },
  {
    key: 'ready', time: { en: '23:41', zh: '23:41' }, back: 20, knee: 6, who: 'lie', on: ['lampDim', 'key'],
    title: { en: 'Ready to fall asleep', zh: '准备入睡' },
    note: { en: 'one key press, the light dims, the backrest lowers', zh: '按一下键，灯慢慢变暗，背板放平' },
  },
  {
    key: 'asleep', time: { en: '0:12', zh: '0:12' }, back: 0, knee: 0, who: 'lie', on: ['sensor'],
    title: { en: 'Asleep', zh: '睡着' },
    note: { en: 'light off, no movement, no sound', zh: '灯熄灭，床不动，不发声' },
  },
  {
    key: 'up', time: { en: '3:20', zh: '3:20' }, back: 0, knee: 0, who: 'walk', on: ['floor'],
    title: { en: 'Getting up in the night', zh: '起夜' },
    note: { en: 'amber light under the bed', zh: '床下朝地面亮起琥珀色光' },
  },
  {
    key: 'begin', time: { en: clock(-WAKE.lead), zh: clock(-WAKE.lead) }, back: 0, knee: 0, who: 'lie', on: ['lampLow', 'weak'],
    title: { en: 'Wake-up begins', zh: '唤醒开始' },
    note: { en: 'the light starts to brighten, weak vibration at intervals', zh: '灯开始变亮，间隔弱振动' },
  },
  {
    key: 'stir', time: { en: clock(WAKE.stirAt), zh: clock(WAKE.stirAt) }, back: 30, knee: 10, who: 'lie', on: ['lamp', 'weak', 'sound', 'move'],
    title: { en: 'Body movement detected', zh: '检测到体动' },
    note: { en: 'low-volume melody, one bed movement', zh: '低音量的旋律，床体动作一次' },
  },
  {
    key: 'snooze', time: { en: clock(WAKE.keyAt), zh: clock(WAKE.keyAt) }, back: 0, knee: 0, who: 'lie', on: ['lamp', 'key'],
    title: { en: 'Snooze key pressed', zh: '按下「推迟」键' },
    note: { en: 'sound and vibration stop, the light stays on', zh: '声音和振动停止，灯保持点亮' },
  },
  {
    key: 'again', time: { en: clock(END), zh: clock(END) }, back: 30, knee: 10, who: 'lie', on: ['lamp', 'strong', 'sound', 'move'],
    title: { en: 'Snooze ends', zh: '推迟结束' },
    note: { en: 'sound, strong vibration, one more bed movement', zh: '声音和强振动，床体再动作一次' },
  },
  {
    key: 'leave', time: { en: clock(WAKE.leaveAt), zh: clock(WAKE.leaveAt) }, back: 0, knee: 0, who: 'walk', on: ['sensor'],
    title: { en: 'Leaving the bed', zh: '离开床' },
    note: { en: 'the wake-up stops', zh: '唤醒停止' },
  },
];

/** 九件硬件：名字照正文，后面是它在哪、做什么。wakes = 正文里用来唤醒的四样：灯光、声音、振动、床体动作。 */
export const PARTS: Record<string, { name: Bi; does: { en: string[]; zh: string[] }; wakes?: boolean }> = {
  light: { name: { en: 'headboard light', zh: '床头灯' }, does: { en: ['fixed to the', 'headboard'], zh: ['固定在床头'] }, wakes: true },
  speaker: { name: { en: 'speaker', zh: '扬声器' }, does: { en: ['melody, fallback tone'], zh: ['旋律、保底铃声'] }, wakes: true },
  mattress: { name: { en: 'mattress', zh: '床垫' }, does: { en: ['upper layer a single piece,', 'lower layer cut at the hip'], zh: ['上层是完整的一块，', '下层在髋部切开'] } },
  sensor: { name: { en: 'sensor strip', zh: '传感条' }, does: { en: ['body movement, heart rate, leaving the bed'], zh: ['体动、心率、是否离开床'] } },
  haptic: { name: { en: 'haptic layer', zh: '触觉层' }, does: { en: ['weak and strong vibration'], zh: ['弱振动、强振动'] }, wakes: true },
  boards: { name: { en: 'frame and bed boards', zh: '床架和床板' }, does: { en: ['the backrest and the board', 'under the legs can rise'], zh: ['背板和腿下的床板', '都能抬起'] }, wakes: true },
  keys: { name: { en: 'bedside keys', zh: '床边按键' }, does: { en: ['operated by touch'], zh: ['凭触觉操作'] } },
  floor: { name: { en: 'light under the bed', zh: '床下的起夜光' }, does: { en: ['amber, towards the floor'], zh: ['琥珀色，朝向地面'] } },
  control: { name: { en: 'controller and power', zh: '控制器和电源' }, does: { en: ['one power cord, no network'], zh: ['一根电源线，不依靠网络'] } },
};

export const DRAW_COPY = {
  hero: {
    zh: {
      labels: ['灯光', '振动', '声音', '床体动作'],
      aria: '唤醒时床的侧面。床头灯的光从头顶上方照到平躺的人的眼睛，触觉层在床垫下面振动，扬声器播放旋律，背板和腿下的床板动作一次，虚线是动作到最高时的位置。',
    },
    en: {
      labels: ['light', 'vibration', 'sound', 'bed movement'],
      aria: 'Side view of the bed during the wake-up. The headboard light reaches the eyes of the person lying flat from above the head, the haptic layer vibrates under the mattress, the speaker plays a melody, and the backrest and the board under the legs make one movement. Dashed lines show the highest position of the movement.',
    },
  },
  night: {
    zh: { title: '从设定到离床', meta: '侧面，示意 · 蓝色 = 正在工作 · 虚线 = 平放时 · 时刻为举例' },
    en: { title: 'From setup to leaving the bed', meta: 'side view, schematic · blue = working · dashed = flat · example times' },
  },
  parts: {
    zh: { title: '九件硬件', meta: '侧面，各层上下拉开 · 示意 · 蓝色 = 用于唤醒', aria: '床的侧面，各层上下拉开，标出九件硬件：床头灯、扬声器、床垫、传感条、触觉层、床架与床板、床边按键、床下的起夜光、控制器和电源。' },
    en: { title: 'Nine hardware components', meta: 'side view, layers pulled apart · schematic · blue = used for waking', aria: 'Side view of the bed with its layers pulled apart, labelling nine components: headboard light, speaker, mattress, sensor strip, haptic layer, frame and boards, bedside keys, light under the bed, controller and power.' },
  },
  lamp: {
    zh: {
      title: '早上与睡前的床头灯',
      meta: '房间剖面，同一比例 · 示意',
      names: ['早上，平躺', '睡前，靠坐'],
      notes: ['光照到眼睛', '光照向墙面和天花板'],
      surfaces: ['天花板', '墙面'],
      aria: '两张房间剖面。早上人平躺，床头灯的光从头顶上方照到眼睛。睡前背板抬起，挡在灯的前面，光从背板上方照到天花板和对面的墙。',
    },
    en: {
      title: 'Headboard light in the morning and before sleep',
      meta: 'room section, one scale · schematic',
      names: ['Morning, lying flat', 'Before sleep, sitting up'],
      notes: ['the light shines onto the eyes', 'the light shines onto the wall and ceiling'],
      surfaces: ['ceiling', 'wall'],
      aria: 'Two room sections. In the morning, with the person lying flat, the headboard light reaches the eyes from above the head. Before sleep, the raised backrest stands in front of the light, which passes over its top onto the ceiling and the opposite wall.',
    },
  },
  back: {
    zh: {
      title: '背板后移与床垫切口',
      meta: '侧面，下排是髋部放大 · 示意 · 单位 mm',
      names: ['平放', '抬起一半', '最高'],
      slide: '向床头平移',
      upper: '上层',
      lower: '下层',
      board: '背板',
      cut: ['切口闭合', '切口张开'],
      aria: '床的三个侧面：平放、抬起一半、最高，下面是髋部的放大。背板抬得越高，整块向床头移得越多。床垫上层始终是完整的一块，下层在髋部的切口平放时闭合，抬起时张开。',
    },
    en: {
      title: 'Shifting backrest and cut mattress',
      meta: 'side view, hip enlarged below · schematic · mm',
      names: ['Flat', 'Half raised', 'Highest position'],
      slide: 'slides towards the head',
      upper: 'upper layer',
      lower: 'lower layer',
      board: 'backrest',
      cut: ['cut closed', 'cut open'],
      aria: 'Three side views of the bed, flat, half raised and at the highest position, with the hip enlarged below each. The higher the backrest, the further it slides towards the head of the bed. The upper layer of the mattress stays in one piece, while the cut in the lower layer at the hip is closed when the bed is flat and opens when the bed bends.',
    },
  },
  body: {
    zh: {
      title: '不同身高的关节位置',
      meta: '仰卧，髋关节对齐 · 单位 mm',
      joints: { shoulder: '肩', hip: '髋关节', knee: '膝' },
      spread: '最高与最矮的人相差',
      aria: '身高 1.50、1.67、1.84 m 的三个人仰卧，髋关节对齐在床垫的弯折处。最高与最矮的人，肩的位置相差 133 mm，膝相差 58 mm。',
    },
    en: {
      title: 'Joint positions at different heights',
      meta: 'lying on the back, hip joints aligned · mm',
      joints: { shoulder: 'shoulder', hip: 'hip joint', knee: 'knee' },
      spread: 'between tallest and shortest',
      aria: 'Three people of 1.50, 1.67 and 1.84 m lying on their backs with their hip joints aligned at the bend of the mattress. Between the tallest and the shortest, the shoulders are 133 mm apart and the knees 58 mm.',
    },
  },
  gap: {
    zh: {
      title: '64 项功能的评分差',
      meta: `起床困难的 ${SLEEP.n.wakeB} 人与其余 ${SLEEP.n.restB} 人的平均分之差 · 满分 5 分`,
      base: '平均',
      aria: `每个点是 64 项功能中的一项，位置是起床困难的 ${SLEEP.n.wakeB} 人比其余 ${SLEEP.n.restB} 人高出的分数。`,
    },
    en: {
      title: 'Rating differences on 64 features',
      meta: `mean of ${SLEEP.n.wakeB} people with difficulty getting up minus mean of the other ${SLEEP.n.restB} · out of 5`,
      base: 'average',
      aria: `Each dot is one of 64 features, placed by how much higher the ${SLEEP.n.wakeB} people with difficulty getting up rated it than the other ${SLEEP.n.restB}.`,
    },
  },
} as const;

/* ───────────────────────── App 两屏（线框） ───────────────────────── */

/**
 * 正文：睡前在一个界面里查看和修改第二天早上的计划，离床后在另一个界面里查看前一晚的记录，列出床的每次动作和原因。
 * 记录的九条就是十格里后面的九格。线框由站方画，不是作者的界面稿。
 */
export const APP_COPY = {
  zh: {
    title: '第二天早上的计划与前一晚的记录',
    meta: '线框 · 时刻为举例',
    plan: {
      head: '明早的计划',
      getUp: ['起床时间', clock(0)],
      lead: ['提前多久开始唤醒', `${WAKE.lead} 分钟`],
      limit: '推迟时间',
      unit: '分钟',
      opts: [0, 10, 20, 30],
      sub: '床的动作',
      list: [
        [clock(-WAKE.lead), ['灯开始变亮，间隔弱振动']],
        [`${clock(-WAKE.lead)}–${clock(0)}`, ['检测到体动或心率上升时，\n播放旋律，床体动作一次']],
        [clock(0), ['旋律和床体动作，如尚未开始', '保底铃声和强振动，如仍未醒来']],
        [`最晚 ${clock(WAKE.limit)}`, ['推迟结束，声音和强振动，\n床体再动作一次']],
      ],
    },
    log: {
      head: '昨晚的记录',
      cols: ['床的动作', '原因'],
      list: [
        ['背板抬起', '按键调整'],
        ['灯变暗，背板放平', '按键，准备入睡'],
        ['灯熄灭', '已睡着'],
        ['床下亮起琥珀色光', '起夜'],
        ['灯开始变亮，弱振动', `起床时间前 ${WAKE.lead} 分钟`],
        ['旋律，床体动作一次', '检测到体动'],
        ['声音和振动停止', '按下「推迟」键'],
        ['声音，强振动，床体再动作一次', '推迟结束'],
        ['唤醒停止', '已离开床'],
      ],
    },
    aria: '两个手机界面的线框。左边是明早的计划，右边是昨晚的记录，列出床的每次动作和原因。',
  },
  en: {
    title: 'Plan for the next morning and log of the previous night',
    meta: 'wireframes · example times',
    plan: {
      head: 'Next morning',
      getUp: ['Get-up time', clock(0)],
      lead: ['Wake-up begins', `${WAKE.lead} min before`],
      limit: 'Snooze limit',
      unit: 'min',
      opts: [0, 10, 20, 30],
      sub: 'What the bed will do',
      list: [
        [clock(-WAKE.lead), ['Light starts to brighten, weak vibration at intervals']],
        [`${clock(-WAKE.lead)}–${clock(0)}`, ['On body movement or a rise in heart rate, melody and one bed movement']],
        [clock(0), ['Melody and bed movement, if not yet started', 'Fallback tone and strong vibration, if still not awake']],
        [`by ${clock(WAKE.limit)}`, ['Snooze ends, sound and strong vibration, one more bed movement']],
      ],
    },
    log: {
      head: 'Last night',
      cols: ['Action of the bed', 'Reason'],
      list: [
        ['Backrest raised', 'key pressed'],
        ['Light dimmed, backrest lowered', 'key pressed, ready to fall asleep'],
        ['Light faded out', 'asleep'],
        ['Amber light on under the bed', 'getting up in the night'],
        ['Light starts to brighten, weak vibration', `${WAKE.lead} minutes before the get-up time`],
        ['Melody, one bed movement', 'body movement detected'],
        ['Sound and vibration stopped', 'Snooze key pressed'],
        ['Sound, strong vibration, one more bed movement', 'snooze ended'],
        ['Wake-up stopped', 'left the bed'],
      ],
    },
    aria: 'Wireframes of two phone screens. On the left is the plan for the next morning, on the right the previous night’s log, which lists each action of the bed and the reason for it.',
  },
} as const;
