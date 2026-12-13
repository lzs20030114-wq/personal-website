/**
 * Lab 3-1 画床架用的两样小工具（2026-12-13）。几何全在 frame-scene.ts（与床架立体查看页、核对脚本同一份），这里不画东西。
 *
 * 床架约 90 个件里，大多数刚性地跟着某一块板走（或者不动），只要在平放时建一次、上传一次，之后每帧换这块板的变换；
 * 会伸缩、自己转或滑动的每帧现建：三根推杆、翻身杠杆、两根凸轮轴、四根锥销。
 * 这个分法由 frame-scene.test.ts 逐个姿态核对（平放时的件经跟随体的变换，与该姿态下现建的件逐点相同）。
 */
import type { V3 } from './backrest';
import type { Map3 } from './frame-scene';

/** 每帧要现建的件 */
export const isLiveGeom = (_id: number, body: string, pin: boolean | undefined): boolean =>
  body.startsWith('act:') || body === 'lever' || body.startsWith('cam-') || pin !== undefined;

/**
 * 刚体变换拆成 3×3（行主序）与平移。采样点都放在床板面以下（z = −1、−2）：小腿板的变换（backrest.ts 的 legXf）
 * 在床板面以下是刚体，以上为了床垫另做了过渡；床架的件全在床板面以下。
 */
export function rigidOf(map: Map3): { R: number[]; o: V3 } {
  const q0 = map([0, 0, -1]);
  const d = (q: V3) => [q[0] - q0[0], q[1] - q0[1], q[2] - q0[2]];
  const cx = d(map([1, 0, -1])), cy = d(map([0, 1, -1])), mz = d(map([0, 0, -2]));
  const cz = [-mz[0], -mz[1], -mz[2]];
  const R = [cx[0], cy[0], cz[0], cx[1], cy[1], cz[1], cx[2], cy[2], cz[2]];
  // o = map(q) − R·q，q = (0, 0, −1)
  return { R, o: [q0[0] + cz[0], q0[1] + cz[1], q0[2] + cz[2]] };
}
