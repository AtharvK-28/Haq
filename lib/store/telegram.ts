// The text line: the same conversation over a Telegram chat (server only).
//
// Each chat holds a server-side conversation, exactly like a phone call on the IVR line: the same
// reducer, the same effects (a day is saved only after "haan"), the same PINs and household. The
// worker links the chat to their number with Telegram's "share my number" button; Telegram vouches
// for that number, and only the sender's own contact is accepted. Replies go back in the webhook
// response itself, so the server never calls Telegram. Group chats are ignored.
// Closed unless TELEGRAM_WEBHOOK_SECRET is set (Telegram sends it in a header) or, for tests only,
// TELEGRAM_ALLOW_UNSIGNED=1. The bot token is only needed by Telegram's setWebhook or the local poller.

import { timingSafeEqual } from 'node:crypto';
import { expectationFor, isPinMode, type Effect } from '../dialog/machine';
import { mutateDB, readDB } from './db';
import { normalizePhone, workerByPhone } from './queries';
import { run, startCall, step, type IvrCall, type Out } from './ivr';
import type { Lang } from '../types';
import { STT_MAX_SECONDS, sttAvailable, transcribe } from '../speech/serverStt';
import { botToken, tgDownload, tgSend, tgSendDocument } from './telegramApi';
import { chainOf } from './queries';
import { verifyChain } from '../chain';
import { buildLetter } from '../letter';
import { paperHtml, paperTitle, type PaperKind } from '../paperHtml';
import { todayIST } from '../today';

export interface TgUser {
  id: number;
  language_code?: string;
}
export interface TgMessage {
  message_id: number;
  from?: TgUser;
  chat: { id: number; type: string };
  text?: string;
  contact?: { phone_number: string; user_id?: number };
  /** A voice note (or an audio file): transcribed when SARVAM_API_KEY and the bot token are set. */
  voice?: TgAudio;
  audio?: TgAudio;
}
export interface TgAudio {
  file_id: string;
  duration: number;
  mime_type?: string;
}
export interface TgUpdate {
  update_id: number;
  message?: TgMessage;
}
export interface TgReply {
  method: 'sendMessage';
  chat_id: number;
  text: string;
  parse_mode: 'HTML';
  reply_markup: Record<string, unknown>;
}

const g = globalThis as unknown as { __mhTg?: Map<string, IvrCall> };
const chats = (g.__mhTg ??= new Map<string, IvrCall>());
const CHAT_TTL_MS = 30 * 60 * 1000;
const MAX_TEXT = 500;

const T: Record<Lang, { ask: string; button: string; ownOnly: string; textOnly: string; unlinked: string; yes: string; no: string; tooLong: string; unclear: string; fileTip: string; remindOff: string; remindOn: string; remindNote: string }> = {
  hi: {
    ask: 'नमस्ते! यह मज़दूरी हिसाब है: आपकी मज़दूरी की डायरी। शुरू करने के लिए नीचे “मेरा नंबर भेजिए” दबाइए। ठेकेदार से कभी संपर्क नहीं किया जाता।',
    button: '📱 मेरा नंबर भेजिए',
    ownOnly: 'सिर्फ़ अपना नंबर भेजिए, नीचे वाले बटन से।',
    textOnly: 'अभी मैं लिखा हुआ संदेश ही समझ पाती हूँ। जैसे लिखिए: आज रमेश की साइट पे काम किया, 650 तय, 200 मिले।',
    unlinked: 'आपका नंबर इस चैट से हटा दिया। फिर से जोड़ने के लिए /start लिखिए।',
    yes: 'हाँ',
    no: 'नहीं',
    tooLong: 'आवाज़ का संदेश 30 सेकंड से छोटा भेजिए, या लिखकर भेजिए।',
    unclear: 'आवाज़ साफ़ नहीं आई। फिर से बोलकर भेजिए, या लिखिए।',
    fileTip: 'खोलकर देखिए; प्रिंट या PDF बना सकते हैं, और यूनियन को आगे भेज सकते हैं।',
    remindOff: 'ठीक है, अब याद नहीं दिलाऊँगी। फिर चालू करने के लिए: /remind_on',
    remindOn: 'ठीक है, शाम 7 बजे तक हिसाब न आए तो और सुनवाई से पहले याद दिलाऊँगी।',
    remindNote: 'शाम 7 बजे तक हिसाब न आए तो याद दिलाऊँगी (/remind_off से बंद)।',
  },
  mr: {
    ask: 'नमस्कार! हा मजुरी हिशोब आहे: तुमची मजुरीची डायरी. सुरू करण्यासाठी खाली “माझा नंबर पाठवा” दाबा. ठेकेदाराशी कधीही संपर्क केला जात नाही.',
    button: '📱 माझा नंबर पाठवा',
    ownOnly: 'फक्त तुमचा स्वतःचा नंबर पाठवा, खालच्या बटणाने.',
    textOnly: 'सध्या फक्त लिहिलेला संदेश समजतो. असं लिहा: आज रमेशकडे काम केलं, 650 ठरले, 200 मिळाले.',
    unlinked: 'तुमचा नंबर या चॅटमधून काढला. पुन्हा जोडण्यासाठी /start लिहा.',
    yes: 'हो',
    no: 'नाही',
    tooLong: 'आवाजाचा संदेश 30 सेकंदांपेक्षा लहान पाठवा, किंवा लिहून पाठवा.',
    unclear: 'आवाज स्पष्ट आला नाही. पुन्हा बोलून पाठवा, किंवा लिहा.',
    fileTip: 'उघडून पाहा; प्रिंट किंवा PDF करता येईल, आणि युनियनला पुढे पाठवता येईल.',
    remindOff: 'ठीक आहे, आता आठवण करून देणार नाही. पुन्हा सुरू करण्यासाठी: /remind_on',
    remindOn: 'ठीक आहे, संध्याकाळी 7 पर्यंत हिशोब आला नाही तर आणि सुनावणीआधी आठवण करून देईन.',
    remindNote: 'संध्याकाळी 7 पर्यंत हिशोब आला नाही तर आठवण करून देईन (/remind_off ने बंद).',
  },
  en: {
    ask: 'Hello! This is Mazdoori Hisaab, your wage diary. To start, tap “Share my number” below. The contractor is never contacted.',
    button: '📱 Share my number',
    ownOnly: 'Please share your own number, with the button below.',
    textOnly: 'For now I understand typed messages. For example: worked for Ramesh today, 650 agreed, 200 received.',
    unlinked: 'Your number is unlinked from this chat. Type /start to link it again.',
    yes: 'Yes',
    no: 'No',
    tooLong: 'Please keep voice notes under 30 seconds, or type it.',
    unclear: 'I couldn’t make that out. Please send it again, or type it.',
    fileTip: 'Open it to read; you can print it or save a PDF, and forward it to a union.',
    remindOff: 'Okay, no more reminders. To turn them back on: /remind_on',
    remindOn: 'Okay: a reminder at 7 pm if nothing is logged, and before a hearing.',
    remindNote: 'If nothing is logged by 7 pm, I’ll remind you (/remind_off to stop).',
  },
};

/** Telegram sends the webhook secret in a header; compare in constant time. */
export function telegramAllowed(secret: string | null): boolean {
  if (process.env.TELEGRAM_ALLOW_UNSIGNED === '1') return true;
  const want = process.env.TELEGRAM_WEBHOOK_SECRET ?? '';
  if (want.length < 16 || !secret) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function langOf(code: string | undefined): Lang {
  return code?.startsWith('mr') ? 'mr' : code?.startsWith('en') ? 'en' : 'hi';
}

function message(chatId: number, text: string, reply_markup: Record<string, unknown> = { remove_keyboard: true }): TgReply {
  return { method: 'sendMessage', chat_id: chatId, text, parse_mode: 'HTML', reply_markup };
}

function askNumber(chatId: number, lang: Lang, text = T[lang].ask): TgReply {
  return message(chatId, esc(text), { keyboard: [[{ text: T[lang].button, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true });
}

/** Replies as chat text: the line in the worker's script, with the Roman form under it for Hindi and Marathi. */
function chatText(says: Out['says']): string {
  return says.map((s) => (s.lang === 'en' ? esc(s.text) : `${esc(s.text)}\n<i>${esc(s.roman)}</i>`)).join('\n\n');
}

async function linkedPhone(chatId: string): Promise<string | undefined> {
  const db = await readDB();
  return db.links?.find((l) => l.channel === 'telegram' && l.id === chatId)?.phone;
}

/** The papers a turn made, as files in the chat (complaint letter, claim file, record). */
async function sendPapers(chatId: number, phone: string, docs: Out['docs'], lang: Lang): Promise<void> {
  const db = await readDB();
  const w = workerByPhone(db, phone);
  if (!w) return;
  const code = verifyChain(chainOf(db, w.id)).code;
  const base = (process.env.PUBLIC_URL || process.env.IVR_PUBLIC_URL || '').trim().replace(/\/$/, '');
  const verifyUrl = /^https?:\/\/[^\s]+$/.test(base) ? `${base}/verify?code=${encodeURIComponent(code)}` : undefined;
  const entries = db.entries.filter((e) => e.workerId === w.id);
  const seen = new Set<string>();
  for (const d of docs) {
    const c = db.contractors.find((x) => x.id === d.contractorId && x.workerId === w.id);
    if (!c || seen.has(`${d.kind}:${c.id}`)) continue;
    seen.add(`${d.kind}:${c.id}`);
    const letter = buildLetter({ worker: w, contractor: c, entries, today: todayIST(), code }, lang);
    const html = paperHtml({ kind: d.kind, letter, phone: w.phone, code, verifyUrl, lang });
    const slug = c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'contractor';
    await tgSendDocument(chatId, `${d.kind}-${slug}-${todayIST()}.html`, html, esc(`${paperTitle(d.kind, lang)} · ${c.name}. ${T[lang].fileTip}`));
  }
}

/** One turn of the chat's conversation (a new one starts with the greeting). */
async function converse(chatId: number, phone: string, text: string, prefix = ''): Promise<TgReply | null> {
  const key = String(chatId);
  const now = Date.now();
  for (const [k, c] of chats) if (now - c.updated > CHAT_TTL_MS) chats.delete(k);
  let call = chats.get(key);
  const says: Out['says'] = [];
  const docs: Out['docs'] = [];
  let hangup = false;
  if (!call) {
    const started = await startCall(phone);
    call = started.call;
    chats.set(key, call);
    says.push(...started.out.says);
    docs.push(...started.out.docs);
    hangup = started.out.hangup;
  }
  if (text && !hangup) {
    call.updated = now;
    // A typed PIN: digits one by one, as the keypad line sends them.
    const said = isPinMode(call.state) && /^\d{4}$/.test(text) ? text.split('').join(' ') : text;
    const effects: Effect[] = step(call, { type: 'UTTERANCE', text: said, confidence: 1, now: new Date(now).toISOString() });
    const out = await run(call, effects);
    says.push(...out.says);
    docs.push(...out.docs);
    hangup = out.hangup;
  }
  if (hangup) chats.delete(key);
  const lang = call.state.lang;
  const confirm = !hangup && expectationFor(call.state) === 'confirm';
  const markup = confirm ? { keyboard: [[{ text: T[lang].yes }, { text: T[lang].no }]], resize_keyboard: true, one_time_keyboard: true } : { remove_keyboard: true };
  const reply = message(chatId, prefix + (chatText(says) || esc(T[lang].textOnly)), markup);
  // A paper was made: send the reply first, then the file, in that order (needs the bot token).
  if (docs.length && botToken()) {
    await tgSend(reply);
    await sendPapers(chatId, call.phone, docs, lang);
    return null;
  }
  return reply;
}

/** Handle one Telegram update; null means "nothing to send". */
export async function telegramUpdate(u: TgUpdate): Promise<TgReply | null> {
  const m = u.message;
  if (!m?.from || m.chat.type !== 'private') return null; // never in groups
  const chatId = m.chat.id;
  const key = String(chatId);
  const phone = await linkedPhone(key);
  const db = phone ? await readDB() : undefined;
  const lang: Lang = (db && phone && workerByPhone(db, phone)?.lang) || langOf(m.from.language_code);

  if (m.contact) {
    // Telegram vouches for the number only when it is the sender's own contact card.
    if (m.contact.user_id !== m.from.id) return askNumber(chatId, lang, T[lang].ownOnly);
    const own = normalizePhone(m.contact.phone_number);
    if (!own) return askNumber(chatId, lang, T[lang].ownOnly);
    await mutateDB((d) => {
      d.links = (d.links ?? []).filter((l) => !(l.channel === 'telegram' && l.id === key));
      d.links.push({ channel: 'telegram', id: key, phone: own, at: new Date().toISOString() });
    });
    chats.delete(key);
    const hello = await converse(chatId, own, '');
    // Reminders can only be pushed with the bot token set: say so once, when the chat is linked.
    return hello && botToken() ? { ...hello, text: `${hello.text}\n\n<i>${esc(T[lang].remindNote)}</i>` } : hello;
  }

  const text = (m.text ?? '').trim().slice(0, MAX_TEXT);
  if ((text === '/remind_off' || text === '/remind_on') && phone) {
    const quiet = text === '/remind_off';
    await mutateDB((d) => {
      const link = d.links?.find((l) => l.channel === 'telegram' && l.id === key);
      if (link) link.quiet = quiet;
    });
    return message(chatId, esc(quiet ? T[lang].remindOff : T[lang].remindOn));
  }
  if (text === '/unlink' || text === '/stop') {
    await mutateDB((d) => {
      d.links = (d.links ?? []).filter((l) => !(l.channel === 'telegram' && l.id === key));
    });
    chats.delete(key);
    return message(chatId, esc(T[lang].unlinked));
  }
  if (!phone) return askNumber(chatId, lang);
  const audio = m.voice ?? m.audio;
  if (audio) return voiceNote(chatId, phone, audio, lang);
  if (text.startsWith('/start')) {
    chats.delete(key);
    return converse(chatId, phone, '');
  }
  if (!text || text.startsWith('/')) return message(chatId, esc(T[lang].textOnly));
  return converse(chatId, phone, text);
}

/** A voice note: heard by the server (optional), shown back as heard, then the same conversation. */
async function voiceNote(chatId: number, phone: string, audio: TgAudio, lang: Lang): Promise<TgReply | null> {
  if (!sttAvailable() || !botToken()) return message(chatId, esc(T[lang].textOnly));
  if (audio.duration > STT_MAX_SECONDS) return message(chatId, esc(T[lang].tooLong));
  const bytes = await tgDownload(audio.file_id);
  const heard = bytes ? await transcribe(bytes, lang, audio.mime_type ?? 'audio/ogg') : null;
  if (!heard) return message(chatId, esc(T[lang].unclear));
  // What was heard comes first, so a wrong word is caught before the read-back is answered.
  return converse(chatId, phone, heard.slice(0, MAX_TEXT), `🎙️ <i>“${esc(heard.slice(0, MAX_TEXT))}”</i>\n\n`);
}

export function telegramChatCount(): number {
  return chats.size;
}
