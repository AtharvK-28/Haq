// Entity extraction: amounts, contractor, site, date, name, corrections (TRD §5.4).

import type { Contractor, CorrectableField, ParseContext, ParseFields, Period } from '../types';
import { HONORIFICS, isKw, isStopWord, type Keyword, type Token } from './normalize';
import { AUTO_MATCH, nameSimilarity } from './fuzzy';
import { correctionPivot } from './intents';
import { hasDevanagari, titleCase } from './translit';

type WordToken = Extract<Token, { kind: 'word' }>;

export function addDays(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + delta));
  return t.toISOString().slice(0, 10);
}

const DATE_OFFSET: Partial<Record<Keyword, number>> = { TODAY: 0, YESTERDAY: -1, DAY_BEFORE: -2 };

export function extractDate(tokens: Token[], today: string, daysAgo?: number): string {
  if (daysAgo !== undefined) return addDays(today, -daysAgo);
  for (const t of tokens) {
    if (t.kind === 'kw' && DATE_OFFSET[t.kw] !== undefined) return addDays(today, DATE_OFFSET[t.kw] ?? 0);
  }
  return today;
}

export const MAX_DAYS = 31;

const WEEKDAYS: Array<[number, string[]]> = [
  [0, ['रविवार', 'ravivar', 'raviwar', 'इतवार', 'itvaar', 'sunday', 'रविवारी', 'ravivari']],
  [1, ['सोमवार', 'somvar', 'somwar', 'monday', 'सोमवारी', 'somvari']],
  [2, ['मंगलवार', 'मंगळवार', 'mangalvar', 'mangalwar', 'tuesday', 'मंगळवारी', 'mangalvari']],
  [3, ['बुधवार', 'budhvar', 'budhwar', 'wednesday', 'बुधवारी', 'budhvari']],
  [4, ['गुरुवार', 'guruvar', 'guruwar', 'बृहस्पतिवार', 'thursday', 'गुरुवारी', 'guruvari']],
  [5, ['शुक्रवार', 'shukravar', 'shukrawar', 'friday', 'शुक्रवारी', 'shukravari']],
  [6, ['शनिवार', 'shanivar', 'shaniwar', 'saturday', 'शनिवारी', 'shanivari']],
];

function weekdayOf(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

/**
 * When a contractor said they'd pay: "shanivar ko", "kal tak", "parson", "agle hafte",
 * "15 tareekh ko". Returns the date and the index of any number used as a day of month.
 */
const MONTH_NAMES: string[][] = [
  ['jan', 'january', 'जनवरी', 'जानेवारी', 'janvari', 'janwari'],
  ['feb', 'february', 'फ़रवरी', 'फरवरी', 'फेब्रुवारी', 'farvari', 'pharvari'],
  ['march', 'मार्च'],
  ['apr', 'april', 'अप्रैल', 'एप्रिल', 'aprail'],
  ['may', 'मई', 'मे'],
  ['jun', 'june', 'जून'],
  ['jul', 'july', 'जुलाई', 'जुलै', 'julai'],
  ['aug', 'august', 'अगस्त', 'ऑगस्ट', 'agast'],
  ['sep', 'sept', 'september', 'सितंबर', 'सितम्बर', 'सप्टेंबर', 'sitambar'],
  ['oct', 'october', 'अक्टूबर', 'ऑक्टोबर', 'aktubar'],
  ['nov', 'november', 'नवंबर', 'नवम्बर', 'नोव्हेंबर', 'navambar'],
  ['dec', 'december', 'दिसंबर', 'दिसम्बर', 'डिसेंबर', 'disambar'],
];

/** "5 December": the next such date (this year, or next year if it has passed). */
function monthDate(day: number, monthWord: string, today: string): string | undefined {
  const word = monthWord.toLowerCase().replace(/(ला|la)$/, ''); // Marathi "डिसेंबरला"
  const m = MONTH_NAMES.findIndex((names) => names.includes(word));
  if (m < 0 || day < 1 || day > 31) return undefined;
  const y = Number(today.slice(0, 4));
  const iso = (yy: number) => new Date(Date.UTC(yy, m, day)).toISOString().slice(0, 10);
  return iso(y) >= today ? iso(y) : iso(y + 1);
}

export function extractDueDate(tokens: Token[], today: string): { date?: string; used: Set<number> } {
  const used = new Set<number>();
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.kind === 'num' && tokens[i + 1] && tokens[i + 1].kind !== 'num') {
      const date = monthDate(t.value, tokens[i + 1].raw, today);
      if (date) {
        used.add(i);
        return { date, used };
      }
    }
    if (isKw(t, 'WEEKDAY')) {
      const want = WEEKDAYS.find(([, names]) => names.includes(t.raw))?.[0];
      if (want === undefined) continue;
      const delta = (want - weekdayOf(today) + 7) % 7;
      // "agle somvar" is the coming Monday; said on a Monday it means a week later.
      const next = delta === 0 && isKw(tokens[i - 1], 'NEXT') ? 7 : delta;
      return { date: addDays(today, next), used };
    }
    if (t.kind === 'num' && isKw(tokens[i + 1], 'TAREEKH') && t.value >= 1 && t.value <= 31) {
      used.add(i);
      const [y, m, d] = today.split('-').map(Number);
      const thisMonth = new Date(Date.UTC(y, m - 1, t.value));
      const target = t.value >= d ? thisMonth : new Date(Date.UTC(y, m, t.value));
      return { date: target.toISOString().slice(0, 10), used };
    }
  }
  for (const t of tokens) {
    // In a promise, "kal" means tomorrow.
    if (isKw(t, 'TOMORROW', 'YESTERDAY')) return { date: addDays(today, 1), used };
    if (isKw(t, 'DAY_BEFORE')) return { date: addDays(today, 2), used };
    if (isKw(t, 'TODAY')) return { date: today, used };
  }
  if (tokens.some((t) => isKw(t, 'NEXT')) && tokens.some((t) => isKw(t, 'HAFTA'))) return { date: addDays(today, 7), used };
  return { used };
}

/** Was a date said, or is "today" just the default? */
export function dateWasSaid(tokens: Token[]): boolean {
  return tokens.some((t) => isKw(t, 'TODAY', 'YESTERDAY', 'DAY_BEFORE'));
}

export interface DaySpan {
  /** "teen din kaam kiya" → 3 */
  days?: number;
  /** "do din pehle" → 2 */
  daysAgo?: number;
  /** Indices of the number tokens used as day counts (not money). */
  used: Set<number>;
}

/** NUM + DIN: a day count, or with PEHLE ("2 din pehle") a date offset. */
export function extractDays(tokens: Token[]): DaySpan {
  const used = new Set<number>();
  const span: DaySpan = { used };
  for (let i = 0; i < tokens.length - 1; i++) {
    const t = tokens[i];
    if (t.kind !== 'num' || !isKw(tokens[i + 1], 'DIN')) continue;
    if (!Number.isInteger(t.value) || t.value < 1 || t.value > MAX_DAYS) continue;
    used.add(i);
    if (isKw(tokens[i + 2], 'PEHLE')) span.daysAgo = t.value;
    else if (t.value > 1) span.days = t.value;
  }
  return span;
}

/** Every person named, except at the given token positions and except known contractors/sites. */
export function extractNames(tokens: Token[], skip: Set<number>, exclude: string[]): Named[] {
  const out: Named[] = [];
  tokens.forEach((t, i) => {
    if (skip.has(i) || !isNameWord(t)) return;
    if (exclude.some((x) => nameSimilarity(x, t.roman) >= AUTO_MATCH)) return;
    out.push(named(t, i));
  });
  return out;
}

/** A person named anywhere ("Imran bhi wahan tha", "Imran ko gawaah banao"): the first name word. */
export function extractPerson(tokens: Token[]): Named | undefined {
  const i = tokens.findIndex((t) => isNameWord(t));
  return i >= 0 ? named(tokens[i] as WordToken, i) : undefined;
}

/** A known site named anywhere ("rate at Borivali", Marathi "बोरीवलीत"), or the word after English "at". */
export function extractPlace(tokens: Token[], contractors: Contractor[]): Named | undefined {
  const marked = extractSite(tokens, contractors);
  if (marked) return marked;
  const known = contractors.map((c) => c.defaultSite).filter((s): s is string => !!s);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!isNameWord(t)) continue;
    const forms = [t.roman, t.roman.replace(/t$/, '')];
    const site = known.find((k) => forms.some((f) => nameSimilarity(k, f) >= AUTO_MATCH));
    if (site) return { display: site, deva: hasDevanagari(t.raw) ? t.raw.replace(/त$/, '') : undefined, index: i };
  }
  const at = tokens.findIndex((t) => t.raw === 'at');
  if (at >= 0 && isNameWord(tokens[at + 1])) return named(tokens[at + 1] as WordToken, at + 1);
  return undefined;
}

/** SUMMARY period: today / this month / (default) the last 7 days. */
export function extractPeriod(tokens: Token[]): Period {
  if (tokens.some((t) => isKw(t, 'MAHINA'))) return 'month';
  if (tokens.some((t) => isKw(t, 'HAFTA'))) return 'week';
  if (tokens.some((t) => isKw(t, 'TODAY'))) return 'today';
  return 'week';
}

function isNameWord(t: Token | undefined): t is WordToken {
  return t !== undefined && t.kind === 'word' && t.raw.length >= 2 && !isStopWord(t.raw) && !HONORIFICS.has(t.raw);
}

/** Walk left from index i (exclusive), skipping honorifics, to the nearest name word. */
function nameBefore(tokens: Token[], i: number): WordToken | undefined {
  for (let j = i - 1; j >= 0; j--) {
    const t = tokens[j];
    if (t.kind === 'word' && HONORIFICS.has(t.raw)) continue;
    return isNameWord(t) ? t : undefined;
  }
  return undefined;
}

export interface Named {
  display: string;
  deva?: string;
  index: number;
}

function named(t: WordToken, index: number): Named {
  return { display: titleCase(t.roman), deva: hasDevanagari(t.raw) ? t.raw : undefined, index };
}

export function extractSite(tokens: Token[], contractors: Contractor[]): Named | undefined {
  for (let i = 1; i < tokens.length; i++) {
    if (isKw(tokens[i], 'SITE', 'NAKA') && isNameWord(tokens[i - 1])) return named(tokens[i - 1] as WordToken, i - 1);
  }
  // "X mein / X pe" when X is a known site
  const known = contractors.map((c) => c.defaultSite).filter((s): s is string => !!s);
  for (let i = 0; i < tokens.length - 1; i++) {
    const t = tokens[i];
    if (!isNameWord(t) || !isKw(tokens[i + 1], 'MEIN', 'PE')) continue;
    const site = known.find((k) => nameSimilarity(k, t.roman) >= AUTO_MATCH);
    if (site) return { display: site, deva: hasDevanagari(t.raw) ? t.raw : undefined, index: i };
  }
  return undefined;
}

export function extractContractor(
  tokens: Token[],
  contractors: Contractor[],
  siteIndex: number | undefined,
  expectContractor: boolean,
): Named | undefined {
  const pick = (t: WordToken | undefined): Named | undefined => {
    if (!t) return undefined;
    const idx = tokens.indexOf(t);
    return idx === siteIndex ? undefined : named(t, idx);
  };
  const byMarker = (...ks: Keyword[]): Named | undefined => {
    for (let i = 1; i < tokens.length; i++) {
      if (!isKw(tokens[i], ...ks)) continue;
      const found = pick(nameBefore(tokens, i));
      if (found) return found;
    }
    return undefined;
  };

  // English puts the name after the marker: "for Ramesh", "from Ramesh", "contractor Ramesh".
  const byMarkerAfter = (test: (t: Token) => boolean): Named | undefined => {
    for (let i = 0; i < tokens.length - 1; i++) {
      if (!test(tokens[i])) continue;
      for (let j = i + 1; j < tokens.length; j++) {
        const t = tokens[j];
        if (isKw(t, 'THEKEDAAR') || (t.kind === 'word' && HONORIFICS.has(t.raw))) continue;
        const found = isNameWord(t) ? pick(t) : undefined;
        if (found) return found;
        break;
      }
    }
    return undefined;
  };
  const english = (raw: string) => (t: Token) => t.kind === 'kw' && t.raw === raw;

  const marked =
    byMarker('THEKEDAAR') ??
    byMarker('NE', 'SE') ??
    byMarker('OF') ??
    byMarkerAfter((t) => isKw(t, 'FOR', 'FROM')) ??
    byMarkerAfter(english('contractor')) ??
    // "Ramesh paid 500", "Ramesh gave 500"
    (() => {
      for (let i = 1; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.kind === 'kw' && t.kw === 'DIYE' && /^[a-z]+$/.test(t.raw)) {
          const found = pick(nameBefore(tokens, i));
          if (found) return found;
        }
      }
      return undefined;
    })();
  if (marked) return marked;

  // Any word that clearly matches a saved contractor
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!isNameWord(t) || i === siteIndex) continue;
    if (contractors.some((c) => [c.name, ...c.aliases].some((n) => nameSimilarity(n, t.roman) >= 0.88))) {
      return named(t, i);
    }
  }

  // Answering "Kis thekedaar ke paas?": the first name-like word
  if (expectContractor) {
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (isNameWord(t) && i !== siteIndex) return named(t, i);
    }
  }
  return undefined;
}

export function extractName(tokens: Token[]): Named | undefined {
  for (let i = 0; i < tokens.length - 1; i++) {
    if (!isKw(tokens[i], 'NAAM')) continue;
    for (let j = i + 1; j < tokens.length; j++) {
      const t = tokens[j];
      if (isNameWord(t)) return named(t, j);
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (isNameWord(t)) return named(t, i);
  }
  return undefined;
}

const FILLER = new Set(['hua', 'hue', 'hui', 'hai', 'tha', 'the', 'thi', 'हुआ', 'हुए', 'हुई', 'है', 'था', 'थे', 'थी']);

function neighbour(tokens: Token[], i: number, dir: 1 | -1): Token | undefined {
  for (let j = i + dir; j >= 0 && j < tokens.length; j += dir) {
    const t = tokens[j];
    if (isKw(t, 'MONEY', 'ROZ')) continue;
    if (t.kind === 'word' && FILLER.has(t.raw)) continue;
    return t;
  }
  return undefined;
}

/** "2 ghante overtime, 150 extra" → hours 2, overtime 150 (indices returned so they aren't read as wages). */
export function extractOvertime(tokens: Token[]): { overtime?: number; hours?: number; used: Set<number> } {
  const used = new Set<number>();
  const out: { overtime?: number; hours?: number; used: Set<number> } = { used };
  if (!tokens.some((t) => isKw(t, 'OVERTIME'))) return out;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.kind !== 'num') continue;
    if (isKw(tokens[i + 1], 'HOURS')) {
      out.hours = t.value;
      used.add(i);
    } else if (out.overtime === undefined && (isKw(neighbour(tokens, i, 1), 'OVERTIME') || isKw(neighbour(tokens, i, -1), 'OVERTIME'))) {
      out.overtime = t.value;
      used.add(i);
    }
  }
  // "2 ghante overtime kiya, 150": the money is the number that isn't the hours
  if (out.overtime === undefined) {
    const i = tokens.findIndex((t, j) => t.kind === 'num' && !used.has(j) && !isKw(tokens[j + 1], 'TAY', 'MILE', 'DIYE'));
    const t = tokens[i];
    if (t && t.kind === 'num' && out.hours !== undefined) {
      out.overtime = t.value;
      used.add(i);
    }
  }
  return out;
}

/**
 * "Pura kaam 20000 ka theka, 5000 advance mila": the price for the whole job, and any money already
 * received. A number tied to "mile"/"diye" or beside "advance" is money received.
 */
export function extractTheka(tokens: Token[], skip: Set<number>): { total?: number; paid?: number } {
  const out: { total?: number; paid?: number } = {};
  tokens.forEach((t, i) => {
    if (t.kind !== 'num' || skip.has(i)) return;
    const before = neighbour(tokens, i, -1);
    // "advance 5000"; and after the price, "received 4000" / "mile 4000"
    let received = isKw(before, 'ADVANCE') || (out.total !== undefined && isKw(before, 'MILE', 'DIYE'));
    for (let j = i + 1; j < tokens.length; j++) {
      const n = tokens[j];
      if (isKw(n, 'MILE', 'DIYE')) received = true;
      if (isKw(n, 'MONEY', 'ADVANCE') || (n.kind === 'word' && FILLER.has(n.raw))) {
        if (isKw(n, 'ADVANCE')) received = true;
        continue;
      }
      break;
    }
    if (received) out.paid ??= t.value;
    else out.total ??= t.value;
  });
  return out;
}

const SAID_TAIL = new Set(['hai', 'है', 'aahe', 'आहे', 'tha', 'था', 'thi', 'थी', 'hota', 'होता', 'hoti', 'होती']);

/**
 * Who owns the site, the builder or company (the principal employer): "Lodha builder", "builder Lodha
 * hai", "the site belongs to Godrej", "Lodha ki site hai", "साइट लोढाची आहे". Never a contractor or
 * site the worker already has. With "builder"/"company", the nearest other name; without, only the
 * plain "<name> ki site hai" / "site <name> ki hai" shape.
 */
export function extractBuilder(tokens: Token[], contractors: Contractor[]): Named | undefined {
  const known = contractors.flatMap((c) => [c.name, ...c.aliases, ...(c.defaultSite ? [c.defaultSite] : [])]);
  const free = (i: number): WordToken | undefined => {
    const t = tokens[i];
    if (!isNameWord(t)) return undefined;
    return known.some((k) => nameSimilarity(k, t.roman) >= AUTO_MATCH || k === t.raw) ? undefined : t;
  };
  const b = tokens.findIndex((t) => isKw(t, 'BUILDER'));
  if (b >= 0) {
    for (let d = 1; d <= 3; d++) {
      for (const j of [b - d, b + d]) {
        const t = j >= 0 && j < tokens.length ? free(j) : undefined;
        if (t) return named(t, j);
      }
    }
    return undefined;
  }
  const s = tokens.findIndex((t) => isKw(t, 'SITE'));
  const last = tokens[tokens.length - 1];
  if (s < 0 || !(last?.kind === 'word' && SAID_TAIL.has(last.raw))) return undefined;
  if (s >= 2 && isKw(tokens[s - 1], 'OF')) {
    const t = free(s - 2);
    if (t) return named(t, s - 2);
  }
  if (isKw(tokens[s + 2], 'OF')) {
    const t = free(s + 1);
    if (t) return named(t, s + 1);
  }
  return undefined;
}

/** A saved contractor named anywhere (other than at `skip`): "Ramesh ki site Lodha ki hai". */
export function savedContractorIn(tokens: Token[], contractors: Contractor[], skip: number): Named | undefined {
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (i === skip || !isNameWord(t)) continue;
    if (contractors.some((c) => nameSimilarity(c.name, t.roman) >= AUTO_MATCH || c.aliases.includes(t.raw))) return named(t, i);
  }
  return undefined;
}

export type PieceUnit = 'sqft' | 'rft';

/**
 * Piece rate: "200 square foot tile lagaya, 15 rupaye foot" → 200 sq ft at ₹15. The quantity is the
 * number right before the unit; the rate is the number tied to the unit by "rupaye", "ka", "per" or
 * "ek" ("15 rupaye foot", "15 ka foot", "foot ka 15", "per foot 15"), or beside "rate" / "bhav".
 * Indices are returned so these numbers aren't read as the wage.
 */
export function extractPiece(tokens: Token[]): { qty?: number; unit?: PieceUnit; rate?: number; used: Set<number> } {
  const used = new Set<number>();
  const out: { qty?: number; unit?: PieceUnit; rate?: number; used: Set<number> } = { used };
  const isUnit = (t?: Token) => isKw(t, 'SQFT', 'RFT');
  const at = tokens.findIndex((t) => isUnit(t));
  if (at < 0) return out;
  out.unit = isKw(tokens[at], 'RFT') ? 'rft' : 'sqft';
  const num = (i: number) => (tokens[i] as Extract<Token, { kind: 'num' }>).value;
  const one = (t?: Token) => t?.kind === 'num' && t.value === 1;
  const glue = (t?: Token) => isKw(t, 'MONEY', 'OF', 'PER') || one(t) || (t?.kind === 'word' && FILLER.has(t.raw));
  // The unit reached from token i across glue words; `direct` when nothing sits between.
  const reach = (i: number, dir: 1 | -1): { j: number; direct: boolean } | undefined => {
    for (let j = i + dir; j >= 0 && j < tokens.length; j += dir) {
      if (isUnit(tokens[j])) return { j, direct: j === i + dir };
      if (!glue(tokens[j])) return undefined;
    }
    return undefined;
  };
  const amountWord = (i: number) => isKw(neighbour(tokens, i, 1), 'TAY', 'MILE', 'DIYE');
  const nums = tokens.flatMap((t, i) => (t.kind === 'num' && !one(t) ? [i] : []));
  const q = nums.find((i) => reach(i, 1)?.direct);
  if (q !== undefined) {
    out.qty = num(q);
    used.add(q);
  }
  const free = nums.filter((i) => i !== q && !amountWord(i));
  let r = free.find((i) => {
    const fwd = reach(i, 1);
    return (fwd && !fwd.direct) || reach(i, -1) !== undefined || isKw(neighbour(tokens, i, 1), 'RATE') || isKw(neighbour(tokens, i, -1), 'RATE');
  });
  // "200 sq ft, 15 rupaye": a sum of money said with the quantity, and nothing else to be
  if (r === undefined && q !== undefined) r = free.find((i) => isKw(tokens[i + 1], 'MONEY'));
  if (r !== undefined && num(r) > 0 && num(r) <= 10_000) {
    out.rate = num(r);
    used.add(r);
  }
  if (out.qty !== undefined && (out.qty <= 0 || out.qty > 100_000)) {
    delete out.qty;
    if (q !== undefined) used.delete(q);
  }
  // "15 rupaye ek foot": the "ek" is part of the rate, not a number to read
  tokens.forEach((t, i) => {
    if (one(t) && (isUnit(tokens[i + 1]) || isUnit(tokens[i - 1]))) used.add(i);
  });
  return out;
}

export interface Amounts {
  agreed?: number;
  paid?: number;
  /** "roz 200 mile": paid is per day (multi-day work). */
  paidPerDay?: boolean;
  /** "kul 1950 tay": agreed is the total for all days. */
  agreedIsTotal?: boolean;
}

/** Is a ROZ / KUL keyword right next to token i (ignoring "rupaye")? */
function besideKw(tokens: Token[], i: number, k: Keyword): boolean {
  for (const dir of [-1, 1] as const) {
    for (let j = i + dir; j >= 0 && j < tokens.length; j += dir) {
      const t = tokens[j];
      if (isKw(t, 'MONEY')) continue;
      if (isKw(t, k)) return true;
      break;
    }
  }
  return false;
}

export function extractAmounts(
  tokens: Token[],
  kind: 'work' | 'payment' | 'other',
  ctx: ParseContext,
  skip: Set<number> = new Set(),
): Amounts {
  const out: Amounts = {};
  const numIdx = tokens.flatMap((t, i) => (t.kind === 'num' && !skip.has(i) ? [i] : []));
  const value = (i: number): number => (tokens[i] as Extract<Token, { kind: 'num' }>).value;
  const firstMarker = tokens.findIndex((t) => isKw(t, 'TAY', 'MILE', 'DIYE'));
  const markerFirst = firstMarker >= 0 && (numIdx.length === 0 || firstMarker < numIdx[0]);
  const bound = new Set<number>();

  const bind = (dir: 1 | -1): void => {
    for (const i of numIdx) {
      if (bound.has(i)) continue;
      const n = neighbour(tokens, i, dir);
      if (isKw(n, 'TAY') && out.agreed === undefined) {
        out.agreed = value(i);
        if (besideKw(tokens, i, 'KUL')) out.agreedIsTotal = true;
        bound.add(i);
      } else if (isKw(n, 'MILE', 'DIYE') && out.paid === undefined) {
        out.paid = value(i);
        if (besideKw(tokens, i, 'ROZ')) out.paidPerDay = true;
        bound.add(i);
      }
    }
  };
  if (markerFirst) {
    bind(-1);
    bind(1);
  } else {
    bind(1);
    bind(-1);
  }

  const free = numIdx.filter((i) => !bound.has(i)).map(value);

  // "paise nahi mile", "kuch nahi mila" → paid 0
  if (out.paid === undefined) {
    for (let i = 0; i < tokens.length - 1; i++) {
      if (isKw(tokens[i], 'NO') && isKw(neighbour(tokens, i, 1), 'MILE', 'DIYE')) out.paid = 0;
    }
  }

  if (kind === 'work') {
    if (out.agreed === undefined && out.paid === undefined && free.length >= 2) {
      out.agreed = Math.max(free[0], free[1]);
      out.paid = Math.min(free[0], free[1]);
    } else if (out.agreed === undefined && free.length >= 1) {
      out.agreed = free[0];
    } else if (out.paid === undefined && free.length >= 1) {
      out.paid = free[0];
    }
  } else if (kind === 'payment') {
    if (out.paid === undefined && free.length >= 1) out.paid = free[0];
  }

  // Answering a single-field question
  if (ctx.expect === 'agreed' && out.agreed === undefined && free.length >= 1) out.agreed = free[0];
  if (ctx.expect === 'paid' && out.paid === undefined) {
    if (free.length >= 1) out.paid = free[0];
    else if (tokens.some((t) => isKw(t, 'NO', 'KUCH'))) out.paid = 0;
  }
  return out;
}

export function extractCorrection(tokens: Token[], ctx: ParseContext): ParseFields['correction'] | undefined {
  const draft = ctx.draft ?? {};
  const p = correctionPivot(tokens);

  const numberField = (from: number | undefined, after: Token | undefined): CorrectableField => {
    if (from !== undefined && draft.agreed === from && draft.kind !== 'payment') return 'agreed';
    if (from !== undefined && draft.paid === from) return 'paid';
    if (isKw(after, 'TAY')) return 'agreed';
    if (isKw(after, 'MILE', 'DIYE')) return 'paid';
    return draft.kind === 'payment' ? 'paid' : 'agreed';
  };

  if (p >= 0) {
    const a = tokens[p - 1];
    const b = tokens[p + 1];
    if (a.kind === 'num' && b.kind === 'num') {
      return { field: numberField(a.value, neighbour(tokens, p + 1, 1)), from: a.value, to: b.value };
    }
    if (a.kind === 'kw' && b.kind === 'kw') {
      return { field: 'date', from: a.raw, to: extractDate([b], ctx.today) };
    }
    if (a.kind === 'word' && b.kind === 'word') {
      const from = titleCase(a.roman);
      const to = titleCase(b.roman);
      const isContractor =
        (draft.contractor !== undefined && nameSimilarity(draft.contractor, a.roman) >= AUTO_MATCH) ||
        ctx.contractors.some((c) => nameSimilarity(c.name, b.roman) >= AUTO_MATCH);
      return { field: isContractor ? 'contractor' : 'site', from, to };
    }
  }
  // English order: "not 650, 600"
  const noIdx = tokens.findIndex((t) => isKw(t, 'NO'));
  const a1 = tokens[noIdx + 1];
  const a2 = tokens[noIdx + 2];
  if (noIdx >= 0 && a1?.kind === 'num' && a2?.kind === 'num') {
    return { field: numberField(a1.value, neighbour(tokens, noIdx + 2, 1)), from: a1.value, to: a2.value };
  }
  // "nahi, 600"
  const numAfter = tokens.findIndex((t, i) => i > noIdx && t.kind === 'num');
  if (noIdx >= 0 && numAfter >= 0) {
    const n = tokens[numAfter] as Extract<Token, { kind: 'num' }>;
    return { field: numberField(undefined, neighbour(tokens, numAfter, 1)), to: n.value };
  }
  return undefined;
}
