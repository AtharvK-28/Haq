// The opt-in location stamp: rounded to about 100 m, kept only on a day of work, sealed with it,
// and never in what others can see (the verify page).
import { describe, expect, it } from 'vitest';
import { geoText, roundGeo, validGeo } from '@/lib/geo';
import { checkEntry, saveEntry } from '@/lib/store/actions';
import { verifyChain } from '@/lib/chain';
import { verifyCode } from '@/lib/verify';
import { seedDB } from '@/lib/seed';
import type { Entry } from '@/lib/types';

const TODAY = '2026-11-27';

describe('the location itself', () => {
  it('is rounded to three decimals, in a fixed key order', () => {
    const g = roundGeo({ acc: 31.7, lon: 72.85712, lat: 19.22949 } as never);
    expect(g).toEqual({ lat: 19.229, lon: 72.857, acc: 32 });
    expect(Object.keys(g)).toEqual(['lat', 'lon', 'acc']);
  });
  it('accepts only a plain { lat, lon, acc }', () => {
    expect(validGeo({ lat: 19.2, lon: 72.8, acc: 20 })).toBe(true);
    expect(validGeo({ lat: 91, lon: 72.8, acc: 20 })).toBe(false);
    expect(validGeo({ lat: 19.2, lon: 181, acc: 20 })).toBe(false);
    expect(validGeo({ lat: 19.2, lon: 72.8 })).toBe(false);
    expect(validGeo({ lat: 19.2, lon: 72.8, acc: 20, name: 'x' })).toBe(false);
    expect(validGeo({ lat: '19', lon: 72.8, acc: 20 })).toBe(false);
  });
  it('reads as coordinates with how sure the phone was', () => {
    expect(geoText({ lat: 19.229, lon: 72.857, acc: 30 }, 'en')).toBe('19.229, 72.857 (±30 m)');
    expect(geoText({ lat: 19.229, lon: 72.857, acc: 30 }, 'hi')).toBe('19.229, 72.857 (±30 मी)');
  });
});

describe('saving it', () => {
  const fresh = () => {
    const db = seedDB(TODAY);
    const worker = db.workers[0];
    const entry = (over: Partial<Entry>): Entry => ({
      id: `e_geo_${Math.random().toString(36).slice(2)}`, workerId: worker.id, contractorId: 'c_ramesh', kind: 'work', date: TODAY,
      agreed: 650, paid: 200, transcript: 't', confirmed: true, createdAt: `${TODAY}T12:00:00.000Z`, ...over,
    });
    return { db, worker, entry };
  };

  it('rejects a malformed location before anything is stored', () => {
    const { entry } = fresh();
    expect(checkEntry(entry({ geo: { lat: 200, lon: 0, acc: 5 } }))).toMatch(/geo/);
    expect(checkEntry(entry({ geo: { lat: 19.2, lon: 72.8, acc: 5 } }))).toBeUndefined();
  });

  it('keeps it, rounded, on a day of work, and seals it', () => {
    const { db, worker, entry } = fresh();
    const saved = saveEntry(db, worker, entry({ geo: { lat: 19.22949, lon: 72.85712, acc: 31.7 } }));
    expect(typeof saved).not.toBe('string');
    const e = saved as Entry;
    expect(e.geo).toEqual({ lat: 19.229, lon: 72.857, acc: 32 });
    const chain = db.entries.filter((x) => x.workerId === worker.id);
    expect(verifyChain(chain).ok).toBe(true);
    const moved = chain.map((x) => (x.id === e.id ? { ...x, geo: { lat: 19.3, lon: 72.857, acc: 32 } } : x));
    expect(verifyChain(moved).ok).toBe(false);
  });

  it('drops it from anything that is not a day of work', () => {
    const { db, worker, entry } = fresh();
    const saved = saveEntry(db, worker, entry({ kind: 'payment', agreed: 0, paid: 500, geo: { lat: 19.2, lon: 72.8, acc: 10 } })) as Entry;
    expect(saved.geo).toBeUndefined();
  });

  it('never appears on the verify page', () => {
    const { db, worker, entry } = fresh();
    const saved = saveEntry(db, worker, entry({ geo: { lat: 19.229, lon: 72.857, acc: 30 } })) as Entry;
    const result = verifyCode(db, saved.hash!.slice(0, 8));
    expect(result.found).toBe(true);
    const out = JSON.stringify(result);
    expect(out).not.toMatch(/19\.229|72\.857|"geo"|"lat"/);
  });
});
