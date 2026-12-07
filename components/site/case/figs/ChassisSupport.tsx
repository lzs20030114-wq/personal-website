import D from '../../../../src/lib/site/figs/chassis-support.json';
import { Dim, Fig, type Lang } from './kit';
import './ChassisSupport.css';

/**
 * 项目一 · 底盘怎样支撑（2026-12-07，取代两张分析截图）：左边是同一件底盘在两种支撑上的侧面，下垂放大 10 倍；右边是减重前后的俯视。
 * 四张图同一比例，前端在左。挠度与减重前的线稿由 scripts/case-draw/chassis-support.mjs 现算；减重后的一件按有限元候选的参数画。
 */
const T = {
  zh: {
    title: '底盘怎样支撑',
    meta: '侧面与俯视 · 同一比例，mm · 计算的下垂，放大 10 倍 · 虚线 = 没有负载',
    cap: '减到 44 g 的一件在托条上下垂 0.22 mm。',
    corner: '四角支撑',
    rail: '两条通长托条',
    brace: '有斜撑',
    none: '去掉斜撑',
    alt: '底盘件的侧面和俯视线稿。104 g 的一件只支撑四角时，中间下垂 4.8 mm，放在两条通长托条上时下垂 0.02 mm。右侧是减重前后的俯视，104 g 的有斜撑，44 g 的弦杆更窄，没有斜撑。',
  },
  en: {
    title: 'How the chassis is supported',
    meta: 'side and top · one scale, mm · calculated sag, drawn ×10 · dashed = unloaded',
    cap: 'At 44 g, the part sags by 0.22 mm on the rails.',
    corner: 'supported at the four corners',
    rail: 'on two full-length rails',
    brace: 'with braces',
    none: 'without braces',
    alt: 'Side and top line drawings of one chassis part. The 104 g part sags by 4.8 mm in the middle when it is supported only at its four corners, and by 0.02 mm on two full-length rails. On the right are top views before and after the weight reduction. The 104 g part has diagonal braces. The 44 g part has narrower side members and no braces.',
  },
} as const;

const W = 1072;
const H = 304;
const K = 1.1;
const L = D.len * K;
const P = D.wid * K;
const BAR = D.thick * K;
const r1 = (v: number) => Math.round(v * 10) / 10;
const XL = 41;
const XR = W - 34 - 28 - L;
/** 俯视两件的上边 */
const ROW = [34, 34 + P + 26];

/** 等距各点连成平滑线 */
const smooth = (p: number[][]) =>
  p.slice(1).reduce((s, b, i) => {
    const a = p[i];
    const u = p[Math.max(0, i - 1)];
    const v = p[Math.min(p.length - 1, i + 2)];
    return `${s}C${r1(a[0] + (b[0] - u[0]) / 6)} ${r1(a[1] + (b[1] - u[1]) / 6)} ${r1(b[0] - (v[0] - a[0]) / 6)} ${r1(b[1] - (v[1] - a[1]) / 6)} ${r1(b[0])} ${r1(b[1])}`;
  }, '');

/** 45° 剖面线：从 x0 到 x1，落在 y 下面 h 高的一条里 */
const hatch = (x0: number, x1: number, y: number, h: number, d: number) => {
  let s = '';
  for (let x = x0; x <= x1 - h + 0.1; x += d) s += `M${r1(x)} ${r1(y + h)}l${h} ${-h}`;
  return s;
};

/** 减重后的一件（有限元候选）：弦杆 8 宽、中心距 88.5，横撑 6 宽，位置不变 */
const [A, B] = [1.75, 98.25];
const R = D.rungs;
const LIGHT =
  `M0 ${A}H${D.len}V${A + 8}H${r1(R[R.length - 1] + 3)}V${B - 8}H${D.len}V${B}H0V${B - 8}H${r1(R[0] - 3)}V${A + 8}H0Z` +
  R.slice(1)
    .map((x, i) => `M${r1(R[i] + 3)} ${A + 8}V${B - 8}H${r1(x - 3)}V${A + 8}Z`)
    .join('');

/** 侧面：一件底盘架在四角，或放在通长的托条上 */
function Side({ y, rail, name, sag }: { y: number; rail?: boolean; name: string; sag: string }) {
  const top = D.corner.map((d, i) => [XL + (L * i) / 24, y + (rail ? 0 : d * 10 * K)]);
  const low = top.map(([x, v]) => [x, v + BAR]).reverse();
  const mid = r1(XL + L / 2);
  const under = r1(y + BAR);
  return (
    <g>
      <text className="t" x={XL} y={y - 15}>
        {name}
        <tspan className="cs2__n" dx={10}>
          104 g
        </tspan>
      </text>
      {rail ? (
        <>
          <path className="l l--f" d={hatch(XL, XL + L, under, 10, 8)} />
          <path className="l l--s" d={`M${XL} ${under}h${r1(L)}v10h${r1(-L)}z`} />
          <text className="n a" x={r1(XL + L)} y={y - 15} textAnchor="end">
            {sag}
          </text>
        </>
      ) : (
        <>
          <path className="l l--s l--dash" d={`M${XL} ${y}h${r1(L)}`} />
          {[XL, XL + L].map((x) => (
            <g key={x}>
              <path className="l l--s" d={`M${r1(x)} ${under}l-7 12h14zM${r1(x - 11)} ${under + 12}h22`} />
              <path className="l l--f" d={hatch(x - 11, x + 11, under + 12, 5, 5.6)} />
            </g>
          ))}
          <path className="dim" d={`M${mid} ${y}V${r1(y + 17)}M${mid} ${r1(y + 37)}V${r1(y + D.max.corner * 10 * K)}M${mid - 5} ${y}h10`} />
          <text className="n a" x={mid} y={r1(y + 31)} textAnchor="middle">
            {sag}
          </text>
        </>
      )}
      <path className="l l--o l--a cs2__bar" d={`M${r1(top[0][0])} ${r1(top[0][1])}${smooth(top)}L${r1(low[0][0])} ${r1(low[0][1])}${smooth(low)}Z`} />
    </g>
  );
}

export function ChassisSupport({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  return (
    <Fig id={id} title={t.title} meta={t.meta} cap={t.cap} className="cs2">
      <div className="cf__sheet cf__scroll">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.alt}>
          <Side y={62} name={t.corner} sag="4.8 mm" />
          <Side y={222} rail name={t.rail} sag="0.02 mm" />
          <g transform={`translate(${r1(XR)} ${ROW[0]}) scale(${K})`}>
            <path className="l l--f" d={D.part.f} />
            <path className="l cs2__part" d={D.part.o} />
          </g>
          <g transform={`translate(${r1(XR)} ${r1(ROW[1])}) scale(${K})`}>
            <path className="l cs2__part" d={LIGHT} />
          </g>
          {[
            [ROW[0], '104 g', t.brace],
            [ROW[1], '44 g', t.none],
          ].map(([y, m, s]) => (
            <text key={m} className="t" x={r1(XR - 18)} y={r1(+y + P / 2 - 4)} textAnchor="end">
              {m}
              <tspan className="cs2__n" x={r1(XR - 18)} dy={18}>
                {s}
              </tspan>
            </text>
          ))}
          <Dim x1={r1(XR)} x2={r1(XR + L)} y={r1(ROW[0] + P + 13)} label="362.6" />
          <Dim y1={ROW[0]} y2={r1(ROW[0] + P)} x={W - 34 - 8} label="100" />
        </svg>
      </div>
    </Fig>
  );
}
