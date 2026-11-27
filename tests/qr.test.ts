// QR codes on the papers: a valid symbol for the /verify link.
import { describe, expect, it } from 'vitest';
import { qrModules, qrPath } from '@/lib/qr';

const URL = 'http://localhost:3000/verify?code=MH-EB3A-40E6';

describe('qr', () => {
  it('makes a square symbol of a valid QR size', () => {
    const m = qrModules(URL);
    expect((m.length - 17) % 4).toBe(0);
    expect(m.every((row) => row.length === m.length)).toBe(true);
  });
  it('has the three finder patterns', () => {
    const m = qrModules(URL);
    const n = m.length;
    for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      expect(m[r0][c0]).toBe(true);
      expect(m[r0 + 1][c0 + 1]).toBe(false);
      expect(m[r0 + 3][c0 + 3]).toBe(true);
    }
  });
  it('is the same every time, and differs for another code', () => {
    expect(qrPath(URL)).toEqual(qrPath(URL));
    expect(qrPath(URL).d).not.toBe(qrPath(URL.replace('40E6', '40E7')).d);
  });
  it('draws one path with a quiet zone', () => {
    const p = qrPath(URL);
    expect(p.size).toBe(qrModules(URL).length + 8);
    expect(p.d.startsWith('M4 4h7')).toBe(true);
  });
});
