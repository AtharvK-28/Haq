// Speaking replies. Browser-only.
// 1. Hindi / Marathi: the free Piper voice from our server (tts/server.py), when it is running.
// 2. Otherwise the device's own voice (speechSynthesis), as before.
// Any failure on the server path falls back to the device voice for that line.

import type { Bilingual } from '../dialog/replies';
import { spellPhoneNumbers, voiceSpelling } from './ttsText';
import type { Lang } from '../types';

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && ('speechSynthesis' in window || 'Audio' in window);
}

function synthSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export type VoiceKind = 'server' | 'native' | 'hindi' | 'english' | 'none';
type ServerVoices = Record<'hi' | 'mr', boolean>;

const SERVER_TIMEOUT_MS = 6_000;
let serverVoicesOnce: Promise<ServerVoices> | null = null;

/** Which languages the free server voice can speak (asked once per page). */
function loadServerVoices(): Promise<ServerVoices> {
  serverVoicesOnce ??= fetch('/api/health', { cache: 'no-store' })
    .then((r) => r.json() as Promise<{ voices?: Partial<ServerVoices> }>)
    .then((b) => ({ hi: !!b.voices?.hi, mr: !!b.voices?.mr }))
    .catch(() => ({ hi: false, mr: false }));
  return serverVoicesOnce;
}

export class Speaker {
  private hindi: SpeechSynthesisVoice | null = null;
  private marathi: SpeechSynthesisVoice | null = null;
  private english: SpeechSynthesisVoice | null = null;
  private fallback: SpeechSynthesisVoice | null = null;
  private server: ServerVoices = { hi: false, mr: false };
  private ready: Promise<void> | null = null;
  private queue: Promise<void> = Promise.resolve();
  private generation = 0;
  private playing: HTMLAudioElement | null = null;
  /** Resolves the line being spoken now; cancel() calls it so nothing waits on a cancelled line. */
  private finishCurrent: (() => void) | null = null;
  muted = false;

  /** Device voices load asynchronously (wait for `voiceschanged`, max 1.5 s); server voices are asked once. */
  init(): Promise<void> {
    this.ready ??= Promise.all([this.initDevice(), loadServerVoices().then((v) => void (this.server = v))]).then(() => undefined);
    return this.ready;
  }

  private initDevice(): Promise<void> {
    if (!synthSupported()) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const synth = window.speechSynthesis;
      const pick = () => {
        const voices = synth.getVoices();
        if (!voices.length) return false;
        this.hindi =
          voices.find((v) => v.lang === 'hi-IN' && /google/i.test(v.name)) ??
          voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ??
          null;
        this.marathi = voices.find((v) => v.lang.toLowerCase().startsWith('mr')) ?? null;
        this.english = voices.find((v) => v.lang === 'en-IN') ?? voices.find((v) => v.lang.startsWith('en')) ?? null;
        this.fallback = this.english ?? voices[0];
        return true;
      };
      if (pick()) return resolve();
      const done = () => {
        pick();
        resolve();
      };
      synth.addEventListener('voiceschanged', done, { once: true });
      setTimeout(done, 1500);
    });
  }

  get hasHindiVoice(): boolean {
    return !!this.hindi || this.server.hi;
  }

  /** Which voice will actually speak this language. */
  voiceFor(lang: Lang): VoiceKind {
    if (lang !== 'en' && this.server[lang]) return 'server';
    if (lang === 'mr') return this.marathi ? 'native' : this.hindi ? 'hindi' : this.fallback ? 'english' : 'none';
    if (lang === 'en') return this.english ? 'native' : 'none';
    return this.hindi ? 'native' : this.fallback ? 'english' : 'none';
  }

  /** Must be called from a user gesture once, or Chrome may block later speech. */
  unlock(): void {
    void this.init();
    if (!synthSupported()) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
  }

  /**
   * Queue a reply. The server audio is requested right away, so it downloads while the
   * previous line is still playing. Hindi/Marathi device fallback speaks the Devanagari line
   * (a Hindi voice reads Marathi well enough); English speaks the English line.
   */
  speak(text: Bilingual, lang: Lang = 'hi'): Promise<void> {
    const gen = this.generation;
    const audio = lang === 'en' || this.muted ? Promise.resolve(null) : this.fetchAudio(text.deva, lang);
    this.queue = this.queue.then(() => (gen === this.generation ? this.say(text, lang, audio, gen) : undefined));
    return this.queue;
  }

  private async fetchAudio(deva: string, lang: Lang): Promise<Blob | null> {
    await this.init();
    if (lang === 'en' || !this.server[lang]) return null;
    try {
      const res = await fetch('/api/speech/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: deva, lang }),
        signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
      });
      return res.ok ? await res.blob() : null;
    } catch {
      return null;
    }
  }

  private async say(text: Bilingual, lang: Lang, audio: Promise<Blob | null>, gen: number): Promise<void> {
    if (this.muted) return;
    const blob = await audio;
    if (gen !== this.generation) return; // cancelled while the audio was downloading
    if (blob && (await this.play(blob))) return;
    await this.sayWithDevice(text, lang);
  }

  /** Plays server audio. Resolves false if it couldn't start (e.g. autoplay blocked), so the device voice takes over. */
  private play(blob: Blob): Promise<boolean> {
    const url = URL.createObjectURL(blob);
    const el = new Audio(url);
    this.playing = el;
    return new Promise<boolean>((resolve) => {
      let started = false;
      const finish = () => {
        clearTimeout(timer);
        this.finishCurrent = null;
        if (this.playing === el) this.playing = null;
        URL.revokeObjectURL(url);
        resolve(true);
      };
      // Safety net: never block the conversation if 'ended' doesn't fire.
      const timer = setTimeout(finish, 30_000);
      this.finishCurrent = finish;
      el.onended = finish;
      el.onerror = () => (started ? finish() : (clearTimeout(timer), (this.finishCurrent = null), URL.revokeObjectURL(url), resolve(false)));
      el.play()
        .then(() => {
          started = true;
        })
        .catch(() => {
          clearTimeout(timer);
          this.finishCurrent = null;
          URL.revokeObjectURL(url);
          resolve(false);
        });
    });
  }

  private async sayWithDevice(text: Bilingual, lang: Lang): Promise<void> {
    if (!synthSupported()) return;
    await this.init();
    const synth = window.speechSynthesis;
    const devaVoice = lang === 'en' ? null : (lang === 'mr' ? this.marathi : null) ?? this.hindi;
    const voice = devaVoice ?? (lang === 'en' ? this.english : null) ?? this.fallback;
    const u = new SpeechSynthesisUtterance(devaVoice ? voiceSpelling(text.deva, lang) : spellPhoneNumbers(text.roman, 'en'));
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? (lang === 'en' ? 'en-IN' : 'hi-IN');
    u.rate = 0.95;
    await new Promise<void>((resolve) => {
      // onend is unreliable in Chrome; never block the conversation on it.
      const finish = () => {
        clearTimeout(timer);
        this.finishCurrent = null;
        resolve();
      };
      const timer = setTimeout(finish, 2500 + u.text.length * 110);
      this.finishCurrent = finish;
      u.onend = finish;
      u.onerror = finish;
      synth.speak(u);
    });
  }

  /** Stop speaking now and drop anything queued. */
  cancel(): void {
    this.generation++;
    this.queue = Promise.resolve();
    if (synthSupported()) window.speechSynthesis.cancel();
    if (this.playing) {
      this.playing.pause();
      this.playing = null;
    }
    this.finishCurrent?.();
  }
}
