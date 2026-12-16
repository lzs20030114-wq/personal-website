import { describe, expect, it } from 'vitest';
import { DEFAULT_APP, LAST_NIGHT, NO_LOG, bedFor, logOf } from './app-plan';
import { ZONES, bodyAt, changedIn, firstOf, flat, levelOf, nearest, sameLevel, shareOf, timeAt, viewOfLog, waysOf, withLevel } from './log-view';
import { DEFAULT_SETTINGS, FULL, absOf, clockOf, examplePerson, nightAt, nightMoments, nightSpan } from './night-sim';
import { SEQ } from './wake-move';

const clock = (t: number) => clockOf((t + 1440) % 1440);
const V = viewOfLog(LAST_NIGHT)!;

describe('log-view · 一晚', () => {
  it('举例的那一晚：三段的边界、睡了多久、各段几件事', () => {
    expect(V.cuts.map(clock)).toEqual(['22:40', '23:51', '7:00', '7:43']);
    expect(V.sleep).toBe(7 * 60 + 35 - 4);
    expect(ZONES.map((z) => V.entries[z].length)).toEqual([3, 2, 6]);
  });
  it('每一刻的状态：睡前清醒，起夜离床，体动以后清醒', () => {
    const at = (s: string) => { const [h, m] = s.split(':').map(Number); return flat(absOf(h * 60 + m)); };
    expect(['23:00', '1:00', '3:14', '3:20', '7:10', '7:30'].map((s) => bodyAt(V, at(s)))).toEqual(['awake', 'asleep', 'out', 'asleep', 'asleep', 'awake']);
  });
  it('各段首尾相接；位置和时刻互相换算得回来', () => {
    for (const z of ZONES) V.bands[z].forEach((b, i, l) => i && expect(b.from).toBe(l[i - 1].to));
    for (let u = 0; u < 1; u += 0.037) expect(shareOf(V, timeAt(V, u))).toBeCloseTo(u, 6);
  });
  it('拖到哪一段，松手就停在那一段里最近的一件事上', () => {
    const near = (u: number) => clockOf(nearest(V, timeAt(V, u)).at);
    expect([0.02, 0.32, 0.36, 0.64, 0.7, 0.99].map(near)).toEqual(['22:40', '23:51', '3:12', '3:16', '7:00', '7:43']);
  });
  it('早上先看体动那一刻；没有记录、没有入睡都不出错', () => {
    expect(firstOf(V, 'morning')!.why).toBe('stir');
    expect(viewOfLog(NO_LOG)).toBeNull();
    const s = DEFAULT_SETTINGS;
    const person = examplePerson(s).filter((e) => !['raise', 'ready', 'asleep'].includes(e.kind));
    const v = viewOfLog(logOf(nightAt(s, person, nightSpan(s).end), person, nightSpan(s).end))!;
    expect(v.sleep).toBe(0);
    expect(v.cuts.every((x, i) => !i || x > v.cuts[i - 1])).toBe(true);
  });
});

describe('log-view · 调整下次', () => {
  it('只有床自己做的动作能调整', () => {
    expect(LAST_NIGHT.entries.filter((e) => waysOf(e).length).map((e) => e.why)).toEqual(['leave', 'lead', 'stir', 'notAwake', 'snoozeEnd']);
  });
  it('减半、停用、改回正常；最后一样停不掉', () => {
    const a = withLevel(DEFAULT_APP, 'move', 'half')!;
    expect([levelOf(a, 'move'), bedFor(a, 0).half.move]).toEqual(['half', true]);
    const b = withLevel(a, 'move', 'off')!;
    expect([levelOf(b, 'move'), b.on.move]).toEqual(['off', false]);
    expect(withLevel(b, 'move', 'full')).toEqual(DEFAULT_APP);
    expect(withLevel({ ...DEFAULT_APP, on: { light: false, vibe: false, sound: false, move: true } }, 'move', 'off')).toBeNull();
  });
  it('改过的怎么写：只改一样写出是哪一样，全改成一样的不列名字，改得不一样返回 null', () => {
    const e = LAST_NIGHT.entries.find((x) => x.why === 'stir')!;
    const one = withLevel(DEFAULT_APP, 'sound', 'half')!;
    const say = (app: typeof one) => sameLevel(e, changedIn(app, e));
    expect(say(DEFAULT_APP)).toBeNull();
    expect(say(one)).toEqual({ ways: ['sound'], level: 'half' });
    expect(say(withLevel(one, 'move', 'half')!)).toEqual({ ways: [], level: 'half' });
    expect(say(withLevel(one, 'move', 'off')!)).toBeNull();
  });
  it('下次床照着做：角度、亮度都是一半，记录里写明；那一晚已经减半的不再标成改过', () => {
    const app = withLevel(withLevel(DEFAULT_APP, 'move', 'half')!, 'light', 'half')!;
    const s = bedFor(app, 0);
    const p = examplePerson(s);
    const stir = nightMoments(s, p).find((e) => e.why === 'stir')!;
    const top = (x: typeof s) => Math.max(...Array.from({ length: 200 }, (_, i) => nightAt(x, p, stir.at + (i / 200) * (SEQ.reduce((n, q) => n + q.dur, 0) / 60)).pose.back));
    expect(top(s)).toBeCloseTo(top({ ...s, half: FULL }) / 2, 6);
    const g = absOf(s.getUp);
    expect(nightAt(s, p, g).lamp.lux).toBeCloseTo(nightAt({ ...s, half: FULL }, p, g).lamp.lux! / 2, 6);
    expect(stir.half).toEqual(['move']);
    expect(changedIn(app, stir)).toEqual([]);
    expect(changedIn(app, LAST_NIGHT.entries.find((e) => e.why === 'stir')!)).toEqual([{ way: 'move', level: 'half' }]);
  });
});
