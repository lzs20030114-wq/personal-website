import { describe, expect, it } from 'vitest';
import { WAKE } from '../site/case-sleep';
import { DEFAULT_APP, LAST_NIGHT, bedFor, dayOf, isRest, logOf, nextOf, spend, withLimit, withNext } from './app-plan';
import { DEFAULT_SETTINGS, absOf, clockOf, examplePerson, isQuiet, nightAt, nightMoments, nightSpan, rampLux } from './night-sim';

const A = DEFAULT_APP;

describe('app-plan · 日子', () => {
  it('第 0 天是 12 月 14 日周一；周六、周日是休息日，跨月跨年照常', () => {
    expect(dayOf(0)).toEqual({ month: 12, date: 14, week: 1 });
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(isRest)).toEqual([false, false, false, false, false, true, true, false]);
    expect(dayOf(18)).toEqual({ month: 1, date: 1, week: 5 });
  });
  it('按起床那天算：周五晚上的下次唤醒用休息日的时间，周日晚上的用工作日的', () => {
    expect(bedFor(A, 4).getUp).toBe(A.rest.getUp);
    expect(bedFor(A, 6).getUp).toBe(A.work.getUp);
  });
  it('默认设定的第 0 晚就是原来那一份', () => {
    expect(bedFor(A, 0)).toEqual(DEFAULT_SETTINGS);
  });
});

describe('app-plan · 只管一次的', () => {
  it('只改下次的时间段：这一次用它，过了这一次照长期的；改回原来的等于没改', () => {
    const b = withNext(A, 1, { getUp: 360, lead: 45 });
    expect(nextOf(b, 1)).toMatchObject({ getUp: 360, lead: 45 });
    expect(b.work).toEqual(A.work);
    expect(nextOf(spend(b), 2)).toMatchObject(A.work);
    expect(withNext(b, 1, A.work).once).toEqual({});
    expect(withNext(A, 1, { ...A.work, lead: 20 }).once).toEqual({ lead: 20 });
  });
  it('工作日和休息日各有各的时间段', () => {
    const b = { ...A, rest: { getUp: 600, lead: 60 } };
    expect(bedFor(b, 4)).toMatchObject({ getUp: 600, lead: 60 });
    expect(bedFor(b, 0)).toMatchObject(A.work);
  });
  it('推迟时间：仅下次和以后每次；改长期的时候，只改下次的那一笔作废', () => {
    const b = withLimit(A, 20, 'once');
    expect([b.limit, nextOf(b, 1).limit]).toEqual([A.limit, 20]);
    const c = withLimit(b, 30, 'always');
    expect([c.limit, nextOf(c, 1).limit, c.once]).toEqual([30, 30, {}]);
  });
  it('取消只管下一次，不改任何时间；没有东西可用掉时原样返回', () => {
    const b = { ...A, off: true };
    expect(bedFor(b, 0)).toEqual({ ...DEFAULT_SETTINGS, off: true });
    expect(spend(b)).toEqual(A);
    expect(spend(A)).toBe(A);
  });
});

describe('night-sim · 时间段与取消', () => {
  it('时间段 15、45、60 分钟：唤醒从段首开始，到起床时间灯光都是同一个亮度', () => {
    for (const lead of [15, 45, 60]) {
      const s = { ...DEFAULT_SETTINGS, lead };
      expect(nightSpan(s).wake).toBe(absOf(s.getUp) - lead);
      expect(nightAt(s, [], absOf(s.getUp)).lamp.lux).toBe(rampLux(30));
      expect(nightMoments(s, examplePerson(s)).find((e) => e.why === 'lead')).toMatchObject({ at: absOf(s.getUp) - lead });
    }
  });
  it('已取消：到点以后灯、振动、声音、床体都不动，起夜灯和睡前照常，没有起床用时，走的时候照样交记录', () => {
    const s = { ...DEFAULT_SETTINGS, off: true };
    const p = examplePerson(s);
    const span = nightSpan(s);
    for (let t = span.wake; t < span.end; t += 0.5) {
      const st = nightAt(s, p, t);
      expect(st.phase).toBe('off');
      expect([st.lamp.mode, st.haptic, st.sound, st.moveStage, st.pose]).toEqual(['off', 'off', 'off', null, { knee: 0, back: 0, tip: 0 }]);
      expect(st.can.key || st.can.stir).toBe(false);
      expect(isQuiet(st)).toBe(true);
    }
    const trip = p.find((e) => e.kind === 'leave')!.at;
    expect(nightAt(s, p, trip + 1).floor).toBe(true);
    const log = logOf(nightAt(s, p, span.end), p, span.end);
    expect(log.riseMin).toBeNull();
    expect(log.entries.some((e) => ['lead', 'stir', 'getUp', 'notAwake', 'snoozeEnd'].includes(e.why))).toBe(false);
    expect(log.leave).not.toBeNull();
    expect(log.trips.map((x) => x.at)).toEqual([trip]);
  });
});

describe('app-plan · 昨晚', () => {
  it('开场放的那一晚与界面稿 00、07 相同', () => {
    expect(LAST_NIGHT.entries.map((e) => clockOf(e.at))).toEqual(['22:40', '23:28', '23:51', '3:12', '3:16', '7:00', '7:26', '7:30', '7:33', '7:40', '7:43']);
    expect(LAST_NIGHT.riseMin).toBe(WAKE.leaveAt - WAKE.stirAt);
  });
  it('模拟走完的一晚给出同样几项', () => {
    const p = examplePerson(DEFAULT_SETTINGS);
    const t = nightSpan(DEFAULT_SETTINGS).end;
    const log = logOf(nightAt(DEFAULT_SETTINGS, p, t), p, t);
    expect(log.riseMin).toBe(17);
    expect([log.asleep, log.trips[0].at, log.stir, log.leave].map((x) => clockOf(x!))).toEqual(['0:12', '3:20', '7:26', '7:43']);
  });
});
