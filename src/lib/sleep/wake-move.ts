import { GETUP } from './backrest';
import type { Act } from './frame-scene';

/**
 * 一遍床体动作：腿 10° → 上身 30° → 向一侧翻 20° → 停住 → 依次放平。动作的作用是唤醒，做完就放平，人一直躺着。
 * 2026-12-10 按床架机构设计（项目三_床架机构设计.md 第七版，立体查看页的 SEQ，几何在 frame-scene.ts）改：
 * 翻之前停 3 s（杠杆顶上、锥销拔出，板不动），放平按倒过来的顺序一步一步来（先翻回、锁上，再放背、放腿），
 * 时长与那边逐段相同；只把机构那两步并成一段、不写零件。
 *
 * 2026-12-15 从 components/lab/BackrestBench.tsx 原样搬出来：Lab 3-1 自己循环播放用它，
 * Lab 3-2 的模拟器按「这一遍动作开始了几秒」取姿态也用它，两台的动作是同一份。
 */
export type MovePose = { knee: number; back: number; tip: number };
export type MoveStep = { to: Partial<MovePose>; dur: number; zh: string; en: string };
export const SEQ: readonly MoveStep[] = [
  { to: {}, dur: 1.5, zh: '平躺', en: 'Flat' },
  { to: { knee: GETUP.knee }, dur: 5, zh: '1 · 腿抬起 10°', en: '1 · Legs raised 10°' },
  { to: { back: GETUP.back }, dur: 7, zh: '2 · 上身抬起 30°', en: '2 · Upper body raised 30°' },
  { to: {}, dur: 3, zh: '翻之前先解锁', en: 'Unlocking the tilt' },
  { to: { tip: GETUP.tip }, dur: 7, zh: '3 · 向一侧翻转 20°', en: '3 · Tilted 20° to one side' },
  { to: {}, dur: 2.5, zh: '停住', en: 'Hold' },
  { to: { tip: 0 }, dur: 5, zh: '4 · 翻回', en: '4 · Tilted back' },
  { to: {}, dur: 1.5, zh: '锁上', en: 'Locked' },
  { to: { back: 0 }, dur: 5, zh: '5 · 放下上身', en: '5 · Upper body lowered' },
  { to: { knee: 0 }, dur: 5, zh: '6 · 放下腿', en: '6 · Legs lowered' },
];
/** 一遍动作的总时长（秒） */
export const SEQ_T = SEQ.reduce((a, s) => a + s.dur, 0);
export const ease = (u: number) => u * u * (3 - 2 * u);

/** 第 t 秒的姿态。t 按一遍的时长取模：Lab 3-1 靠它循环；只要一遍的调用方自己判断 t 在不在 [0, SEQ_T) 里 */
export function poseAt(t: number): { pose: MovePose; stage: number; u: number } {
  let p: MovePose = { knee: 0, back: 0, tip: 0 };
  let rest = ((t % SEQ_T) + SEQ_T) % SEQ_T;
  for (let i = 0; i < SEQ.length; i++) {
    const s = SEQ[i];
    const end: MovePose = { ...p, ...s.to };
    if (rest <= s.dur) {
      const u = Math.min(1, rest / s.dur);
      const e = ease(u);
      return {
        pose: { knee: p.knee + (end.knee - p.knee) * e, back: p.back + (end.back - p.back) * e, tip: p.tip + (end.tip - p.tip) * e },
        stage: i,
        u,
      };
    }
    rest -= s.dur;
    p = end;
  }
  return { pose: p, stage: SEQ.length - 1, u: 1 };
}

export type MoveMech = { lever: number; pin: number; act: Act };
/**
 * 床架里随步序动、板不动的两样：翻身杠杆顶上去（lever 0→1）、锥销拔出（pin 0→1）。和立体查看页的步序逐段对应：
 * 「翻之前先解锁」那 3 s 前一半顶杠杆、后一半拔销，「锁上」那 1.5 s 两样一起退回。act = 这一步在出力的那一套件（上项目色）。
 */
export function mechAt(stage: number, u: number): MoveMech {
  const e = (a: number) => ease(Math.max(0, Math.min(1, a)));
  switch (stage) {
    case 1: return { lever: 0, pin: 0, act: 'knee' };
    case 2: return { lever: 0, pin: 0, act: 'back' };
    case 3: return u < 0.5 ? { lever: e(u * 2), pin: 0, act: 'lever' } : { lever: 1, pin: e(u * 2 - 1), act: 'pins' };
    case 4: case 6: return { lever: 1, pin: 1, act: 'tip' };
    case 5: return { lever: 1, pin: 1, act: '' };
    case 7: return { lever: 1 - e(u), pin: 1 - e(u), act: 'pins' };
    case 8: return { lever: 0, pin: 0, act: 'back' };
    case 9: return { lever: 0, pin: 0, act: 'knee' };
    default: return { lever: 0, pin: 0, act: '' };
  }
}
