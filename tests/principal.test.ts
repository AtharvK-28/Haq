// The builder's name: when a contractor doesn't pay, the principal employer (the builder or company
// whose site it is) must (OSH Code, 2020). The letter says so and leaves a line to write the name.
import { describe, expect, it } from 'vitest';
import { buildLetter } from '@/lib/letter';
import { paperHtml } from '@/lib/paperHtml';
import { seedDB } from '@/lib/seed';
import type { Lang } from '@/lib/types';

const db = seedDB('2026-11-27');
const ramesh = db.contractors.find((c) => c.name === 'Ramesh')!;
const letter = (lang: Lang, entries = db.entries) =>
  buildLetter({ worker: db.workers[0], contractor: ramesh, entries, today: '2026-11-27', code: 'MH-TEST-0001' }, lang);

describe('the principal employer', () => {
  it('the letter names the duty and has a labelled blank for the builder, in every language', () => {
    const duty: Record<Lang, RegExp> = { en: /principal employer.*responsible for the wages/, hi: /प्रधान नियोक्ता/, mr: /मुख्य नियोक्त्याची/ };
    for (const l of ['hi', 'mr', 'en'] as Lang[]) {
      const x = letter(l);
      expect(x.paragraphs.some((p) => duty[l].test(p) && /OSH Code|Occupational Safety/.test(p)), l).toBe(true);
      expect(x.principalLabel).toMatch(/Builder|बिल्डर/);
      expect(x.principalHint.length).toBeGreaterThan(0);
    }
  });
  it('leaves the duty out when nothing is owed, but keeps the label', () => {
    const x = letter('en', []);
    expect(x.paragraphs.join(' ')).not.toMatch(/principal employer/);
    expect(x.principalLabel).toMatch(/principal employer/);
  });
  it('the paper sent in a chat has the line to fill in by hand', () => {
    const html = paperHtml({ kind: 'complaint', letter: letter('hi'), phone: '+919800000001', code: 'MH-TEST-0001', lang: 'hi' });
    expect(html).toContain('साइट का बिल्डर / कंपनी (प्रधान नियोक्ता):');
    const record = paperHtml({ kind: 'record', letter: letter('hi'), phone: '+919800000001', code: 'MH-TEST-0001', lang: 'hi' });
    expect(record).not.toContain('प्रधान नियोक्ता');
  });
});
