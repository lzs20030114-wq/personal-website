import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * 同一个位置上的字换了：旧的往上淡出，新的从下面淡入，盒子不动。name 变才算换；still 时直接换（滚着选时刻的时候，数字跟着手变）。
 * 静止时只有一层，和直接写字排出来相同。
 */
export function Swap({ name, children, still = false }: { name: string; children: ReactNode; still?: boolean }) {
  const last = useRef<{ name: string; node: ReactNode }>({ name, node: children });
  const [ghost, setGhost] = useState<{ key: number; node: ReactNode } | null>(null);
  const [seen, setSeen] = useState({ name, n: 0 });
  if (seen.name !== name) {
    setSeen({ name, n: still ? seen.n : seen.n + 1 });
    setGhost(still ? null : { key: seen.n, node: last.current.node });
  }
  useEffect(() => {
    last.current = { name, node: children };
  });
  useEffect(() => {
    if (!ghost) return;
    const id = setTimeout(() => setGhost(null), 320);
    return () => clearTimeout(id);
  }, [ghost]);
  return (
    <span className="sa-swap">
      {ghost ? (
        <span key={`g${ghost.key}`} className="sa-swap__old" aria-hidden="true">
          {ghost.node}
        </span>
      ) : null}
      <span key={seen.n} className={seen.n > 0 ? 'sa-swap__new' : undefined}>
        {children}
      </span>
    </span>
  );
}
