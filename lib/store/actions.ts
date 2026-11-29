// What a call can change, shared by the web API routes and the phone line (IVR). Server only.
// Each function works on a DB inside mutateDB, for a worker who is already allowed to act
// (unlocked in the browser, or past the PIN on the phone).

import type { Contractor, DB, Entry, EntryKind, Lang, Worker } from '../types';
import { basePhone, MAX_HOUSEHOLD, normalizePhone } from '../phone';
import { nameSimilarity } from '../parser/fuzzy';
import { sealEntry } from '../chain';
import { voidedIds } from '../money';
import { corroborationFor } from '../corroborate';
import { findCoworker } from '../witness';
import { roundGeo, validGeo } from '../geo';
import { openThekas } from '../theka';

// 'photo' entries are only made by /api/photo, which hashes the picture itself.
const KINDS: EntryKind[] = ['work', 'payment', 'promise', 'deduction', 'incident', 'broken', 'nowork', 'agreement', 'complaint', 'goal', 'saving', 'void'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validAmount(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 10_000_000;
}

/** Shape checks before anything is stored. Returns an error message, or undefined. */
export function checkEntry(entry: Entry | undefined): string | undefined {
  if (!entry) return 'entry is required';
  if (entry.confirmed !== true) return 'only voice-confirmed entries can be saved';
  if (!KINDS.includes(entry.kind)) return 'unknown entry kind';
  if (!validAmount(entry.agreed) || !validAmount(entry.paid)) return 'amounts must be whole rupees';
  for (const k of ['amount', 'overtime', 'hours', 'rate', 'plannedDays'] as const) {
    if (entry[k] !== undefined && !validAmount(entry[k])) return `${k} must be a whole number`;
  }
  if (!DATE.test(entry.date) || (entry.dueDate !== undefined && !DATE.test(entry.dueDate))) return 'dates must be YYYY-MM-DD';
  if ((entry.kind === 'goal' || entry.kind === 'saving') && !(entry.amount && entry.amount > 0)) return 'a goal or saving needs an amount';
  if (entry.label !== undefined && !/^[a-z]{2,20}$/.test(entry.label)) return 'label must be a short word';
  if (entry.stage !== undefined && !['filed', 'hearing', 'closed'].includes(entry.stage)) return 'unknown complaint stage';
  if (entry.office !== undefined && !['labour', 'union', 'police', 'helpline'].includes(entry.office)) return 'unknown office';
  if (entry.bankRef !== undefined && !/^[A-Za-z0-9]{6,40}$/.test(entry.bankRef)) return 'bankRef must be 6–40 letters or digits';
  // By the piece: a measure (150.5 sq ft is fine), its unit, and a rate in rupees.
  const measure = (n: unknown, max: number) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= max;
  if (entry.pieceQty !== undefined && !measure(entry.pieceQty, 100_000)) return 'pieceQty must be a positive measure';
  if (entry.pieceRate !== undefined && !measure(entry.pieceRate, 10_000)) return 'pieceRate must be a positive rate';
  if (entry.pieceUnit !== undefined && entry.pieceUnit !== 'sqft' && entry.pieceUnit !== 'rft') return 'unknown piece unit';
  if ((entry.pieceRate !== undefined || entry.pieceUnit !== undefined) && entry.pieceQty === undefined) return 'a piece rate needs its measure';
  // Lump-sum work: a total on an agreement; the days and the end point at it.
  if (entry.lump !== undefined && (entry.kind !== 'agreement' || !validAmount(entry.lump) || entry.lump === 0)) return 'lump must be a whole total on an agreement';
  if (entry.theka !== undefined && ((entry.kind !== 'work' && entry.kind !== 'payment') || typeof entry.theka !== 'string' || entry.theka.length > 60)) return 'theka must be an agreement id on work or a payment';
  if (entry.thekaDone !== undefined && (entry.thekaDone !== true || entry.kind !== 'work' || !entry.theka)) return 'a finished theka needs its agreement';
  if (entry.geo !== undefined && !validGeo(entry.geo)) return 'geo must be { lat, lon, acc }';
  return undefined;
}

export type Saved = Entry & { corroborations?: number };

/** The worker's skill level (the minimum wage depends on it), or that the question was asked today. */
export function setSkill(db: DB, w: Worker, skill: unknown): boolean {
  if (skill !== 'unskilled' && skill !== 'semiskilled' && skill !== 'skilled') return false;
  w.skill = skill;
  return true;
}
export function markSkillAsked(db: DB, w: Worker, today: string): boolean {
  w.skillAsked = today;
  return true;
}

/** The builder whose site a contractor works on, as the worker confirmed it. Plain words only. */
export function setBuilder(db: DB, w: Worker, contractorId: string, builder: string, builderDeva?: string): boolean {
  const c = db.contractors.find((x) => x.id === contractorId && x.workerId === w.id);
  const name = builder.trim().slice(0, 40);
  if (!c || !/^[\p{L}\p{M}][\p{L}\p{M} .&'-]*$/u.test(name)) return false;
  c.builder = name;
  const deva = builderDeva?.trim().slice(0, 40);
  if (deva && /^[\p{L}\p{M} .-]+$/u.test(deva)) c.builderDeva = deva;
  else delete c.builderDeva;
  return true;
}

/** Notes about the worker's own day or money, not about any contractor. */
const OWN_KINDS = new Set<EntryKind>(['nowork', 'goal', 'saving']);

/**
 * Seal a voice-confirmed entry into the worker's chain (and add the new contractor it introduces).
 * Append-only: an undo arrives as kind 'void'. A retry of something already saved returns it.
 */
export function saveEntry(db: DB, worker: Worker, entry: Entry, contractor?: Contractor): Saved | string {
  if (entry.workerId !== worker.id) return 'unknown worker';
  // A location is kept only on a day of work, and only in its rounded, fixed-order form.
  if (entry.geo && entry.kind === 'work' && validGeo(entry.geo)) entry.geo = roundGeo(entry.geo);
  else delete entry.geo;
  // Only work and payments move money; the other kinds are notes.
  if (entry.kind !== 'work' && entry.kind !== 'payment') {
    entry.agreed = 0;
    entry.paid = 0;
  }
  const chain = db.entries.filter((e) => e.workerId === worker.id);
  if (entry.theka && !chain.some((e) => e.id === entry.id)) {
    const job = chain.find((e) => e.id === entry.theka && e.kind === 'agreement' && !!e.lump && e.contractorId === entry.contractorId);
    if (!job) return 'unknown theka';
    if (entry.thekaDone && !openThekas(chain, entry.contractorId).some((e) => e.id === job.id)) return 'this theka is already finished';
  }
  let needsContractor = !OWN_KINDS.has(entry.kind);
  if (entry.kind === 'void') {
    const target = chain.find((e) => e.id === entry.voids);
    if (!target || target.kind === 'void') return 'nothing to undo';
    if (voidedIds(chain).has(target.id)) return 'already undone';
    needsContractor = !OWN_KINDS.has(target.kind);
    entry.contractorId = target.contractorId;
  }
  if (entry.kind === 'broken' && !chain.some((e) => e.id === entry.promiseId && e.kind === 'promise')) return 'unknown promise';
  if (OWN_KINDS.has(entry.kind)) entry.contractorId = '';

  if (contractor && contractor.workerId === worker.id && !db.contractors.some((x) => x.id === contractor.id)) {
    db.contractors.push({ id: contractor.id, workerId: contractor.workerId, name: contractor.name, aliases: contractor.aliases ?? [], defaultSite: contractor.defaultSite });
  }
  if (needsContractor && !db.contractors.some((x) => x.id === entry.contractorId)) return 'unknown contractor';
  const same = entry.id ? chain.find((x) => x.id === entry.id) : undefined;
  if (same && same.kind === entry.kind && same.date === entry.date && same.createdAt === entry.createdAt) return { ...same, corroborations: 0 };

  const e: Entry = { ...entry, id: entry.id || `e_${Date.now()}` };
  for (const k of ['missing', 'contractorName', 'days', 'hash', 'prevHash', 'audioUrl'] as const) delete e[k];
  if (db.entries.some((x) => x.id === e.id)) e.id = `${e.id}_${Math.random().toString(36).slice(2, 6)}`;
  const sealed = sealEntry(e, chain);
  db.entries.push(sealed);
  // How many co-workers recorded the same day at the same site (only among workers who share).
  return { ...sealed, corroborations: sealed.kind === 'work' ? corroborationFor(db, sealed) : 0 };
}

/** "Imran bhi wahan tha": ask a co-worker of the same union, on their own next call. */
export function requestWitness(db: DB, from: Worker, entryId: string, name: string, nameDeva?: string): { ok: boolean; name?: string; nameDeva?: string } {
  const entry = db.entries.find((e) => e.id === entryId && e.workerId === from.id && e.kind === 'work');
  if (!entry) return { ok: false, name };
  const to = findCoworker(db, from, name) ?? (nameDeva ? findCoworker(db, from, nameDeva) : undefined);
  if (!to) return { ok: false, name };
  const list = (db.witnesses ??= []);
  if (!list.some((r) => r.entryId === entry.id && r.toWorkerId === to.id)) {
    list.push({ id: `wr_${Date.now().toString(36)}_${list.length}`, entryId: entry.id, fromWorkerId: from.id, toWorkerId: to.id, status: 'pending', createdAt: new Date().toISOString() });
  }
  return { ok: true, name: to.name, nameDeva: to.nameDeva };
}

export function answerWitness(db: DB, me: Worker, id: string, yes: boolean): boolean {
  const r = db.witnesses?.find((x) => x.id === id);
  if (!r || r.toWorkerId !== me.id || r.status !== 'pending') return false;
  r.status = yes ? 'yes' : 'no';
  r.answeredAt = new Date().toISOString();
  return true;
}

/** A gang leader's day: offer it to each named crew member of the same union. */
export function requestCrew(db: DB, from: Worker, entryId: string, names: string[]): { found: Array<{ name: string; nameDeva?: string }>; missing: string[] } {
  const entry = db.entries.find((e) => e.id === entryId && e.workerId === from.id && e.kind === 'work');
  if (!entry) return { found: [], missing: names };
  const found: Array<{ name: string; nameDeva?: string }> = [];
  const missing: string[] = [];
  const list = (db.crew ??= []);
  for (const n of names.slice(0, 12)) {
    const to = findCoworker(db, from, n);
    if (!to) {
      missing.push(n);
      continue;
    }
    if (!found.some((f) => f.name === to.name)) found.push({ name: to.name, nameDeva: to.nameDeva });
    if (!list.some((r) => r.entryId === entry.id && r.toWorkerId === to.id)) {
      list.push({ id: `cr_${Date.now().toString(36)}_${list.length}`, entryId: entry.id, fromWorkerId: from.id, toWorkerId: to.id, status: 'pending', createdAt: new Date().toISOString() });
    }
  }
  return { found, missing };
}

export function answerCrew(db: DB, me: Worker, id: string, yes: boolean): boolean {
  const r = db.crew?.find((x) => x.id === id);
  if (!r || r.toWorkerId !== me.id || r.status !== 'pending') return false;
  r.status = yes ? 'yes' : 'no';
  return true;
}

/** "Sab milke": a member's private yes/no to complaining together about one contractor. */
export function pledge(db: DB, w: Worker, key: string, yes: boolean): boolean {
  if (!w.unionId || !w.shareWithUnion) return false;
  const k = key.slice(0, 40);
  db.pledges = [...(db.pledges ?? []).filter((p) => !(p.key === k && p.workerId === w.id)), { key: k, workerId: w.id, yes, at: new Date().toISOString() }];
  return true;
}

/** Remember that an escalation step was offered, so it is asked only once. */
export function escalate(db: DB, w: Worker, contractorId: string, stage: number): boolean {
  if (stage !== 15 && stage !== 30) return false;
  if (!db.contractors.some((c) => c.id === contractorId && c.workerId === w.id)) return false;
  w.escalated = { ...(w.escalated ?? {}), [contractorId]: stage };
  return true;
}

/** Remember that the peshgi question was asked about a contractor today. */
export function markPeshgi(db: DB, w: Worker, contractorId: string, today: string): boolean {
  if (!db.contractors.some((c) => c.id === contractorId && c.workerId === w.id)) return false;
  w.peshgiAsked = { ...(w.peshgiAsked ?? {}), [contractorId]: today };
  return true;
}

/**
 * A second (third, fourth) person on a shared phone gets their own empty diary, keyed "+91…#2".
 * Returns the key (an existing one if that name is already on the phone), 'full', or 'unknown'.
 */
export function addHousehold(db: DB, phone: string, name: string, nameDeva: string | undefined, lang: Lang): string | 'full' | 'unknown' {
  const base = basePhone(phone);
  const members = db.workers.filter((w) => basePhone(w.phone) === base);
  if (!base || !members.length) return 'unknown';
  const same = members.find((w) => nameSimilarity(w.name, name) >= 0.85);
  if (same) return normalizePhone(same.phone);
  if (members.length >= MAX_HOUSEHOLD) return 'full';
  const used = new Set(members.map((w) => normalizePhone(w.phone)));
  let n = 2;
  while (used.has(`${base}#${n}`)) n++;
  const key = `${base}#${n}`;
  db.workers.push({
    id: `w_${base.replace(/\D/g, '')}_${n}`,
    phone: key,
    name: name.trim().slice(0, 40),
    ...(nameDeva ? { nameDeva: nameDeva.slice(0, 40) } : {}),
    lang,
    createdAt: new Date().toISOString(),
  });
  return key;
}
