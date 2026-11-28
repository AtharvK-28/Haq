// Where the phone was when a day of work was saved: one more piece of proof that the worker was at the
// site, as worker-side wage apps such as Jornaler@ keep. Pure.
//
// Off unless the worker turns it on in Settings. Rounded to 3 decimals (about 100 m), so it shows the
// site, not a doorway. Sealed into the entry with everything else, kept only in the worker's own record
// and papers, never in union reports, the verify page or anything sent to a contractor.

import type { Lang } from './types';

export interface Geo {
  lat: number;
  lon: number;
  /** How sure the phone was, in metres. */
  acc: number;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** The stored form, always built in this key order so the seal is reproducible. */
export function roundGeo(g: Geo): Geo {
  return { lat: round3(g.lat), lon: round3(g.lon), acc: Math.max(1, Math.round(g.acc)) };
}

export function validGeo(g: unknown): g is Geo {
  if (!g || typeof g !== 'object') return false;
  const { lat, lon, acc } = g as Record<string, unknown>;
  const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  return num(lat) && num(lon) && num(acc) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && acc >= 0 && acc <= 100_000 && Object.keys(g).length === 3;
}

/** "19.229, 72.857 (±30 मी)" */
export function geoText(g: Geo, lang: Lang): string {
  const m = lang === 'en' ? 'm' : 'मी';
  return `${g.lat.toFixed(3)}, ${g.lon.toFixed(3)} (±${g.acc} ${m})`;
}
