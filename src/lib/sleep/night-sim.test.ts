import { describe, expect, it } from 'vitest';
import { NIGHT, WAKE, clock, snoozeEnd } from '../site/case-sleep';
import { GETUP } from './backrest';
import { SEQ_T, poseAt } from './wake-move';
import { CH, DATA, onList, planOf, stagesOf, type WakeKey } from './wake-plan';
import {
  DEFAULT_SETTINGS, LEAD, SHOW, TEST_SECONDS, absOf, clockOf, examplePerson, isQuiet, luxLevel, nightAt, nightMoments, nightSpan,
  rampLux, testAt, type BedSettings, type PersonEvent,
} from './night-sim';

const S = DEFAULT_SETTINGS;
const P = examplePerson(S);
const G = absOf(S.getUp);
const at = (min: number, s: BedSettings = S, p: readonly PersonEvent[] = P) => nightAt(s, p, min);
/** 四样的全部取法（含一样都不选），十六种 */
const ALL: Record<WakeKey, boolean>[] = Array.from({ length: 16 }, (_, m) => ({
  light: !!(m & 1), vibe: !!(m & 2), sound: !!(m & 4), move: !!(m & 8),
}));

describe('wake-plan · 搬进站内以后规则没变', () => {
  it('十五种组合都在数据表里，四样的顺序就是表的键的顺序', () => {
    const keys = ALL.map(onList).filter((l) => l.length).map((l) => l.join('+'));
    expect(keys.length).toBe(15);
    for (const k of keys) expect(DATA[k], k).toBeDefined();
    expect(Object.keys(DATA).sort()).toEqual([...keys].sort());
    expect(CH.map((c) => c.key)).toEqual(['light', 'vibe', 'sound', 'move']);
  });
  it('四样都用、只用灯光加床体动作：短语与规划稿第 5 节的表逐字相同', () => {
    expect(planOf(['light', 'vibe', 'sound', 'move'])).toMatchObject({
      pre: ['灯渐亮', '间隔弱振动'], stir: ['旋律', '床体动作一次'], at: ['保底铃声', '强振动'],
      again: ['保底铃声', '强振动', '床体再动作一次'], forced: false, data: ['none', '没有'],
    });
    expect(planOf(['light', 'move'])).toMatchObject({
      pre: ['灯渐亮'], stir: ['床体动作一次'], at: ['保底铃声（床补上）'], again: ['保底铃声（床补上）', '床体再动作一次'], forced: true,
    });
  });
  it('十六种取法的每个短语都对得上一种动作；声音和振动都没选时保底铃声由床补上', () => {
    for (const on of ALL) {
      const st = stagesOf(onList(on));
      expect(st.forced).toBe(!on.sound && !on.vibe);
      expect(st.at.includes('tone') || st.at.includes('strong')).toBe(true);
      expect(st.at.includes('tone')).toBe(on.sound || st.forced);
      expect(st.again.includes('move')).toBe(on.move);
    }
  });
});

describe('night-sim · 钟点', () => {
  it('时间轴从 23:00 起；起床时间 7:30 在第 510 分钟', () => {
    expect(absOf(23 * 60)).toBe(0);
    expect(G).toBe(510);
    expect(clockOf(0)).toBe('23:00');
    expect(clockOf(G)).toBe(clock(0));
    expect(clockOf(G + WAKE.stirAt + 0.4)).toBe(clock(WAKE.stirAt));
    expect(nightSpan(S)).toMatchObject({ wake: G - LEAD, getUp: G });
  });
  it('灯光渐亮经过抄录的四个点，画面亮度随 lux 单调', () => {
    for (const p of WAKE.ramp) expect(rampLux(p.min)).toBe(p.lux);
    expect(rampLux(99)).toBe(250);
    expect(rampLux(10)).toBeCloseTo(7, 6);
    let last = -1;
    for (let m = 0; m <= 30; m += 0.5) {
      const l = luxLevel(rampLux(m));
      expect(l).toBeGreaterThanOrEqual(last);
      last = l;
    }
    expect(luxLevel(0)).toBe(0);
    expect(luxLevel(250)).toBe(1);
  });
});

describe('night-sim · 举例的那一晚与案例页的十格逐格对上', () => {
  const f = (key: string) => NIGHT.find((x) => x.key === key)!;
  it('靠坐：背板抬到那一格画的角度，灯亮着', () => {
    const st = at(10 + 1);
    expect(st.phase).toBe('evening');
    expect(st.pose.back).toBeCloseTo(f('sit').back, 6);
    expect(st.pose.knee).toBeCloseTo(f('sit').knee, 6);
    expect(st.lamp.mode).toBe('evening');
  });
  it('准备入睡：灯在变暗，背板放回平的', () => {
    const mid = at(41 + SHOW.lowerS / 120);
    expect(mid.shifting).toBe(true);
    expect(mid.pose.back).toBeGreaterThan(0);
    expect(mid.pose.back).toBeLessThan(f('sit').back);
    const st = at(41 + 5);
    expect(st.lamp.mode).toBe('dim');
    expect(st.lamp.level).toBeLessThan(SHOW.evening);
    expect(st.pose).toEqual({ knee: 0, back: 0, tip: 0 });
  });
  it('睡着：灯熄灭，床不动，不发声', () => {
    const st = at(72 + 30);
    expect(st.phase).toBe('asleep');
    expect(st).toMatchObject({ haptic: 'off', sound: 'off', floor: false, moveStage: null, inBed: true });
    expect(st.lamp).toMatchObject({ level: 0, mode: 'off' });
    expect(isQuiet(st)).toBe(true);
  });
  it('起夜：离床时起夜灯亮，回床后熄灭；关掉起夜灯就不亮', () => {
    expect(at(260 + 1)).toMatchObject({ phase: 'trip', floor: true, inBed: false, sensor: 'out' });
    expect(at(260 + SHOW.tripMin + 1)).toMatchObject({ phase: 'asleep', floor: false, inBed: true });
    expect(at(260 + 1, { ...S, nightLight: false }).floor).toBe(false);
  });
  it('唤醒开始：灯开始变亮，间隔弱振动', () => {
    const st = at(G - LEAD + 0.1);
    expect(st).toMatchObject({ phase: 'pre', haptic: 'weak', pulse: true, sound: 'off', moveStage: null });
    expect(st.lamp.mode).toBe('dawn');
    expect(at(G - LEAD + 1).pulse).toBe(false);
    expect(at(G - LEAD + WAKE.pulseEvery + 0.1).pulse).toBe(true);
    expect(at(G - 15).lamp.lux).toBe(13);
  });
  it('检测到体动：旋律，床体动作一次，做完放平', () => {
    const t0 = G + WAKE.stirAt;
    const st = at(t0 + 20 / 60);
    expect(st).toMatchObject({ phase: 'stir', sound: 'melody', haptic: 'weak' });
    expect(st.moveStage).not.toBeNull();
    const want = poseAt(20).pose;
    expect(st.pose.knee).toBeCloseTo(want.knee, 6);
    expect(st.pose.back).toBeCloseTo(want.back, 6);
    expect(st.pose.tip).toBeCloseTo(want.tip, 6);
    const top = at(t0 + 23 / 60);
    expect(top.pose).toMatchObject({ knee: GETUP.knee, back: GETUP.back });
    expect(top.pose.tip).toBeCloseTo(GETUP.tip, 0);
    const after = at(t0 + (SEQ_T + 1) / 60);
    expect(after.moveStage).toBeNull();
    expect(after.pose).toEqual({ knee: 0, back: 0, tip: 0 });
  });
  it('到起床时间仍未醒：加上保底铃声和强振动，灯到峰值', () => {
    const st = at(G + 1);
    expect(st).toMatchObject({ phase: 'at', sound: 'tone', haptic: 'strong' });
    expect(st.lamp.lux).toBe(250);
  });
  it('按下推迟键：声音和振动停止，灯保持点亮', () => {
    const st = at(G + WAKE.keyAt + 1);
    expect(st).toMatchObject({ phase: 'snooze', sound: 'off', haptic: 'off' });
    expect(st.lamp.lux).toBe(250);
    expect(st.wake.snoozeTo).toBe(G + snoozeEnd(WAKE.keyAt, WAKE.limit));
  });
  it('推迟结束：声音和强振动，床体再动作一次', () => {
    const t0 = G + snoozeEnd(WAKE.keyAt, WAKE.limit);
    const st = at(t0 + 10 / 60);
    expect(st).toMatchObject({ phase: 'again', sound: 'tone', haptic: 'strong' });
    expect(st.moveStage).not.toBeNull();
    expect(st.can.key).toBe(false);
  });
  it('离开床：唤醒停止，起床用时从体动算到离床，17 分钟', () => {
    const st = at(G + WAKE.leaveAt + 1);
    expect(st).toMatchObject({ phase: 'done', sound: 'off', haptic: 'off', inBed: false, floor: false, riseMin: WAKE.leaveAt - WAKE.stirAt });
  });
  it('交给 App 的记录：十一条，顺序和原因照界面稿「记录」一屏', () => {
    const log = at(nightSpan(S).end).log;
    expect(log.map((e) => [clockOf(e.at), e.what.join('+'), e.why])).toEqual([
      ['23:10', 'backUp', 'key'],
      ['23:41', 'lampDim+backFlat', 'ready'],
      ['0:12', 'lampOff', 'asleep'],
      ['3:20', 'floorOn', 'leave'],
      ['3:24', 'floorOff', 'return'],
      ['7:00', 'ramp+weak', 'lead'],
      ['7:26', 'melody+move', 'stir'],
      ['7:30', 'tone+strong', 'notAwake'],
      ['7:33', 'stop', 'snoozeKey'],
      ['7:40', 'tone+strong+move', 'snoozeEnd'],
      ['7:43', 'end', 'leave'],
    ]);
    expect(nightMoments(S, P)).toEqual(log);
  });
});

describe('night-sim · 规则', () => {
  it('只看这一刻以前的事：举例的那个人还没做的不影响现在', () => {
    for (let t = 0; t <= nightSpan(S).end; t += 1.7) {
      expect(nightAt(S, P, t), `t=${t}`).toEqual(nightAt(S, P.filter((e) => e.at <= t), t));
    }
  });
  it('没有人反应：旋律和床体动作在起床时间开始，保底一直响到时间轴结束', () => {
    const none: PersonEvent[] = [];
    expect(at(G - 1, S, none)).toMatchObject({ phase: 'pre', sound: 'off' });
    const st = at(G + 0.2, S, none);
    expect(st).toMatchObject({ phase: 'at', sound: 'tone', haptic: 'strong' });
    expect(st.moveStage).not.toBeNull();
    expect(st.log.filter((e) => e.at === G).map((e) => e.why)).toEqual(['getUp', 'notAwake']);
    expect(at(nightSpan(S).end, S, none)).toMatchObject({ phase: 'at', sound: 'tone', riseMin: null });
  });
  it('十六种取法：到起床时间没人反应，声音和强振动至少有一样在工作（写法 A）', () => {
    for (const on of ALL) {
      const st = at(G + 2, { ...S, on }, []);
      expect(st.sound === 'tone' || st.haptic === 'strong', JSON.stringify(on)).toBe(true);
      expect(st.sound === 'tone').toBe(on.sound || (!on.sound && !on.vibe));
      expect(st.haptic === 'strong').toBe(on.vibe);
      expect(at(G - 10, { ...S, on }, []).lamp.mode === 'dawn').toBe(on.light);
      expect(at(G - 10, { ...S, on }, []).haptic === 'weak').toBe(on.vibe);
      expect(at(G + 0.3, { ...S, on }, []).moveStage !== null).toBe(on.move);
    }
  });
  it('推迟键：体动之前不起作用；推迟时间 0 不起作用；用完以后不能再推迟', () => {
    const early: PersonEvent[] = [{ at: G - 20, kind: 'key' }];
    expect(at(G - 19, S, early)).toMatchObject({ phase: 'pre', haptic: 'weak' });
    expect(at(G - 19, S, early).wake.keyAt).toBeNull();
    const zero: PersonEvent[] = [{ at: G + 2, kind: 'key' }];
    expect(at(G + 3, { ...S, limit: 0 }, zero)).toMatchObject({ phase: 'at', sound: 'tone' });
    const late: PersonEvent[] = [{ at: G + WAKE.limit + 1, kind: 'key' }];
    expect(at(G + WAKE.limit + 2, S, late)).toMatchObject({ phase: 'at', sound: 'tone' });
    const twice: PersonEvent[] = [{ at: G + 2, kind: 'key' }, { at: G + WAKE.limit + 1, kind: 'key' }];
    expect(at(G + WAKE.limit + 2, S, twice)).toMatchObject({ phase: 'again', sound: 'tone' });
  });
  it('起床时间之前按推迟键：从按键时起算', () => {
    const p: PersonEvent[] = [{ at: G - 6, kind: 'stir' }, { at: G - 4, kind: 'key' }];
    expect(at(G + 1, S, p)).toMatchObject({ phase: 'snooze', sound: 'off', haptic: 'off' });
    expect(at(G + 1, S, p).wake.snoozeTo).toBe(G - 4 + WAKE.limit);
    expect(at(G - 4 + WAKE.limit + 0.1, S, p).phase).toBe('again');
    expect(at(nightSpan(S).end, S, p).log.map((e) => e.why)).toEqual(['lead', 'stir', 'snoozeKey', 'snoozeEnd']);
  });
  it('唤醒中离床就结束；灯渐亮停在离床那一刻的亮度；正在做的床体动作做完', () => {
    const p: PersonEvent[] = [{ at: G - 10, kind: 'stir' }, { at: G - 10 + 0.2, kind: 'leave' }];
    const st = at(G - 9.7, S, p);
    expect(st).toMatchObject({ phase: 'done', sound: 'off', haptic: 'off', inBed: false, riseMin: 0 });
    expect(st.moveStage).not.toBeNull();
    expect(at(G + 5, S, p).lamp.lux).toBeCloseTo(rampLux(LEAD - 9.8), 6);
    expect(at(G + 5, S, p)).toMatchObject({ phase: 'done', sound: 'off', moveStage: null });
  });
  it('起夜没回来：这一次不唤醒', () => {
    const p: PersonEvent[] = [{ at: 260, kind: 'leave' }];
    expect(at(G + 1, S, p)).toMatchObject({ phase: 'skipped', sound: 'off', haptic: 'off', floor: false });
    expect(at(G + 1, S, p).lamp.mode).not.toBe('dawn');
  });
  it('人能给的反应：只在说得通的时候给', () => {
    expect(at(100).can).toEqual({ stir: false, key: false, leave: true, back: false });
    expect(at(261).can).toEqual({ stir: false, key: false, leave: false, back: true });
    expect(at(G - 20).can).toMatchObject({ stir: true, key: false, leave: true });
    expect(at(G - 2).can).toMatchObject({ stir: false, key: true });
    expect(at(G + WAKE.keyAt + 1).can).toMatchObject({ stir: false, key: false, leave: true });
    expect(at(G + WAKE.leaveAt + 1).can).toEqual({ stir: false, key: false, leave: false, back: false });
  });
  it('起床时间和推迟时间改了，举例的那个人跟着挪', () => {
    const s: BedSettings = { ...S, getUp: 6 * 60 + 45, limit: 20 };
    const p = examplePerson(s);
    const g = absOf(s.getUp);
    expect(clockOf(g)).toBe('6:45');
    const log = nightAt(s, p, nightSpan(s).end).log;
    expect(log.slice(-6).map((e) => [clockOf(e.at), e.why])).toEqual([
      ['6:15', 'lead'], ['6:41', 'stir'], ['6:45', 'notAwake'], ['6:48', 'snoozeKey'], ['7:05', 'snoozeEnd'], ['7:08', 'leave'],
    ]);
    expect(nightSpan(s).end).toBeGreaterThan(g + 23);
  });
});

describe('night-sim · 设备检测', () => {
  const base = at(100);
  it('每一项只换被测的那一样', () => {
    expect(testAt('lamp', TEST_SECONDS.lamp / 2, base).lamp.level).toBe(1);
    expect(testAt('lamp', 0, base).lamp.level).toBe(base.lamp.level);
    expect(testAt('vibe', 0.5, base)).toMatchObject({ haptic: 'weak', sound: 'off' });
    expect(testAt('vibe', 2.5, base)).toMatchObject({ haptic: 'strong', pulse: true });
    expect(testAt('sound', 0.5, base).sound).toBe('melody');
    expect(testAt('sound', 2.5, base).sound).toBe('tone');
    expect(testAt('floor', 1, base)).toMatchObject({ floor: true, sound: 'off', haptic: 'off' });
  });
  it('背板与腿板：就是早上那一遍动作', () => {
    expect(TEST_SECONDS.move).toBe(SEQ_T);
    expect(testAt('move', 20, base).pose).toEqual(poseAt(20).pose);
    expect(testAt('move', SEQ_T, base).pose.back).toBeCloseTo(0, 3);
  });
});
