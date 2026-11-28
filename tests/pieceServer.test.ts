// Piece rate through a server line (Telegram): read back, saved only after "haan", stored with the
// measure and rate, and the chain still verifies. No network: no bot token, replies come back inline.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { TgReply, TgUpdate } from '@/lib/store/telegram';

let id = 1;
const msg = (chat: number, text: string): TgUpdate => ({
  update_id: id++,
  message: { message_id: id, from: { id: chat, language_code: 'hi' }, chat: { id: chat, type: 'private' }, text },
});

describe('piece rate on the Telegram line', () => {
  let tg: typeof import('@/lib/store/telegram');
  let store: typeof import('@/lib/store/db');
  let chain: typeof import('@/lib/chain');

  beforeAll(async () => {
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mh-piece-'));
    delete process.env.TELEGRAM_BOT_TOKEN;
    tg = await import('@/lib/store/telegram');
    store = await import('@/lib/store/db');
    chain = await import('@/lib/chain');
    await tg.telegramUpdate({ update_id: id++, message: { message_id: 1, from: { id: 707 }, chat: { id: 707, type: 'private' }, contact: { phone_number: '+919800000001', user_id: 707 } } });
    await tg.telegramUpdate(msg(707, 'nahi'));
  });

  it('reads back, saves on "haan", and seals the measure and rate', async () => {
    const back = (await tg.telegramUpdate(msg(707, 'aaj Ramesh ki Borivali site pe 200 square foot tile lagaya, 15 rupaye foot, 1000 mile'))) as TgReply;
    expect(back.text).toContain('200 स्क्वेयर फ़ुट, 15 रुपये फ़ुट');
    const before = (await store.readDB()).entries.filter((e) => e.pieceQty).length;
    expect(before).toBe(0);
    await tg.telegramUpdate(msg(707, 'haan'));
    const db = await store.readDB();
    const saved = db.entries.filter((e) => e.pieceQty);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ kind: 'work', agreed: 3000, paid: 1000, pieceQty: 200, pieceUnit: 'sqft', pieceRate: 15 });
    const mine = db.entries.filter((e) => e.workerId === saved[0].workerId);
    expect(chain.verifyChain(mine).ok).toBe(true);
    // Changing the measure afterwards breaks the seal.
    const tampered = mine.map((e) => (e.id === saved[0].id ? { ...e, pieceQty: 150 } : e));
    expect(chain.verifyChain(tampered).ok).toBe(false);
  });
});
