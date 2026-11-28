// Contractor badges: the first letter as written, one colour each, the name in the worker's script.
import { describe, expect, it } from 'vitest';
import { whoInitial, whoName, whoTone, WHO_TONES } from '@/lib/who';
import { devaToRoman } from '@/lib/parser/translit';

describe('who', () => {
  it('takes the first written letter, with its joined consonants and vowel sign', () => {
    expect(whoInitial('रमेश')).toBe('र');
    expect(whoInitial('सुरेश')).toBe('सु');
    expect(whoInitial('प्रकाश')).toBe('प्र');
    expect(whoInitial('सुरेंद्र')).toBe('सु');
    expect(whoInitial('इमरान')).toBe('इ');
    expect(whoInitial('Ramesh')).toBe('R');
  });
  it('gives contractors different colours in the order they were added', () => {
    const cs = Array.from({ length: 7 }, (_, i) => ({ id: `c${i}` }));
    expect(cs.slice(0, WHO_TONES).map((c) => whoTone(c.id, cs))).toEqual([0, 1, 2, 3, 4, 5]);
    expect(whoTone('c6', cs)).toBe(0); // wraps after six
    expect(whoTone('elsewhere', cs)).toBe(whoTone('elsewhere', cs)); // stable for unknown ids
  });
  it('shows the name in the worker’s script', () => {
    const c = { name: 'Ramesh', aliases: ['रमेश'] };
    expect(whoName(c, 'hi')).toBe('रमेश');
    expect(whoName(c, 'mr')).toBe('रमेश');
    expect(whoName(c, 'en')).toBe('Ramesh');
  });
  it('keeps the final "a" after a conjunct: सुरेंद्र is Surendra, not Surendr', () => {
    expect(devaToRoman('सुरेंद्र')).toBe('surendra');
    expect(devaToRoman('मिश्र')).toBe('mishra');
    expect(devaToRoman('रमेश')).toBe('ramesh');
    expect(devaToRoman('प्रकाश')).toBe('prakash');
  });
});
