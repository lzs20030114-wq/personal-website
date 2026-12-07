'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import GEO from '../../../../src/lib/site/figs/hand-meeting.json';
import { Duet, FIELD, STEP, armPath, forearm, headingAt, ringsPath, rodPath, type Meeting, type Status } from '../../../../src/lib/site/figs/hand-meeting';
import { useInView, useReducedMotion } from '../hooks';
import { Fig, type Lang } from './kit';
import './HandMeeting.css';

/**
 * 项目一 · 同一只手，两种回应（2026-12-07，取代两格台架截图）：两台机器的俯视图并排，同一比例。
 * 左边热情型，右边默认回避型，可换沉静型、乱序随机型。两边的手是同一只手，相对机器的位置相同。
 * 行为引擎与臂的求解器在浏览器里现跑（src/lib/site/figs/hand-meeting.ts）。平时由脚本放一只手，指针或手指进来就换成读者的手。
 * 底座不动，机身绕轴心转；弧线 = 手进来以后转了多少，虚线 = 原来的朝向。逐帧只改 SVG 属性，不进 React 状态。
 */
type Kind = 'A' | 'B' | 'C' | 'D';
type Word = Status | 'back' | 'slow';
const RIGHT = ['C', 'B', 'D'] as const;
const W = FIELD.x1 - FIELD.x0;
const H = FIELD.y1 - FIELD.y0;
const R = 292; // 朝向弧的半径
const LIFT = 46; // 触屏：手画在手指上方这么多像素
const STAY = 8000; // 手指抬起或鼠标停着不动这么久（毫秒），换回脚本；碰到手到握住约 6 秒

const T = {
  zh: {
    title: '同一只手，不同的回应',
    meta: '俯视 · 实时计算',
    how: '移动指针，手跟着动',
    tap: '点哪里，手就到哪里',
    name: { A: '热情型', B: '沉静型', C: '回避型', D: '乱序随机型' },
    pick: { A: '热情', B: '沉静', C: '回避', D: '乱序随机' },
    choose: '右边换一种性格',
    word: {
      rest: '呼吸',
      blind: '手在感知范围外',
      turnTo: '转向手',
      reach: '臂伸向手',
      wrap: '臂缠住手',
      hold: '缠住并轻轻握着',
      chase: '手抽走，臂追一次',
      search: '臂左右摆动',
      turnAside: '侧过身',
      bendAway: '臂弯向另一侧',
      dodge: '臂迅速避开',
      lookAway: '身体转开',
      slow: '身体慢慢转开',
      startle: '受惊，臂快速收缩',
      back: '转回原处',
    },
    alt: '俯视图。一只手从下方靠近机器，',
    does: { A: '机身转向手，臂伸过去缠住手。', B: '机身慢慢转开，臂没有动作。', C: '机身侧过去，臂弯向另一侧。', D: '每次的回应都不同。' },
  },
  en: {
    title: 'One hand, different responses',
    meta: 'plan view · computed live',
    how: 'move the pointer to move the hand',
    tap: 'tap to place the hand',
    name: { A: 'Warm type', B: 'Calm type', C: 'Avoidant type', D: 'Random type' },
    pick: { A: 'Warm', B: 'Calm', C: 'Avoidant', D: 'Random' },
    choose: 'Choose the type on the right',
    word: {
      rest: 'breathing',
      blind: 'hand out of sensing range',
      turnTo: 'turns towards the hand',
      reach: 'reaches for the hand',
      wrap: 'arm wraps around the hand',
      hold: 'holds the hand gently',
      chase: 'follows the hand once',
      search: 'arm swings from side to side',
      turnAside: 'turns sideways',
      bendAway: 'arm bends to the other side',
      dodge: 'arm moves out of the way',
      lookAway: 'body turns away',
      slow: 'body turns slowly away',
      startle: 'startled, arm contracts',
      back: 'turns back',
    },
    alt: 'Plan view. A hand approaches the machine from below. ',
    does: { A: 'The body turns towards the hand, and the arm reaches out and wraps around it.', B: 'The body turns slowly away, and the arm does not respond.', C: 'The body turns sideways, and the arm bends to the other side.', D: 'The response differs each time.' },
  },
} as const;

/* ── 不动的线（毫米） ── */
const box = ([x, y, w, h]: number[]) => `M${x} ${y}h${w}v${h}h${-w}z`;
const FRAME = [...GEO.rails.beam, ...GEO.rails.part].map(box).join('');
const RAILS = GEO.rails.rail.map(box).join('');
/** 机身底色：导轨两端连成的外形，盖住下面的底座 */
const DECK = (() => {
  const q = GEO.rails.rail;
  const up = q.map(([x, y]) => `${x - 8} ${y}`);
  const dn = q.map(([x, y, , h]) => `${x - 8} ${y + h}`).reverse();
  const [x, y, w, h] = q[q.length - 1];
  return `M${up.join('L')}L${x + w} ${y}V${y + h}L${dn.join('L')}Z`;
})();
const n1 = (v: number) => String(Math.round(v * 10) / 10);

/** 转过的角度；25° 以内不写，臂还会扫过写字的地方 */
const turned = (d: number) => (Math.abs(d) < 0.44 ? '' : `${Math.round((Math.abs(d) * 180) / Math.PI)}°`);
/** 朝向弧：从原来的朝向到此刻的朝向，末端一个箭头 */
function turnPath(from: number, yaw: number): string {
  const d = yaw - from;
  if (Math.abs(d) < 0.07) return '';
  const a = headingAt(from, R);
  const b = headingAt(yaw, R);
  const s = Math.sign(d);
  const back = (q: number, r: number) => headingAt(yaw - s * q, r);
  const p = back(0.05, R - 9);
  const q = back(0.05, R + 9);
  return `M${n1(a.x)} ${n1(a.y)}A${R} ${R} 0 ${Math.abs(d) > Math.PI ? 1 : 0} ${s > 0 ? 0 : 1} ${n1(b.x)} ${n1(b.y)}M${n1(p.x)} ${n1(p.y)}L${n1(b.x)} ${n1(b.y)}L${n1(q.x)} ${n1(q.y)}`;
}
const fromPath = (yaw: number) => {
  const a = headingAt(yaw, 0);
  const b = headingAt(yaw, R + 34);
  return `M${n1(a.x)} ${n1(a.y)}L${n1(b.x)} ${n1(b.y)}`;
};
/** 转了多少度写在原来朝向那条虚线的外端 */
const degAt = (yaw: number) => {
  const p = headingAt(yaw, R + 34);
  const c = Math.cos(yaw);
  return { left: `${(((p.x - FIELD.x0) / W) * 100).toFixed(2)}%`, top: `${(((p.y - FIELD.y0) / H) * 100).toFixed(2)}%`, transform: `translate(${(-50 - 50 * c).toFixed(0)}%, ${(-50 + 50 * Math.sin(yaw)).toFixed(0)}%)` };
};
const handTf = (x: number, y: number) => `translate(${n1(x)} ${n1(y)}) rotate(${n1(-forearm({ x, y }))})`;

type Look = { yaw: number; arm: string; rod: string; rings: string };
/** 此刻在做什么，换成图下那句话用的键 */
const wordOf = (st: Status, k: Kind): Word => (st === 'lookAway' && k === 'B' ? 'slow' : st);
/** 一台机器的 SVG 里逐帧要改的几样 */
type Parts = { body: SVGGElement; rings: SVGPathElement; arm: SVGPathElement; rod: SVGPathElement; from: SVGPathElement; turn: SVGPathElement; hand: SVGGElement; deg: HTMLSpanElement };

function Plan({ look, from, hand, label, parts }: { look: Look; from: number; hand: readonly number[] | null; label: string; parts: (p: Parts | null) => void }) {
  const root = useRef<SVGSVGElement>(null);
  const deg = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const q = <E extends Element>(c: string) => root.current!.querySelector<E>(`.${c}`)!;
    parts({ body: q('hm__body'), rings: q('hm__rings'), arm: q('hm__arm'), rod: q('hm__rod'), from: q('hm__from'), turn: q('hm__turn'), hand: q('hm__hand'), deg: deg.current! });
    return () => parts(null);
  }, [parts]);
  const yaw = (look.yaw * Math.PI) / 180;
  return (
    <>
      <svg ref={root} viewBox={`${FIELD.x0} ${FIELD.y0} ${W} ${H}`} role="img" aria-label={label}>
        <path className="l hm__base" d={GEO.base} />
        <path className="l hm__from" d={fromPath(from)} />
        <path className="l hm__turn" d={turnPath(from, yaw)} />
        <g className="hm__body" transform={`rotate(${n1(-look.yaw)})`}>
          <path className="hm__deck" d={DECK} />
          <path className="l hm__frame" d={FRAME} />
          <path className="l hm__rail" d={RAILS} />
          <path className="l hm__rings" d={look.rings} />
          <path className="l hm__nose" d={`M0 0H${-R - 34}`} />
        </g>
        <g className="hm__hand" transform={hand ? handTf(hand[0], hand[1]) : undefined} data-on={hand ? '' : undefined}>
          <path d={GEO.hand} />
        </g>
        <path className="l hm__rod" d={look.rod} />
        <path className="l hm__arm" d={look.arm} />
      </svg>
      <span ref={deg} className="hm__deg" style={degAt(from)} aria-hidden="true">
        {turned(yaw - from)}
      </span>
    </>
  );
}

export function HandMeeting({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  // 滚到画面中段才开演，整张图滚出去才停；指针进来也开
  const mid = useInView(root, '-30%');
  const near = useInView(root, '0px');
  const [go, setGo] = useState(false);
  useEffect(() => {
    if (mid) setGo(true);
  }, [mid]);
  useEffect(() => {
    if (!near) setGo(false);
  }, [near]);
  const [kind, setKind] = useState<Kind>('C');
  const [word, setWord] = useState<[Word, Word]>(['rest', 'rest']);
  const duet = useRef<Duet | null>(null);
  const parts = useRef<[Parts | null, Parts | null]>([null, null]);
  const [setL] = useState(() => (p: Parts | null) => void (parts.current[0] = p));
  const [setR] = useState(() => (p: Parts | null) => void (parts.current[1] = p));
  const wake = useRef(0); // 上一次停下的时刻
  const lift = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tap = useRef<{ x: number; on: boolean } | null>(null); // 触屏：这一下按在哪，手放上去没有

  useEffect(() => {
    if (!go || reduced) return;
    const d = (duet.current ??= new Duet(kind));
    if (wake.current && performance.now() - wake.current > 4000) d.start(false);
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const shown: (Word | null)[] = [null, null];
    const since = [-1e9, -1e9];
    const from = [NaN, NaN];
    const one = (m: Meeting, i: 0 | 1) => {
      const p = parts.current[i];
      if (!p) return;
      const q = m.pose();
      p.body.setAttribute('transform', `rotate(${((-q.yaw * 180) / Math.PI).toFixed(2)})`);
      p.rings.setAttribute('d', ringsPath(q.breath));
      p.arm.setAttribute('d', armPath(q));
      p.rod.setAttribute('d', rodPath(q));
      if (from[i] !== d.from[i]) {
        from[i] = d.from[i];
        p.from.setAttribute('d', fromPath(from[i]));
        Object.assign(p.deg.style, degAt(from[i]));
      }
      const n = turned(q.yaw - from[i]);
      if (p.deg.textContent !== n) p.deg.textContent = n;
      p.turn.setAttribute('d', turnPath(d.from[i], q.yaw));
      if (d.hand) p.hand.setAttribute('transform', handTf(d.hand.x, d.hand.y));
      p.hand.toggleAttribute('data-on', !!d.hand);
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      acc = Math.min(acc + (now - last) / 1000, 4 * STEP);
      last = now;
      if (acc < STEP) return;
      for (; acc >= STEP; acc -= STEP) d.step();
      one(d.left, 0);
      one(d.right, 1);
      // 一句状态至少停 0.4 秒，不闪
      let changed = false;
      ([d.left, d.right] as const).forEach((m, i) => {
        const q = m.status();
        const w: Word = d.playing === 'home' && Math.abs(m.yaw) > 0.06 && q === 'rest' ? 'back' : wordOf(q, m.type);
        if (w !== shown[i] && now - since[i] > 400) {
          shown[i] = w;
          since[i] = now;
          changed = true;
        }
      });
      if (changed) setWord([shown[0]!, shown[1]!]);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      wake.current = performance.now();
    };
    // kind 只在第一次建两台机器时用，之后由按钮换
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go, reduced]);
  useEffect(() => () => clearTimeout(lift.current), []);

  const choose = (k: Kind) => {
    setKind(k);
    duet.current?.setType(k);
  };

  const drop = () => {
    clearTimeout(lift.current);
    if (duet.current) duet.current.reader = null;
  };
  const put = (e: PointerEvent<HTMLDivElement>) => {
    const d = duet.current;
    if (!d || reduced) return;
    const r = e.currentTarget.getBoundingClientRect();
    const touch = e.pointerType === 'touch';
    clearTimeout(lift.current);
    lift.current = setTimeout(drop, STAY);
    d.reader = { x: FIELD.x0 + ((e.clientX - r.left) / r.width) * W, y: FIELD.y0 + ((e.clientY - (touch ? LIFT : 0) - r.top) / r.height) * H };
  };
  // 触屏：点一下或横着拖才放手，竖着滚页面不打断脚本
  const on = {
    onPointerEnter: () => setGo(true),
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch') tap.current = { x: e.clientX, on: false };
      else put(e);
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const q = tap.current;
      if (e.pointerType === 'touch') {
        if (!q || (!q.on && Math.abs(e.clientX - q.x) < 8)) return;
        q.on = true;
      } else if (!e.movementX && !e.movementY) return; // 页面在指针下面滚，指针没动
      put(e);
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch') put(e);
      tap.current = null;
    },
    onPointerLeave: (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'touch') drop();
    },
    onPointerCancel: () => {
      if (tap.current?.on) drop();
      tap.current = null;
    },
  };

  // 会动时 React 只管第一帧，换性格不把姿态写回去；减弱动态效果时换成那一种的静帧
  const panel = (k: Kind, i: 0 | 1) => (
    <div className="hm__p">
      <div className="hm__head">
        <span className="hm__name">{t.name[k]}</span>
        {i ? (
          <span className="cs-seg" role="group" aria-label={t.choose}>
            {RIGHT.map((q) => (
              <button key={q} type="button" aria-pressed={q === k} onClick={() => choose(q)}>
                {t.pick[q]}
              </button>
            ))}
          </span>
        ) : null}
      </div>
      <div className="hm__stage" data-live={reduced ? undefined : ''} {...on}>
        <Plan look={reduced ? GEO.still[k] : GEO.rest[i ? 'C' : 'A']} from={0} hand={reduced ? GEO.at : null} label={t.alt + t.does[k]} parts={i ? setR : setL} />
      </div>
      <p className="hm__word">{t.word[reduced ? wordOf(GEO.still[k].st as Status, k) : word[i]]}</p>
    </div>
  );

  return (
    <Fig
      id={id}
      title={t.title}
      meta={
        <>
          {t.meta}
          <span className="hm__how"> · {t.how}</span>
          <span className="hm__tap"> · {t.tap}</span>
        </>
      }
      tone="g"
      className="hm"
    >
      <div ref={root} className="cf__live">
        <svg className="hm__defs" width="0" height="0" aria-hidden="true">
          <linearGradient id="hm-ink" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="440">
            <stop offset="0" stopColor="var(--cs-ink)" />
            <stop offset="1" stopColor="var(--cs-ink)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="hm-skin" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="440">
            <stop offset="0" stopColor="oklch(0.215 0.03 222)" />
            <stop offset="1" stopColor="oklch(0.215 0.03 222)" stopOpacity="0" />
          </linearGradient>
        </svg>
        <div className="hm__row">
          {panel('A', 0)}
          {panel(kind, 1)}
        </div>
      </div>
    </Fig>
  );
}
