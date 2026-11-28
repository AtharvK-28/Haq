// Demo tools (browser only): a pretend date and a pretend "no signal", for showing the app on cue.
// Both only ever apply to the fictional demo phone numbers, so a real worker's dates and saves are
// never affected.

export const DEMO_PHONES = ['+919800000001', '+919800000002', '+919800000003', '+919800000004', '+919800000005', '+919800000006'];
export const DEMO_EVENT = 'mh-demo';

const DATE_COOKIE = 'mh_demo_date';
const OFFLINE_KEY = 'mh_sim_offline';

export function isDemoPhone(phone: string): boolean {
  return DEMO_PHONES.includes(phone.split('#')[0]);
}

function notify(): void {
  window.dispatchEvent(new CustomEvent(DEMO_EVENT));
}

/** "Aaj ki taareekh" for the demo, if one is set (YYYY-MM-DD). */
export function demoDate(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const m = /(?:^|;\s*)mh_demo_date=(\d{4}-\d{2}-\d{2})/.exec(document.cookie);
  return m?.[1];
}

export function setDemoDate(date: string | null): void {
  document.cookie = date ? `${DATE_COOKIE}=${date}; Path=/; Max-Age=86400; SameSite=Lax` : `${DATE_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  notify();
}

/** The day the call should think it is: the demo date for a demo phone, else the real one. */
export function callToday(phone: string, real: string): string {
  const d = demoDate();
  return d && isDemoPhone(phone) ? d : real;
}

/** "Pretend there's no signal": the same code path as a real outage (entries wait on the phone). */
export function simulatedOffline(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(OFFLINE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSimulatedOffline(on: boolean): void {
  if (on) localStorage.setItem(OFFLINE_KEY, '1');
  else localStorage.removeItem(OFFLINE_KEY);
  notify();
}
