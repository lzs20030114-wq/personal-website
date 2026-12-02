import { describe, expect, it } from 'vitest';
import {
  APP_COPY,
  BED,
  BED_COPY,
  BODY_BED,
  BODY_POINTS,
  DRAW_COPY,
  GAP_NOTED,
  NIGHT,
  NIGHT_ROWS,
  PARTS,
  SLEEP,
  WAKE,
  WAKE_COPY,
  bodySpread,
  gapOf,
} from './case-sleep';

const CJK = /[一-鿿]/;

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

  it('起床困难组是些什么人：正文写的「七成不到 30 岁、近六成是学生、四分之三以上夜里一个人睡、独居 26 人」', () => {
    const w = SLEEP.who;
    expect(w.under30).toBeGreaterThanOrEqual(70);
    expect(w.under30).toBeLessThan(75);
    expect(w.student).toBeGreaterThan(55);
    expect(w.student).toBeLessThan(60);
    expect(w.sleepAlone).toBeGreaterThan(75);
    expect(w.liveAlone).toBe(26);
  });

  it('差值图：64 项按差值从大到小，项目色标出的正是差值最大的两项', () => {
    expect(SLEEP.gaps).toHaveLength(64);
    const ds = SLEEP.gaps.map((g) => g.delta);
    expect(ds).toEqual([...ds].sort((a, b) => b - a));
    expect(GAP_NOTED.filter((g) => g.marked).map((g) => g.key)).toEqual(SLEEP.gaps.slice(0, 2).map((g) => g.key));
  });
});

/**
 * 床的方案：数照 2607 仓库 2026-12-01 的几份表抄录。这里卡抄录没有走样、图里举例的时刻互相说得通、
 * 图上的字中英两份都有。
 */
describe('项目三床的方案（case-sleep）', () => {
  it('唤醒过程：渐亮曲线是抄录的那几个点，举例的时刻合乎推迟规则', () => {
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
    expect(WAKE.leaveAt).toBeGreaterThan(WAKE.margin);
  });

  it('一晚到早上：十格、两排各五格；睡中只有传感在工作，起夜只有床下的光，床体动作只在收束和早上两次', () => {
    expect(NIGHT).toHaveLength(10);
    expect(NIGHT.filter((f) => f.row === 0)).toHaveLength(5);
    expect(NIGHT.map((f) => f.row)).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1, 1]);
    const at = (k: string) => NIGHT.find((f) => f.key === k)!.state;
    expect(at('asleep').on).toEqual(['sensor']);
    expect(at('up').on).toEqual(['floor']);
    expect(NIGHT.filter((f) => f.state.on.includes('move')).map((f) => f.key)).toEqual(['wind', 'active', 'again']);
    // 靠坐时灯在背板后面（lampBack），平躺的早上它对着眼睛（lamp）；人不在床上的三格背板是平的
    expect(at('sit').on).toContain('lampBack');
    ['weak', 'active', 'snooze', 'again'].forEach((k) => expect(at(k).on, k).toContain('lamp'));
    NIGHT.filter((f) => f.state.pose !== 'sit').forEach((f) => expect(f.state.back, f.key).toBe(0));
    // 强振动只在再启动那一格；推迟的操作件在赖床那一格亮着
    expect(NIGHT.filter((f) => f.state.on.includes('hapticStrong')).map((f) => f.key)).toEqual(['again']);
    expect(at('leave').on).toEqual([]);
  });

  it('九件硬件各在床的范围里；App 的两屏：余地四档、举例的钟点前后一致', () => {
    expect(PARTS).toHaveLength(9);
    PARTS.forEach((p) => {
      expect(p.at[0]).toBeGreaterThanOrEqual(0);
      expect(p.at[0]).toBeLessThanOrEqual(BED.length);
      expect(p.at[1]).toBeLessThanOrEqual(BED.headboardTop);
    });
    (['en', 'zh'] as const).forEach((l) => {
      const a = APP_COPY[l];
      expect(a.plan.marginOpts).toHaveLength(4);
      expect(a.plan.marginOpts.slice(1)).toEqual(['10', '20', '30']);
      expect(a.plan.list).toHaveLength(4);
      // 回放按钟点先后排（跨过零点：23 点那一条在最前）
      const mins = a.replay.list.map(([t]) => {
        const [h, m] = t.split(':').map(Number);
        return ((h + 24 - 12) % 24) * 60 + m;
      });
      expect(mins).toEqual([...mins].sort((x, y) => x - y));
    });
    // 两种语言的屏是同一屏：条数相同、钟点相同
    expect(APP_COPY.en.replay.list.map((r) => r[0])).toEqual(APP_COPY.zh.replay.list.map((r) => r[0]));
    // 举例：最晚 07:30、窗口 30 分钟、余地 10 分钟 ⇒ 07:00 开始、最晚 07:40 再叫
    expect(JSON.stringify(APP_COPY.zh.plan)).toContain('07:00');
    expect(JSON.stringify(APP_COPY.zh.plan)).toContain('07:40');
    // 回放和唤醒先后那张图是同一个早上：到点 07:30，体动、推迟、再叫、离床的钟点由 WAKE 的举例推出
    const clock = (m: number) => `07:${String(30 + m).padStart(2, '0')}`;
    expect(APP_COPY.zh.replay.list.slice(-4).map((r) => r[0])).toEqual(
      [WAKE.stirAt, WAKE.snoozeAt, WAKE.margin, WAKE.leaveAt].map(clock),
    );
    expect(APP_COPY.zh.replay.foot[1]).toContain(String(WAKE.leaveAt - WAKE.stirAt));
  });

  it('参照人体：髋关节对齐，正文引用的三个差值与表一致', () => {
    const hip = BODY_POINTS.find((p) => p.key === 'hip')!;
    expect(hip.at).toEqual([BODY_BED.hip, BODY_BED.hip, BODY_BED.hip]);
    expect(BED.fold).toBe(BODY_BED.hip);
    expect([bodySpread('shoulder'), bodySpread('neck'), bodySpread('knee')]).toEqual([133, 140, 58]);
    expect(BODY_POINTS.filter((p) => p.noted).map((p) => p.key)).toEqual(['neck', 'shoulder', 'knee']);
    // 「两端相差」照原表抄；位置取整后相减最多差 1
    BODY_POINTS.forEach((p) => expect(Math.abs(Math.abs(p.at[2] - p.at[0]) - p.spread), p.key).toBeLessThanOrEqual(1));
    [0, 1, 2].forEach((k) => {
      const xs = BODY_POINTS.map((p) => p.at[k]);
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      expect(xs[0]).toBeGreaterThan(0);
      expect(xs[xs.length - 1]).toBeLessThan(BODY_BED.length);
    });
  });

  it('图上的字中英两份都有，英文一侧不混中文', () => {
    [
      ...GAP_NOTED.map((g) => g.label),
      ...BODY_POINTS.map((p) => p.label),
      ...NIGHT.flatMap((f) => [f.title, f.note]),
      ...NIGHT_ROWS,
      ...PARTS.flatMap((p) => [p.name, p.does]),
    ].forEach((l) => {
      expect(l.en).toBeTruthy();
      expect(l.zh).toBeTruthy();
      expect(l.en).not.toMatch(CJK);
    });
    expect(
      JSON.stringify([WAKE_COPY.en, BED_COPY.body.en, APP_COPY.en, ...Object.values(DRAW_COPY).map((d) => d.en)]),
    ).not.toMatch(CJK);
    (['rows', 'events', 'phases'] as const).forEach((k) => expect(WAKE_COPY.en[k]).toHaveLength(WAKE_COPY.zh[k].length));
    expect(DRAW_COPY.hero.en.labels).toHaveLength(DRAW_COPY.hero.zh.labels.length);
  });
});
