/**
 * 一遍用于唤醒的床体动作的步序（2026-12-10）：Lab 3-1 的台架、床架机构的立体模型（frame-scene.ts）
 * 与它的查看页、核对脚本共用这一份，各自只配自己的步名。
 *
 * 腿 10° → 上身 30° → 翻身杠杆顶上 → 拔出锥销 → 向一侧翻 20° → 停住 → 翻回 → 插销、杠杆退开 → 放背 → 放腿。
 * 时长取自 项目三_床架机构设计.md；lever、pin 是 0…1 的进度（杠杆顶到位、锥销拔出），板不跟着它们动。
 */
import { GETUP } from './backrest';

export type WakeAct = '' | 'knee' | 'back' | 'lever' | 'pins' | 'tip';
export type WakePose = { knee: number; back: number; tip: number; lever: number; pin: number };
export type WakeStep = { dur: number; to: Partial<WakePose>; act: WakeAct };

export const WAKE_STEPS: readonly WakeStep[] = [
  { dur: 1.5, to: {}, act: '' },
  { dur: 5, to: { knee: GETUP.knee }, act: 'knee' },
  { dur: 7, to: { back: GETUP.back }, act: 'back' },
  { dur: 1.5, to: { lever: 1 }, act: 'lever' },
  { dur: 1.5, to: { pin: 1 }, act: 'pins' },
  { dur: 7, to: { tip: GETUP.tip }, act: 'tip' },
  { dur: 2.5, to: {}, act: '' },
  { dur: 5, to: { tip: 0 }, act: 'tip' },
  { dur: 1.5, to: { pin: 0, lever: 0 }, act: 'pins' },
  { dur: 5, to: { back: 0 }, act: 'back' },
  { dur: 5, to: { knee: 0 }, act: 'knee' },
];
export const WAKE_T = WAKE_STEPS.reduce((a, s) => a + s.dur, 0);
export const WAKE_REST: WakePose = { knee: 0, back: 0, tip: 0, lever: 0, pin: 0 };
export const ease = (u: number) => u * u * (3 - 2 * u);

/** 第 t 秒的姿态与正在做的那一步。loop：过了末尾从头再来（台架循环播放）；否则停在末尾 */
export function wakePoseAt(t: number, loop = false): { pose: WakePose; stage: number } {
  let p: WakePose = { ...WAKE_REST };
  let rest = loop ? ((t % WAKE_T) + WAKE_T) % WAKE_T : Math.max(0, Math.min(WAKE_T, t));
  const last = WAKE_STEPS.length - 1;
  for (let i = 0; i <= last; i++) {
    const s = WAKE_STEPS[i];
    const end: WakePose = { ...p, ...s.to };
    if (rest <= s.dur || i === last) {
      const e = ease(Math.min(1, rest / s.dur));
      const q = { ...p };
      for (const k of Object.keys(q) as (keyof WakePose)[]) q[k] = p[k] + (end[k] - p[k]) * e;
      return { pose: q, stage: i };
    }
    rest -= s.dur;
    p = end;
  }
  return { pose: p, stage: last };
}
/** 第 i 步从第几秒开始 */
export const wakeStepStart = (i: number) => WAKE_STEPS.slice(0, i).reduce((a, s) => a + s.dur, 0);
