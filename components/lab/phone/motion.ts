import { springAt, springTrack, type Spring } from '../../../src/lib/sleep/app-motion';

/**
 * 一个数（0 = 原位，1 = 已经离开）带着几个元素一起动。
 * 走的时候把整条弹簧采成关键帧交给浏览器的合成器播，主线程在画床的时候过渡也不掉帧；
 * 随时能接住：read() 按这根弹簧的式子算出此刻的位置和速度，下一段从这里接着走。
 */
export type Paint = (x: number) => readonly { el: HTMLElement | null | undefined; css: { transform?: string; opacity?: string } }[];

/** 手机屏正在过渡，或者手正拖着：床那边这时少画几帧，让出主线程 */
let busyUntil = 0;
/** 没有走 Slide 的动作（尺子）自己报一声 */
export const holdBusy = (ms: number): void => {
  busyUntil = Math.max(busyUntil, performance.now() + ms);
};
export const phoneBusy = (): boolean => performance.now() < busyUntil;

export const prefersReduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Slide {
  private paint: Paint = () => [];
  private x = 0;
  private anims: Animation[] = [];
  private run: { s: Spring; from: number; to: number; v0: number } | null = null;

  bind(paint: Paint): void {
    this.paint = paint;
  }
  get moving(): boolean {
    return this.run !== null;
  }
  read(): { x: number; v: number } {
    const r = this.run;
    if (!r) return { x: this.x, v: 0 };
    return springAt(r.s, r.from, r.to, r.v0, Number(this.anims[0]?.currentTime ?? 0) / 1000);
  }
  private drop(): void {
    this.run = null;
    for (const a of this.anims) {
      a.onfinish = null;
      a.cancel();
    }
    this.anims = [];
  }
  /** 停在这里（拖动时每一下都走这里） */
  set(x: number): void {
    if (x !== this.x) busyUntil = Math.max(busyUntil, performance.now() + 120);
    this.x = x;
    for (const { el, css } of this.paint(x)) if (el) Object.assign(el.style, css);
    this.drop();
  }
  /** eps：差多少算停稳（0–1 的量给 0.5 / 屏宽，像素的量给 0.5） */
  to(target: number, s: Spring, { v = 0, eps, done }: { v?: number; eps: number; done?: () => void }): void {
    const { x: from } = this.read();
    if (prefersReduced() || (Math.abs(from - target) < eps && Math.abs(v) < eps * 10)) {
      this.set(target);
      done?.();
      return;
    }
    const { xs, seconds } = springTrack(s, from, target, v, eps);
    const steps = xs.map((x) => this.paint(x));
    const next: Animation[] = [];
    steps[0].forEach(({ el }, i) => {
      if (!el) return;
      next.push(el.animate(steps.map((p) => ({ ...p[i].css })), { duration: seconds * 1000, easing: 'linear', fill: 'both' }));
    });
    this.drop();
    if (next.length === 0) {
      this.set(target);
      done?.();
      return;
    }
    this.anims = next;
    this.run = { s, from, to: target, v0: v };
    busyUntil = Math.max(busyUntil, performance.now() + seconds * 800);
    next[0].onfinish = () => {
      this.set(target);
      done?.();
    };
  }
  stop(): void {
    this.set(this.read().x);
  }
}
