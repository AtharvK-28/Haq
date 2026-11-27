// Character-level normalisation shared by the lexicon and the input text,
// so that spelling variants of the same Devanagari word compare equal.

const DEVA_DIGITS = '०१२३४५६७८९';

export function normalizeChars(input: string): string {
  let s = input.normalize('NFC').toLowerCase();
  // Devanagari digits → ASCII
  s = s.replace(/[०-९]/g, (d) => String(DEVA_DIGITS.indexOf(d)));
  // Drop nukta (बाक़ी → बाकी) and merge chandrabindu into anusvara (हाँ → हां)
  s = s.replace(/़/g, '').replace(/ँ/g, 'ं');
  // Precomposed nukta letters that NFC keeps (क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़)
  s = s
    .replace(/क़/g, 'क').replace(/ख़/g, 'ख').replace(/ग़/g, 'ग')
    .replace(/ज़/g, 'ज').replace(/ड़/g, 'ड').replace(/ढ़/g, 'ढ')
    .replace(/फ़/g, 'फ').replace(/य़/g, 'य');
  // Strip zero-width joiners
  s = s.replace(/[​-‍﻿]/g, '');
  return s;
}
