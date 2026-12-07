import { SPECS, tx, type Lang } from '../../../src/lib/site/case-reincarnation';

/** 技术参数（稿 specs）：2026-12-07 起收在折叠块里，展开就是全部，不再分两段。 */
export function SpecList({ lang = 'en' }: { lang?: Lang }) {
  return (
    <div className="cs-specs">
      <dl>
        {SPECS.map((s, i) => (
          <div key={i}>
            <dt>{tx(s.k, lang)}</dt>
            <dd data-pend={s.pending ? '' : undefined}>{tx(s.v, lang)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
