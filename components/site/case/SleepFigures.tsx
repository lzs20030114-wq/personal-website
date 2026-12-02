import {
  BED_LABEL,
  GAP_NOTED,
  KEEP_LABEL,
  KEEP_MARKED,
  SLEEP,
  SLEEP_COPY,
  gapOf,
  type Lang,
} from '../../../src/lib/site/case-sleep';

/**
 * 项目三案例页的三张图（2026-12-02）。都是服务端组件，平面、单色加一处项目色（石板蓝 --cs-bl），
 * 图上只留数和题项名（CLAUDE.md「出图原则」）。数从 case-sleep.data.json 来，这里只画。
 */

/* ── 图 01 · 首屏：634 份答卷按上床时间排开，一格一人，涂实 = 起床困难 ── */
const ROWS = 18;
const PITCH = 17;
const SQ = 13;
const GROUP_GAP = 30;
const PAD_X = 86;
const FIELD_H = ROWS * PITCH;

const labelAt = (cols: number) => {
  const w = cols * PITCH - (PITCH - SQ);
  return cols <= 2 ? { x: w, textAnchor: 'end' as const } : { x: w / 2, textAnchor: 'middle' as const };
};

export function SurveyField({ lang = 'en' }: { lang?: Lang }) {
  const t = SLEEP_COPY.field[lang];
  let x = PAD_X;
  const groups = SLEEP.bedtime.map((b) => {
    const cols = Math.ceil(b.all / ROWS);
    const g = { ...b, cols, x };
    x += cols * PITCH + GROUP_GAP;
    return g;
  });
  // 左边留给第一档靠右对齐的字，右边不用留那么多
  const width = x - GROUP_GAP + 24;
  const first = BED_LABEL[SLEEP.bedtime[0].key][lang];
  const last = BED_LABEL[SLEEP.bedtime[SLEEP.bedtime.length - 1].key][lang];
  return (
    <div className="cs-sl-fieldwrap">
    <svg className="cs-sl-field" viewBox={`0 0 ${width} ${FIELD_H + 58}`} role="img" aria-label={t.aria}>
      {groups.map((g) => (
        <g key={g.key} transform={`translate(${g.x} 0)`}>
          {Array.from({ length: g.all }, (_, i) => {
            const col = i % g.cols;
            const row = Math.floor(i / g.cols);
            return (
              <rect
                key={i}
                className={i < g.wake ? 'cs-sl-field__on' : 'cs-sl-field__off'}
                x={col * PITCH}
                y={FIELD_H - (row + 1) * PITCH + (PITCH - SQ)}
                width={SQ}
                height={SQ}
              />
            );
          })}
          {/* 只有一两列宽的一档（21:00 前只有 4 人）：字靠右对齐到这一档的右缘，不压到下一档的字 */}
          <text className="cs-sl-field__band" {...labelAt(g.cols)} y={FIELD_H + 24}>
            {BED_LABEL[g.key][lang]}
          </text>
          <text className="cs-sl-field__num" {...labelAt(g.cols)} y={FIELD_H + 44}>
            {g.wake} {t.of} {g.all}
          </text>
        </g>
      ))}
    </svg>
    {/* 窄屏：图里的字缩到读不出，换成图下一行，只写时间轴的两端 */}
    <span className="cs-sl-field__ends" aria-hidden="true">
      <span>{first}</span>
      <span>{last}</span>
    </span>
    </div>
  );
}

/* ── 长期使用最看重什么（题 75）：七项横条，前两项用项目色 ── */
export function KeepBars({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = SLEEP_COPY.keep[lang];
  return (
    <figure className="cs-sl">
      <span className="cs-panel__row">
        <span className="cs-id">
          {id} · {t.title}
        </span>
        <span className="cs-dim">{t.sub}</span>
      </span>
      <div className="cs-sl-bars" role="img" aria-label={t.aria}>
        {SLEEP.keep.map((k) => (
          <div className={`cs-sl-bar${KEEP_MARKED.includes(k.key) ? ' is-marked' : ''}`} key={k.key}>
            <span className="cs-sl-bar__k">{KEEP_LABEL[k.key][lang]}</span>
            <span className="cs-sl-bar__track">
              <i style={{ width: `${k.pct}%` }} />
            </span>
            <span className="cs-sl-bar__v">{k.pct.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

/* ── 起床困难组比其余人高多少：64 项各一个点，同值的往上叠 ── */
const GW = 800;
const GX0 = 50;
const GX1 = 760;
const D0 = -0.25;
const D1 = 0.55;
const BASE_Y = 96;
const BIN = 0.01;
const gx = (d: number) => GX0 + ((d - D0) / (D1 - D0)) * (GX1 - GX0);
const signed = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(2)}`;

export function GapStrip({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = SLEEP_COPY.gap[lang];
  const noted = new Map(GAP_NOTED.map((n, i) => [n.key, { ...n, letter: 'ABCD'[i] }]));
  const stack = new Map<number, number>();
  const dots = [...SLEEP.gaps]
    .sort((a, b) => a.delta - b.delta)
    .map((g) => {
      const bin = Math.round(g.delta / BIN);
      const level = stack.get(bin) ?? 0;
      stack.set(bin, level + 1);
      return { ...g, cx: gx(bin * BIN), cy: BASE_Y - 6 - level * 9, note: noted.get(g.key) };
    });
  const base = SLEEP.gapBase.wake - SLEEP.gapBase.rest;
  return (
    <figure className="cs-sl">
      <span className="cs-panel__row">
        <span className="cs-id">
          {id} · {t.title}
        </span>
        <span className="cs-dim">{t.sub}</span>
      </span>
      <svg className="cs-sl-gap" viewBox={`0 0 ${GW} 134`} role="img" aria-label={t.aria}>
        <line className="cs-sl-gap__axis" x1={GX0 - 12} x2={GX1 + 12} y1={BASE_Y} y2={BASE_Y} />
        {[-0.2, 0, 0.2, 0.4].map((d) => (
          <g key={d}>
            <line className="cs-sl-gap__tick" x1={gx(d)} x2={gx(d)} y1={BASE_Y} y2={BASE_Y + 5} />
            <text className="cs-sl-gap__num" x={gx(d)} y={BASE_Y + 19} textAnchor="middle">
              {d === 0 ? '0' : signed(d).replace(/0$/, '')}
            </text>
          </g>
        ))}
        <line className="cs-sl-gap__base" x1={gx(base)} x2={gx(base)} y1={14} y2={BASE_Y} />
        <text className="cs-sl-gap__num" x={gx(base) + 6} y={21}>
          {t.base} {signed(base)}
        </text>
        <text className="cs-sl-gap__num" x={GX1 + 12} y={BASE_Y + 34} textAnchor="end">
          {t.axis}
        </text>
        {dots.map((d) => (
          <g key={d.key}>
            <circle
              className={d.note ? (d.note.marked ? 'cs-sl-gap__dot is-marked' : 'cs-sl-gap__dot is-noted') : 'cs-sl-gap__dot'}
              cx={d.cx}
              cy={d.cy}
              r={3.5}
            />
            {d.note ? (
              <text className="cs-sl-gap__letter" x={d.cx} y={d.cy - 8} textAnchor="middle">
                {d.note.letter}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <table className="cs-sl-key">
        <thead>
          <tr>
            <td />
            <td />
            {t.cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GAP_NOTED.map((n, i) => {
            const g = gapOf(n.key);
            return (
              <tr key={n.key} className={n.marked ? 'is-marked' : undefined}>
                <td>{'ABCD'[i]}</td>
                <td>{n.label[lang]}</td>
                <td>{g.wake.toFixed(2)}</td>
                <td>{g.rest.toFixed(2)}</td>
                <td>{signed(g.delta)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </figure>
  );
}
