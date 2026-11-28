// Reminders pushed into linked Telegram chats (server only): the evening "aaj ka hisaab?" when nothing
// was logged, and a complaint hearing the evening before and on the morning of. Each is sent once
// (remembered on the chat's link), only with the bot token set, and never after /remind_off.

import type { DB, Lang } from '../types';
import { mutateDB, readDB } from './db';
import { workerByPhone } from './queries';
import { botToken, tgCall } from './telegramApi';
import { loggedOn, REMIND_HOUR } from '../reminder';
import { hearingNudge } from '../complaints';
import { renderReply, replyLang } from '../dialog/replies';
import { devaName } from '../parser';
import { todayIST } from '../today';

const EVENING_UNTIL = 22; // don't remind late at night
const HEARING_MORNING = 7;
const HEARING_EVENING = 18;
const TICK_MS = 10 * 60 * 1000;

const EVENING: Record<Lang, string> = {
  hi: 'आज का हिसाब लिखवाया? एक लाइन लिखिए या बोलकर भेजिए, जैसे: आज रमेश की साइट पे काम किया, 650 तय, 200 मिले।',
  mr: 'आजचा हिशोब नोंदवला का? एक ओळ लिहा किंवा बोलून पाठवा, जसं: आज रमेशकडे काम केलं, 650 ठरले, 200 मिळाले.',
  en: 'Did you log today’s work? Type one line or send a voice note, like: worked for Ramesh today, 650 agreed, 200 received.',
};
const OFF: Record<Lang, string> = {
  hi: 'याद दिलाना बंद करने के लिए: /remind_off',
  mr: 'आठवण बंद करण्यासाठी: /remind_off',
  en: 'To stop reminders: /remind_off',
};

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The hour of the day in India. */
function hourIST(now: Date): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(now));
}

export interface DueReminder {
  chatId: number;
  /** Remembered on the link once sent, so it is sent once. */
  key: string;
  text: string;
}

/** What to send right now. Pure over the data. */
export function remindersDue(db: DB, now: Date): DueReminder[] {
  const day = todayIST(now);
  const hour = hourIST(now);
  const out: DueReminder[] = [];
  for (const link of db.links ?? []) {
    if (link.channel !== 'telegram' || link.quiet) continue;
    const w = workerByPhone(db, link.phone);
    if (!w) continue;
    const sent = new Set(link.sent ?? []);
    const entries = db.entries.filter((e) => e.workerId === w.id);
    const lang = replyLang(w.lang);
    const chatId = Number(link.id);

    const h = hearingNudge(entries, day);
    const c = h ? db.contractors.find((x) => x.id === h.contractorId && x.workerId === w.id) : undefined;
    if (h && c && ((h.when === 'today' && hour >= HEARING_MORNING) || (h.when === 'tomorrow' && hour >= HEARING_EVENING))) {
      const key = `hearing:${h.date}:${h.when}`;
      if (!sent.has(key)) {
        const b = renderReply(h.when === 'today' ? 'hearingToday' : 'hearingTomorrow', { contractor: { roman: c.name, deva: devaName(c.name, c.aliases) } }, lang);
        out.push({ chatId, key, text: lang === 'en' ? esc(b.roman) : `${esc(b.deva)}\n<i>${esc(b.roman)}</i>` });
      }
    }

    const key = `evening:${day}`;
    if (hour >= REMIND_HOUR && hour < EVENING_UNTIL && !sent.has(key) && !loggedOn(entries, day)) {
      out.push({ chatId, key, text: `${esc(EVENING[lang])}\n\n<i>${esc(OFF[lang])}</i>` });
    }
  }
  return out;
}

/** Send what is due and remember it. Returns how many were sent. */
export async function reminderTick(now = new Date()): Promise<number> {
  if (!botToken()) return 0;
  const due = remindersDue(await readDB(), now);
  const done: DueReminder[] = [];
  for (const r of due) {
    const ok = await tgCall('sendMessage', { chat_id: r.chatId, text: r.text, parse_mode: 'HTML' });
    if (ok) done.push(r);
  }
  if (done.length) {
    await mutateDB((db) => {
      for (const r of done) {
        const link = db.links?.find((l) => l.channel === 'telegram' && l.id === String(r.chatId));
        if (link) link.sent = [...(link.sent ?? []), r.key].slice(-30);
      }
    });
  }
  return done.length;
}

const g = globalThis as unknown as { __mhRemindTimer?: ReturnType<typeof setInterval> };

/** Start the 10-minute check once per server process (only when the bot token is set). */
export function startReminders(): void {
  if (g.__mhRemindTimer || !botToken()) return;
  const run = () => void reminderTick().catch(() => undefined);
  g.__mhRemindTimer = setInterval(run, TICK_MS);
  setTimeout(run, 30_000);
  console.info('[telegram] reminders on: checked every 10 minutes');
}
