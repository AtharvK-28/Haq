// Co-workers vouching for each other, without anyone doing anything extra. Pure.
// An entry is corroborated by every *other* worker who recorded work for a contractor of the
// same name, at the same site, on the same day. Only workers who chose to share with their
// union count, and the worker only ever sees a number, never who.

import type { Contractor, DB, Entry } from './types';
import { activeEntries, isWorkDay } from './money';
import { nameKey, nameSimilarity } from './parser/fuzzy';

const SAME_NAME = 0.85;

function siteKey(site: string | undefined): string {
  return site ? nameKey(site) : '';
}

interface Day {
  workerId: string;
  bossKey: string;
  bossName: string;
  site: string;
}

/** Index of who worked where, per date, among consenting workers. */
function dayIndex(db: DB): Map<string, Day[]> {
  const sharing = new Set(db.workers.filter((w) => w.shareWithUnion).map((w) => w.id));
  const contractors = new Map(db.contractors.map((c) => [c.id, c]));
  const byDate = new Map<string, Day[]>();
  for (const e of activeEntries(db.entries)) {
    if (!isWorkDay(e) || !sharing.has(e.workerId)) continue;
    const c = contractors.get(e.contractorId);
    if (!c) continue;
    const list = byDate.get(e.date) ?? [];
    list.push({ workerId: e.workerId, bossKey: nameKey(c.name), bossName: c.name, site: siteKey(e.site ?? c.defaultSite) });
    byDate.set(e.date, list);
  }
  return byDate;
}

function matches(day: Day, boss: Contractor, site: string): boolean {
  const sameBoss = day.bossKey === nameKey(boss.name) || nameSimilarity(day.bossName, boss.name) >= SAME_NAME;
  const sameSite = !day.site || !site || day.site === site || nameSimilarity(day.site, site) >= SAME_NAME;
  return sameBoss && sameSite;
}

/** entry id → number of other consenting workers who recorded the same day at the same place. */
export function corroboration(db: DB, workerId: string): Map<string, number> {
  const index = dayIndex(db);
  const contractors = new Map(db.contractors.map((c) => [c.id, c]));
  const out = new Map<string, number>();
  for (const e of activeEntries(db.entries)) {
    if (e.workerId !== workerId || !isWorkDay(e)) continue;
    const boss = contractors.get(e.contractorId);
    if (!boss) continue;
    const site = siteKey(e.site ?? boss.defaultSite);
    const others = new Set((index.get(e.date) ?? []).filter((d) => d.workerId !== workerId && matches(d, boss, site)).map((d) => d.workerId));
    if (others.size) out.set(e.id, others.size);
  }
  return out;
}

/** For one just-saved entry: how many co-workers back it up (0 if the worker doesn't share). */
export function corroborationFor(db: DB, entry: Entry): number {
  const worker = db.workers.find((w) => w.id === entry.workerId);
  if (!worker?.shareWithUnion) return 0;
  return corroboration(db, entry.workerId).get(entry.id) ?? 0;
}
