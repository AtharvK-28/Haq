// Minimal Devanagari ⇄ Roman transliteration for names and places.
// Good enough for fuzzy matching and for a Hindi TTS voice to read names.

const DEVA_VOWELS: Record<string, string> = {
  अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri',
  ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऍ: 'e',
};
const DEVA_MATRAS: Record<string, string> = {
  // Long vowels flatten to single letters: Roman display reads naturally (बोरीवली → borivali).
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e',
};
const DEVA_CONSONANTS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n',
  च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm',
  य: 'y', र: 'r', ल: 'l', ळ: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h',
};
const VIRAMA = '्';
const NUKTA = '़';
const ANUSVARA = 'ं';
const CHANDRABINDU = 'ँ';
const VISARGA = 'ः';

export function hasDevanagari(s: string): boolean {
  return /[ऀ-ॿ]/.test(s);
}

/** रमेश → ramesh, बोरीवली → borivali, अंधेरी → andheri */
export function devaToRoman(word: string): string {
  const chars = Array.from(word.replace(new RegExp(NUKTA, 'g'), ''));
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    if (DEVA_CONSONANTS[c] !== undefined) {
      out += DEVA_CONSONANTS[c];
      // Final schwa deletion ("रमेश" → ramesh), but not after a conjunct, where it is said: "सुरेंद्र" → surendra.
      if (next === undefined) {
        if (chars[i - 1] === VIRAMA) out += 'a';
        break;
      }
      if (next === VIRAMA) {
        i++;
      } else if (DEVA_MATRAS[next] !== undefined) {
        out += DEVA_MATRAS[next];
        i++;
      } else {
        out += 'a';
      }
    } else if (DEVA_VOWELS[c] !== undefined) {
      out += DEVA_VOWELS[c];
    } else if (c === ANUSVARA || c === CHANDRABINDU) {
      out += 'n';
    } else if (c === VISARGA) {
      out += 'h';
    } else if (/[a-z0-9]/.test(c)) {
      out += c;
    }
  }
  return out;
}

// Roman → Devanagari (for names typed or recognised in Roman script).
const R_CONS: Array<[string, string]> = [
  ['chh', 'छ'], ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'],
  ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'], ['sh', 'श'],
  ['k', 'क'], ['g', 'ग'], ['c', 'क'], ['j', 'ज'], ['t', 'त'], ['d', 'द'],
  ['n', 'न'], ['p', 'प'], ['b', 'ब'], ['m', 'म'], ['y', 'य'], ['r', 'र'],
  ['l', 'ल'], ['v', 'व'], ['w', 'व'], ['s', 'स'], ['h', 'ह'], ['z', 'ज़'],
  ['f', 'फ़'], ['q', 'क'], ['x', 'क्स'],
];
// [roman, independent vowel, matra]
const R_VOW: Array<[string, string, string]> = [
  ['aa', 'आ', 'ा'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ee', 'ई', 'ी'],
  ['ii', 'ई', 'ी'], ['oo', 'ऊ', 'ू'], ['uu', 'ऊ', 'ू'], ['a', 'अ', ''],
  ['i', 'इ', 'ि'], ['u', 'उ', 'ु'], ['e', 'ए', 'े'], ['o', 'ओ', 'ो'],
];

function matchAt<T extends [string, ...string[]]>(table: T[], s: string, i: number): T | undefined {
  return table.find(([r]) => s.startsWith(r, i));
}

/** ramesh → रमेश, suresh → सुरेश, borivali → बोरिवली */
export function romanToDeva(word: string): string {
  const s = word.toLowerCase().replace(/[^a-z]/g, '');
  let out = '';
  let i = 0;
  let afterConsonant = false;
  while (i < s.length) {
    const cons = matchAt(R_CONS, s, i);
    if (cons) {
      if (afterConsonant) out += VIRAMA;
      out += cons[1];
      i += cons[0].length;
      afterConsonant = true;
      continue;
    }
    const vow = matchAt(R_VOW, s, i);
    if (vow) {
      i += vow[0].length;
      // Names ending in i/u are almost always long: Borivali → बोरिवली, Raju → रजू
      const final = i >= s.length;
      const matra = final && vow[0] === 'i' ? 'ी' : final && vow[0] === 'u' ? 'ू' : vow[2];
      if (afterConsonant) out += matra;
      else out += vow[1];
      afterConsonant = false;
      continue;
    }
    i++;
  }
  return out;
}

export function titleCase(s: string): string {
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** Best Devanagari form of a display name: a Devanagari alias if known, else transliterated. */
export function devaName(name: string, aliases: string[] = []): string {
  if (hasDevanagari(name)) return name;
  const alias = aliases.find(hasDevanagari);
  return alias ?? romanToDeva(name);
}
