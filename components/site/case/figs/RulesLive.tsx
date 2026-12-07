'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { ruleReadout } from '../../../../src/lib/space/cohabit-reasons';
import { ReadoutLabels, unitCard } from '../../../../src/lib/space/cohabit-readout';
import { standardSceneSim } from '../../../../src/lib/space/cohabit-solid';
import type { CohabitSim } from '../../../../src/lib/space/cohabit';
import { RULES_NAMES, RULES_ROWS, RulesLog, rulesHits, type RulesEntry, type RulesHit, type RulesRow } from '../../../../src/lib/site/figs/rules-live';
import { unitAt } from '../../../lab/ruleOverlay';
import { useBenchLoop } from '../../../lab/useBenchLoop';
import { SIGNS, paintRules, poseOf, roomFrame, type RulesFocus } from './RulesLive.paint';
import type { Lang } from './kit';
import './RulesLive.css';

/**
 * 规则的在线演示（实验 2-14，2026-12-07）：左边是房间的平面图，跑标准场景（6 位访客、4 只猫，与页头同一套规则与节奏）；
 * 右边逐条列出单元感知到什么、理解为什么、做了什么，下面是此刻成立的几种关系。
 * 仿真与理由是实验室那一份，画法与字是页面的（RulesLive.paint.ts、src/lib/site/figs/rules-live.ts）。
 *
 * 种子 37 的第 20–170 秒里五种关系都出现过（访客落座以后很少再走动，再往后只剩引导与相遇），所以放完这一段从头再放。
 * 每步固定 1/30 s，任何设备上是同一场；画面在两步之间插值。
 */
const SEED = 37;
const FROM = 20;
const UNTIL = 170;
/** 减弱动态效果时停在这一刻：清单四条各不相同，画面里正好有一次相遇 */
const STILL = 87.4;
const STEP = 1 / 30;
/** 每条至少停几秒（真实时间）；一闪就过的情形可以早一点插进来，画面上还看得见 */
const DWELL = 3;
const DWELL_MIN = 1.5;
const SPEEDS = [1, 2, 6] as const;

const COPY = {
  zh: {
    flow: ['感知', '理解', '干预'],
    now: '此刻的关系',
    pause: '暂停',
    play: '播放',
    speed: '时间倍速',
    key: ['收在天花板下', '落下的单元', '最上一条涉及的单元'],
    up: '收在天花板下',
    off: '正在收回',
    unit: (u: number) => `第 ${u + 1} 台`,
    close: '关闭',
    aria: '房间平面图，6 位访客、4 只猫和 64 台单元按正文的规则运行',
  },
  en: {
    flow: ['Sensing', 'Interpretation', 'Intervention'],
    now: 'Current relationships',
    pause: 'Pause',
    play: 'Play',
    speed: 'Time speed',
    key: ['beneath the ceiling', 'lowered unit', 'in the top entry'],
    up: 'Beneath the ceiling',
    off: 'Retracting',
    unit: (u: number) => `Unit ${u + 1}`,
    close: 'Close',
    aria: 'Plan of the room, with 6 visitors, 4 cats and 64 units running the rules above',
  },
};

interface Run {
  sim: CohabitSim;
  labels: ReadoutLabels;
  log: RulesLog;
  hits: RulesHit[];
  prev: Map<number, { x: number; y: number }>;
  cur: Map<number, { x: number; y: number }>;
  steps: number;
  deg: Float64Array;
  dir: Int8Array;
  dirFor: Float64Array;
}

function newRun(): Run {
  const sim = standardSceneSim('live', SEED);
  const n = sim.layout.units.length;
  const r: Run = { sim, labels: new ReadoutLabels(), log: new RulesLog(), hits: [], prev: new Map(), cur: new Map(), steps: 0, deg: new Float64Array(n), dir: new Int8Array(n), dirFor: new Float64Array(n) };
  r.labels.sync(sim);
  mark(r);
  mark(r);
  return r;
}

function mark(r: Run) {
  r.prev = r.cur;
  r.cur = new Map();
  for (const p of r.sim.people) r.cur.set(p.id, r.sim.drawPos(p));
  for (const c of r.sim.cats) r.cur.set(c.id, { x: c.walker.x, y: c.walker.y });
}

function advance(r: Run) {
  r.sim.step(STEP);
  mark(r);
  r.steps += 1;
  for (let u = 0; u < r.deg.length; u++) {
    const d = r.sim.act.degree[u];
    const dd = d - r.deg[u];
    r.deg[u] = d;
    if (Math.abs(dd) > 1e-4) {
      r.dir[u] = dd > 0 ? 1 : -1;
      r.dirFor[u] = 1.1;
    } else if ((r.dirFor[u] -= STEP) <= 0) r.dir[u] = 0;
  }
  if (r.steps % 5) return;
  r.labels.sync(r.sim);
  r.hits = rulesHits(r.sim);
  r.log.read(r.sim, r.hits);
}

/** 预跑到 t 秒；清单不按节奏，逐条即时出。到了返回 true */
function warm(r: Run, t: number, lang: Lang, n: number): boolean {
  for (let k = 0; k < n && r.sim.t < t; k++) {
    advance(r);
    while (r.log.flush(r.sim, r.labels, lang));
  }
  return r.sim.t >= t;
}

interface Chip { p?: number; c?: string; pose?: 'stand' | 'walk' | 'sit' }
type Board = Partial<Record<RulesRow, Chip[]>>;

/** 此刻成立的情形里各有谁（按号排，免得一直换位置） */
function boardOf(r: Run): Board {
  const out: Board = {};
  for (const row of RULES_ROWS) {
    const seen = new Set<string>();
    const list: Chip[] = [];
    for (const h of r.hits) {
      if (h.row !== row) continue;
      const people = row === 'table' ? h.people : h.people.slice(0, 1);
      for (const id of people.length ? people : [undefined]) {
        const who = r.sim.people.find((q) => q.id === id);
        const chip: Chip = { p: id === undefined ? undefined : r.labels.personNo(id), pose: who ? poseOf(who) : undefined, c: h.cats.length ? r.labels.catLetter(h.cats[0]) : undefined };
        const k = `${chip.p ?? ''}${chip.c ?? ''}`;
        if (!seen.has(k)) list.push(chip);
        seen.add(k);
      }
    }
    if (list.length) out[row] = list.sort((a, b) => (a.p ?? 0) - (b.p ?? 0) || (a.c ?? '').localeCompare(b.c ?? ''));
  }
  return out;
}

const NONE: ReadonlySet<number> = new Set();
const focusOf = (hits: readonly RulesHit[], solo: boolean): RulesFocus => ({
  people: new Set(hits.flatMap((h) => (h.row === 'table' ? h.people : h.people.slice(0, 1)))),
  cats: new Set(hits.flatMap((h) => h.cats)),
  units: new Set(hits.flatMap((h) => h.units)),
  solo,
});
/** 清单里那一条此刻还成立的话，取它现在的样子（单元会换到下一台） */
const liveHit = (r: Run, e: RulesHit | undefined): RulesHit | undefined => e && r.hits.find((h) => h.row === e.row && h.people[0] === e.people[0] && h.cats[0] === e.cats[0]);

interface Card { unit: number; lines: { a: string; b: string }[] }

function cardOf(r: Run, u: number, lang: Lang): Card {
  const c = COPY[lang];
  const k = unitCard(r.sim, ruleReadout(r.sim), u, r.labels, lang);
  const by = new Map<string, string[]>();
  for (const x of k.reasons) by.set(x.name, [...(by.get(x.name) ?? []), x.who].filter(Boolean));
  const lines = [...by].map(([a, b]) => ({ a, b: [...new Set(b)].join(lang === 'zh' ? '、' : ', ') }));
  for (const b of k.blocks) lines.push({ a: b.see, b: b.act });
  if (!lines.length) lines.push({ a: k.degree > 1e-3 ? c.off : c.up, b: '' });
  return { unit: u, lines };
}

const Sign = ({ k }: { k: 'stand' | 'walk' | 'sit' | 'cat' }) => {
  const s = SIGNS[k];
  return (
    <svg viewBox={k === 'cat' ? '0 0 24 24' : '0 0 24 28'} aria-hidden="true" data-k={k}>
      {'head' in s ? <circle cx={s.head[0]} cy={s.head[1]} r={s.head[2]} /> : null}
      <path d={s.d} />
    </svg>
  );
};

export function RulesLive({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const run = useRef<Run | null>(null);
  const next = useRef<Run | null>(null);
  const clock = useRef({ acc: 0, wall: 0, shown: 0, board: 0, fade: 1 });
  const dirty = useRef(true);
  const boardKey = useRef('');
  const ink = useRef<{ ink: string; accent: string } | null>(null);

  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<number>(2);
  const [entries, setEntries] = useState<RulesEntry[]>([]);
  const [board, setBoard] = useState<Board>({});
  const [card, setCard] = useState<Card | null>(null);
  /** 指着（hover）或按住（pin）清单里的哪一样：一种关系，或最近几条里的一条 */
  const [hover, setHover] = useState<RulesRow | RulesEntry | null>(null);
  const [pin, setPin] = useState<RulesRow | null>(null);
  const live = useRef({ paused, speed, card, focus: null as RulesRow | RulesEntry | null });
  live.current = { paused, speed, card, focus: hover ?? pin };
  dirty.current = true;

  const draw = useCallback(() => {
    const r = run.current;
    const cv = canvas.current;
    if (!r || !cv) return;
    const w = cv.clientWidth;
    if (!w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) cv.width = cv.height = Math.round(w * dpr);
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    if (!ink.current) {
      const st = getComputedStyle(cv);
      ink.current = { ink: st.getPropertyValue('--cs-ink').trim() || '#f1f3e4', accent: st.getPropertyValue('--cs-fa').trim() || '#a89bd6' };
    }
    const a = Math.min(1, clock.current.acc / STEP);
    const at = (id: number) => {
      const q = r.cur.get(id) ?? { x: 0, y: 0 };
      const p = r.prev.get(id) ?? q;
      // 一步里挪得太远的（上下台、落座）不插值
      return Math.hypot(q.x - p.x, q.y - p.y) > 0.2 ? q : { x: p.x + (q.x - p.x) * a, y: p.y + (q.y - p.y) * a };
    };
    const f = live.current.focus;
    let focus: RulesFocus;
    if (typeof f === 'string') focus = focusOf(r.hits.filter((h) => h.row === f), true);
    else if (f) focus = focusOf([liveHit(r, f.hit) ?? f.hit], true);
    else {
      const h = liveHit(r, r.log.entries[0]?.hit);
      focus = h ? focusOf([h], false) : { people: NONE, cats: NONE, units: NONE, solo: false };
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintRules(ctx, w, { sim: r.sim, labels: r.labels, at, dir: r.dir, focus, picked: live.current.card?.unit ?? null, ...ink.current });
    cv.style.opacity = String(clock.current.fade);
  }, []);

  const show = useCallback((r: Run) => {
    setEntries(r.log.entries.slice());
    const b = boardOf(r);
    boardKey.current = JSON.stringify(b);
    setBoard(b);
  }, []);

  // 挂上以后分小段预跑到起点，不占住主线程
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) setPaused(true);
    const r = newRun();
    run.current = r;
    let id = 0;
    const slice = () => {
      const t0 = performance.now();
      let done = false;
      while (!done && performance.now() - t0 < 8) done = warm(r, still ? STILL : FROM, lang, 6);
      if (!done) {
        id = window.setTimeout(slice, 4);
        return;
      }
      show(r);
      setReady(true);
    };
    id = window.setTimeout(slice, 0);
    document.fonts?.ready.then(() => {
      dirty.current = true;
    });
    return () => window.clearTimeout(id);
  }, [lang, show]);

  useEffect(() => {
    const el = canvas.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      dirty.current = true;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useBenchLoop(root, (dt) => {
    const r = run.current;
    const k = clock.current;
    if (!r) return;
    if (ready && !live.current.paused) {
      k.wall += dt;
      k.acc += dt * live.current.speed;
      for (let n = 0; k.acc >= STEP; n++) {
        if (n > 20) {
          k.acc = 0;
          break;
        }
        advance(r);
        k.acc -= STEP;
      }
      if (k.wall - k.shown > (r.log.urgent ? DWELL_MIN : DWELL) && r.log.flush(r.sim, r.labels, lang)) {
        k.shown = k.wall;
        setEntries(r.log.entries.slice());
      }
      if (k.wall - k.board > 0.25) {
        k.board = k.wall;
        const b = boardOf(r);
        const s = JSON.stringify(b);
        if (s !== boardKey.current) {
          boardKey.current = s;
          setBoard(b);
        }
        if (live.current.card) setCard(cardOf(r, live.current.card.unit, lang));
      }
      // 这一段快放完时在旁边预跑下一遍，淡出、换上、淡入
      if (r.sim.t > UNTIL - 60 && !next.current) next.current = newRun();
      const ok = next.current ? warm(next.current, FROM, lang, 2 * Math.max(1, live.current.speed)) : false;
      if (r.sim.t > UNTIL && ok) {
        k.fade -= dt * 3;
        if (k.fade <= 0) {
          run.current = next.current;
          next.current = null;
          k.shown = k.wall;
          setCard(null);
          show(run.current!);
        }
      } else if (k.fade < 1) k.fade = Math.min(1, k.fade + dt * 3);
      dirty.current = true;
    }
    if (!dirty.current) return;
    dirty.current = false;
    draw();
  }, [ready, lang, draw, show]);

  const pick = (e: MouseEvent<HTMLCanvasElement>) => {
    const r = run.current;
    if (!r) return;
    const box = e.currentTarget.getBoundingClientRect();
    const { sc } = roomFrame(r.sim.layout.roomM, box.width);
    const R = r.sim.layout.roomM / 2;
    const u = unitAt(r.sim, (e.clientX - box.left - 1) / sc - R, (e.clientY - box.top - 1) / sc - R);
    setCard(u === null || u === card?.unit ? null : cardOf(r, u, lang));
  };

  // 说明卡放在那台单元旁边：右边放得下放右边，再左边，都放不下就放到上方或下方
  const cardStyle = (() => {
    const r = run.current;
    const w = canvas.current?.clientWidth ?? 0;
    if (!card || !r || !w) return undefined;
    const { sc, X, Y } = roomFrame(r.sim.layout.roomM, w);
    const U = r.sim.layout.units[card.unit];
    const half = r.sim.layout.platR * sc + 10;
    const W = 206;
    const x = X(U.x);
    const y = Y(U.y);
    if (x + half + W < w) return { left: x + half, top: y, transform: `translateY(-${Math.round((y / w) * 100)}%)` };
    if (x - half - W > 0) return { right: w - x + half, top: y, transform: `translateY(-${Math.round((y / w) * 100)}%)` };
    const left = Math.max(0, Math.min(w - W, x - W / 2));
    return y < w / 2 ? { left, top: y + half } : { left, top: y - half, transform: 'translateY(-100%)' };
  })();

  return (
    <div className="rl" ref={root} data-ready={ready || undefined} data-lang={lang}>
      <div className="rl__plan">
        <div className="rl__room">
          <canvas ref={canvas} role="img" aria-label={c.aria} onClick={pick} />
          {card ? (
            <div className="rl__card" style={cardStyle} role="status">
              <span>
                {c.unit(card.unit)}
                <button type="button" aria-label={c.close} onClick={() => setCard(null)}>×</button>
              </span>
              {card.lines.map((l) => (
                <p key={l.a}>
                  {l.a}
                  {l.b ? <i>{l.b}</i> : null}
                </p>
              ))}
            </div>
          ) : null}
        </div>
        <div className="rl__key">
          <span><i data-k="up" />{c.key[0]}</span>
          <span><i data-k="down" />{c.key[1]}</span>
          <span><i data-k="act" />{c.key[2]}</span>
          <span className="rl__m">1 m<i /></span>
        </div>
      </div>

      <div className="rl__read">
        <div className="rl__log">
          <div className="rl__flow" aria-hidden="true">
            {c.flow.map((t) => <span key={t}>{t}</span>)}
          </div>
          <ol>
            {entries.slice(0, lang === 'zh' ? 4 : 3).map((e, i) => (
              <li key={`${e.row}${e.id}`} data-top={i === 0 || undefined} onMouseEnter={() => setHover(e)} onMouseLeave={() => setHover(null)}>
                <span><i>{c.flow[0]}</i>{e.see}</span>
                <b><i>{c.flow[1]}</i>{RULES_NAMES[e.row][lang]}</b>
                <span><i>{c.flow[2]}</i>{e.act}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="rl__now">
          <span className="rl__h">{c.now}</span>
          {RULES_ROWS.map((row) => (
            <button
              key={row}
              type="button"
              aria-pressed={pin === row}
              data-on={board[row] ? true : undefined}
              data-row={row}
              onMouseEnter={() => setHover(row)}
              onMouseLeave={() => setHover(null)}
              onClick={() => setPin(pin === row ? null : row)}
            >
              <span>{RULES_NAMES[row][lang]}</span>
              <span>
                {(board[row] ?? []).map((q, i) => (
                  <em key={i}>
                    {q.p !== undefined ? <><Sign k={q.pose ?? 'stand'} />{q.p}</> : null}
                    {q.c ? <><Sign k="cat" />{q.c}</> : null}
                  </em>
                ))}
              </span>
            </button>
          ))}
        </div>

        <div className="rl__ctl">
          <button type="button" className="rl__play" onClick={() => setPaused(!paused)}>{paused ? c.play : c.pause}</button>
          <span role="group" aria-label={c.speed}>
            {SPEEDS.map((s) => (
              <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)}>×{s}</button>
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
