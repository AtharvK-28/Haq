// Where wages are held back, by naka and by week, across members who share. Pure.

import type { DB, Entry } from './types';
import { activeEntries, counted } from './money';
import { addDays } from './parser/entities';
import { nameKey } from './parser/fuzzy';

/** What is still unpaid of each work day, paying off the oldest days first (as workers count it). */
export function unpaidByDay(entries: Entry[]): Map<string, number> {
  const left = new Map<string, number>();
  const byBoss = new Map<string, Entry[]>();
  for (const e of counted(entries)) {
    if (e.kind !== 'work' && e.kind !== 'payment') continue;
    byBoss.set(e.contractorId, [...(byBoss.get(e.contractorId) ?? []), e]);
  }
  for (const list of byBoss.values()) {
    const days: Array<{ id: string; left: number }> = [];
    let credit = 0;
    for (const e of list.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))) {
      if (e.kind === 'work' && e.agreed > 0) days.push({ id: e.id, left: e.agreed });
      let pay = e.paid + credit;
      for (const d of days) {
        if (pay <= 0) break;
        const take = Math.min(d.left, pay);
        d.left -= take;
        pay -= take;
      }
      credit = pay;
    }
    for (const d of days) if (d.left > 0) left.set(d.id, d.left);
  }
  return left;
}

/** Monday of the week containing `iso`. */
export function weekOf(iso: string): string {
  const wd = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, -((wd + 6) % 7));
}

export interface Hotspot {
  site: string;
  /** Still unpaid, for work done at this site in the window. */
  owed: number;
  workers: number;
  /** Week (Monday) → unpaid for work done that week. */
  weeks: Record<string, number>;
}

/** Unpaid wages by site over the last `weeks` weeks, among members of a union who share. */
export function hotspots(db: DB, unionId: string, today: string, weeks = 6): { weeks: string[]; sites: Hotspot[] } {
  const thisWeek = weekOf(today);
  const weekList = Array.from({ length: weeks }, (_, i) => addDays(thisWeek, -7 * (weeks - 1 - i)));
  const from = weekList[0];
  const contractors = new Map(db.contractors.map((c) => [c.id, c]));
  const sites = new Map<string, Hotspot & { ids: Set<string> }>();
  for (const w of db.workers.filter((x) => x.unionId === unionId && x.shareWithUnion)) {
    const mine = db.entries.filter((e) => e.workerId === w.id);
    const left = unpaidByDay(mine);
    for (const e of activeEntries(mine)) {
      const owed = left.get(e.id);
      if (!owed || e.date < from) continue;
      const name = e.site ?? contractors.get(e.contractorId)?.defaultSite ?? '—';
      const key = nameKey(name);
      const h = sites.get(key) ?? { site: name, owed: 0, workers: 0, weeks: {}, ids: new Set<string>() };
      h.owed += owed;
      h.ids.add(w.id);
      const wk = weekOf(e.date);
      h.weeks[wk] = (h.weeks[wk] ?? 0) + owed;
      sites.set(key, h);
    }
  }
  return {
    weeks: weekList,
    sites: [...sites.values()].map(({ ids, ...h }) => ({ ...h, workers: ids.size })).sort((a, b) => b.owed - a.owed),
  };
}
