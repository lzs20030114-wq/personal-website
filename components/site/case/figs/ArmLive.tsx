'use client';

import { useCallback, useRef, useState } from 'react';
import { TentacleBench } from '../../../lab/TentacleBench';
import { useReducedMotion } from '../hooks';
import type { Lang } from './kit';
import './ArmLive.css';

/**
 * 正文里的臂（实验 1-3 的求解器，2026-12-07）。三根鱼线轮流收紧，臂弯向收紧的那一侧；
 * 拖一根滑条就改成自己控制，「轮流收紧」交还。台架、求解器与网格都是实验室那一份，这里只给它每一步的收紧量。
 */
const HOLD = 4.2; // 每根线占几秒
const PEAK = 0.66; // 收到多少：臂弯成钩形，还看得清是从梢端先卷起
const COPY = {
  zh: { line: '鱼线', auto: '轮流收紧', group: '三根鱼线的收紧程度' },
  en: { line: 'Line', auto: 'Tighten in turn', group: 'How far each of the three fishing lines is tightened' },
};
/** 第 k 根线在时刻 t 收到多少：升、停、放各占一段，前一根放的时候下一根已经开始收 */
const turn = (t: number, k: number) => {
  const u = ((((t / HOLD - k) % 3) + 3) % 3) * HOLD;
  const s = (a: number) => { const x = Math.min(1, Math.max(0, a)); return x * x * (3 - 2 * x); };
  return PEAK * s(u / 1.8) * (1 - s((u - HOLD) / 1.6));
};

export function ArmLive({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const reduced = useReducedMotion();
  const clock = useRef(0);
  const shown = useRef(0);
  const own = useRef<[number, number, number] | null>(null);
  const [auto, setAuto] = useState(true);
  const [val, setVal] = useState<[number, number, number]>([0, 0, 0]);
  const still = reduced && auto;

  const drive = useCallback((dt: number): readonly [number, number, number] => {
    if (own.current) return own.current;
    if (still) return [PEAK, 0, 0];
    clock.current += dt;
    const v: [number, number, number] = [turn(clock.current, 0), turn(clock.current, 1), turn(clock.current, 2)];
    // 滑条跟着走，一秒刷新十几次就够
    if (clock.current - shown.current > 0.07) {
      shown.current = clock.current;
      setVal(v);
    }
    return v;
  }, [still]);

  const pull = (k: number, x: number) => {
    const v: [number, number, number] = [...(own.current ?? (still ? [PEAK, 0, 0] : val))] as [number, number, number];
    v[k] = x;
    own.current = v;
    setVal(v);
    setAuto(false);
  };
  const now = still && !own.current ? [PEAK, 0, 0] : val;

  return (
    <div className="cf-arm">
      <TentacleBench controls={false} onLight spin={false} lang={lang} drive={drive} />
      <div className="cf-arm__ctl" role="group" aria-label={c.group}>
        {[0, 1, 2].map((k) => (
          <label key={k} data-k={k}>
            <span>
              {c.line} {k + 1}
            </span>
            <input type="range" min={0} max={100} value={Math.round(now[k] * 100)} onChange={(e) => pull(k, +e.target.value / 100)} />
          </label>
        ))}
        <button type="button" aria-pressed={auto} onClick={() => { own.current = null; setAuto(true); }}>
          {c.auto}
        </button>
      </div>
    </div>
  );
}
