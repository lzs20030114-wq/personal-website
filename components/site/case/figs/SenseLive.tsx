'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { OrbitCamera } from '../../../../src/lib/linkage/camera3d';
import { PACE_STUDY, type CohabitSim } from '../../../../src/lib/space/cohabit';
import { furnitureScene } from '../../../../src/lib/space/cohabit-sense';
import { standardSceneSim } from '../../../../src/lib/space/cohabit-solid';
import { SenseObserver, type ObservedBody } from '../../../../src/lib/space/sense-observer';
import { useBenchLoop } from '../../../lab/useBenchLoop';
import { SENSE_PIVOT, paintSense, senseRects } from './SenseLive.paint';
import type { Lang } from './kit';
import './SenseLive.css';

/**
 * 传感器的读数（实验 2-17，2026-12-07）：左边四格对应房间的四个上角，右边是用这些读数重建的房间。
 * 两种配置切换：摄像头，或访客的胸牌和猫的项圈。房间、人和猫、读数与解算都是实验室那一份，
 * 访客的节奏取研究用的那一套（坐得短一些，画面里才有人走动）；种子 23 从第 20 秒起，走、站、坐的人都有。
 */
const SEED = 23;
const FROM = 20;
/** 每隔几秒换一个人或一只猫点名 */
const EVERY = 5;
/** 点名的次序：两位访客、一只猫 */
const TURN = ['person', 'person', 'cat'] as const;
const VIEW = { yaw: 0.42, elev: 0.56 };

type Mode = 'camera' | 'tag';

const COPY = {
  zh: {
    modes: { camera: '摄像头', tag: '胸牌与项圈' },
    group: '位置的读取方式',
    person: (n: number) => `访客 ${n}`,
    cat: (l: string) => `猫 ${l}`,
    say: {
      camera: '圈出的是同一个关节点。几台摄像头的视线交在一处，就是它的位置。',
      tag: '四个上角各量出到胸牌或项圈的距离，几段弧线的交点就是它的位置。',
    },
    aria: {
      camera: '四台摄像头各自拍到的人和猫的关节点，以及用这些读数重建的房间，可以拖动旋转',
      tag: '四个上角到胸牌或项圈的距离，以及用这些读数重建的房间，可以拖动旋转',
    },
  },
  en: {
    modes: { camera: 'Cameras', tag: 'Badges and collars' },
    group: 'How positions are read',
    person: (n: number) => `Visitor ${n}`,
    cat: (l: string) => `Cat ${l}`,
    say: {
      camera: 'The circles mark the same body point. The cameras’ lines of sight meet at its position.',
      tag: 'Each upper corner measures the distance to a badge or collar. The arcs meet at its position.',
    },
    aria: {
      camera: 'The body points of people and cats that each of the four cameras can see, and the room rebuilt from those readings. Drag to rotate.',
      tag: 'Distances from the four upper corners to a badge or collar, and the room rebuilt from those readings. Drag to rotate.',
    },
  },
};

interface Run {
  sim: CohabitSim;
  obs: SenseObserver;
  orbit: OrbitCamera;
  furn: number;
  focus: string | null;
  since: number;
  turn: number;
  /** 最近点过名的 */
  past: string[];
}

const keyOf = (b: ObservedBody) => `${b.kind}:${b.id}`;

/** 这一个此刻读得清不清楚：几台摄像头拍到头，或几段距离没有隔着别人 */
const clear = (b: ObservedBody, mode: Mode) => (mode === 'camera' ? b.seen.by[0].length : b.los.filter(Boolean).length);

/** 换下一个点名：轮到的那一类里，读得清楚、正在走动、离房间中央近、近来没点过的优先 */
function pass(r: Run, mode: Mode) {
  const kind = TURN[r.turn++ % TURN.length];
  const score = (b: ObservedBody) => clear(b, mode) * 2 + (b.real.posture === 'walk' ? 2 : 0) - Math.hypot(b.tag.x, b.tag.y) - (r.past.includes(keyOf(b)) ? 3 : 0);
  const best = r.obs.bodies.filter((b) => b.kind === kind && keyOf(b) !== r.focus).sort((a, b) => score(b) - score(a) || a.n - b.n)[0];
  r.focus = best ? keyOf(best) : null;
  if (r.focus) r.past = [r.focus, ...r.past].slice(0, 4);
  r.since = 0;
}

export function SenseLive({ lang = 'en' }: { lang?: Lang }) {
  const c = COPY[lang];
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const run = useRef<Run | null>(null);
  const dirty = useRef(true);
  const still = useRef(false);
  const ink = useRef<{ ink: string; accent: string } | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>('camera');
  dirty.current = true;

  const draw = useCallback(() => {
    const r = run.current;
    const cv = canvas.current;
    if (!r || !cv) return;
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    const ctx = cv.getContext('2d');
    if (!w || !h || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    if (!ink.current) {
      const st = getComputedStyle(cv);
      ink.current = { ink: st.getPropertyValue('--cs-ink').trim() || '#f1f3e4', accent: st.getPropertyValue('--cs-fa').trim() || '#a89bd6' };
    }
    // 整间房（斜看时宽 8.64 m、高 7.5 m）装进右边那块，左右各给角上的编号留 17 px
    const { room } = senseRects(w, h);
    r.orbit.retarget(SENSE_PIVOT, Math.min((room.w - 34) / 8.64, room.h / 8.1));
    const b = r.obs.bodies.find((q) => keyOf(q) === r.focus) ?? null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintSense(ctx, w, h, {
      view: mode,
      obs: r.obs,
      roomM: r.sim.layout.roomM,
      furn: r.furn,
      orbit: r.orbit,
      focus: b,
      name: !b ? '' : b.kind === 'person' ? c.person(b.n) : c.cat(String.fromCharCode(64 + b.n)),
      ...ink.current,
    });
  }, [mode, c]);

  // 挂上以后分小段预跑到起点，不占住主线程
  useEffect(() => {
    still.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sim = standardSceneSim('live', SEED, PACE_STUDY);
    const obs = new SenseObserver(sim.layout.roomM, 'corners4', SEED, 'rgb');
    const orbit = new OrbitCamera({ cx: 0, cy: 0, pivot: SENSE_PIVOT, mode: 'turntable', upAxis: 'z' });
    const p = Math.PI / 2 - VIEW.elev;
    const [cp, sp, cy, sy] = [Math.cos(p), Math.sin(p), Math.cos(VIEW.yaw), Math.sin(VIEW.yaw)];
    orbit.setOrientation([cy, -sy, 0, cp * sy, cp * cy, -sp, sp * sy, sp * cy, cp]);
    let id = 0;
    const slice = () => {
      const t0 = performance.now();
      while (sim.t < FROM && performance.now() - t0 < 8) sim.step(1 / 20);
      if (sim.t < FROM) {
        id = window.setTimeout(slice, 4);
        return;
      }
      obs.update(sim, 1 / 20);
      obs.update(sim, 0.2);
      run.current = { sim, obs, orbit, furn: furnitureScene(sim).length, focus: null, since: 0, turn: 0, past: [] };
      pass(run.current, 'camera');
      setReady(true);
    };
    id = window.setTimeout(slice, 0);
    document.fonts?.ready.then(() => {
      dirty.current = true;
    });
    return () => window.clearTimeout(id);
  }, []);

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
    if (!r) return;
    if (!still.current) {
      r.sim.step(dt);
      r.obs.update(r.sim, dt);
      r.since += dt;
      const b = r.obs.bodies.find((q) => keyOf(q) === r.focus);
      if (!b || r.since > EVERY || (r.since > 1.5 && clear(b, mode) < (mode === 'camera' ? 2 : 3))) pass(r, mode);
      dirty.current = true;
    }
    if (!dirty.current) return;
    dirty.current = false;
    draw();
  }, [ready, mode, draw]);

  const drag = (e: PointerEvent<HTMLCanvasElement>) => {
    const o = run.current?.orbit;
    if (!o) return;
    const box = e.currentTarget.getBoundingClientRect();
    const { room } = senseRects(box.width, box.height);
    // 只有房间那块可以拖
    const inside = e.clientX - box.left > room.x && e.clientY - box.top > room.y;
    if (e.type === 'pointerdown') {
      if (e.button || !inside) return;
      o.pointerDown(e.pointerId, e.clientX, e.clientY);
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (e.type === 'pointermove') {
      e.currentTarget.style.cursor = e.buttons ? 'grabbing' : inside ? 'grab' : '';
      o.pointerMove(e.pointerId, e.clientX, e.clientY);
    } else o.pointerUp(e.pointerId);
    dirty.current = true;
  };

  return (
    <div className="sns" ref={root} data-ready={ready || undefined}>
      <div className="sns__ctl" role="group" aria-label={c.group}>
        {(['camera', 'tag'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{c.modes[m]}</button>
        ))}
      </div>
      <canvas ref={canvas} role="img" aria-label={c.aria[mode]} onPointerDown={drag} onPointerMove={drag} onPointerUp={drag} onPointerCancel={drag} />
      <div className="sns__say">{c.say[mode]}</div>
    </div>
  );
}
