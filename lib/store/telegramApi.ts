// Calls from this server to Telegram (server only): voice-note downloads, papers as files, reminders.
// Only when TELEGRAM_BOT_TOKEN is set; without it the bot still answers through the webhook reply.
// The token is never logged or returned; every failure is quiet and returns null/false.

import type { TgReply } from './telegram';

const API = 'https://api.telegram.org';
const TIMEOUT_MS = 15_000;

export function botToken(): string | undefined {
  const t = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return t && /^\d+:[A-Za-z0-9_-]{20,}$/.test(t) ? t : undefined;
}

export async function tgCall<T>(method: string, body: Record<string, unknown>): Promise<T | null> {
  const token = botToken();
  if (!token) return null;
  try {
    const res = await fetch(`${API}/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = (await res.json()) as { ok?: boolean; result?: T };
    return json.ok ? (json.result ?? null) : null;
  } catch {
    return null;
  }
}

/** Send a reply that was built for the webhook response, directly. */
export async function tgSend(reply: TgReply): Promise<boolean> {
  const { method, ...body } = reply;
  return (await tgCall(method, body)) !== null;
}

/** A file the worker sent (a voice note), as bytes; null if missing or larger than `maxBytes`. */
export async function tgDownload(fileId: string, maxBytes = 2_000_000): Promise<Uint8Array<ArrayBuffer> | null> {
  const token = botToken();
  const file = await tgCall<{ file_path?: string; file_size?: number }>('getFile', { file_id: fileId });
  if (!token || !file?.file_path || (file.file_size ?? 0) > maxBytes) return null;
  try {
    const res = await fetch(`${API}/file/bot${token}/${file.file_path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.length <= maxBytes ? bytes : null;
  } catch {
    return null;
  }
}

/** A paper (a self-contained HTML page) sent into the chat as a file. */
export async function tgSendDocument(chatId: number, filename: string, html: string, caption: string): Promise<boolean> {
  const token = botToken();
  if (!token) return false;
  const form = new FormData();
  form.set('chat_id', String(chatId));
  form.set('caption', caption.slice(0, 1000));
  form.set('parse_mode', 'HTML');
  form.set('document', new Blob([html], { type: 'text/html' }), filename);
  try {
    const res = await fetch(`${API}/bot${token}/sendDocument`, { method: 'POST', body: form, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return ((await res.json()) as { ok?: boolean }).ok === true;
  } catch {
    return false;
  }
}
