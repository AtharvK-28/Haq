// Speech to text on the server, optional: Telegram voice notes → text, with Sarvam AI (saaras:v4,
// built for Indian languages). Needs SARVAM_API_KEY; without it the bot simply asks for text, and
// nothing else in the app changes. The audio goes to Sarvam only to be transcribed.

import type { Lang } from '../types';

/** Sarvam's synchronous limit. */
export const STT_MAX_SECONDS = 30;
const URL = 'https://api.sarvam.ai/speech-to-text';
const CODE: Record<Lang, string> = { hi: 'hi-IN', mr: 'mr-IN', en: 'en-IN' };

export function sttAvailable(): boolean {
  return !!process.env.SARVAM_API_KEY?.trim();
}

/** The words in a voice note, or null if it could not be transcribed. */
export async function transcribe(audio: Uint8Array<ArrayBuffer>, lang: Lang, mime = 'audio/ogg'): Promise<string | null> {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key || !audio.length) return null;
  const form = new FormData();
  form.set('file', new Blob([audio], { type: mime }), mime.includes('ogg') ? 'voice.ogg' : 'voice');
  form.set('model', 'saaras:v4');
  form.set('mode', 'transcribe');
  form.set('language_code', CODE[lang]);
  try {
    // Only the key header: fetch sets the multipart boundary itself.
    const res = await fetch(URL, { method: 'POST', headers: { 'api-subscription-key': key }, body: form, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const json = (await res.json()) as { transcript?: unknown };
    const text = typeof json.transcript === 'string' ? json.transcript.trim() : '';
    return text || null;
  } catch {
    return null;
  }
}
