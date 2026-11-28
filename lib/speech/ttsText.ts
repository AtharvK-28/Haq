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
export function voiceSpelling(text: string): string {
  return text
    .replace(/([िइ])ए/g, '$1ये')
    .replace(/(दिला|बना|हटा|सुना|बता|लगा|मिला|भिजवा) (दूँ|दूं)(?=[\s?।,.!:;]|$)/g, '$1$2');
}

export function spokenText(text: string, lang: Lang): string {
  const word = RUPEES[lang];
  return voiceSpelling(text)
    .replace(/[−-]?₹\s?([\d,]+)/g, (_, n: string) => `${n.replace(/,/g, '')} ${word}`)
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/₹/g, ` ${word} `)
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Languages the free server voice covers. English stays on the device's Indian-English voice. */
export const SERVER_VOICE_LANGS: Lang[] = ['hi', 'mr'];
