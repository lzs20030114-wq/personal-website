/**
 * 伞式做法的画法（2026-12-15）：一台单元的剖面在上、平面在下，上下对位。
 * 演示页（demo.ts）与静态图（draft.mjs）共用这一份，几何全取 src/lib/space/unit-umbrella.ts。
 * 画的是方案示意，没有做过样件。坐标单位毫米，线宽用 non-scaling-stroke 按像素给。
 */
import { UMBRELLA, STROKE, bandAngle, clipHeight, layerBase, ribPose, rootHeight, tierOf, type RibPose } from '../../src/lib/space/unit-umbrella';
import profiles from './engine-profile.json';

export const INK = '#222';
export const MUTE = '#8a847a';
export const HAIR = '#cfc8ba';
export const PAPER = '#fbfaf7';
export const GREEN = '#2f7d5b'; // 布里变成台面的那段（贴板条的伞骨）
export const KEY = '#e06b3d'; // 撑杆（原来的键）

export interface UnitView {
  /** 芯缩短走了多少：0 收起 … 1 成台 */
  open: number;
  /** 每条带让路提了多少（0 … 1） */
  lifts: ArrayLike<number>;
  layers: 1 | 2;
  /** 两层时上层另外提了多少（半圈有顶 = 朝座位那半圈的上层不张开） */
  upper?: ArrayLike<number>;
  /** 剖面切过第几条带（它和对面那条） */
  cut: number;
  /** 底布贴着撑杆（作者未定，默认不画） */
  soffit?: boolean;
  /** 叠上引擎里成形后的剖面 */
  engine?: boolean;
  /** 平面上给每条带铺一块可点的扇形（演示页用） */
  hit?: boolean;
}

const { STATION, COUNT, H } = UMBRELLA;
const f = (v: number) => (Math.round(v * 10) / 10).toString();
const HALF_W = STATION + UMBRELLA.RIBS[2] + 46;

export function extent(layers: 1 | 2): { halfW: number; secTop: number; secBottom: number } {
  return { halfW: HALF_W, secTop: clipHeight(0, layers) + 110, secBottom: -64 };
}

const liftOf = (v: UnitView, i: number, layer: number) => {
  const base = v.lifts[i] ?? 0;
  return layer === 1 ? Math.max(base, v.upper?.[i] ?? 0) : base;
};
const poseOf = (v: UnitView, i: number, layer: number): RibPose => ribPose(rootHeight(v.open, liftOf(v, i, layer)), UMBRELLA.RIBS[tierOf(i)]);

/** 剖面：y 朝上（外面套 scale(1,-1)），x = 0 是单元的轴 */
export function sectionSvg(v: UnitView): string {
  const ext = extent(v.layers);
  const clipY = clipHeight(v.open, v.layers);
  const tubeTop = layerBase(v.layers - 1) + H + STROKE + 24;
  const tubeR = STATION - 9;
  let g = '';
  // 轴线、吊杆
  g += `<line x1="0" y1="${ext.secBottom + 14}" x2="0" y2="${ext.secTop}" stroke="${HAIR}" stroke-width="1" stroke-dasharray="14 4 2 4"/>`;
  g += `<rect x="-17" y="${f(clipY + 44)}" width="34" height="${f(ext.secTop - clipY - 44)}" fill="${PAPER}" stroke="${MUTE}" stroke-width="1"/>`;
  // 带竖槽的筒（根在槽里滑）
  g += `<rect x="${-tubeR}" y="0" width="${2 * tubeR}" height="${f(tubeTop)}" fill="#f3f0e8" stroke="${HAIR}" stroke-width="1"/>`;
  // 下夹环
  g += `<rect x="${-(STATION + 16)}" y="-40" width="${2 * (STATION + 16)}" height="40" fill="#ece8de" stroke="${INK}" stroke-width="1.2"/>`;
  for (const side of [1, -1]) {
    const i = (v.cut + (side > 0 ? 0 : COUNT / 2)) % COUNT;
    const tier = tierOf(i);
    const X = (x: number) => f(side * (STATION + x));
    for (let k = 0; k < v.layers; k++) {
      const base = layerBase(k);
      const p = poseOf(v, i, k);
      // 引擎里成形后的剖面
      if (v.engine) {
        const prof = v.layers === 2 ? profiles.dual[tier][1 - k] : profiles.single[tier];
        g += `<polyline points="${prof.map(([x, y]) => `${X(x)},${f(base + y)}`).join(' ')}" fill="none" stroke="${MUTE}" stroke-width="1" stroke-dasharray="2 3"/>`;
      }
      // 止挡
      g += `<line x1="${X(-9)}" y1="${f(base + H - 5)}" x2="${X(9)}" y2="${f(base + H - 5)}" stroke="${INK}" stroke-width="2.4"/>`;
      // 带：根往上到上夹环的卷轴。下层的根另挂一根绳
      if (k === v.layers - 1) g += `<line x1="${X(0)}" y1="${f(base + p.d)}" x2="${X(0)}" y2="${f(clipY)}" stroke="${INK}" stroke-width="1.3"/>`;
      else g += `<line x1="${X(-5)}" y1="${f(base + p.d)}" x2="${X(-5)}" y2="${f(clipY)}" stroke="${MUTE}" stroke-width="1" stroke-dasharray="5 4"/>`;
      // 底布（可选）
      if (v.soffit) {
        // 画在撑杆下面一点，免得和撑杆叠成一条线
        g += `<polyline points="${X(0)},${f(base - 14)} ${X(p.joint.x)},${f(base + p.joint.y - 16)} ${X(p.tip.x)},${f(base + p.tip.y - 16)}" fill="none" stroke="${GREEN}" stroke-width="1.4" stroke-dasharray="6 4"/>`;
      }
      // 撑杆
      g += `<line x1="${X(0)}" y1="${f(base)}" x2="${X(p.joint.x)}" y2="${f(base + p.joint.y)}" stroke="${KEY}" stroke-width="2.6" stroke-linecap="round"/>`;
      // 伞骨（贴板条的那段带）
      g += `<line x1="${X(0)}" y1="${f(base + p.d)}" x2="${X(p.tip.x)}" y2="${f(base + p.tip.y)}" stroke="${GREEN}" stroke-width="5" stroke-linecap="round"/>`;
      // 三个铰
      g += `<circle cx="${X(0)}" cy="${f(base)}" r="6.5" fill="${PAPER}" stroke="${KEY}" stroke-width="1.6"/>`;
      g += `<circle cx="${X(p.joint.x)}" cy="${f(base + p.joint.y)}" r="6.5" fill="${PAPER}" stroke="${KEY}" stroke-width="1.6"/>`;
      g += `<rect x="${f(side * STATION - 9)}" y="${f(base + p.d - 9)}" width="18" height="18" fill="${INK}"/>`;
    }
    // 卷轴
    g += `<circle cx="${X(0)}" cy="${f(clipY + 20)}" r="13" fill="${PAPER}" stroke="${INK}" stroke-width="1.3"/>`;
  }
  // 上夹环
  g += `<rect x="${-(STATION + 22)}" y="${f(clipY)}" width="${2 * (STATION + 22)}" height="44" fill="none" stroke="${INK}" stroke-width="1.2"/>`;
  return g;
}

/** 平面：转到剖切线水平（切过的那条带朝右），x 右 y 下 */
export function planSvg(v: UnitView): string {
  const rot = -bandAngle(v.cut);
  const at = (i: number, r: number) => {
    const a = bandAngle(i) + rot;
    return [r * Math.cos(a), -r * Math.sin(a)] as const;
  };
  const P = (i: number, r: number) => at(i, r).map(f).join(',');
  let g = '';
  // 方台的外形（引擎里成形后的那只 690 方台）
  const a = 345;
  const corners = [0, 1, 2, 3].map((q) => {
    const ang = Math.PI / 4 + (q * Math.PI) / 2 + rot;
    return `${f(a * Math.SQRT2 * Math.cos(ang))},${f(-a * Math.SQRT2 * Math.sin(ang))}`;
  });
  g += `<polygon points="${corners.join(' ')}" fill="none" stroke="${HAIR}" stroke-width="1" stroke-dasharray="5 4"/>`;
  // 剖切线
  g += `<line x1="${-HALF_W + 6}" y1="0" x2="${HALF_W - 6}" y2="0" stroke="${MUTE}" stroke-width="1" stroke-dasharray="14 4 2 4"/>`;
  for (const k of v.layers === 2 ? [0, 1] : [0]) {
    const top = k === v.layers - 1;
    const poses = Array.from({ length: COUNT }, (_, i) => poseOf(v, i, k));
    const lifts = Array.from({ length: COUNT }, (_, i) => liftOf(v, i, k));
    const tipR = (i: number) => STATION + poses[i].tip.x;
    const op = top ? 1 : 0.38;
    // 带间的布：只缝在自己这根伞骨上、搭在旁边那根上，所以一边折起来时这一块跟着走、露出缺口
    for (let i = 0; i < COUNT; i++) {
      const j = (i + 1) % COUNT;
      if (Math.abs(lifts[i] - lifts[j]) > 0.02) continue;
      g += `<polygon points="${P(i, STATION)} ${P(i, tipR(i))} ${P(j, tipR(j))} ${P(j, STATION)}" fill="${GREEN}" fill-opacity="${0.13 * op}" stroke="none"/>`;
      g += `<line x1="${f(at(i, tipR(i))[0])}" y1="${f(at(i, tipR(i))[1])}" x2="${f(at(j, tipR(j))[0])}" y2="${f(at(j, tipR(j))[1])}" stroke="${INK}" stroke-opacity="${op}" stroke-width="1"/>`;
    }
    for (let i = 0; i < COUNT; i++) {
      const [x0, y0] = at(i, STATION);
      const [x1, y1] = at(i, tipR(i));
      g += `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke="${GREEN}" stroke-opacity="${op}" stroke-width="${top ? 3.6 : 2.4}" stroke-linecap="round"/>`;
      if (top) {
        const [xj, yj] = at(i, STATION + poses[i].joint.x);
        g += `<circle cx="${f(xj)}" cy="${f(yj)}" r="4.5" fill="${PAPER}" stroke="${KEY}" stroke-width="1.4"/>`;
      }
    }
  }
  // 芯与二十个卷轴
  g += `<circle cx="0" cy="0" r="${STATION - 9}" fill="#f3f0e8" stroke="${HAIR}" stroke-width="1"/>`;
  for (let i = 0; i < COUNT; i++) {
    const [x, y] = at(i, STATION);
    const lifted = liftOf(v, i, v.layers - 1) > 0.5;
    g += `<rect x="${f(x - 6)}" y="${f(y - 6)}" width="12" height="12" fill="${lifted ? PAPER : INK}" stroke="${INK}" stroke-width="1.2"/>`;
  }
  if (v.hit) {
    const half = Math.PI / COUNT;
    for (let i = 0; i < COUNT; i++) {
      const a0 = bandAngle(i) + rot - half;
      const a1 = bandAngle(i) + rot + half;
      const r0 = 30;
      const r1 = HALF_W - 4;
      const pt = (r: number, ang: number) => `${f(r * Math.cos(ang))},${f(-r * Math.sin(ang))}`;
      g += `<polygon data-band="${i}" points="${pt(r0, a0)} ${pt(r1, a0)} ${pt(r1, a1)} ${pt(r0, a1)}" fill="#000" fill-opacity="0" style="cursor:pointer"/>`;
    }
  }
  return g;
}

/** 剖面在上、平面在下拼成一张：返回内容与毫米为单位的宽高 */
export function unitSvg(v: UnitView): { body: string; w: number; h: number; secH: number } {
  const ext = extent(v.layers);
  const secH = ext.secTop - ext.secBottom;
  const gap = 36;
  const body =
    `<g class="u" transform="translate(${HALF_W},${f(ext.secTop)}) scale(1,-1)">${sectionSvg(v)}</g>` +
    `<g class="u" transform="translate(${HALF_W},${f(secH + gap + HALF_W)})">${planSvg(v)}</g>`;
  return { body, w: 2 * HALF_W, h: secH + gap + 2 * HALF_W, secH };
}

export const UNIT_CSS = '.u *{vector-effect:non-scaling-stroke}';
