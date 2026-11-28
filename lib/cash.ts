// Money as the notes and coins it would be handed over in, for workers who read cash better than numbers. Pure.

export const NOTES = [500, 200, 100, 50, 20, 10] as const;
export const COINS = [5, 2, 1] as const;

export interface CashPiece {
  value: number;
  count: number;
  coin: boolean;
}

/**
 * The fewest notes and coins that make `amount` (greedy is exact for Indian denominations):
 * ₹2,400 → 4 × ₹500 + 2 × ₹200. Nothing for zero or less.
 */
export function cashFor(amount: number): CashPiece[] {
  let left = Math.round(amount);
  if (!Number.isFinite(left) || left <= 0) return [];
  const out: CashPiece[] = [];
  for (const value of [...NOTES, ...COINS]) {
    const count = Math.floor(left / value);
    if (count > 0) {
      out.push({ value, count, coin: (COINS as readonly number[]).includes(value) });
      left -= count * value;
    }
  }
  return out;
}

/** "4 × ₹500, 2 × ₹200": the same breakdown in words, for screen readers and captions. */
export function cashText(amount: number): string {
  return cashFor(amount)
    .map((p) => `${p.count} × ₹${p.value}`)
    .join(', ');
}
