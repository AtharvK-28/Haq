// Co-worker witness by voice. Pure.
// "Imran bhi wahan tha" asks Imran (a member of the same union) on his own next call:
// "Raju keh rahe hain ki parson aap Borivali site par Ramesh ke yahan saath the. Sahi hai?"
// A "haan" adds a second person's word to that day. Nothing is shown to the contractor.

import type { CallAsk, DB, Worker } from './types';
import { voidedIds } from './money';
import { nameSimilarity } from './parser/fuzzy';

const SAME = 0.85;

/** A co-worker of the same union, by name (never the worker themself). */
export function findCoworker(db: DB, from: Worker, name: string): Worker | undefined {
  if (!from.unionId) return undefined;
  return db.workers
    .filter((w) => w.id !== from.id && w.unionId === from.unionId)
    .map((w) => ({ w, s: Math.max(nameSimilarity(w.name, name), w.nameDeva ? nameSimilarity(w.nameDeva, name) : 0) }))
    .filter((x) => x.s >= SAME)
    .sort((a, b) => b.s - a.s)[0]?.w;
}

/** Witness questions waiting for this worker (oldest first; undone entries are skipped). */
export function witnessAsks(db: DB, workerId: string): CallAsk[] {
  const voided = voidedIds(db.entries);
  return (db.witnesses ?? [])
    .filter((r) => r.toWorkerId === workerId && r.status === 'pending' && !voided.has(r.entryId))
    .flatMap((r): CallAsk[] => {
      const e = db.entries.find((x) => x.id === r.entryId);
      const from = db.workers.find((w) => w.id === r.fromWorkerId);
      if (!e || !from) return [];
      const c = db.contractors.find((x) => x.id === e.contractorId);
      const ask: CallAsk = { kind: 'witness', id: r.id, fromName: from.name, date: e.date, contractor: c?.name ?? '' };
      if (from.nameDeva) ask.fromNameDeva = from.nameDeva;
      const site = e.site ?? c?.defaultSite;
      if (site) ask.site = site;
      return [ask];
    });
}

/** Entry id → names of co-workers who confirmed it. */
export function witnessesFor(db: DB, workerId: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const r of db.witnesses ?? []) {
    if (r.fromWorkerId !== workerId || r.status !== 'yes') continue;
    const name = db.workers.find((w) => w.id === r.toWorkerId)?.name;
    if (name) out.set(r.entryId, [...(out.get(r.entryId) ?? []), name]);
  }
  return out;
}
