// One entry for a whole gang. Pure.
// A gang leader (mukadam) says "Imran, Sunita aur Mohan bhi the, sabko 600 tay": the day is saved
// in their own diary (after their "haan"), and each named crew member of the same union is
// asked on their own next call to add the day to their diary too. Nobody's diary is written
// without that person's own yes.

import type { CallAsk, DB } from './types';
import { voidedIds } from './money';

export function crewAsks(db: DB, workerId: string): CallAsk[] {
  const voided = voidedIds(db.entries);
  return (db.crew ?? [])
    .filter((r) => r.toWorkerId === workerId && r.status === 'pending' && !voided.has(r.entryId))
    .flatMap((r): CallAsk[] => {
      const e = db.entries.find((x) => x.id === r.entryId);
      const from = db.workers.find((w) => w.id === r.fromWorkerId);
      if (!e || !from || e.kind !== 'work') return [];
      const c = db.contractors.find((x) => x.id === e.contractorId);
      const ask: CallAsk = { kind: 'crew', id: r.id, fromName: from.name, date: e.date, contractor: c?.name ?? '', agreed: e.agreed - (e.overtime ?? 0) };
      if (from.nameDeva) ask.fromNameDeva = from.nameDeva;
      const site = e.site ?? c?.defaultSite;
      if (site) ask.site = site;
      return [ask];
    });
}
