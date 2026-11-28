// The Telegram line: link your own number, then the same conversation as the app and the phone line.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TgReply, TgUpdate } from '@/lib/store/telegram';

const RAJU = '+919800000001';
let id = 1;
const msg = (chat: number, m: Partial<NonNullable<TgUpdate['message']>>, from = chat): TgUpdate => ({
  update_id: id++,
  message: { message_id: id, from: { id: from, language_code: 'hi' }, chat: { id: chat, type: 'private' }, ...m },
});

describe('the Telegram line', () => {
  let tg: typeof import('@/lib/store/telegram');
  let route: { POST: (req: Request) => Promise<Response> };
  const say = async (chat: number, text: string) => (await tg.telegramUpdate(msg(chat, { text }))) as TgReply;

  beforeAll(async () => {
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mh-tg-'));
    tg = await import('@/lib/store/telegram');
    route = await import('@/app/api/telegram/route');
  });
  afterAll(() => {
    delete process.env.TELEGRAM_ALLOW_UNSIGNED;
    delete process.env.TELEGRAM_WEBHOOK_SECRET;
  });

  it('asks an unknown chat to share its number, with the contact button', async () => {
    const r = await say(101, 'namaste');
    expect(r.text).toContain('मेरा नंबर भेजिए');
    expect(r.reply_markup).toMatchObject({ keyboard: [[{ request_contact: true }]] });
  });

  it('accepts only the sender’s own number', async () => {
    const other = (await tg.telegramUpdate(msg(101, { contact: { phone_number: RAJU, user_id: 999 } }))) as TgReply;
    expect(other.text).toContain('सिर्फ़ अपना नंबर');
    const { readDB } = await import('@/lib/store/db');
    expect((await readDB()).links ?? []).toEqual([]);
  });

  it('links the number and greets the worker', async () => {
    const r = (await tg.telegramUpdate(msg(101, { contact: { phone_number: '9800000001', user_id: 101 } }))) as TgReply;
    expect(r.text).toContain('नमस्ते राजू जी');
    expect(r.text).toContain('<i>Namaste Raju ji'); // the Roman line under the Devanagari
    const { readDB } = await import('@/lib/store/db');
    expect((await readDB()).links).toEqual([expect.objectContaining({ channel: 'telegram', id: '101', phone: RAJU })]);
  });

  it('saves a day only after “haan”, with yes/no buttons while it asks', async () => {
    await say(101, 'nahi'); // the start-of-call question, if any
    const { readDB } = await import('@/lib/store/db');
    const before = (await readDB()).entries.length;
    const read = await say(101, 'aaj Ramesh ki Borivali site pe kaam kiya 650 tay 200 mile');
    expect(read.text).toContain('सही है?');
    expect(read.reply_markup).toMatchObject({ keyboard: [[{ text: 'हाँ' }, { text: 'नहीं' }]] });
    expect((await readDB()).entries.length).toBe(before);
    const yes = await say(101, 'हाँ');
    expect(yes.text).toContain('लिख लिया');
    expect(yes.reply_markup).toEqual({ remove_keyboard: true });
    const after = (await readDB()).entries;
    expect(after.length).toBe(before + 1);
    expect(after.at(-1)).toMatchObject({ kind: 'work', agreed: 650, paid: 200 });
    expect(after.at(-1)?.hash).toBeTruthy();
  });

  it('answers questions in the same conversation', async () => {
    expect((await say(101, 'Ramesh ka kitna baaki hai')).text).toContain('बाकी');
  });

  it('asks for a typed PIN when the diary is locked', async () => {
    const { mutateDB } = await import('@/lib/store/db');
    const { pinHash } = await import('@/lib/store/auth');
    await mutateDB((db) => {
      const w = db.workers.find((x) => x.phone === RAJU)!;
      w.pinHash = pinHash(w.id, '4321');
    });
    expect((await say(101, '/start')).text).toContain('पिन बोलिए');
    expect((await say(101, '1111')).text).toContain('पिन गलत है');
    expect((await say(101, '4321')).text).toContain('नमस्ते राजू जी');
  });

  it('ignores group chats, and asks for text instead of voice notes', async () => {
    expect(await tg.telegramUpdate({ update_id: id++, message: { message_id: 1, from: { id: 5 }, chat: { id: -5, type: 'group' }, text: 'hi' } })).toBeNull();
    expect((await tg.telegramUpdate(msg(101, {}))) as TgReply).toMatchObject({ text: expect.stringContaining('लिखा हुआ संदेश') });
  });

  it('unlinks on /unlink', async () => {
    expect((await say(101, '/unlink')).text).toContain('हटा दिया');
    expect((await say(101, 'Ramesh ka kitna baaki hai')).text).toContain('मेरा नंबर भेजिए');
  });

  it('is closed without the webhook secret', async () => {
    const post = (headers: Record<string, string>) =>
      route.POST(new Request('http://localhost/api/telegram', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(msg(202, { text: 'hi' })) }));
    expect((await post({})).status).toBe(403);
    process.env.TELEGRAM_WEBHOOK_SECRET = 'a-long-test-secret-1234';
    expect((await post({ 'X-Telegram-Bot-Api-Secret-Token': 'wrong-secret-0000000' })).status).toBe(403);
    const ok = await post({ 'X-Telegram-Bot-Api-Secret-Token': 'a-long-test-secret-1234' });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ method: 'sendMessage', chat_id: 202 });
  });
});
