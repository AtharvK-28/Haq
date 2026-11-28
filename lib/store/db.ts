// JSON-file repository with a single-process write lock. No native deps.
// On Vercel (ephemeral filesystem) it keeps the DB in memory instead.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { DB } from '../types';
import { seedNaka } from '../seed';
import { todayIST } from '../today';
import { sealAll } from '../chain';

let IN_MEMORY = !!process.env.VERCEL;

export function dataDir(): string {
  return process.env.DATA_DIR || path.join(process.cwd(), 'data');
}
function dbPath(): string {
  return path.join(dataDir(), 'db.json');
}
export function audioDir(): string {
  return path.join(dataDir(), 'audio');
}

const g = globalThis as unknown as { __mhMemDB?: DB; __mhLock?: Promise<unknown> };

async function load(): Promise<DB> {
  if (IN_MEMORY) {
    g.__mhMemDB ??= seedNaka(todayIST());
    return structuredClone(g.__mhMemDB);
  }
  try {
    const raw = await fs.readFile(dbPath(), 'utf8');
    const db = JSON.parse(raw) as Partial<DB>;
    return migrate({
      workers: db.workers ?? [], contractors: db.contractors ?? [], entries: db.entries ?? [], drafts: db.drafts ?? [], unions: db.unions ?? [],
      witnesses: db.witnesses ?? [], pledges: db.pledges ?? [], anchors: db.anchors ?? [], crew: db.crew ?? [], links: db.links ?? [],
    });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    const db = seedNaka(todayIST());
    await persist(db);
    return db;
  }
}

/** Data saved before the hash chain existed: seal each worker's entries once, in saved order. */
function migrate(db: DB): DB {
  if (db.entries.every((e) => e.hash)) return db;
  const sealed = new Map<string, DB['entries']>();
  for (const w of new Set(db.entries.map((e) => e.workerId))) {
    sealed.set(w, sealAll(db.entries.filter((e) => e.workerId === w).map(({ hash: _h, prevHash: _p, ...e }) => e)));
  }
  const cursor = new Map<string, number>();
  db.entries = db.entries.map((e) => {
    const i = cursor.get(e.workerId) ?? 0;
    cursor.set(e.workerId, i + 1);
    return sealed.get(e.workerId)?.[i] ?? e;
  });
  return db;
}

/** If the data folder can't be written (e.g. bind-mount permissions), keep running in memory. */
function fallBackToMemory(err: unknown, db: DB): void {
  const code = (err as NodeJS.ErrnoException).code;
  if (code !== 'EACCES' && code !== 'EPERM' && code !== 'EROFS') throw err;
  console.warn(`[store] ${dataDir()} is not writable (${code}); using an in-memory store. Data resets on restart.`);
  IN_MEMORY = true;
  g.__mhMemDB = structuredClone(db);
}

async function persist(db: DB): Promise<void> {
  if (IN_MEMORY) {
    g.__mhMemDB = structuredClone(db);
    return;
  }
  try {
    await fs.mkdir(dataDir(), { recursive: true });
    const tmp = `${dbPath()}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
    await fs.rename(tmp, dbPath());
  } catch (err) {
    fallBackToMemory(err, db);
  }
}

/** Serialise every read-modify-write so concurrent requests can't clobber each other. */
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = g.__mhLock ?? Promise.resolve();
  const run = prev.then(fn, fn);
  g.__mhLock = run.catch(() => undefined);
  return run;
}

export function readDB(): Promise<DB> {
  return withLock(load);
}

export function mutateDB<T>(fn: (db: DB) => T): Promise<T> {
  return withLock(async () => {
    const db = await load();
    const result = fn(db);
    await persist(db);
    return result;
  });
}

export function resetDB(): Promise<void> {
  return withLock(async () => {
    await persist(seedNaka(todayIST()));
    if (!IN_MEMORY) await fs.rm(audioDir(), { recursive: true, force: true }).catch(() => undefined);
  });
}

export function storeMode(): 'memory' | 'file' {
  return IN_MEMORY ? 'memory' : 'file';
}
