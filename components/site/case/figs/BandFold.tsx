'use client';

import { useState, type CSSProperties, type PointerEvent } from 'react';
import { UF, bandAt, pathOf, type Band, type Pt } from '../../../../src/lib/site/figs/unit-forming';
import { Dim, Fig, Tag, type Lang } from './kit';
import { Arrow, LowerEnd, UpperEnd, corePath } from './BandFold.parts';
import './BandFold.css';

/**
 * 项目二 · 一条布带怎样折成台面（2026-12-07）：一条布带的立面，从左到右四步，下端在同一条线上。
 * 横向的位置就是芯缩短了多少，所以上端与折叠处上根走过的路是两条平行的斜线，斜线与下面那条水平线之间的口最后合成台厚。
 * 紫线 = 布上折成台面的那一段；扣子成对：弧线 → 虚线 → 实线，其中一对画重，四步里都认得出，指针移到别的扣子上就换那一对。
 * 画的是四角的布带。起止尺寸实测，中间是示意（unit-forming.ts）。
 */
const K = 310; // 像素 / 米
const W = 1072;
const H = 534;
const Y0 = 462; // 下端
const XA = 110; // 第一步与最后一步的轴线
const XB = 826;
const Q = [0, 0.38, 0.71, 1];
/** 平时画重的那一对 */
const PICK = 5;

const r1 = (v: number) => +v.toFixed(1);
const coreOf = (q: number) => UF.band + (UF.core1 - UF.band) * q;
const axis = (q: number) => XA + (XB - XA) * q;
const toPx = (q: number) => ([x, y]: Pt): Pt => [axis(q) + (UF.ring + x) * K, Y0 - y * K];

const STEPS = Q.map((q) => {
  const b = bandAt(coreOf(q));
  const to = toPx(q);
  const xb = r1(axis(q) + UF.ring * K);
  return { b, to, x: axis(q), xb, xl: r1(axis(q) - 10), xr: xb + 6, top: r1(Y0 - b.core * K), ya: r1(Y0 - b.ya * K), yd: r1(Y0 - b.yd * K), xo: r1(xb + b.R * K), pins: b.pairs.map((p) => p.map(to) as [Pt, Pt]) };
});
/** 同一点在各步之间走过的路 */
const trail = (pick: (b: Band) => Pt) => pathOf(Array.from({ length: 41 }, (_, i) => toPx(i / 40)(pick(bandAt(coreOf(i / 40))))), (p) => p);
const TRAILS = trail((b) => [0, b.core]) + trail((b) => [0, b.ya]) + trail((b) => [0, b.yd]);

const T = {
  zh: {
    title: '一条布带的折叠',
    meta: '示意 · 紫线折成台面',
    steps: ['扣子成对', '芯缩短，布带外鼓', '扣子靠拢', '扣合成台'],
    core: '芯',
    band: '布带',
    top: '台面',
    cap: '布带的长度不变，芯缩短的长度折成台面的上下两层。',
    alt: '一条布带从左到右的四步。第一步布带贴着芯拉直，十对扣子排在上面。第二步芯缩短，多出来的布带向外鼓。第三步上下两颗扣子靠拢。第四步十对扣子扣合，布带折成伸出 0.36 米、厚 6.5 厘米的台面。',
  },
  en: {
    title: 'Folding of one fabric band',
    meta: 'schematic · violet line becomes the platform surface',
    steps: ['Fasteners in pairs', 'Core shortens, band bulges', 'Fasteners close', 'Fastened into a platform'],
    core: 'core',
    band: 'fabric band',
    top: 'platform surface',
    cap: 'The band keeps its length. The length lost by the core folds into the upper and lower layers of the platform.',
    alt: 'One fabric band in four steps from left to right. First the band lies straight along the core with ten pairs of fasteners on it. Then the core shortens and the slack bulges outwards. Then the two fasteners of each pair come close. Finally all ten pairs engage and the band is folded into a platform that projects 0.36 m and is 6.5 cm thick.',
  },
} as const;

export function BandFold({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const [pick, setPick] = useState(PICK);
  const s1 = STEPS[0];
  const s4 = STEPS[3];
  /** 指针落在哪一步，就取那一步里离它最近的一对 */
  const follow = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    const y = ((e.clientY - box.top) / box.height) * H;
    const k = STEPS.findIndex((s, i) => x > s.xb - 14 && x < (i ? s.xo + 14 : s.xb + 130) && y > s.ya - 14 && y < s.yd + 14);
    if (k < 0) return setPick(PICK);
    const s = STEPS[k];
    const far = s.pins.map(([p, q]) => Math.abs(k ? x - p[0] : Math.hypot(x - s.xb, y - (p[1] + q[1]) / 2) - (q[1] - p[1]) / 2));
    setPick(far.indexOf(Math.min(...far)));
  };
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="v" cap={t.cap} className="uf-band">
      <div className="cf__sheet cf__scroll" style={{ '--cf-min': '960px' } as CSSProperties}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.alt} onPointerMove={follow} onPointerLeave={() => setPick(PICK)}>
          <path className="uf-link" d={TRAILS} />
          <path className="l l--f" d={`M${s1.xl} ${Y0}H${s4.xr}`} />
          {STEPS.map((s, k) => (
            <g key={k}>
              {/* 底色先盖一层：走过的路只在两步之间露出来 */}
              <path className="fill-bg" d={`M${s.xl} ${s.top}H${s.xb}V${Y0}H${s.xl}Z${pathOf([...s.b.top, ...s.b.end, ...s.b.bottom], s.to, true)}`} />
              <path className="uf-core" d={corePath(s.x, s.top, Y0, K)} />
              {s.pins.map(([p, q], i) => {
                const r = r1((q[1] - p[1]) / 2);
                const on = i === pick ? ' uf-pair--pick' : '';
                return k === 0 ? (
                  <path key={i} className={`uf-pair${on}`} d={`M${s.xb} ${r1(p[1])}A${r} ${r} 0 0 1 ${s.xb} ${r1(q[1])}`} />
                ) : (
                  <path key={i} className={`uf-pair ${k < 3 ? 'uf-pair--dash' : 'uf-pair--on'}${on}`} d={`M${r1(p[0])} ${r1(p[1])}V${r1(q[1])}`} />
                );
              })}
              <path className="uf-cloth" d={`M${s.xb} ${s.top}V${s.ya}M${s.xb} ${s.yd}V${Y0}`} />
              <path className="uf-fold" d={pathOf([...s.b.end, ...s.b.bottom], s.to)} />
              <path className="uf-top" d={pathOf(s.b.top, s.to)} />
              {s.pins.map((pr, i) =>
                pr.map(([x, y], j) => <circle key={`${i}-${j}`} className={`uf-pin${k === 3 ? ' uf-pin--on' : ''}`} cx={r1(x)} cy={r1(y)} r={i === pick ? 3.2 : 1.9} />),
              )}
              <UpperEnd x1={s.xl} x2={s.xr} y={s.top} />
              <LowerEnd x1={s.xl} x2={s.xr} y={Y0} />
              <text className="n" x={s.xl} y={Y0 + 40}>
                {k + 1}
              </text>
              <text className="t" x={s.xl + 14} y={Y0 + 40}>
                {t.steps[k]}
              </text>
            </g>
          ))}
          {/* 往哪边动：上端往下，布带往外 */}
          {STEPS.slice(1, 3).map((s, k) => (
            <g key={k}>
              <Arrow x={s.xb} y={s.top - 12} dy={-30} />
              <Arrow x={s.xo + 38} y={(s.ya + s.yd) / 2} dx={-27} />
            </g>
          ))}
          <Tag at={[s1.x - 40, 104]} elbow={[s1.x - 36, 100]} to={[s1.x - 3, 100]} anchor="end">
            {t.core}
          </Tag>
          <Tag at={[s1.xb + 40, 104]} elbow={[s1.xb + 36, 100]} to={[s1.xb, 100]}>
            {t.band}
          </Tag>
          <text className="t a" x={(s4.xb + s4.xo) / 2} y={s4.ya - 14} textAnchor="middle">
            {t.top}
          </text>
          <Dim x1={s4.xb} x2={s4.xo} y={s4.yd + 24} label={`${UF.reach[2].toFixed(2)} m`} />
          <path className="dim" d={`M${s4.xo + 8} ${s4.ya}h10M${s4.xo + 8} ${s4.yd}h10`} />
          <text className="n" x={s4.xo + 25} y={(s4.ya + s4.yd) / 2 + 4}>
            {(UF.thick * 100).toFixed(1)} cm
          </text>
        </svg>
      </div>
    </Fig>
  );
}
