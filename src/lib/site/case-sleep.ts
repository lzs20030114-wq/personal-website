import RAW from './case-sleep.data.json';

/**
 * 项目三案例页的图用的数与字（2026-12-02）。两部分：
 * ① 问卷汇总（控制类功能的差值）；② 床的方案（床的立面、一晚到早上的十格、唤醒的先后、三个参照人体、App 两屏），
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
  /** 起床困难组的构成：不到 30 岁、学生、夜里一个人睡的占比，独居的人数。问卷没有问是否租房。 */
  who: { under30: number; student: number; sleepAlone: number; liveAlone: number };
  causes: { key: string; pct: number }[];
  gaps: Gap[];
  gapBase: { wake: number; rest: number };
  keep: { key: string; pct: number }[];
};
export const SLEEP = RAW as Data;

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
    title: 'Thirty minutes in the morning',
    sub: 'filled = what the bed does · outlined = only if still asleep at the set time',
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
    title: '早上的三十分钟',
    sub: '涂实 = 床在做的 · 空心 = 到点仍未醒才加入',
    rows: ['床头灯', '触觉层', '扬声器', '床体动作'],
    events: ['窗口开始', '体动', '到点', '按推迟', '余地用完', '离床'],
    phases: ['弱刺激', '主动唤醒', '赖床', '再启动'],
    unit: '分钟',
    lux: 'lux',
    ends: ['窗口开始', '离床'],
  },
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

/* ───────────────────────── 床的立面（示意） ───────────────────────── */

/**
 * 床的侧立面用的尺寸，毫米，y 从地面往上。床垫长 / 厚、床面高、床头顶高、床头灯上下沿取自 2607 白模的
 * `bed_whitebox/params.py`（那里的硬件是占位，不是定稿的形）；折线与人体各点取《折线位置表》中点人体。
 * 画出来的是位置关系的示意，图注里写明。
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

/** 一格里床的状态：背板角度、腿部抬起、人在哪、哪几样在工作。 */
export type BedMark = 'lamp' | 'lampBack' | 'lampDim' | 'floor' | 'haptic' | 'hapticStrong' | 'speaker' | 'move' | 'sensor' | 'controls' | 'phone' | 'folds';
export type BedState = { back: number; knee: number; pose: 'lie' | 'sit' | 'stand'; on: BedMark[] };

/** 一晚到早上的十格（2607《时序总表》v0.2 的时段，白天与离床各占一格）。背板的角度是示意。 */
export const NIGHT: { key: string; row: 0 | 1; state: BedState; title: Bi; note: Bi }[] = [
  { key: 'plan', row: 0, state: { back: 0, knee: 0, pose: 'stand', on: ['phone'] }, title: { en: 'Daytime', zh: '白天' }, note: { en: 'rules set in the app', zh: '在 App 里定规则' } },
  { key: 'sit', row: 0, state: { back: 45, knee: 14, pose: 'sit', on: ['lampBack', 'controls'] }, title: { en: 'Sitting up', zh: '靠坐' }, note: { en: 'light behind the backrest', zh: '灯在背板后面' } },
  { key: 'wind', row: 0, state: { back: 18, knee: 6, pose: 'sit', on: ['lampDim', 'move'] }, title: { en: 'Winding down', zh: '收束' }, note: { en: 'light dims, backrest lowers', zh: '灯变暗，背板放平' } },
  { key: 'asleep', row: 0, state: { back: 0, knee: 0, pose: 'lie', on: ['sensor'] }, title: { en: 'Asleep', zh: '睡中' }, note: { en: 'still, silent, dark', zh: '不动，不发声，不发光' } },
  { key: 'up', row: 0, state: { back: 0, knee: 0, pose: 'stand', on: ['floor'] }, title: { en: 'Up at night', zh: '起夜' }, note: { en: 'light under the bed', zh: '床下的光亮起' } },
  { key: 'weak', row: 1, state: { back: 0, knee: 0, pose: 'lie', on: ['lamp', 'haptic'] }, title: { en: 'Weak stimulus', zh: '弱刺激' }, note: { en: 'light rises, weak vibration', zh: '灯渐亮，弱振动' } },
  { key: 'active', row: 1, state: { back: 0, knee: 0, pose: 'lie', on: ['lamp', 'speaker', 'move'] }, title: { en: 'Active wake', zh: '主动唤醒' }, note: { en: 'sound, one bed movement', zh: '声音，床体动一次' } },
  { key: 'snooze', row: 1, state: { back: 0, knee: 0, pose: 'lie', on: ['lamp', 'controls'] }, title: { en: 'Snooze', zh: '赖床' }, note: { en: 'sound stops, light stays', zh: '声音停，灯保持亮' } },
  { key: 'again', row: 1, state: { back: 0, knee: 0, pose: 'lie', on: ['lamp', 'speaker', 'hapticStrong', 'move'] }, title: { en: 'Once more', zh: '再启动' }, note: { en: 'no further snooze', zh: '之后不能再推迟' } },
  { key: 'leave', row: 1, state: { back: 0, knee: 0, pose: 'stand', on: [] }, title: { en: 'Out of bed', zh: '离床' }, note: { en: 'the wake-up ends', zh: '唤醒结束' } },
];
export const NIGHT_ROWS: Bi[] = [
  { en: 'the day and the night before', zh: '前一天，白天到夜里' },
  { en: 'the morning', zh: '第二天早上' },
];

/** 九件硬件：图上的编号位置（毫米）与一句它做什么（2607《硬件范围与需求》v1.2 第二、五节）。 */
export const PARTS: { at: [number, number]; name: Bi; does: Bi }[] = [
  { at: [935, 150], name: { en: 'Frame, backrest and leg section', zh: '床架、背板与腿部' }, does: { en: 'sectioned and stepless, folding at the hip', zh: '分节，无级，折线以髋关节为准' } },
  { at: [1600, 340], name: { en: 'Mattress', zh: '床垫' }, does: { en: 'one piece from head to foot', zh: '从头到脚一整块' } },
  { at: [15, 900], name: { en: 'Headboard light', zh: '床头灯' }, does: { en: 'one lamp for waking and for the evening', zh: '唤醒和睡前共用一件' } },
  { at: [1250, 70], name: { en: 'Under-bed night light', zh: '床下起夜光' }, does: { en: 'amber, pointing at the floor', zh: '琥珀色，朝地' } },
  { at: [760, 215], name: { en: 'Haptic layer', zh: '触觉层' }, does: { en: 'under the mattress, weak and strong vibration', zh: '在床垫下面，弱振动和强振动' } },
  { at: [55, 480], name: { en: 'Speaker', zh: '扬声器' }, does: { en: 'moves with the backrest, faces the head', zh: '跟着背板，朝向头部' } },
  { at: [500, 215], name: { en: 'Sensor strip', zh: '传感条' }, does: { en: 'under the mattress, below the chest', zh: '在床垫下面，对着胸背下方' } },
  { at: [1010, 420], name: { en: 'Bedside controls', zh: '床边的实体操作件' }, does: { en: 'fixed within reach', zh: '固定在伸手够得到的位置' } },
  { at: [1300, 150], name: { en: 'Controller and power', zh: '控制器与电源' }, does: { en: 'under the bed, works offline', zh: '在床下，断网照常' } },
];

export const DRAW_COPY = {
  hero: {
    en: {
      aria: 'Side view of the bed with a person lying on it in the morning: the headboard light shines on the face, the haptic layer vibrates under the mattress, the speaker sounds and the bed moves once.',
      labels: ['headboard light', 'speaker', 'bed movement', 'haptic layer'],
      ends: ['head end', 'foot end'],
    },
    zh: {
      aria: '床的侧面，早上人躺在床上：床头灯照着脸，触觉层在床垫下振动，扬声器出声，床体动一次。',
      labels: ['床头灯', '扬声器', '床体动作', '触觉层'],
      ends: ['床头', '床尾'],
    },
  },
  night: {
    en: { title: 'One night, from the evening to the morning', sub: 'side view · filled in colour = what is working · schematic', aria: 'Ten side views of the bed across one night' },
    zh: { title: '一晚到早上', sub: '侧面 · 涂色 = 正在工作的 · 示意', aria: '一晚到早上床的十个侧面' },
  },
  parts: {
    en: { title: 'Nine pieces of hardware', sub: 'side view · positions only, the forms are still being modelled', aria: 'Side view of the bed with nine numbered hardware parts' },
    zh: { title: '九件硬件', sub: '侧面 · 只表示位置，形还在建模', aria: '床的侧面，标出九件硬件的位置' },
  },
  back: {
    en: {
      title: 'How the backrest moves',
      sub: 'side view · dots = the folds at hip and knee · schematic, the number of sections is not decided',
      captions: ['Flat: asleep, and after each movement', 'It can stop at any angle in between', 'Sitting up: the back rises and the legs rise with it'],
      aria: 'Three side views of the bed: flat, half raised and sitting up, with the folds at the hip and the knee marked',
    },
    zh: {
      title: '背板怎么动',
      sub: '侧面 · 圆点 = 髋和膝两处折线 · 示意，分几节还没有定',
      captions: ['平：睡中，和每次动作做完以后', '中间可以停在任意角度', '靠坐：背抬起，腿跟着抬'],
      aria: '床的三个侧面：平躺、半抬起、靠坐，标出髋和膝两处折线',
    },
  },
  lamp: {
    en: { title: 'One lamp, two uses', sub: 'side view · schematic', captions: ['Lying flat: it faces the eyes and wakes the person', 'Sitting up: it is behind the backrest and gives indirect light'], aria: 'Two side views: lying flat the headboard light faces the eyes; sitting up it is hidden behind the backrest' },
    zh: { title: '床头灯一件两用', sub: '侧面 · 示意', captions: ['平躺：它对着眼睛，用来唤醒', '靠坐：它在背板后面，成为间接光'], aria: '两个侧面：平躺时床头灯对着眼睛，靠坐时它在背板后面' },
  },
} as const;

/* ───────────────────────── App 两屏（线框） ───────────────────────── */

/**
 * App 在这张床里只做两件事：睡前设规则，第二天早上看床做了什么（2607 v1.2「不在本文范围：App。它负责设定规则和次晨解释」）。
 * 设的三样（最晚起床时刻、唤醒窗口、赖床余地）与余地四档照 v1.2 与《时序总表》；回放「计划了什么、实际做了什么、原因」
 * 照 11-20 的功能清单 G1。屏上的钟点全是举例。界面是站方按这些功能画的线框，不是作者的界面稿。
 */
export const APP_COPY = {
  en: {
    title: 'The app: two screens',
    sub: 'wireframes · the clock times are examples',
    aria: 'Two phone wireframes: tonight’s plan and last night’s replay',
    plan: {
      head: 'Tonight',
      fields: [
        ['Up by', '07:30'],
        ['Wake window', '30 min · from 07:00'],
      ],
      margin: 'Snooze margin',
      marginOpts: ['none', '10', '20', '30'],
      marginOn: 1,
      listHead: 'What the bed will do',
      list: [
        ['07:00', 'Light starts to rise, weak vibration'],
        ['on movement', 'Melodic tone, one bed movement'],
        ['07:30', 'If still asleep: fallback tone, strong vibration'],
        ['07:40 at the latest', 'Once more. No further snooze'],
      ],
      foot: 'Unchanged, it keeps last night’s settings',
    },
    replay: {
      head: 'Last night',
      list: [
        ['23:41', 'You started the wind-down', 'light dimmed, backrest lowered'],
        ['00:12', 'Asleep', 'light off'],
        ['03:20', 'Out of bed for 2 min', 'under-bed light on'],
        ['07:00', 'Window opened', 'light rising, weak vibration'],
        ['07:26', 'Body movement', 'melodic tone, one bed movement'],
        ['07:33', 'You pressed snooze', 'sound stopped'],
        ['07:40', 'Margin used up', 'started once more'],
        ['07:43', 'Out of bed', 'ended'],
      ],
      foot: ['Time to get up', '17 min'],
    },
  },
  zh: {
    title: 'App 的两屏',
    sub: '线框 · 屏上的钟点是举例',
    aria: '两屏手机线框：今晚的计划，昨晚的回放',
    plan: {
      head: '今晚',
      fields: [
        ['最晚起床', '07:30'],
        ['唤醒窗口', '30 分钟 · 07:00 开始'],
      ],
      margin: '赖床余地',
      marginOpts: ['无', '10', '20', '30'],
      marginOn: 1,
      listHead: '明早床会做的',
      list: [
        ['07:00', '床头灯开始亮，弱振动'],
        ['有体动时', '旋律音，床体动一次'],
        ['07:30', '还没醒：保底音，强振动'],
        ['最晚 07:40', '再叫一次，之后不能再推迟'],
      ],
      foot: '不改就沿用上一次的设置',
    },
    replay: {
      head: '昨晚',
      list: [
        ['23:41', '你按了开始收束', '灯变暗，背板放平'],
        ['00:12', '判定入睡', '灯熄灭'],
        ['03:20', '离床 2 分钟', '床下的光亮起'],
        ['07:00', '到窗口起点', '灯开始亮，弱振动'],
        ['07:26', '有体动', '旋律音，床体动一次'],
        ['07:33', '你按了推迟', '声音停'],
        ['07:40', '余地用完', '再叫一次'],
        ['07:43', '离床', '结束'],
      ],
      foot: ['起床用时', '17 分钟'],
    },
  },
} as const;
