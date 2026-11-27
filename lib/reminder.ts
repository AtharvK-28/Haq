// The evening reminder: "Aaj ka hisaab likhwaya?" at 7 pm, only if nothing was logged today
// and only if the worker turned it on. No push server and no keys: a browser can't promise an
// exact-time alarm, so this uses (1) a timer while the app is open, (2) the browser's daily
// background check for the installed app (Periodic Background Sync, where supported), and
// (3) a nudge inside the app when it is opened after 7 pm.

import type { Entry, Lang } from './types';
import { activeEntries } from './money';

export const REMIND_HOUR = 19;
const KEY = 'mh_remind';
const SHOWN = 'mh_remind_shown';
export const REMIND_TAG = 'mh-remind';
export const REMIND_EVENT = 'mh-remind-change';

export const REMIND_TEXT: Record<Lang, { title: string; body: string }> = {
  hi: { title: 'मज़दूरी हिसाब', body: 'आज का हिसाब लिखवाया? एक वाक्य बोलिए।' },
  mr: { title: 'मजुरी हिशोब', body: 'आजचा हिशोब नोंदवला का? एक वाक्य सांगा.' },
  en: { title: 'Mazdoori Hisaab', body: 'Did you log today’s work? Just say one sentence.' },
};

/** Was anything logged on this day (a day's work, a payment, "no work"…)? Pure. */
export function loggedOn(entries: Entry[], day: string): boolean {
  return activeEntries(entries).some((e) => e.date === day || e.createdAt.slice(0, 10) === day);
}

/** Milliseconds from `now` until the next REMIND_HOUR o'clock (local time). Pure. */
export function msUntil(hour: number, now: Date): number {
  const next = new Date(now);
  next.setHours(hour, 0, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}

export function reminderOn(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Shared with the service worker through the Cache API (it can't read localStorage). */
async function writeWorkerConfig(on: boolean, phone: string, lang: Lang): Promise<void> {
  if (typeof caches === 'undefined') return;
  const c = await caches.open('mh-config');
  await c.put('/__mh/remind', new Response(JSON.stringify({ on, phone, lang, hour: REMIND_HOUR }), { headers: { 'Content-Type': 'application/json' } }));
}

export async function setReminder(on: boolean, phone: string, lang: Lang): Promise<'on' | 'off' | 'denied' | 'unsupported'> {
  if (!on) {
    localStorage.removeItem(KEY);
    await writeWorkerConfig(false, phone, lang).catch(() => undefined);
    window.dispatchEvent(new CustomEvent(REMIND_EVENT));
    return 'off';
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';
  localStorage.setItem(KEY, '1');
  await writeWorkerConfig(true, phone, lang).catch(() => undefined);
  // The installed app can also be woken about once a day by the browser.
  const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => undefined);
  const periodic = (reg as (ServiceWorkerRegistration & { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> } }) | undefined)?.periodicSync;
  await periodic?.register(REMIND_TAG, { minInterval: 12 * 60 * 60 * 1000 }).catch(() => undefined);
  window.dispatchEvent(new CustomEvent(REMIND_EVENT));
  return 'on';
}

export function shownToday(day: string): boolean {
  try {
    return localStorage.getItem(SHOWN) === day;
  } catch {
    return false;
  }
}

export function markShown(day: string): void {
  try {
    localStorage.setItem(SHOWN, day);
  } catch {
    /* ignore */
  }
}

/** Show the reminder as a system notification (through the service worker when there is one). */
export async function notify(lang: Lang): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  const t = REMIND_TEXT[lang];
  const options: NotificationOptions = { body: t.body, tag: REMIND_TAG, icon: '/icon.svg', data: { url: '/' } };
  const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => undefined);
  if (reg) await reg.showNotification(t.title, options);
  else new Notification(t.title, options);
  return true;
}
