// Reminders pushed into linked Telegram chats: the evening one and complaint hearings, each sent once,
// never after /remind_off. Times are fixed; fetch is mocked, so nothing reaches Telegram.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { remindersDue } from '@/lib/store/telegramReminders';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import type { DB, Entry } from '@/lib/types';

const TODAY = '2026-11-27';
/** A moment in India: "2026-11-27 19:30" → the UTC instant. */
const ist = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+05:30`);

type Link = NonNullable<DB['links']>[number];
function db(extra: Partial<Link> = {}, entries: Entry[] = []): DB {
  const d = seedDB(TODAY);
  d.entries.push(...entries);
  d.links = [{ channel: 'telegram', id: '777', phone: DEMO_PHONE, at: `${TODAY}T08:00:00Z`, ...extra }];
  return d;
}
const hearing = (date: string): Entry => ({
  id: 'h1', workerId: seedDB(TODAY).workers[0].id, contractorId: 'c_ramesh', kind: 'complaint', stage: 'filed', office: 'labour',
  dueDate: date, date: '2026-11-20', agreed: 0, paid: 0, transcript: '', confirmed: true, createdAt: '2026-11-20T10:00:00Z',
});

describe('what is due', () => {
  it('the evening reminder after 7 pm, only when nothing was logged that day', () => {
    const logged: Entry = { ...hearing('2026-12-30'), id: 'nw', kind: 'nowork', contractorId: '', date: '2026-11-28', createdAt: '2026-11-28T09:00:00Z' };
    delete logged.stage;
    delete logged.office;
    delete logged.dueDate;
    expect(remindersDue(db({}, [logged]), ist('2026-11-28', '19:30'))).toEqual([]);
    const due = remindersDue(db(), ist('2026-11-28', '19:30'));
    expect(due).toEqual([expect.objectContaining({ chatId: 777, key: 'evening:2026-11-28' })]);
    expect(due[0].text).toContain('आज का हिसाब लिखवाया?');
    expect(due[0].text).toContain('/remind_off');
  });
  it('not before 7 pm, not late at night, not twice, not when switched off', () => {
    expect(remindersDue(db(), ist('2026-11-28', '18:59'))).toEqual([]);
    expect(remindersDue(db(), ist('2026-11-28', '22:30'))).toEqual([]);
    expect(remindersDue(db({ sent: ['evening:2026-11-28'] }), ist('2026-11-28', '20:00'))).toEqual([]);
    expect(remindersDue(db({ quiet: true }), ist('2026-11-28', '20:00'))).toEqual([]);
  });
  it('a hearing: the evening before (from 6 pm) and the morning of (from 7 am)', () => {
    const e = [hearing('2026-12-05')];
    expect(remindersDue(db({}, e), ist('2026-12-04', '17:00')).map((r) => r.key)).toEqual([]);
    const eve = remindersDue(db({}, e), ist('2026-12-04', '18:30'));
    expect(eve[0]).toMatchObject({ key: 'hearing:2026-12-05:tomorrow' });
    expect(eve[0].text).toContain('कल रमेश ठेकेदार वाले मामले की सुनवाई है');
    const morning = remindersDue(db({ sent: ['hearing:2026-12-05:tomorrow'] }, e), ist('2026-12-05', '07:15'));
    expect(morning.map((r) => r.key)).toContain('hearing:2026-12-05:today');
  });
});

describe('sending', () => {
  const sent: Array<Record<string, unknown>> = [];
  beforeAll(() => {
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mh-tgr-'));
    vi.stubGlobal('fetch', vi.fn(async (_url: string | URL, init?: RequestInit) => {
      sent.push(JSON.parse(String(init?.body)));
      return Response.json({ ok: true, result: {} });
    }));
  });
  beforeEach(() => {
    sent.length = 0;
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_token_not_real_abcdefghij';
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    delete process.env.TELEGRAM_BOT_TOKEN;
  });

  it('sends each reminder once, and /remind_off stops them', async () => {
    const { mutateDB } = await import('@/lib/store/db');
    const { reminderTick } = await import('@/lib/store/telegramReminders');
    await mutateDB((d) => {
      d.links = [{ channel: 'telegram', id: '777', phone: DEMO_PHONE, at: `${TODAY}T08:00:00Z` }];
    });
    const evening = new Date(Date.now() + 3 * 86_400_000); // a day with nothing logged
    evening.setUTCHours(14, 0, 0, 0); // 19:30 IST
    expect(await reminderTick(evening)).toBe(1);
    expect(sent[0]).toMatchObject({ chat_id: 777, parse_mode: 'HTML' });
    expect(await reminderTick(evening)).toBe(0); // remembered

    const tg = await import('@/lib/store/telegram');
    await tg.telegramUpdate({ update_id: 1, message: { message_id: 1, from: { id: 777 }, chat: { id: 777, type: 'private' }, text: '/remind_off' } });
    const next = new Date(evening.getTime() + 86_400_000);
    expect(await reminderTick(next)).toBe(0);
    await tg.telegramUpdate({ update_id: 2, message: { message_id: 2, from: { id: 777 }, chat: { id: 777, type: 'private' }, text: '/remind_on' } });
    expect(await reminderTick(next)).toBe(1);
  });

  it('does nothing without the bot token', async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    const { reminderTick } = await import('@/lib/store/telegramReminders');
    expect(await reminderTick(new Date())).toBe(0);
    expect(sent).toEqual([]);
  });
});
