import { describe, expect, it } from 'vitest';
import { spokenText } from '@/lib/speech/ttsText';
import { renderReply } from '@/lib/dialog/replies';

describe('text for the server voice', () => {
  it('says amounts with "rupaye" instead of dropping ₹', () => {
    expect(spokenText('रमेश का कुल बाकी ₹1,350।', 'hi')).toBe('रमेश का कुल बाकी 1350 रुपये।');
    expect(spokenText('कुल ₹1,35,000 बाकी है।', 'hi')).toBe('कुल 135000 रुपये बाकी है।');
    expect(spokenText('रमेशकडे एकूण ₹850 बाकी।', 'mr')).toBe('रमेशकडे एकूण 850 रुपये बाकी।');
  });

  it('leaves plain numbers for Piper to read as words', () => {
    expect(spokenText('650 तय, 200 मिले, 450 बाकी। सही है?', 'hi')).toBe('650 तय, 200 मिले, 450 बाकी। सही है?');
  });

  it('works on real replies', () => {
    const line = renderReply('balanceOne', { contractor: { deva: 'रमेश', roman: 'Ramesh' }, total: '₹1,350', days: { deva: 'तीन', roman: 'teen' } }).deva;
    expect(spokenText(line, 'hi')).toBe('रमेश ठेकेदार का कुल 1350 रुपये बाकी है, तीन दिन का।');
  });
});
