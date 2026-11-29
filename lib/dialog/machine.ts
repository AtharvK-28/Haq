// Conversation state machine (TRD §7). Pure reducer: (state, event) → {state, effects}.
// No browser or Node APIs; ids and timestamps come from the events.

import type { CallAsk, Contractor, Entry, Intent, ParseContext, ParseResult, Payday, Slot, Worker, Expectation, ParseFields, CorrectableField, Lang, Period, HouseholdMember, Skill } from '../types';
import type { ContractorReport, RateReport } from '../insights';
import { escalationDue } from '../escalation';
import { paydaySoon } from '../payday';
import { festivalOn } from '../festivals';
import { chaiLine } from '../chai';
import { matchPayer, parseBankSms } from '../sms';
import { yearReview } from '../year';
import { reconcile } from '../reconcile';
import { complaintCases, hearingNudge, openCases, paidSince } from '../complaints';
import { goalProgress, savedOn, savedTotal, type GoalProgress } from '../savings';
import { FESTIVAL_NAME } from '../festivals';
import { peshgiDue, type PeshgiSignal } from '../peshgi';
import { MAX_HOUSEHOLD, normalizePhone } from '../phone';
import { nameSimilarity } from '../parser/fuzzy';
import { DEFAULT_MIN_WAGE, wageGap } from '../minwage';
import { parse, addDays, matchContractor, devaName, romanToDeva, hasDevanagari, MAX_DAYS } from '../parser';
import { activeEntries, balanceFor, formatINR, formatNum, isWorkDay, median, overdue, OVERDUE_DAYS, summarize, unpaidSince } from '../money';
import { workDays } from '../workdays';
import { caseFacts, caseLines, oldestCase } from '../caseSummary';
import { openTheka, openThekas, thekaProgress } from '../theka';
import {
  checkExtra, countWord, dateWord, dueWord, joinNames, weekdayWord, periodWord, renderReply, replyLang, sitePlace, withContractor, workExtra,
  type Bilingual, type ReplyKey, type ReplyLang, type ReplyVars,
  skillWord,
} from './replies';

export type Mode =
  | 'IDLE'
  | 'ONBOARDING'
  | 'AWAIT_COMMAND'
  | 'ASK_FIELD'
  | 'CONFIRM_CONTRACTOR'
  | 'CONFIRM_SANITY'
  | 'CONFIRMING'
  | 'ASK_WHAT_WRONG'
  | 'CONFIRM_UNDO'
  /** "Ramesh ne shanivar tak dene ka vaada kiya tha. Paise mile?" */
  | 'CONFIRM_PROMISE'
  /** "Kal ka 650 nahi 600 tha": changing an entry that is already saved. */
  | 'CONFIRM_FIX'
  /** A question asked at the start of a call: witness, escalation, or "sab milke". */
  | 'CONFIRM_ASK'
  /** "Aaj bhi Ramesh ke yahan kaam kiya, Borivali site, 650 tay?": the last day offered again. */
  | 'CONFIRM_REPEAT'
  | 'ASK_PIN'
  | 'CHECKING_PIN'
  | 'NEW_PIN'
  | 'NEW_PIN_CONFIRM'
  /** "Sunita ji ki alag diary banaun?": only yes or no; while a diary is locked, "no" goes back to the PIN. */
  | 'CONFIRM_HOUSEHOLD'
  | 'ENDED';

/** What a spoken entry can become. no-work days and broken promises are saved without a draft. */
export type DraftKind = 'work' | 'payment' | 'promise' | 'deduction' | 'incident' | 'agreement';
const DRAFT_KINDS: DraftKind[] = ['work', 'payment', 'promise', 'deduction', 'incident', 'agreement'];
const KIND_OF: Partial<Record<Intent, DraftKind>> = {
  LOG_WORK: 'work', LOG_PAYMENT: 'payment', PROMISE: 'promise', DEDUCTION: 'deduction', INCIDENT: 'incident', AGREEMENT: 'agreement', THEKA_START: 'agreement',
};

export interface Draft {
  id?: string;
  kind: DraftKind;
  /** For multi-day work: the last day. For a promise: the day it was made. */
  date: string;
  /** Consecutive days of work ending on `date` (default 1). */
  days?: number;
  contractor?: string;
  contractorDeva?: string;
  contractorId?: string;
  /** resolved: saved contractor · ask: fuzzy candidate to confirm · new: unconfirmed new · newConfirmed */
  contractorStatus?: 'resolved' | 'ask' | 'new' | 'newConfirmed';
  candidateId?: string;
  site?: string;
  siteDeva?: string;
  /** Work: agreed wage per day, without overtime. */
  agreed?: number;
  /** Total received in this draft (all days). */
  paid?: number;
  /** Payment: an advance. Work: half day, overtime money and hours. */
  advance?: boolean;
  /** Payment read from a bank SMS, and its reference. */
  bank?: boolean;
  bankRef?: string;
  half?: boolean;
  overtime?: number;
  hours?: number;
  /** Work by the piece: the measure, its unit and the rate ("200 sq ft at ₹15"). */
  pieceQty?: number;
  pieceUnit?: 'sqft' | 'rft';
  pieceRate?: number;
  /** Promise / deduction. */
  amount?: number;
  dueDate?: string;
  /** Work said by a gang leader: crew members to offer the day to. */
  crew?: string[];
  transcript: string;
  sanityOk?: boolean;
  /** Agreement: one price for the whole job (`agreed` is that total, `paid` what was already received). */
  lump?: boolean;
  /** Work: the theka this day (or its completion) belongs to. */
  theka?: string;
  thekaDone?: boolean;
  /** Payment: said to be for the theka. */
  forTheka?: boolean;
  /** Made by the call to guide (or offered from the last day): nothing has been said into it yet. */
  auto?: boolean;
}

/** Questions put to the worker at the start of a call, one at a time. */
export type PendingAsk =
  | CallAsk
  | { kind: 'escalate'; contractorId: string; stage: 15 | 30; owed: number; days: number }
  /** After "hisaab milao" finds a gap: make the complaint letter? (the question is part of that reply) */
  | { kind: 'complaint'; contractorId: string }
  /** An advance that never shrinks, or cuts beyond it: asked, never declared. */
  | { kind: 'peshgi'; signal: PeshgiSignal }
  /** "Ramesh ki site Lodha builder ki hai": read back before it is kept. */
  | { kind: 'builder'; contractorId: string; builder: string; builderDeva?: string }
  /** "Mistri hain ya helper?": once, until answered (the minimum wage depends on it). */
  | { kind: 'skill' };

/** Questions put at the start of a call (after these, the last day may be offered again). */
const START_ASKS = new Set<PendingAsk['kind']>(['witness', 'crew', 'collective', 'escalate', 'peshgi', 'skill']);

export interface DialogState {
  mode: Mode;
  phone: string;
  /** Everyone on this phone (a shared family phone). */
  household?: HouseholdMember[];
  /** A new person introduced themselves; resume: they interrupted the PIN question. */
  newPerson?: { name: string; deva?: string; resume?: 'pin' };
  today: string;
  lang: Lang;
  worker: Worker | null;
  contractors: Contractor[];
  entries: Entry[];
  draft: Draft | null;
  askField?: Slot;
  slotMode: boolean;
  failCount: number;
  lastIntent?: Intent;
  queuedDrafts: Draft[];
  /** The last meaningful replies, for "phir se boliye". */
  lastSpoken: Effect[];
  /** CONFIRM_UNDO: the saved entries that would be cancelled. */
  undoIds?: string[];
  /** CONFIRM_PROMISE: the promise being asked about. */
  promiseId?: string;
  /** CONFIRM_FIX: the saved entry and the new value. */
  fix?: { id: string; field: 'agreed' | 'paid'; to: number };
  /** CONFIRM_ASK: the questions still to put (the first is being asked). */
  asks?: PendingAsk[];
  /** The gullak was mentioned after a payment in this call (once is enough). */
  goalNudged?: boolean;
  /** The legal minimum day wage on this server (₹), if known, for this worker's skill. */
  minWage?: number;
  /** All three levels, so saying "main mistri hoon" switches at once. */
  minWages?: Record<Skill, number>;
  /** Said once per call, after the first save below the minimum. */
  minWageWarned?: boolean;
  /** Contractor id → the weekday they usually pay (learned on the server). */
  paydays?: Record<string, Payday>;
  /** "Chai break" asked again in the same call gives the next line. */
  chaiCount?: number;
  /** NEW_PIN_CONFIRM: the first PIN said, waiting to be repeated. Never spoken or shown. */
  pendingPin?: string;
  /** Something said in this call was understood (until then, trouble means: guide). */
  understood?: boolean;
  /** A guided question has already been asked again after a long silence. */
  silenceRetried?: boolean;
}

export type DialogEvent =
  | {
      type: 'START';
      phone: string;
      today: string;
      lang?: Lang;
      worker: Worker | null;
      contractors: Contractor[];
      entries: Entry[];
      drafts: Entry[];
      /** The worker has a voice PIN and this session hasn't unlocked yet: data arrives later. */
      locked?: boolean;
      /** Questions from the server: co-workers asking for a witness, collective complaints. */
      asks?: CallAsk[];
      minWage?: number;
      minWages?: Record<Skill, number>;
      paydays?: Record<string, Payday>;
      household?: HouseholdMember[];
    }
  | { type: 'UNLOCKED'; contractors: Contractor[]; entries: Entry[]; drafts: Entry[]; asks?: CallAsk[] }
  /** Answers the server works out across workers (only from those who share). */
  | { type: 'CONTRACTOR_REPORT'; report: ContractorReport }
  | { type: 'RATE_REPORT'; report: RateReport }
  | { type: 'WITNESS_RESULT'; ok: boolean; name: string; nameDeva?: string; date: string }
  | { type: 'CREW_RESULT'; found: Array<{ name: string; nameDeva?: string }>; missing: string[] }
  /** "Paisa aaya": a bank/UPI credit SMS the worker shared or pasted. */
  | { type: 'SMS'; text: string; now: string }
  | { type: 'PIN_REJECTED'; lockedOut: boolean }
  /** The server found co-workers who recorded the same day at the same site. */
  | { type: 'CORROBORATED'; count: number }
  | { type: 'UTTERANCE'; text: string; confidence?: number; parse?: ParseResult; now: string }
  | { type: 'BUTTON'; value: 'yes' | 'no'; now: string }
  | { type: 'SILENCE'; seconds: number; now: string }
  | { type: 'SET_LANG'; lang: Lang }
  | { type: 'HANGUP'; now: string };

export type Effect =
  | { type: 'speak'; key: ReplyKey; text: Bilingual; lang: ReplyLang }
  | { type: 'listen' }
  /** quiet: a correction of a day already announced, so co-worker corroboration is not said again. */
  | { type: 'saveEntry'; entry: Entry; contractor?: Contractor; quiet?: boolean }
  | { type: 'saveDraft'; draft: Entry }
  | { type: 'deleteDraft'; id: string }
  | { type: 'createWorker'; worker: Worker }
  | { type: 'openRecord'; contractorId?: string }
  | { type: 'openComplaint'; contractorId: string }
  | { type: 'openStatement' }
  | { type: 'setUnionShare'; share: boolean }
  /** "Marathi mein bolo": switch the app's language (settings, voice and recognition). */
  | { type: 'setLang'; lang: Lang }
  | { type: 'checkContractor'; name: string }
  /** Show the place to paste a bank SMS. */
  | { type: 'openSms' }
  /** "Mera saal": the year-in-review cards. */
  | { type: 'openYear' }
  | { type: 'askRate'; site?: string }
  | { type: 'openHomeNote' }
  | { type: 'openClaim'; contractorId: string }
  | { type: 'requestWitness'; entryId: string; name: string; nameDeva?: string; date: string }
  | { type: 'answerWitness'; id: string; yes: boolean }
  /** A gang leader's day: offer it to each named crew member (on their own next call). */
  | { type: 'requestCrew'; entryId: string; names: string[] }
  | { type: 'answerCrew'; id: string; yes: boolean }
  | { type: 'pledge'; key: string; yes: boolean }
  | { type: 'escalate'; contractorId: string; stage: number }
  /** Check a spoken PIN with the server; it answers with UNLOCKED or PIN_REJECTED. */
  | { type: 'unlock'; pin: string }
  | { type: 'setPin'; pin: string }
  /** The peshgi question was asked about this contractor (so it waits 30 days before asking again). */
  | { type: 'peshgiAsked'; contractorId: string }
  /** Someone else on this phone: end this call and start one for their diary. */
  | { type: 'switchWorker'; phone: string }
  /** A new person on this phone: make their diary, then switch to it. */
  | { type: 'createHousehold'; name: string; nameDeva?: string }
  /** The builder whose site it is, for a contractor (confirmed by "haan"). */
  | { type: 'setBuilder'; contractorId: string; builder: string; builderDeva?: string }
  /** The worker's skill level; or (asked) that the question was put today. */
  | { type: 'setSkill'; skill: Skill }
  | { type: 'skillAsked'; date: string }
  | { type: 'endSession' };

export interface Step {
  state: DialogState;
  effects: Effect[];
  /** Internal: a retry prompt, not worth repeating on "phir se". */
  retry?: boolean;
}

export const SILENCE_NUDGE_S = 6;
export const SILENCE_END_S = 15;
const MIN_ASR_CONFIDENCE = 0.5;
const READ_DEFAULT = 3;

export function initialState(): DialogState {
  return {
    mode: 'IDLE', phone: '', today: '1970-01-01', lang: 'hi', worker: null, contractors: [], entries: [],
    draft: null, slotMode: false, failCount: 0, queuedDrafts: [], lastSpoken: [],
  };
}

// ───────────────────────── helpers ─────────────────────────

function say(s: DialogState, key: ReplyKey, vars: ReplyVars = {}): Effect {
  const lang = replyLang(s.lang);
  return { type: 'speak', key, text: renderReply(key, vars, lang), lang };
}
const LISTEN: Effect = { type: 'listen' };

function byId(state: DialogState, id: string | undefined): Contractor | undefined {
  return id ? state.contractors.find((c) => c.id === id) : undefined;
}

function contractorVar(state: DialogState, d: Draft): Bilingual {
  const saved = byId(state, d.contractorId);
  const name = saved?.name ?? d.contractor ?? '';
  return { roman: name, deva: d.contractorDeva ?? devaName(name, saved?.aliases) };
}

function savedContractorVar(c: Contractor): Bilingual {
  return { roman: c.name, deva: devaName(c.name, c.aliases) };
}

function entryContractorVar(state: DialogState, e: Entry): Bilingual {
  const c = byId(state, e.contractorId);
  if (c) return savedContractorVar(c);
  const name = e.contractorName ?? '';
  return { roman: name, deva: devaName(name) };
}

function placeVar(site: string, deva?: string): Bilingual {
  return { roman: site, deva: deva ?? (hasDevanagari(site) ? site : romanToDeva(site)) };
}

function dateVar(state: DialogState, date: string): Bilingual {
  return dateWord(date, state.today, addDays(state.today, -1), addDays(state.today, -2), replyLang(state.lang));
}

/** For a date in the middle of a sentence: "...likh liya ki aaj kaam nahi mila". */
function lower(b: Bilingual): Bilingual {
  return { deva: b.deva, roman: b.roman.charAt(0).toLowerCase() + b.roman.slice(1) };
}

/** A promise's day: "कल/शनिवार" if still ahead, "कल/24 नवंबर" if it has passed. */
function dueVar(state: DialogState, date: string): Bilingual {
  return date > state.today ? dueWord(date, state.today, replyLang(state.lang)) : lower(dateVar(state, date));
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'x';
}

function stamp(now: string): string {
  return now.replace(/\D/g, '').slice(0, 17);
}

function daysOf(d: Draft): number {
  return d.kind === 'work' ? Math.min(MAX_DAYS, Math.max(1, d.days ?? 1)) : 1;
}

function isDraftKind(k: string): k is DraftKind {
  return (DRAFT_KINDS as string[]).includes(k);
}

/** Newest first: by date, then by when it was said. */
function newestFirst(a: Entry, b: Entry): number {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

export function expectationFor(state: DialogState): Expectation | undefined {
  switch (state.mode) {
    case 'ONBOARDING': return 'name';
    case 'ASK_FIELD': return state.askField;
    case 'CONFIRMING':
    case 'CONFIRM_CONTRACTOR':
    case 'CONFIRM_SANITY':
    case 'CONFIRM_UNDO':
    case 'CONFIRM_PROMISE':
    case 'CONFIRM_FIX':
    case 'CONFIRM_ASK':
    case 'CONFIRM_REPEAT':
    case 'CONFIRM_HOUSEHOLD': return 'confirm';
    case 'ASK_WHAT_WRONG': return 'correction';
    case 'ASK_PIN':
    case 'NEW_PIN':
    case 'NEW_PIN_CONFIRM': return 'pin';
    default: return undefined;
  }
}

/** While a PIN is being said, captions must hide it and nothing may go to an LLM. */
export function isPinMode(state: DialogState): boolean {
  return state.mode === 'ASK_PIN' || state.mode === 'NEW_PIN' || state.mode === 'NEW_PIN_CONFIRM' || state.mode === 'CHECKING_PIN';
}

/** Context the parser (rules or LLM) needs for the current turn. */
export function parseContext(state: DialogState): ParseContext {
  const d = state.draft;
  return {
    contractors: state.contractors,
    today: state.today,
    expect: expectationFor(state),
    onboarding: state.mode === 'ONBOARDING',
    draft: d ? { kind: d.kind, contractor: d.contractor, site: d.site, date: d.date, agreed: d.agreed, paid: d.paid, days: d.days } : undefined,
  };
}

/** Apply a parsed contractor name + fuzzy match to a draft. */
function setContractor(state: DialogState, d: Draft, name: string, match: ParseResult['match'], deva?: string): Draft {
  const m = match ?? matchContractor(name, state.contractors);
  const next: Draft = { ...d, contractor: name, contractorDeva: deva, contractorId: undefined, candidateId: undefined };
  if (m.status === 'auto' && m.id) {
    const c = byId(state, m.id);
    next.contractorId = m.id;
    next.contractor = c?.name ?? name;
    next.contractorDeva = deva ?? (c ? devaName(c.name, c.aliases) : undefined);
    next.contractorStatus = 'resolved';
  } else if (m.status === 'ask' && m.id) {
    next.candidateId = m.id;
    next.contractorStatus = 'ask';
  } else {
    next.contractorStatus = 'new';
  }
  return next;
}

function fillDefaultSite(state: DialogState, d: Draft): Draft {
  if (d.kind !== 'work' || d.site) return d;
  const c = byId(state, d.contractorId);
  return c?.defaultSite ? { ...d, site: c.defaultSite, siteDeva: undefined } : d;
}

/** Merge whatever the worker just said into the draft. */
function mergeFields(state: DialogState, d: Draft, p: ParseResult): Draft {
  let next: Draft = { ...d, sanityOk: false };
  const f = p.fields;
  if (p.intent === 'THEKA_START' && d.kind !== 'agreement') {
    // A whole-job price said in the middle of a day: a theka of its own, not that day's wage or measure.
    next = { kind: 'agreement', date: state.today, transcript: d.transcript, id: d.id };
    next = { ...next, contractor: d.contractor, contractorDeva: d.contractorDeva, contractorId: d.contractorId, candidateId: d.candidateId, contractorStatus: d.contractorStatus };
  }
  if (f.contractor) next = setContractor(state, next, f.contractor, p.match, p.deva?.contractor);
  if (f.site) {
    next.site = f.site;
    next.siteDeva = p.deva?.site;
  }
  if (next.kind === 'work') {
    if (f.days) next.days = f.days;
    if (f.agreed !== undefined) {
      next.agreed = f.agreed;
      // A wage said for the day: not the theka's work (unless this is the theka's own total).
      if (!next.thekaDone) delete next.theka;
    }
    if (f.half) next.half = true;
    if (f.overtime !== undefined) next.overtime = f.overtime;
    if (f.hours !== undefined) next.hours = f.hours;
    if (f.pieceQty !== undefined && f.pieceUnit) {
      next.pieceQty = f.pieceQty;
      next.pieceUnit = f.pieceUnit;
      if (f.pieceRate !== undefined) next.pieceRate = f.pieceRate;
      else delete next.pieceRate;
    }
    if (f.crew?.length) next.crew = f.crew;
  }
  if (p.intent === 'THEKA_START') next.lump = true;
  if (next.lump && f.paid !== undefined) next.paid = f.paid;
  if (next.kind === 'agreement') {
    // Pakki baat: `agreed` holds the day rate, `days` the planned days.
    if (f.agreed !== undefined) next.agreed = f.agreed;
    if (f.days) next.days = f.days;
  }
  if (f.paid !== undefined && (next.kind === 'work' || next.kind === 'payment')) next.paid = f.paidPerDay ? f.paid * daysOf(next) : f.paid;
  if (f.advance && next.kind === 'payment') next.advance = true;
  if (f.forTheka && next.kind === 'payment') next.forTheka = true;
  if (f.amount !== undefined && (next.kind === 'promise' || next.kind === 'deduction')) next.amount = f.amount;
  if (f.dueDate && next.kind === 'promise') next.dueDate = f.dueDate;
  if (f.date && f.date !== state.today && next.kind !== 'promise') next.date = f.date;
  return next;
}

function draftFromParse(state: DialogState, p: ParseResult, text: string): Draft {
  const kind = KIND_OF[p.intent] ?? 'work';
  const base: Draft = { kind, date: state.today, transcript: text };
  const d = mergeFields(state, base, p);
  if (kind !== 'promise') d.date = p.fields.date ?? state.today;
  return d;
}

function applyCorrection(state: DialogState, d: Draft, c: NonNullable<ParseFields['correction']>): Draft {
  const next: Draft = { ...d, sanityOk: false };
  const field: CorrectableField = c.field;
  const note = d.kind === 'promise' || d.kind === 'deduction';
  if ((field === 'agreed' || field === 'paid') && typeof c.to === 'number' && note) next.amount = c.to;
  else if (field === 'agreed' && typeof c.to === 'number') {
    next.agreed = c.to;
    if (!next.thekaDone) delete next.theka;
    // The measure × rate no longer gives this wage
    delete next.pieceQty;
    delete next.pieceUnit;
    delete next.pieceRate;
  } else if (field === 'paid' && typeof c.to === 'number') next.paid = c.to;
  else if (field === 'site') {
    next.site = String(c.to);
    next.siteDeva = undefined;
  } else if (field === 'date') next.date = String(c.to);
  else if (field === 'contractor') return setContractor(state, next, String(c.to), undefined);
  return next;
}

/** The worker's usual day wage (for this contractor if known), from full days already saved. */
function usualWage(state: DialogState, contractorId: string | undefined): number | undefined {
  const full = activeEntries(state.entries).filter((e) => isWorkDay(e) && e.agreed > 0 && !e.half && !e.overtime && !e.pieceQty);
  const mine = full.filter((e) => e.contractorId === contractorId);
  return median((mine.length ? mine : full).map((e) => e.agreed));
}

/** The pakki baat in force for a contractor on a day: the latest agreement made on or before it. */
export function agreementFor(entries: Entry[], contractorId: string | undefined, date: string): Entry | undefined {
  if (!contractorId) return undefined;
  return activeEntries(entries)
    .filter((e) => e.kind === 'agreement' && e.contractorId === contractorId && e.date <= date && e.rate)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
}

export function sanityIssue(state: DialogState, d: Draft): Effect | null {
  if (d.kind !== 'work' || d.agreed === undefined || d.paid === undefined || d.theka) return null;
  const n = daysOf(d);
  const ot = d.overtime ?? 0;
  const total = d.agreed * n + ot;
  const agreed = formatNum(d.agreed);
  if (d.paid > total) return say(state, 'suspiciousPaid', { agreed: formatNum(total), paid: formatNum(d.paid) });
  // "Tay 650 tha, aaj 600 kyun?": a full day at a different wage from the pakki baat.
  // By the piece, the wage is the measure × rate: no day rate to compare it with.
  const piece = d.pieceRate !== undefined;
  const pact = agreementFor(state.entries, d.contractorId, d.date);
  if (pact?.rate && !piece && !d.half && d.agreed > 0 && d.agreed !== pact.rate) {
    return say(state, 'agreementMismatch', { date: dateVar(state, pact.date), rate: formatNum(pact.rate), agreed });
  }
  const past = activeEntries(state.entries).filter((e) => isWorkDay(e) && e.agreed > 0 && !e.pieceQty).map((e) => e.agreed);
  const med = median(past);
  if (!piece && (d.agreed > 5000 || (med !== undefined && d.agreed > 3 * med))) return say(state, 'suspiciousHigh', { agreed });
  // Overtime on its own ("2 ghante overtime, 150") has no day wage.
  if (d.agreed < 50 && !(d.agreed === 0 && ot > 0)) return say(state, 'suspiciousLow', { agreed });
  return null;
}

function currentBalance(state: DialogState, contractorId: string | undefined): number {
  return contractorId ? balanceFor(state.entries, contractorId).balance : 0;
}

function readBack(state: DialogState, d: Draft): Effect {
  const lang = replyLang(state.lang);
  const contractor = contractorVar(state, d);
  const date = dateVar(state, d.date);
  const paid = d.paid ?? 0;
  switch (d.kind) {
    case 'payment': {
      // Money on a running theka: received so far, out of its total.
      const running = d.theka ? state.entries.find((e) => e.id === d.theka) : undefined;
      if (running) return say(state, 'thekaPayQ', { date, contractor, paid: formatNum(paid), got: formatINR(thekaProgress(state.entries, running).got + paid), total: formatINR(running.lump ?? 0) });
      if (d.advance) return say(state, 'confirmAdvance', { date, contractor, paid: formatNum(paid) });
      const after = currentBalance(state, d.contractorId) - paid;
      if (after < 0) {
        // More than is owed: never read out a negative balance.
        const prefix: Bilingual = !d.bank
          ? { deva: '', roman: '' }
          : lang === 'mr'
            ? { deva: 'बँक SMS नुसार: ', roman: 'Bank SMS nusar: ' }
            : lang === 'en'
              ? { deva: 'बैंक SMS से: ', roman: 'From the bank SMS: ' }
              : { deva: 'बैंक SMS से: ', roman: 'Bank SMS se: ' };
        return say(state, 'confirmPaymentExtra', { prefix, date: d.bank ? lower(date) : date, contractor, paid: formatNum(paid), extra: formatINR(-after) });
      }
      return say(state, d.bank ? 'confirmPaymentBank' : 'confirmPayment', { date, contractor, paid: formatNum(paid), balance: formatINR(after) });
    }
    case 'promise': {
      const due = dueVar(state, d.dueDate ?? state.today);
      if (d.amount === undefined) return say(state, 'confirmPromiseNoAmount', { contractor, due });
      return say(state, 'confirmPromise', { contractor, due, amount: formatINR(d.amount) });
    }
    case 'deduction':
      return say(state, 'confirmDeduction', { date, contractor, amount: formatINR(d.amount ?? 0) });
    case 'incident':
      if (!d.site) return say(state, 'confirmIncidentNoSite', { date, contractor });
      return say(state, 'confirmIncident', { date, contractor, site: placeVar(d.site, d.siteDeva) });
    case 'agreement': {
      if (d.lump) {
        const total = d.agreed ?? 0;
        const vars: ReplyVars = { contractor, place: sitePlace(d.site ? placeVar(d.site, d.siteDeva) : undefined, lang), total: formatINR(total) };
        return d.paid ? say(state, 'thekaQGot', { ...vars, got: formatINR(d.paid), left: formatINR(Math.max(0, total - d.paid)) }) : say(state, 'thekaQ', vars);
      }
      const n = d.days;
      const days: Bilingual = !n
        ? { deva: '', roman: '' }
        : lang === 'mr'
          ? { deva: `, ${n} दिवसांचं काम`, roman: `, ${n} divasancha kaam` }
          : lang === 'en'
            ? { deva: `, ${n} दिन का काम`, roman: ` for ${n} days` }
            : { deva: `, ${n} दिन का काम`, roman: `, ${n} din ka kaam` };
      const vars: ReplyVars = { contractor, rate: formatINR(d.agreed ?? 0), days, date: lower(date) };
      return d.site ? say(state, 'confirmAgreement', { ...vars, site: placeVar(d.site, d.siteDeva) }) : say(state, 'confirmAgreementNoSite', vars);
    }
    case 'work':
      break;
  }
  const job = d.theka ? state.entries.find((e) => e.id === d.theka) : undefined;
  if (d.thekaDone && job) {
    const { got } = thekaProgress(state.entries, job);
    const total = d.agreed ?? 0;
    return say(state, 'thekaDoneQ', { contractor, total: formatINR(total), got: formatINR(got + paid), left: formatINR(Math.max(0, total - got - paid)) });
  }
  if (job) {
    const n = daysOf(d);
    const from = dateVar(state, addDays(d.date, -(n - 1)));
    const when: Bilingual = n > 1 ? { deva: `${from.deva}–${date.deva}`, roman: `${from.roman}–${date.roman}` } : date;
    return say(state, 'thekaDayQ', { date: when, contractor, place: sitePlace(d.site ? placeVar(d.site, d.siteDeva) : undefined, lang), paid: formatNum(paid) });
  }
  const agreed = d.agreed ?? 0;
  const ot = d.overtime ?? 0;
  const extra = workExtra(lang, { half: d.half, overtime: d.overtime, hours: d.hours, pieceQty: d.pieceQty, pieceUnit: d.pieceUnit, pieceRate: d.pieceRate });
  const n = daysOf(d);
  if (n > 1) {
    return say(state, 'confirmWorkMulti', {
      days: countWord(n, lang),
      from: dateVar(state, addDays(d.date, -(n - 1))),
      to: date,
      contractor,
      place: sitePlace(d.site ? placeVar(d.site, d.siteDeva) : undefined, lang),
      extra,
      agreed: formatNum(agreed),
      total: formatINR(agreed * n + ot),
      paid: formatNum(paid),
      balance: formatNum(agreed * n + ot - paid),
    });
  }
  const day = agreed + ot;
  const vars: ReplyVars = { date, contractor, extra, agreed: formatNum(day), paid: formatNum(paid), balance: formatNum(day - paid) };
  if (!d.site) return say(state, 'confirmWorkNoSite', vars);
  return say(state, 'confirmWork', { ...vars, site: placeVar(d.site, d.siteDeva) });
}

const CONTRACTOR_QUESTION: Record<DraftKind, ReplyKey> = {
  work: 'askContractor',
  payment: 'askContractorPayment',
  promise: 'askContractorPromise',
  deduction: 'askContractorDeduction',
  incident: 'askContractorIncident',
  agreement: 'askContractorAgreement',
};

function fieldQuestion(s: DialogState, d: Draft, f: Slot): Effect {
  switch (f) {
    case 'contractor': return say(s, CONTRACTOR_QUESTION[d.kind]);
    case 'agreed': return say(s, 'askAgreed');
    case 'due': return say(s, 'askDueDate');
    case 'amount': return say(s, 'askDeductionAmount');
    case 'paid': return say(s, d.kind === 'payment' ? 'askPaymentAmount' : 'askPaid');
  }
}

function slotValue(d: Draft, f: Slot): unknown {
  if (f === 'due') return d.dueDate;
  return d[f];
}

/** Decide what to ask next for the current draft. */
function advance(state: DialogState, pre: Effect[] = []): Step {
  const d0 = state.draft;
  if (!d0) return { state: { ...state, mode: 'AWAIT_COMMAND' }, effects: [...pre, LISTEN] };
  let d = fillDefaultSite(state, d0);
  const s0: DialogState = { ...state, draft: d, askField: undefined };
  const ask = (f: Slot): Step => ({ state: { ...s0, draft: d, mode: 'ASK_FIELD', askField: f }, effects: [...pre, fieldQuestion(s0, d, f), LISTEN] });

  if (!d.contractor) return ask('contractor');
  if (d.contractorStatus === 'ask') {
    const c = byId(s0, d.candidateId);
    if (c) {
      const q = c.defaultSite
        ? say(s0, 'fuzzyContractor', { contractor: savedContractorVar(c), site: placeVar(c.defaultSite) })
        : say(s0, 'fuzzyContractorNoSite', { contractor: savedContractorVar(c) });
      return { state: { ...s0, mode: 'CONFIRM_CONTRACTOR' }, effects: [...pre, q, LISTEN] };
    }
  }
  if (d.contractorStatus === 'new' || (d.contractorStatus === 'ask' && !byId(s0, d.candidateId))) {
    return {
      state: { ...s0, draft: { ...d, contractorStatus: 'new' }, mode: 'CONFIRM_CONTRACTOR' },
      effects: [...pre, say(s0, 'newContractor', { contractor: contractorVar(s0, d) }), LISTEN],
    };
  }
  if (d.kind === 'promise' && !d.dueDate) return ask('due');
  if (d.kind === 'deduction' && d.amount === undefined) return ask('amount');
  if (d.kind === 'agreement' && d.agreed === undefined) return ask('agreed');
  if (d.kind === 'work') {
    // A day with a contractor whose theka is running, and no wage said: work on the theka (read back).
    if (d.agreed === undefined && d.pieceQty === undefined && d.overtime === undefined) {
      const job = openTheka(s0.entries, d.contractorId, d.date);
      if (job) d = { ...d, theka: job.id, agreed: 0 };
    }
    // With a pakki baat, its rate is the day's wage unless said otherwise (read back to confirm).
    const pact = agreementFor(s0.entries, d.contractorId, d.date);
    // "Aadha din": half the agreed or usual wage, read back so the worker can correct it.
    if (d.half && d.agreed === undefined) {
      const usual = pact?.rate ?? usualWage(s0, d.contractorId);
      if (usual) d = { ...d, agreed: Math.round(usual / 2) };
    }
    if (d.agreed === undefined && pact?.rate) d = { ...d, agreed: pact.rate };
    if (d.agreed === undefined) return ask('agreed');
  }
  if (d.kind === 'payment') {
    // For the theka when said so; or when a theka is running and no day wages are owed.
    const job = openTheka(s0.entries, d.contractorId, d.date);
    d = { ...d };
    if (job && (d.forTheka || currentBalance(s0, d.contractorId) <= 0)) d.theka = job.id;
    else delete d.theka;
  }
  if ((d.kind === 'work' || d.kind === 'payment') && d.paid === undefined) return ask('paid');
  const s: DialogState = { ...s0, draft: d };
  if (!d.sanityOk) {
    const issue = sanityIssue(s, d);
    if (issue) return { state: { ...s, mode: 'CONFIRM_SANITY' }, effects: [...pre, issue, LISTEN] };
  }
  return { state: { ...s, mode: 'CONFIRMING' }, effects: [...pre, readBack(s, d), LISTEN] };
}

/** Facts that only some kinds carry, copied onto a saved entry or draft. */
function extras(d: Draft): Partial<Entry> {
  const out: Partial<Entry> = {};
  if (d.kind === 'payment' && d.advance) out.advance = true;
  if (d.kind === 'agreement') {
    if (d.agreed !== undefined) {
      if (d.lump) out.lump = d.agreed;
      else out.rate = d.agreed;
    }
    if (d.days) out.plannedDays = d.days;
  }
  if (d.kind === 'payment' && d.theka) out.theka = d.theka;
  if (d.kind === 'payment' && d.bank) {
    out.bank = true;
    if (d.bankRef) out.bankRef = d.bankRef;
  }
  if (d.kind === 'work') {
    if (d.theka) out.theka = d.theka;
    if (d.thekaDone) out.thekaDone = true;
    if (d.half) out.half = true;
    if (d.overtime !== undefined) out.overtime = d.overtime;
    if (d.hours !== undefined) out.hours = d.hours;
    if (d.pieceQty !== undefined && d.pieceUnit) {
      out.pieceQty = d.pieceQty;
      out.pieceUnit = d.pieceUnit;
      if (d.pieceRate !== undefined) out.pieceRate = d.pieceRate;
    }
  }
  if ((d.kind === 'promise' || d.kind === 'deduction') && d.amount !== undefined) out.amount = d.amount;
  if (d.kind === 'promise' && d.dueDate) out.dueDate = d.dueDate;
  return out;
}

function draftToEntry(state: DialogState, d: Draft, now: string): Entry {
  const missing: Slot[] = [];
  const money = d.kind === 'work' || d.kind === 'payment';
  if (!d.contractor) missing.push('contractor');
  if ((d.kind === 'work' || d.kind === 'agreement') && d.agreed === undefined) missing.push('agreed');
  if (money && d.paid === undefined) missing.push('paid');
  if (d.kind === 'promise' && !d.dueDate) missing.push('due');
  if (d.kind === 'deduction' && d.amount === undefined) missing.push('amount');
  const entry: Entry = {
    id: d.id ?? `d_${stamp(now)}`,
    workerId: state.worker?.id ?? '',
    contractorId: d.contractorId ?? '',
    kind: d.kind,
    date: d.date,
    // Saved entries carry overtime inside `agreed`, so a draft does too.
    agreed: d.kind === 'work' ? (d.agreed ?? 0) + (d.overtime ?? 0) : 0,
    paid: money || d.lump ? d.paid ?? 0 : 0,
    transcript: d.transcript,
    confirmed: false,
    createdAt: now,
    ...extras(d),
  };
  if (d.site) entry.site = d.site;
  if (daysOf(d) > 1) entry.days = daysOf(d);
  if (!d.contractorId && d.contractor) entry.contractorName = d.contractor;
  if (missing.length) entry.missing = missing;
  return entry;
}

export function entryToDraft(state: DialogState, e: Entry): Draft {
  const saved = byId(state, e.contractorId);
  const missing = e.missing ?? [];
  const kind: DraftKind = isDraftKind(e.kind) ? e.kind : 'work';
  const d: Draft = {
    id: e.id,
    kind,
    date: e.date,
    transcript: e.transcript,
    site: e.site,
    agreed: kind === 'work' && !missing.includes('agreed') ? e.agreed - (e.overtime ?? 0) : undefined,
    paid: (kind === 'work' || kind === 'payment') && !missing.includes('paid') ? e.paid : undefined,
  };
  if (e.days && e.days > 1) d.days = e.days;
  if (e.advance) d.advance = true;
  if (e.theka) d.theka = e.theka;
  if (e.thekaDone) d.thekaDone = true;
  if (e.half) d.half = true;
  if (e.overtime !== undefined) d.overtime = e.overtime;
  if (e.hours !== undefined) d.hours = e.hours;
  if (e.pieceQty !== undefined && e.pieceUnit) {
    d.pieceQty = e.pieceQty;
    d.pieceUnit = e.pieceUnit;
    if (e.pieceRate !== undefined) d.pieceRate = e.pieceRate;
  }
  if (e.amount !== undefined) d.amount = e.amount;
  if (e.dueDate) d.dueDate = e.dueDate;
  if (kind === 'agreement') {
    if (e.rate !== undefined && !missing.includes('agreed')) d.agreed = e.rate;
    if (e.lump !== undefined) {
      d.lump = true;
      d.agreed = e.lump;
      if (e.paid) d.paid = e.paid;
    }
    if (e.plannedDays) d.days = e.plannedDays;
  }
  if (saved) {
    d.contractor = saved.name;
    d.contractorId = saved.id;
    d.contractorStatus = 'resolved';
  } else if (e.contractorName) {
    d.contractor = e.contractorName;
    d.contractorStatus = 'new';
  }
  return d;
}

/** One spoken line about saved entries (a multi-day save is one line). */
function entryLine(state: DialogState, group: Entry[]): { key: ReplyKey; vars: ReplyVars } {
  const first = group[0];
  const last = group[group.length - 1];
  const contractor = entryContractorVar(state, first);
  const date: Bilingual =
    group.length > 1
      ? { deva: `${dateVar(state, first.date).deva}–${dateVar(state, last.date).deva}`, roman: `${dateVar(state, first.date).roman}–${dateVar(state, last.date).roman}` }
      : dateVar(state, first.date);
  const sum = (k: 'agreed' | 'paid') => formatNum(group.reduce((s, e) => s + e[k], 0));
  switch (first.kind) {
    case 'payment': return { key: first.advance ? 'lineAdvance' : 'linePayment', vars: { date, contractor, paid: sum('paid') } };
    case 'promise': return { key: 'linePromise', vars: { contractor, due: dueVar(state, first.dueDate ?? first.date) } };
    case 'broken': return { key: 'lineBroken', vars: { date, contractor } };
    case 'deduction': return { key: 'lineDeduction', vars: { date, contractor, amount: formatNum(first.amount ?? 0) } };
    case 'incident': return { key: 'lineIncident', vars: { date, contractor } };
    case 'nowork': return { key: 'lineNoWork', vars: { date } };
    case 'photo': return { key: 'linePhoto', vars: { date } };
    case 'agreement':
      if (first.lump) return { key: 'lineTheka', vars: { contractor, total: formatINR(first.lump) } };
      return { key: 'lineAgreement', vars: { date, contractor, rate: formatNum(first.rate ?? 0) } };
    case 'goal': return { key: 'lineGoal', vars: { amount: formatNum(first.amount ?? 0) } };
    case 'saving': return { key: first.withdraw ? 'lineWithdraw' : 'lineSaving', vars: { date, amount: formatNum(first.amount ?? 0) } };
    case 'complaint':
      if (first.stage === 'hearing') return { key: 'lineHearing', vars: { contractor, due: dueVar(state, first.dueDate ?? first.date) } };
      return { key: first.stage === 'closed' ? 'lineComplaintClosed' : 'lineComplaintFiled', vars: { date, contractor } };
    default:
      if (first.thekaDone) return { key: 'lineThekaDone', vars: { date, contractor, agreed: formatINR(first.agreed) } };
      if (first.theka) return { key: 'lineThekaDay', vars: { date, contractor, paid: sum('paid') } };
      return { key: 'lineWork', vars: { date, contractor, agreed: sum('agreed'), paid: sum('paid') } };
  }
}

function lineText(state: DialogState, group: Entry[]): Bilingual {
  const { key, vars } = entryLine(state, group);
  return renderReply(key, vars, replyLang(state.lang));
}

/** Promises whose day has come and that nothing has settled yet (a payment, a new promise, or "nahi"). */
export function duePromises(entries: Entry[], today: string): Entry[] {
  const active = activeEntries(entries);
  return active
    .filter((p) => p.kind === 'promise' && p.dueDate && p.dueDate <= today)
    .filter(
      (p) =>
        !active.some(
          (x) =>
            (x.kind === 'broken' && x.promiseId === p.id) ||
            (x.contractorId === p.contractorId && x.createdAt > p.createdAt && (x.paid > 0 || x.kind === 'promise')),
        ),
    )
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
}

// ───────────────────────── reducer ─────────────────────────

export function reduce(state: DialogState, ev: DialogEvent): Step {
  const step = route(state, ev);
  // Remember what was said, so "phir se boliye" can repeat it (but not retry prompts).
  const spoken = step.effects.filter((e) => e.type === 'speak');
  if (spoken.length && !step.retry) step.state = { ...step.state, lastSpoken: spoken };
  return { state: step.state, effects: step.effects };
}

function route(state: DialogState, ev: DialogEvent): Step {
  switch (ev.type) {
    case 'START':
      return start(ev);
    case 'UTTERANCE':
      return utterance(state, ev.text, ev.confidence, ev.parse, ev.now);
    case 'BUTTON':
      return utterance(state, ev.value === 'yes' ? 'haan' : 'nahi', 1, undefined, ev.now);
    case 'SILENCE':
      return silence(state, ev.seconds, ev.now);
    case 'SET_LANG':
      return { state: { ...state, lang: ev.lang }, effects: [] };
    case 'UNLOCKED': {
      if (state.mode !== 'CHECKING_PIN' || !state.worker) return { state, effects: [] };
      const s: DialogState = { ...state, contractors: ev.contractors, entries: ev.entries, failCount: 0, understood: false };
      return welcome(s, ev.drafts, ev.asks);
    }
    case 'CONTRACTOR_REPORT':
      if (!listening(state)) return { state, effects: [] };
      return reply(state, contractorReply(state, ev.report));
    case 'RATE_REPORT':
      if (!listening(state)) return { state, effects: [] };
      return reply(state, rateReply(state, ev.report));
    case 'SMS':
      return smsPayment(state, ev.text);
    case 'CREW_RESULT': {
      if (!listening(state)) return { state, effects: [] };
      const lang = replyLang(state.lang);
      const out: Effect[] = [];
      if (ev.found.length) out.push(say(state, 'crewAsked', { names: joinNames(lang, ev.found.map((n) => nameVar(n.name, n.nameDeva))) }));
      if (ev.missing.length) out.push(say(state, 'crewMissing', { names: joinNames(lang, ev.missing.map((n) => nameVar(n))) }));
      // An aside after "likh liya": "phir se" still repeats the save.
      return out.length ? { state, effects: [...out, LISTEN], retry: true } : { state, effects: [] };
    }
    case 'WITNESS_RESULT': {
      if (!listening(state)) return { state, effects: [] };
      const name: Bilingual = { roman: ev.name, deva: ev.nameDeva ?? devaName(ev.name) };
      if (!ev.ok) return reply(state, [say(state, 'witnessUnknown', { name })]);
      return reply(state, [say(state, 'witnessAsked', { name, date: lower(dateVar(state, ev.date)) })]);
    }
    case 'CORROBORATED': {
      if (ev.count <= 0 || state.mode === 'IDLE' || state.mode === 'ENDED' || isPinMode(state)) return { state, effects: [] };
      // retry: an aside, so "phir se boliye" still repeats the save confirmation.
      return { state, effects: [say(state, 'corroborated', { count: countWord(ev.count, replyLang(state.lang)) }), LISTEN], retry: true };
    }
    case 'PIN_REJECTED': {
      if (state.mode !== 'CHECKING_PIN') return { state, effects: [] };
      if (ev.lockedOut) {
        return { state: { ...state, mode: 'ENDED' }, effects: [say(state, 'pinLocked'), { type: 'endSession' }] };
      }
      const s: DialogState = { ...state, mode: 'ASK_PIN' };
      return { state: s, effects: [say(s, 'pinWrong'), LISTEN], retry: true };
    }
    case 'HANGUP':
      return hangup(state, ev.now, 'draftKept');
  }
}

function start(ev: Extract<DialogEvent, { type: 'START' }>): Step {
  const base: DialogState = {
    ...initialState(),
    phone: ev.phone,
    today: ev.today,
    lang: ev.lang ?? ev.worker?.lang ?? 'hi',
    worker: ev.worker,
    contractors: ev.contractors,
    entries: ev.entries,
    minWage: ev.minWage,
    ...(ev.minWages ? { minWages: ev.minWages } : {}),
    paydays: ev.paydays,
    ...(ev.household?.length ? { household: ev.household } : {}),
  };
  if (!ev.worker) return { state: { ...base, mode: 'ONBOARDING' }, effects: [say(base, 'askName'), LISTEN] };
  if (ev.locked) {
    return { state: { ...base, mode: 'ASK_PIN' }, effects: [say(base, 'askPin', { name: workerName(ev.worker) }), LISTEN] };
  }
  return welcome(base, ev.drafts, ev.asks);
}

/** An answer that arrives from the server is only spoken if the call is still going. */
function listening(state: DialogState): boolean {
  return state.mode !== 'IDLE' && state.mode !== 'ENDED' && !isPinMode(state);
}

function workerName(w: Worker): Bilingual {
  return { roman: w.name, deva: w.nameDeva ?? devaName(w.name) };
}

/** Greeting, overdue reminders, then unconfirmed drafts from the last call, or a promise that fell due. */
function welcome(base: DialogState, draftEntries: Entry[], serverAsks: CallAsk[] = []): Step {
  const worker = base.worker;
  if (!worker) return { state: { ...base, mode: 'AWAIT_COMMAND' }, effects: [LISTEN] };
  const name = workerName(worker);
  const lang = replyLang(base.lang);
  // Escalation: the most overdue contractor's next step, if not offered yet.
  const esc = escalationDue(base.entries, base.contractors, base.today, worker.escalated);
  // An advance that never shrinks: ask once a month, at the start of a call.
  const pg = peshgiDue(base.entries, worker.peshgiAsked, base.today);
  const peshgi: PendingAsk[] = pg && byId(base, pg.contractorId) ? [{ kind: 'peshgi', signal: pg }] : [];
  // "Mistri hain ya helper?": asked last, once a month until answered, once a few days are saved.
  const skillDue = !worker.skill && workCount(base) >= GUIDED_UNTIL && (!worker.skillAsked || worker.skillAsked <= addDays(base.today, -30));
  // The advance question comes first: it is about the worker's freedom, not only money.
  const asks: PendingAsk[] = [...peshgi, ...(esc ? [{ kind: 'escalate' as const, ...esc }] : []), ...serverAsks, ...(skillDue ? [{ kind: 'skill' as const }] : [])];
  // Payday tomorrow or today, for a contractor who owes: the most useful reminder there is.
  const paydayNudges = base.contractors.flatMap((c) => {
    const p = base.paydays?.[c.id];
    const owed = balanceFor(base.entries, c.id).balance;
    const soon = p && owed > 0 ? paydaySoon(p, base.today) : undefined;
    if (!p || soon === undefined) return [];
    const vars: ReplyVars = { weekday: weekdayWord(lang, p.weekday), contractor: savedContractorVar(c), total: formatINR(owed) };
    return [{ id: c.id, effect: say(base, soon === 0 ? 'paydayToday' : 'paydayTomorrow', vars) }];
  });
  const overdueNudges = overdue(base.entries, base.contractors, base.today)
    .filter((o) => o.contractorId !== esc?.contractorId && !paydayNudges.some((n) => n.id === o.contractorId))
    .flatMap((o) => {
      const c = byId(base, o.contractorId);
      return c ? [say(base, 'nudgeOverdue', { contractor: savedContractorVar(c), total: formatINR(o.balance), days: countWord(o.days, lang) })] : [];
    });
  const hearing = hearingNudge(base.entries, base.today);
  const hearingC = hearing ? byId(base, hearing.contractorId) : undefined;
  const hearingSay: Effect[] =
    hearing && hearingC
      ? [
          say(base, hearing.when === 'today' ? 'hearingToday' : hearing.when === 'tomorrow' ? 'hearingTomorrow' : 'hearingPassed', {
            contractor: savedContractorVar(hearingC),
            date: onDate(lower(dateVar(base, hearing.date)), lang),
          }),
        ]
      : [];
  const nudges = [...hearingSay, ...paydayNudges.map((n) => n.effect), ...overdueNudges].slice(0, 2);
  // A festival wish right after the greeting: just a wish.
  const fest = festivalOn(base.today);
  const wish: Effect[] = fest ? [say(base, 'festival', { wish: fest.wish[lang] })] : [];
  const drafts = draftEntries.map((e) => entryToDraft(base, e));
  if (drafts.length) {
    const [first, ...rest] = drafts;
    return advance({ ...base, draft: first, queuedDrafts: rest }, [say(base, 'greetWithDraft', { name }), ...wish, ...nudges]);
  }
  const greet = say(base, 'greet', { name });
  const promise = duePromises(base.entries, base.today).find((p) => byId(base, p.contractorId));
  if (promise) {
    const c = byId(base, promise.contractorId) as Contractor;
    const vars: ReplyVars = { contractor: savedContractorVar(c), due: dueVar(base, promise.dueDate ?? base.today) };
    const q = promise.amount !== undefined ? say(base, 'promiseDue', { ...vars, amount: formatINR(promise.amount) }) : say(base, 'promiseDueNoAmount', vars);
    return { state: { ...base, mode: 'CONFIRM_PROMISE', promiseId: promise.id }, effects: [greet, ...wish, ...nudges, q, LISTEN] };
  }
  if (asks.length) return { state: { ...base, mode: 'CONFIRM_ASK', asks }, effects: [greet, ...wish, ...nudges, askEffect(base, asks[0]), LISTEN] };
  // Most days repeat the last one: offer it, so "haan" and the money received are enough.
  const again = repeatCandidate(base);
  if (again) {
    return { state: { ...base, mode: 'CONFIRM_REPEAT', draft: again }, effects: [say(base, 'greetShort', { name }), ...wish, ...nudges, repeatQuestion(base, again), LISTEN] };
  }
  // New to the app: one question at a time until a few days are saved.
  const days = workCount(base);
  if (days < GUIDED_UNTIL) return guided(base, [say(base, 'greetGuided', { name }), ...wish, ...nudges]);
  const example = days < EXAMPLE_UNTIL ? exampleGreet(base, name) : undefined;
  return { state: { ...base, mode: 'AWAIT_COMMAND' }, effects: [example ?? greet, ...wish, ...nudges, LISTEN] };
}

/** "Helpline pe kya bolun?": the case against the named (or the longest-unpaid) contractor, to say on the call. */
function helplineCase(s: DialogState, p: ParseResult): Step {
  const named = p.match?.status === 'auto' ? byId(s, p.match.id) : undefined;
  const c = named ?? oldestCase(s.entries, s.contractors, s.today);
  const facts = c ? caseFacts(s.entries, c, s.today) : undefined;
  if (!c || !facts || !s.worker) return reply(s, [say(s, 'caseNothing')]);
  const lines = caseLines(facts, { name: workerName(s.worker), contractor: savedContractorVar(c) }, replyLang(s.lang), s.today);
  return reply(s, [say(s, 'caseIntro'), ...lines.map((l) => say(s, l.key, l.vars)), say(s, 'caseNumber'), { type: 'openClaim', contractorId: c.id }]);
}

/** "Main mistri hoon": kept for the worker, and the minimum compared from now on is that level's. */
function setSkill(s: DialogState, skill: Skill): Step {
  if (!s.worker) return failure(s, 'unknown');
  const min = s.minWages?.[skill] ?? s.minWage ?? DEFAULT_MIN_WAGE.daily;
  const next: DialogState = { ...s, worker: { ...s.worker, skill }, minWage: min, minWageWarned: false };
  return reply(next, [{ type: 'setSkill', skill }, say(next, 'skillSaved', { skill: skillWord(skill, replyLang(s.lang)), min: formatINR(min) })]);
}

/** "Ramesh ki site Lodha builder ki hai": for the named contractor, or the one last worked for. */
function builderAsk(s: DialogState, p: ParseResult): Step {
  const builder = p.fields.builder;
  if (!builder) return failure(s, 'unknown');
  const named = p.match?.status === 'auto' ? byId(s, p.match.id) : undefined;
  const last = lastWork(s);
  const c = named ?? (last ? byId(s, last.contractorId) : undefined);
  if (!c) return reply(s, [say(s, 'builderWho')]);
  const ask: PendingAsk = { kind: 'builder', contractorId: c.id, builder, ...(p.deva?.builder ? { builderDeva: p.deva.builder } : {}) };
  return { state: { ...s, mode: 'CONFIRM_ASK', asks: [ask] }, effects: [askEffect(s, ask), LISTEN] };
}

/** Days of work saved before the call stops guiding by default. */
export const GUIDED_UNTIL = 3;
/** Below this many saved days, the opening prompt carries an example in the worker's own words. */
export const EXAMPLE_UNTIL = 10;

function workCount(s: DialogState): number {
  return activeEntries(s.entries).filter(isWorkDay).length;
}

function lastWork(s: DialogState): Entry | undefined {
  return activeEntries(s.entries)
    .filter(isWorkDay)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
}

/** A full day's wage from a saved day (not a half day, not piece work), or the pakki baat in force. */
function dayRateOf(s: DialogState, e: Entry): number | undefined {
  const pact = agreementFor(s.entries, e.contractorId, s.today);
  if (pact?.rate) return pact.rate;
  const rate = !e.half && e.pieceQty === undefined ? e.agreed - (e.overtime ?? 0) : 0;
  return rate > 0 ? rate : undefined;
}

/** Guided: an empty day of work, asked one question at a time. Any whole sentence still works. */
function guided(state: DialogState, pre: Effect[]): Step {
  const draft: Draft = { kind: 'work', date: state.today, transcript: '', auto: true };
  return advance({ ...state, failCount: 0, slotMode: true, draft }, pre);
}

/** The last day of work (in the last 3 days, none yet today), offered again as today's. */
export function repeatCandidate(s: DialogState): Draft | undefined {
  const work = activeEntries(s.entries).filter(isWorkDay);
  if (work.some((e) => e.date === s.today)) return undefined;
  const last = lastWork({ ...s, entries: work.filter((e) => e.date < s.today && e.date >= addDays(s.today, -3)) });
  const c = last ? byId(s, last.contractorId) : undefined;
  if (!last || !c) return undefined;
  const d: Draft = {
    kind: 'work', date: s.today, transcript: '', auto: true,
    contractor: c.name, contractorId: c.id, contractorDeva: devaName(c.name, c.aliases), contractorStatus: 'resolved',
  };
  if (last.site) d.site = last.site;
  // On a running theka there is no day wage to offer.
  const rate = openTheka(s.entries, c.id, s.today) ? undefined : dayRateOf(s, last);
  if (rate !== undefined) d.agreed = rate;
  return d;
}

function repeatQuestion(s: DialogState, d: Draft): Effect {
  const c = byId(s, d.contractorId);
  const contractor = c ? savedContractorVar(c) : contractorVar(s, d);
  const place = sitePlace(d.site ? placeVar(d.site, d.siteDeva) : undefined, replyLang(s.lang));
  return d.agreed !== undefined ? say(s, 'repeatQ', { contractor, place, agreed: formatNum(d.agreed) }) : say(s, 'repeatQNoRate', { contractor, place });
}

/** "Aaj ka hisaab ek saath boliye, jaise: Ramesh ke yahan kaam kiya, 650 tay, 200 mile." */
function exampleGreet(s: DialogState, name: Bilingual): Effect | undefined {
  const last = lastWork(s);
  const c = last ? byId(s, last.contractorId) : undefined;
  const rate = last ? dayRateOf(s, last) : undefined;
  if (!c || rate === undefined) return undefined;
  return say(s, 'greetExample', { name, contractor: savedContractorVar(c), agreed: formatNum(rate) });
}

/** The answer to "Aaj bhi Ramesh ke yahan, 650 tay?". */
function repeatAnswer(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const d = state.draft;
  if (!d) return command({ ...state, mode: 'AWAIT_COMMAND' }, p, text, now);
  const taken = (extra: Partial<Draft>): Step => {
    const next: Draft = { ...d, ...extra, transcript: text };
    delete next.auto;
    return advance(ok({ ...state, draft: next }));
  };
  if (p.intent === 'CONFIRM_YES') return taken({});
  if (p.intent === 'CONFIRM_NO') return guided(ok({ ...state, draft: null }), [say(state, 'repeatNo')]);
  // "haan, 200 mile" / "700 tay tha": the same contractor and site, with what was said
  const sameDay = (p.intent === 'LOG_WORK' || p.intent === 'LOG_PAYMENT') && !p.fields.contractor && !p.fields.dateSaid;
  if (sameDay && (p.fields.paid !== undefined || p.fields.agreed !== undefined)) {
    const extra: Partial<Draft> = {};
    if (p.intent === 'LOG_WORK' && p.fields.agreed !== undefined) extra.agreed = p.fields.agreed;
    if (p.fields.paid !== undefined) extra.paid = p.fields.paid;
    return taken(extra);
  }
  if (p.intent === 'UNKNOWN') return failure(state, 'unknown');
  // Anything else is its own sentence: another contractor, "kaam nahi mila", a question.
  return command({ ...state, mode: 'AWAIT_COMMAND', draft: null }, p, text, now);
}

function nameVar(roman: string, deva?: string): Bilingual {
  return { roman, deva: deva ?? devaName(roman) };
}

function askEffect(state: DialogState, ask: PendingAsk): Effect {
  const lang = replyLang(state.lang);
  switch (ask.kind) {
    case 'witness': {
      const vars: ReplyVars = { from: nameVar(ask.fromName, ask.fromNameDeva), date: lower(dateVar(state, ask.date)), contractor: nameVar(ask.contractor) };
      return ask.site ? say(state, 'witnessQ', { ...vars, site: placeVar(ask.site) }) : say(state, 'witnessQNoSite', vars);
    }
    case 'crew': {
      const vars: ReplyVars = { from: nameVar(ask.fromName, ask.fromNameDeva), date: lower(dateVar(state, ask.date)), contractor: nameVar(ask.contractor), agreed: formatNum(ask.agreed) };
      return ask.site ? say(state, 'crewQ', { ...vars, site: placeVar(ask.site) }) : say(state, 'crewQNoSite', vars);
    }
    case 'collective':
      return say(state, 'collectiveQ', { contractor: nameVar(ask.contractor), count: countWord(ask.count, lang), needed: countWord(ask.needed, lang) });
    case 'escalate': {
      const c = byId(state, ask.contractorId);
      const vars: ReplyVars = { contractor: c ? savedContractorVar(c) : nameVar(''), total: formatINR(ask.owed), days: ask.days };
      return say(state, ask.stage === 30 ? 'escalate30' : 'escalate15', vars);
    }
    case 'complaint':
      return say(state, 'confirmYesNo');
    case 'skill':
      return say(state, 'skillQ');
    case 'builder': {
      const c = byId(state, ask.contractorId);
      return say(state, 'builderQ', { contractor: c ? savedContractorVar(c) : nameVar(''), builder: nameVar(ask.builder, ask.builderDeva) });
    }
    case 'peshgi': {
      const c = byId(state, ask.signal.contractorId);
      const g = ask.signal;
      const contractor = c ? savedContractorVar(c) : nameVar('');
      if (g.kind === 'overcut') return say(state, 'peshgiOvercut', { contractor, advance: formatINR(g.advanced), cut: formatINR(g.cut), extra: formatINR(g.cut - g.advanced) });
      return say(state, 'peshgiStuck', {
        contractor,
        since: onDate(lower(dateVar(state, g.since)), lang),
        advance: formatINR(g.advance),
        debt: formatINR(g.debt),
        days: countWord(g.days, lang),
      });
    }
  }
}

/** Yes/no to the question at the head of the queue; anything else drops the queue (asked again next call). */
function askAnswer(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const [ask, ...rest] = state.asks ?? [];
  const s: DialogState = { ...ok(state), mode: 'AWAIT_COMMAND', asks: undefined };
  if (!ask) return command(s, p, text, now);
  const yes = p.intent === 'CONFIRM_YES';
  // "Mistri hain ya helper?" answered with the trade: kept, and the call carries on as after a yes/no.
  if (ask.kind === 'skill' && p.intent === 'SET_SKILL') {
    const kept = setSkill(s, p.fields.skill ?? 'unskilled');
    return afterAsks(kept.state, kept.effects.filter((e) => e.type !== 'listen'), ask, rest);
  }
  if (!yes && p.intent !== 'CONFIRM_NO') return command(s, p, text, now);
  const lang = replyLang(s.lang);
  let next = s;
  const effects: Effect[] = [];
  switch (ask.kind) {
    case 'witness': {
      const from = nameVar(ask.fromName, ask.fromNameDeva);
      effects.push({ type: 'answerWitness', id: ask.id, yes }, say(s, yes ? 'witnessYes' : 'witnessNo', { from }));
      break;
    }
    case 'crew': {
      effects.push({ type: 'answerCrew', id: ask.id, yes });
      if (!yes) {
        effects.push(say(s, 'crewNo'));
        break;
      }
      // Into this worker's own diary: their own contractor, read back, and saved only on their "haan".
      let d: Draft = { kind: 'work', date: ask.date, agreed: ask.agreed, transcript: `${ask.fromName} · ${text}` };
      if (ask.site) d.site = ask.site;
      d = setContractor(s, d, ask.contractor, undefined);
      const already = d.contractorId && activeEntries(s.entries).some((e) => e.kind === 'work' && e.date === ask.date && e.contractorId === d.contractorId);
      if (already) {
        effects.push(say(s, 'crewAlready'));
        break;
      }
      return advance({ ...next, draft: d }, effects);
    }
    case 'collective':
      effects.push({ type: 'pledge', key: ask.key, yes }, yes ? say(s, 'collectiveYes', { needed: countWord(ask.needed, lang) }) : say(s, 'collectiveNo'));
      break;
    case 'peshgi': {
      const id = ask.signal.contractorId;
      effects.push({ type: 'peshgiAsked', contractorId: id });
      if (!yes) effects.push(say(s, 'peshgiNo'));
      else effects.push({ type: 'openClaim', contractorId: id }, say(s, ask.signal.kind === 'overcut' ? 'peshgiOvercutYes' : 'peshgiBonded'));
      break;
    }
    case 'complaint': {
      const c = byId(s, ask.contractorId);
      if (yes && c) effects.push({ type: 'openComplaint', contractorId: c.id }, say(s, 'complaintMade', { contractor: savedContractorVar(c) }));
      else effects.push(say(s, 'reconcileKept'));
      break;
    }
    case 'skill':
      // "haan"/"nahi" to "mistri hain ya helper?" doesn't say which: ask again in a month.
      effects.push({ type: 'skillAsked', date: s.today }, say(s, 'skillLater'));
      if (s.worker) next = { ...s, worker: { ...s.worker, skillAsked: s.today } };
      break;
    case 'builder': {
      if (!yes) {
        effects.push(say(s, 'builderNo'));
        break;
      }
      const { contractorId, builder, builderDeva } = ask;
      effects.push({ type: 'setBuilder', contractorId, builder, ...(builderDeva ? { builderDeva } : {}) }, say(s, 'builderSaved'));
      next = { ...s, contractors: s.contractors.map((c) => (c.id === contractorId ? { ...c, builder, ...(builderDeva ? { builderDeva } : {}) } : c)) };
      break;
    }
    case 'escalate': {
      const c = byId(s, ask.contractorId);
      effects.push({ type: 'escalate', contractorId: ask.contractorId, stage: ask.stage });
      if (s.worker) next = { ...s, worker: { ...s.worker, escalated: { ...(s.worker.escalated ?? {}), [ask.contractorId]: ask.stage } } };
      if (!yes) effects.push(say(s, 'escalateLater'));
      else if (ask.stage === 30) effects.push({ type: 'openClaim', contractorId: ask.contractorId }, say(s, 'claimMade'));
      else effects.push({ type: 'openComplaint', contractorId: ask.contractorId }, say(s, 'complaintMade', { contractor: c ? savedContractorVar(c) : nameVar('') }));
      break;
    }
  }
  return afterAsks(next, effects, ask, rest);
}

/** The next question in the queue; or, after the start-of-call questions, today's day offered from the last. */
function afterAsks(next: DialogState, effects: Effect[], ask: PendingAsk, rest: PendingAsk[]): Step {
  if (rest.length) return { state: { ...next, mode: 'CONFIRM_ASK', asks: rest }, effects: [...effects, askEffect(next, rest[0]), LISTEN] };
  const again = START_ASKS.has(ask.kind) ? repeatCandidate(next) : undefined;
  if (again) return { state: { ...next, mode: 'CONFIRM_REPEAT', draft: again }, effects: [...effects, repeatQuestion(next, again), LISTEN] };
  return { state: { ...next, mode: 'AWAIT_COMMAND', asks: undefined }, effects: [...effects, LISTEN] };
}

function hangup(state: DialogState, now: string, key: ReplyKey): Step {
  const effects: Effect[] = [];
  if (state.draft && !state.draft.auto) {
    effects.push({ type: 'saveDraft', draft: draftToEntry(state, state.draft, now) });
    if (key === 'draftKept') effects.push(say(state, 'draftKept'));
  }
  for (const d of state.queuedDrafts) effects.push({ type: 'saveDraft', draft: draftToEntry(state, d, now) });
  if (key !== 'draftKept') effects.push(say(state, key));
  effects.push({ type: 'endSession' });
  return {
    state: { ...state, mode: 'ENDED', draft: null, queuedDrafts: [], undoIds: undefined, pendingPin: undefined, promiseId: undefined, fix: undefined, asks: undefined },
    effects,
  };
}

function silence(state: DialogState, seconds: number, now: string): Step {
  if (state.mode === 'IDLE' || state.mode === 'ENDED') return { state, effects: [] };
  if (seconds >= SILENCE_END_S) {
    // Being guided and still quiet: the question once more before hanging up.
    if (state.mode === 'ASK_FIELD' && state.slotMode && !state.silenceRetried) {
      return { state: { ...state, silenceRetried: true }, effects: [...reprompt(state), LISTEN], retry: true };
    }
    return hangup(state, now, 'silenceEnd');
  }
  // Nothing said to the opening prompt: ask one thing at a time instead of waiting.
  if (state.mode === 'AWAIT_COMMAND' && !state.slotMode && opening(state)) return guided(state, [say(state, 'slotIntro')]);
  // A question is waiting: ask it again rather than "main sun rahi hoon".
  if (state.mode === 'ASK_FIELD' || state.mode === 'CONFIRM_REPEAT') return { state, effects: [...reprompt(state), LISTEN], retry: true };
  return { state, effects: [say(state, 'silenceNudge'), LISTEN], retry: true };
}

/** The start of a call: nothing understood yet, no entry under way. */
function opening(state: DialogState): boolean {
  return state.mode === 'AWAIT_COMMAND' && !state.draft && !state.understood && !!state.worker;
}

/** What to say again in the current mode after a failure. */
function reprompt(state: DialogState): Effect[] {
  const d = state.draft;
  switch (state.mode) {
    case 'ONBOARDING': return [say(state, 'askNameAgain')];
    case 'ASK_FIELD': return d && state.askField ? [fieldQuestion(state, d, state.askField)] : [];
    case 'CONFIRMING':
    case 'CONFIRM_CONTRACTOR':
    case 'CONFIRM_SANITY':
    case 'CONFIRM_UNDO':
    case 'CONFIRM_PROMISE':
    case 'CONFIRM_FIX':
    case 'CONFIRM_ASK':
    case 'CONFIRM_HOUSEHOLD': return [say(state, 'confirmYesNo')];
    case 'CONFIRM_REPEAT': return d ? [repeatQuestion(state, d)] : [];
    case 'ASK_WHAT_WRONG': return [say(state, 'askWhatWrong')];
    case 'ASK_PIN':
    case 'NEW_PIN':
    case 'NEW_PIN_CONFIRM': return [say(state, 'pinBadFormat')];
    default: return [];
  }
}

function failure(state: DialogState, kind: 'noise' | 'unknown'): Step {
  const failCount = state.failCount + 1;
  const s: DialogState = { ...state, failCount };
  const yesNoOnly =
    state.mode === 'CONFIRM_UNDO' || state.mode === 'CONFIRM_FIX' || state.mode === 'CONFIRM_PROMISE' || state.mode === 'CONFIRM_ASK' ||
    state.mode === 'CONFIRM_HOUSEHOLD' || state.mode === 'CONFIRM_REPEAT';
  const canSlot = state.mode !== 'ONBOARDING' && !yesNoOnly && !isPinMode(state) && !state.slotMode;
  // The first thing said in the call wasn't understood: don't make them try again, ask one thing at a time.
  if (canSlot && opening(state)) return guided(s, [say(s, 'slotIntro')]);
  if (failCount >= 2 && canSlot) {
    const draft = state.draft ?? { kind: 'work' as const, date: state.today, transcript: '' };
    return advance({ ...s, failCount: 0, slotMode: true, draft }, [say(s, 'slotIntro')]);
  }
  if (kind === 'noise') return { state: s, effects: [say(s, 'noise'), ...reprompt(s), LISTEN], retry: true };
  if (state.mode === 'AWAIT_COMMAND') return { state: s, effects: [say(s, 'help'), LISTEN], retry: true };
  return { state: s, effects: [...reprompt(s), LISTEN], retry: true };
}

/** "Haq ki baat, chai ke saath": the next line. */
function chaiEffect(s: DialogState): Effect {
  return say(s, 'chaiLine', { line: chaiLine(replyLang(s.lang), s.today, s.chaiCount ?? 0) });
}

const DRAFT_MODES: Mode[] = ['ASK_FIELD', 'CONFIRM_CONTRACTOR', 'CONFIRM_SANITY', 'CONFIRMING', 'ASK_WHAT_WRONG'];

/** "Marathi mein bolo" works anywhere except during a PIN: switch, then carry on in the new language. */
function switchLang(state: DialogState, lang: Lang): Step {
  const s: DialogState = { ...ok(state), lang };
  const pre: Effect[] = [{ type: 'setLang', lang }, say(s, 'langSwitched')];
  if (s.draft && DRAFT_MODES.includes(s.mode)) return advance(s, pre);
  return { state: { ...s, mode: 'AWAIT_COMMAND', undoIds: undefined, promiseId: undefined, fix: undefined, asks: undefined }, effects: [...pre, LISTEN] };
}

function utterance(state: DialogState, rawText: string, confidence: number | undefined, given: ParseResult | undefined, now: string): Step {
  if (state.mode === 'IDLE' || state.mode === 'ENDED') return { state, effects: [] };
  const text = rawText.trim();
  // Chrome sometimes reports 0 for a perfectly good result (TRD §8).
  const conf = confidence === undefined || confidence === 0 ? 0.7 : confidence;
  if (!text || conf < MIN_ASR_CONFIDENCE) return failure(state, 'noise');

  const p = given ?? parse(text, parseContext(state));
  const s: DialogState = { ...state, lastIntent: p.intent };

  if (s.mode === 'CHECKING_PIN') return { state, effects: [] };
  // Works in every state: say the last thing again.
  if (p.intent === 'REPEAT') {
    if (!s.lastSpoken.length) return { state: s, effects: [say(s, 'help'), LISTEN] };
    return { state: s, effects: [...s.lastSpoken, LISTEN] };
  }
  if (p.intent === 'SET_LANG' && p.fields.lang && !isPinMode(s) && s.mode !== 'ONBOARDING' && s.mode !== 'CONFIRM_HOUSEHOLD') return switchLang(s, p.fields.lang);
  // "Main Sunita bol rahi hoon": someone else picked up the phone (not mid-entry, not during sign-up).
  if (p.intent === 'SWITCH_PERSON' && s.mode !== 'ONBOARDING' && s.mode !== 'CONFIRM_HOUSEHOLD' && (!s.draft || s.draft.auto)) {
    const who = switchPerson({ ...s, draft: null }, p);
    if (who) return who;
    if (isPinMode(s)) return failure(s, 'unknown');
  }
  // "Chai break" in the middle of something: the line, then the question that was waiting.
  const busy = (DRAFT_MODES.includes(s.mode) && !!s.draft && !s.draft.auto) || s.mode === 'CONFIRM_UNDO' || s.mode === 'CONFIRM_FIX' || s.mode === 'CONFIRM_PROMISE';
  if (p.intent === 'CHAI_BREAK' && busy) {
    const said = chaiEffect(s);
    const next = { ...s, chaiCount: (s.chaiCount ?? 0) + 1 };
    return DRAFT_MODES.includes(s.mode) ? advance(ok(next), [said]) : { state: ok(next), effects: [said, ...reprompt(next), LISTEN] };
  }
  // "hatao" while an entry is still being confirmed: drop that draft. (The call's own offer or
  // guided question isn't the worker's entry: there, "pichhli entry hatao" undoes the last saved one.)
  if (p.intent === 'UNDO' && s.draft && !s.draft.auto && s.mode !== 'AWAIT_COMMAND') return discardDraft(s);

  switch (s.mode) {
    case 'ONBOARDING': return onboarding(s, p, now);
    case 'AWAIT_COMMAND': return command(s, p, text, now);
    case 'ASK_FIELD': return slotAnswer(s, p, text, now);
    case 'CONFIRM_CONTRACTOR': return confirmContractor(s, p);
    case 'CONFIRM_SANITY':
    case 'CONFIRMING': return confirming(s, p, text, now);
    case 'ASK_WHAT_WRONG': return whatWrong(s, p);
    case 'CONFIRM_UNDO': return confirmUndo(s, p, text, now);
    case 'CONFIRM_PROMISE': return promiseAnswer(s, p, text, now);
    case 'CONFIRM_FIX': return confirmFix(s, p, text, now);
    case 'CONFIRM_ASK': return askAnswer(s, p, text, now);
    case 'CONFIRM_REPEAT': return repeatAnswer(s, p, text, now);
    case 'CONFIRM_HOUSEHOLD': return householdAnswer(s, p);
    case 'ASK_PIN':
    case 'NEW_PIN':
    case 'NEW_PIN_CONFIRM': return pinAnswer(s, p);
    default: return { state, effects: [] }; // CHECKING_PIN: wait for the server
  }
}

function ok(state: DialogState): DialogState {
  return { ...state, failCount: 0, understood: true };
}

function onboarding(state: DialogState, p: ParseResult, now: string): Step {
  const name = p.fields.name;
  if (!name) return failure(state, 'unknown');
  const deva = p.deva?.name ?? devaName(name);
  const worker: Worker = { id: `w_${state.phone.replace(/\D/g, '') || stamp(now)}`, phone: state.phone, name, nameDeva: deva, lang: state.lang, createdAt: now };
  const s: DialogState = { ...state, failCount: 0, worker, mode: 'AWAIT_COMMAND' };
  return guided(s, [{ type: 'createWorker', worker }, say(s, 'nameSaved', { name: { roman: name, deva } })]);
}

/** The person named, matched against everyone on this phone. Undefined: not an introduction after all. */
function switchPerson(state: DialogState, p: ParseResult): Step | undefined {
  const name = p.fields.name;
  const me = state.worker;
  if (!name || !me) return undefined;
  const deva = p.deva?.name;
  const here = normalizePhone(state.phone);
  const members: HouseholdMember[] = state.household?.length ? state.household : [{ key: here, name: me.name, ...(me.nameDeva ? { nameDeva: me.nameDeva } : {}) }];
  const hit = members.find((m) => nameSimilarity(m.name, name) >= 0.85 || (!!deva && m.nameDeva === deva));
  const owner = workerName(me);
  const locked = state.mode === 'ASK_PIN';
  if (hit && hit.key === here) {
    // Already their diary: carry on (still asking for the PIN if it is locked).
    if (locked) return { state: ok(state), effects: [say(state, 'askPin', { name: owner }), LISTEN] };
    return reply(ok(state), [say(state, 'personSame', { name: owner })]);
  }
  if (hit) {
    const s: DialogState = { ...ok(state), mode: 'ENDED', asks: undefined, promiseId: undefined };
    return { state: s, effects: [say(s, 'personSwitch', { name: nameVar(hit.name, hit.nameDeva) }), { type: 'switchWorker', phone: hit.key }] };
  }
  // A new person: only from a clear introduction ("bol rahi hoon"), never from "main theek hoon".
  if (!p.fields.introStrong) return undefined;
  if (members.length >= MAX_HOUSEHOLD) {
    const full = say(state, 'householdFull');
    return locked ? { state: ok(state), effects: [full, say(state, 'askPin', { name: owner }), LISTEN] } : reply(ok(state), [full]);
  }
  const s: DialogState = { ...ok(state), mode: 'CONFIRM_HOUSEHOLD', newPerson: { name, ...(deva ? { deva } : {}), ...(locked ? { resume: 'pin' as const } : {}) } };
  return { state: s, effects: [say(s, 'householdNew', { name: nameVar(name, deva), owner }), LISTEN] };
}

/** "Sunita ji ki alag diary banaun?" Anything but yes or no is asked again, never run as a command. */
function householdAnswer(state: DialogState, p: ParseResult): Step {
  const np = state.newPerson;
  const back: DialogState = { ...ok(state), newPerson: undefined, mode: np?.resume === 'pin' ? 'ASK_PIN' : 'AWAIT_COMMAND' };
  const owner = state.worker ? workerName(state.worker) : nameVar('');
  if (!np) return { state: back, effects: [LISTEN] };
  if (p.intent === 'CONFIRM_YES') {
    return {
      state: { ...back, mode: 'ENDED' },
      effects: [say(state, 'householdMade', { name: nameVar(np.name, np.deva) }), { type: 'createHousehold', name: np.name, ...(np.deva ? { nameDeva: np.deva } : {}) }],
    };
  }
  if (p.intent === 'CONFIRM_NO') {
    if (np.resume === 'pin') return { state: back, effects: [say(state, 'askPin', { name: owner }), LISTEN] };
    return { state: back, effects: [say(state, 'householdKept', { owner }), LISTEN] };
  }
  return failure(state, 'unknown');
}

function resolveAsked(state: DialogState, p: ParseResult): Contractor | undefined | 'unknown' {
  if (!p.fields.contractor) return undefined;
  if (p.match?.id && p.match.status !== 'new') return byId(state, p.match.id);
  return 'unknown';
}

function unknownContractor(state: DialogState, p: ParseResult): Effect {
  const name = p.fields.contractor ?? '';
  return say(state, 'unknownContractor', { contractor: { roman: name, deva: p.deva?.contractor ?? devaName(name) } });
}

function reply(state: DialogState, effects: Effect[]): Step {
  return { state, effects: [...effects, LISTEN] };
}

function command(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const s = ok(state);
  switch (p.intent) {
    case 'LOG_WORK':
    case 'LOG_PAYMENT':
    case 'PROMISE':
    case 'DEDUCTION':
    case 'INCIDENT':
    case 'AGREEMENT':
    case 'THEKA_START':
      return advance({ ...s, draft: draftFromParse(s, p, text) });
    case 'THEKA_DONE':
      return thekaFinished(s, p, text);
    case 'THEKA_STATUS':
      return thekaStatus(s, p);
    case 'NO_WORK':
      return noWork(s, p, text, now);
    case 'ASK_BALANCE':
      return reply(s, balanceReply(s, p));
    case 'SUMMARY':
      return reply(s, summaryReply(s, p));
    case 'ASK_WHERE':
      return reply(s, whereReply(s, p));
    case 'ASK_LAST_PAYMENT':
      return reply(s, lastPaymentReply(s, p));
    case 'READ_ENTRIES':
      return reply(s, readEntries(s, p));
    case 'HELP':
      return reply(s, [say(s, 'helpFull')]);
    case 'CHECK_CONTRACTOR': {
      // Answered by the server (it needs co-workers' records); see CONTRACTOR_REPORT.
      const name = p.fields.contractor;
      if (!name) return reply(s, [say(s, 'checkWho')]);
      return { state: s, effects: [{ type: 'checkContractor', name }] };
    }
    case 'ASK_RATE':
      return { state: s, effects: [p.fields.site ? { type: 'askRate', site: p.fields.site } : { type: 'askRate' }] };
    case 'ASK_MIN_WAGE':
      return reply(s, [minWageReply(s)]);
    case 'HOME_NOTE':
      return { state: s, effects: [{ type: 'openHomeNote' }, say(s, 'homeNoteMade'), LISTEN] };
    case 'ADD_WITNESS':
      return addWitness(s, p);
    case 'HOW_TO_ASK':
      return reply(s, askScript(s, p));
    case 'RECONCILE':
      return reconcileReply(s, p);
    case 'COMPLAINT_FILED':
      return complaintNote(s, p, text, now, 'filed');
    case 'COMPLAINT_HEARING':
      return complaintNote(s, p, text, now, 'hearing');
    case 'COMPLAINT_CLOSED':
      return complaintNote(s, p, text, now, 'closed');
    case 'COMPLAINT_STATUS':
      return complaintStatus(s, p);
    case 'GOAL_SET':
      return goalSet(s, p, text, now);
    case 'SAVE':
      return saveMoney(s, p, text, now);
    case 'GOAL_STATUS':
      return goalStatus(s);
    case 'YEAR_REVIEW': {
      const y = yearReview(s.entries, s.contractors, s.today);
      if (!y.days || !y.top) return reply(s, [say(s, 'yearEmpty')]);
      const c = s.contractors.find((x) => x.name === y.top?.name);
      const vars: ReplyVars = { days: y.days, earned: formatINR(y.earned), contractor: c ? savedContractorVar(c) : nameVar(y.top.name), cdays: y.top.days, owed: formatINR(y.owed) };
      return { state: s, effects: [{ type: 'openYear' }, say(s, y.owed > 0 ? 'yearStory' : 'yearStoryPaid', vars), LISTEN] };
    }
    case 'SMS_HELP':
      return { state: s, effects: [{ type: 'openSms' }, say(s, 'smsHow'), LISTEN] };
    case 'CHAI_BREAK':
      return reply({ ...s, chaiCount: (s.chaiCount ?? 0) + 1 }, [chaiEffect(s)]);
    case 'ASK_PAYDAY':
      return reply(s, paydayReply(s, p));
    case 'SCHEMES': {
      const wd = workDays(s.entries, s.contractors, s.today);
      if (wd.eligible) return { state: s, effects: [{ type: 'openStatement' }, say(s, 'schemesEligible', { days: wd.days }), LISTEN] };
      return reply(s, [say(s, 'schemesShort', { days: wd.days, left: wd.left })]);
    }
    case 'UNDO':
      return askUndo(s);
    case 'COMPLAINT':
      return complaint(s, p);
    case 'HELPLINE':
      return helplineCase(s, p);
    case 'SET_BUILDER':
      return builderAsk(s, p);
    case 'SET_SKILL':
      return setSkill(s, p.fields.skill ?? 'unskilled');
    case 'SET_PIN':
      return { state: { ...s, mode: 'NEW_PIN', pendingPin: undefined }, effects: [say(s, 'askNewPin'), LISTEN] };
    case 'WORKDAYS': {
      const asked = resolveAsked(s, p);
      if (asked === 'unknown') return reply(s, [unknownContractor(s, p)]);
      if (asked) {
        const days = new Set(activeEntries(s.entries).filter((e) => isWorkDay(e) && e.contractorId === asked.id).map((e) => e.date)).size;
        return reply(s, [say(s, 'contractorDays', { contractor: savedContractorVar(asked), days })]);
      }
      const wd = workDays(s.entries, s.contractors, s.today);
      if (wd.eligible) return { state: s, effects: [{ type: 'openStatement' }, say(s, 'workDaysEnough', { days: wd.days }), LISTEN] };
      return { state: s, effects: [{ type: 'openStatement' }, say(s, 'workDaysShort', { days: wd.days, left: wd.left }), LISTEN] };
    }
    case 'UNION_SHARE': {
      if (!s.worker?.unionId) return reply(s, [say(s, 'unionNone')]);
      const share = p.fields.share !== false;
      const worker = { ...s.worker, shareWithUnion: share };
      return { state: { ...s, worker }, effects: [{ type: 'setUnionShare', share }, say(s, share ? 'unionShareOn' : 'unionShareOff'), LISTEN] };
    }
    case 'MAKE_RECORD': {
      const c = resolveAsked(s, p);
      if (c && c !== 'unknown') {
        return { state: s, effects: [{ type: 'openRecord', contractorId: c.id }, say(s, 'recordOne', { contractor: savedContractorVar(c) }), LISTEN] };
      }
      return { state: s, effects: [{ type: 'openRecord' }, say(s, 'recordAll'), LISTEN] };
    }
    case 'CORRECTION':
      // No entry is being confirmed, so this is about one already saved.
      if (p.fields.correction) return askFix(s, p);
      return reply(s, [say(s, 'help')]);
    case 'CONFIRM_YES':
    case 'CONFIRM_NO':
      return reply(s, [say(s, 'help')]);
    default:
      return failure(state, 'unknown');
  }
}

function balanceReply(state: DialogState, p: ParseResult): Effect[] {
  if (!state.contractors.length) return [say(state, 'noContractors')];
  const asked = resolveAsked(state, p);
  if (asked === 'unknown') return [unknownContractor(state, p), ...allBalances(state)];
  if (asked) {
    const b = balanceFor(state.entries, asked.id);
    const contractor = savedContractorVar(asked);
    const job = openTheka(state.entries, asked.id);
    if (job) return [...(b.balance > 0 ? [say(state, 'balanceOne', { contractor, total: formatINR(b.balance), days: countWord(b.days, replyLang(state.lang)) })] : []), thekaLine(state, job)];
    if (b.balance < 0) return [say(state, 'balanceAdvance', { contractor, total: formatINR(-b.balance) })];
    if (b.balance === 0) return [say(state, 'balanceOneZero', { contractor })];
    return [say(state, 'balanceOne', { contractor, total: formatINR(b.balance), days: countWord(b.days, replyLang(state.lang)) })];
  }
  return allBalances(state);
}

/** "Ramesh ka theka 20,000 ka hai: 5,000 mil chuke, 15,000 kaam poora hone par." */
function thekaLine(state: DialogState, job: Entry): Effect {
  const t = thekaProgress(state.entries, job);
  return say(state, 'thekaSoFar', {
    contractor: entryContractorVar(state, job), total: formatINR(t.total), got: formatINR(t.got), left: formatINR(Math.max(0, t.left)), days: countWord(t.days, replyLang(state.lang)),
  });
}

/** The theka meant: the named contractor's, or the only one running. */
function thekaMeant(s: DialogState, p: ParseResult): Entry | undefined {
  if (p.fields.contractor) return p.match?.status === 'auto' ? openTheka(s.entries, p.match.id) : undefined;
  return openThekas(s.entries).at(-1);
}

function thekaStatus(s: DialogState, p: ParseResult): Step {
  const job = thekaMeant(s, p);
  return reply(s, [job ? thekaLine(s, job) : say(s, 'thekaNone')]);
}

/** "Theka poora ho gaya": the total becomes owed, once the worker says haan to it. */
function thekaFinished(s: DialogState, p: ParseResult, text: string): Step {
  const job = thekaMeant(s, p);
  const c = job ? byId(s, job.contractorId) : undefined;
  if (!job || !c) return reply(s, [say(s, 'thekaNone')]);
  const d: Draft = {
    kind: 'work', date: p.fields.date ?? s.today, transcript: text, contractor: c.name, contractorId: c.id, contractorStatus: 'resolved',
    contractorDeva: devaName(c.name, c.aliases), agreed: job.lump ?? 0, paid: 0, theka: job.id, thekaDone: true,
  };
  if (job.site) d.site = job.site;
  return advance({ ...s, draft: d });
}

function allBalances(state: DialogState): Effect[] {
  const owed = state.contractors
    .map((c) => ({ c, b: balanceFor(state.entries, c.id).balance }))
    .filter((x) => x.b > 0);
  if (!owed.length) return [say(state, 'balanceNone')];
  const total = owed.reduce((sum, x) => sum + x.b, 0);
  const breakdown: Bilingual = {
    deva: owed.map((x) => `${devaName(x.c.name, x.c.aliases)} ${formatINR(x.b)}`).join(', '),
    roman: owed.map((x) => `${x.c.name} ${formatINR(x.b)}`).join(', '),
  };
  return [say(state, 'balanceAll', { total: formatINR(total), breakdown })];
}

export function periodRange(period: Period, today: string): [string, string] {
  if (period === 'today') return [today, today];
  if (period === 'month') return [`${today.slice(0, 8)}01`, today];
  return [addDays(today, -6), today];
}

/** "Is hafte ka hisaab sunao": days worked, earned, received, still owed. */
function summaryReply(state: DialogState, p: ParseResult): Effect[] {
  const lang = replyLang(state.lang);
  const period = p.fields.period ?? 'week';
  const [from, to] = periodRange(period, state.today);
  const asked = resolveAsked(state, p);
  const c = asked && asked !== 'unknown' ? asked : undefined;
  const sum = summarize(state.entries, from, to, c?.id);
  let label = periodWord(period, lang);
  if (c) label = withContractor(lang, savedContractorVar(c), label);
  const owed = formatINR(sum.owed);
  if (sum.days === 0 && sum.received === 0) return [say(state, 'summaryEmpty', { period: label, owed })];
  return [
    say(state, 'summary', {
      period: label,
      days: countWord(sum.days, lang),
      earned: formatINR(sum.earned),
      received: formatINR(sum.received),
      owed,
    }),
  ];
}

/** "Kal kahan kaam kiya tha?": the day asked about, or the last day worked. */
function whereReply(state: DialogState, p: ParseResult): Effect[] {
  const active = activeEntries(state.entries);
  const work = active.filter(isWorkDay);
  const date = (p.fields.dateSaid ? p.fields.date : undefined) ?? [...work].sort(newestFirst)[0]?.date ?? state.today;
  const vars: ReplyVars = { date: dateVar(state, date) };
  const that = work.filter((e) => e.date === date);
  if (that.length) {
    const ids = [...new Set(that.map((e) => e.contractorId))];
    const names = ids.map((id) => entryContractorVar(state, that.find((e) => e.contractorId === id) as Entry));
    const contractor = joinNames(replyLang(state.lang), names);
    const site = that.find((e) => e.site)?.site;
    if (site) return [say(state, 'whereWorkedSite', { ...vars, contractor, site: placeVar(site) })];
    return [say(state, 'whereWorked', { ...vars, contractor })];
  }
  if (active.some((e) => e.kind === 'nowork' && e.date === date)) return [say(state, 'whereNoWork', vars)];
  return [say(state, 'whereNone', vars)];
}

/** "Suresh ne aakhri baar kab diye?" */
function lastPaymentReply(state: DialogState, p: ParseResult): Effect[] {
  const asked = resolveAsked(state, p);
  if (asked === 'unknown') return [unknownContractor(state, p)];
  const pays = activeEntries(state.entries).filter((e) => e.paid > 0 && (!asked || e.contractorId === asked.id)).sort(newestFirst);
  const last = pays[0];
  if (!last) return [asked ? say(state, 'lastPaymentNone', { contractor: savedContractorVar(asked) }) : say(state, 'lastPaymentNoneAll')];
  // A multi-day save spreads one payment over its days: count it once.
  const paid = pays.filter((e) => e.createdAt === last.createdAt && e.contractorId === last.contractorId).reduce((s, e) => s + e.paid, 0);
  const vars: ReplyVars = { contractor: entryContractorVar(state, last), date: lower(dateVar(state, last.date)), paid: formatINR(paid) };
  return [say(state, asked ? 'lastPayment' : 'lastPaymentAll', vars)];
}

/** "Pichhli paanch entry sunao" / "kal ki entry sunao". */
function readEntries(state: DialogState, p: ParseResult): Effect[] {
  const lang = replyLang(state.lang);
  const day = p.fields.dateSaid ? p.fields.date : undefined;
  const list = activeEntries(state.entries)
    .filter((e) => e.kind !== 'photo' && (!day || e.date === day))
    .sort(newestFirst)
    .slice(0, p.fields.count ?? READ_DEFAULT);
  if (!list.length) return [say(state, 'readEntriesNone')];
  const count = countWord(list.length, lang);
  const intro = day ? say(state, 'readEntriesDay', { date: dateVar(state, day), count }) : say(state, 'readEntriesIntro', { count });
  const stop = lang === 'en' ? '.' : '।';
  const lines = list.map((e): Effect => {
    const { key, vars } = entryLine(state, [e]);
    const t = renderReply(key, vars, lang);
    return { type: 'speak', key, lang, text: { deva: `${t.deva}।`, roman: `${t.roman}${stop === '।' ? '.' : stop}` } };
  });
  return [intro, ...lines];
}

/** "Aaj kaam nahi mila": a plain note, no money, so it is saved without a yes/no (undo still works). */
function noWork(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const date = p.fields.date ?? state.today;
  const vars: ReplyVars = { date: lower(dateVar(state, date)) };
  if (activeEntries(state.entries).some((e) => e.kind === 'nowork' && e.date === date)) return reply(state, [say(state, 'noWorkSaved', vars)]);
  const entry: Entry = {
    id: `n_${stamp(now)}`,
    workerId: state.worker?.id ?? '',
    contractorId: '',
    kind: 'nowork',
    date,
    agreed: 0,
    paid: 0,
    transcript: text,
    confirmed: true,
    createdAt: now,
  };
  return { state: { ...state, entries: [...state.entries, entry] }, effects: [{ type: 'saveEntry', entry }, say(state, 'noWorkSaved', vars), LISTEN] };
}

/** "Mahesh ke saath kaam karun?": what co-workers' sealed records say about a contractor. */
function contractorReply(state: DialogState, r: ContractorReport): Effect[] {
  const lang = replyLang(state.lang);
  const saved = state.contractors.find((c) => c.name === r.name);
  const contractor = saved ? savedContractorVar(saved) : nameVar(r.name);
  if (!r.enough) return [say(state, 'checkUnknown', { contractor })];
  const vars: ReplyVars = {
    contractor,
    workers: countWord(r.workers, lang),
    owedWorkers: countWord(r.owedWorkers, lang),
    owed: formatINR(r.owed),
    days: r.oldestDays,
    extra: checkExtra(lang, r.brokenPromises, r.cuts > 0 ? formatINR(r.cuts) : undefined),
  };
  if (r.owedWorkers === 0) return [say(state, 'checkGood', vars)];
  if (r.oldestDays >= OVERDUE_DAYS || r.brokenPromises > 0) return [say(state, 'checkWarn', vars)];
  return [say(state, 'checkOwed', vars)];
}

/** "Borivali naka pe aaj kya rate chal raha hai?" */
function rateReply(state: DialogState, r: RateReport): Effect[] {
  const lang = replyLang(state.lang);
  const site = r.site ? placeVar(r.site) : undefined;
  if (!r.enough) return [site ? say(state, 'rateNoneAt', { site }) : say(state, 'rateNone')];
  const vars: ReplyVars = { workers: countWord(r.workers, lang), min: formatINR(r.min), max: formatINR(r.max), typical: formatINR(r.typical) };
  const out = [site ? say(state, 'rateAt', { ...vars, site }) : say(state, 'rateAll', vars)];
  if (r.yours !== undefined) {
    out.push(r.yours < r.min ? say(state, 'rateYoursLow', { yours: formatINR(r.yours), typical: formatINR(r.typical) }) : say(state, 'rateYours', { yours: formatINR(r.yours) }));
  }
  return out;
}

/** "Sarkari rate kitna hai?": the minimum, and how far below it this month went. */
function minWageReply(state: DialogState): Effect {
  const min = state.minWage ?? DEFAULT_MIN_WAGE.daily;
  const g = wageGap(state.entries, min, `${state.today.slice(0, 8)}01`, state.today);
  if (!g.days) return say(state, 'minWageOk', { min: formatINR(min) });
  return say(state, 'minWage', { min: formatINR(min), days: g.days, gap: formatINR(g.gap) });
}

/**
 * A bank/UPI credit SMS becomes a payment to confirm, read back and saved only on "haan".
 * The contractor is matched from the sender's name; if not, it is asked.
 */
function smsPayment(state: DialogState, text: string): Step {
  if (!listening(state)) return { state, effects: [] };
  const sms = parseBankSms(text);
  const s = ok(state);
  if (!sms.credit && !sms.amount) return reply(s, [say(s, 'smsNotCredit')]);
  if (!sms.credit) return reply(s, [say(s, 'smsNotCredit')]);
  if (!sms.amount) return reply(s, [say(s, 'smsUnreadable')]);
  if (sms.ref && activeEntries(s.entries).some((e) => e.bankRef === sms.ref)) return reply(s, [say(s, 'smsDuplicate')]);
  const date = sms.date && sms.date <= s.today ? sms.date : s.today;
  let d: Draft = { kind: 'payment', date, paid: sms.amount, transcript: `SMS: ${text.replace(/\s+/g, ' ').slice(0, 200)}`, bank: true };
  if (sms.ref) d.bankRef = sms.ref;
  const c = matchPayer(sms.payer, s.contractors);
  const pre: Effect[] = [];
  if (c) d = setContractor(s, d, c.name, { id: c.id, score: 1, status: 'auto' });
  else {
    const vars: ReplyVars = { amount: formatINR(sms.amount), date: lower(dateVar(s, date)) };
    pre.push(sms.payer ? say(s, 'smsFrom', { ...vars, payer: nameVar(sms.payer) }) : say(s, 'smsFromNoName', vars));
  }
  // Anything being confirmed now waits its turn; nothing is lost.
  const queued = s.draft ? [s.draft, ...s.queuedDrafts] : s.queuedDrafts;
  return advance({ ...s, draft: d, queuedDrafts: queued, asks: undefined, mode: 'AWAIT_COMMAND' }, pre);
}

/** "Diwali ke liye " / "दिवाळीसाठी " / " for Diwali" (empty for a goal without a festival). */
function goalFor(g: GoalProgress, lang: ReplyLang): Bilingual {
  const name = g.goal.label ? FESTIVAL_NAME[g.goal.label]?.[lang] : undefined;
  if (!name) return { deva: '', roman: '' };
  if (lang === 'mr') return { deva: `${name.deva}साठी `, roman: `${name.roman}sathi ` };
  if (lang === 'en') return { deva: name.deva, roman: ` for ${name.roman}` };
  return { deva: `${name.deva} के लिए `, roman: `${name.roman} ke liye ` };
}

/** "Diwali tak " / "दिवाळीपर्यंत " / " by Diwali", or by a date. */
function goalBy(state: DialogState, label: string | undefined, due: string | undefined, lang: ReplyLang): Bilingual {
  const named = label ? FESTIVAL_NAME[label]?.[lang] : undefined;
  const when = named ?? (due ? dueVar(state, due) : undefined);
  if (!when) return { deva: '', roman: '' };
  if (lang === 'mr') return { deva: `${when.deva}पर्यंत `, roman: `${when.roman}paryant ` };
  if (lang === 'en') return { deva: when.deva, roman: ` by ${when.roman}` };
  return { deva: `${when.deva} तक `, roman: `${when.roman} tak ` };
}

/** "Diwali tak 5000 bachane hain": a new goal (it replaces the last one), with how much a day that means. */
function goalSet(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const lang = replyLang(state.lang);
  const amount = p.fields.amount;
  if (!amount || amount <= 0) return reply(state, [say(state, 'goalHow')]);
  const entry: Entry = {
    id: `g_${stamp(now)}`,
    workerId: state.worker?.id ?? '',
    contractorId: '',
    kind: 'goal',
    date: state.today,
    agreed: 0,
    paid: 0,
    transcript: text,
    confirmed: true,
    createdAt: now,
    amount,
    ...(p.fields.dueDate ? { dueDate: p.fields.dueDate } : {}),
    ...(p.fields.label ? { label: p.fields.label } : {}),
  };
  const s: DialogState = { ...ok(state), entries: [...state.entries, entry] };
  const g = goalProgress(s.entries, s.today);
  const out: Effect[] = [say(s, 'goalSet', { target: goalBy(s, entry.label, entry.dueDate, lang), amount: formatINR(amount) })];
  if (g?.reached) out.push(say(s, 'goalReached', { forWhat: goalFor(g, lang), goal: formatINR(g.goal.amount) }));
  else if (g?.perDay && g.daysLeft) out.push(say(s, 'goalPace', { days: countWord(g.daysLeft, lang), perDay: formatINR(g.perDay) }));
  out.push(say(s, 'goalTip'));
  return { state: s, effects: [{ type: 'saveEntry', entry }, ...out, LISTEN] };
}

/** "aaj 200 bachaye" / "gullak se 500 nikale": the gullak, saved at once (undo with "hatao"). */
function saveMoney(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const lang = replyLang(state.lang);
  const amount = p.fields.amount;
  if (!amount || amount <= 0) return reply(state, [say(state, 'goalHow')]);
  const before = Math.max(0, savedTotal(state.entries));
  const out = !!p.fields.withdraw;
  if (out && amount > before) return reply(state, [say(state, 'savingTooMuch', { saved: formatINR(before) })]);
  const entry: Entry = {
    id: `s_${stamp(now)}`,
    workerId: state.worker?.id ?? '',
    contractorId: '',
    kind: 'saving',
    date: state.today,
    agreed: 0,
    paid: 0,
    transcript: text,
    confirmed: true,
    createdAt: now,
    amount,
    ...(out ? { withdraw: true } : {}),
  };
  const s: DialogState = { ...ok(state), entries: [...state.entries, entry] };
  const saved = formatINR(Math.max(0, savedTotal(s.entries)));
  const said: Effect[] = [say(s, out ? 'withdrawn' : 'savedMoney', { amount: formatINR(amount), saved })];
  const g = goalProgress(s.entries, s.today);
  if (g && !out) said.push(g.reached ? say(s, 'goalReached', { forWhat: goalFor(g, lang), goal: formatINR(g.goal.amount) }) : say(s, 'goalLeft', { forWhat: goalFor(g, lang), left: formatINR(g.left) }));
  return { state: s, effects: [{ type: 'saveEntry', entry }, ...said, LISTEN] };
}

/** "Gullak mein kitna hai?" */
function goalStatus(state: DialogState): Step {
  const lang = replyLang(state.lang);
  const saved = Math.max(0, savedTotal(state.entries));
  const g = goalProgress(state.entries, state.today);
  if (!g && saved === 0) return reply(state, [say(state, 'goalNone')]);
  const out: Effect[] = [say(state, 'goalStatus', { saved: formatINR(saved) })];
  if (g?.reached) out.push(say(state, 'goalReached', { forWhat: goalFor(g, lang), goal: formatINR(g.goal.amount) }));
  else if (g) {
    out.push(say(state, 'goalLeft', { forWhat: goalFor(g, lang), left: formatINR(g.left) }));
    if (g.perDay && g.daysLeft) out.push(say(state, 'goalPace', { days: countWord(g.daysLeft, lang), perDay: formatINR(g.perDay) }));
  }
  return reply(state, out);
}

/** "5 Dec" → "5 Dec ko" / "5 डिसेंबरला" / "on 5 Dec"; "kal", "aaj" stay as they are. */
function onDate(b: Bilingual, lang: ReplyLang): Bilingual {
  if (!/^\d/.test(b.roman)) return b;
  if (lang === 'mr') return { deva: `${b.deva}ला`, roman: `${b.roman}la` };
  if (lang === 'en') return { deva: b.deva, roman: `on ${b.roman}` };
  return { deva: `${b.deva} को`, roman: `${b.roman} ko` };
}

/** " labour office mein" / " कामगार कार्यालयात" / " at the labour office" (empty when not said). */
function whereVar(office: Entry['office'], lang: ReplyLang): Bilingual {
  if (!office) return { deva: '', roman: '' };
  const W: Record<NonNullable<Entry['office']>, Record<ReplyLang, Bilingual>> = {
    labour: { hi: { deva: ' लेबर ऑफ़िस में', roman: ' labour office mein' }, mr: { deva: ' कामगार कार्यालयात', roman: ' kamgar karyalayat' }, en: { deva: ' लेबर ऑफ़िस में', roman: ' at the labour office' } },
    union: { hi: { deva: ' यूनियन में', roman: ' union mein' }, mr: { deva: ' युनियनकडे', roman: ' unionkade' }, en: { deva: ' यूनियन में', roman: ' with the union' } },
    police: { hi: { deva: ' पुलिस में', roman: ' police mein' }, mr: { deva: ' पोलिसात', roman: ' polisat' }, en: { deva: ' पुलिस में', roman: ' with the police' } },
    helpline: { hi: { deva: ' हेल्पलाइन पर', roman: ' helpline par' }, mr: { deva: ' हेल्पलाइनवर', roman: ' helplinevar' }, en: { deva: ' हेल्पलाइन पर', roman: ' to the helpline' } },
  };
  return W[office][lang];
}

/** Whose complaint: the one named, else the open case (for a hearing or a close), else the one owing most. */
function complaintTarget(state: DialogState, p: ParseResult, preferOpen: boolean): Contractor | undefined | 'unknown' {
  const asked = resolveAsked(state, p);
  if (asked) return asked;
  if (preferOpen) {
    const open = openCases(state.entries).sort((a, b) => b.updatedOn.localeCompare(a.updatedOn))[0];
    const c = open ? byId(state, open.contractorId) : undefined;
    if (c) return c;
  }
  return askedOrMostOwed(state, p);
}

/** "Shikayat de di" / "sunwai 5 tareekh ko hai" / "faisla ho gaya": a note, saved at once (undo with "hatao"). */
function complaintNote(state: DialogState, p: ParseResult, text: string, now: string, stage: 'filed' | 'hearing' | 'closed'): Step {
  const lang = replyLang(state.lang);
  const target = complaintTarget(state, p, stage !== 'filed');
  if (target === 'unknown') return reply(state, [unknownContractor(state, p)]);
  if (!target) return reply(state, [say(state, 'complaintWho')]);
  const due = stage === 'closed' ? undefined : p.fields.dueDate;
  if (stage === 'hearing' && !due) return reply(state, [say(state, 'hearingWhen')]);
  const date = stage === 'hearing' ? state.today : p.fields.date && p.fields.date <= state.today ? p.fields.date : state.today;
  const entry: Entry = {
    id: `c_${stamp(now)}`,
    workerId: state.worker?.id ?? '',
    contractorId: target.id,
    kind: 'complaint',
    date,
    agreed: 0,
    paid: 0,
    transcript: text,
    confirmed: true,
    createdAt: now,
    stage,
    ...(stage === 'filed' && p.fields.office ? { office: p.fields.office } : {}),
    ...(due ? { dueDate: due } : {}),
  };
  const s: DialogState = { ...ok(state), entries: [...state.entries, entry] };
  const vars: ReplyVars = {
    contractor: savedContractorVar(target),
    date: onDate(lower(dateVar(s, date)), lang),
    where: whereVar(entry.office, lang),
    ...(due ? { due: onDate(dueVar(s, due), lang) } : {}),
  };
  const said: Effect[] = [];
  if (stage === 'filed') said.push(say(s, due ? 'complaintFiledHearing' : 'complaintFiled', vars));
  else if (stage === 'hearing') said.push(say(s, 'hearingSaved', vars));
  else {
    const owed = balanceFor(s.entries, target.id).balance;
    said.push(say(s, 'complaintClosed', vars), owed > 0 ? say(s, 'complaintLeftOwed', { total: formatINR(owed) }) : say(s, 'complaintLeftNone'));
  }
  return { state: s, effects: [{ type: 'saveEntry', entry }, ...said, LISTEN] };
}

/** "Shikayat ka kya hua?": when and where it was handed in, the hearing, and what has been paid since. */
function complaintStatus(state: DialogState, p: ParseResult): Step {
  const lang = replyLang(state.lang);
  const asked = resolveAsked(state, p);
  if (asked === 'unknown') return reply(state, [unknownContractor(state, p)]);
  const cases = complaintCases(state.entries).sort((a, b) => Number(!!a.closedOn) - Number(!!b.closedOn) || b.updatedOn.localeCompare(a.updatedOn));
  const c = asked ? cases.find((x) => x.contractorId === asked.id) : cases[0];
  const who = c ? byId(state, c.contractorId) : undefined;
  if (!c || !who) return reply(state, [say(state, 'complaintNone')]);
  const contractor = savedContractorVar(who);
  const out: Effect[] = [];
  const from = c.filedOn ?? c.updatedOn;
  if (c.filedOn) out.push(say(state, 'complaintStory', { contractor, date: onDate(lower(dateVar(state, c.filedOn)), lang), where: whereVar(c.office, lang) }));
  if (c.closedOn) out.push(say(state, 'complaintClosedOn', { date: onDate(lower(dateVar(state, c.closedOn)), lang) }));
  else if (!c.hearing) out.push(say(state, 'complaintNoHearing'));
  else if (c.hearing >= state.today) out.push(say(state, 'complaintNextHearing', { due: onDate(dueVar(state, c.hearing), lang) }));
  else out.push(say(state, 'complaintLastHearing', { due: onDate(lower(dateVar(state, c.hearing)), lang) }));
  const owed = balanceFor(state.entries, who.id).balance;
  const paid = paidSince(state.entries, who.id, from);
  if (paid > 0) out.push(say(state, 'complaintPaidSince', { amount: formatINR(paid), total: formatINR(Math.max(0, owed)) }));
  else if (owed > 0) out.push(say(state, 'complaintNothingSince', { total: formatINR(owed) }));
  return reply(state, out);
}

/** "Ramesh bol raha hai sirf 500 baaki hai": his number against the sealed record, day by day. */
function reconcileReply(state: DialogState, p: ParseResult): Step {
  const lang = replyLang(state.lang);
  const c = askedOrMostOwed(state, p);
  if (c === 'unknown') return reply(state, [unknownContractor(state, p)]);
  if (!c || p.fields.amount === undefined) return reply(state, [say(state, 'reconcileWho')]);
  const r = reconcile(state.entries, c.id, p.fields.amount);
  const contractor = savedContractorVar(c);
  if (r.diff === 0) return reply(state, [say(state, 'reconcileMatch', { contractor, total: formatINR(r.mine) })]);
  if (r.diff < 0) return reply(state, [say(state, 'reconcileMore', { contractor, mine: formatINR(r.mine), theirs: formatINR(r.theirs) })]);
  const item = (d: { date: string; left: number }): Bilingual => {
    const date = lower(dateVar(state, d.date));
    const amt = formatINR(d.left);
    if (lang === 'mr') return { deva: `${date.deva} चे ${amt}`, roman: `${date.roman} che ${amt}` };
    if (lang === 'en') return { deva: `${date.deva} का ${amt}`, roman: `${amt} for ${date.roman}` };
    return { deva: `${date.deva} का ${amt}`, roman: `${date.roman} ka ${amt}` };
  };
  const shown = r.days.slice(-4);
  const more = r.days.length - shown.length;
  let breakdown = joinNames(lang, shown.map(item));
  if (more > 0) {
    const extra = lang === 'mr' ? { deva: ` आणि अजून ${more} दिवस`, roman: ` ani ajun ${more} divas` } : lang === 'en' ? { deva: ` और ${more} दिन`, roman: ` and ${more} more days` } : { deva: ` और ${more} दिन`, roman: ` aur ${more} din` };
    breakdown = { deva: breakdown.deva + extra.deva, roman: breakdown.roman + extra.roman };
  }
  const hint = r.missing
    ? renderReply('hintDays', { dates: joinNames(lang, r.missing.map((d) => lower(dateVar(state, d.date)))) }, lang)
    : renderReply('hintOther', {}, lang);
  const s: DialogState = { ...state, mode: 'CONFIRM_ASK', asks: [{ kind: 'complaint', contractorId: c.id }] };
  return reply(s, [say(s, 'reconcileLess', { contractor, mine: formatINR(r.mine), theirs: formatINR(r.theirs), diff: formatINR(r.diff), breakdown, hint })]);
}

/** The contractor asked about, or the one owing the most. */
function askedOrMostOwed(state: DialogState, p: ParseResult): Contractor | undefined | 'unknown' {
  const asked = resolveAsked(state, p);
  if (asked) return asked;
  return state.contractors
    .map((c) => ({ c, b: balanceFor(state.entries, c.id).balance }))
    .filter((x) => x.b > 0)
    .sort((a, b) => b.b - a.b)[0]?.c;
}

/** "Ramesh se kaise baat karun?": a short, polite, firm script with the worker's own numbers. */
function askScript(state: DialogState, p: ParseResult): Effect[] {
  const c = askedOrMostOwed(state, p);
  if (c === 'unknown') return [unknownContractor(state, p)];
  if (!c) return [say(state, 'balanceNone')];
  const contractor = savedContractorVar(c);
  const b = balanceFor(state.entries, c.id);
  if (b.balance <= 0) return [say(state, 'scriptNothing', { contractor })];
  const since = unpaidSince(state.entries, c.id) ?? state.today;
  return [say(state, 'askScript', { contractor, days: countWord(b.days, replyLang(state.lang)), total: formatINR(b.balance), since: lower(dateVar(state, since)) })];
}

/** "Ramesh kab paise dete hain?" */
function paydayReply(state: DialogState, p: ParseResult): Effect[] {
  const c = askedOrMostOwed(state, p);
  if (c === 'unknown') return [unknownContractor(state, p)];
  if (!c) return [say(state, 'noContractors')];
  const contractor = savedContractorVar(c);
  const pd = state.paydays?.[c.id];
  if (!pd) return [say(state, 'paydayUnknown', { contractor })];
  return [say(state, 'paydayKnown', { contractor, weekday: weekdayWord(replyLang(state.lang), pd.weekday), times: pd.times, of: pd.of })];
}

/** "Imran bhi wahan tha": ask a co-worker (on their own next call) to confirm the last day of work. */
function addWitness(state: DialogState, p: ParseResult): Step {
  const name = p.fields.witness;
  if (!name) return failure(state, 'unknown');
  const day = p.fields.dateSaid ? p.fields.date : undefined;
  const target = activeEntries(state.entries)
    .filter((e) => isWorkDay(e) && (!day || e.date === day))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || newestFirst(a, b))[0];
  if (!target) return reply(state, [say(state, 'witnessNoEntry')]);
  const effect: Effect = { type: 'requestWitness', entryId: target.id, name, date: target.date };
  if (p.deva?.name) effect.nameDeva = p.deva.name;
  return { state, effects: [effect] };
}

/** "Ramesh ki shikayat banao": open a complaint letter for the named contractor, or the one owing most. */
function complaint(state: DialogState, p: ParseResult): Step {
  const asked = resolveAsked(state, p);
  if (asked === 'unknown') return reply(state, [unknownContractor(state, p)]);
  const target =
    asked ??
    state.contractors
      .map((c) => ({ c, b: balanceFor(state.entries, c.id).balance }))
      .filter((x) => x.b > 0)
      .sort((a, b) => b.b - a.b)[0]?.c;
  if (!target) return reply(state, [say(state, 'balanceNone')]);
  const contractor = savedContractorVar(target);
  if (balanceFor(state.entries, target.id).balance <= 0) return reply(state, [say(state, 'complaintNothing', { contractor })]);
  return { state, effects: [{ type: 'openComplaint', contractorId: target.id }, say(state, 'complaintMade', { contractor }), LISTEN] };
}

/** PIN digits: unlocking a call, or setting a new PIN (said twice). */
function pinAnswer(state: DialogState, p: ParseResult): Step {
  const pin = p.fields.pin;
  if (!pin) return failure(state, 'unknown');
  if (state.mode === 'ASK_PIN') {
    return { state: { ...ok(state), mode: 'CHECKING_PIN' }, effects: [{ type: 'unlock', pin }] };
  }
  if (state.mode === 'NEW_PIN') {
    return { state: { ...ok(state), mode: 'NEW_PIN_CONFIRM', pendingPin: pin }, effects: [say(state, 'askPinAgain'), LISTEN] };
  }
  if (pin !== state.pendingPin) {
    return { state: { ...ok(state), mode: 'NEW_PIN', pendingPin: undefined }, effects: [say(state, 'pinMismatch'), LISTEN] };
  }
  const worker = state.worker ? { ...state.worker, hasPin: true } : null;
  return {
    state: { ...ok(state), worker, mode: 'AWAIT_COMMAND', pendingPin: undefined },
    effects: [{ type: 'setPin', pin }, say(state, 'pinSet'), LISTEN],
  };
}

/** "Paise mile?" on a promise's due day. Yes → a payment to confirm. No → the broken promise is noted. */
function promiseAnswer(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const promise = state.entries.find((e) => e.id === state.promiseId);
  const s: DialogState = { ...ok(state), mode: 'AWAIT_COMMAND', promiseId: undefined };
  if (!promise) return command(s, p, text, now);
  const c = byId(s, promise.contractorId);
  const fromPromise: Draft = { kind: 'payment', date: s.today, transcript: text, contractor: c?.name, contractorId: c?.id, contractorStatus: c ? 'resolved' : undefined };
  if (p.intent === 'CONFIRM_YES') {
    return advance({ ...s, draft: { ...fromPromise, paid: p.amounts.length === 1 ? p.amounts[0] : promise.amount } });
  }
  if (p.intent === 'LOG_PAYMENT') {
    // "haan, 1500 mile": the contractor is the one who promised unless another is named.
    const d = mergeFields(s, fromPromise, p);
    return advance({ ...s, draft: { ...d, date: p.fields.date ?? s.today } });
  }
  if (p.intent === 'CONFIRM_NO') {
    const entry: Entry = {
      id: `b_${stamp(now)}`,
      workerId: promise.workerId,
      contractorId: promise.contractorId,
      kind: 'broken',
      date: s.today,
      agreed: 0,
      paid: 0,
      transcript: text,
      confirmed: true,
      createdAt: now,
      promiseId: promise.id,
    };
    if (promise.amount !== undefined) entry.amount = promise.amount;
    if (promise.dueDate) entry.dueDate = promise.dueDate;
    return { state: { ...s, entries: [...s.entries, entry] }, effects: [{ type: 'saveEntry', entry }, say(s, 'promiseBroken'), LISTEN] };
  }
  // Anything else: ask again next call, and handle what was said now.
  return command(s, p, text, now);
}

/** "Kal ka 650 nahi 600 tha": find the saved entry and confirm the change. */
function askFix(state: DialogState, p: ParseResult): Step {
  const corr = p.fields.correction;
  if (!corr || (corr.field !== 'agreed' && corr.field !== 'paid') || typeof corr.to !== 'number') {
    return reply(state, [say(state, 'fixNotFound')]);
  }
  const asked = resolveAsked(state, p);
  const cid = asked && asked !== 'unknown' ? asked.id : undefined;
  const day = p.fields.dateSaid ? p.fields.date : undefined;
  const pool = activeEntries(state.entries)
    .filter((e) => (e.kind === 'work' || e.kind === 'payment') && (!day || e.date === day) && (!cid || e.contractorId === cid))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || newestFirst(a, b));
  const from = typeof corr.from === 'number' ? corr.from : undefined;
  let target: Entry | undefined;
  let field: 'agreed' | 'paid' = corr.field;
  if (from !== undefined) {
    target = pool.find((e) => e.kind === 'work' && e.agreed === from);
    if (target) field = 'agreed';
    else {
      target = pool.find((e) => e.paid === from);
      field = 'paid';
    }
  } else {
    target = pool[0];
  }
  if (!target) return reply(state, [say(state, 'fixNotFound')]);
  if (target.kind === 'payment') field = 'paid';
  if (target[field] === corr.to) return reply(state, [say(state, 'fixKept')]);
  const s: DialogState = { ...state, mode: 'CONFIRM_FIX', fix: { id: target.id, field, to: corr.to } };
  return reply(s, [say(s, 'confirmFix', { what: lineText(s, [target]), from: formatNum(target[field]), to: formatNum(corr.to) })]);
}

/** Append-only fix: a 'void' cancels the old entry and a corrected copy is sealed after it. */
function confirmFix(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const fix = state.fix;
  const target = fix ? state.entries.find((e) => e.id === fix.id) : undefined;
  const done: DialogState = { ...ok(state), mode: 'AWAIT_COMMAND', fix: undefined };
  if (p.intent === 'CONFIRM_NO') return reply(done, [say(done, 'fixKept')]);
  if (p.intent !== 'CONFIRM_YES') return failure(state, 'unknown');
  if (!fix || !target) return reply(done, [say(done, 'fixNotFound')]);
  const v: Entry = {
    id: `v_${stamp(now)}_0`,
    workerId: target.workerId,
    contractorId: target.contractorId,
    kind: 'void',
    date: state.today,
    agreed: 0,
    paid: 0,
    transcript: text,
    confirmed: true,
    createdAt: now,
    voids: target.id,
  };
  const { hash: _h, prevHash: _p, audioUrl: _a, ...facts } = target;
  const fixed: Entry = { ...facts, id: `e_${stamp(now)}`, [fix.field]: fix.to, transcript: `${target.transcript} · ${text}`, confirmed: true, createdAt: now };
  if (fix.field === 'agreed') {
    delete fixed.overtime;
    delete fixed.hours;
    if (!fixed.thekaDone) delete fixed.theka;
    delete fixed.pieceQty;
    delete fixed.pieceUnit;
    delete fixed.pieceRate;
  }
  const entries = [...state.entries, v, fixed];
  const s: DialogState = { ...done, entries };
  const total = balanceFor(entries, target.contractorId).balance;
  return {
    state: s,
    effects: [
      { type: 'saveEntry', entry: v },
      { type: 'saveEntry', entry: fixed, quiet: true },
      say(s, 'fixDone', { contractor: entryContractorVar(s, target), total: formatINR(total) }),
      LISTEN,
    ],
  };
}

/** The most recent save: one entry, or every day of a multi-day save (same timestamp). */
function lastSaved(state: DialogState): Entry[] {
  const active = activeEntries(state.entries);
  if (!active.length) return [];
  const latest = active.reduce((a, b) => (b.createdAt >= a.createdAt ? b : a));
  return active.filter((e) => e.createdAt === latest.createdAt && e.contractorId === latest.contractorId);
}

function askUndo(state: DialogState): Step {
  const group = lastSaved(state);
  if (!group.length) return reply(state, [say(state, 'undoNothing')]);
  return { state: { ...state, mode: 'CONFIRM_UNDO', undoIds: group.map((e) => e.id) }, effects: [say(state, 'undoConfirm', { what: lineText(state, group) }), LISTEN] };
}

/** Undo is append-only: a 'void' entry cancels each original, so the chain stays intact. */
function confirmUndo(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const ids = state.undoIds ?? [];
  if (p.intent === 'CONFIRM_NO') return { state: { ...ok(state), mode: 'AWAIT_COMMAND', undoIds: undefined }, effects: [say(state, 'undoKept'), LISTEN] };
  if (p.intent !== 'CONFIRM_YES' && p.intent !== 'UNDO') return failure(state, 'unknown');
  const targets = state.entries.filter((e) => ids.includes(e.id));
  if (!targets.length) return { state: { ...ok(state), mode: 'AWAIT_COMMAND', undoIds: undefined }, effects: [say(state, 'undoNothing'), LISTEN] };
  const voids: Entry[] = targets.map((t, i) => ({
    id: `v_${stamp(now)}_${i}`,
    workerId: t.workerId,
    contractorId: t.contractorId,
    kind: 'void',
    date: state.today,
    agreed: 0,
    paid: 0,
    transcript: text,
    confirmed: true,
    createdAt: now,
    voids: t.id,
  }));
  const entries = [...state.entries, ...voids];
  const first = targets[0];
  const s: DialogState = { ...ok(state), entries, mode: 'AWAIT_COMMAND', undoIds: undefined };
  const done =
    first.kind === 'work' || first.kind === 'payment'
      ? say(s, 'undoDone', { contractor: entryContractorVar(s, first), total: formatINR(balanceFor(entries, first.contractorId).balance) })
      : say(s, 'undoDoneNote');
  return { state: s, effects: [...voids.map((entry): Effect => ({ type: 'saveEntry', entry })), done, LISTEN] };
}

function discardDraft(state: DialogState): Step {
  const d = state.draft;
  const effects: Effect[] = d?.id ? [{ type: 'deleteDraft', id: d.id }] : [];
  return { state: { ...ok(state), draft: null, mode: 'AWAIT_COMMAND', slotMode: false }, effects: [...effects, say(state, 'discarded'), LISTEN] };
}

/** What can answer a guided question (a name, a number, or the whole day in one sentence). */
const GUIDED_ANSWERS: Intent[] = ['LOG_WORK', 'UNKNOWN', 'GIVE_NAME', 'CORRECTION', 'CONFIRM_YES', 'CONFIRM_NO'];

/** Questions that can be asked in the middle of an entry; the entry carries on afterwards. */
const SIDE_QUESTIONS: Intent[] = [
  'HELPLINE', 'THEKA_STATUS', 'ASK_BALANCE', 'MAKE_RECORD', 'SUMMARY', 'COMPLAINT', 'WORKDAYS', 'ASK_WHERE', 'ASK_LAST_PAYMENT', 'READ_ENTRIES', 'HELP', 'ASK_MIN_WAGE', 'SCHEMES',
];

function slotAnswer(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const d = state.draft;
  const f = state.askField;
  if (!d || !f) return advance(ok(state));
  if (SIDE_QUESTIONS.includes(p.intent)) {
    const side = command(state, p, text, now);
    return advance({ ...side.state, draft: d }, side.effects.filter((e) => e.type !== 'listen'));
  }
  // Guided and nothing said yet: a payment, "kaam nahi mila", a promise… is its own sentence.
  if (d.auto && !GUIDED_ANSWERS.includes(p.intent)) return command({ ...state, draft: null, slotMode: false, mode: 'AWAIT_COMMAND' }, p, text, now);
  let next = d;
  let filled = false;
  if (KIND_OF[p.intent] || p.intent === 'CORRECTION') {
    next = mergeFields(state, d, p);
    filled =
      next.contractor !== d.contractor || next.agreed !== d.agreed || next.paid !== d.paid || next.site !== d.site ||
      next.days !== d.days || next.amount !== d.amount || next.dueDate !== d.dueDate;
  }
  if (f === 'contractor' && p.fields.contractor) {
    next = setContractor(state, next, p.fields.contractor, p.match, p.deva?.contractor);
  }
  if (f === 'agreed' && p.fields.agreed !== undefined) next = { ...next, agreed: p.fields.agreed };
  if (f === 'paid' && p.fields.paid !== undefined) next = { ...next, paid: p.fields.paid };
  if (f === 'paid' && next.paid === undefined && p.intent === 'CONFIRM_NO') next = { ...next, paid: 0 };
  if (f === 'paid' && next.paid === undefined && p.amounts.length === 1) next = { ...next, paid: p.amounts[0] };
  if (f === 'due' && p.fields.dueDate) next = { ...next, dueDate: p.fields.dueDate };
  if (f === 'amount') {
    const n = p.fields.amount ?? (p.amounts.length === 1 ? p.amounts[0] : undefined);
    if (n !== undefined) next = { ...next, amount: n };
  }

  filled = filled || slotValue(next, f) !== undefined;
  if (!filled) return failure(state, 'unknown');
  if (next.auto) {
    next = { ...next };
    delete next.auto;
  }
  if (!next.transcript) next = { ...next, transcript: text };
  else if (!next.transcript.includes(text)) next = { ...next, transcript: `${next.transcript} · ${text}` };
  return advance({ ...ok(state), draft: { ...next, sanityOk: false } });
}

function confirmContractor(state: DialogState, p: ParseResult): Step {
  const d = state.draft;
  if (!d) return advance(ok(state));
  if (p.intent === 'CONFIRM_YES') {
    if (d.contractorStatus === 'ask') {
      const c = byId(state, d.candidateId);
      if (c) {
        return advance(ok({ ...state, draft: { ...d, contractorId: c.id, contractor: c.name, contractorDeva: undefined, contractorStatus: 'resolved', candidateId: undefined } }));
      }
    }
    return advance(ok({ ...state, draft: { ...d, contractorStatus: 'newConfirmed' } }));
  }
  if (p.intent === 'CONFIRM_NO') {
    if (d.contractorStatus === 'ask') {
      return advance(ok({ ...state, draft: { ...d, contractorStatus: 'new', candidateId: undefined } }));
    }
    return advance(ok({ ...state, draft: { ...d, contractor: undefined, contractorDeva: undefined, contractorStatus: undefined } }));
  }
  if (p.fields.contractor || p.fields.correction) {
    const next = p.fields.correction ? applyCorrection(state, d, p.fields.correction) : mergeFields(state, d, p);
    return advance(ok({ ...state, draft: next }));
  }
  return failure(state, 'unknown');
}

function confirming(state: DialogState, p: ParseResult, text: string, now: string): Step {
  const d = state.draft;
  if (!d) return advance(ok(state));
  // "Nahi, somvar ko": a new day for the promise being read back.
  if (d.kind === 'promise' && p.fields.dueDate && p.fields.dueDate !== d.dueDate && p.intent !== 'CONFIRM_YES' && p.intent !== 'PROMISE') {
    return advance(ok({ ...state, draft: { ...d, dueDate: p.fields.dueDate } }));
  }
  const kind = KIND_OF[p.intent];
  if (kind) {
    const next = kind === d.kind ? mergeFields(state, d, p) : { ...draftFromParse(state, p, text), id: d.id };
    return advance(ok({ ...state, draft: next }));
  }
  switch (p.intent) {
    case 'CONFIRM_YES':
      if (state.mode === 'CONFIRM_SANITY') return advance(ok({ ...state, draft: { ...d, sanityOk: true } }));
      return save(ok(state), d, now);
    case 'CONFIRM_NO':
      return { state: { ...ok(state), mode: 'ASK_WHAT_WRONG' }, effects: [say(state, 'askWhatWrong'), LISTEN] };
    case 'CORRECTION':
      if (p.fields.correction) return advance(ok({ ...state, draft: applyCorrection(state, d, p.fields.correction) }));
      return { state: { ...ok(state), mode: 'ASK_WHAT_WRONG' }, effects: [say(state, 'askWhatWrong'), LISTEN] };
    default:
      return failure(state, 'unknown');
  }
}

function whatWrong(state: DialogState, p: ParseResult): Step {
  const d = state.draft;
  if (!d) return advance(ok(state));
  if (p.intent === 'CORRECTION' && p.fields.correction) {
    return advance(ok({ ...state, draft: applyCorrection(state, d, p.fields.correction) }));
  }
  if (d.kind === 'promise' && p.fields.dueDate) return advance(ok({ ...state, draft: { ...d, dueDate: p.fields.dueDate } }));
  if (KIND_OF[p.intent]) return advance(ok({ ...state, draft: mergeFields(state, d, p) }));
  if (p.intent === 'CONFIRM_YES') return advance(ok({ ...state, draft: { ...d, sanityOk: true } }));
  if (p.intent === 'CONFIRM_NO') return discardDraft(state);
  if (p.fields.site && !p.fields.contractor) return advance(ok({ ...state, draft: { ...d, site: p.fields.site, siteDeva: p.deva?.site, sanityOk: false } }));
  if (p.amounts.length === 1) {
    const n = p.amounts[0];
    let next: Draft = { ...d, agreed: n };
    if (d.kind === 'payment') next = { ...d, paid: n };
    if (d.kind === 'promise' || d.kind === 'deduction') next = { ...d, amount: n };
    return advance(ok({ ...state, draft: { ...next, sanityOk: false } }));
  }
  return failure(state, 'unknown');
}

/** Split a multi-day draft into one entry per day. Money received pays off the oldest days first. */
function dayEntries(d: Draft): Array<{ date: string; agreed: number; paid: number }> {
  const n = daysOf(d);
  const agreed = d.kind === 'work' ? d.agreed ?? 0 : 0;
  // Overtime belongs to the last day.
  const ot = d.kind === 'work' ? d.overtime ?? 0 : 0;
  let left = d.paid ?? 0;
  return Array.from({ length: n }, (_, i) => {
    const isLast = i === n - 1;
    const day = isLast ? agreed + ot : agreed;
    const paid = isLast ? left : Math.min(left, day);
    left -= paid;
    return { date: addDays(d.date, -(n - 1 - i)), agreed: day, paid };
  });
}

const NOTE_SAVED: Record<'promise' | 'deduction' | 'incident' | 'agreement', ReplyKey> = {
  agreement: 'agreementSaved',
  promise: 'promiseSaved',
  deduction: 'deductionSaved',
  incident: 'incidentSaved',
};

function save(state: DialogState, d: Draft, now: string): Step {
  const effects: Effect[] = [];
  let contractors = state.contractors;
  let contractorId = d.contractorId;
  let created: Contractor | undefined;
  if (!contractorId) {
    const name = d.contractor ?? 'Unknown';
    const deva = d.contractorDeva ?? romanToDeva(name);
    created = {
      id: `c_${slug(name)}_${stamp(now).slice(-6)}`,
      workerId: state.worker?.id ?? '',
      name,
      aliases: deva ? [deva] : [],
      defaultSite: d.kind === 'work' || d.kind === 'agreement' ? d.site : undefined,
    };
    contractorId = created.id;
    contractors = [...contractors, created];
  }
  const cid = contractorId;
  const money = d.kind === 'work' || d.kind === 'payment';
  const days = money ? dayEntries(d) : [{ date: d.date, agreed: 0, paid: 0 }];
  const extra = extras(d);
  const saved: Entry[] = days.map((day, i, all) => {
    const isLast = i === all.length - 1;
    const e: Entry = {
      id: all.length > 1 ? `e_${stamp(now)}_${i}` : `e_${stamp(now)}`,
      workerId: state.worker?.id ?? '',
      contractorId: cid,
      kind: d.kind,
      date: day.date,
      agreed: day.agreed,
      paid: day.paid,
      transcript: d.transcript,
      confirmed: true,
      createdAt: now,
    };
    if (d.site) e.site = d.site;
    // Overtime is recorded on the day it was earned (the last one).
    const { overtime, hours, pieceQty, pieceUnit, pieceRate, ...rest } = extra;
    Object.assign(e, rest);
    // A measure belongs to one day's entry; over several days it stays in the transcript only.
    if (all.length === 1 && pieceQty !== undefined && pieceUnit) Object.assign(e, { pieceQty, pieceUnit, ...(pieceRate !== undefined ? { pieceRate } : {}) });
    if (isLast && overtime !== undefined) e.overtime = overtime;
    if (isLast && hours !== undefined) e.hours = hours;
    return e;
  });
  // "…ka theka, 5000 advance mila": the money already received is its own (advance) payment.
  if (d.lump && d.paid) {
    saved.push({ id: `e_${stamp(now)}_p`, workerId: state.worker?.id ?? '', contractorId: cid, kind: 'payment', date: d.date, agreed: 0, paid: d.paid, transcript: d.transcript, confirmed: true, createdAt: now, advance: true, theka: saved[0].id });
  }
  const entries = [...state.entries, ...saved];
  saved.forEach((entry, i) => effects.push(i === 0 && created ? { type: 'saveEntry', entry, contractor: created } : { type: 'saveEntry', entry }));
  if (d.id) effects.push({ type: 'deleteDraft', id: d.id });
  if (d.kind === 'work' && d.crew?.length) effects.push({ type: 'requestCrew', entryId: saved[saved.length - 1].id, names: d.crew });

  const next: DialogState = { ...state, contractors, entries, draft: null, slotMode: false, mode: 'AWAIT_COMMAND' };
  const c = contractors.find((x) => x.id === cid);
  const contractor: Bilingual = c ? savedContractorVar(c) : { roman: d.contractor ?? '', deva: devaName(d.contractor ?? '') };
  if (d.kind === 'work' || d.kind === 'payment') {
    const total = balanceFor(entries, cid).balance;
    const job = d.theka && !d.thekaDone ? entries.find((e) => e.id === d.theka) : undefined;
    if (job) effects.push(thekaLine({ ...next }, job));
    else if (total > 0) effects.push(say(next, 'saved', { contractor, total: formatINR(total) }));
    else if (total < 0) effects.push(say(next, 'advanceOutstanding', { contractor, total: formatINR(-total) }));
    else effects.push(say(next, 'savedAllPaid', { contractor }));
  } else {
    effects.push(say(next, d.lump ? 'thekaSaved' : NOTE_SAVED[d.kind]));
  }
  // Once per call: a full day paid below the legal minimum.
  const min = state.minWage;
  if (min && !state.minWageWarned && d.kind === 'work' && !d.half && d.agreed !== undefined && d.agreed > 0 && d.agreed < min) {
    effects.push(say(next, 'belowMinWage', { min: formatINR(min), gap: formatINR(min - d.agreed) }));
    next.minWageWarned = true;
  }

  // Money just came in: once per call, and not on a day something was already put aside, mention the gullak.
  const got = saved.reduce((x, e) => x + e.paid, 0);
  const g = got > 0 && !state.goalNudged && !savedOn(entries, state.today) ? goalProgress(entries, state.today) : undefined;
  if (g && !g.reached) {
    effects.push(say(next, 'goalNudge', { forWhat: goalFor(g, replyLang(state.lang)), left: formatINR(g.left) }));
    next.goalNudged = true;
  }

  if (state.queuedDrafts.length) {
    const [first, ...rest] = state.queuedDrafts;
    return advance({ ...next, draft: first, queuedDrafts: rest }, effects);
  }
  return { state: next, effects: [...effects, LISTEN] };
}
