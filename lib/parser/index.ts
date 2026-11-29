// parse(text, ctx): the keyless, deterministic understanding layer.

import type { ParseContext, ParseFields, ParseResult, Slot } from '../types';
import { normalize } from './normalize';
import { detectIntent } from './intents';
import {
  dateWasSaid, extractAmounts, extractContractor, extractCorrection, extractDate, extractDays, extractDueDate, extractName,
  extractBuilder, extractTheka, extractNames, extractOvertime, extractPeriod, extractPerson, extractPlace, extractPiece, extractSite, savedContractorIn,
} from './entities';
import { hasKw, isKw } from './normalize';
import type { Lang } from '../types';
import { matchContractor } from './fuzzy';
import { selfIntro } from './person';
import { festivalSaid, nextFestivalDate } from '../festivals';

export { normalize } from './normalize';
export { wordsToNumber, readNumber } from './numbers';
export { matchContractor, nameSimilarity, nameKey } from './fuzzy';
export { addDays, MAX_DAYS } from './entities';
export { devaName, romanToDeva, devaToRoman, titleCase, hasDevanagari } from './translit';
export { selfIntro } from './person';

export function parse(text: string, ctx: ParseContext): ParseResult {
  const { tokens, question } = normalize(text);
  const amounts = tokens.flatMap((t) => (t.kind === 'num' ? [t.value] : []));
  if (tokens.length === 0) return { intent: 'UNKNOWN', confidence: 0, fields: {}, missing: [], amounts };

  // "Main Sunita bol rahi hoon": a whole-sentence introduction (a name when signing up).
  // "Main mistri hoon" / "main semi skilled hoon" is a trade, not a name.
  const trade = hasKw(tokens, 'SKILLED') || hasKw(tokens, 'SEMISKILLED') || hasKw(tokens, 'UNSKILLED');
  const intro = trade ? undefined : selfIntro(text);
  if (intro) {
    const deva = intro.deva ? { deva: { name: intro.deva } } : {};
    if (ctx.onboarding) return { intent: 'GIVE_NAME', confidence: 0.9, fields: { name: intro.name }, ...deva, missing: [], amounts };
    return { intent: 'SWITCH_PERSON', confidence: 0.9, fields: { name: intro.name, ...(intro.strong ? { introStrong: true } : {}) }, ...deva, missing: [], amounts };
  }

  const intent = detectIntent(tokens, question, ctx);
  const fields: ParseFields = {};
  const deva: NonNullable<ParseResult['deva']> = {};
  const missing: Slot[] = [];
  let match: ParseResult['match'];

  const resolveContractor = (expect: boolean, siteIndex?: number): void => {
    const c = extractContractor(tokens, ctx.contractors, siteIndex, expect);
    if (!c) return;
    match = matchContractor(c.display, ctx.contractors);
    const saved = match.status === 'auto' ? ctx.contractors.find((x) => x.id === match?.id) : undefined;
    fields.contractor = saved ? saved.name : c.display;
    if (c.deva) deva.contractor = c.deva;
  };

  const kind = intent === 'LOG_WORK' ? 'work' : intent === 'LOG_PAYMENT' ? 'payment' : 'other';
  const expectSlot = ctx.expect === 'contractor' || ctx.expect === 'agreed' || ctx.expect === 'paid';

  if (kind !== 'other' || expectSlot || intent === 'CORRECTION') {
    const site = extractSite(tokens, ctx.contractors);
    if (site) {
      fields.site = site.display;
      if (site.deva) deva.site = site.deva;
    }
    const span = extractDays(tokens);
    // "2 ghante overtime, 150 extra": these numbers are not the wage or the money received
    const ot = extractOvertime(tokens);
    // "paanch log the": a head count, not money
    const heads = tokens.flatMap((t, i) => (t.kind === 'num' && isKw(tokens[i + 1], 'LOG') ? [i] : []));
    for (const i of heads) ot.used.add(i);
    // "200 square foot, 15 rupaye foot": the measure and the rate, not the wage
    const piece = kind === 'work' ? extractPiece(tokens) : { used: new Set<number>() };
    if (intent !== 'CORRECTION') {
      resolveContractor(ctx.expect === 'contractor', site?.index);
      const a = extractAmounts(tokens, kind, ctx, new Set([...span.used, ...ot.used, ...piece.used]));
      if (kind === 'work' && piece.qty !== undefined && piece.unit) {
        fields.pieceQty = piece.qty;
        fields.pieceUnit = piece.unit;
        if (piece.rate !== undefined) {
          fields.pieceRate = piece.rate;
          // The wage is the measure times the rate, unless a total was said
          if (a.agreed === undefined) {
            a.agreed = Math.round(piece.qty * piece.rate);
            if (span.days) a.agreedIsTotal = true;
          }
        }
      }
      if (kind === 'work') {
        if (hasKw(tokens, 'HALF')) fields.half = true;
        if (ot.hours !== undefined) fields.hours = ot.hours;
        if (ot.overtime !== undefined) {
          fields.overtime = ot.overtime;
          // Overtime alone ("2 ghante overtime kiya, 150"): no separate day wage
          if (a.agreed === undefined) a.agreed = 0;
        }
      }
      if (kind === 'payment' && hasKw(tokens, 'ADVANCE')) fields.advance = true;
      if (kind === 'payment' && hasKw(tokens, 'THEKA')) fields.forTheka = true;
      if (kind === 'work' && span.days) {
        fields.days = span.days;
        if (a.paidPerDay) fields.paidPerDay = true;
        // "kul 1950 tay" over 3 days → 650 a day
        if (a.agreed !== undefined && a.agreedIsTotal) a.agreed = Math.round(a.agreed / span.days);
      }
      // "Theke pe kaam kiya, 2000": the job has its own price, so a bare number is money received.
      if (kind === 'work' && hasKw(tokens, 'THEKA') && !hasKw(tokens, 'TAY') && a.agreed !== undefined) {
        a.paid ??= a.agreed;
        delete a.agreed;
      }
      if (a.agreed !== undefined) fields.agreed = a.agreed;
      if (a.paid !== undefined) fields.paid = a.paid;
    }
    // A gang leader naming the crew: every other person named is a crew member.
    if (kind === 'work' && hasKw(tokens, 'GANG')) {
      const c = extractContractor(tokens, ctx.contractors, site?.index, false);
      const skip = new Set<number>([...(c ? [c.index] : []), ...(site ? [site.index] : [])]);
      const known = [...ctx.contractors.map((x) => x.name), ...ctx.contractors.flatMap((x) => (x.defaultSite ? [x.defaultSite] : []))];
      if (fields.contractor) known.push(fields.contractor);
      const crew = extractNames(tokens, skip, known).map((n) => n.display);
      if (crew.length) fields.crew = crew;
    }
    if (kind !== 'other') {
      fields.date = extractDate(tokens, ctx.today, span.daysAgo);
      if (span.daysAgo !== undefined || dateWasSaid(tokens)) fields.dateSaid = true;
    }
  }

  const firstNumber = (skip: Set<number> = new Set()): number | undefined => {
    const i = tokens.findIndex((t, j) => t.kind === 'num' && !skip.has(j));
    const t = tokens[i];
    return t && t.kind === 'num' ? t.value : undefined;
  };

  // A promise, the answer to "kab dene ko bola?", or a fix while a promise is read back.
  if (intent === 'PROMISE' || ctx.expect === 'due' || ctx.draft?.kind === 'promise') {
    const due = extractDueDate(tokens, ctx.today);
    if (due.date) fields.dueDate = due.date;
    if (intent === 'PROMISE') {
      resolveContractor(false);
      const amount = firstNumber(due.used);
      if (amount !== undefined) fields.amount = amount;
    }
  }
  if (ctx.expect === 'amount') {
    const amount = firstNumber();
    if (amount !== undefined) fields.amount = amount;
  }
  // The gullak: how much, by when, for which festival.
  if (intent === 'GOAL_SET' || intent === 'SAVE') {
    // "31 December tak 3000": the day of the month is not the amount.
    let dateNums = new Set<number>();
    if (intent === 'GOAL_SET') {
      const fest = tokens.map((t) => (t.kind === 'num' ? undefined : festivalSaid(t.raw))).find(Boolean);
      if (fest) fields.label = fest;
      const byDate = fest ? undefined : extractDueDate(tokens, ctx.today);
      if (byDate) dateNums = byDate.used;
      const due = fest ? nextFestivalDate(fest, ctx.today) : byDate?.date;
      if (due && due > ctx.today) fields.dueDate = due;
    }
    const n = firstNumber(dateNums);
    if (n !== undefined) fields.amount = n;
    if (intent === 'SAVE' && hasKw(tokens, 'WITHDRAW')) fields.withdraw = true;
  }
  // A complaint handed in, a hearing date, or its end: whose, where, when.
  if (intent === 'COMPLAINT_FILED' || intent === 'COMPLAINT_HEARING' || intent === 'COMPLAINT_CLOSED' || intent === 'COMPLAINT_STATUS') {
    resolveContractor(false);
    // A date is a hearing only when "sunwai" is said; otherwise "kal shikayat di" is yesterday.
    const hearing = intent === 'COMPLAINT_HEARING' || (intent === 'COMPLAINT_FILED' && hasKw(tokens, 'HEARING'));
    const due = hearing ? extractDueDate(tokens, ctx.today) : { date: undefined };
    if (due.date) fields.dueDate = due.date;
    if (!hearing && dateWasSaid(tokens)) fields.date = extractDate(tokens, ctx.today);
    const w = tokens.map((t) => t.raw);
    const any = (list: string[]) => w.some((x) => list.includes(x));
    if (any(['labour', 'labor', 'लेबर', 'श्रम', 'shram', 'कामगार', 'kamgar', 'आयुक्त', 'commissioner'])) fields.office = 'labour';
    else if (any(['union', 'यूनियन', 'युनियन', 'sangathan', 'संगठन', 'संघटना', 'sanghatana'])) fields.office = 'union';
    else if (any(['police', 'पुलिस', 'पोलीस', 'thana', 'थाना', 'thane', 'ठाणे', 'chowki', 'चौकी'])) fields.office = 'police';
    else if (any(['helpline', 'हेल्पलाइन', '1800'])) fields.office = 'helpline';
  }
  // Lump-sum work: whose, the price, and any money already received.
  if (intent === 'THEKA_START' || intent === 'THEKA_DONE' || intent === 'THEKA_STATUS') {
    const site = extractPlace(tokens, ctx.contractors);
    if (site && intent === 'THEKA_START') {
      fields.site = site.display;
      if (site.deva) deva.site = site.deva;
    }
    resolveContractor(false, site?.index);
    fields.date = extractDate(tokens, ctx.today);
    if (intent === 'THEKA_START') {
      const span = extractDays(tokens);
      if (span.days) fields.days = span.days;
      const t = extractTheka(tokens, span.used);
      if (t.total !== undefined) fields.agreed = t.total;
      if (t.paid !== undefined) fields.paid = t.paid;
    }
  }
  if (intent === 'SET_SKILL') fields.skill = hasKw(tokens, 'SEMISKILLED') ? 'semiskilled' : hasKw(tokens, 'SKILLED') ? 'skilled' : 'unskilled';
  // "Ramesh ki site Lodha builder ki hai": the builder, and the saved contractor if one is named.
  if (intent === 'SET_BUILDER') {
    const b = extractBuilder(tokens, ctx.contractors);
    if (b) {
      fields.builder = b.display;
      if (b.deva) deva.builder = b.deva;
      const c = savedContractorIn(tokens, ctx.contractors, b.index);
      if (c) {
        match = matchContractor(c.display, ctx.contractors);
        const saved = match.status === 'auto' ? ctx.contractors.find((x) => x.id === match?.id) : undefined;
        fields.contractor = saved ? saved.name : c.display;
      }
    }
  }
  if (intent === 'RECONCILE') {
    resolveContractor(false);
    const n = firstNumber();
    if (n !== undefined) fields.amount = n;
  }
  if (intent === 'AGREEMENT') {
    const site = extractPlace(tokens, ctx.contractors);
    if (site) {
      fields.site = site.display;
      if (site.deva) deva.site = site.deva;
    }
    resolveContractor(false, site?.index);
    const span = extractDays(tokens);
    if (span.days) fields.days = span.days;
    const rate = firstNumber(span.used);
    if (rate !== undefined) fields.agreed = rate;
    fields.date = extractDate(tokens, ctx.today);
  }
  if (intent === 'DEDUCTION') {
    resolveContractor(false);
    const amount = firstNumber();
    if (amount !== undefined) fields.amount = amount;
    fields.date = extractDate(tokens, ctx.today);
  }
  if (intent === 'INCIDENT') {
    const site = extractSite(tokens, ctx.contractors);
    if (site) {
      fields.site = site.display;
      if (site.deva) deva.site = site.deva;
    }
    resolveContractor(false, site?.index);
    fields.date = extractDate(tokens, ctx.today);
  }
  if (intent === 'NO_WORK' || intent === 'ASK_WHERE' || intent === 'READ_ENTRIES') {
    fields.date = extractDate(tokens, ctx.today);
    if (dateWasSaid(tokens)) fields.dateSaid = true;
  }
  if (intent === 'READ_ENTRIES') {
    const n = firstNumber();
    if (n !== undefined && n >= 1 && n <= 10) fields.count = n;
  }
  if (intent === 'ASK_LAST_PAYMENT' || intent === 'WORKDAYS' || intent === 'CHECK_CONTRACTOR' || intent === 'HOW_TO_ASK' || intent === 'ASK_PAYDAY') resolveContractor(false);
  // "Mahesh kaisa thekedaar hai?": the contractor may be someone the worker has never worked for.
  if (intent === 'CHECK_CONTRACTOR' && !fields.contractor) {
    const p = extractPerson(tokens);
    if (p) {
      fields.contractor = p.display;
      if (p.deva) deva.contractor = p.deva;
      match = matchContractor(p.display, ctx.contractors);
    }
  }
  if (intent === 'ASK_RATE') {
    const site = extractPlace(tokens, ctx.contractors);
    if (site) {
      fields.site = site.display;
      if (site.deva) deva.site = site.deva;
    }
  }
  if (intent === 'ADD_WITNESS') {
    const p = extractPerson(tokens);
    if (p) {
      fields.witness = p.display;
      if (p.deva) deva.name = p.deva;
    }
    fields.date = extractDate(tokens, ctx.today);
    if (dateWasSaid(tokens)) fields.dateSaid = true;
  }
  if (intent === 'SET_LANG') {
    const name = tokens.find((t) => t.kind === 'kw' && t.kw === 'LANGNAME')?.raw ?? '';
    const lang: Lang = /मराठी|marathi/.test(name) ? 'mr' : /english|इंग्लिश|angrezi|अंग्रेजी|इंग्रजी|ingraji/.test(name) ? 'en' : 'hi';
    fields.lang = lang;
  }

  if (intent === 'ASK_BALANCE' || intent === 'MAKE_RECORD' || intent === 'SUMMARY' || intent === 'HELPLINE') resolveContractor(false);
  if (intent === 'SUMMARY') fields.period = extractPeriod(tokens);
  if (intent === 'COMPLAINT') resolveContractor(false);
  if (intent === 'UNION_SHARE') fields.share = !tokens.some((t) => t.kind === 'kw' && (t.kw === 'OFF' || t.kw === 'NO'));

  // A PIN is four digits, spoken one by one ("char saat do ek") or as one number ("4721").
  if (ctx.expect === 'pin') {
    const nums = tokens.filter((t): t is Extract<typeof t, { kind: 'num' }> => t.kind === 'num').map((t) => t.value);
    const digits = nums.every((n) => Number.isInteger(n) && n >= 0) ? nums.map(String).join('') : '';
    if (/^\d{4}$/.test(digits)) fields.pin = digits;
  }

  if (intent === 'CORRECTION') {
    const correction = extractCorrection(tokens, ctx);
    if (correction) fields.correction = correction;
    // No entry being confirmed: this corrects one already saved ("kal ka 650 nahi 600 tha")
    if (!ctx.draft) {
      fields.date = extractDate(tokens, ctx.today);
      if (dateWasSaid(tokens)) fields.dateSaid = true;
      resolveContractor(false);
    }
  }

  if (intent === 'GIVE_NAME') {
    const n = extractName(tokens);
    if (n) {
      fields.name = n.display;
      if (n.deva) deva.name = n.deva;
    }
  }

  if (kind !== 'other') {
    if (!fields.contractor) missing.push('contractor');
    if (kind === 'work' && fields.agreed === undefined) missing.push('agreed');
    if (fields.paid === undefined) missing.push('paid');
  }

  let confidence = intent === 'UNKNOWN' ? 0.3 : 0.9;
  if (intent === 'GIVE_NAME' && !fields.name) confidence = 0.3;
  if (intent === 'CORRECTION' && !fields.correction) confidence = 0.4;
  confidence -= missing.length * 0.1;

  const result: ParseResult = { intent, confidence, fields, missing, amounts, engine: 'rules' };
  if (match) result.match = match;
  if (Object.keys(deva).length) result.deva = deva;
  return result;
}
