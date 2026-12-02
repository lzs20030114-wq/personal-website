import RAW from './case-sleep.data.json';

/**
 * 项目三案例页的图用的数与字（2026-12-02）。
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

/** 长期使用最看重什么（题 75，多选，B 卷）。 */
export const KEEP_LABEL: Record<string, Bi> = {
  清楚说明采集哪些数据: { en: 'Says clearly which data it collects', zh: '清楚说明采集哪些数据' },
  可以自由开启或关闭监测: { en: 'Monitoring can be switched on and off freely', zh: '可以自由开启或关闭监测' },
  不会未经授权共享数据: { en: 'No sharing of data without permission', zh: '不会未经授权共享数据' },
  健康风险提示准确可靠: { en: 'Health-risk alerts are accurate and reliable', zh: '健康风险提示准确可靠' },
  '可以查看、删除历史数据': { en: 'Past data can be viewed and deleted', zh: '可以查看、删除历史数据' },
  不用于广告营销: { en: 'Not used for advertising', zh: '不用于广告营销' },
  通过第三方安全认证: { en: 'Certified by a third party', zh: '通过第三方安全认证' },
};
/** 图里用项目色标出的两项：说明采集什么、能开能关。 */
export const KEEP_MARKED = ['清楚说明采集哪些数据', '可以自由开启或关闭监测'];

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
      aria: `${SLEEP.n.all} survey responses arranged by bedtime; the ${SLEEP.n.wake} who list difficulty getting up are filled in.`,
      of: 'of',
    },
    zh: {
      aria: `${SLEEP.n.all} 份答卷按上床时间排开，把起床困难列为睡后主要问题的 ${SLEEP.n.wake} 人涂实。`,
      of: '/',
    },
  },
  keep: {
    en: {
      title: 'What matters most for long-term use',
      sub: `survey B · n = ${SLEEP.n.b} · multiple choice`,
      aria: 'Share of respondents choosing each factor as most important for using a smart sleep system long term',
    },
    zh: {
      title: '长期使用最看重什么',
      sub: `B 卷 · n = ${SLEEP.n.b} · 多选`,
      aria: '长期使用智能睡眠系统时，各项因素被选为最重要的比例',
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
