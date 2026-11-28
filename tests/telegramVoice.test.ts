// Telegram voice notes: downloaded, heard by Sarvam (optional), shown back, then the same conversation.
// fetch is mocked: nothing here talks to Telegram or Sarvam.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TgReply, TgUpdate } from '@/lib/store/telegram';

const TOKEN = '123456:TEST_token_not_real_abcdefghij';
let id = 1;
const msg = (chat: number, m: Partial<NonNullable<TgUpdate['message']>>): TgUpdate => ({
  update_id: id++,
  message: { message_id: id, from: { id: chat, language_code: 'hi' }, chat: { id: chat, type: 'private' }, ...m },
});

let heard = 'Ramesh ka kitna baaki hai';
const calls: Array<{ url: string; init?: RequestInit }> = [];
const fakeFetch = vi.fn(async (url: string | URL, init?: RequestInit) => {
  const u = String(url);
  calls.push({ url: u, init });
  if (u.endsWith('/getFile')) return Response.json({ ok: true, result: { file_path: 'voice/file_7.oga', file_size: 4000 } });
  if (u.includes('/file/bot')) return new Response(new Uint8Array(4000));
  if (u.startsWith('https://api.sarvam.ai/')) return Response.json({ request_id: 'r1', transcript: heard, language_code: 'hi-IN' });
  return Response.json({ ok: false });
});

describe('Telegram voice notes', () => {
  let tg: typeof import('@/lib/store/telegram');
  const voice = (chat: number, duration = 4) => tg.telegramUpdate(msg(chat, { voice: { file_id: 'F1', duration, mime_type: 'audio/ogg' } })) as Promise<TgReply>;

  beforeAll(async () => {
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mh-tgv-'));
    vi.stubGlobal('fetch', fakeFetch);
    tg = await import('@/lib/store/telegram');
    // Link chat 404 to Raju's number (Telegram-verified own contact).
    await tg.telegramUpdate(msg(404, { contact: { phone_number: '+919800000001', user_id: 404 } }));
    await tg.telegramUpdate(msg(404, { text: 'nahi' }));
  });
  beforeEach(() => {
    calls.length = 0;
    process.env.TELEGRAM_BOT_TOKEN = TOKEN;
    process.env.SARVAM_API_KEY = 'test-sarvam-key';
    heard = 'Ramesh ka kitna baaki hai';
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.SARVAM_API_KEY;
  });

  it('shows what it heard, then answers like a typed message', async () => {
    const r = await voice(404);
    expect(r.text.startsWith('🎙️ <i>“Ramesh ka kitna baaki hai”</i>')).toBe(true);
    expect(r.text).toContain('बाकी');
    const sarvam = calls.find((c) => c.url === 'https://api.sarvam.ai/speech-to-text');
    expect(sarvam?.init?.headers).toEqual({ 'api-subscription-key': 'test-sarvam-key' });
    const form = sarvam?.init?.body as FormData;
    expect(form.get('model')).toBe('saaras:v4');
    expect(form.get('mode')).toBe('transcribe');
    expect(form.get('language_code')).toBe('hi-IN');
    expect(form.get('file')).toBeInstanceOf(Blob);
  });

  it('still saves a spoken day only after “हाँ”', async () => {
    heard = 'aaj Ramesh ki Borivali site pe kaam kiya 650 tay 200 mile';
    const { readDB } = await import('@/lib/store/db');
    const before = (await readDB()).entries.length;
    const r = await voice(404);
    expect(r.text).toContain('सही है?');
    expect((await readDB()).entries.length).toBe(before);
    expect((await tg.telegramUpdate(msg(404, { text: 'हाँ' })) as TgReply).text).toContain('लिख लिया');
    expect((await readDB()).entries.length).toBe(before + 1);
  });

  it('asks for text when voice notes are not set up', async () => {
    delete process.env.SARVAM_API_KEY;
    expect((await voice(404)).text).toContain('लिखा हुआ संदेश');
    expect(calls).toEqual([]);
  });

  it('refuses notes over 30 seconds without downloading them', async () => {
    expect((await voice(404, 45)).text).toContain('30 सेकंड');
    expect(calls).toEqual([]);
  });

  it('says so when nothing could be made out', async () => {
    heard = '   ';
    expect((await voice(404)).text).toContain('आवाज़ साफ़ नहीं आई');
  });

  it('asks an unlinked chat for its number first', async () => {
    expect((await voice(909)).text).toContain('मेरा नंबर भेजिए');
    expect(calls).toEqual([]);
  });
});
