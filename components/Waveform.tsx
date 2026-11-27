'use client';

import { useEffect, useRef, useState } from 'react';

const BARS = 24;

/** 24 live level bars while listening; a single level bar under reduced motion. */
export function Waveform({ active, levels }: { active: boolean; levels: (bars: number) => number[] }) {
  const [values, setValues] = useState<number[]>(() => new Array<number>(BARS).fill(0));
  const [reduced, setReduced] = useState(false);
  const raf = useRef<number>(0);

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    if (!active) return;
    let last = 0;
    const tick = (t: number) => {
      if (t - last > 50) {
        setValues(levels(BARS));
        last = t;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [active, levels]);

  if (!active) return <div className="h-6" aria-hidden />;

  if (reduced) {
    const avg = values.reduce((a, b) => a + b, 0) / BARS;
    return (
      <div className="flex h-6 items-center" aria-hidden>
        <div className="h-2 w-40 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-accent" style={{ width: `${Math.min(100, avg * 250)}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-6 items-center gap-1" aria-hidden>
      {values.map((v, i) => (
        <span key={i} className="w-1 rounded-full bg-accent" style={{ height: `${4 + Math.min(1, v * 1.8) * 20}px` }} />
      ))}
    </div>
  );
}
