import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  APP_COPY,
  BED,
  BODY_BED,
  BODY_POINTS,
  BODY_STATURES,
  DRAW_COPY,
  GAP_NOTED,
  NIGHT,
  PARTS,
  SLEEP,
  WAKE,
  WAKE_COPY,
  bodyAt,
  bodySpread,
  clock,
  gapOf,
  snoozeEnd,
} from './case-sleep';

const CJK = /[一-鿿]/;
/** 中英正文里写到的某一类数。改写句子不受影响，数和图对不上才报错 */
const inText = (re: RegExp) => ['index.mdx', 'index.zh.mdx'].flatMap((f) => readFileSync(join(process.cwd(), 'content/work/project-iii', f), 'utf8').match(re) ?? []);

/**
 * 项目三案例页的图用的汇总数（2026-12-02）。数由 scripts/sleep-survey/aggregate.py 从答卷算出，
 * 答卷不在本仓库，这里卡的是：汇总数自洽、正文引用的那几个数没有被改动。
 */
describe('项目三问卷汇总（case-sleep）', () => {
  it('人数自洽：两卷相加、起床困难组在上床时间五档里的分布相加', () => {
    const { n, bedtime } = SLEEP;
    expect(n.a + n.b).toBe(n.all);
    expect(n.wakeB + n.restB).toBe(n.b);
    expect(bedtime.reduce((s, b) => s + b.all, 0)).toBe(n.all);
    expect(bedtime.reduce((s, b) => s + b.wake, 0)).toBe(n.wake);
  });

  it('正文引用的数与汇总一致（改了答卷口径要连正文一起改）', () => {
    expect(SLEEP.n).toMatchObject({ all: 634, wake: 150, b: 324, wakeB: 87, restB: 237 });
    expect(SLEEP.signs.slice(0, 2).map((c) => c.pct)).toEqual([84.7, 46]);
    expect(gapOf('q66_4').delta).toBe(0.49);
    expect(gapOf('q69_2').delta).toBe(0.48);
    expect(+(SLEEP.gapBase.wake - SLEEP.gapBase.rest).toFixed(2)).toBe(0.22);
  });

  it('起床困难组是些什么人：正文写的「七成不到 30 岁、近六成是学生、四分之三以上夜里独自睡」', () => {
    const w = SLEEP.who;
    expect(w.under30).toBeGreaterThanOrEqual(70);
    expect(w.under30).toBeLessThan(75);
    expect(w.student).toBeGreaterThan(55);
    expect(w.student).toBeLessThan(60);
    expect(w.sleepAlone).toBeGreaterThan(75);
  });

  it('差值图：64 项按差值从大到小，写出名字的正是差值最大的两项', () => {
    expect(SLEEP.gaps).toHaveLength(64);
    const ds = SLEEP.gaps.map((g) => g.delta);
    expect(ds).toEqual([...ds].sort((a, b) => b - a));
    expect(GAP_NOTED.map((g) => g.key)).toEqual(SLEEP.gaps.slice(0, 2).map((g) => g.key));
  });
});

/**
 * 床的方案（2026-12-07 随正文重写）：数照 2607 仓库 2026-12-01 的几份表抄录，规则照正文
 * 「从设定到离床的使用流程」「三十分钟内的唤醒顺序」「推迟与结束的规则」三节。
 */
describe('项目三床的方案（case-sleep）', () => {
  it('唤醒：提前 30 分钟，渐亮曲线是抄录的那几个点', () => {
    expect(WAKE.lead).toBe(30);
    expect(WAKE.ramp.map((p) => [p.min, p.lux])).toEqual([
      [0, 0],
      [5, 1],
      [15, 13],
      [24, 78],
      [30, 250],
    ]);
    expect(WAKE.peak).toBe('250–300');
    inText(/[\d–]+ lux/g).forEach((l) => expect(l).toBe(`${WAKE.peak} lux`));
  });

  it('推迟从按键时起算，过了起床时间才按键则从起床时间起算；举例的早上与正文同一个', () => {
    const day = [clock(0), clock(WAKE.keyAt), clock(snoozeEnd(WAKE.keyAt, WAKE.limit))];
    expect(day).toEqual(['7:30', '7:33', '7:40']);
    inText(/\b\d{1,2}:\d{2}\b/g).forEach((t) => expect(day).toContain(t));
    // 起床时间前两分钟按键：7:28 + 10 分钟
    expect(clock(snoozeEnd(-2, 10))).toBe('7:38');
    // 最晚也不过起床时间加推迟时间，所以计划那一屏写「最晚 7:40」
    [-20, -1, 0, 5, 9].forEach((k) => expect(snoozeEnd(k, WAKE.limit)).toBeLessThanOrEqual(WAKE.limit));
    // 体动在 30 分钟以内，声音响起以后才能推迟，推迟结束以后才离开床
    expect(WAKE.stirAt).toBeGreaterThan(-WAKE.lead);
    expect(WAKE.stirAt).toBeLessThan(0);
    expect(WAKE.keyAt).toBeGreaterThan(WAKE.stirAt);
    expect(WAKE.leaveAt).toBeGreaterThan(snoozeEnd(WAKE.keyAt, WAKE.limit));
  });

  it('从设定到离床：十格，每一格在工作的正是正文写的那几样', () => {
    expect(NIGHT.map((f) => f.key)).toEqual(['plan', 'sit', 'ready', 'asleep', 'up', 'begin', 'stir', 'snooze', 'again', 'leave']);
    const at = (k: string) => NIGHT.find((f) => f.key === k)!;
    const having = (m: (typeof NIGHT)[number]['on'][number]) => NIGHT.filter((f) => f.on.includes(m)).map((f) => f.key);
    // 睡着以后不动、不发声、不发光，起夜只有床下的光，离开床以后全停
    expect(at('asleep').on).toEqual(['sensor']);
    expect(at('up').on).toEqual(['floor']);
    expect(at('leave').on).toEqual(['sensor']);
    // 旋律和床体动作同时开始，推迟结束以后再来一次；强振动只在推迟结束以后
    expect(having('sound')).toEqual(['stir', 'again']);
    expect(having('move')).toEqual(['stir', 'again']);
    expect(having('strong')).toEqual(['again']);
    expect(having('weak')).toEqual(['begin', 'stir']);
    // 按键两次：准备入睡、推迟。推迟时灯保持点亮，床保持平放
    expect(having('key')).toEqual(['ready', 'snooze']);
    expect(at('snooze').on).toContain('lamp');
    expect(at('snooze').back).toBe(0);
    // 靠坐时灯在背板后面；人不在床上、睡着、刚开始唤醒时床是平的
    expect(at('sit').on).toEqual(['lampBack']);
    ['plan', 'asleep', 'up', 'begin', 'leave'].forEach((k) => expect(at(k).back, k).toBe(0));
    // 早上五格的钟点由举例的那个早上推出
    expect(NIGHT.slice(5).map((f) => f.time.zh)).toEqual([-WAKE.lead, WAKE.stirAt, WAKE.keyAt, WAKE.limit, WAKE.leaveAt].map(clock));
    NIGHT.slice(1).forEach((f) => expect(f.time.en, f.key).toBe(f.time.zh));
  });

  it('九件硬件，用于唤醒的是灯光、声音、振动、床体动作那四件；床垫写明两层', () => {
    expect(Object.keys(PARTS)).toHaveLength(9);
    expect(Object.keys(PARTS).filter((k) => PARTS[k].wakes)).toEqual(['light', 'speaker', 'haptic', 'boards']);
    expect(PARTS.mattress.does.zh.join('')).toBe('上层是完整的一块，下层在髋部切开');
  });

  it('App 两屏：推迟时间四档，7:30 那一条含旋律和床体动作，记录的九条就是十格里后面的九格', () => {
    (['en', 'zh'] as const).forEach((l) => {
      const { plan, log } = APP_COPY[l];
      expect(plan.opts).toEqual([0, 10, 20, 30]);
      expect(plan.opts).toContain(WAKE.limit);
      expect(plan.list).toHaveLength(4);
      expect(plan.getUp[1]).toBe('7:30');
      expect(plan.list[3][0]).toContain('7:40');
      expect(log.list).toHaveLength(NIGHT.length - 1);
    });
    const half = (l: 'en' | 'zh') => APP_COPY[l].plan.list[2];
    expect(half('zh')[0]).toBe('7:30');
    ['旋律', '床体动作', '保底铃声', '强振动'].forEach((w) => expect(half('zh')[1].join(''), w).toContain(w));
    ['Melody', 'bed movement', 'Fallback tone', 'strong vibration'].forEach((w) => expect(half('en')[1].join(' '), w).toContain(w));
  });

  it('参照人体：髋关节对齐，图上标的两个差值与表一致', () => {
    const hip = BODY_POINTS.find((p) => p.key === 'hip')!;
    expect(hip.at).toEqual([BODY_BED.hip, BODY_BED.hip, BODY_BED.hip]);
    expect(BED.fold).toBe(BODY_BED.hip);
    expect(BODY_STATURES.map((h) => (h / 1000).toFixed(2))).toEqual(['1.50', '1.67', '1.84']);
    expect(BODY_POINTS.filter((p) => p.noted).map((p) => [p.key, bodySpread(p.key)])).toEqual([
      ['shoulder', 133],
      ['knee', 58],
    ]);
    expect(bodyAt('knee', 1)).toBe(BED.knee);
    // 「两端相差」照原表抄；位置取整后相减最多差 1
    BODY_POINTS.forEach((p) => expect(Math.abs(Math.abs(p.at[2] - p.at[0]) - p.spread), p.key).toBeLessThanOrEqual(1));
    [0, 1, 2].forEach((k) => {
      const xs = BODY_POINTS.map((p) => p.at[k]);
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      expect(xs[0]).toBeGreaterThan(0);
      expect(xs[xs.length - 1]).toBeLessThan(BODY_BED.length);
    });
  });

  it('图上的字中英两份都有，英文一侧不混中文，不再出现改掉的旧词', () => {
    [...GAP_NOTED.map((g) => g.label), ...BODY_POINTS.map((p) => p.label), ...NIGHT.flatMap((f) => [f.time, f.title, f.note]), ...Object.values(PARTS).map((p) => p.name)].forEach((l) => {
      expect(l.en).toBeTruthy();
      expect(l.zh).toBeTruthy();
      expect(l.en).not.toMatch(CJK);
    });
    Object.values(PARTS).forEach((p) => {
      expect(p.does.en.length).toBeGreaterThan(0);
      expect(p.does.zh.length).toBeGreaterThan(0);
    });
    const en = JSON.stringify([WAKE_COPY.en, APP_COPY.en, Object.values(PARTS).map((p) => p.does.en), Object.values(DRAW_COPY).map((d) => d.en)]);
    const zh = JSON.stringify([WAKE_COPY.zh, APP_COPY.zh, Object.values(PARTS).map((p) => [p.name.zh, p.does.zh]), Object.values(DRAW_COPY).map((d) => d.zh), NIGHT.map((f) => [f.title.zh, f.note.zh])]);
    expect(en).not.toMatch(CJK);
    expect(en).not.toMatch(/margin|latest time up|alarm|—|;/i);
    expect(zh).not.toMatch(/余地|最晚起床|窗口|收束|到点|赖床|旋律音|保底音|再启动|再叫|——|；/);
    (['rows', 'kinds', 'set', 'person'] as const).forEach((k) => expect(WAKE_COPY.en[k]).toHaveLength(WAKE_COPY.zh[k].length));
    expect(DRAW_COPY.hero.en.labels).toHaveLength(DRAW_COPY.hero.zh.labels.length);
  });
});
