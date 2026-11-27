// A public timestamp for every day's records. Pure.
// Each night the head hash of every worker's chain is hashed into a leaf, and the leaves
// into one Merkle root. Publishing that root (a notice board, a public page, or Bitcoin via
// OpenTimestamps) proves every record existed by that day, without revealing any of them.

import type { Anchor, DB } from './types';
import { sha256 } from './chain';
import { addDays } from './parser/entities';

export const ANCHOR_BACKFILL_DAYS = 14;

/** A chain head as a public leaf: says nothing about the worker or the entry. */
export function leafOf(headHash: string): string {
  return sha256(`leaf:${headHash}`);
}

export function merkleRoot(leaves: string[]): string {
  if (!leaves.length) return sha256('empty');
  let level = [...leaves];
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) next.push(sha256(`${level[i]}${level[i + 1] ?? level[i]}`));
    level = next;
  }
  return level[0];
}

export type ProofStep = { hash: string; right: boolean };

export function merkleProof(leaves: string[], leaf: string): ProofStep[] | null {
  let i = leaves.indexOf(leaf);
  if (i < 0) return null;
  const proof: ProofStep[] = [];
  let level = [...leaves];
  while (level.length > 1) {
    const pair = i % 2 === 0 ? i + 1 : i - 1;
    proof.push({ hash: level[pair] ?? level[i], right: i % 2 === 0 });
    const next: string[] = [];
    for (let j = 0; j < level.length; j += 2) next.push(sha256(`${level[j]}${level[j + 1] ?? level[j]}`));
    level = next;
    i = Math.floor(i / 2);
  }
  return proof;
}

export function verifyProof(leaf: string, proof: ProofStep[], root: string): boolean {
  let h = leaf;
  for (const s of proof) h = s.right ? sha256(`${h}${s.hash}`) : sha256(`${s.hash}${h}`);
  return h === root;
}

/** Every worker's chain head as it stood at the end of `date` (entries saved that day or before). */
export function headsAt(db: DB, date: string): string[] {
  const heads = new Map<string, string>();
  for (const e of db.entries) {
    if (e.hash && e.createdAt.slice(0, 10) <= date) heads.set(e.workerId, e.hash);
  }
  return [...heads.values()];
}

export function anchorFor(db: DB, date: string, now: string): Anchor {
  const leaves = headsAt(db, date).map(leafOf).sort();
  return { date, root: merkleRoot(leaves), count: leaves.length, leaves, createdAt: now };
}

/** Add any missing anchors up to yesterday (never rewriting one already published). */
export function ensureAnchors(db: DB, today: string, now: string): Anchor[] {
  const list = (db.anchors ??= []);
  const last = list.map((a) => a.date).sort().at(-1);
  const added: Anchor[] = [];
  for (let d = last ? addDays(last, 1) : addDays(today, -ANCHOR_BACKFILL_DAYS); d < today; d = addDays(d, 1)) {
    const a = anchorFor(db, d, now);
    list.push(a);
    added.push(a);
  }
  return added;
}

/** The text a published anchor stands for (what OpenTimestamps stamps, and what a notice board prints). */
export function anchorText(a: Anchor): string {
  return [`Mazdoori Hisaab public anchor`, `date: ${a.date}`, `root: ${a.root}`, `records: ${a.count}`, `leaves:`, ...a.leaves].join('\n') + '\n';
}

export interface Inclusion {
  date: string;
  root: string;
  proof: ProofStep[];
}

/** The first public anchor that already contained this chain head. */
export function firstInclusion(anchors: Anchor[], headHash: string): Inclusion | undefined {
  const leaf = leafOf(headHash);
  for (const a of [...anchors].sort((x, y) => x.date.localeCompare(y.date))) {
    const proof = merkleProof(a.leaves, leaf);
    if (proof) return { date: a.date, root: a.root, proof };
  }
  return undefined;
}
