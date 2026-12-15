'use client';

import { useState, type KeyboardEvent } from 'react';
import raw from '../../../../src/lib/site/figs/sight-rays.json';
import { Fig, type Lang } from './kit';
import './sense-figs.css';

/**
 * 项目二 · 定位的原理（2026-12-14）：每台摄像头给一条视线，叠在一起交在一点。
 * 四台各一列，自上而下是这台的画面（要求的那个点圈出来）、只画这台那条视线的一张平面、同一条视线的正立面；
 * 等号右边是叠在一起的那一张，平面与正立面上下对位。点一台摄像头把它的那一张拿掉或放回；
 * 可以换成求猫的头，这一刻它被访客挡住一台。
 *
 * 画面是 scripts/cohabit-sense/principle-rays.mjs 画好的片段，视线、交点、挡在哪是它写出的数（sight-rays.json），
 * 取的是九个情形里「路过」那一刻；与 项目二_感知层/principle-rays.png 同一份数据。视线按真实位置画，没有加检测误差。
 */
interface Ray {
  end: number[];
  seen: boolean;
  hit?: number[];
  at: number[];
  maybe: number[][];
}
interface Target {
  p: number[];
  name: { side: number; dy: number };
  rays: Ray[];
  skel: number[][];
}
const D = raw as unknown as {
  room: number;
  ceil: number;
  fw: number;
  fh: number;
  cams: number[][];
  units: { x: number; y: number; r: number; top: number }[];
  blocked: number;
  person: Target;
  cat: Target;
  frames: string[];
};
type Who = 'person' | 'cat';

const T = {
  zh: {
    title: '定位的原理',
    meta: '平面与正立面上下对位 · 点一台摄像头，拿掉或放回它的那一张',
    cam: (n: number) => `${n} 号摄像头`,
    stack: '叠在一起',
    rows: ['画面', '平面', '正立面'],
    who: { person: '访客的头', cat: '猫的头' },
    group: '求哪个点',
    many: (n: number, z: string) => `${n} 条视线交在一点 · 离地 ${z} m`,
    one: '只有 1 条视线 · 点在这条线上，位置定不下来',
    none: '没有视线',
    cut: (n: number) => ` · ${n} 号被访客挡住`,
    cap: '一台摄像头的画面只能说明这个点在从镜头出发的一条线上，线上的三个圆圈是它可能在的位置。几台的线画在同一张平面和同一张正立面上，交在的那一点就是它在房间里的位置。猫的头在这一刻被访客挡住一台，另外三台照样交出来。视线按此刻的真实位置画，没有加检测的误差。',
    aria: '四台摄像头各给一条视线，叠在同一张平面和正立面上交在一点',
    toggle: (n: number, on: boolean) => `${n} 号摄像头的那一张，${on ? '已放上' : '已拿掉'}`,
  },
  en: {
    title: 'How a position is found',
    meta: 'plan and elevation aligned · click a camera to remove or restore its sheet',
    cam: (n: number) => `Camera ${n}`,
    stack: 'Stacked',
    rows: ['View', 'Plan', 'Elevation'],
    who: { person: 'Visitor’s head', cat: 'Cat’s head' },
    group: 'Point to locate',
    many: (n: number, z: string) => `${n} lines of sight meet at one point · ${z} m above the floor`,
    one: 'Only 1 line of sight · the point lies somewhere on it',
    none: 'No line of sight',
    cut: (n: number) => ` · camera ${n} is blocked by the visitor`,
    cap: 'One camera’s view only shows that the point lies on a line starting at the lens. The three circles on the line are places where it could be. When the lines from several cameras are drawn on the same plan and the same elevation, the point where they meet is its position in the room. At this moment the visitor blocks one camera’s view of the cat’s head, and the other three still meet. The lines are drawn from the true positions, without detection error.',
    aria: 'Four cameras each give one line of sight. Stacked on the same plan and elevation, the lines meet at one point.',
    toggle: (n: number, on: boolean) => `Sheet of camera ${n}, ${on ? 'in the stack' : 'removed'}`,
  },
} as const;

// ── 版式（viewBox 里的像素）──
const ML = 30;
const CW = 172;
const GP = 22;
const GE = 34;
const K = CW / D.room;
const FS = CW / D.fw;
const FH = D.fh * FS;
const EH = D.ceil * K;
const TOP = 6;
const yF = TOP + 32;
const yP = yF + FH + 26;
const yE = yP + CW + 24;
const H = Math.ceil(yE + EH + 10);
const XS = [0, 1, 2, 3].map((k) => ML + k * (CW + GP));
const XO = XS[3] + CW + GE;
const W = XO + CW + 14;

const f = (v: number) => +v.toFixed(1);
const half = D.room / 2;
/** 平面：世界坐标 → 一张片里的像素 */
const px = (x0: number, wx: number) => f(x0 + (wx + half) * K);
const py = (wy: number) => f(yP + (wy + half) * K);
const pz = (z: number) => f(yE + EH - z * K);

function Arrow({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path className="sr__arrow" d={`M${x} ${y}v12`} />
      <path className="sr__arrow--tip" d={`M${x} ${y + 18}l-4 -7h8z`} />
    </g>
  );
}
function Cross({ x, y }: { x: number; y: number }) {
  return <path className="sr__ray" d={`M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8`} />;
}

export function SightRays({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const [on, setOn] = useState([true, true, true, true]);
  const [who, setWho] = useState<Who>('person');
  const tg = D[who];
  const flip = (ci: number) => setOn((v) => v.map((b, k) => (k === ci ? !b : b)));
  const key = (ci: number) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flip(ci);
    }
  };
  /** 叠上去、并且看得见这个点的几台 */
  const act = [0, 1, 2, 3].filter((ci) => on[ci] && tg.rays[ci].seen);
  const cutOn = [0, 1, 2, 3].filter((ci) => on[ci] && !tg.rays[ci].seen);
  const met = act.length >= 2;
  const z = tg.p[2].toFixed(2);
  const read = (act.length >= 2 ? t.many(act.length, z) : act.length === 1 ? t.one : t.none) + cutOn.map((ci) => t.cut(ci + 1)).join('');
  const X = px(XO, tg.p[0]);
  const Y = py(tg.p[1]);
  const Z = pz(tg.p[2]);
  /** 立面里同一面墙上的两台重合：这一侧用到了哪几台 */
  const wall = (side: number, list: number[]) => list.filter((ci) => Math.sign(D.cams[ci][0]) === side);

  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="v" cap={t.cap} className="sc fig-sight">
      <div className="cf__sheet sr">
        <div className="cf__scroll">
          <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t.aria}>
            {t.rows.map((s, k) => {
              const y = k === 0 ? yF + FH / 2 : k === 1 ? yP + CW / 2 : yE + EH / 2;
              return (
                <text key={s} className="sr__row" transform={`translate(${ML - 16} ${f(y)}) rotate(-90)`} textAnchor="middle">
                  {s}
                </text>
              );
            })}

            {XS.map((x, ci) => {
              const r = tg.rays[ci];
              const o = D.cams[ci];
              const stop = r.seen ? r.end : (r.hit ?? r.end);
              return (
                <g key={ci} className="sr__cam" role="button" tabIndex={0} aria-pressed={on[ci]} aria-label={t.toggle(ci + 1, on[ci])} onClick={() => flip(ci)} onKeyDown={key(ci)}>
                  <rect className="sr__hit" x={x - 7} y={TOP - 4} width={CW + 14} height={f(yE + EH - TOP + 10)} />
                  {/* 小方块是开关的样子：实心 = 这一张叠在里面 */}
                  <rect className={on[ci] ? 'sr__sq' : 'sr__sq sr__sq--off'} x={x + 0.5} y={TOP + 6} width={11} height={11} />
                  <text className="t" x={x + 19} y={TOP + 16}>
                    {t.cam(ci + 1)}
                  </text>
                  <g className="sr__body">
                    <g transform={`translate(${x} ${f(yF)}) scale(${FS})`} dangerouslySetInnerHTML={{ __html: D.frames[ci] }} />
                    <circle className="sr__ring" cx={f(x + r.at[0] * FS)} cy={f(yF + r.at[1] * FS)} r={6.5} strokeDasharray={r.seen ? undefined : '2.5 2.5'} />
                    <Arrow x={x + CW / 2} y={f(yF + FH + 5)} />
                    {/* 一张片：平面 */}
                    <rect className="sr__sheet" x={x} y={f(yP)} width={CW} height={CW} />
                    <path className={r.seen ? 'sr__ray' : 'sr__ray sr__ray--cut'} d={`M${px(x, o[0])} ${py(o[1])}L${px(x, stop[0])} ${py(stop[1])}`} />
                    {r.seen ? r.maybe.map((q, k) => <circle key={k} className="sr__maybe" cx={px(x, q[0])} cy={py(q[1])} r={3.4} />) : <Cross x={px(x, stop[0])} y={py(stop[1])} />}
                    {D.cams.map((c, k) => (
                      <rect key={k} className={k === ci ? 'sr__sq' : 'sr__sq sr__sq--off'} x={px(x, c[0]) - 4} y={py(c[1]) - 4} width={8} height={8} />
                    ))}
                    {/* 同一条视线的正立面 */}
                    <rect className="sr__sheet" x={x} y={f(yE)} width={CW} height={f(EH)} />
                    <path className="sr__floor" d={`M${x} ${f(yE + EH)}h${CW}`} />
                    <path className={r.seen ? 'sr__ray' : 'sr__ray sr__ray--cut'} d={`M${px(x, o[0])} ${pz(o[2])}L${px(x, stop[0])} ${pz(stop[2])}`} />
                    {r.seen ? r.maybe.map((q, k) => <circle key={k} className="sr__maybe" cx={px(x, q[0])} cy={pz(q[2])} r={3.4} />) : <Cross x={px(x, stop[0])} y={pz(stop[2])} />}
                    {[-1, 1].map((side) => (
                      <rect key={side} className={Math.sign(o[0]) === side ? 'sr__sq' : 'sr__sq sr__sq--off'} x={px(x, side * Math.abs(D.cams[0][0])) - 4} y={pz(o[2]) - 4} width={8} height={8} />
                    ))}
                  </g>
                  {ci < 3 ? (
                    <>
                      <text className="sr__sign" x={x + CW + GP / 2} y={f(yP + CW / 2 + 7)} textAnchor="middle">
                        +
                      </text>
                      <text className="sr__sign" x={x + CW + GP / 2} y={f(yE + EH / 2 + 7)} textAnchor="middle">
                        +
                      </text>
                    </>
                  ) : null}
                </g>
              );
            })}

            <text className="sr__sign" x={XO - GE / 2} y={f(yP + CW / 2 + 7)} textAnchor="middle">
              =
            </text>
            <text className="sr__sign" x={XO - GE / 2} y={f(yE + EH / 2 + 7)} textAnchor="middle">
              =
            </text>

            {/* 叠在一起 */}
            <text className="t" x={XO} y={TOP + 16}>
              {t.stack}
            </text>
            {/* 几张片错开叠着：拿掉的那张不画 */}
            {[0, 1, 2, 3].map((ci) => {
              if (!on[ci]) return null;
              const S0 = 52;
              const OFF = 10;
              const k0 = S0 / D.room;
              const x0 = XO + (CW - S0 - OFF * 3) / 2 + ci * OFF;
              const y0 = yF + (FH - S0 - OFF * 3) / 2 + (3 - ci) * OFF;
              const r = tg.rays[ci];
              const o = D.cams[ci];
              const stop = r.seen ? r.end : (r.hit ?? r.end);
              const mx = (wx: number) => f(x0 + (wx + half) * k0);
              const my = (wy: number) => f(y0 + (wy + half) * k0);
              return (
                <g key={ci}>
                  <rect className="sr__sheet" x={f(x0)} y={f(y0)} width={S0} height={S0} />
                  <path className={r.seen ? 'sr__ray' : 'sr__ray sr__ray--cut'} d={`M${mx(o[0])} ${my(o[1])}L${mx(stop[0])} ${my(stop[1])}`} />
                  <rect className="sr__sq" x={mx(o[0]) - 2.5} y={my(o[1]) - 2.5} width={5} height={5} />
                </g>
              );
            })}
            <Arrow x={XO + CW / 2} y={f(yF + FH + 5)} />

            {/* 平面 */}
            <rect className="sr__sheet" x={XO} y={f(yP)} width={CW} height={CW} />
            {D.units.map((u, k) => (
              <rect key={k} className="sr__unit" x={px(XO, u.x - u.r)} y={py(u.y - u.r)} width={f(2 * u.r * K)} height={f(2 * u.r * K)} />
            ))}
            {[0, 1, 2, 3].map((ci) => {
              if (!on[ci]) return null;
              const r = tg.rays[ci];
              const o = D.cams[ci];
              const stop = r.seen ? r.end : (r.hit ?? r.end);
              return (
                <g key={ci}>
                  <path className={r.seen ? 'sr__ray' : 'sr__ray sr__ray--cut'} d={`M${px(XO, o[0])} ${py(o[1])}L${px(XO, stop[0])} ${py(stop[1])}`} />
                  {r.seen ? null : <Cross x={px(XO, stop[0])} y={py(stop[1])} />}
                </g>
              );
            })}
            {act.length === 1 ? tg.rays[act[0]].maybe.map((q, k) => <circle key={k} className="sr__maybe" cx={px(XO, q[0])} cy={py(q[1])} r={3.4} />) : null}
            {D.cams.map((c, ci) => (
              <g key={ci}>
                <rect className={act.includes(ci) ? 'sr__sq' : 'sr__sq sr__sq--off'} x={px(XO, c[0]) - 4} y={py(c[1]) - 4} width={8} height={8} />
                <text className="n" x={px(XO, c[0]) + (c[0] < 0 ? -8 : 8)} y={py(c[1]) + 3.5} textAnchor={c[0] < 0 ? 'end' : 'start'}>
                  {ci + 1}
                </text>
              </g>
            ))}

            {/* 正立面 */}
            <rect className="sr__sheet" x={XO} y={f(yE)} width={CW} height={f(EH)} />
            <path className="sr__floor" d={`M${XO} ${f(yE + EH)}h${CW}`} />
            {D.units.map((u, k) => (
              <path key={k} className="sr__unit" d={`M${px(XO, u.x - u.r)} ${pz(u.top)}H${px(XO, u.x + u.r)}M${px(XO, u.x)} ${pz(u.top)}V${f(yE)}`} />
            ))}
            {tg.skel.map((s, k) => (
              <path key={k} className="sr__skel" d={`M${px(XO, s[0])} ${pz(s[1])}L${px(XO, s[2])} ${pz(s[3])}`} />
            ))}
            {act.map((ci) => {
              const r = tg.rays[ci];
              const o = D.cams[ci];
              return <path key={ci} className="sr__ray" d={`M${px(XO, o[0])} ${pz(o[2])}L${px(XO, r.end[0])} ${pz(r.end[2])}`} />;
            })}
            {act.length === 1 ? tg.rays[act[0]].maybe.map((q, k) => <circle key={k} className="sr__maybe" cx={px(XO, q[0])} cy={pz(q[2])} r={3.4} />) : null}
            {[-1, 1].map((side) => {
              const here = wall(side, [0, 1, 2, 3]);
              const used = wall(side, act);
              const cx = px(XO, D.cams[here[0]][0]);
              return (
                <g key={side}>
                  <rect className={used.length ? 'sr__sq' : 'sr__sq sr__sq--off'} x={cx - 4} y={pz(D.cams[here[0]][2]) - 4} width={8} height={8} />
                  <text className={used.length ? 'n' : 'n d'} x={side < 0 ? XO - 4 : XO + CW + 4} y={f(yE - 6)} textAnchor={side < 0 ? 'start' : 'end'}>
                    {(used.length ? used : here).map((ci) => ci + 1).join(' · ')}
                  </text>
                </g>
              );
            })}

            {met ? (
              <g>
                <path className="sr__tie" d={`M${X} ${Y + 12}V${f(yP + CW)}M${X} ${f(yE)}V${Z - 12}`} />
                <circle className="sr__pt" cx={X} cy={Y} r={4.4} />
                <circle className="sr__ring" cx={X} cy={Y} r={9} />
                <text className="sr__name" x={X + tg.name.side * 14} y={Y + tg.name.dy} textAnchor={tg.name.side > 0 ? 'start' : 'end'}>
                  {t.who[who]}
                </text>
                <circle className="sr__pt" cx={X} cy={Z} r={4.4} />
                <circle className="sr__ring" cx={X} cy={Z} r={9} />
              </g>
            ) : null}
          </svg>
        </div>
        <div className="cf__ctl">
          <span className="cf__seg" role="group" aria-label={t.group}>
            {(['person', 'cat'] as const).map((w) => (
              <button key={w} type="button" className="cf__btn" aria-pressed={who === w} onClick={() => setWho(w)}>
                {t.who[w]}
              </button>
            ))}
          </span>
          <span className="cf__read" aria-live="polite">
            {read}
          </span>
        </div>
      </div>
    </Fig>
  );
}
