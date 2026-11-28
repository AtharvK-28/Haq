// What the screen reads aloud when tapped: the total and single entries, in the call's words.
import { describe, expect, it } from 'vitest';
import { entryLine, totalLine } from '@/lib/speakLines';
import type { Entry } from '@/lib/types';

const ramesh = { name: 'Ramesh', aliases: ['रमेश'] };
const suresh = { name: 'Suresh', aliases: ['सुरेश'] };

describe('read aloud', () => {
  it('the total, with who owes what', () => {
    expect(totalLine('hi', 1200, [{ c: ramesh, amount: 900 }, { c: suresh, amount: 300 }])).toEqual({
      deva: 'कुल ₹1,200 बाकी है। रमेश का ₹900, सुरेश का ₹300।',
      roman: 'Kul ₹1,200 baaki hai. Ramesh ka ₹900, Suresh ka ₹300.',
    });
    expect(totalLine('mr', 900, [{ c: ramesh, amount: 900 }]).deva).toContain('रमेशकडे ₹900');
    expect(totalLine('en', 900, [{ c: ramesh, amount: 900 }]).roman).toContain('₹900 from Ramesh');
    expect(totalLine('hi', 0, []).roman).toContain('Abhi koi paisa baaki nahi');
  });
  it('an entry, as the call would say it', () => {
    const e = { id: 'x', workerId: 'w', contractorId: 'c', kind: 'work', date: '2026-11-26', agreed: 650, paid: 200, transcript: '', confirmed: true, createdAt: '' } as Entry;
    expect(entryLine(e, ramesh, 'hi', '2026-11-27')).toEqual({ deva: 'कल, रमेश, ₹650 तय, ₹200 मिले', roman: 'Kal, Ramesh, ₹650 tay, ₹200 mile' });
    expect(entryLine({ ...e, kind: 'payment', agreed: 0, paid: 500 }, ramesh, 'hi', '2026-11-27').roman).toBe('Kal, Ramesh se ₹500 mile');
  });
});
