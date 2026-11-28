// Text the server voice (Piper) should actually say. Pure.
// Piper reads digits as words ("650" → "छह सौ पचास") but silently drops "₹",
// so amounts are rewritten to "1350 रुपये".

import type { Lang } from '../types';

const RUPEES: Record<Lang, string> = { hi: 'रुपये', mr: 'रुपये', en: 'rupees' };

/**
 * The same words, spelled the way the voices say them clearly (checked against Piper's phonemes):
 * "बोलिए" → "बोलिये" (as written, the voice says "bolige"; with "ये" it says "boliye"), and
 * "याद दिला दूँ" → "याद दिलादूँ" (one flowing word, not two). Screens keep the usual spelling.
 */
export function voiceSpelling(text: string, lang: Lang = 'hi'): string {
  return spellPhoneNumbers(text, lang)
    .replace(/([िइ])ए/g, '$1ये')
    .replace(/(दिला|बना|हटा|सुना|बता|लगा|मिला|भिजवा) (दूँ|दूं)(?=[\s?।,.!:;]|$)/g, '$1$2');
}

const DIGITS: Record<Lang, string[]> = {
  hi: ['शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ'],
  mr: ['शून्य', 'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ'],
  en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
};

/**
 * Toll-free numbers digit by digit, in their groups, so they can be dialled while listening:
 * "1800 833 9020" → "एक आठ शून्य शून्य, आठ तीन तीन, नौ शून्य दो शून्य" (not "अठारह सौ…").
 */
export function spellPhoneNumbers(text: string, lang: Lang): string {
  const w = DIGITS[lang];
  return text.replace(/\b(1800)[ -]?(\d{3})[ -]?(\d{4})\b/g, (...m: string[]) =>
    m.slice(1, 4).map((g) => Array.from(g, (d) => w[Number(d)]).join(' ')).join(', '),
  );
}

export function spokenText(text: string, lang: Lang): string {
  const word = RUPEES[lang];
  return voiceSpelling(text, lang)
    .replace(/[−-]?₹\s?([\d,]+)/g, (_, n: string) => `${n.replace(/,/g, '')} ${word}`)
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/₹/g, ` ${word} `)
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Languages the free server voice covers. English stays on the device's Indian-English voice. */
export const SERVER_VOICE_LANGS: Lang[] = ['hi', 'mr'];
