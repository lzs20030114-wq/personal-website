import { describe, expect, it } from 'vitest';
import { BED_LABEL, GAP_NOTED, KEEP_LABEL, KEEP_MARKED, SLEEP, gapOf } from './case-sleep';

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
    SLEEP.keep.forEach((k) => expect(KEEP_LABEL[k.key], k.key).toBeDefined());
    [...Object.values(BED_LABEL), ...Object.values(KEEP_LABEL), ...GAP_NOTED.map((g) => g.label)].forEach((l) => {
      expect(l.en).toBeTruthy();
      expect(l.zh).toBeTruthy();
      expect(l.en).not.toMatch(cjk);
    });
  });

  it('正文引用的数与汇总一致（改了答卷口径要连正文一起改）', () => {
    expect(SLEEP.n).toMatchObject({ all: 634, wake: 150, b: 324, wakeB: 87, restB: 237 });
    const cmp = Object.fromEntries(SLEEP.compare.map((c) => [c.key, c]));
    expect(cmp.short).toMatchObject({ all: 70, wake: 70 });
    expect(cmp.late).toMatchObject({ all: 41, wake: 60.7 });
    expect(cmp.gap).toMatchObject({ all: 43.5, wake: 70.7 });
    expect(SLEEP.causes.slice(0, 2).map((c) => c.pct)).toEqual([70, 66.7]);
    expect(SLEEP.keep.map((k) => k.pct).slice(0, 4)).toEqual([82.4, 73.1, 70.1, 67]);
    expect(gapOf('q66_4').delta).toBe(0.49);
    expect(gapOf('q69_2').delta).toBe(0.48);
    expect(gapOf('q60_1').delta).toBe(0.02);
    expect(+(SLEEP.gapBase.wake - SLEEP.gapBase.rest).toFixed(2)).toBe(0.22);
  });

  it('差值图：64 项按差值从大到小，项目色标出的正是差值最大的两项；条形图标出的是被选最多的两项', () => {
    expect(SLEEP.gaps).toHaveLength(64);
    const ds = SLEEP.gaps.map((g) => g.delta);
    expect(ds).toEqual([...ds].sort((a, b) => b - a));
    expect(GAP_NOTED.filter((g) => g.marked).map((g) => g.key)).toEqual(SLEEP.gaps.slice(0, 2).map((g) => g.key));
    const top2 = [...SLEEP.keep].sort((a, b) => b.pct - a.pct).slice(0, 2).map((k) => k.key);
    expect(KEEP_MARKED).toEqual(top2);
  });
});
