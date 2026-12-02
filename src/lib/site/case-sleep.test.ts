import { describe, expect, it } from 'vitest';
import {
  BED_COPY,
  BED_LABEL,
  BODY_BED,
  BODY_POINTS,
  DAY_COLS,
  DAY_GROUPS,
  DAY_ROWS,
  GAP_NOTED,
  SLEEP,
  WAKE,
  WAKE_COPY,
  bodySpread,
  gapOf,
} from './case-sleep';

/**
 * 项目三案例页的图用的汇总数（2026-12-02）。数由 scripts/sleep-survey/aggregate.py 从答卷算出，
 * 答卷不在本仓库，这里卡的是：汇总数自洽、图上要写的字两种语言都有、正文引用的那几个数没有被改动。
 */
describe('项目三问卷汇总（case-sleep）', () => {
  it('人数自洽：两卷相加、起床困难组在上床时间五档里的分布相加', () => {
    const { n, bedtime } = SLEEP;
    expect(n.a + n.b).toBe(n.all);
    expect(n.wakeB + n.restB).toBe(n.b);
    expect(bedtime.reduce((s, b) => s + b.all, 0)).toBe(n.all);
    expect(bedtime.reduce((s, b) => s + b.wake, 0)).toBe(n.wake);
    bedtime.forEach((b) => expect(b.wake).toBeLessThanOrEqual(b.all));
  });

  it('图上的字中英两份都有，英文一侧不混中文', () => {
    const cjk = /[一-鿿]/;
    SLEEP.bedtime.forEach((b) => expect(BED_LABEL[b.key], b.key).toBeDefined());
    [
      ...Object.values(BED_LABEL),
      ...GAP_NOTED.map((g) => g.label),
      ...DAY_ROWS.map((r) => r.label),
      ...DAY_GROUPS.slice(1),
      ...BODY_POINTS.map((p) => p.label),
    ].forEach((l) => {
      expect(l.en).toBeTruthy();
      expect(l.zh).toBeTruthy();
      expect(l.en).not.toMatch(cjk);
    });
    DAY_COLS.forEach((c) => {
      expect(c.zh.join('')).toBeTruthy();
      expect(c.en.join('')).not.toMatch(cjk);
    });
    expect(JSON.stringify([WAKE_COPY.en, BED_COPY.day.en, BED_COPY.body.en])).not.toMatch(cjk);
    (['rows', 'events', 'phases'] as const).forEach((k) => expect(WAKE_COPY.en[k]).toHaveLength(WAKE_COPY.zh[k].length));
  });

  it('正文引用的数与汇总一致（改了答卷口径要连正文一起改）', () => {
    expect(SLEEP.n).toMatchObject({ all: 634, wake: 150, b: 324, wakeB: 87, restB: 237 });
    const cmp = Object.fromEntries(SLEEP.compare.map((c) => [c.key, c]));
    expect(cmp.short).toMatchObject({ all: 70, wake: 70 });
    expect(cmp.late).toMatchObject({ all: 41, wake: 60.7 });
    expect(SLEEP.signs.slice(0, 2).map((c) => c.pct)).toEqual([84.7, 46]);
    expect(gapOf('q66_4').delta).toBe(0.49);
    expect(gapOf('q69_2').delta).toBe(0.48);
    expect(gapOf('q60_1').delta).toBe(0.02);
    expect(+(SLEEP.gapBase.wake - SLEEP.gapBase.rest).toFixed(2)).toBe(0.22);
  });

  it('差值图：64 项按差值从大到小，项目色标出的正是差值最大的两项', () => {
    expect(SLEEP.gaps).toHaveLength(64);
    const ds = SLEEP.gaps.map((g) => g.delta);
    expect(ds).toEqual([...ds].sort((a, b) => b - a));
    expect(GAP_NOTED.filter((g) => g.marked).map((g) => g.key)).toEqual(SLEEP.gaps.slice(0, 2).map((g) => g.key));
  });
});

/**
 * 床的方案：数照 2607 仓库 2026-12-01 的三份表抄录。这里卡抄录没有走样、图里示意的时刻互相说得通。
 */
describe('项目三床的方案（case-sleep）', () => {
  it('唤醒过程：渐亮曲线是抄录的那几个点，示意的时刻合乎推迟规则', () => {
    expect(WAKE.window).toBe(30);
    expect(WAKE.ramp.map((p) => [p.min, p.lux])).toEqual([
      [0, 0],
      [5, 1],
      [15, 13],
      [24, 78],
      [30, 250],
    ]);
    // 体动在窗口里、且在三个标数的点之后；按推迟在到点之后，所以赖床到「到点 + 余地」；离床在再启动之后
    expect(WAKE.stirAt).toBeGreaterThan(24 - WAKE.window);
    expect(WAKE.stirAt).toBeLessThan(0);
    expect(WAKE.snoozeAt).toBeGreaterThan(0);
    expect([10, 20, 30]).toContain(WAKE.margin);
    expect(Math.min(WAKE.snoozeAt + WAKE.margin, WAKE.margin)).toBe(WAKE.margin);
    expect(WAKE.leaveAt).toBeGreaterThan(WAKE.margin);
  });

  it('一天的方格：七件硬件 × 十一个时段；传感条一直在工作，睡中只有它和操作件，起夜光只在起夜亮', () => {
    expect(DAY_ROWS).toHaveLength(7);
    DAY_ROWS.forEach((r) => expect(r.cells, r.key).toHaveLength(DAY_COLS.length));
    const row = (k: string) => DAY_ROWS.find((r) => r.key === k)!.cells;
    const col = (k: string) => DAY_COLS.findIndex((c) => c.key === k);
    expect(row('sensor').every((v) => v === 1)).toBe(true);
    expect(DAY_ROWS.filter((r) => r.cells[col('asleep')] !== 0).map((r) => r.key)).toEqual(['sensor', 'controls']);
    expect(row('floor').filter((v) => v !== 0)).toHaveLength(1);
    expect(row('floor')[col('up')]).toBe(1);
    // 床体动作：主动唤醒和再启动各一次；入睡时的放平是有条件的
    expect([row('back')[col('active')], row('back')[col('again')], row('back')[col('onset')]]).toEqual([1, 1, 'c']);
  });

  it('参照人体：髋关节对齐，正文引用的三个差值与表一致', () => {
    const hip = BODY_POINTS.find((p) => p.key === 'hip')!;
    expect(hip.at).toEqual([BODY_BED.hip, BODY_BED.hip, BODY_BED.hip]);
    expect([bodySpread('shoulder'), bodySpread('neck'), bodySpread('knee')]).toEqual([133, 140, 58]);
    expect(BODY_POINTS.filter((p) => p.noted).map((p) => p.key)).toEqual(['neck', 'shoulder', 'knee']);
    // 「两端相差」照原表抄；位置取整后相减最多差 1
    BODY_POINTS.forEach((p) => expect(Math.abs(Math.abs(p.at[2] - p.at[0]) - p.spread), p.key).toBeLessThanOrEqual(1));
    // 每个人从头顶到足底都在 2000 mm 的床垫以内，各点从床头到床尾依次排开
    [0, 1, 2].forEach((k) => {
      const xs = BODY_POINTS.map((p) => p.at[k]);
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      expect(xs[0]).toBeGreaterThan(0);
      expect(xs[xs.length - 1]).toBeLessThan(BODY_BED.length);
    });
  });
});
