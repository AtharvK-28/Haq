import { cashFor, cashText } from '@/lib/cash';
import { formatINR } from '@/lib/money';

/**
 * An amount as stacks of notes and coins, so a worker who reads cash better than numbers can match it
 * to the money in hand. Deliberately not banknotes: plain tiles in each note's colour family with the
 * number on them (no portrait, no RBI text, not to scale). Big amounts stay one stack with a count.
 */
const TILE: Record<number, string> = {
  500: 'bg-note-500 text-note-ink',
  200: 'bg-note-200 text-note-ink',
  100: 'bg-note-100 text-note-ink',
  50: 'bg-note-50 text-note-ink',
  20: 'bg-note-20 text-note-ink',
  10: 'bg-note-10 text-note-ink-light',
};
const MAX_LAYERS = 4;
const STEP = 3; // px between notes in a stack

export function CashStack({ amount, size = 'md', className = '' }: { amount: number; size?: 'sm' | 'md'; className?: string }) {
  const pieces = cashFor(amount);
  if (!pieces.length) return null;
  const note = size === 'sm' ? { w: 44, h: 22, text: 'text-[11px]' } : { w: 60, h: 30, text: 'text-[14px]' };
  const coin = size === 'sm' ? 22 : 28;

  return (
    <div role="img" aria-label={`${formatINR(amount)}: ${cashText(amount)}`} className={`flex flex-wrap items-end gap-x-3 gap-y-2 ${className}`}>
      {pieces.map((p) => {
        const layers = Math.min(p.count, MAX_LAYERS);
        const w = p.coin ? coin : note.w;
        const h = p.coin ? coin : note.h;
        return (
          <span key={p.value} className="flex items-end gap-1" aria-hidden>
            <span className="relative shrink-0" style={{ width: w + (layers - 1) * STEP, height: h + (layers - 1) * STEP }}>
              {Array.from({ length: layers }, (_, i) => (
                <span
                  key={i}
                  className={`absolute flex items-center justify-center font-extrabold leading-none tabular shadow-card ring-1 ring-inset ring-black/15 ${note.text} ${
                    p.coin ? 'rounded-full bg-note-coin text-note-ink' : `rounded-[5px] ${TILE[p.value]}`
                  }`}
                  style={{ width: w, height: h, left: i * STEP, top: (layers - 1 - i) * STEP }}
                >
                  {i === layers - 1 && (p.coin ? p.value : `₹${p.value}`)}
                </span>
              ))}
            </span>
            {p.count > 1 && <span className="tabular text-caption font-bold leading-none">×{p.count}</span>}
          </span>
        );
      })}
    </div>
  );
}
