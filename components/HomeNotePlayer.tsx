'use client';

import { useRef, useState } from 'react';
import { Check, Pause, Play, Share2 } from 'lucide-react';
import { Speaker } from '@/lib/speech/tts';
import { spokenText } from '@/lib/speech/ttsText';
import type { Lang } from '@/lib/types';

/**
 * Plays the week's note for the family and shares it from the worker's own phone (as a voice
 * file when the phone allows it, else as text on WhatsApp). The app itself never sends anything.
 */
export function HomeNotePlayer({ text, roman, lang, name }: { text: string; roman: string; lang: Lang; name: string }) {
  const [state, setState] = useState<'idle' | 'playing' | 'shared'>('idle');
  const audio = useRef<HTMLAudioElement | null>(null);
  const speaker = useRef<Speaker | null>(null);

  /** The note as a WAV from the free server voice (Hindi/Marathi), if this server has one. */
  const voiceFile = async (): Promise<Blob | null> => {
    if (lang === 'en') return null;
    const res = await fetch('/api/speech/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang, text: spokenText(text, lang) }),
    }).catch(() => null);
    return res?.ok ? res.blob() : null;
  };

  const play = async () => {
    if (state === 'playing') {
      audio.current?.pause();
      speaker.current?.cancel();
      setState('idle');
      return;
    }
    setState('playing');
    const wav = await voiceFile();
    if (wav) {
      audio.current = new Audio(URL.createObjectURL(wav));
      audio.current.onended = () => setState('idle');
      await audio.current.play().catch(() => setState('idle'));
      return;
    }
    speaker.current ??= new Speaker();
    await speaker.current.speak({ deva: text, roman: roman || text }, lang);
    setState('idle');
  };

  const share = async () => {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean; share?: (d: ShareData) => Promise<void> };
    const wav = await voiceFile();
    const file = wav ? new File([wav], `${name}-hisaab.wav`, { type: 'audio/wav' }) : null;
    try {
      if (file && nav.canShare?.({ files: [file] }) && nav.share) {
        await nav.share({ files: [file], text });
        setState('shared');
        return;
      }
      if (nav.share) {
        await nav.share({ text });
        setState('shared');
        return;
      }
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    setState('shared');
  };

  return (
    <div className="no-print grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={() => void play()}
        className="press flex min-h-14 items-center justify-center gap-2 rounded-full border-2 border-primary bg-surface text-body-lg font-semibold text-primary hover:bg-surface-2"
      >
        {state === 'playing' ? <Pause size={22} aria-hidden /> : <Play size={22} aria-hidden />}
        <span lang="hi">{state === 'playing' ? 'रोकिए' : 'सुनिए'}</span>
        <span className="text-caption font-normal">· {state === 'playing' ? 'Stop' : 'Listen'}</span>
      </button>
      <button
        type="button"
        onClick={() => void share()}
        className="press flex min-h-14 items-center justify-center gap-2 rounded-full bg-success text-body-lg font-semibold text-on-primary hover:brightness-95"
      >
        {state === 'shared' ? <Check size={22} aria-hidden /> : <Share2 size={22} aria-hidden />}
        <span lang="hi">घर भेजिए</span>
        <span className="text-caption font-normal">· Send home</span>
      </button>
    </div>
  );
}
