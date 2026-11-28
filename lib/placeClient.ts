// The phone's location for a day of work, in the browser: only when the worker turned it on in
// Settings, only for work entries, and rounded before it leaves this file. Never blocks a save for
// long: a recent position is reused, a fresh one gets 2.5 s, and without one the entry saves as before.

import { roundGeo, type Geo } from './geo';

export const PLACE_KEY = 'mh_place';
const FRESH_MS = 10 * 60_000;

let last: { geo: Geo; at: number } | null = null;

export function placeOn(): boolean {
  try {
    return typeof window !== 'undefined' && localStorage.getItem(PLACE_KEY) === '1' && 'geolocation' in navigator;
  } catch {
    return false;
  }
}

export function setPlaceOn(on: boolean): void {
  try {
    if (on) localStorage.setItem(PLACE_KEY, '1');
    else localStorage.removeItem(PLACE_KEY);
  } catch {
    // private mode: the switch simply stays off
  }
  if (!on) last = null;
}

/** Ask the phone once (this is also when it asks the worker's permission). */
export function askPlace(timeoutMs = 8000): Promise<Geo | undefined> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return resolve(undefined);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const geo = roundGeo({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy });
        last = { geo, at: Date.now() };
        resolve(geo);
      },
      () => resolve(undefined),
      { enableHighAccuracy: false, maximumAge: FRESH_MS, timeout: timeoutMs },
    );
  });
}

/** Warm the position at the start of a call, so the save doesn't wait. */
export function warmPlace(): void {
  if (placeOn()) void askPlace();
}

/** The position to seal with a work entry, or undefined (switch off, no permission, no fix in time). */
export async function placeForSave(): Promise<Geo | undefined> {
  if (!placeOn()) return undefined;
  if (last && Date.now() - last.at < FRESH_MS) return last.geo;
  return askPlace(2500);
}
