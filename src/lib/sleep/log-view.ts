import type { AppSettings, NightLog } from './app-plan';
import type { LevelKey, LogEntry, LogWhat } from './night-sim';
import { WAKE_ORDER } from './wake-plan';

/**
 * App「记录」一屏的算法：一晚分成睡前、夜里、早上三段，每一刻人是清醒、睡着还是离床，睡了多久；
 * 床自己做的动作哪几样能调整下次的幅度。纯函数，零 DOM。界面稿（scripts/sleep-app/ui/build.mjs）和站上（components/lab/phone/LogScreen.tsx）共用。
 *
 * 依据（2607《APP_前期问题清单_v1》，作者 2026-11-20 同意）：
 *   睡眠时长、入睡时刻、起床用时三样，和自己近两周的平均比，不打分，不跟别人比；
 *   哪个动作不合适，在回放里标出来，同类动作下次幅度减半或停用，并写明改了什么。
 */
export type Zone = 'evening' | 'night' | 'morning';
export const ZONES: readonly Zone[] = ['evening', 'night', 'morning'];
export type Body = 'awake' | 'asleep' | 'out';

/** 时间轴的 0 点是 23:00；比它早的（22:40）记成负数，一晚才是连着的 */
export const flat = (at: number): number => (at > 1080 ? at - 1440 : at);

/** 近两周的平均。举例的数，没有来源 */
export const AVERAGE = { sleep: 7 * 60 + 8, asleep: 65, rise: 21 } as const;

export interface LogView {
  /** 三段的四个边界：第一件事、入睡、唤醒时间开始、离床 */
  cuts: [number, number, number, number];
  /** 各段里人的状态，首尾相接 */
  bands: Record<Zone, { from: number; to: number; body: Body }[]>;
  /** 各段里床做的事，原来的先后 */
  entries: Record<Zone, LogEntry[]>;
  /** 睡了多久（分钟）：入睡到体动，扣掉起夜。没有检测到体动就算到唤醒时间的终点或离床 */
  sleep: number;
}

export function viewOfLog(log: NightLog): LogView | null {
  if (log.leave === null || log.entries.length === 0) return null;
  const leave = flat(log.leave);
  const wake = Math.min(flat(log.wake), leave - 1);
  // 没有判定入睡（一直醒着）：夜里那一段从唤醒开始前一刻算，整晚记成清醒
  const asleep = log.asleep === null ? null : Math.min(flat(log.asleep), wake - 1);
  const c1 = asleep ?? wake - 1;
  const c0 = Math.min(flat(log.entries[0].at), c1 - 1);
  const up = asleep === null ? c1 : Math.min(leave, log.stir === null ? leave : flat(log.stir));
  const outs = log.trips.map((t) => [flat(t.at), flat(t.back)] as const);
  const bodyAt = (t: number): Body => (outs.some(([a, b]) => t >= a && t < b) ? 'out' : asleep !== null && t >= asleep && t < up ? 'asleep' : 'awake');
  const cut = (from: number, to: number) => {
    const at = [...new Set([from, to, up, ...outs.flat()])].filter((x) => x >= from && x <= to).sort((a, b) => a - b);
    return at.slice(1).map((b, i) => ({ from: at[i], to: b, body: bodyAt((at[i] + b) / 2) }));
  };
  const zoneOf = (e: LogEntry): Zone => (flat(e.at) >= wake ? 'morning' : flat(e.at) > c1 || (asleep === null && flat(e.at) === c1) ? 'night' : 'evening');
  const pick = (z: Zone): LogEntry[] => log.entries.filter((e) => zoneOf(e) === z);
  return {
    cuts: [c0, c1, wake, leave],
    bands: { evening: cut(c0, c1), night: cut(c1, wake), morning: cut(wake, leave) },
    entries: { evening: pick('evening'), night: pick('night'), morning: pick('morning') },
    sleep: asleep === null ? 0 : Math.max(0, Math.floor(up) - Math.floor(asleep) - outs.reduce((n, [a, b]) => n + Math.max(0, Math.min(b, up) - Math.max(a, asleep)), 0)),
  };
}

/** 三段各占三分之一，段内按时间均匀；返回 0–1 */
export function shareOf(v: LogView, t: number): number {
  const i = t < v.cuts[1] ? 0 : t < v.cuts[2] ? 1 : 2;
  const u = (t - v.cuts[i]) / (v.cuts[i + 1] - v.cuts[i]);
  return (i + Math.max(0, Math.min(1, u))) / 3;
}
export function timeAt(v: LogView, share: number): number {
  const x = Math.max(0, Math.min(0.99999, share)) * 3;
  const i = Math.floor(x);
  return v.cuts[i] + (x - i) * (v.cuts[i + 1] - v.cuts[i]);
}
export const zoneAt = (v: LogView, t: number): Zone => (t < v.cuts[1] ? 'evening' : t < v.cuts[2] ? 'night' : 'morning');
export function bodyAt(v: LogView, t: number): Body {
  const list = v.bands[zoneAt(v, t)];
  return (list.find((b) => t < b.to) ?? list[list.length - 1]).body;
}
/** 离 t 最近的一件事。先在 t 所在的那一段里找，那一段里什么都没有才看整晚 */
export function nearest(v: LogView, t: number): LogEntry {
  const mine = v.entries[zoneAt(v, t)];
  const far = (e: LogEntry): number => Math.abs(shareOf(v, flat(e.at)) - shareOf(v, t));
  return (mine.length ? mine : ZONES.flatMap((z) => v.entries[z])).reduce((a, b) => (far(b) < far(a) ? b : a));
}
/** 每一段点开时先看哪一件：早上是检测到体动那一刻，别的是第一件能调整的，没有就第一件 */
export function firstOf(v: LogView, z: Zone): LogEntry | null {
  const list = v.entries[z];
  return list.find((e) => e.why === 'stir') ?? list.find((e) => waysOf(e).length > 0) ?? list[0] ?? null;
}

// ── 调整下次 ──
export type Level = 'full' | 'half' | 'off';
/** 床自己做的动作各归哪一样；按键带来的和停下的没有可调整的 */
const WAY: Partial<Record<LogWhat, LevelKey>> = { ramp: 'light', weak: 'vibe', strong: 'vibe', melody: 'sound', tone: 'sound', move: 'move', floorOn: 'floor' };
export const wayOf = (what: LogWhat): LevelKey | null => WAY[what] ?? null;
export const waysOf = (e: LogEntry): { what: LogWhat; way: LevelKey }[] => e.what.flatMap((what) => (WAY[what] ? [{ what, way: WAY[what] }] : []));

export const levelOf = (app: AppSettings, way: LevelKey): Level => ((way === 'floor' ? app.nightLight : app.on[way]) ? (app.half[way] ? 'half' : 'full') : 'off');
/** 改一样的下次。四样唤醒方式里只剩它一样开着时停不掉，返回 null */
export function withLevel(app: AppSettings, way: LevelKey, level: Level): AppSettings | null {
  const half = { ...app.half, [way]: level === 'half' };
  if (way === 'floor') return { ...app, half, nightLight: level !== 'off' };
  const on = { ...app.on, [way]: level !== 'off' };
  return WAKE_ORDER.some((k) => on[k]) ? { ...app, half, on } : null;
}
/** 那一晚这一样是按多少做的 */
export const doneAt = (e: LogEntry, what: LogWhat): Level => (e.half?.includes(what) ? 'half' : 'full');
/** 下次和那一晚不一样的几样 */
export const changedIn = (app: AppSettings, e: LogEntry): { way: LevelKey; level: Level }[] =>
  waysOf(e).flatMap(({ what, way }) => {
    const level = levelOf(app, way);
    return level === doneAt(e, what) ? [] : [{ way, level }];
  });
/** 怎么写：几样改得一样就写成一句，ways 为空 = 这一刻的每一样都是；改得不一样返回 null */
export function sameLevel(e: LogEntry, list: readonly { way: LevelKey; level: Level }[]): { ways: LevelKey[]; level: Level } | null {
  if (list.length === 0 || list.some((x) => x.level !== list[0].level)) return null;
  return { ways: list.length === waysOf(e).length ? [] : list.map((x) => x.way), level: list[0].level };
}
