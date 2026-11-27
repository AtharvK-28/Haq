// Server-side client for the optional Piper voice service (tts/server.py). Server-only.
// TTS_URL unset or the service down → everything reports "no server voice" and the
// browser speaks instead. Nothing here ever blocks a reply for long.

import type { Lang } from '../types';
import { SERVER_VOICE_LANGS, spokenText } from './ttsText';

const HEALTH_TTL_MS = 30_000;
const HEALTH_TIMEOUT_MS = 1_500;
const SYNTH_TIMEOUT_MS = 6_000;
const CACHE_MAX = 300;

export type ServerVoices = Record<'hi' | 'mr', boolean>;
const NONE: ServerVoices = { hi: false, mr: false };

const g = globalThis as unknown as {
  __mhVoices?: { at: number; voices: ServerVoices };
  __mhAudioCache?: Map<string, Uint8Array>;
};
const cache = (g.__mhAudioCache ??= new Map());

function baseUrl(): string | null {
  const url = process.env.TTS_URL?.trim();
  return url ? url.replace(/\/+$/, '') : null;
}

export async function serverVoices(): Promise<ServerVoices> {
  const base = baseUrl();
  if (!base) return NONE;
  const hit = g.__mhVoices;
  if (hit && Date.now() - hit.at < HEALTH_TTL_MS) return hit.voices;
  let voices = NONE;
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS), cache: 'no-store' });
    if (res.ok) {
      const body = (await res.json()) as { voices?: Partial<ServerVoices> };
      voices = { hi: !!body.voices?.hi, mr: !!body.voices?.mr };
    }
  } catch {
    voices = NONE;
  }
  g.__mhVoices = { at: Date.now(), voices };
  return voices;
}

/** WAV bytes for a reply, or null if the server voice can't say it (caller falls back to the browser). */
export async function synthesize(text: string, lang: Lang): Promise<Uint8Array | null> {
  const base = baseUrl();
  if (!base || !SERVER_VOICE_LANGS.includes(lang)) return null;
  const say = spokenText(text, lang);
  if (!say || say.length > 600) return null;
  const key = `${lang}\u0000${say}`;
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key); // refresh LRU position
    cache.set(key, cached);
    return cached;
  }
  try {
    const res = await fetch(`${base}/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang, text: say }),
      signal: AbortSignal.timeout(SYNTH_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const audio = new Uint8Array(await res.arrayBuffer());
    cache.set(key, audio);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
    return audio;
  } catch {
    return null;
  }
}
