// The diary month calendar: each day's state, what is owed, promises due, months to page through.
import { describe, expect, it } from 'vitest';
import { seedDB } from '@/lib/seed';
import { buildMonth, buildMonths } from '@/lib/calendar';
import { balances } from '@/lib/money';
import type { Entry } from '@/lib/types';

const TODAY = '2026-11-27';
let n = 0;
const e = (kind: Entry['kind'], date: string, extra: Partial<Entry> = {}): Entry => ({
  id: `t${n++}`,
  workerId: 'w',
  contractorId: 'c',
  kind,
  date,
  agreed: 0,
  paid: 0,
  transcript: '',
  confirmed: true,
  createdAt: `${date}T10:00:${String(n).padStart(2, '0')}Z`,
  ...extra,
});

describe('buildMonth', () => {
  const db = seedDB(TODAY);
  const nov = buildMonth(db.entries, '2026-11');

  it('lays the month out from Sunday', () => {
    expect(nov.days).toHaveLength(30);
    expect(nov.lead).toBe(0); // 1 Nov 2026 is a Sunday
    expect(buildMonth([], '2026-12').lead).toBe(2); // 1 Dec 2026 is a Tuesday
    expect(buildMonth([], '2028-02').days).toHaveLength(29);
  });

  it('marks paid and unpaid work days, with what is still owed', () => {
    const at = (d: string) => nov.days.find((x) => x.date === d)!;
    expect(at('2026-11-21').state).toBe('paid');
    expect(at('2026-11-23')).toMatchObject({ state: 'unpaid', owed: 250 });
    expect(at('2026-11-25')).toMatchObject({ state: 'unpaid', owed: 650 });
    expect(at('2026-11-22').state).toBe('none');
  });

  it('adds up to the balance', () => {
    expect(nov.owed).toBe(balances(db.entries, db.contractors).total);
    expect(nov.worked).toBe(4);
    expect(nov.unpaidDays).toBe(3);
  });

  it('shows no-work days, notes and promises on their due day', () => {
    const promise = e('promise', '2026-12-01', { amount: 2000, dueDate: '2026-12-05' });
    const entries = [e('nowork', '2026-12-02'), e('incident', '2026-12-03'), promise];
    const dec = buildMonth(entries, '2026-12');
    expect(dec.days[1].state).toBe('nowork');
    expect(dec.days[2].note).toBe(true);
    expect(dec.days[4].due).toBe(true);
    expect(dec.days[4].ids).toEqual([promise.id]);
  });

  it('leaves out undone entries', () => {
    const work = e('work', '2026-12-10', { agreed: 600 });
    const dec = buildMonth([work, e('void', '2026-12-10', { voids: work.id })], '2026-12');
    expect(dec.days[9].state).toBe('none');
    expect(dec.worked).toBe(0);
  });

  it('clears the oldest days first when money comes later', () => {
    const entries = [e('work', '2026-12-01', { agreed: 600 }), e('work', '2026-12-02', { agreed: 600 }), e('payment', '2026-12-04', { paid: 600 })];
    const dec = buildMonth(entries, '2026-12');
    expect(dec.days[0].state).toBe('paid');
    expect(dec.days[1]).toMatchObject({ state: 'unpaid', owed: 600 });
  });
});

describe('buildMonths', () => {
  it('runs from the first entry to this month', () => {
    const ms = buildMonths([e('work', '2026-09-14', { agreed: 600 })], TODAY);
    expect(ms.map((m) => m.month)).toEqual(['2026-09', '2026-10', '2026-11']);
  });
  it('crosses the year and keeps at most 24 months', () => {
    expect(buildMonths([e('work', '2025-12-30', { agreed: 600 })], '2026-01-05').map((m) => m.month)).toEqual(['2025-12', '2026-01']);
    expect(buildMonths([e('work', '2020-01-01', { agreed: 600 })], TODAY)).toHaveLength(24);
  });
  it('shows this month even with no entries', () => {
    expect(buildMonths([], TODAY).map((m) => m.month)).toEqual(['2026-11']);
  });
});
