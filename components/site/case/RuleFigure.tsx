import type { CSSProperties } from 'react';
import { RULE_DATA, RULE_FIGURES, RULE_LABELS, RULE_LEGEND, ruleImg, type LegendKey } from '../../../src/lib/site/rule-figures';
import type { SlotLang } from '../slots';

/**
 * 规则图（2026-11-29，作者「硬截的图有点不合适，拿它再重新单独画一组」）：案例页「方法」节里，什么规则让单元动作。
 * 一张图 = 一种人的状态（行走 / 站着 / 坐着）下的一条规则，几格从左到右是 感知 → 干预 → 作用（→ 相遇）。
 *
 * 是页面里现画的一张图，不是贴进来的截图：
 *   - 纸面底的一整张（.cs-rule__sheet），题头写人的状态、情形、单元把它理解成什么、30 分钟落几次；
 *   - 每格上面是轴测线稿（图版的原图，不带记号），记号（箭头、步数、距离）是叠在上面的矢量；
 *   - 线稿下面是同一刻的平面图（矢量）和这一格的阶段与一句说明；
 *   - 底下一行图例，只列这张图里用到的记号。
 * 画法与决定性瞬间图版同一份（scripts/moments/draw.mjs），颜色走 .cs-rule 上的 --rf-* 变量。
 * 字在 src/lib/site/rule-figures.ts（中英两份）；矢量与图由 scripts/moments/web.mjs 出。
 */
const A = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.2 } as const;
const tip = (pts: string) => <polygon points={pts} fill="currentColor" stroke="none" />;
const LEGEND_ICON: Record<LegendKey, React.ReactNode> = {
  ahead: (<><path d="M2 17Q11 -3 21 12" strokeDasharray="3.5 2.6" />{tip('24,16 18,14 21.6,10')}</>),
  walked: (<><path d="M2 17Q11 -3 21 12" />{tip('24,16 18,14 21.6,10')}</>),
  down: (<><path d="M13 2V13" />{tip('13,20 9.6,12 16.4,12')}</>),
  up: (<><path d="M13 20V9" />{tip('13,2 9.6,10 16.4,10')}</>),
  body: <circle cx="13" cy="11" r="8" strokeDasharray="1.2 2.6" strokeLinecap="round" />,
  gaze: <path d="M1 11H25" strokeDasharray="4 3" />,
  cand: <rect x="5" y="3" width="16" height="16" strokeDasharray="1.2 2.8" strokeLinecap="round" />,
  moved: <rect x="5" y="3" width="16" height="16" fill="var(--rf-tone)" strokeWidth={1.8} />,
  clock: (<><circle cx="13" cy="11" r="6.4" /><path d="M13 6.6V11H16.6" /></>),
  step: (<><circle cx="13" cy="11" r="6.6" /><text x="13" y="14.6" fontSize="10" textAnchor="middle" fill="currentColor" stroke="none" className="mono">1</text></>),
  ring: <path d="M2 20A11.5 11.5 0 0 1 24 20M7.5 20A6 6 0 0 1 18.5 20" strokeDasharray="3 2.4" />,
  dist: <path d="M4 11H22M4 7V15M22 7V15" />,
};

/** tone：'night' = 画在页面的夜色上（作者 2026-11-30 定）；'paper' = 纸面底、黑线，与图版一样，留着备用 */
export function RuleFigure({ id, set, lang = 'en', tone = 'night' }: { id: string; set: string; lang?: SlotLang; tone?: 'night' | 'paper' }) {
  const f = RULE_FIGURES[set];
  const d = f ? RULE_DATA.rows[f.row] : undefined;
  // 数据不在时画一个占位框而不是让整页构建失败；rule-figures.test.ts 会卡住「正文引用的都存在」
  if (!f || !d)
    return (
      <figure className="cs-rule">
        <div className="cs-figure__frame" style={{ aspectRatio: '6 / 1' }}>
          <div className="cs-figure__ph">{id} · rule figure pending · {set}</div>
        </div>
      </figure>
    );
  const style = { '--n': d.cols, '--plan': `${d.planW}px` } as CSSProperties;
  return (
    <figure className={`cs-rule cs-rule--${tone}${d.cols > 3 ? ' cs-rule--stack' : ''}`} style={style}>
      <div className="cs-rule__sheet">
        <div className="cs-rule__head">
          <span className="cs-rule__state">
            <span className="cs-rule__icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: RULE_DATA.icons[d.pose] }} />
            {f.state[lang]}
          </span>
          <span className="cs-rule__title">{f.title[lang]}</span>
          <span className="cs-rule__meta">
            <span><i>{RULE_LABELS.judge[lang]}</i>{f.judge[lang]}</span>
            <span><i>{RULE_LABELS.count[lang]}</i>{f.count[lang]}</span>
          </span>
        </div>
        <div className="cs-rule__row" role="list">
          {d.panels.map((p, i) => {
            const t = f.panels[i];
            return (
              <div key={p.file} className="cs-rule__cell" role="listitem">
                <div className="cs-rule__shot" style={{ aspectRatio: `${p.w} / ${p.h}` }}>
                  <img src={ruleImg(p.file)} width={p.w} height={p.h} alt={`${t.stage[lang]}: ${t.cap[lang]}`} loading="lazy" decoding="async" />
                  <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: p.overlay }} />
                </div>
                <div className="cs-rule__under">
                  <span className="cs-rule__plan" aria-hidden="true" dangerouslySetInnerHTML={{ __html: p.plan }} />
                  <span className="cs-rule__cap">
                    <b><i>{i + 1}</i>{t.stage[lang]}</b>
                    <span>{t.cap[lang]}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="cs-rule__legend">
          {f.legend.map((k) => (
            <span key={k}>
              <svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true" {...A}>{LEGEND_ICON[k]}</svg>
              <em>{RULE_LEGEND[k][lang]}</em>
            </span>
          ))}
        </div>
      </div>
      <figcaption>
        <span className="cs-cap__id">{id}</span>
        <span className="cs-cap__t">
          <span className="cs-cap__cap">{f.caption[lang]}</span>
        </span>
      </figcaption>
    </figure>
  );
}
