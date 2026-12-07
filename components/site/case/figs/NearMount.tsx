'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * 快滚到时才挂载里面的活件（2026-12-07）：案例页一页放了好几台台架，离得远的先只占好位置，
 * 不建画布、不取数据；挂上以后不再卸载，离屏停跑由台架自己管（useBenchLoop）。
 * ratio / minHeight 给占位用，挂载前后页面不跳。
 */
export function NearMount({ ratio, minHeight, children }: { ratio?: string; minHeight?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setOn(true);
      return;
    }
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        setOn(true);
        io.disconnect();
      }
    }, { rootMargin: '900px 0px 900px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const style: CSSProperties = on ? {} : { aspectRatio: ratio, minHeight };
  return (
    <div ref={ref} style={style}>
      {on ? children : null}
    </div>
  );
}
