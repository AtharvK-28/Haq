// Text the server voice (Piper) should actually say. Pure.
// Piper reads digits as words ("650" → "छह सौ पचास") but silently drops "₹",
// so amounts are rewritten to "1350 रुपये".

import type { Lang } from '../types';

const RUPEES: Record<Lang, string> = { hi: 'रुपये', mr: 'रुपये', en: 'rupees' };

export function spokenText(text: string, lang: Lang): string {
  const word = RUPEES[lang];
  return text
    .replace(/[−-]?₹\s?([\d,]+)/g, (_, n: string) => `${n.replace(/,/g, '')} ${word}`)
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/₹/g, ` ${word} `)
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Languages the free server voice covers. English stays on the device's Indian-English voice. */
export const SERVER_VOICE_LANGS: Lang[] = ['hi', 'mr'];
