// "Did I log today?": the first thing a worker wants to know on opening the app. Pure.

import type { Entry } from './types';
import { activeEntries } from './money';

/** Today's work, payments and "no work" notes, in the order they were said. */
export function todayEntries(entries: Entry[], today: string): Entry[] {
  return activeEntries(entries)
    .filter((e) => e.date === today && (e.kind === 'work' || e.kind === 'payment' || e.kind === 'nowork'))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
