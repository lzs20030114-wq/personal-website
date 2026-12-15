/**
 * Lab 3-2 手机屏的动效内核：一根弹簧、松手以后往哪边走、拉过头时的阻力。纯函数，零 DOM。
 * 怎么接到屏上在 components/lab/phone/motion.ts；各处用哪一组参数也写在这里，改手感只改这张表。
 *
 * 依据（项目三_App规划.md §13）：苹果 SwiftUI 的默认弹簧 response 0.55、阻尼比 1，不回弹；WWDC18「Designing Fluid Interfaces」：
 * 过渡随时能打断、能改向，松手以后接着手的速度走。下面的数是按手机屏的大小试出来的，比系统默认快一些。
 */
export interface Spring {
  /** 走完大半程要多少秒，越小越快 */
  response: number;
  /** 阻尼比：1 = 不回弹 */
  damping: number;
}

export const SPRING = {
  /** 进一屏、退一屏 */
  nav: { response: 0.4, damping: 1 },
  /** 浮层升起、收起；首次设置整屏盖上来、落下去 */
  sheet: { response: 0.42, damping: 1 },
  /** 滚轮停到最近的一格 */
  wheel: { response: 0.34, damping: 1 },
  /** 拉过头以后弹回来 */
  edge: { response: 0.46, damping: 1 },
} as const satisfies Record<string, Spring>;

/** 从 from 往 to 走，起步速度 v0（每秒），第 t 秒的位置与速度。阻尼比只支持 ≤ 1 */
export function springAt(s: Spring, from: number, to: number, v0: number, t: number): { x: number; v: number } {
  const w = (2 * Math.PI) / s.response;
  const d = from - to;
  if (t <= 0) return { x: from, v: v0 };
  if (s.damping >= 1) {
    const b = v0 + w * d;
    const e = Math.exp(-w * t);
    return { x: to + (d + b * t) * e, v: (b - w * (d + b * t)) * e };
  }
  const z = s.damping;
  const wd = w * Math.sqrt(1 - z * z);
  const b = (v0 + z * w * d) / wd;
  const e = Math.exp(-z * w * t);
  const c = Math.cos(wd * t);
  const n = Math.sin(wd * t);
  return { x: to + e * (d * c + b * n), v: e * ((b * wd - z * w * d) * c - (d * wd + z * w * b) * n) };
}

/** 停稳要多少秒：离终点不超过 eps，且之后不再超过 */
export function settleTime(s: Spring, from: number, to: number, v0: number, eps: number): number {
  const STEP = 1 / 120;
  let last = 0;
  for (let t = 0; t < 2; t += STEP) if (Math.abs(springAt(s, from, to, v0, t).x - to) > eps) last = t + STEP;
  return last;
}

/** 采成一串等间隔的位置，首尾精确。给浏览器当关键帧用：过渡由合成器播，主线程忙的时候也不掉帧 */
export function springTrack(s: Spring, from: number, to: number, v0: number, eps: number): { xs: number[]; seconds: number } {
  const seconds = Math.max(settleTime(s, from, to, v0, eps), 1 / 60);
  const n = Math.max(2, Math.ceil(seconds * 60));
  const xs = Array.from({ length: n + 1 }, (_, i) => springAt(s, from, to, v0, (seconds * i) / n).x);
  xs[0] = from;
  xs[n] = to;
  return { xs, seconds };
}

/** 松手以后照这个速度会滑到哪里（每毫秒剩 rate 的速度；v 每秒） */
export const project = (x: number, v: number, rate = 0.99): number => x + ((v / 1000) * rate) / (1 - rate);

/** 拉过头 over 像素时实际跟着走多少：越拉越重，永远到不了 dim */
export const rubber = (over: number, dim: number): number => (over === 0 ? 0 : Math.sign(over) * (1 - 1 / ((Math.abs(over) * 0.55) / dim + 1)) * dim);

/** 最近 80 毫秒里手走得多快（每秒）。手停住以后再松开是 0 */
export class VelocityMeter {
  private pts: { t: number; x: number }[] = [];
  add(t: number, x: number): void {
    this.pts.push({ t, x });
    while (this.pts.length > 2 && t - this.pts[0].t > 80) this.pts.shift();
  }
  read(now: number): number {
    const a = this.pts[0];
    const b = this.pts[this.pts.length - 1];
    if (!a || !b || now - b.t > 60 || b.t - a.t < 1) return 0;
    return ((b.x - a.x) / (b.t - a.t)) * 1000;
  }
}

/** 松手：退不退这一屏、收不收这张浮层。q 0 = 原位，1 = 已经离开。轻轻一甩（一秒走一屏半）就算 */
export const leaves = (q: number, v: number): boolean => project(q, v, 0.996) > 0.5;

/** 滚轮松手以后停在第几格 */
export const wheelRest = (pos: number, v: number, count: number): number => Math.max(0, Math.min(count - 1, Math.round(project(pos, v, 0.994))));
