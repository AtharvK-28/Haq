// Works with no signal (browser only). Entries confirmed while offline wait here, in order, and
// are sent when the connection returns; the server seals each one into the chain as it arrives.
// Retries are safe: the server returns an entry it already has instead of saving it twice.

import type { Contractor, Entry } from './types';
import { simulatedOffline } from './demo';

export interface Outgoing {
  entry: Entry;
  contractor?: Contractor;
}

const KEY = 'mh_outbox';
export const OUTBOX_EVENT = 'mh-outbox';

function read(): Outgoing[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Outgoing[];
  } catch {
    return [];
  }
}

function write(items: Outgoing[]): void {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(OUTBOX_EVENT, { detail: items.length }));
}

export function pending(): Outgoing[] {
  return typeof localStorage === 'undefined' ? [] : read();
}

export function enqueue(item: Outgoing): void {
  write([...read(), item]);
}

/** A failure that means "no signal" (not "the server said no"). */
export function isOffline(err: unknown): boolean {
  return simulatedOffline() || (typeof navigator !== 'undefined' && navigator.onLine === false) || err instanceof TypeError;
}

let flushing: Promise<number> | null = null;

/** Send everything waiting, oldest first. Stops at the first network failure. Returns how many were sent. */
export function flush(): Promise<number> {
  if (simulatedOffline()) return Promise.resolve(0);
  if (flushing) return flushing;
  // Assigned before it can settle (an empty queue finishes at once), cleared only once it has.
  const run = (async () => {
    let sent = 0;
    for (;;) {
      const [next, ...rest] = read();
      if (!next) break;
      let res: Response;
      try {
        // A request started as the signal comes back can hang: give up and let the next retry try again.
        res = await fetch('/api/entries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next), signal: AbortSignal.timeout(10_000) });
      } catch {
        break; // still offline
      }
      // Sent, or refused for good (e.g. already undone): either way it leaves the queue.
      if (res.ok) {
        const saved = (await res.clone().json().catch(() => null)) as Entry | null;
        const phone = localStorage.getItem('mh_last_phone');
        if (saved && phone) cacheAppend(phone, { entry: saved, contractor: next.contractor });
      }
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 408 && res.status !== 429)) {
        write(rest);
        if (res.ok) sent++;
      } else break;
    }
    return sent;
  })();
  flushing = run;
  void run.finally(() => {
    if (flushing === run) flushing = null;
  });
  return run;
}

const SESSION = (phone: string) => `mh_session:${phone}`;

/** Keep the last session for starting a call offline (never for a PIN-protected worker). */
export function cacheSession(phone: string, session: unknown, protectedByPin: boolean): void {
  try {
    localStorage.setItem('mh_last_phone', phone);
    if (protectedByPin) localStorage.removeItem(SESSION(phone));
    else localStorage.setItem(SESSION(phone), JSON.stringify(session));
  } catch {
    /* storage full or blocked: offline start just won't be available */
  }
}

/** After a save, keep the offline copy of the session current. */
export function cacheAppend(phone: string, item: Outgoing): void {
  try {
    const raw = localStorage.getItem(SESSION(phone));
    if (!raw) return;
    const s = JSON.parse(raw) as { entries?: Entry[]; contractors?: Contractor[] };
    s.entries = [...(s.entries ?? []).filter((e) => e.id !== item.entry.id), item.entry];
    if (item.contractor && !(s.contractors ?? []).some((c) => c.id === item.contractor?.id)) s.contractors = [...(s.contractors ?? []), item.contractor];
    localStorage.setItem(SESSION(phone), JSON.stringify(s));
  } catch {
    /* best effort */
  }
}

export function cachedSession<T>(phone: string): T | null {
  try {
    const raw = localStorage.getItem(SESSION(phone));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
