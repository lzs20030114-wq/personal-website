import { WAKE, snoozeEnd } from '../site/case-sleep';
import { DEFAULT_SETTINGS, FULL, LEAD, absOf, type BedSettings, type LevelKey, type LogEntry, type NightState, type PersonEvent } from './night-sim';
import type { WakeKey } from './wake-plan';
import type { WakeWindow } from './wake-window';

/**
 * App 里存的设定，和它怎么变成某一晚床上用的那一份（项目三_App规划.md §12 的规则）：
 *   工作日 = 周一至周五，休息日 = 周六、周日，按起床那天算，法定节假日和调休不算（作者 12-16 定）；
 *   两种日子各有一段唤醒时间段（./wake-window.ts）；
 *   只改下次的几项（once）和取消下次唤醒（off）只管一次，那一次该开始的时刻一到就用掉，后面照长期的设定。
 * 纯函数，零 DOM。一晚之内床做什么在 ./night-sim.ts。
 */
export type Scope = 'once' | 'always';
type OnceKey = 'getUp' | 'lead' | 'limit';
export interface AppSettings {
  /** 工作日、休息日的唤醒时间段 */
  work: WakeWindow;
  rest: WakeWindow;
  limit: number;
  on: Record<WakeKey, boolean>;
  side: 1 | -1;
  nightLight: boolean;
  /** 幅度减半的几样 */
  half: Record<LevelKey, boolean>;
  /** 只改了下次的那几项 */
  once: Partial<Record<OnceKey, number>>;
  /** 下次唤醒已取消 */
  off: boolean;
}
export const DEFAULT_APP: AppSettings = {
  work: { getUp: WAKE.getUp, lead: LEAD },
  /** 举例，没有来源 */
  rest: { getUp: 9 * 60, lead: LEAD },
  limit: WAKE.limit,
  on: DEFAULT_SETTINGS.on,
  side: 1,
  nightLight: true,
  half: FULL,
  once: {},
  off: false,
};

/** 日子用一个整数记：0 = 12 月 14 日周一（界面稿举例的那一天）。第 n 晚从第 n 天的 23:00 开始，第二天早上唤醒 */
const DAY0 = Date.UTC(2026, 11, 14);
export function dayOf(n: number): { month: number; date: number; /** 0 = 周日 */ week: number } {
  const d = new Date(DAY0 + n * 86400000);
  return { month: d.getUTCMonth() + 1, date: d.getUTCDate(), week: d.getUTCDay() };
}
export const isRest = (day: number): boolean => {
  const w = dayOf(day).week;
  return w === 0 || w === 6;
};
/** 那一天长期的唤醒时间段 */
export const windowOn = (app: AppSettings, day: number): WakeWindow => (isRest(day) ? app.rest : app.work);

/** 下次唤醒（起床那天是 day）实际用的三个数 */
export const nextOf = (app: AppSettings, day: number): Record<OnceKey, number> => ({
  getUp: app.once.getUp ?? windowOn(app, day).getUp,
  lead: app.once.lead ?? windowOn(app, day).lead,
  limit: app.once.limit ?? app.limit,
});
/** 第 night 晚床上用的那一份 */
export const bedFor = (app: AppSettings, night: number): BedSettings => ({
  ...nextOf(app, night + 1),
  off: app.off,
  on: app.on,
  side: app.side,
  nightLight: app.nightLight,
  half: app.half,
});

/** 改推迟时间：只改下次，或者改长期的（这时只改下次的那一笔作废） */
export function withLimit(app: AppSettings, limit: number, scope: Scope): AppSettings {
  const { limit: _, ...rest } = app.once;
  if (scope === 'always') return { ...app, limit, once: rest };
  return { ...app, once: limit === app.limit ? rest : { ...rest, limit } };
}
/** 下次唤醒的时间段：改回那一天原来的就等于没改 */
export function withNext(app: AppSettings, day: number, w: WakeWindow): AppSettings {
  const { getUp: _g, lead: _l, ...rest } = app.once;
  const usual = windowOn(app, day);
  return { ...app, once: { ...rest, ...(w.getUp === usual.getUp ? {} : { getUp: w.getUp }), ...(w.lead === usual.lead ? {} : { lead: w.lead }) } };
}
/** 到了唤醒该开始的时刻：只管一次的几项用掉 */
export const spend = (app: AppSettings): AppSettings => (app.off || Object.keys(app.once).length > 0 ? { ...app, once: {}, off: false } : app);

/** 床交回来的一晚：记录，和主页那一区要的几个时刻（时间轴上的分钟数） */
export interface NightLog {
  entries: LogEntry[];
  riseMin: number | null;
  asleep: number | null;
  /** 起夜：离床和回床 */
  trips: { at: number; back: number }[];
  /** 唤醒时间的开头 */
  wake: number;
  stir: number | null;
  leave: number | null;
}
/** 一晚走完以后的记录。person 里只认这一刻以前的事 */
export function logOf(st: NightState, person: readonly PersonEvent[], t: number): NightLog {
  const ev = person.filter((e) => e.at <= t);
  const asleep = ev.find((e) => e.kind === 'asleep' && e.at < st.wake.start)?.at ?? null;
  const out = ev.filter((e) => e.kind === 'leave');
  return {
    entries: st.log,
    riseMin: st.riseMin,
    asleep,
    trips: out
      .filter((e) => e.at < st.wake.start && (asleep === null || e.at > asleep))
      .map((e) => ({ at: e.at, back: Math.min(st.wake.start, ev.find((x) => x.kind === 'return' && x.at > e.at)?.at ?? st.wake.start) })),
    wake: st.wake.start,
    stir: st.wake.stirAt,
    leave: out.find((e) => e.at >= st.wake.start)?.at ?? null,
  };
}

/** 开场时「昨晚」放的：界面稿 00、07 两屏举例的那一晚，逐条相同 */
export const LAST_NIGHT: NightLog = (() => {
  const at = (s: string): number => {
    const [h, m] = s.split(':').map(Number);
    return absOf(h * 60 + m);
  };
  const g = absOf(WAKE.getUp);
  const end = snoozeEnd(WAKE.keyAt, WAKE.limit);
  const entries: LogEntry[] = [
    { at: at('22:40'), what: ['backUp'], why: 'key' },
    { at: at('23:28'), what: ['lampDim', 'backFlat'], why: 'ready' },
    { at: at('23:51'), what: ['lampOff'], why: 'asleep' },
    { at: at('3:12'), what: ['floorOn'], why: 'leave' },
    { at: at('3:16'), what: ['floorOff'], why: 'return' },
    { at: g - WAKE.lead, what: ['ramp', 'weak'], why: 'lead' },
    { at: g + WAKE.stirAt, what: ['melody', 'move'], why: 'stir' },
    { at: g, what: ['tone', 'strong'], why: 'notAwake' },
    { at: g + WAKE.keyAt, what: ['stop'], why: 'snoozeKey' },
    { at: g + end, what: ['tone', 'strong', 'move'], why: 'snoozeEnd' },
    { at: g + WAKE.leaveAt, what: ['end'], why: 'leave' },
  ];
  return { entries, riseMin: WAKE.leaveAt - WAKE.stirAt, asleep: at('23:51'), trips: [{ at: at('3:12'), back: at('3:16') }], wake: g - WAKE.lead, stir: g + WAKE.stirAt, leave: g + WAKE.leaveAt };
})();
/** 记录删掉以后 */
export const NO_LOG: NightLog = { entries: [], riseMin: null, asleep: null, trips: [], wake: 0, stir: null, leave: null };
