'use client';

import { memo, useEffect, useState } from 'react';
import { BANDS, HALF, UF, pathOf, planOf, roundToSquare, type Pt } from '../../../../src/lib/site/figs/unit-forming';
import { Dim, Fig, type Lang } from './kit';
import './BandFold.css';
import './RoundSquare.css';

/**
 * 项目二 · 由圆到方（2026-12-07）：左边是平面，二十条布带围着芯；右上把这一圈从上边的正中剪开、摊平，一条布带一根竖条，
 * 竖条的长度就是它伸出多远，与平面同一比例，间距是布带在内切圆上的间距。虚线 = 圆台的外缘，紫 = 四角的四条布带。
 * 四角那条的长度用圆规量过去：以芯心为圆心把角点转到正上方，再水平引到竖条的顶。
 * 右下一排是由圆到方的五步，也是滑块的刻度（滑块在图框下，与第一步、最后一步对齐）。滑块只改每条布带伸出多远。
 * 长度取实验 2-7「由圆到方」的算法，半边长换成这台单元自己的（unit-forming.ts 的 roundToSquare）。
 */
const r1 = (v: number) => +v.toFixed(1);
/** 摊平的次序：从上边的正中剪开，顺时针；BANDS 的方位角是逆时针的 */
const ORDER = Array.from({ length: 20 }, (_, i) => (4 - i + 20) % 20);
const CORNERS = [2, 7, 12, 17];
const CIRCLE = roundToSquare(0)[0];
const STEPS = [0, 0.25, 0.5, 0.75, 1];

/** 平面：圆心、每米多少像素 */
function Plan({ u, cx, cy, k }: { u: number; cx: number; cy: number; k: number }) {
  const { rim, strips } = planOf(roundToSquare(u));
  const P = ([x, y]: Pt): Pt => [cx + x * k, cy - y * k];
  return (
    <g>
      <path className="rs-face" d={pathOf(rim, P, true)} />
      {strips.map((s, i) => (
        <path key={i} className={BANDS[i].tier === 2 ? 'rs-band rs-band--a' : 'rs-band'} d={pathOf(s, P, true)} />
      ))}
      <path className="l l--o" d={pathOf(rim, P, true)} />
      <circle className="rs-circle" cx={cx} cy={cy} r={r1(HALF * k)} style={{ opacity: Math.min(1, u * 5) }} />
      <circle className="l l--s rs-ring" cx={cx} cy={cy} r={r1(UF.ring * k)} />
      <circle className="uf-core" cx={cx} cy={cy} r={r1((UF.coreD / 2) * k)} />
    </g>
  );
}

/** 展开：二十根竖条立在 yb 上，第一根在 x0、间距 d、条宽 w；两头各多半个间距，正好是剪开的地方 */
function Unrolled({ u, x0, d, w, yb, k }: { u: number; x0: number; d: number; w: number; yb: number; k: number }) {
  const reach = roundToSquare(u);
  const x = (i: number) => r1(x0 + i * d);
  const y = (v: number) => r1(yb - v * k);
  const rim = `M${x(-0.5)} ${y(reach[4])}L${ORDER.map((b, i) => `${x(i)} ${y(reach[b])}`).join('L')}L${x(19.5)} ${y(reach[5])}`;
  return (
    <g>
      <path className="rs-face" d={`${rim}V${yb}H${x(-0.5)}Z`} />
      {ORDER.map((b, i) => (
        <rect key={b} className={BANDS[b].tier === 2 ? 'rs-band rs-band--a' : 'rs-band'} x={r1(x(i) - w / 2)} y={y(reach[b])} width={w} height={r1(reach[b] * k)} />
      ))}
      <path className="rs-circle" d={`M${x(-0.5)} ${y(CIRCLE)}H${x(19.5)}`} style={{ opacity: Math.min(1, u * 5) }} />
      <path className="l l--s" d={`M${x(-0.5)} ${yb}H${x(19.5)}`} />
      <path className="l l--f" d={`M${x(-0.5)} ${yb}V${y(reach[4])}M${x(19.5)} ${yb}V${y(reach[5])}`} />
      <path className="l l--o" d={rim} />
    </g>
  );
}

/** 五步里的一步：外轮廓、芯与四角的布带 */
const Step = memo(function Step({ u, x, y, k, on }: { u: number; x: number; y: number; k: number; on: number }) {
  const { rim, strips } = planOf(roundToSquare(u));
  const P = ([px, py]: Pt): Pt => [x + px * k, y - py * k];
  return (
    <g style={{ opacity: 0.42 + 0.58 * on }}>
      <path className="rs-band rs-band--a" d={CORNERS.map((i) => pathOf(strips[i], P, true)).join('')} />
      <path className="l" style={{ strokeWidth: 1 + 0.5 * on }} d={pathOf(rim, P, true)} />
      <circle className="l l--f" cx={x} cy={y} r={r1(UF.ring * k)} />
    </g>
  );
});

const T = {
  zh: {
    title: '由圆到方',
    meta: '示意 · 平面与展开同一比例',
    circle: '圆',
    square: '方',
    corner: '四角的布带',
    mid: '四边中部的布带',
    play: '播放',
    cap: '只改变每条布带伸出的长度，台面就由圆变方。',
    alt: '左边是单元的平面，二十条布带围着芯。右边把二十条布带摊平成一排竖条，竖条的长度是布带伸出的长度。圆台的二十条一样长，方台四角的四条伸出 0.36 米，四边中部的伸出 0.23 米。右下是由圆到方的五步。',
  },
  en: {
    title: 'From circle to square',
    meta: 'schematic · plan and unrolled view at one scale',
    circle: 'circle',
    square: 'square',
    corner: 'bands at the corners',
    mid: 'bands along the middle of the sides',
    play: 'Play',
    cap: 'Only the length each band extends changes, and the platform goes from a circle to a square.',
    alt: 'On the left a plan of the unit with twenty fabric bands around the core. On the right the twenty bands are unrolled into a row of bars whose lengths are how far each band extends. In the circle all twenty are equal. In the square the four bands at the corners extend 0.36 m and those along the middle of the sides 0.23 m. Below are five steps from circle to square.',
  },
} as const;

// 宽图
const W = 1072;
const H = 348;
const K = 312;
const CX = 148;
const CY = 186;
const YB = r1(CY - UF.ring * K);
const YT = r1(CY - HALF * K);
const YE = r1(CY + HALF * K);
const BD = r1((2 * Math.PI * HALF * K) / 20); // 布带在内切圆上的间距
const XR = 1038; // 展开图的右端、左端
const XL = r1(XR - 20 * BD);
const BX = XL + BD / 2;
// 五步：与展开图左右对齐，底边与平面的底边对齐
const SK = 126;
const SY = r1(YE - HALF * SK);
const SX = STEPS.map((_, i) => r1(XL + HALF * SK + ((XR - XL - 2 * HALF * SK) * i) / 4));
// 手机：一列
const PW = 350;
const PH = 506;
const PK = 336;
const PY = 148;
const PB = 436;

export function RoundSquare({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const [u, setU] = useState(1);
  const [run, setRun] = useState(false);
  // 按「播放」从圆走到方，走完停住
  useEffect(() => {
    if (!run) return;
    let raf = 0;
    let t0 = 0;
    const loop = (now: number) => {
      t0 ||= now;
      const q = Math.min(1, (now - t0) / 3200);
      setU(q * q * (3 - 2 * q));
      if (q < 1) raf = requestAnimationFrame(loop);
      else setRun(false);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [run]);
  const reach = roundToSquare(u);
  const rc = r1((UF.ring + reach[2]) * K);
  const d45 = r1(rc * Math.SQRT1_2);
  const bar = (i: number) => r1(BX + i * BD);
  const label = (tier: 0 | 2, x: number, y: number, anchor: 'start' | 'middle') => (
    <text className={tier ? 't a' : 't'} x={x} y={y} textAnchor={anchor}>
      {tier ? t.corner : t.mid}
      <tspan className="rs-num" dx={7}>
        {reach[tier].toFixed(2)} m
      </tspan>
    </text>
  );
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="v" cap={t.cap} className="uf-round">
      <div className="cf__live">
        <svg className="rs-wide" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.alt}>
          <path className="rs-proj" d={`M${CX} ${YB}H${XL}M${CX} ${YT}H${XL}`} />
          <path className="rs-arc" d={`M${CX + d45} ${CY - d45}A${rc} ${rc} 0 0 0 ${CX} ${r1(CY - rc)}H${bar(2)}`} />
          <Plan u={u} cx={CX} cy={CY} k={K} />
          {/* 从这里剪开 */}
          <path className="l l--f l--dash" d={`M${CX} ${YB}V${YT}`} />
          <Dim x1={r1(CX - HALF * K)} x2={r1(CX + HALF * K)} y={YE + 21} label="0.69 m" />
          <Unrolled u={u} x0={BX} d={BD} w={r1(UF.bandW * K)} yb={YB} k={K} />
          {label(2, bar(2), YB + 23, 'middle')}
          {label(0, bar(9.5), YB + 23, 'middle')}
          {STEPS.map((v, i) => (
            <Step key={v} u={v} x={SX[i]} y={SY} k={SK} on={Math.max(0, 1 - Math.abs(u - v) * 4)} />
          ))}
          <text className="n" x={SX[0]} y={YE + 25} textAnchor="middle">
            {t.circle}
          </text>
          <text className="n" x={SX[4]} y={YE + 25} textAnchor="middle">
            {t.square}
          </text>
        </svg>
        <svg className="rs-one" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={t.alt}>
          <Plan u={u} cx={PW / 2} cy={PY} k={PK} />
          <Dim x1={r1(PW / 2 - HALF * PK)} x2={r1(PW / 2 + HALF * PK)} y={r1(PY + HALF * PK + 21)} label="0.69 m" />
          <Unrolled u={u} x0={34 + 7.05} d={14.1} w={7} yb={PB} k={PK} />
          {label(2, 34, PB + 24, 'start')}
          {label(0, 34, PB + 45, 'start')}
        </svg>
      </div>
      <div className="cf__ctl rs-ctl">
        <button type="button" className="cf__btn" onClick={() => setRun(true)}>
          {t.play}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.005}
          value={u}
          aria-label={t.title}
          aria-valuetext={`${t.corner} ${reach[2].toFixed(2)} m`}
          onChange={(e) => {
            setRun(false);
            setU(+e.target.value);
          }}
        />
      </div>
    </Fig>
  );
}
