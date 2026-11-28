// Checking a shared record by its verification code (for unions, NGOs, helplines). Pure.

import { leafOf } from './anchor';
import type { DB } from './types';
import { verifyChain } from './chain';
import { balances, voidedIds } from './money';
import { corroboration } from './corroborate';

/** "mh-eb3a-40e6", "MH EB3A40E6", or a pasted message containing the code → "eb3a40e6". */
export function parseCode(input: string): string | null {
  const m = /MH[\s-]*([0-9A-F]{4})[\s-]*([0-9A-F]{4})/i.exec(input);
  return m ? `${m[1]}${m[2]}`.toLowerCase() : null;
}

export function maskPhone(phone: string): string {
  const d = phone.split('#')[0].replace(/\D/g, '');
  return d.length < 4 ? '••••' : `+${d.slice(0, 2)} ••••• •${d.slice(-4)}`;
}

export interface VerifyResult {
  found: boolean;
  /** The chain up to the shared code is intact. */
  ok?: boolean;
  /** Whole chain (including later entries) is intact today. */
  intactNow?: boolean;
  worker?: { name: string; phone: string };
  sealedAt?: string;
  entries?: number;
  /** Entries added after the record was shared. */
  laterEntries?: number;
  firstDate?: string;
  lastDate?: string;
  contractors?: Array<{ name: string; site?: string; balance: number; days: number }>;
  total?: number;
  /** Work entries (up to the code) also recorded by co-workers on the same day and site. */
  corroborated?: number;
  /** Days a named co-worker confirmed by voice ("gawaah"). */
  witnessed?: number;
  /** The first public anchor (nightly Merkle root) that already contained this record. */
  anchoredOn?: string;
  anchorRoot?: string;
}

/** Find the entry whose hash starts with the code; summarise the record as it stood then. */
export function verifyCode(db: DB, code: string): VerifyResult {
  const hit = db.entries.find((e) => e.hash?.startsWith(code));
  if (!hit) return { found: false };
  const worker = db.workers.find((w) => w.id === hit.workerId);
  const chain = db.entries.filter((e) => e.workerId === hit.workerId);
  const upTo = chain.slice(0, chain.findIndex((e) => e.id === hit.id) + 1);
  const contractors = db.contractors.filter((c) => c.workerId === hit.workerId);
  const voided = voidedIds(upTo);
  const counted = upTo.filter((e) => e.kind !== 'void' && !voided.has(e.id));
  const dates = counted.map((e) => e.date).sort();
  const b = balances(upTo, contractors);
  const upToIds = new Set(upTo.map((e) => e.id));
  const corr = corroboration(db, hit.workerId);
  const corroborated = [...corr.keys()].filter((id) => upToIds.has(id) && !voided.has(id)).length;
  const witnessed = new Set((db.witnesses ?? []).filter((r) => r.status === 'yes' && upToIds.has(r.entryId) && !voided.has(r.entryId)).map((r) => r.entryId)).size;
  // Any anchored head at or after the shared entry proves the shared record existed by that night.
  const later = new Set(chain.slice(upTo.length - 1).flatMap((e) => (e.hash ? [leafOf(e.hash)] : [])));
  const anchor = [...(db.anchors ?? [])].sort((a, b) => a.date.localeCompare(b.date)).find((a) => a.leaves.some((l) => later.has(l)));
  return {
    found: true,
    ok: verifyChain(upTo).ok,
    intactNow: verifyChain(chain).ok,
    worker: worker ? { name: worker.name, phone: maskPhone(worker.phone) } : undefined,
    sealedAt: hit.createdAt,
    entries: counted.length,
    laterEntries: chain.length - upTo.length,
    firstDate: dates[0],
    lastDate: dates[dates.length - 1],
    contractors: b.byContractor.filter((c) => c.agreed > 0 || c.paid > 0).map((c) => ({ name: c.name, site: c.site, balance: c.balance, days: c.days })),
    total: b.total,
    corroborated,
    witnessed,
    ...(anchor ? { anchoredOn: anchor.date, anchorRoot: anchor.root } : {}),
  };
}
