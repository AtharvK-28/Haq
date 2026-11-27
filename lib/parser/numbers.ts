// Hindi / Marathi / English number words → integers.
// "saade chhe sau" = "six fifty" = "650" = "६५०" = 650.

import { normalizeChars } from './chars';

type EnClass = 'unit' | 'teen' | 'tens';
type NumWord =
  | { kind: 'value'; v: number; en?: EnClass }
  | { kind: 'mult'; v: number; standalone: boolean }
  /** Marathi fused hundreds: सहाशे = 6 × 100 (so साडे सहाशे = 6.5 × 100). */
  | { kind: 'hundreds'; v: number }
  | { kind: 'mod'; v: number };

const TABLE = new Map<string, NumWord>();

function values(v: number, words: string, en?: EnClass): void {
  for (const w of words.split(' ')) TABLE.set(normalizeChars(w), { kind: 'value', v, en });
}
function mult(v: number, words: string, standalone = true): void {
  for (const w of words.split(' ')) TABLE.set(normalizeChars(w), { kind: 'mult', v, standalone });
}
function hundreds(v: number, words: string): void {
  for (const w of words.split(' ')) TABLE.set(normalizeChars(w), { kind: 'hundreds', v });
}
function mod(v: number, words: string): void {
  for (const w of words.split(' ')) TABLE.set(normalizeChars(w), { kind: 'mod', v });
}

// Hindi (Roman and Devanagari)
values(1, 'ek एक');
values(2, 'do दो');
values(3, 'teen tin तीन');
values(4, 'char chaar चार');
values(5, 'paanch panch पांच पाँच');
values(6, 'chhe che chhah chah chhah chhai छह छः छे छै');
values(7, 'saat सात');
values(8, 'aath आठ');
values(9, 'nau नौ');
values(10, 'das दस');
values(11, 'gyarah gyaarah gyara ग्यारह');
values(12, 'barah baarah bara बारह');
values(13, 'terah तेरह');
values(14, 'chaudah chouda चौदह');
values(15, 'pandrah pandarah पंद्रह पन्द्रह');
values(16, 'solah सोलह');
values(17, 'satrah सत्रह');
values(18, 'atharah athara अठारह');
values(19, 'unnees unnis उन्नीस');
values(20, 'bees bis बीस');
values(25, 'pachchees pachees pachis पच्चीस');
values(30, 'tees tis तीस');
values(35, 'paintees पैंतीस');
values(40, 'chalees chalis चालीस');
values(45, 'paintalees paintalis पैंतालीस');
values(50, 'pachas pachaas पचास');
values(55, 'pachpan पचपन');
// "saath" (60) collides with "saath" (with), so only the Devanagari साठ is accepted.
values(60, 'साठ');
values(65, 'painsath पैंसठ');
values(70, 'sattar सत्तर');
values(75, 'pachattar pachhattar पचहत्तर');
values(80, 'assi assee अस्सी');
values(85, 'pachasi पचासी');
values(90, 'nabbe nabbe नब्बे');
values(95, 'pachanve पचानवे पंचानबे');
values(99, 'ninyanve निन्यानवे');
mult(100, 'sau सौ');
mult(100, 'so', false);
mult(1000, 'hazaar hazar hajar hajaar हज़ार हजार');
mult(100000, 'lakh laakh लाख');
mod(0.5, 'saadhe saade sadhe sade साढ़े साढे साडे');
mod(0.25, 'sava sawa सवा');
mod(-0.25, 'paune pone पौने');
// Roman "did" (दीड) is left out: it collides with English "did".
values(1.5, 'dedh derh डेढ़ डेढ दीड');
values(2.5, 'dhai dhaai ढाई अडीच adich');

// Marathi basics
values(2, 'don दोन');
values(5, 'pach पाच');
values(6, 'saha सहा');
values(9, 'नऊ');
values(10, 'daha दहा');
mult(100, 'shambhar shembhar शंभर');
values(20, 'वीस vees');
values(25, 'पंचवीस panchvees');
values(40, 'चाळीस chalis');
values(50, 'पन्नास pannas');
values(80, 'ऐंशी ainshi');
values(90, 'नव्वद navvad');
hundreds(1.5, 'दीडशे didshe');
hundreds(2, 'दोनशे donshe');
hundreds(2.5, 'अडीचशे adichshe');
hundreds(3, 'तीनशे teenshe');
hundreds(4, 'चारशे charshe');
hundreds(5, 'पाचशे pachshe');
hundreds(6, 'सहाशे sahashe');
hundreds(7, 'सातशे satshe');
hundreds(8, 'आठशे aathshe');
hundreds(9, 'नऊशे naushe');

// English
const EN_UNITS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
EN_UNITS.forEach((w, i) => values(i + 1, w, 'unit'));
const EN_TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
EN_TEENS.forEach((w, i) => values(i + 10, w, 'teen'));
const EN_TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
EN_TENS.forEach((w, i) => values((i + 2) * 10, w, 'tens'));
mult(100, 'hundred');
mult(1000, 'thousand');

const DIGITS = /^(\d+(?:\.\d+)?)(k)?$/;

function classify(word: string): NumWord | undefined {
  const m = DIGITS.exec(word);
  if (m) return { kind: 'value', v: parseFloat(m[1]) * (m[2] ? 1000 : 1) };
  return TABLE.get(word);
}

export function isNumberWord(word: string): boolean {
  return classify(word) !== undefined;
}

/**
 * Reads the longest number phrase starting at words[start].
 * Words must already be passed through normalizeChars.
 */
export function readNumber(words: string[], start: number): { value: number; length: number } | null {
  let total = 0;
  let group: number | null = null;
  let groupEn: EnClass | undefined;
  let groupLocked = false; // "six fifty" is complete, nothing can join it
  let pendingMod = 0;
  let afterMult = false;
  let seenAny = false;
  let i = start;

  for (; i < words.length; i++) {
    const nw = classify(words[i]);
    if (!nw) break;

    if (nw.kind === 'mod') {
      if (group !== null || pendingMod !== 0) break;
      const next = words[i + 1] !== undefined ? classify(words[i + 1]) : undefined;
      if (!next || next.kind === 'mod') break;
      if (next.kind === 'hundreds') {
        pendingMod = nw.v;
        seenAny = true;
        continue;
      }
      pendingMod = nw.v;
      // "sava sau" = 1.25 × 100, "paune hazaar" = 0.75 × 1000
      if (next.kind === 'mult') group = 1;
      seenAny = true;
      continue;
    }

    if (nw.kind === 'value') {
      if (group === null) {
        if (seenAny && !afterMult && pendingMod === 0) break;
        group = nw.v;
        groupEn = nw.en;
        seenAny = true;
        continue;
      }
      // Two value words in a row: only English combinations join.
      if (groupLocked) break;
      if (groupEn === 'unit' && (nw.en === 'teen' || nw.en === 'tens')) {
        group = group * 100 + nw.v; // "six fifty" → 650
        groupEn = undefined;
        groupLocked = true;
        continue;
      }
      if (groupEn === 'tens' && nw.en === 'unit') {
        group += nw.v; // "twenty five" → 25
        groupEn = undefined;
        continue;
      }
      break;
    }

    if (nw.kind === 'hundreds') {
      if (group !== null || (seenAny && !afterMult && pendingMod === 0)) break;
      total += (nw.v + pendingMod) * 100;
      pendingMod = 0;
      afterMult = true;
      seenAny = true;
      continue;
    }

    // multiplier
    if (group === null && !nw.standalone) break;
    if (group === null && afterMult) break; // "sau hazaar" is not a number we expect
    const base: number = (group ?? 1) + pendingMod;
    total += base * nw.v;
    group = null;
    groupEn = undefined;
    groupLocked = false;
    pendingMod = 0;
    afterMult = true;
    seenAny = true;
  }

  if (!seenAny || i === start) return null;
  if (group !== null) total += group + pendingMod;
  if (pendingMod !== 0 && group === null && !afterMult) return null;
  return { value: Math.round(total), length: i - start };
}

/** Convenience: whole phrase → number (null if it isn't entirely a number). */
export function wordsToNumber(text: string): number | null {
  const words = normalizeChars(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const r = readNumber(words, 0);
  return r && r.length === words.length ? r.value : null;
}
