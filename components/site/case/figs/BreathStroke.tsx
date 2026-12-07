'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import DATA from '../../../../src/lib/site/figs/breath-stroke.json';
import { useInView, useReducedMotion } from '../hooks';
import { Fig, type Lang } from './kit';
import './BreathStroke.css';

/**
 * 项目一 · 一根中间轴带动五道环（2026-12-07，取代五格台架截图）：正面与侧面两张正投影，同一比例、同一条地线。
 * 左边五道拱叠在中轴上，选中的一道用绿线；齿轮转、上下两根齿条反向滑动，把两侧的内侧脚一起推向中间，拱顶随着往下走。
 * 右边是同一时刻的侧面：五道环按 85 mm 站位立在同一根中间轴上，细线连起环顶 = 机身的轮廓。虚线 = 张开时。
 * 环的位置由 scripts/case-draw/breath-stroke.mjs 取自站上的解算；齿轮齿条是示意（模数 1，齿数取技术参数，不打滑）。
 * 自己慢慢播放（8 秒一次张合），拖滑条就停；逐帧只改 SVG 属性，不进 React 状态。
 */
type Ring = { id: string; st: number; z: number; apex: number; in: number; out: number; back: number[][]; front: number[][]; hull: number[]; p: number[][] };
const RINGS = DATA.rings as Ring[];
const N = DATA.n;
const PERIOD = 8; // 秒，张开 → 折叠 → 张开
const START = 1; // S2，最高的一道

const T = {
  zh: {
    title: '一根中间轴带动五道环',
    meta: '正面与侧面 · 同一比例，mm · 虚线 = 张开 · 齿轮齿条示意',
    cap: '8 月起改用齿轮齿条。中间轴转动时，上下两根齿条朝相反的方向滑动，把两侧的拱脚一起推向中间。',
    apex: '拱顶',
    drive: '齿轮与齿条',
    shaft: '中间轴',
    open: '张开',
    fold: '折叠',
    play: '播放',
    pause: '暂停',
    pick: '选一道环',
    slide: '张合的位置，左端张开，右端折叠',
    alt: '五道呼吸环的正面和侧面线稿。中间轴上的齿轮带动上下两根齿条，把拱脚推向中间，五道环同时变窄变矮，机身的轮廓随之降低。',
  },
  en: {
    title: 'One central shaft moves all five rings',
    meta: 'front and side · one scale, mm · dashed = open · gear and racks schematic',
    cap: 'The drive was changed to a rack and pinion in August. As the central shaft turns, the upper and lower racks slide in opposite directions and push both feet towards the centre.',
    apex: 'apex',
    drive: 'gear and racks',
    shaft: 'central shaft',
    open: 'open',
    fold: 'folded',
    play: 'Play',
    pause: 'Pause',
    pick: 'Choose a ring',
    slide: 'Position, from open on the left to folded on the right',
    alt: 'Front and side line drawings of the five breathing rings. A gear on the central shaft drives an upper and a lower rack, which push the feet towards the centre. All five rings become narrower and lower at once, and the outline of the body sinks with them.',
  },
} as const;

/* ── 几何（毫米，y 向上，原点 = 中间轴的轴心，也在地线上） ── */
const f2 = (v: number) => v.toFixed(2);
/** 一道环在 u（0 张开 … 1 折叠）时的右半边节点 */
const at = (r: Ring, u: number) => {
  const f = Math.min(1, Math.max(0, u)) * N;
  const i = Math.min(N - 1, Math.floor(f));
  return r.p[i].map((v, j) => (v + (r.p[i + 1][j] - v) * (f - i)) / 10);
};
/** 节点编号：前一半是右半边，后一半是它的镜像 */
const node = (q: number[], j: number) => {
  const h = q.length / 2;
  return j < h ? `${f2(q[j * 2])} ${f2(q[j * 2 + 1])}` : `${f2(-q[(j - h) * 2])} ${f2(q[(j - h) * 2 + 1])}`;
};
const plates = (q: number[], tris: number[][]) => tris.map((t) => `M${t.map((j) => node(q, j)).join('L')}Z`).join('');
const pins = (q: number[]) => Array.from({ length: q.length }, (_, j) => `M${node(q, j)}h0`).join('');
const top = (q: number[]) => q.reduce((m, v, j) => (j % 2 && v > m ? v : m), 0);
/** 张开时的外轮廓：右外侧脚 → 拱顶 → 左外侧脚 */
const outline = (r: Ring) => {
  const q = at(r, 0);
  return `M${[...r.hull].reverse().map((j) => node(q, j)).join('L')}L${r.hull.slice(1).map((j) => node(q, q.length / 2 + j)).join('L')}`;
};

const BAR = 7.45; // 侧面：一道环两层板的总厚
const GEAR = [9.5, 9]; // 侧面：齿轮离环面多远、多宽（示意）
const RACK = 5; // 齿条齿根以上的厚度（示意）
/** 机身轮廓：沿五道环的顶边走 */
const profile = (tops: number[]) => RINGS.map((r, i) => `${r.st} ${f2(tops[i])}L${r.st + BAR} ${f2(tops[i])}`).join('L');

/** 齿轮：模数 1，齿顶 +1，齿根 −1.25，一个齿正对上方 */
const gearPath = (z: number) => {
  const a = (2 * Math.PI) / z;
  const pt = (h: number, th: number) => `${f2((z / 2 + h) * Math.sin(th))} ${f2((z / 2 + h) * Math.cos(th))}`;
  return `M${Array.from({ length: z }, (_, i) => [pt(-1.25, (i - 0.36) * a), pt(1, (i - 0.14) * a), pt(1, (i + 0.14) * a), pt(-1.25, (i + 0.36) * a)].join('L')).join('L')}Z`;
};
/** 上齿条（齿朝下），一端折下来连着拱脚。下齿条是它转 180°，齿数为奇数时错半个齿。整组画的时候左右翻过来，上齿条在左，与整机分解图一致 */
const rackPath = (r: Ring, shift: number) => {
  const R = r.z / 2;
  const foot = r.p[0][r.in * 2] / 10;
  const n1 = Math.ceil((foot - r.p[N][r.in * 2] / 10) / Math.PI) + 2;
  const x0 = shift - 3 * Math.PI;
  let d = `M${f2(x0)} ${f2(R + 1.25 + RACK)}H${f2(foot + 3)}V-3H${f2(foot - 3)}V${f2(R + 1.25)}`;
  for (let n = n1; n >= -3; n--) {
    const c = (n + 0.5) * Math.PI + shift;
    d += `H${f2(c + 1.2)}L${f2(c + 0.42)} ${f2(R - 1)}H${f2(c - 0.42)}L${f2(c - 1.2)} ${f2(R + 1.25)}`;
  }
  return `${d}H${f2(x0)}Z`;
};
/** 侧面看齿轮：看得见的那一半，每个齿一条横线，折叠时往下走 */
const sideTeeth = (g: Ring, turn: number) => {
  let d = '';
  for (let i = 0; i < g.z; i++) {
    const a = (i * 2 * Math.PI) / g.z - turn;
    if (Math.cos(a) > 0.02) d += `M${g.st + GEAR[0]} ${f2((g.z / 2 + 1) * Math.sin(a))}h${GEAR[1]}`;
  }
  return d;
};

/* ── 版面（像素）：桌面一排，手机上下两段。fx fy / sx sy = 正面与侧面的原点，dx = 高度尺寸线，dy = 地线以下多少放宽度尺寸线与环号 ── */
type Lay = { key: 'd' | 'm'; W: number; H: number; k: number; fx: number; fy: number; sx: number; sy: number; dx: number; dy: number; ty: number };
const DESK: Lay = { key: 'd', W: 1072, H: 452, k: 1.3, fx: 262, fy: 334, sx: 788, sy: 334, dx: 521, dy: 74, ty: 48 };
const PHONE: Lay = { key: 'm', W: 350, H: 584, k: 0.84, fx: 158, fy: 212, sx: 169, sy: 506, dx: 324, dy: 58, ty: 37 };

/** 位置 u、选中第 sel 道环时全部会变的属性；服务端首帧与逐帧更新用同一份 */
function frame(L: Lay, sel: number, u: number) {
  const qs = RINGS.map((r) => at(r, u));
  const r = RINGS[sel];
  const q = qs[sel];
  const tops = qs.map(top);
  const open = r.p[0];
  const apex = q[r.apex * 2 + 1];
  const foot = q[r.in * 2];
  const out = q[r.out * 2];
  const s = open[r.in * 2] / 10 - foot; // 齿条走过的距离
  const turn = s / (r.z / 2);
  const x1 = L.fx - out * L.k;
  const x2 = L.fx + out * L.k;
  const yd = L.fy + L.dy;
  const ya = L.fy - apex * L.k;
  const ym = (L.fy + ya) / 2;
  const gap = L.key === 'd' ? 13 : 19;
  const mid = r.st + BAR / 2;
  return {
    d: {
      ...Object.fromEntries(qs.flatMap((v, i) => [[`b${i}`, plates(v, RINGS[i].back)], [`f${i}`, plates(v, RINGS[i].front)], [`teeth${i}`, sideTeeth(RINGS[i], turn)]])),
      mainB: plates(q, r.back),
      mainF: plates(q, r.front),
      pins: pins(q),
      pinsIn: pins(q),
      trail: `M0 ${f2(open[r.apex * 2 + 1] / 10)}V${f2(apex)}M${f2(open[r.in * 2] / 10)} 0H${f2(foot)}M${f2(-open[r.in * 2] / 10)} 0H${f2(-foot)}`,
      feet: `M${f2(foot)} 0h0M${f2(-foot)} 0h0`,
      apex: `M0 ${f2(apex)}h0`,
      apexS: `M${f2(mid)} ${f2(apex)}h0`,
      body: `M${profile(tops)}`,
      area: `M${RINGS[0].st} 0L${profile(tops)}L${RINGS[4].st + BAR} 0Z`,
      wide: `M${f2(x1)} ${yd}H${L.fx - 21}M${L.fx + 21} ${yd}H${f2(x2)}M${f2(x1)} ${yd + 5}V${L.fy + 9}M${f2(x2)} ${yd + 5}V${L.fy + 9}`,
      high: `M${L.dx} ${L.fy}V${f2(ym + gap)}M${L.dx} ${f2(ym - gap)}V${f2(ya)}M${L.dx - 5} ${L.fy}h10M${L.dx - 5} ${f2(ya)}h10`,
      proj: L.key === 'd' ? `M${L.fx} ${f2(ya)}H${f2(L.sx + mid * L.k)}` : `M${L.fx} ${f2(ya)}H${L.dx + 5}`,
    } as Record<string, string>,
    transform: {
      gear: `rotate(${f2((turn * 180) / Math.PI)})`,
      rackA: `translate(${f2(-s)} 0)`,
      rackB: `translate(${f2(s)} 0) rotate(180)`,
      highG: `translate(${L.dx} ${f2(ym)})`,
    } as Record<string, string>,
    height: Object.fromEntries(tops.map((v, i) => [`bar${i}`, f2(v)])) as Record<string, string>,
    text: { wideN: String(Math.round(out * 2)), highN: String(Math.round(apex)) } as Record<string, string>,
  };
}

function Plate({ L, lang, sel, onPick }: { L: Lay; lang: Lang; sel: number; onPick: (i: number) => void }) {
  const t = T[lang];
  const r = RINGS[sel];
  const F = frame(L, sel, 0);
  const px = (mm: number) => +(L.sx + mm * L.k).toFixed(2);
  const desk = L.key === 'd';
  const from = `M0 ${r.p[0][r.apex * 2 + 1] / 10}h0M${r.p[0][r.in * 2] / 10} 0h0M${-r.p[0][r.in * 2] / 10} 0h0`;
  return (
    <svg className={`bs__svg bs__svg--${L.key}`} data-lay={L.key} viewBox={`0 0 ${L.W} ${L.H}`} role="img" aria-label={t.alt}>
      {/* 拱顶在两张图里同一个高度 */}
      <path data-k="proj" className="lead" d={F.d.proj} />

      {/* ── 正面 ── */}
      <g transform={`translate(${L.fx} ${L.fy}) scale(${L.k} ${-L.k})`}>
        {/* 地线；桌面版一直接到侧面的中间轴，两张图同一条地线 */}
        <path className="l l--f" d={`M-177 0H-21M21 0H${desk ? 226.5 : 177}`} />
        {/* 没选中的四道从后（S5）往前画，前面的板挡住后面的 */}
        {[4, 3, 2, 1, 0].map((i) => (
          <g key={i} className={i === sel ? 'bs__off' : undefined}>
            <path data-k={`b${i}`} className="l bs__thin" d={F.d[`b${i}`]} />
            <path data-k={`f${i}`} className="l bs__thin" d={F.d[`f${i}`]} />
          </g>
        ))}
        <path className="l l--a l--dash bs__ghost" d={outline(r)} />
        <g transform="scale(-1 1)">
          <g data-k="rackA" transform={F.transform.rackA}>
            <path className="l l--s bs__steel" d={rackPath(r, 0)} />
          </g>
          <g data-k="rackB" transform={F.transform.rackB}>
            <path className="l l--s bs__steel" d={rackPath(r, r.z % 2 ? Math.PI / 2 : 0)} />
          </g>
          <g data-k="gear" transform={F.transform.gear}>
            <path className="l l--s bs__steel" d={gearPath(r.z)} />
            {/* D 形轴与一条半径线，看得出在转 */}
            <path className="l l--s bs__bore" d="M-1.66 2.5A3 3 0 1 1 1.66 2.5Z" />
            <path className="l l--s" d={`M0 4.6V${r.z / 2 - 2.6}`} />
          </g>
        </g>
        <path data-k="trail" className="l bs__trail" d={F.d.trail} />
        <path className="l bs__from" d={from} />
        <path className="l bs__from bs__from--in" d={from} />
        <path data-k="mainB" className="l l--o l--a bs__main" d={F.d.mainB} />
        <path data-k="mainF" className="l l--o l--a bs__main" d={F.d.mainF} />
        <path data-k="pins" className="l bs__pin" d={F.d.pins} />
        <path data-k="pinsIn" className="l bs__pin bs__pin--in" d={F.d.pins} />
        <path data-k="feet" className="l bs__foot" d={F.d.feet} />
        <path data-k="apex" className="l bs__apex" d={F.d.apex} />
      </g>
      <path data-k="wide" className="dim" d={F.d.wide} />
      <text data-k="wideN" className="n bs__num" x={L.fx} y={L.fy + L.dy + 4} textAnchor="middle">
        {F.text.wideN}
      </text>
      <path data-k="high" className="dim" d={F.d.high} />
      <g data-k="highG" transform={F.transform.highG}>
        <text className="t" x={desk ? -1 : 0} y={desk ? 4 : -3} textAnchor={desk ? 'end' : 'middle'}>
          {t.apex}
        </text>
        <text data-k="highN" className="n bs__num" x={desk ? 5 : 0} y={desk ? 4 : 12} textAnchor={desk ? 'start' : 'middle'}>
          {F.text.highN}
        </text>
      </g>
      <text className="t" x={L.fx} y={L.fy + L.ty} textAnchor="middle">
        {t.drive}
      </text>

      {/* ── 侧面 ── */}
      <g transform={`translate(${L.sx} ${L.sy}) scale(${L.k} ${-L.k})`}>
        <path data-k="area" className="fill-s" d={F.d.area} />
        <path className="l l--dash bs__ghost bs__ghost--s" d={F.d.body} />
        {RINGS.map((g, i) => (
          <rect key={g.id} data-k={`bar${i}`} className={`l ${i === sel ? 'l--o l--a bs__bar--on' : 'l--s bs__bar'}`} x={g.st} y={0} width={BAR} height={F.height[`bar${i}`]} />
        ))}
        <path data-k="body" className="l l--s" d={F.d.body} />
        <rect className="l l--s bs__steel" x={-178} y={-3} width={370} height={6} />
        {RINGS.map((g, i) => (
          <g key={g.id}>
            <rect className="l l--s bs__steel" x={g.st + GEAR[0]} y={-g.z / 2 - 1} width={GEAR[1]} height={g.z + 2} />
            <path data-k={`teeth${i}`} className="l l--f" d={F.d[`teeth${i}`]} />
            <path className="l l--s bs__steel" d={`M${g.st + GEAR[0]} ${g.z / 2 - 1}h${GEAR[1]}v${RACK + 2.25}h-${GEAR[1]}ZM${g.st + GEAR[0]} ${-g.z / 2 + 1}h${GEAR[1]}v-${RACK + 2.25}h-${GEAR[1]}Z`} />
          </g>
        ))}
        <path data-k="apexS" className="l bs__apex" d={F.d.apexS} />
      </g>
      <text className="t" x={px(50)} y={L.sy + L.ty} textAnchor="middle">
        {t.shaft}
      </text>
      <path className="dim" d={[0, 1, 2, 3].map((i) => `M${px(RINGS[i].st + BAR / 2) + 14} ${L.sy + L.dy}H${px(RINGS[i].st + 46) - 11}M${px(RINGS[i].st + 46) + 11} ${L.sy + L.dy}H${px(RINGS[i + 1].st + BAR / 2) - 14}`).join('')} />
      {[0, 1, 2, 3].map((i) => (
        <text key={i} className="n d" x={px(RINGS[i].st + 46)} y={L.sy + L.dy + 4} textAnchor="middle">
          85
        </text>
      ))}
      {/* 点一道环，正面换成它 */}
      {RINGS.map((g, i) => (
        <g key={g.id} className="bs__pick" onClick={() => onPick(i)}>
          <rect x={px(g.st + BAR / 2 - 42.5)} y={L.sy - 226 * L.k} width={85 * L.k} height={226 * L.k + L.dy + 14} />
          <text className={`n${i === sel ? ' a' : ''}`} x={px(g.st + BAR / 2)} y={L.sy + L.dy + 4} textAnchor="middle">
            {g.id}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function BreathStroke({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const [sel, setSel] = useState(START);
  const [playing, setPlaying] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const phase = useRef(0); // 0 张开 · 0.5 折叠 · 1 张开
  const u = useRef(0);
  const touched = useRef(false);
  const cur = useRef(sel);
  cur.current = sel;
  const lay = useRef(DESK); // 正在显示的那一档版面
  const inView = useInView(root);
  const reduced = useReducedMotion();

  const draw = useCallback(() => {
    const L = lay.current;
    const F = frame(L, cur.current, u.current);
    root.current?.querySelectorAll<SVGElement>(`.bs__svg--${L.key} [data-k]`).forEach((el) => {
      const k = el.dataset.k!;
      if (k in F.d) el.setAttribute('d', F.d[k]);
      else if (k in F.transform) el.setAttribute('transform', F.transform[k]);
      else if (k in F.height) el.setAttribute('height', F.height[k]);
      else if (el.textContent !== F.text[k]) el.textContent = F.text[k];
    });
    if (range.current) range.current.value = String(Math.round(u.current * 1000));
  }, []);

  /** 停在某个位置；再播放时从这里继续折叠 */
  const seek = useCallback(
    (v: number) => {
      u.current = v;
      phase.current = Math.acos(1 - 2 * v) / (2 * Math.PI);
      draw();
    },
    [draw],
  );

  // 换一道环时 React 写回的是首帧属性，画面出来以前补成当前位置
  useLayoutEffect(draw, [sel, draw]);
  // 图框宽度过 640 就换一档版面（与 BreathStroke.css 的容器查询同一个数）
  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const fit = () => {
      lay.current = box.clientWidth > 640 ? DESK : PHONE;
      draw();
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [draw]);

  // 减少动效：停在折叠的位置，虚线就是张开时的样子
  useEffect(() => {
    if (!reduced || touched.current) return;
    setPlaying(false);
    seek(1);
  }, [reduced, seek]);

  useEffect(() => {
    if (!inView || !playing) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (last) phase.current = (phase.current + Math.min(0.05, (now - last) / 1000) / PERIOD) % 1;
      last = now;
      u.current = (1 - Math.cos(2 * Math.PI * phase.current)) / 2;
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, playing, draw]);

  const hold = () => {
    touched.current = true;
    setPlaying(false);
  };

  return (
    <Fig id={id} title={t.title} meta={t.meta} cap={t.cap} className="bs">
      <div ref={root} className="cf__live bs__box">
        <Plate L={DESK} lang={lang} sel={sel} onPick={setSel} />
        <Plate L={PHONE} lang={lang} sel={sel} onPick={setSel} />
      </div>
      <div className="cf__ctl">
        <button
          type="button"
          className="cf__btn"
          onClick={() => {
            touched.current = true;
            setPlaying((p) => !p);
          }}
        >
          {playing ? t.pause : t.play}
        </button>
        <label>
          <span>{t.open}</span>
          <input
            ref={range}
            type="range"
            min={0}
            max={1000}
            defaultValue={0}
            aria-label={t.slide}
            onPointerDown={hold}
            onInput={(e) => {
              hold();
              seek(Number(e.currentTarget.value) / 1000);
            }}
          />
          <span>{t.fold}</span>
        </label>
        <span className="cs-seg cs-seg--mono" role="group" aria-label={t.pick}>
          {RINGS.map((r, i) => (
            <button key={r.id} type="button" aria-pressed={i === sel} onClick={() => setSel(i)}>
              {r.id}
            </button>
          ))}
        </span>
      </div>
    </Fig>
  );
}
