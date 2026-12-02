import type { ReactNode } from 'react';
import {
  APP_COPY,
  BED,
  BED_COPY,
  BODY_BED,
  BODY_POINTS,
  BODY_STATURES,
  DRAW_COPY,
  GAP_NOTED,
  NIGHT,
  NIGHT_ROWS,
  PARTS,
  SLEEP,
  SLEEP_COPY,
  WAKE,
  WAKE_COPY,
  bodySpread,
  gapOf,
  type BedState,
  type Lang,
} from '../../../src/lib/site/case-sleep';

/**
 * 项目三案例页的图（2026-12-02 第三版）。都是服务端组件，平面、单色加一处项目色（石板蓝 --cs-bl），
 * 图上只留名字和数（CLAUDE.md「出图原则」）。数与字都在 case-sleep.ts，这里只画。
 *
 * BedHero 主图：早上那一刻的床和人 · NightStrip 一晚到早上十格 · WakeSteps 早上三十分钟的先后 ·
 * BedParts 九件硬件的位置 · BodyRule 三个参照人体 · LampTwoUse 床头灯一件两用 · AppScreens App 两屏线框 ·
 * GapStrip 控制类功能的评分差值（收在「设计依据」里）。
 * 床的侧面都由 BedArt 一个函数画：位置关系的示意，形还在作者的模型里。
 */

function Panel({ id, title, sub, children }: { id: string; title: string; sub: string; children: ReactNode }) {
  return (
    <figure className="cs-sl">
      <span className="cs-panel__row">
        <span className="cs-id">
          {id} · {title}
        </span>
        <span className="cs-dim">{sub}</span>
      </span>
      {children}
    </figure>
  );
}

/* ── 床的侧面。坐标是毫米、y 从地面往上，外面套一层平移加翻转 ── */
const MID = BED.top - BED.thick / 2;
const OFF = BED.thick / 2 + 85;
const rad = (d: number) => (d * Math.PI) / 180;
const pt = (p: number[]) => `${p[0].toFixed(0)},${p[1].toFixed(0)}`;
const [SHOULDER, KNEE, ANKLE] = ['shoulder', 'knee', 'ankle'].map((k) => BODY_POINTS.find((p) => p.key === k)!.at[1]);

function BedArt({ state, ox, oy, s }: { state: BedState; ox: number; oy: number; s: number }) {
  const on = (m: BedState['on'][number]) => state.on.includes(m);
  const b = rad(state.back);
  const k = rad(state.knee);
  const F = [BED.fold, MID];
  const u = [-Math.cos(b), Math.sin(b)];
  const n = [Math.sin(b), Math.cos(b)];
  const H = [F[0] + u[0] * BED.fold, F[1] + u[1] * BED.fold];
  const K = [F[0] + (KNEE - BED.fold) * Math.cos(k), MID + (KNEE - BED.fold) * Math.sin(k)];
  const E = [BED.length, MID];
  const hip = [F[0] + 60 * Math.sin(b), MID + OFF];
  const sh = [F[0] + u[0] * (BED.fold - SHOULDER) + n[0] * OFF, F[1] + u[1] * (BED.fold - SHOULDER) + n[1] * OFF];
  const hd = [F[0] + u[0] * 705 + n[0] * (OFF + 10), F[1] + u[1] * 705 + n[1] * (OFF + 10)];
  const kn = [K[0] - Math.sin(k) * OFF, K[1] + Math.cos(k) * OFF];
  const an = [ANKLE, MID + OFF];
  const lampOn = on('lamp') || on('lampBack') || on('lampDim');
  const strong = on('hapticStrong');
  const zig: string[] = [];
  for (let x = 380, i = 0; x <= 1240; x += 86, i++) zig.push(`${x},${175 + (i % 2 ? 1 : -1) * (strong ? 50 : 26)}`);
  const arc = (r: number) => {
    const a0 = rad(30);
    const a1 = rad(92);
    return `M${(hd[0] + r * Math.cos(a0)).toFixed(0)},${(hd[1] + r * Math.sin(a0)).toFixed(0)} A${r},${r} 0 0 1 ${(hd[0] + r * Math.cos(a1)).toFixed(0)},${(hd[1] + r * Math.sin(a1)).toFixed(0)}`;
  };
  return (
    <g transform={`translate(${ox} ${oy}) scale(${s} ${-s})`}>
      <line className="cs-sl-bed__line" x1={-350} x2={2650} y1={0} y2={0} />
      <rect className="cs-sl-bed__line" x={80} y={0} width={80} height={130} />
      <rect className="cs-sl-bed__line" x={1840} y={0} width={80} height={130} />
      <rect className="cs-sl-bed__line" x={0} y={130} width={BED.length} height={100} />
      <rect className="cs-sl-bed__line" x={-100} y={0} width={100} height={BED.headboardTop} />
      {on('lamp') ? <polygon className="cs-sl-bed__glow" points="28,1010 28,610 330,560 330,700" /> : null}
      {on('lampBack') || on('lampDim') ? (
        <polygon className={on('lampDim') ? 'cs-sl-bed__glow is-dim' : 'cs-sl-bed__glow'} points="28,1010 28,700 210,1260 40,1330" />
      ) : null}
      {on('floor') ? <polygon className="cs-sl-bed__glow" points="450,125 1550,125 1750,0 250,0" /> : null}
      <polyline
        className={on('move') ? 'cs-sl-bed__mat is-on' : 'cs-sl-bed__mat'}
        points={[H, F, K, E].map(pt).join(' ')}
        style={{ strokeWidth: BED.thick }}
      />
      {on('haptic') || strong ? <polyline className={strong ? 'cs-sl-bed__wave is-strong' : 'cs-sl-bed__wave'} points={zig.join(' ')} /> : null}
      {on('sensor') ? <rect className="cs-sl-bed__on" x={450} y={200} width={110} height={34} /> : null}
      <rect className={lampOn ? 'cs-sl-bed__on' : 'cs-sl-bed__part'} x={0} y={BED.lamp[0]} width={30} height={BED.lamp[1] - BED.lamp[0]} />
      {state.pose === 'stand' ? (
        <g className="cs-sl-bed__body">
          <circle cx={2330} cy={1570} r={95} />
          <line x1={2330} x2={2330} y1={1400} y2={830} style={{ strokeWidth: 150 }} />
          <line x1={2330} x2={2330} y1={830} y2={62} style={{ strokeWidth: 118 }} />
        </g>
      ) : (
        <g className="cs-sl-bed__body">
          <circle cx={hd[0]} cy={hd[1]} r={95} />
          <polyline points={[hip, sh].map(pt).join(' ')} style={{ strokeWidth: 150 }} />
          <polyline points={[hip, kn, an].map(pt).join(' ')} style={{ strokeWidth: 110 }} />
        </g>
      )}
      {on('speaker') ? [175, 245, 315].map((r) => <path className="cs-sl-bed__wave" key={r} d={arc(r)} />) : null}
      {on('move') ? (
        <g className="cs-sl-bed__on">
          <rect x={1868} y={560} width={24} height={200} />
          <polygon points="1880,820 1830,740 1930,740" />
          <polygon points="1880,500 1830,580 1930,580" />
        </g>
      ) : null}
      {on('folds') ? [F, K].map((q, i) => <circle className="cs-sl-bed__on" key={i} cx={q[0]} cy={q[1]} r={38} />) : null}
      {on('controls') ? <circle className="cs-sl-bed__on" cx={1010} cy={420} r={40} /> : null}
      {on('phone') ? <rect className="cs-sl-bed__on" x={2170} y={930} width={84} height={150} rx={14} /> : null}
    </g>
  );
}

/* ── 主图：早上那一刻的床和人 ── */
const HERO: BedState = { back: 0, knee: 0, pose: 'lie', on: ['lamp', 'haptic', 'speaker', 'move'] };
const HS = 0.3;
const HOX = 160;
const HOY = 430;
const hx = (x: number) => HOX + x * HS;
const hy = (y: number) => HOY - y * HS;

export function BedHero({ lang = 'en' }: { lang?: Lang }) {
  const t = DRAW_COPY.hero[lang];
  // 标注：字的位置（屏幕坐标）与引线落点（毫米）
  const tags: { x: number; y: number; to: [number, number] }[] = [
    { x: hx(14), y: 70, to: [14, 1030] },
    { x: hx(480), y: 70, to: [480, 860] },
    { x: hx(1880), y: 150, to: [1880, 830] },
    { x: hx(810), y: HOY + 40, to: [810, 150] },
  ];
  return (
    <div className="cs-sl-fieldwrap">
      <svg className="cs-sl-field cs-sl-bed" viewBox="0 0 1000 490" role="img" aria-label={t.aria}>
        <BedArt state={HERO} ox={HOX} oy={HOY} s={HS} />
        {tags.map((g, i) => (
          <g key={i}>
            <line className="cs-sl-bed__lead" x1={g.x} x2={hx(g.to[0])} y1={g.y + (g.y > HOY ? -14 : 8)} y2={hy(g.to[1])} />
            <text className="cs-sl-bed__tag" x={g.x} y={g.y} textAnchor="middle">
              {t.labels[i]}
            </text>
          </g>
        ))}
      </svg>
      <span className="cs-sl-field__ends" aria-hidden="true">
        <span>{t.ends[0]}</span>
        <span>{t.ends[1]}</span>
      </span>
    </div>
  );
}

/* ── 一晚到早上：两排各五格，同一张床的侧面 ── */
const NS = 0.0605;
const NCW = 188;
const NGAP = 15;
const NROW = 176;

export function NightStrip({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.night[lang];
  return (
    <Panel id={id} title={t.title} sub={t.sub}>
      <div className="cs-sl-scroll">
        <svg className="cs-sl-night" viewBox={`0 0 1000 ${NROW * 2 + 8}`} role="img" aria-label={t.aria}>
          {NIGHT_ROWS.map((r, j) => (
            <text className="cs-sl-night__row" key={j} x={0} y={j * NROW + 12}>
              {r[lang]}
            </text>
          ))}
          {NIGHT.map((f, i) => {
            const col = i % 5;
            const x0 = col * (NCW + NGAP);
            const y0 = f.row * NROW + 22;
            const floor = y0 + 124;
            return (
              <g key={f.key}>
                <text className="cs-sl-night__title" x={x0} y={y0 + 12}>
                  <tspan className="cs-sl-night__no">{String(i + 1).padStart(2, '0')}</tspan> {f.title[lang]}
                </text>
                <BedArt state={f.state} ox={x0 + 350 * NS} oy={floor} s={NS} />
                <text className="cs-sl-night__note" x={x0} y={floor + 16}>
                  {f.note[lang]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </Panel>
  );
}

/* ── 九件硬件的位置 ── */
const PS = 0.25;
const POX = 130;
const POY = 318;
const FLAT: BedState = { back: 0, knee: 0, pose: 'lie', on: [] };

export function BedParts({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.parts[lang];
  return (
    <Panel id={id} title={t.title} sub={t.sub}>
      <div className="cs-sl-scroll">
        <svg className="cs-sl-parts" viewBox="0 0 800 340" role="img" aria-label={t.aria}>
          <BedArt state={FLAT} ox={POX} oy={POY} s={PS} />
          {PARTS.map((p, i) => (
            <g key={i}>
              <circle className="cs-sl-parts__dot" cx={POX + p.at[0] * PS} cy={POY - p.at[1] * PS} r={11} />
              <text className="cs-sl-parts__n" x={POX + p.at[0] * PS} y={POY - p.at[1] * PS + 4.2} textAnchor="middle">
                {i + 1}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <ol className="cs-sl-partlist">
        {PARTS.map((p, i) => (
          <li key={i}>
            <b>{p.name[lang]}</b>
            <span>{p.does[lang]}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

/* ── 背板怎么动：平、半抬起、靠坐三个侧面，圆点是髋和膝两处折线 ── */
const BACK_STATES: BedState[] = [
  { back: 0, knee: 0, pose: 'lie', on: ['folds'] },
  { back: 22, knee: 8, pose: 'sit', on: ['folds'] },
  { back: 45, knee: 14, pose: 'sit', on: ['folds'] },
];

export function BackMove({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.back[lang];
  return (
    <Panel id={id} title={t.title} sub={t.sub}>
      <div className="cs-sl-pair is-three" role="img" aria-label={t.aria}>
        {BACK_STATES.map((st, i) => (
          <div key={i}>
            <svg viewBox="0 0 480 250" aria-hidden="true">
              <BedArt state={st} ox={66} oy={232} s={0.15} />
            </svg>
            <p>{t.captions[i]}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ── 床头灯一件两用：平躺与靠坐两个侧面 ── */
const LAMP_STATES: BedState[] = [
  { back: 0, knee: 0, pose: 'lie', on: ['lamp'] },
  { back: 45, knee: 14, pose: 'sit', on: ['lampBack'] },
];

export function LampTwoUse({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.lamp[lang];
  return (
    <Panel id={id} title={t.title} sub={t.sub}>
      <div className="cs-sl-pair" role="img" aria-label={t.aria}>
        {LAMP_STATES.map((st, i) => (
          <div key={i}>
            <svg viewBox="0 0 480 250" aria-hidden="true">
              <BedArt state={st} ox={66} oy={232} s={0.15} />
            </svg>
            <p>{t.captions[i]}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ── App 两屏：今晚的计划，昨晚的回放（线框） ── */
export function AppScreens({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = APP_COPY[lang];
  return (
    <Panel id={id} title={t.title} sub={t.sub}>
      <div className="cs-sl-app" role="img" aria-label={t.aria}>
        <div className="cs-sl-phone">
          <b className="cs-sl-phone__head">{t.plan.head}</b>
          {t.plan.fields.map(([k, v]) => (
            <span className="cs-sl-phone__field" key={k}>
              <i>{k}</i>
              <em>{v}</em>
            </span>
          ))}
          <span className="cs-sl-phone__field">
            <i>{t.plan.margin}</i>
            <span className="cs-sl-phone__seg">
              {t.plan.marginOpts.map((o, i) => (
                <u className={i === t.plan.marginOn ? 'is-on' : undefined} key={o}>
                  {o}
                </u>
              ))}
            </span>
          </span>
          <i className="cs-sl-phone__sub">{t.plan.listHead}</i>
          {t.plan.list.map(([k, v]) => (
            <span className="cs-sl-phone__line" key={k}>
              <i>{k}</i>
              <em>{v}</em>
            </span>
          ))}
          <i className="cs-sl-phone__foot">{t.plan.foot}</i>
        </div>
        <div className="cs-sl-phone">
          <b className="cs-sl-phone__head">{t.replay.head}</b>
          {t.replay.list.map(([k, what, did]) => (
            <span className="cs-sl-phone__line" key={k}>
              <i>{k}</i>
              <em>
                {what}
                <small>{did}</small>
              </em>
            </span>
          ))}
          <span className="cs-sl-phone__field cs-sl-phone__sum">
            <i>{t.replay.foot[0]}</i>
            <em>{t.replay.foot[1]}</em>
          </span>
        </div>
      </div>
    </Panel>
  );
}

/* ── 早上三十分钟的先后。横轴是分钟，「到点」为 0；四行 = 四种手段 ── */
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

export function WakeSteps({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = WAKE_COPY[lang];
  const { stirAt, snoozeAt, margin, leaveAt } = WAKE;
  const ramp: string[] = [];
  // 灯只按时间走：体动以后它照原来的曲线继续升到峰值（v1.2「床头灯继续升到峰值」），不因为体动跳亮
  for (let m = 0; m <= WAKE.window + 1e-9; m += 0.5) ramp.push(`${fx(tx(m + WT0))},${fx(ly(luxAt(m)))}`);
  const area = `M${fx(tx(WT0))},${L_BASE} L${ramp.join(' L')} L${fx(tx(leaveAt))},${L_TOP} L${fx(tx(leaveAt))},${L_BASE} Z`;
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
    <Panel id={id} title={t.title} sub={t.sub}>
      <div className="cs-sl-scroll">
      <svg className="cs-sl-wake" viewBox="0 0 1000 384" role="img" aria-label={t.aria}>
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
        <line className="cs-sl-wake__base" x1={WX0} x2={WX1} y1={L_BASE} y2={L_BASE} />
        <path className="cs-sl-wake__light" d={area} />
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
      </div>
    </Panel>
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
