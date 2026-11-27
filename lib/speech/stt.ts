// Web Speech API wrapper (Chrome: webkitSpeechRecognition). Browser-only.

export interface Alternative {
  transcript: string;
  confidence: number;
}

export interface SttHandlers {
  onSpeech?(): void;
  onInterim?(text: string): void;
  onFinal(alternatives: Alternative[]): void;
  /** Something was heard but nothing recognisable came out → treat as noise. */
  onNoMatch?(): void;
  /** Recognition stopped. `heard` is false when it timed out with no speech. */
  onEnd?(heard: boolean): void;
  onError?(code: string): void;
}

// Minimal typings: SpeechRecognition is not in TypeScript's DOM lib.
interface RecAlternative { transcript: string; confidence: number }
interface RecResult { isFinal: boolean; length: number; [i: number]: RecAlternative }
interface RecEvent { resultIndex: number; results: { length: number; [i: number]: RecResult } }
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  onnomatch: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function sttSupported(): boolean {
  return !!ctor();
}

export function secureContext(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext;
}

export const STT_LANG: Record<'hi' | 'mr' | 'en', string> = { hi: 'hi-IN', mr: 'mr-IN', en: 'en-IN' };

/** Chrome sometimes reports confidence 0 for good results (TRD §8). */
export function fixConfidence(c: number | undefined): number {
  return c === undefined || c === 0 || Number.isNaN(c) ? 0.7 : c;
}

export interface Recognizer {
  start(): void;
  stop(): void;
  abort(): void;
}

export function createRecognizer(lang: string, h: SttHandlers): Recognizer | null {
  const Ctor = ctor();
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 3;

  let heard = false;
  let finalSent = false;

  rec.onspeechstart = () => {
    heard = true;
    h.onSpeech?.();
  };
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) {
        const alts: Alternative[] = [];
        for (let j = 0; j < r.length; j++) alts.push({ transcript: r[j].transcript.trim(), confidence: fixConfidence(r[j].confidence) });
        finalSent = true;
        heard = true;
        if (alts.every((a) => !a.transcript)) h.onNoMatch?.();
        else h.onFinal(alts.filter((a) => a.transcript));
      } else {
        heard = true;
        h.onSpeech?.();
        h.onInterim?.(r[0].transcript);
      }
    }
  };
  rec.onnomatch = () => {
    finalSent = true;
    h.onNoMatch?.();
  };
  rec.onerror = (e) => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    h.onError?.(e.error);
  };
  rec.onend = () => {
    // Speech was detected but Chrome produced no final result: that's noise.
    if (heard && !finalSent) h.onNoMatch?.();
    h.onEnd?.(heard);
    heard = false;
    finalSent = false;
  };

  return {
    start: () => {
      try {
        rec.start();
      } catch {
        /* already started */
      }
    },
    stop: () => rec.stop(),
    abort: () => rec.abort(),
  };
}
