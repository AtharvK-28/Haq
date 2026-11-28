// Who recovers the money: India Labourline on the papers and in the day-30 reply, and the number
// spoken digit by digit so it can be dialled while listening.
import { describe, expect, it } from 'vitest';
import { HELPLINE, helplineSay, helplineText } from '@/lib/helpline';
import { spellPhoneNumbers, spokenText, voiceSpelling } from '@/lib/speech/ttsText';
import { REPLIES } from '@/lib/dialog/replies';
import { buildLetter } from '@/lib/letter';
import { paperHtml } from '@/lib/paperHtml';
import { seedDB } from '@/lib/seed';
import type { Lang } from '@/lib/types';

const LANGS: Lang[] = ['hi', 'mr', 'en'];

describe('the helpline number, spoken', () => {
  it('reads a toll-free number digit by digit, in its groups', () => {
    expect(spellPhoneNumbers('कॉल मुफ़्त है: 1800 833 9020।', 'hi')).toBe('कॉल मुफ़्त है: एक आठ शून्य शून्य, आठ तीन तीन, नौ शून्य दो शून्य।');
    expect(spellPhoneNumbers('1800-833-9020', 'mr')).toBe('एक आठ शून्य शून्य, आठ तीन तीन, नऊ शून्य दोन शून्य');
    expect(spellPhoneNumbers('call 18008339020', 'en')).toBe('call one eight zero zero, eight three three, nine zero two zero');
  });
  it('leaves amounts and other numbers alone', () => {
    expect(spellPhoneNumbers('₹1800 मिले, 833 बाकी', 'hi')).toBe('₹1800 मिले, 833 बाकी');
    expect(spokenText('₹1,800 मिले', 'hi')).toBe('1800 रुपये मिले');
  });
  it('is part of the voice spelling every voice uses', () => {
    expect(voiceSpelling('फ़ोन कीजिए: 1800 833 9020', 'hi')).toBe('फ़ोन कीजिये: एक आठ शून्य शून्य, आठ तीन तीन, नौ शून्य दो शून्य');
    expect(spokenText(REPLIES.hi.claimMade.deva, 'hi')).toContain('एक आठ शून्य शून्य, आठ तीन तीन, नौ शून्य दो शून्य');
  });
});

describe('where the helpline appears', () => {
  it('the day-30 reply names it, with the number, in every language', () => {
    for (const l of LANGS) {
      const r = REPLIES[l].claimMade;
      expect(r.roman).toContain('India Labourline');
      expect(r.roman).toContain(HELPLINE.number);
      if (l !== 'en') expect(r.deva).toContain(HELPLINE.number);
    }
  });
  it('the card copy and the line to hear exist in every language', () => {
    for (const l of LANGS) {
      const t = helplineText(l);
      expect(t.name && t.title && t.what && t.hours && t.call).toBeTruthy();
      expect(helplineSay(l).roman).toContain(HELPLINE.number);
    }
    expect(HELPLINE.tel).toBe('tel:18008339020');
  });
  it('the letter offers it as a recipient', () => {
    const db = seedDB('2026-11-27');
    const ramesh = db.contractors.find((c) => c.name === 'Ramesh')!;
    for (const l of LANGS) {
      const letter = buildLetter({ worker: db.workers[0], contractor: ramesh, entries: db.entries, today: '2026-11-27', code: 'MH-TEST-0001' }, l);
      expect(letter.recipientHint).toMatch(/India Labourline|इंडिया लेबरलाइन/);
    }
  });
  it('the paper sent in a chat carries a call link while money is owed, and not when nothing is', () => {
    const db = seedDB('2026-11-27');
    const ramesh = db.contractors.find((c) => c.name === 'Ramesh')!;
    const letter = buildLetter({ worker: db.workers[0], contractor: ramesh, entries: db.entries, today: '2026-11-27', code: 'MH-TEST-0001' }, 'hi');
    expect(letter.owed).toBeGreaterThan(0);
    const html = paperHtml({ kind: 'complaint', letter, phone: '+919800000001', code: 'MH-TEST-0001', lang: 'hi' });
    expect(html).toContain('href="tel:18008339020"');
    expect(html).toContain('इंडिया लेबरलाइन');
    const paid = paperHtml({ kind: 'complaint', letter: { ...letter, owed: 0 }, phone: '+919800000001', code: 'MH-TEST-0001', lang: 'hi' });
    expect(paid).not.toContain('tel:18008339020');
  });
});
