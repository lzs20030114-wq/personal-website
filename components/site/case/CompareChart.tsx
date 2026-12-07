'use client';

import { useState } from 'react';
import data from '../../../src/lib/space/cohabit-compare.data.json';
import { Fig, type Lang } from './figs/kit';
import './figs/CompareChart.css';

/**
 * 项目二「干预对人猫共处的影响」第一组比较（2026-12-07 重画）：可升降单元、没有单元的房间，各与固定层架相比。
 *
 * 数据 = `src/lib/space/cohabit-compare.data.json`，由 `scripts/cohabit/case-compare.mjs` 真跑出来
 * （三种人数 × 三种空间，每场 300 s，各 32 场），图与数表读同一份文件；只用正文讲到的那种引导（meet）。
 *
 * 画法：人数不同时秒数不能直接比，所以每种人数都以固定层架为 0，画差多少百分比，一把尺子。
 * 点 = 32 场平均的差，横线 = 差的 95% 区间，区间跨过 0 就是没有明显差别。
 * 只有可升降单元用项目色的实心点，没有单元的房间是灰色空心点；数直接写在点上。悬停或聚焦一行出秒数，数表在图下折叠。
 * 共触与绕行不画（作者 2026-11-28 定，共触不当指标）。
 */

type SpaceKey = 'live' | 'fixed' | 'empty';
type MetricKey = 'warmthS' | 'settled';
type Stat = { mean: Record<SpaceKey, number>; sd: Record<SpaceKey, number> };

const METRICS: MetricKey[] = ['warmthS', 'settled'];
const SPACES: SpaceKey[] = ['live', 'fixed', 'empty'];

const UI = {
  zh: {
    title: '与固定层架相比的差别',
    meta: '每场五分钟，各 32 场平均',
    space: { live: '可升降单元', fixed: '固定层架', empty: '没有单元的房间' } as Record<SpaceKey, string>,
    metric: { warmthS: '共处时间', settled: '猫坐卧停留的时间' } as Record<MetricKey, string>,
    scene: (p: number, c: number) => `${['三', '', '', '六', '', '', '', '', '', '十二'][p - 3]}名访客，${['一', '两', '三'][c - 1]}只猫`,
    interval: '横线为 95% 区间',
    cap: '单元为布置在房间中部的圆台，不作桌面。',
    sec: '秒',
    table: '数表（每场的秒数，平均 ± 标准差）',
    th: ['人与猫', '读数'],
  },
  en: {
    title: 'Difference from fixed shelves',
    meta: 'five-minute runs, mean of 32 per condition',
    space: { live: 'movable units', fixed: 'fixed shelves', empty: 'room without units' } as Record<SpaceKey, string>,
    metric: { warmthS: 'Time together', settled: 'Time cats spend sitting or lying' } as Record<MetricKey, string>,
    scene: (p: number, c: number) => `${p} visitors, ${c} ${c === 1 ? 'cat' : 'cats'}`,
    interval: 'line: 95% interval',
    cap: 'The units here are round platforms in the middle of the room and are not used as tabletops.',
    sec: 's',
    table: 'Table (seconds per run, mean ± SD)',
    th: ['People and cats', 'Reading'],
  },
} as const;

/* 几何（viewBox 单位 = px，一格 520 宽） */
const W = 520;
const X0 = 24;
const X1 = W - 24;
const LO = -35;
const HI = 50;
const ROW = 58;
const TOP = 34;
const x = (v: number) => X0 + ((v - LO) / (HI - LO)) * (X1 - X0);
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}%`;

/** 差的百分比与 95% 区间（两组独立样本，各 n 场） */
function diff(st: Stat, s: 'live' | 'empty', n: number) {
  const base = st.mean.fixed;
  const d = ((st.mean[s] - base) / base) * 100;
  const half = ((1.96 * Math.sqrt((st.sd[s] ** 2 + st.sd.fixed ** 2) / n)) / base) * 100;
  return { d, lo: Math.max(LO, d - half), hi: Math.min(HI, d + half) };
}

export function CompareChart({ id = 'FIG.12', lang = 'en' }: { id?: string; lang?: Lang }) {
  const ui = UI[lang];
  const [tip, setTip] = useState<string | null>(null);
  const scenes = (data.scenes as Array<{ people: number; cats: number; guides: Array<{ key: string; metrics: Record<MetricKey, Stat> }> }>).map((sc) => ({
    name: ui.scene(sc.people, sc.cats),
    m: (sc.guides.find((g) => g.key === 'meet') ?? sc.guides[0]).metrics,
  }));
  const H = TOP + ROW * scenes.length + 30;
  return (
    <Fig id={id} title={ui.title} meta={ui.meta} tone="v" className="cc" cap={ui.cap}>
      <div className="cc__legend">
        <span>
          <i className="cc__dot" />
          {ui.space.live}
        </span>
        <span>
          <i className="cc__dot cc__dot--o" />
          {ui.space.empty}
        </span>
        <span className="cc__int">{ui.interval}</span>
        <span className="cc__tip" aria-live="polite">
          {tip}
        </span>
      </div>
      <div className="cc__grid">
        {METRICS.map((mk) => (
          <div className="cf__sheet cc__cell" key={mk}>
            <span className="cc__t">{ui.metric[mk]}</span>
            <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={ui.metric[mk]}>
              {[-20, 20, 40].map((v) => (
                <g key={v}>
                  <line className="cc__tick" x1={x(v)} x2={x(v)} y1={TOP} y2={H - 26} />
                  <text className="n" x={x(v)} y={H - 8} textAnchor="middle">
                    {signed(v)}
                  </text>
                </g>
              ))}
              <line className="cc__zero" x1={x(0)} x2={x(0)} y1={TOP - 12} y2={H - 26} />
              <text className="n cc__base" x={x(0)} y={TOP - 18} textAnchor="middle">
                {ui.space.fixed}
              </text>
              {scenes.map((sc, i) => {
                const y = TOP + ROW * i;
                const st = sc.m[mk];
                const a = diff(st, 'live', data.seeds);
                const b = diff(st, 'empty', data.seeds);
                const read = `${sc.name} · ${SPACES.map((s) => `${ui.space[s]} ${Math.round(st.mean[s])} ${ui.sec}`).join(' · ')}`;
                return (
                  <g key={i} tabIndex={0} aria-label={read} onPointerEnter={() => setTip(read)} onPointerLeave={() => setTip(null)} onFocus={() => setTip(read)} onBlur={() => setTip(null)}>
                    <rect className="cc__hit" x={0} y={y} width={W} height={ROW} />
                    <text className="t cc__scene" x={X0 - 8} y={y + 17}>
                      {sc.name}
                    </text>
                    <path className="cc__bar" d={`M${x(a.lo)} ${y + 32}H${x(a.hi)}`} />
                    <circle className="cc__live" cx={x(a.d)} cy={y + 32} r={5.5} />
                    {/* 少于固定层架的写在左边，不压在零线上 */}
                    <text className="n cc__val" x={a.d < 0 ? x(a.lo) - 9 : x(a.hi) + 9} y={y + 36} textAnchor={a.d < 0 ? 'end' : 'start'}>
                      {signed(a.d)}
                    </text>
                    <path className="cc__bar cc__bar--o" d={`M${x(b.lo)} ${y + 47}H${x(b.hi)}`} />
                    <circle className="cc__empty" cx={x(b.d)} cy={y + 47} r={4} />
                  </g>
                );
              })}
            </svg>
          </div>
        ))}
      </div>
      <details className="cs-cmp__table">
        <summary>{ui.table}</summary>
        <table>
          <thead>
            <tr>
              {ui.th.map((h) => (
                <th key={h}>{h}</th>
              ))}
              {SPACES.map((s) => (
                <th key={s}>{ui.space[s]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {scenes.flatMap((sc) =>
              METRICS.map((mk) => (
                <tr key={`${sc.name}-${mk}`}>
                  <td>{sc.name}</td>
                  <td>{ui.metric[mk]}</td>
                  {SPACES.map((s) => (
                    <td key={s}>
                      {sc.m[mk].mean[s].toFixed(0)} ± {sc.m[mk].sd[s].toFixed(0)}
                    </td>
                  ))}
                </tr>
              )),
            )}
          </tbody>
        </table>
      </details>
    </Fig>
  );
}
