// Money as notes and coins: the fewest pieces, exactly the amount.
import { describe, expect, it } from 'vitest';
import { cashFor, cashText } from '@/lib/cash';

const total = (n: number) => cashFor(n).reduce((s, p) => s + p.value * p.count, 0);

describe('cashFor', () => {
  it('breaks ₹2,400 into four ₹500 and two ₹200 notes', () => {
    expect(cashFor(2400)).toEqual([
      { value: 500, count: 4, coin: false },
      { value: 200, count: 2, coin: false },
    ]);
    expect(cashText(2400)).toBe('4 × ₹500, 2 × ₹200');
  });
  it('uses coins for the last few rupees', () => {
    expect(cashText(658)).toBe('1 × ₹500, 1 × ₹100, 1 × ₹50, 1 × ₹5, 1 × ₹2, 1 × ₹1');
    expect(cashFor(3).every((p) => p.coin)).toBe(true);
  });
  it('always adds up exactly, with the fewest pieces', () => {
    for (const n of [1, 9, 10, 99, 650, 875, 1234, 24000, 99999]) expect(total(n)).toBe(n);
    expect(cashFor(24000)).toEqual([{ value: 500, count: 48, coin: false }]); // one stack, not 48 notes
  });
  it('shows nothing for zero, negative or broken amounts, and rounds paise', () => {
    expect(cashFor(0)).toEqual([]);
    expect(cashFor(-500)).toEqual([]);
    expect(cashFor(Number.NaN)).toEqual([]);
    expect(total(649.6)).toBe(650);
  });
});
