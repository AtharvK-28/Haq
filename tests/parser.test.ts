import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { seedDB } from '@/lib/seed';
import type { ParseContext } from '@/lib/types';

const TODAY = '2026-11-27';
const ctx: ParseContext = { contractors: seedDB(TODAY).contractors, today: TODAY };

describe('parser: TRD §6 required cases', () => {
  it('logs a full work day (Roman)', () => {
    const r = parse('Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile', ctx);
    expect(r.intent).toBe('LOG_WORK');
    expect(r.fields).toMatchObject({ contractor: 'Ramesh', site: 'Borivali', agreed: 650, paid: 200, date: TODAY });
    expect(r.missing).toEqual([]);
    expect(r.match?.status).toBe('auto');
  });

  it('logs a full work day (Devanagari)', () => {
    const r = parse('आज रमेश ठेकेदार की बोरीवली साइट पे काम किया 650 तय हुआ 200 मिले', ctx);
    expect(r.intent).toBe('LOG_WORK');
    expect(r.fields).toMatchObject({ contractor: 'Ramesh', site: 'Borivali', agreed: 650, paid: 200, date: TODAY });
    expect(r.deva).toMatchObject({ contractor: 'रमेश', site: 'बोरीवली' });
  });

  it('handles yesterday, number words and a missing paid amount', () => {
    const r = parse('kal suresh ke yahan kaam kiya saade chhe sau tay', ctx);
    expect(r.intent).toBe('LOG_WORK');
    expect(r.fields).toMatchObject({ contractor: 'Suresh', agreed: 650, date: '2026-11-26' });
    expect(r.fields.paid).toBeUndefined();
    expect(r.missing).toEqual(['paid']);
  });

  it('logs a payment (Roman)', () => {
    const r = parse('Ramesh ne 500 diye', ctx);
    expect(r.intent).toBe('LOG_PAYMENT');
    expect(r.fields).toMatchObject({ contractor: 'Ramesh', paid: 500 });
  });

  it('logs a payment (Devanagari number words)', () => {
    const r = parse('सुरेश ने दो सौ दिए', ctx);
    expect(r.intent).toBe('LOG_PAYMENT');
    expect(r.fields).toMatchObject({ contractor: 'Suresh', paid: 200 });
  });

  it('asks the balance for one contractor', () => {
    const r = parse('Ramesh ka kitna baaki hai', ctx);
    expect(r.intent).toBe('ASK_BALANCE');
    expect(r.fields.contractor).toBe('Ramesh');
  });

  it('asks the total balance', () => {
    const r = parse('kul kitna baaki hai', ctx);
    expect(r.intent).toBe('ASK_BALANCE');
    expect(r.fields.contractor).toBeUndefined();
  });

  it('makes a record', () => {
    expect(parse('record banao', ctx).intent).toBe('MAKE_RECORD');
    expect(parse('रिकॉर्ड बनाओ', ctx).intent).toBe('MAKE_RECORD');
    const r = parse('Ramesh ka record bana do', ctx);
    expect(r.intent).toBe('MAKE_RECORD');
    expect(r.fields.contractor).toBe('Ramesh');
  });

  it.each(['haan', 'हाँ', 'हां', 'sahi hai', 'theek hai', 'सही है', 'ha'])('"%s" is CONFIRM_YES', (t) => {
    expect(parse(t, ctx).intent).toBe('CONFIRM_YES');
  });

  it.each(['nahi', 'नहीं', 'galat', 'गलत है'])('"%s" is CONFIRM_NO', (t) => {
    expect(parse(t, ctx).intent).toBe('CONFIRM_NO');
  });

  it('corrects a number', () => {
    const r = parse('650 nahi 600', { ...ctx, draft: { kind: 'work', agreed: 650, paid: 200 } });
    expect(r.intent).toBe('CORRECTION');
    expect(r.fields.correction).toEqual({ field: 'agreed', from: 650, to: 600 });
  });

  it('corrects the paid amount when it matches the draft', () => {
    const r = parse('नहीं, २०० नहीं ३००', { ...ctx, draft: { kind: 'work', agreed: 650, paid: 200 } });
    expect(r.intent).toBe('CORRECTION');
    expect(r.fields.correction).toEqual({ field: 'paid', from: 200, to: 300 });
  });

  it('corrects a site', () => {
    const r = parse('Borivali nahi Andheri', { ...ctx, draft: { kind: 'work', contractor: 'Ramesh', site: 'Borivali' } });
    expect(r.intent).toBe('CORRECTION');
    expect(r.fields.correction).toMatchObject({ field: 'site', to: 'Andheri' });
  });

  it('understands English number words', () => {
    const r = parse('six fifty tay two hundred mile ramesh ki site', ctx);
    expect(r.intent).toBe('LOG_WORK');
    expect(r.fields).toMatchObject({ agreed: 650, paid: 200, contractor: 'Ramesh' });
  });

  it('fuzzy-matches honorific names', () => {
    const r = parse('rameshji ne 300 diye', ctx);
    expect(r.intent).toBe('LOG_PAYMENT');
    expect(r.fields.contractor).toBe('Ramesh');
    expect(r.match).toMatchObject({ id: 'c_ramesh', status: 'auto' });
  });

  it('returns UNKNOWN for gibberish', () => {
    expect(parse('asdf qwer', ctx).intent).toBe('UNKNOWN');
    expect(parse('', ctx).intent).toBe('UNKNOWN');
  });
});

describe('parser: extra robustness', () => {
  it('treats "paise nahi mile" as paid 0', () => {
    const r = parse('Ramesh ki site pe kaam kiya 650 tay paise nahi mile', ctx);
    expect(r.intent).toBe('LOG_WORK');
    expect(r.fields).toMatchObject({ agreed: 650, paid: 0 });
  });

  it('flags a new contractor', () => {
    const r = parse('Mahesh ne 400 diye', ctx);
    expect(r.fields.contractor).toBe('Mahesh');
    expect(r.match?.status).toBe('new');
  });

  it('assigns two unmarked numbers: larger agreed, smaller paid', () => {
    const r = parse('Ramesh ki site pe kaam kiya 200 650', ctx);
    expect(r.fields).toMatchObject({ agreed: 650, paid: 200 });
  });

  it('answers slot questions', () => {
    expect(parse('saat sau', { ...ctx, expect: 'agreed' }).fields.agreed).toBe(700);
    expect(parse('kuch nahi', { ...ctx, expect: 'paid' }).fields.paid).toBe(0);
    expect(parse('Ramesh', { ...ctx, expect: 'contractor' }).fields.contractor).toBe('Ramesh');
    expect(parse('Mahesh', { ...ctx, expect: 'contractor' }).fields.contractor).toBe('Mahesh');
  });

  it('reads a spoken name during onboarding', () => {
    expect(parse('Mera naam Raju hai', { ...ctx, onboarding: true }).fields.name).toBe('Raju');
    expect(parse('मेरा नाम राजू है', { ...ctx, onboarding: true }).fields.name).toBe('Raju');
    expect(parse('Sunita', { ...ctx, onboarding: true })).toMatchObject({ intent: 'GIVE_NAME', fields: { name: 'Sunita' } });
  });

  it('handles day-before and Devanagari digits with rupee signs', () => {
    const r = parse('परसों रमेश की साइट पे काम किया ₹७०० तय', ctx);
    expect(r.fields).toMatchObject({ agreed: 700, date: '2026-11-25', contractor: 'Ramesh' });
  });

  it('corrects the date', () => {
    const r = parse('aaj nahi kal', { ...ctx, draft: { kind: 'work' } });
    expect(r.fields.correction).toMatchObject({ field: 'date', to: '2026-11-26' });
  });
});
