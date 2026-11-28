// The law since 21 Nov 2025: a daily-rated worker is paid at the end of the shift (Code on Wages,
// 2019, s. 17). Said in the letter when wages are actually held back, and as a daily rights line.
import { describe, expect, it } from 'vitest';
import { buildLetter } from '@/lib/letter';
import { chaiLines } from '@/lib/chai';
import { seedDB } from '@/lib/seed';
import type { Lang } from '@/lib/types';

const db = seedDB('2026-11-27');
const ramesh = db.contractors.find((c) => c.name === 'Ramesh')!;
const letter = (lang: Lang, entries = db.entries) =>
  buildLetter({ worker: db.workers[0], contractor: ramesh, entries, today: '2026-11-27', code: 'MH-TEST-0001' }, lang);

describe('pay at the end of the shift', () => {
  it('the letter cites section 17 and how long wages have been held, in every language', () => {
    const want: Record<Lang, RegExp> = { en: /Code on Wages, 2019 \(section 17\).*end of the shift/, hi: /Code on Wages\) की धारा 17.*शिफ़्ट ख़त्म होते ही/, mr: /Code on Wages\), कलम 17.*शिफ्ट संपताच/ };
    for (const l of ['hi', 'mr', 'en'] as Lang[]) {
      const x = letter(l);
      expect(x.owed).toBeGreaterThan(0);
      const p = x.paragraphs.find((s) => want[l].test(s));
      expect(p, l).toBeDefined();
      expect(p).toContain(String(x.totals.oldestDays));
    }
  });
  it('says nothing about it when nothing is held back', () => {
    const x = letter('en', []);
    expect(x.owed).toBe(0);
    expect(x.paragraphs.join(' ')).not.toMatch(/section 17/);
  });
  it('is one of the daily rights lines in Hindi, Marathi and English', () => {
    expect(chaiLines('hi').some((l) => /शिफ़्ट ख़त्म/.test(l.deva))).toBe(true);
    expect(chaiLines('mr').some((l) => /शिफ्ट संपताच/.test(l.deva))).toBe(true);
    expect(chaiLines('en').some((l) => /end of the shift/.test(l.roman))).toBe(true);
    expect(chaiLines('en').length).toBe(chaiLines('hi').length);
  });
});
