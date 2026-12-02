import {
  BED_COPY,
  BED_LABEL,
  BODY_BED,
  BODY_POINTS,
  BODY_STATURES,
  DAY_COLS,
  DAY_GROUPS,
  DAY_ROWS,
  GAP_NOTED,
  SLEEP,
  SLEEP_COPY,
  WAKE,
  WAKE_COPY,
  bodySpread,
  gapOf,
  type Lang,
} from '../../../src/lib/site/case-sleep';

/**
 * 项目三案例页的图（2026-12-02）。都是服务端组件，平面、单色加一处项目色（石板蓝 --cs-bl），
 * 图上只留名字和数（CLAUDE.md「出图原则」）。数与字都在 case-sleep.ts，这里只画。
 *
 * WakeSequence 主图：早上的唤醒过程 · GroupField 对象是谁（634 份答卷）· DayGrid 一天里哪一件在工作 ·
 * GapStrip 控制类功能的差值 · BodyRule 三个参照人体。
 */

/* ── 主图：早上的唤醒过程。横轴是分钟，「到点」为 0；窗口内按比例画，四行 = 四种手段 ── */
const WX0 = 128;
const WX1 = 968;
const WT0 = -WAKE.window;
const WT1 = 15;
const tx = (t: number) => WX0 + ((t - WT0) / (WT1 - WT0)) * (WX1 - WX0);
const L_TOP = 52;
const L_BASE = 172;
const ROW_Y = [216, 260, 304];
const AXIS_Y = 320;
const BLOCK = 16;
const PEAK = WAKE.ramp[WAKE.ramp.length - 1].lux;
const ly = (lux: number) => L_BASE - (lux / PEAK) * (L_BASE - L_TOP);
/** 渐亮曲线：抄录的点之间按指数插值（0 到第一个点之间按直线）。 */
const luxAt = (min: number) => {
  const r = WAKE.ramp;
  for (let i = 1; i < r.length; i++) {
    if (min <= r[i].min) {
      const k = (min - r[i - 1].min) / (r[i].min - r[i - 1].min);
      return r[i - 1].lux === 0 ? r[i].lux * k : r[i - 1].lux * Math.pow(r[i].lux / r[i - 1].lux, k);
    }
  }
  return PEAK;
};
const fx = (n: number) => n.toFixed(1);

export function WakeSequence({ lang = 'en' }: { lang?: Lang }) {
  const t = WAKE_COPY[lang];
  const { stirAt, snoozeAt, margin, leaveAt } = WAKE;
  const ramp: string[] = [];
  for (let m = 0; m <= WAKE.window + stirAt + 1e-9; m += 0.5) ramp.push(`${fx(tx(m + WT0))},${fx(ly(luxAt(m)))}`);
  const area = `M${fx(tx(WT0))},${L_BASE} L${ramp.join(' L')} L${fx(tx(stirAt + 1))},${L_TOP} L${fx(tx(leaveAt))},${L_TOP} L${fx(tx(leaveAt))},${L_BASE} Z`;
  const planned: string[] = [];
  for (let m = WAKE.window + stirAt; m <= WAKE.window + 1e-9; m += 0.5) planned.push(`${fx(tx(m + WT0))},${fx(ly(luxAt(m)))}`);
  const pulses: number[] = [];
  for (let p = WT0 + WAKE.pulseEvery / 2; p < stirAt; p += WAKE.pulseEvery) pulses.push(p);
  const events = [WT0, stirAt, 0, snoozeAt, margin, leaveAt];
  const phases: [number, number][] = [
    [WT0, stirAt],
    [stirAt, snoozeAt],
    [snoozeAt, margin],
    [margin, leaveAt],
  ];
  const rowMid = [(L_TOP + L_BASE) / 2 + 20, ...ROW_Y.map((y) => y - BLOCK / 2)];
  const span = (a: number, b: number) => ({ x: tx(a), width: tx(b) - tx(a) });
  return (
    <div className="cs-sl-fieldwrap">
      <svg className="cs-sl-field cs-sl-wake" viewBox="0 0 1000 384" role="img" aria-label={t.aria}>
        {events.map((e, i) => (
          <g key={e}>
            <line className="cs-sl-wake__guide" x1={tx(e)} x2={tx(e)} y1={i % 2 ? 36 : 20} y2={AXIS_Y} />
            <text className="cs-sl-wake__event" x={tx(e)} y={i % 2 ? 30 : 14} textAnchor={i === 0 ? 'start' : 'middle'}>
              {t.events[i]}
            </text>
          </g>
        ))}
        {t.rows.map((r, i) => (
          <text className="cs-sl-wake__row" key={r} x={WX0 - 16} y={rowMid[i] + 4} textAnchor="end">
            {r}
          </text>
        ))}
        {/* 床头灯：涂实 = 这一例里实际的亮度；虚线 = 没有体动时照定时曲线亮到点 */}
        <line className="cs-sl-wake__base" x1={WX0} x2={WX1} y1={L_BASE} y2={L_BASE} />
        <path className="cs-sl-wake__light" d={area} />
        <polyline className="cs-sl-wake__plan" points={planned.join(' ')} />
        {WAKE.ramp.slice(1, -1).map((p) => (
          <g key={p.min}>
            <circle className="cs-sl-wake__pt" cx={tx(p.min + WT0)} cy={ly(p.lux)} r={3} />
            <text className="cs-sl-wake__num" x={tx(p.min + WT0)} y={ly(p.lux) - 9} textAnchor="middle">
              {p.lux}
            </text>
          </g>
        ))}
        <text className="cs-sl-wake__num" x={tx(stirAt) - 10} y={L_TOP + 5} textAnchor="end">
          {WAKE.peak} {t.lux}
        </text>
        {/* 触觉层：弱振动间歇；到点仍未醒的强振动（空心）；再启动的强振动 */}
        <line className="cs-sl-wake__base" x1={WX0} x2={WX1} y1={ROW_Y[0]} y2={ROW_Y[0]} />
        {pulses.map((p) => (
          <rect className="cs-sl-wake__on" key={p} x={tx(p) - 1.5} y={ROW_Y[0] - 8} width={3} height={8} />
        ))}
        <rect className="cs-sl-wake__if" {...span(0, snoozeAt)} y={ROW_Y[0] - BLOCK} height={BLOCK} />
        <rect className="cs-sl-wake__on" {...span(margin, leaveAt)} y={ROW_Y[0] - BLOCK} height={BLOCK} />
        {/* 扬声器：旋律音；到点仍未醒的保底音（空心）；再启动 */}
        <line className="cs-sl-wake__base" x1={WX0} x2={WX1} y1={ROW_Y[1]} y2={ROW_Y[1]} />
        <rect className="cs-sl-wake__on" {...span(stirAt, snoozeAt)} y={ROW_Y[1] - 6} height={6} />
        <rect className="cs-sl-wake__if" {...span(0, snoozeAt)} y={ROW_Y[1] - BLOCK} height={BLOCK} />
        <rect className="cs-sl-wake__on" {...span(margin, leaveAt)} y={ROW_Y[1] - BLOCK} height={BLOCK} />
        {/* 床体动作：各做一次。形状没有定，只画成一块 */}
        <line className="cs-sl-wake__base" x1={WX0} x2={WX1} y1={ROW_Y[2]} y2={ROW_Y[2]} />
        <rect className="cs-sl-wake__on" {...span(stirAt, stirAt + 1)} y={ROW_Y[2] - BLOCK} height={BLOCK} />
        <rect className="cs-sl-wake__on" {...span(margin, margin + 1)} y={ROW_Y[2] - BLOCK} height={BLOCK} />
        {/* 时间轴 */}
        <line className="cs-sl-wake__axis" x1={WX0} x2={WX1} y1={AXIS_Y} y2={AXIS_Y} />
        {[-30, -20, -10, 0, 10].map((m) => (
          <g key={m}>
            <line className="cs-sl-wake__axis" x1={tx(m)} x2={tx(m)} y1={AXIS_Y} y2={AXIS_Y + 5} />
            <text className="cs-sl-wake__num" x={tx(m)} y={AXIS_Y + 18} textAnchor="middle">
              {m > 0 ? `+${m}` : m === 0 ? '0' : `−${-m}`}
            </text>
          </g>
        ))}
        <text className="cs-sl-wake__num" x={WX1} y={AXIS_Y + 18} textAnchor="end">
          {t.unit}
        </text>
        {phases.map(([a, b], i) => (
          <g key={a}>
            <path className="cs-sl-wake__axis" d={`M${fx(tx(a) + 3)},${AXIS_Y + 30} v6 H${fx(tx(b) - 3)} v-6`} fill="none" />
            <text className="cs-sl-wake__phase" x={(tx(a) + tx(b)) / 2} y={AXIS_Y + 54} textAnchor="middle">
              {t.phases[i]}
            </text>
          </g>
        ))}
      </svg>
      {/* 窄屏：图里的字缩到读不出，换成图下一行，只写时间轴的两端 */}
      <span className="cs-sl-field__ends" aria-hidden="true">
        <span>{t.ends[0]}</span>
        <span>{t.ends[1]}</span>
      </span>
    </div>
  );
}

/* ── 对象是谁：634 份答卷按上床时间排开，一格一人，涂实 = 起床困难 ── */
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

function SurveyField({ lang = 'en' }: { lang?: Lang }) {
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
  return (
    <svg className="cs-sl-field cs-sl-field--inline" viewBox={`0 0 ${width} ${FIELD_H + 58}`} role="img" aria-label={t.aria}>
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
  );
}

export function GroupField({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = SLEEP_COPY.field[lang];
  return (
    <figure className="cs-sl">
      <span className="cs-panel__row">
        <span className="cs-id">
          {id} · {t.title}
        </span>
        <span className="cs-dim">{t.sub}</span>
      </span>
      <div className="cs-sl-scroll">
        <SurveyField lang={lang} />
      </div>
    </figure>
  );
}

/* ── 一天里哪一件在工作：七件硬件 × 十一个时段 ── */
const DG_X0 = 128;
const DG_W = 800;
const DG_COL = (DG_W - DG_X0 - 6) / DAY_COLS.length;
const DG_Y0 = 64;
const DG_ROW = 30;
const DG_SQ = 12;

export function DayGrid({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = BED_COPY.day[lang];
  const cx = (i: number) => DG_X0 + (i + 0.5) * DG_COL;
  const groups = [1, 2, 3].map((g) => {
    const idx = DAY_COLS.map((c, i) => (c.group === g ? i : -1)).filter((i) => i >= 0);
    return { g, a: idx[0], b: idx[idx.length - 1] };
  });
  return (
    <figure className="cs-sl">
      <span className="cs-panel__row">
        <span className="cs-id">
          {id} · {t.title}
        </span>
        <span className="cs-dim">{t.sub}</span>
      </span>
      <div className="cs-sl-scroll">
        <svg className="cs-sl-day" viewBox={`0 0 ${DG_W} ${DG_Y0 + DAY_ROWS.length * DG_ROW + 4}`} role="img" aria-label={t.aria}>
          {groups.map(({ g, a, b }) => (
            <g key={g}>
              <text className="cs-sl-day__group" x={cx(a) - DG_COL / 2 + 6} y={12}>
                {DAY_GROUPS[g][lang]}
              </text>
              <line className="cs-sl-day__rule" x1={cx(a) - DG_COL / 2 + 6} x2={cx(b) + DG_COL / 2 - 6} y1={19} y2={19} />
            </g>
          ))}
          {DAY_COLS.map((c, i) =>
            c[lang].map((line, k) => (
              <text className="cs-sl-day__col" key={`${c.key}${k}`} x={cx(i)} y={36 + k * 12} textAnchor="middle">
                {line}
              </text>
            )),
          )}
          {DAY_ROWS.map((r, j) => {
            const y = DG_Y0 + (j + 0.5) * DG_ROW;
            return (
              <g key={r.key}>
                <line className="cs-sl-day__line" x1={0} x2={DG_W} y1={y - DG_ROW / 2} y2={y - DG_ROW / 2} />
                <text className="cs-sl-day__row" x={0} y={y + 4}>
                  {r.label[lang]}
                </text>
                {r.cells.map((v, i) =>
                  v === 0 ? (
                    <circle className="cs-sl-day__off" key={i} cx={cx(i)} cy={y} r={1.2} />
                  ) : (
                    <rect
                      className={v === 1 ? 'cs-sl-day__on' : 'cs-sl-day__if'}
                      key={i}
                      x={cx(i) - DG_SQ / 2}
                      y={y - DG_SQ / 2}
                      width={DG_SQ}
                      height={DG_SQ}
                    />
                  ),
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}

/* ── 三个参照人体：仰卧，髋关节对齐。一行一个人，同一个点连成线，线张得越开两端的人差得越多 ── */
const BX0 = 70;
const BK = 0.35;
const bx = (mm: number) => BX0 + mm * BK;
const B_ROWS = [58, 88, 118];
const B_BED = 152;
const SPREAD_SHIFT: Record<string, number> = { neck: 8, shoulder: -8, ankle: 8, sole: -8 };

export function BodyRule({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = BED_COPY.body[lang];
  return (
    <figure className="cs-sl">
      <span className="cs-panel__row">
        <span className="cs-id">
          {id} · {t.title}
        </span>
        <span className="cs-dim">{t.sub}</span>
      </span>
      <div className="cs-sl-scroll">
        <svg className="cs-sl-body" viewBox="0 0 800 222" role="img" aria-label={t.aria}>
          <text className="cs-sl-body__num" x={BX0 - 10} y={30} textAnchor="end">
            {t.stature}
          </text>
          <line className="cs-sl-body__hip" x1={bx(BODY_BED.hip)} x2={bx(BODY_BED.hip)} y1={36} y2={B_BED + 12} />
          {BODY_POINTS.map((p) => {
            const up = !['eye', 'shoulder', 'sole'].includes(p.key);
            return (
              <g key={p.key}>
                <text className="cs-sl-body__name" x={bx(p.at[0])} y={up ? 14 : 30} textAnchor="middle">
                  {p.label[lang]}
                </text>
                {p.key === 'hip' ? null : (
                  <line className="cs-sl-body__lead" x1={bx(p.at[0])} x2={bx(p.at[0])} y1={up ? 19 : 35} y2={B_ROWS[0] - 7} />
                )}
                <polyline className="cs-sl-body__fan" points={p.at.map((mm, k) => `${fx(bx(mm))},${B_ROWS[k]}`).join(' ')} />
                {/* 颈椎点与肩、踝与足底挨得近：前一个数靠右收、后一个靠左放，中间留出缝 */}
                <text
                  className={p.noted ? 'cs-sl-body__spread is-noted' : 'cs-sl-body__spread'}
                  x={bx(p.at[1]) + (SPREAD_SHIFT[p.key] ?? 0)}
                  y={212}
                  textAnchor={SPREAD_SHIFT[p.key] ? (SPREAD_SHIFT[p.key] > 0 ? 'end' : 'start') : 'middle'}
                >
                  {bodySpread(p.key)}
                </text>
              </g>
            );
          })}
          {BODY_STATURES.map((h, k) => (
            <g key={h}>
              <text className="cs-sl-body__num" x={BX0 - 10} y={B_ROWS[k] + 4} textAnchor="end">
                {h}
              </text>
              <line className="cs-sl-body__len" x1={bx(BODY_POINTS[0].at[k])} x2={bx(BODY_POINTS[BODY_POINTS.length - 1].at[k])} y1={B_ROWS[k]} y2={B_ROWS[k]} />
              {BODY_POINTS.map((p) => (
                <circle className={p.key === 'hip' ? 'cs-sl-body__dot is-hip' : 'cs-sl-body__dot'} key={p.key} cx={bx(p.at[k])} cy={B_ROWS[k]} r={3.5} />
              ))}
            </g>
          ))}
          <rect className="cs-sl-body__bed" x={bx(0)} y={B_BED} width={BODY_BED.length * BK} height={12} />
          {[0, 500, 1000, 1500, 2000].map((mm) => (
            <text className="cs-sl-body__num" key={mm} x={bx(mm)} y={B_BED + 26} textAnchor={mm === 0 ? 'start' : mm === 2000 ? 'end' : 'middle'}>
              {mm}
            </text>
          ))}
          <text className="cs-sl-body__num" x={BX0 - 10} y={212} textAnchor="end">
            Δ
          </text>
        </svg>
      </div>
      <span className="cs-dim cs-sl-note">Δ = {t.spread}</span>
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
