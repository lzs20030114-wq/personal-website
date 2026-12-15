'use client';

import { useEffect, useRef, useState } from 'react';
import { CAMERA_FIRST, CAMERA_TABS, cameraCaseUrl, cameraNames, type CameraCaseData, type Frag } from '../../../../src/lib/site/camera-cases';
import { Fig, type Lang } from './kit';
import './sense-figs.css';

/**
 * 项目二 · 九个情形里摄像头的输入（2026-12-14）：规则里的每一种情形各取演示里的一刻，
 * 上排是四个上角的摄像头在这一刻各自拍到的画面，下排依次是由画面解出的位置与状态、对上的规则和它的判据、单元的动作。
 * 与 项目二_感知层/rule-camera/ 的九张图同一份数据，页面上不放剖面；图是脚本画好的片段，字由页面排（中英两份）。
 * 点到哪个情形才取哪一份数据（每份一百来 KB）。
 */
const T = {
  zh: {
    title: '九个情形里摄像头的输入',
    meta: '选一个情形查看',
    group: '情形',
    seg: ['感知 · 四台摄像头的画面', '感知 · 解出的位置与状态', '理解', '干预'],
    none: '没有人，也没有猫',
    at: (s: string) => `演示的第 ${s} s`,
    wait: '正在取这一个情形的数据',
    fail: '这一个情形的数据没有取到',
    legend: ['摄像头', '这台看见的关节点', '在画面里但被挡住', '落下的单元', '收在天花板下的单元', '这一步涉及的单元', '不落下', '画面里读不出来', '判据的范围'],
    cap: '九个情形各取演示里的一刻。上排是四个上角的摄像头在这一刻各自拍到的画面，下排依次是由画面解出的位置与状态、对上的规则和它的判据、单元的动作。画面里的关节点按人和猫的真实姿态投影画出，没有运行真实的视觉识别，求位置时每条视线加了检测的误差。',
  },
  en: {
    title: 'Camera input in nine situations',
    meta: 'select a situation',
    group: 'Situation',
    seg: ['Sensing · the four camera views', 'Sensing · positions and states solved', 'Interpretation', 'Intervention'],
    none: 'No person and no cat',
    at: (s: string) => `second ${s} of the demonstration`,
    wait: 'Loading this situation',
    fail: 'The data for this situation could not be loaded',
    legend: ['camera', 'body point this camera sees', 'in view but blocked', 'lowered unit', 'unit held beneath the ceiling', 'unit concerned at this step', 'does not come down', 'cannot be read from the views', 'range of a criterion'],
    cap: 'Each of the nine situations is one moment taken from the demonstrations. The top row shows what the cameras in the four upper corners capture at that moment. The bottom row shows the positions and states solved from the views, the rule that applies with its criteria, and what the units do. The body points are projected from the true poses of the person and the cat rather than detected by a vision model, and detection error is added to each line of sight when the positions are solved.',
  },
} as const;

const ICON = { fill: 'none', strokeWidth: 1.1 } as const;
/** 图例里的记号，次序与 T.legend 相同 */
const LEGEND = [
  <rect key="a" x="8" y="6" width="10" height="10" fill="var(--sc-ink)" />,
  <circle key="b" cx="13" cy="11" r="2.6" fill="var(--sc-ink)" />,
  <circle key="c" cx="13" cy="11" r="2.6" fill="var(--sc-bg)" stroke="var(--sc-ink)" />,
  <rect key="d" x="5" y="4" width="16" height="14" fill="var(--sc-down)" stroke="var(--sc-mute)" />,
  <rect key="e" x="5" y="4" width="16" height="14" stroke="var(--sc-faint)" strokeDasharray="3 3" />,
  <rect key="f" x="5" y="4" width="16" height="14" fill="var(--sc-acc)" fillOpacity="0.16" stroke="var(--sc-acc)" strokeWidth={1.5} />,
  <path key="g" d="M8 6l10 10M18 6l-10 10" stroke="var(--sc-acc)" strokeWidth={1.5} />,
  <text key="h" x="13" y="16" fontSize="14" textAnchor="middle" className="m" style={{ fill: 'var(--sc-ink)' }}>
    ?
  </text>,
  <circle key="i" cx="13" cy="11" r="7" stroke="var(--sc-ink)" strokeDasharray="3 2.4" />,
];

function Piece({ f, lang, label }: { f: Frag; lang: Lang; label: string }) {
  return <svg className="cc__svg" viewBox={`-1 -1 ${f.w + 2} ${f.h + 2}`} role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: cameraNames(f.svg, lang) }} />;
}

export function CameraCases({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const t = T[lang];
  const [sel, setSel] = useState<string>(CAMERA_FIRST);
  const [data, setData] = useState<CameraCaseData | null>(null);
  const [state, setState] = useState<'wait' | 'ok' | 'fail'>('wait');
  const cache = useRef(new Map<string, CameraCaseData>());

  useEffect(() => {
    const hit = cache.current.get(sel);
    if (hit) {
      setData(hit);
      setState('ok');
      return;
    }
    let live = true;
    setState('wait');
    fetch(cameraCaseUrl(sel))
      .then((r) => (r.ok ? (r.json() as Promise<CameraCaseData>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        cache.current.set(sel, d);
        if (!live) return;
        setData(d);
        setState('ok');
      })
      .catch(() => {
        if (live) setState('fail');
      });
    return () => {
      live = false;
    };
  }, [sel]);

  const x = data ? data.text[lang] : null;
  const name = CAMERA_TABS.find((k) => k.no === sel)?.name[lang] ?? '';
  return (
    <Fig id={id} title={t.title} meta={t.meta} tone="v" cap={t.cap} className="sc fig-cameras">
      <div className="cf__sheet cc" data-state={state}>
        <div className="cc__tabs" role="group" aria-label={t.group}>
          {CAMERA_TABS.map((k) => (
            <button key={k.no} type="button" className="cf__btn" aria-pressed={sel === k.no} onClick={() => setSel(k.no)}>
              <i>{k.no}</i>
              {k.name[lang]}
            </button>
          ))}
        </div>
        {data && x ? (
          <div className="cc__body" aria-busy={state === 'wait'}>
            <p className="cc__title">
              <b>{x.title}</b>
              <span>{t.at(data.t.toFixed(1))}</span>
            </p>
            <section className="cc__seg cc__seg--cams">
              <h4>
                <i>01</i>
                {t.seg[0]}
              </h4>
              <div className="cc__cams">
                {data.cams.map((f, ci) => (
                  <Piece key={`${data.no}-${ci}`} f={f} lang={lang} label={`${t.seg[0]} ${ci + 1}`} />
                ))}
              </div>
            </section>
            <div className="cc__row">
              <section className="cc__seg">
                <h4>
                  <i>02</i>
                  {t.seg[1]}
                </h4>
                <Piece key={`${data.no}-room`} f={data.room} lang={lang} label={t.seg[1]} />
                <div className="cc__text">
                  {x.read.length ? (
                    x.read.map((r) => (
                      <p key={r.who}>
                        <b>{r.who}</b>
                        <em>{r.state}</em>
                        <span dangerouslySetInnerHTML={{ __html: r.items.join(' · ') }} />
                      </p>
                    ))
                  ) : (
                    <p>{t.none}</p>
                  )}
                </div>
              </section>
              <section className="cc__seg">
                <h4>
                  <i>03</i>
                  {t.seg[2]}
                </h4>
                <Piece key={`${data.no}-judge`} f={data.judge} lang={lang} label={t.seg[2]} />
                <div className="cc__text">
                  <p className="cc__name">{x.judge.name}</p>
                  {x.judge.rows.map((r, k) => (
                    <p key={k} dangerouslySetInnerHTML={{ __html: r }} />
                  ))}
                </div>
              </section>
              <section className="cc__seg">
                <h4>
                  <i>04</i>
                  {t.seg[3]}
                </h4>
                <Piece key={`${data.no}-act`} f={data.act} lang={lang} label={t.seg[3]} />
                <div className="cc__text">
                  {x.act.map((r, k) => (
                    <p key={k} className={r.mute ? 'cc__mute' : r.acc || r.tag !== undefined ? 'cc__acc' : undefined}>
                      {r.tag !== undefined ? <i className="cc__tag">{r.tag}</i> : null}
                      {r.s}
                    </p>
                  ))}
                </div>
              </section>
            </div>
            <div className="cc__legend">
              {t.legend.map((s, k) => (
                <span key={s}>
                  <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true" {...ICON}>
                    {LEGEND[k]}
                  </svg>
                  {s}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <p className="cc__wait" role="status">
            {state === 'fail' ? `${name} · ${t.fail}` : t.wait}
          </p>
        )}
        {data && state === 'fail' ? (
          <p className="cc__note" role="status">
            {name} · {t.fail}
          </p>
        ) : null}
      </div>
    </Fig>
  );
}
