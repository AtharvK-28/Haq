import { describe, expect, it } from 'vitest';
import { wordsToNumber } from '@/lib/parser';
import { romanToDeva, devaToRoman } from '@/lib/parser/translit';
import { nameSimilarity } from '@/lib/parser/fuzzy';

describe('number words', () => {
  it.each<[string, number]>([
    ['dedh hazaar', 1500],
    ['ढाई सौ', 250],
    ['saade chhe sau', 650],
    ['साढ़े छह सौ', 650],
    ['six fifty', 650],
    ['seven hundred', 700],
    ['one thousand two hundred', 1200],
    ['two hundred fifty', 250],
    ['do sau pachas', 250],
    ['सवा सौ', 125],
    ['paune do sau', 175],
    ['650', 650],
    ['६५०', 650],
    ['1.2k', 1200],
    ['6 sau', 600],
    ['hazaar', 1000],
    ['do hazaar paanch sau', 2500],
    ['शंभर', 100],
    ['साडे तीन हजार', 3500],
    ['twenty five', 25],
  ])('%s → %d', (text, n) => {
    expect(wordsToNumber(text)).toBe(n);
  });

  it('rejects non-numbers', () => {
    expect(wordsToNumber('ramesh')).toBeNull();
    expect(wordsToNumber('so')).toBeNull();
    expect(wordsToNumber('650 200')).toBeNull(); // two separate numbers
  });
});

describe('transliteration and similarity', () => {
  it('Devanagari → Roman', () => {
    expect(devaToRoman('रमेश')).toBe('ramesh');
    expect(devaToRoman('बोरीवली')).toBe('borivali');
    expect(devaToRoman('अंधेरी')).toBe('andheri');
  });
  it('Roman → Devanagari', () => {
    expect(romanToDeva('ramesh')).toBe('रमेश');
    expect(romanToDeva('suresh')).toBe('सुरेश');
    expect(romanToDeva('raju')).toBe('रजू');
  });
  it('name similarity', () => {
    expect(nameSimilarity('Ramesh', 'रमेश')).toBe(1);
    expect(nameSimilarity('Rameshji', 'Ramesh')).toBe(1);
    expect(nameSimilarity('Ramesh', 'Ramehs')).toBeGreaterThan(0.8);
    expect(nameSimilarity('Ramesh', 'Mahesh')).toBeLessThan(0.8);
  });
});
