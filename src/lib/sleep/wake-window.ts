/**
 * 唤醒时间段：从开始唤醒到起床时间。App 里直接拖这一段，或者只定起床时间、由它往前推出这一段（作者 2026-12-16 定）。
 * 床在这一段里做什么没有变：开始时灯光渐亮，段内检测到体动就叫，到起床时间还没醒加上保底铃声（./night-sim.ts）。
 * 纯函数，零 DOM。尺子的画法（几何）也在这里，界面稿（scripts/sleep-app/ui/build.mjs）和站上的手机屏（components/lab/phone/Ruler.tsx）共用。
 */
export interface WakeWindow {
  /** 起床时间 = 时间段的终点：一天里的分钟数 */
  getUp: number;
  /** 时间段多长（分钟）：开始唤醒在起床时间前这么久 */
  lead: number;
}

export const WINDOW = {
  /** 5 分钟一格 */
  step: 5,
  /** 最短 15 分钟：再短，尺子上两头的把手就分不开。没有文献来源，待作者定 */
  min: 15,
  /** 最长 1 小时（作者 11-20 说的上限） */
  max: 60,
  /** 起床时间能设的范围 */
  first: 5 * 60,
  last: 12 * 60,
} as const;

const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
const grid = (x: number): number => Math.round(x / WINDOW.step) * WINDOW.step;

export const startOf = (w: WakeWindow): number => w.getUp - w.lead;
export const sameWindow = (a: WakeWindow, b: WakeWindow): boolean => a.getUp === b.getUp && a.lead === b.lead;

/** 拖时间段的哪里：中间整段移动，两头改长短 */
export type Grip = 'all' | 'start' | 'end';
/** 从 w 起拖了 d 分钟（可以带小数）。碰到范围就停住；拖一头时另一头不动 */
export function dragWindow(w: WakeWindow, grip: Grip, d: number): WakeWindow {
  if (grip === 'all') return { ...w, getUp: clamp(w.getUp + d, WINDOW.first, WINDOW.last) };
  if (grip === 'start') return { ...w, lead: clamp(w.lead - d, WINDOW.min, WINDOW.max) };
  const from = startOf(w);
  const getUp = clamp(w.getUp + d, Math.max(WINDOW.first, from + WINDOW.min), Math.min(WINDOW.last, from + WINDOW.max));
  return { getUp, lead: getUp - from };
}
/** 对到 5 分钟一格 */
export function snapWindow(w: WakeWindow): WakeWindow {
  const getUp = grid(w.getUp);
  return { getUp, lead: clamp(getUp - grid(startOf(w)), WINDOW.min, WINDOW.max) };
}
/** 只定起床时间：时间段跟着移，长度不变（没改过就是 30 分钟） */
export const windowTo = (w: WakeWindow, getUp: number): WakeWindow => dragWindow({ ...w, getUp }, 'all', 0);

/** 尺子：一次看得见 120 分钟，刻度 15 分钟一条，半小时写一个时刻 */
export const RULER = { span: 120, tick: 15, label: 30, origin: 3 * 60, end: 13 * 60 + 30 } as const;
/** 时间段放在正中时，尺子左边是几点 */
export const viewOf = (w: WakeWindow): number => w.getUp - w.lead / 2 - RULER.span / 2;
/** 时间段离尺子的边不到 margin 分钟时，尺子该挪到哪里；不用挪就原样返回 */
export function keepInView(view: number, w: WakeWindow, margin = 15): number {
  if (startOf(w) - view < margin || view + RULER.span - w.getUp < margin) return viewOf(w);
  return view;
}
/** 分钟数 → 尺子宽度的百分比 */
export const share = (min: number): number => (min / RULER.span) * 100;
/** 这一段里的刻度 */
export function marks(from: number = RULER.origin, to: number = RULER.end): { at: number; label: boolean }[] {
  const out: { at: number; label: boolean }[] = [];
  for (let m = Math.ceil(from / RULER.tick) * RULER.tick; m <= to; m += RULER.tick) out.push({ at: m, label: m % RULER.label === 0 });
  return out;
}
