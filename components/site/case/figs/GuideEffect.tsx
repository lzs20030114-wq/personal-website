import type { CSSProperties } from 'react';
import { Fig, type Lang } from './kit';
import './GuideEffect.css';

/**
 * 项目二「干预对人猫共处的影响」第二组比较（2026-12-07）：不加引导与加入引导，三个读数各一行。
 * 数 = 正文写的四舍五入值（scripts/cohabit/guide-effect.mjs，6 人 4 猫、30 分钟、32 场平均，项目二_人猫同台lab.md §14.34）。
 * 三行单位不同，每行按自己的比例画；可升降单元是紫色，空心 = 不加引导，实心 = 加入引导。
 */
const ROWS = [
  { zh: '猫来到坐着的访客面前', en: 'Arrivals of a cat in front of a seated visitor', off: 10, on: 33, kind: 'n' },
  { zh: '共处时间，与固定层架相比', en: 'Time together, compared with fixed shelves', off: 18, on: 43, kind: 'p' },
  { zh: '猫停在访客正在使用的桌面单元上', en: 'Stops by a cat on a tabletop unit in use by a visitor', off: 36, on: 70, kind: 'n', noteZh: '每位访客与每只猫分别计次', noteEn: 'counted separately for each visitor and each cat' },
] as const;
const UI = {
  zh: { title: '引导的作用', meta: '六名访客、四只猫，三十分钟，32 场平均', off: '不加引导', on: '加入引导', n: (v: number) => `约 ${v} 次`, p: (v: number) => `多 ${v}%` },
  en: { title: 'Effect of guidance', meta: 'six visitors, four cats, 30 minutes, mean of 32 runs', off: 'without guidance', on: 'with guidance', n: (v: number) => `about ${v}`, p: (v: number) => `${v}% more` },
};

export function GuideEffect({ id, lang = 'en' }: { id: string; lang?: Lang }) {
  const ui = UI[lang];
  return (
    <Fig id={id} title={ui.title} meta={ui.meta} tone="v" className="ge">
      <div className="ge__legend">
        <span>
          <i className="ge__key ge__key--o" />
          {ui.off}
        </span>
        <span>
          <i className="ge__key" />
          {ui.on}
        </span>
      </div>
      <dl className="cf__sheet ge__sheet">
        {ROWS.map((r) => {
          const note = 'noteZh' in r ? (lang === 'zh' ? r.noteZh : r.noteEn) : null;
          return (
            <div key={r.en} className="ge__row">
              <dt>
                {r[lang]}
                {note ? <small>{note}</small> : null}
              </dt>
              <dd>
                <span className="ge__line" style={{ '--v': r.off / r.on } as CSSProperties}>
                  <i className="ge__bar ge__bar--o" />
                  <b>
                    <em>{ui.off}</em>
                    {ui[r.kind](r.off)}
                  </b>
                </span>
                <span className="ge__line" style={{ '--v': 1 } as CSSProperties}>
                  <i className="ge__bar" />
                  <b data-on="">
                    <em>{ui.on}</em>
                    {ui[r.kind](r.on)}
                  </b>
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </Fig>
  );
}
