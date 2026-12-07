import {
  APP_COPY,
  BED,
  BODY_STATURES,
  DRAW_COPY,
  GAP_NOTED,
  NIGHT,
  PARTS,
  SLEEP,
  WAKE,
  WAKE_COPY,
  bodyAt,
  bodySpread,
  clock,
  gapOf,
  snoozeEnd,
  type BedMark,
  type Lang,
  type NightFrame,
} from '../../../src/lib/site/case-sleep';
import { Dim, Fig } from './figs/kit';
import {
  FLAT,
  Frame,
  Mattress,
  PANEL_X,
  Person,
  Pillow,
  STAND,
  Side,
  UPPER,
  WALK,
  armPath,
  bedPose,
  bedShape,
  boardPaths,
  bodyPath,
  box,
  buzz,
  hapticStrip,
  speakerAt,
  speakerBox,
  light,
  lowerPaths,
  outlinePath,
  poly,
  spill,
  upperPath,
  waves,
} from './figs/SleepBed';
import './figs/SleepFigures.css';

/**
 * 项目三案例页的图（2026-12-07 随正文重写重画）。都是服务端组件，平面正投影，奶白线加一处项目色（石板蓝），
 * 图上只留名字和数（CLAUDE.md「出图原则」）。数与字在 case-sleep.ts，床和人的侧立面在 figs/SleepBed.tsx，这里只排图。
 *
 * BedHero 主图：唤醒时的床 · NightStrip 从设定到离床十格 · WakeSteps 唤醒顺序 · BedParts 九件硬件 · LampTwoUse 早上与睡前的床头灯 ·
 * BackMove 背板后移与床垫切口 · BodyRule 不同身高的关节位置 · AppScreens App 两屏线框 · GapStrip 64 项功能的评分差（在折叠里）。
 * 主图改了以后，首页项目三的封面（scripts/sleep-survey/cover.mjs）要重截。
 */

/* ── 主图：唤醒时的床。平躺的人，灯光、振动、声音都在工作，虚线是床体动作到最高时的位置 ── */
const HK = 0.37;
const HX = 196;
const HY = 438;
/** 图里的四种记号：灯、振动、声音、床体动作的最高位置 */
const H_MARKS: [string, string][] = [
  ['slb__dot', 'M4 0h4v10h-4z'],
  ['slb__on', 'M0 5l2 -3l3 6l3 -6l3 6l2 -3'],
  ['slb__on', 'M3 8q2 -3 0 -6M7 9.6q3.6 -4.6 0 -9.2'],
  ['slb__ghost', 'M0 5h14'],
];

export function BedHero({ lang = 'en' }: { lang?: Lang }) {
  const t = DRAW_COPY.hero[lang];
  const lie = bedPose(FLAT);
  const up = bedShape(30, 10);
  return (
    <div className="cs-sl-fieldwrap">
      <svg className="cs-sl-field cs-sl-bed sl-hero" viewBox="0 0 1064 469" role="img" aria-label={t.aria}>
        <Side x={HX} y={HY} k={HK}>
          <path className="slb__s" d="M-420 0H2260" />
          <Frame lit />
          <path className="slb__glow" d={light(FLAT, lie, 0)} />
          <path className="slb__ghost" d={outlinePath(up) + bodyPath(bedPose(up))} />
          <Pillow s={FLAT} />
          <Mattress s={FLAT} boards />
          <Person pose={lie} eye />
          <path className="slb__dot" d={hapticStrip(FLAT, 14) + speakerBox(FLAT)} />
          <path className="slb__on" d={buzz(FLAT, 26, 14)} />
          <path className="slb__on" d={waves(speakerAt(FLAT), [62, 100, 138], -24, 44)} />
          <path className="slb__f" d="M-212 496H-52" />
        </Side>
        <text x={186} y={47}>
          {t.labels[0]}
        </text>
        <text x={310} y={341} textAnchor="end">
          {t.labels[1]}
        </text>
        <text x={112} y={259} textAnchor="end">
          {t.labels[2]}
        </text>
        <text x={560} y={160}>
          {t.labels[3]}
        </text>
      </svg>
      {/* 图画得小的时候（窄屏、矮窗口）图里的字藏起来，换成图下这一行 */}
      <span className="cs-sl-field__ends" aria-hidden="true">
        {t.labels.map((l, i) => (
          <span key={l}>
            <svg viewBox="0 0 14 10">
              <path className={H_MARKS[i][0]} d={H_MARKS[i][1]} />
            </svg>
            {l}
          </span>
        ))}
      </span>
    </div>
  );
}

/* ── 从设定到离床：十格，同一张床，一排里的地面线连成一条 ── */
/** 同一个姿势只写一份轮廓，其余各格引用它 */
const poseId = (f: NightFrame) => `sl-n-${f.who}${f.back}`;

function NightBed({ f }: { f: NightFrame }) {
  const on = (m: BedMark) => f.on.includes(m);
  const s = bedShape(f.back, f.knee);
  const pose = f.who === 'lie' ? bedPose(s) : f.who === 'stand' ? STAND : WALK;
  const lit = on('lamp') || on('lampLow') || on('lampBack') || on('lampDim');
  const first = NIGHT.find((x) => poseId(x) === poseId(f)) === f;
  const person = first ? (
    <g id={poseId(f)}>
      <Person pose={pose} walk={f.who === 'walk'} />
    </g>
  ) : (
    <use href={`#${poseId(f)}`} x={f.key === 'leave' ? 470 : undefined} />
  );
  return (
    <svg viewBox="-260 -1700 2500 1712" aria-hidden="true">
      <Side x={0} y={0} k={1}>
        <path className="slb__s" d="M-260 0H2240" />
        {on('floor') ? <path className="slb__glow is-on" d={poly([[520, 104], [760, 104], [1260, 0], [20, 0]])} /> : null}
        <Frame lit={lit} />
        {lit ? <path className={on('lampLow') || on('lampDim') ? 'slb__glow is-dim' : 'slb__glow'} d={light(s, pose, 1620)} /> : null}
        {on('move') ? <path className="slb__ghost" d={outlinePath(FLAT)} /> : null}
        <Pillow s={s} />
        <Mattress s={s} />
        {on('weak') || on('strong') ? (
          <>
            <path className="slb__dot" d={hapticStrip(s, 26)} />
            <path className={on('strong') ? 'slb__on is-strong' : 'slb__on'} d={buzz(s, on('strong') ? 46 : 24, 26, 68)} />
          </>
        ) : null}
        {on('sensor') ? <path className="slb__dot" d={box(420, 226, 170, 34)} /> : null}
        {f.who === 'lie' ? person : null}
        {on('sound') ? (
          <>
            <path className="slb__dot" d={speakerBox(s)} />
            <path className="slb__on" d={waves(speakerAt(s), [90, 150, 210], 10 - f.back, 78 - f.back)} />
          </>
        ) : null}
        <path className={on('key') ? 'slb__dot' : 'slb__s'} d={box(1010, 330, 96, 72)} />
        {f.who !== 'lie' ? person : null}
        {on('phone') ? <path className="slb__dot" d="M1768 1168l62 148l34 -14l-62 -148z" /> : null}
      </Side>
    </svg>
  );
}

export function NightStrip({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.night[lang];
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="b" className="cs-sl">
      <ol className="cf__sheet sl-night">
        {NIGHT.map((f) => (
          <li key={f.key}>
            <NightBed f={f} />
            <i>{f.time[lang]}</i>
            <b>{f.title[lang]}</b>
            <span>{f.note[lang]}</span>
          </li>
        ))}
      </ol>
    </Fig>
  );
}

/* ── 唤醒顺序。横轴是钟点，上面两排是时刻（人的反应、设定的时间），下面四行是灯光、振动、声音、床体动作 ── */
const WX = 150;
const WM = 19.5; // 每分钟多少像素
const tx = (m: number) => +(WX + (m + WAKE.lead) * WM).toFixed(1);
const L0 = 206;
const L1 = 114;
const ROW = [266, 326, 386]; // 振动、声音、床体动作的基线
const AXIS = 414;
const PEAK = WAKE.ramp[WAKE.ramp.length - 1].lux;
const ly = (lux: number) => +(L0 - (lux / PEAK) * (L0 - L1)).toFixed(1);
/** 渐亮曲线：抄录的点之间按指数插值（0 到第一个点之间按直线） */
const luxAt = (min: number) => {
  const r = WAKE.ramp;
  for (let i = 1; i < r.length; i++) {
    if (min <= r[i].min) {
      const k = (min - r[i - 1].min) / (r[i].min - r[i - 1].min);
      return r[i - 1].lux === 0 ? r[i].lux * k : r[i - 1].lux * Math.exp(Math.log(r[i].lux / r[i - 1].lux) * k);
    }
  }
  return PEAK;
};
/** 一段振动：w 宽、上下 2 × amp 的折线，n 个来回 */
const shake = (x: number, y: number, w: number, n: number, amp: number) => {
  const d = w / (n * 2 + 1);
  return `M${x} ${y}${Array.from({ length: n * 2 }, (_, i) => `L${(x + d * (i + 1)).toFixed(1)} ${y + (i % 2 ? amp : -amp)}`).join('')}L${(x + w).toFixed(1)} ${y}`;
};
/** 尺寸线：kit 的 Dim 按等宽英文估字宽，中文会压到线上，这里按字算 */
function Span({ x1, x2, y, label }: { x1: number; x2: number; y: number; label: string }) {
  const mid = (x1 + x2) / 2;
  const half = [...label].reduce((w, c) => w + (c.charCodeAt(0) > 0x2e80 ? 11 : 6.6), 0) / 2 + 9;
  return (
    <g>
      <path className="dim" d={`M${x1} ${y - 5}v10M${x1} ${y}H${(mid - half).toFixed(1)}M${(mid + half).toFixed(1)} ${y}H${x2}M${x2} ${y - 5}v10`} />
      <text className="n" x={mid} y={y + 4} textAnchor="middle">
        {label}
      </text>
    </g>
  );
}
/** 一次床体动作：抬起，再放平 */
const bump = (x: number, y: number) => `M${x} ${y}c9 0 8 -22 16 -22s7 22 16 22`;

export function WakeSteps({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = WAKE_COPY[lang];
  const { stirAt, keyAt, limit, leaveAt, lead } = WAKE;
  const end = snoozeEnd(keyAt, limit);
  const curve = Array.from({ length: lead * 2 + 1 }, (_, i) => `${tx(i / 2 - lead)} ${ly(luxAt(i / 2))}`).join('L');
  const weak: number[] = [];
  for (let m = -lead + 0.5; m < keyAt; m += WAKE.pulseEvery) weak.push(m);
  const box3 = { x: tx(0) + 1, width: tx(keyAt) - tx(0) - 3, height: 15 };
  const after = tx(keyAt) + 10;
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="b" className="cs-sl sl-wide">
      <div className="cf__sheet cf__scroll">
        <svg className="sl-wake" viewBox="0 0 1072 526" role="img" aria-label={t.aria}>
          {/* 时刻 */}
          {[
            { ms: [stirAt, keyAt, leaveAt], names: t.person, y: 46, cls: 'man' },
            { ms: [-lead, 0, end], names: t.set, y: 76, cls: 'set' },
          ].map((r, k) => (
            <g key={r.cls}>
              <text className="s" x={WX - 24} y={r.y} textAnchor="end">
                {t.kinds[k]}
              </text>
              {r.ms.map((m, i) => (
                <g key={m}>
                  <line className={r.cls} x1={tx(m)} x2={tx(m)} y1={r.y + 8} y2={AXIS} />
                  <text className="t" x={tx(m)} y={r.y} textAnchor={m === -lead ? 'start' : 'middle'}>
                    <tspan className="tm">{clock(m)}</tspan> {r.names[i]}
                  </text>
                </g>
              ))}
            </g>
          ))}
          {/* 行名与基线 */}
          {[L0, ...ROW].map((y, i) => (
            <g key={y}>
              <text className="t" x={WX - 24} y={y - (i ? 4 : 30)} textAnchor="end">
                {t.rows[i]}
              </text>
              <line className="base" x1={WX} x2={tx(15)} y1={y} y2={y} />
            </g>
          ))}
          {/* 灯光 */}
          <path className="fill-a" d={`M${tx(-lead)} ${L0}L${curve}H${tx(leaveAt)}V${L0}z`} />
          <path className="line" d={`M${curve}H${tx(leaveAt)}V${L0}`} />
          {WAKE.ramp.slice(1).map((p, i) => (
            <g key={p.min}>
              <circle cx={tx(p.min - lead)} cy={ly(p.lux)} r={2.6} fill="var(--cs-ink)" />
              <text className="n" x={i === 3 ? after : tx(p.min - lead)} y={i === 3 ? L1 + 18 : ly(p.lux) - 10} textAnchor={i === 3 ? 'start' : 'middle'}>
                {i === 3 ? `${WAKE.peak} lux` : p.lux}
              </text>
            </g>
          ))}
          {/* 振动：弱的在下，起床时间仍未醒来时加上的强振动叠在上面 */}
          {weak.map((m) => (
            <path className="line" key={m} d={shake(tx(m), ROW[0] - 7, 14, 2, 4)} />
          ))}
          <rect className="maybe" {...box3} y={ROW[0] - 30} />
          <path className="line is-strong" d={shake(tx(end) + 2, ROW[0] - 15, tx(leaveAt) - tx(end) - 5, 5, 13)} />
          <text className="n" x={WX} y={ROW[0] - 22}>
            {t.notes.weak}
          </text>
          <text className="n" x={after} y={ROW[0] - 18}>
            {t.notes.strong}
          </text>
          {/* 声音 */}
          <path className="range" d={`M${tx(-lead)} ${ROW[1]}H${tx(0)}M${tx(-lead)} ${ROW[2]}H${tx(0)}`} />
          <rect className="on" x={tx(stirAt)} y={ROW[1] - 8} width={tx(keyAt) - tx(stirAt)} height={8} />
          <rect className="maybe" {...box3} y={ROW[1] - 27} />
          <rect className="on" x={tx(end)} y={ROW[1] - 28} width={tx(leaveAt) - tx(end)} height={28} />
          <text className="n" x={tx(stirAt) + 8} y={ROW[1] - 16}>
            {t.notes.melody}
          </text>
          <text className="n" x={after} y={ROW[1] - 15}>
            {t.notes.tone}
          </text>
          <text className="n" x={WX} y={(ROW[1] + ROW[2]) / 2 + 4}>
            {t.start}
          </text>
          {/* 床体动作 */}
          <path className="line" d={bump(tx(stirAt), ROW[2]) + bump(tx(end), ROW[2])} />
          {/* 钟点 */}
          <path className="axis" d={`M${WX} ${AXIS}H${tx(15)}${[-30, -25, -20, -15, -10, -5, 0, 5, 10, 15].map((m) => `M${tx(m)} ${AXIS}v${m % 10 ? 4 : 7}`).join('')}`} />
          {[-30, -20, -10, 0, 10].map((m) => (
            <text className="n" key={m} x={tx(m)} y={AXIS + 22} textAnchor={m === -30 ? 'start' : 'middle'}>
              {clock(m)}
            </text>
          ))}
          <Span x1={tx(-lead)} x2={tx(0) - 3} y={AXIS + 46} label={`${lead} ${t.min}`} />
          <Span x1={tx(0) + 3} x2={tx(end)} y={AXIS + 46} label={`${t.limit} ${limit} ${t.min}`} />
          <rect className="maybe" x={WX + 1} y={AXIS + 74} width={26} height={11} />
          <text className="n" x={WX + 36} y={AXIS + 84}>
            {t.maybe}
          </text>
        </svg>
      </div>
    </Fig>
  );
}

/* ── 九件硬件：侧面，各层上下拉开 ── */
const PK = 0.34;
const PX = 126;
const PY = 462;
const px = (x: number) => +(PX + x * PK).toFixed(1);
const py = (z: number) => +(PY - z * PK).toFixed(1);
/** 各层拉开多少毫米 */
const UP = { boards: 62, haptic: 128, sensor: 204, lower: 284, upper: 350, top: 416 };
const PART_X = { head: -110, floor: 520, keys: 1080, control: 1330 };

/** 构件名，后面（或下面）跟一句说明 */
function Part({ k, x, y, lang, stack }: { k: keyof typeof PARTS; x: number; y: number; lang: Lang; stack?: boolean }) {
  const p = PARTS[k];
  return (
    <text className={p.wakes ? 't a' : 't'} x={x} y={y}>
      {p.name[lang]}
      {p.does[lang].map((d, i) => (
        <tspan className="s" key={d} {...(stack ? { x, dy: i ? 15 : 17 } : { dx: 8 })}>
          {d}
        </tspan>
      ))}
    </text>
  );
}

export function BedParts({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.parts[lang];
  const [lowA, lowB] = lowerPaths(FLAT);
  const lie = bedPose(FLAT);
  const right = px(BED.length) + 16;
  const brace = (z0: number, z1: number) => `M${right} ${py(z1)}h7V${py(z0)}h-7M${right + 7} ${(py(z0) + py(z1)) / 2}h9`;
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="b" className="cs-sl sl-wide">
      <div className="cf__sheet cf__scroll">
        <svg className="sl-parts" viewBox="0 0 1072 530" role="img" aria-label={t.aria}>
          <Side x={PX} y={PY} k={PK}>
            <path className="slb__s" d={`M-300 0H2000`} />
            {/* 床架与床下的两件 */}
            <path className="slb__s" d={box(110, 0, 56, 110) + box(1834, 0, 56, 110)} />
            <path className="slb__m" d={box(0, 110, BED.length, 85)} />
            <path className="slb__m" d={box(PART_X.floor, 92, 240, 18)} />
            <path className="slb__m" d={box(PART_X.control, 58, 220, 52)} />
            <path className="slb__f" d={`M${PART_X.control} 76H300Q210 76 210 40Q210 14 100 14H-300`} />
            {/* 床头与灯 */}
            <g transform={`translate(${PART_X.head} 0)`}>
              <path className="slb__m" d={box(-170, 0, 90, BED.headboardTop)} />
              <path className="slb__dot" d={box(-80, BED.lamp[0], 28, BED.lamp[1] - BED.lamp[0])} />
            </g>
            <path className="slb__hot" transform={`translate(0 ${UP.boards})`} d={boardPaths(FLAT).join('')} />
            <path className="slb__dot" d={box(330, 230 + UP.haptic, 570, 14)} />
            <path className="slb__bar" d={box(430, 230 + UP.sensor, 130, 14)} />
            <path className="slb__m" transform={`translate(0 ${UP.lower})`} d={lowA + lowB} />
            <path className="slb__m" transform={`translate(0 ${UP.upper})`} d={upperPath(FLAT)} />
            <g transform={`translate(0 ${UP.top})`}>
              <Pillow s={FLAT} />
              <path className="slb__p is-soft" d={bodyPath(lie)} />
              <path className="slb__p is-soft" d={armPath(lie)} />
              <path className="slb__dot" d={box(-44, BED.top, 32, 92)} />
            </g>
            {/* 床边按键：装在床侧，挡在下层前面 */}
            <path className="slb__key" d={box(PART_X.keys, 276 + UP.lower, 100, 78)} />
            <path className="slb__f" d={[18, 50, 82].map((dx) => `M${PART_X.keys + dx} ${298 + UP.lower}v34`).join('')} />
          </Side>
          <path className="lead" d={brace(BED.top - BED.thick + UP.lower, BED.top + UP.upper)} />
          <path className="lead" d={brace(110, BED.top - BED.thick + UP.boards)} />
          <path className="lead" d={`M${px(PART_X.floor + 120)} ${py(88)}V${PY + 22}M${px(PART_X.control + 110)} ${py(54)}V${PY + 22}M${px(-28)} ${py(BED.top + 92 + UP.top) - 4}V${py(1160)}`} />
          <Part k="light" x={px(PART_X.head - 170)} y={py(1100) - 46} lang={lang} stack />
          <Part k="speaker" x={px(-28) + 8} y={py(1160) + 4} lang={lang} />
          <Part k="mattress" x={right + 24} y={(py(BED.top - BED.thick + UP.lower) + py(BED.top + UP.upper)) / 2 - 12} lang={lang} stack />
          <Part k="boards" x={right + 24} y={(py(110) + py(BED.top - BED.thick + UP.boards)) / 2 - 12} lang={lang} stack />
          <Part k="sensor" x={px(560) + 12} y={py(237 + UP.sensor) + 4} lang={lang} />
          <Part k="haptic" x={px(900) + 12} y={py(237 + UP.haptic) + 4} lang={lang} />
          <Part k="keys" x={px(PART_X.keys + 100) + 12} y={py(315 + UP.lower) + 4} lang={lang} />
          <Part k="floor" x={px(PART_X.floor)} y={PY + 38} lang={lang} />
          <Part k="control" x={px(PART_X.control)} y={PY + 38} lang={lang} />
        </svg>
      </div>
    </Fig>
  );
}

/* ── 早上与睡前的床头灯：两张房间剖面。左边只画照到眼睛的那部分光，右边画光照到的范围 ── */
const ROOM = { wall: -200, far: 2960, ceiling: 2500 };
const RK = 0.15;

export function LampTwoUse({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.lamp[lang];
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="b" className="cs-sl">
      <div className="cf__sheet sl-pair" role="img" aria-label={t.aria}>
        {[FLAT, bedShape(45, 14)].map((s, i) => {
          const pose = bedPose(s);
          const lit = s.back ? spill(s, ROOM.ceiling, ROOM.far) : null;
          return (
            <div key={i}>
              <svg viewBox="7.2 8.2 475.6 376.6" aria-hidden="true">
                <Side x={38} y={384} k={RK}>
                  {lit ? (
                    <>
                      <path className="slb__glow" d={lit.full} />
                      <path className="slb__glow is-dim" d={lit.part} />
                    </>
                  ) : (
                    <path className="slb__glow is-beam" d={light(s, pose, 0)} />
                  )}
                  <path className="slb__room" d={`M${ROOM.wall} 0H${ROOM.far}V${ROOM.ceiling}H${ROOM.wall}z`} />
                  {lit ? <path className="slb__on is-lit" d={`M${PANEL_X} ${ROOM.ceiling}H${ROOM.far}V${lit.wall}`} /> : null}
                  <Frame lit />
                  <Pillow s={s} />
                  <Mattress s={s} />
                  <Person pose={pose} />
                </Side>
                {lit ? (
                  <>
                    <text className="n" x={300} y={28}>
                      {t.surfaces[0]}
                    </text>
                    <text className="n" x={38 + ROOM.far * RK - 10} y={384 - 2180 * RK} textAnchor="end">
                      {t.surfaces[1]}
                    </text>
                  </>
                ) : null}
              </svg>
              <b>{t.names[i]}</b>
              <span>{t.notes[i]}</span>
            </div>
          );
        })}
      </div>
    </Fig>
  );
}

/* ── 背板后移与床垫切口：三个位置各一列，上面整张床，下面髋部放大，髋部上下对齐 ── */
const B_POS: [number, number][] = [[0, 0], [22.5, 7], [45, 14]];
const BW = 318;
const BK = 0.138;
const DK = 0.5; // 放大图每毫米多少像素
const B_FLOOR = 176;
const D_TOP = 212; // 放大图的画框
const D_H = 216;
const D_Z = 560; // 画框上沿的高度，毫米
const dx = (x: number) => +(BW / 2 + (x - BED.fold) * DK).toFixed(1);
const dy = (z: number) => D_TOP + (D_Z - z) * DK;

export function BackMove({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.back[lang];
  const frame = `M0 ${D_TOP}h${BW}v${D_H}H0z`;
  const [top, bot] = [BED.top, BED.top - BED.thick];
  const crop = box(BED.fold - BW / 2 / DK, D_Z - D_H / DK, BW / DK, D_H / DK);
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="b" className="cs-sl">
      <div className="cf__sheet sl-back" role="img" aria-label={t.aria}>
        {B_POS.map(([back, knee], i) => {
          const s = bedShape(back, knee);
          const [x0, x1] = [dx(BED.fold - 5), dx(s.onBack(BED.fold - 5, bot - 25)[0])];
          const ay = dy(158);
          return (
            <div key={back}>
              <b>{t.names[i]}</b>
              <svg viewBox={`0 0 ${BW} ${D_TOP + D_H + 1}`} aria-hidden="true">
                <clipPath id={`sl-b-${i}`}>
                  <path d={frame} />
                </clipPath>
                <Side x={BW / 2 - BED.fold * BK} y={B_FLOOR} k={BK}>
                  <path className="slb__s" d="M-210 0H2080" />
                  <Frame />
                  <Pillow s={s} />
                  <Mattress s={s} gap boards />
                  <Person pose={bedPose(s)} />
                  <path className="slb__f is-dash" d={crop} />
                </Side>
                <g clipPath={`url(#sl-b-${i})`}>
                  <Side x={dx(0)} y={dy(0)} k={DK}>
                    <Mattress s={s} gap boards />
                    <path className="slb__p is-soft" d={bodyPath(bedPose(s))} />
                  </Side>
                </g>
                <path className="slb__s" d={frame} />
                {i ? (
                  <>
                    <path className="slb__f is-dash" d={`M${x0} ${dy(225)}V${ay + 9}`} />
                    <path className="slb__f" d={`M${x1} ${dy(s.onBack(BED.fold - 5, bot - 25)[1]) + 5}V${ay + 9}`} />
                    <path className="slb__on" d={`M${x0 - 4} ${ay}H${x1 + 3}m7 -4l-7 4l7 4`} />
                    {i === 2 ? (
                      <text className="t a" x={x0 + 10} y={ay + 4}>
                        {t.slide}
                      </text>
                    ) : null}
                  </>
                ) : (
                  <>
                    <text className="t" x={12} y={dy(top - UPPER / 2) + 4}>
                      {t.upper}
                    </text>
                    <text className="t" x={12} y={dy((top - UPPER + bot) / 2) + 4}>
                      {t.lower}
                    </text>
                    <text className="t" x={12} y={dy(bot - 25) + 18}>
                      {t.board}
                    </text>
                    <Dim x={BW - 24} y1={dy(top)} y2={dy(bot)} label={String(BED.thick)} />
                  </>
                )}
                {i !== 1 ? (
                  <text className="t a" x={i ? dx(1030) : dx(BED.fold) + 10} y={dy((top - UPPER + bot) / 2 + (i ? 34 : 0)) + 4}>
                    {t.cut[i ? 1 : 0]}
                  </text>
                ) : null}
              </svg>
            </div>
          );
        })}
      </div>
    </Fig>
  );
}

/* ── 不同身高的关节位置：三个人仰卧、髋关节对齐，最下面的躺在床垫上。竖带 = 肩、膝各自落在多宽的范围里 ── */
const JK = 0.4;
const JX = 136;
const J_ROW = [134, 238, 342]; // 三个人躺着的面
const J_DEPTH = [0.94, 1, 1.06];
const J_UP = { shoulder: 92, hip: 97, knee: 66 };
const jx = (x: number) => +(JX + x * JK).toFixed(1);
type Joint = keyof typeof J_UP;
const joint = (j: Joint, k: number) => [jx(bodyAt(j, k)), +(J_ROW[k] - J_UP[j] * J_DEPTH[k] * JK).toFixed(1)];
/** 各人的体型：头顶到髋、髋到膝、膝到踝的长度取《折线位置表》 */
const bodyOf = (k: number) =>
  bedPose(FLAT, {
    neck: 2,
    size: {
      trunk: (BED.fold - bodyAt('top', k)) / (BED.fold - bodyAt('top', 1)),
      thigh: bodyAt('knee', k) - BED.fold,
      shank: bodyAt('ankle', k) - bodyAt('knee', k),
      depth: J_DEPTH[k],
    },
  });

export function BodyRule({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.body[lang];
  const bottom = J_ROW[2] + BED.thick * JK;
  const bands = (['shoulder', 'knee'] as const).map((j) => ({ j, x: [bodyAt(j, 0), bodyAt(j, 2)].map(jx).sort((m, n) => m - n) }));
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="b" className="cs-sl sl-wide">
      <div className="cf__sheet cf__scroll">
        <svg className="sl-body" viewBox="0 0 1072 490" role="img" aria-label={t.aria}>
          <Side x={JX} y={J_ROW[2] + BED.top * JK} k={JK}>
            <Mattress s={FLAT} />
          </Side>
          {BODY_STATURES.map((h, k) => (
            <g key={h}>
              {k < 2 ? <path className="lie" d={`M${jx(0)} ${J_ROW[k]}H${jx(BED.length)}`} /> : null}
              <Side x={JX} y={J_ROW[k] + BED.top * JK} k={JK}>
                <path className="slb__p" d={bodyPath(bodyOf(k))} />
              </Side>
              <text className="t" x={JX - 24} y={J_ROW[k] - 34} textAnchor="end">
                {(h / 1000).toFixed(2)} m
              </text>
            </g>
          ))}
          {bands.map(({ j, x: [a, b] }) => (
            <g key={j}>
              <rect className="band" x={a} y={42} width={b - a} height={bottom - 42} />
              <path className="tie" d={`M${[0, 1, 2].map((k) => joint(j, k).join(' ')).join('L')}`} />
              <text className="t" x={(a + b) / 2} y={32} textAnchor="middle">
                {t.joints[j]}
              </text>
              <path className="dim" d={`M${a} ${bottom + 14}v10M${b} ${bottom + 14}v10M${a} ${bottom + 19}H${b}`} />
              <text className="n" x={(a + b) / 2} y={bottom + 42} textAnchor="middle">
                {bodySpread(j)}
              </text>
            </g>
          ))}
          <text className="n" x={(bands[0].x[1] + bands[1].x[0]) / 2} y={bottom + 42} textAnchor="middle">
            {t.spread}
          </text>
          <path className="hip" d={`M${jx(BED.fold)} 42V${bottom}`} />
          <text className="t a" x={jx(BED.fold)} y={32} textAnchor="middle">
            {t.joints.hip}
          </text>
          {(['shoulder', 'hip', 'knee'] as const).map((j) =>
            [0, 1, 2].map((k) => <circle className={j === 'hip' ? 'joint is-hip' : 'joint'} key={j + k} cx={joint(j, k)[0]} cy={joint(j, k)[1]} r={j === 'hip' ? 4.5 : 3.2} />),
          )}
        </svg>
      </div>
    </Fig>
  );
}

/* ── App 两屏（线框）：明早的计划，昨晚的记录。记录的九条 = 十格里后面的九格 ── */
export function AppScreens({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = APP_COPY[lang];
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="b" className="cs-sl">
      <div className="cf__sheet sl-app" role="group" aria-label={t.aria}>
        <div className="sl-phone">
          <b>{t.plan.head}</b>
          <dl>
            <div className="is-big">
              <dt>{t.plan.getUp[0]}</dt>
              <dd>{t.plan.getUp[1]}</dd>
            </div>
            <div>
              <dt>{t.plan.lead[0]}</dt>
              <dd>{t.plan.lead[1]}</dd>
            </div>
            <div>
              <dt>{t.plan.limit}</dt>
              <dd className="sl-seg">
                {t.plan.opts.map((o) => (
                  <i className={o === WAKE.limit ? 'is-on' : undefined} key={o}>
                    {o}
                  </i>
                ))}
                {t.plan.unit}
              </dd>
            </div>
          </dl>
          <span className="sl-phone__sub">{t.plan.sub}</span>
          <ol className="sl-line is-plan">
            {t.plan.list.map(([when, what]) => (
              <li key={when}>
                <i>{when}</i>
                <span>
                  {what.map((w) => (
                    <em key={w}>{w}</em>
                  ))}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="sl-phone">
          <b>{t.log.head}</b>
          <span className="sl-phone__sub">
            {t.log.cols[0]} · <em>{t.log.cols[1]}</em>
          </span>
          <ol className="sl-line">
            {t.log.list.map(([what, why], i) => (
              <li key={what}>
                <i>{NIGHT[i + 1].time[lang]}</i>
                <span>
                  <em>{what}</em>
                  <small>{why}</small>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Fig>
  );
}

/* ── 64 项功能的评分差：一项一个点，同值的往上叠 ── */
const GX = 60;
const GW = 952;
const G_MIN = -0.2;
const G_MAX = 0.5;
const G_Y = 176;
const gx = (d: number) => +(GX + ((d - G_MIN) / (G_MAX - G_MIN)) * GW).toFixed(1);
const signed = (d: number, n = 2) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(n)}`;

export function GapStrip({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = DRAW_COPY.gap[lang];
  const stack = new Map<number, number>();
  const dots = [...SLEEP.gaps]
    .sort((a, b) => a.delta - b.delta)
    .map((g) => {
      const bin = Math.round(g.delta * 100);
      const level = stack.get(bin) ?? 0;
      stack.set(bin, level + 1);
      return { key: g.key, x: gx(bin / 100), y: G_Y - 9 - level * 13 };
    });
  const base = SLEEP.gapBase.wake - SLEEP.gapBase.rest;
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="b" className="cs-sl">
      <div className="cf__sheet">
        <svg className="sl-gap" viewBox="0 0 1072 226" role="img" aria-label={t.aria}>
          <path className="axis" d={`M${GX - 16} ${G_Y}H${GX + GW + 16}${[-0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4, 0.5].map((d) => `M${gx(d)} ${G_Y}v5`).join('')}`} />
          {[-0.2, 0, 0.2, 0.4].map((d) => (
            <text className="n ax" key={d} x={gx(d)} y={G_Y + 22} textAnchor="middle">
              {d ? signed(d, 1) : '0'}
            </text>
          ))}
          <path className="mean" d={`M${gx(base)} ${G_Y}V84`} />
          <text className="n" x={gx(base) - 8} y={94} textAnchor="end">
            {t.base} {signed(base)}
          </text>
          {dots.map((d) => (
            <circle className={GAP_NOTED.some((n) => n.key === d.key) ? 'dot is-on' : 'dot'} key={d.key} cx={d.x} cy={d.y} r={4.6} />
          ))}
          {GAP_NOTED.map((n, i) => {
            const d = dots.find((x) => x.key === n.key)!;
            const y = 40 + i * 24;
            const end = gx(0.47);
            return (
              <g key={n.key}>
                <path className="lead" d={`M${end} ${y - 4}H${d.x}V${d.y - 8}`} />
                <text className="t" x={end - 8} y={y} textAnchor="end">
                  {n.label[lang]} <tspan className="v">{signed(gapOf(n.key).delta)}</tspan>
                </text>
              </g>
            );
          })}
        </svg>
        {/* 窄屏：整条图缩进框里，两项的名字写在图下 */}
        <div className="sl-gap__list">
          {GAP_NOTED.map((n) => (
            <span key={n.key}>
              <i>{signed(gapOf(n.key).delta)}</i>
              {n.label[lang]}
            </span>
          ))}
        </div>
      </div>
    </Fig>
  );
}
