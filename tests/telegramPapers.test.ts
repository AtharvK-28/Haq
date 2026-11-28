// Papers in the chat: when a conversation makes a letter or claim file, the reply comes first, then
// the paper as a self-contained HTML file. fetch is mocked: nothing reaches Telegram.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TgReply, TgUpdate } from '@/lib/store/telegram';
import { paperHtml } from '@/lib/paperHtml';
import { buildLetter } from '@/lib/letter';
import { seedDB } from '@/lib/seed';

const TOKEN = '123456:TEST_token_not_real_abcdefghij';
let id = 1;
const msg = (chat: number, text: string): TgUpdate => ({
  update_id: id++,
  message: { message_id: id, from: { id: chat, language_code: 'hi' }, chat: { id: chat, type: 'private' }, text },
});

const sent: Array<{ method: string; body: unknown }> = [];
const fakeFetch = vi.fn(async (url: string | URL, init?: RequestInit) => {
  const method = String(url).split('/').pop() ?? '';
  sent.push({ method, body: init?.body instanceof FormData ? init.body : JSON.parse(String(init?.body ?? '{}')) });
  return Response.json({ ok: true, result: {} });
});

describe('papers in the chat', () => {
  let tg: typeof import('@/lib/store/telegram');

  beforeAll(async () => {
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mh-tgp-'));
    vi.stubGlobal('fetch', fakeFetch);
    tg = await import('@/lib/store/telegram');
    await tg.telegramUpdate({ update_id: id++, message: { message_id: 1, from: { id: 505 }, chat: { id: 505, type: 'private' }, contact: { phone_number: '+919800000001', user_id: 505 } } });
    await tg.telegramUpdate(msg(505, 'nahi'));
  });
  beforeEach(() => {
    sent.length = 0;
    process.env.TELEGRAM_BOT_TOKEN = TOKEN;
    process.env.PUBLIC_URL = 'https://haq.example.in';
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.PUBLIC_URL;
  });

  it('sends the reply, then the complaint letter as a file', async () => {
    const r = await tg.telegramUpdate(msg(505, 'Ramesh ki shikayat banao'));
    expect(r).toBeNull(); // delivered directly, in order
    expect(sent.map((s) => s.method)).toEqual(['sendMessage', 'sendDocument']);
    expect((sent[0].body as { text: string }).text).toContain('शिकायत पत्र बना दिया');
    const form = sent[1].body as FormData;
    expect(form.get('chat_id')).toBe('505');
    expect(String(form.get('caption'))).toContain('शिकायत पत्र · Ramesh');
    const file = form.get('document') as File;
    expect(file.name).toMatch(/^complaint-ramesh-\d{4}-\d{2}-\d{2}\.html$/);
    const html = await file.text();
    expect(html).toContain('<html lang="hi">');
    expect(html).toContain('रमेश');
    expect(html).toMatch(/MH-[0-9A-F]{4}-[0-9A-F]{4}/);
    expect(html).toContain('https://haq.example.in/verify?code=MH-');
    expect(html).toContain('<svg'); // the QR code, with a public address
  });

  it('without the bot token, just replies as before', async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    const r = (await tg.telegramUpdate(msg(505, 'Ramesh ki shikayat banao'))) as TgReply;
    expect(r.text).toContain('शिकायत पत्र बना दिया');
    expect(sent).toEqual([]);
  });

  it('a plain answer is not a paper', async () => {
    const r = (await tg.telegramUpdate(msg(505, 'Ramesh ka kitna baaki hai'))) as TgReply;
    expect(r.text).toContain('बाकी');
    expect(sent).toEqual([]);
  });
});

describe('the paper file', () => {
  const db = seedDB('2026-11-27');
  const ramesh = db.contractors.find((c) => c.name === 'Ramesh')!;
  const letter = buildLetter({ worker: db.workers[0], contractor: ramesh, entries: db.entries, today: '2026-11-27', code: 'MH-TEST-0001' }, 'en');
  it('escapes everything, and leaves out the QR without a public address', () => {
    const html = paperHtml({ kind: 'claim', letter: { ...letter, subject: '<script>alert(1)</script>' }, phone: '+919800000001#2', code: 'MH-TEST-0001', lang: 'en' });
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('#2'); // only the number
    expect(html).toContain('Claim file for the labour office');
  });
});
