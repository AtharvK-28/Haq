'use client';

import { useRef } from 'react';
import { Play, Volume2 } from 'lucide-react';
import { Speaker } from '@/lib/speech/tts';
import type { Bilingual } from '@/lib/dialog/replies';
import type { Lang } from '@/lib/types';

/** ▶ सुनिए: reads a line aloud so a non-reader can check the screen. */
export function SpeakButton({ text, lang = 'hi' }: { text: Bilingual; lang?: Lang }) {
  const sp = useRef<Speaker | null>(null);
  return (
    <button
      type="button"
      onClick={() => {
        sp.current ??= new Speaker();
        sp.current.cancel();
        void sp.current.speak(text, lang);
      }}
      aria-label={`सुनिए · Listen: ${text.roman}`}
      className="no-print flex min-h-12 items-center gap-1.5 rounded-md border border-border px-3 text-body font-semibold text-info hover:bg-surface-2"
    >
      <Volume2 size={18} aria-hidden /> <span lang="hi">सुनिए</span>
    </button>
  );
}

/** ▶ replay the worker's own recorded words for an entry. */
export function AudioButton({ url }: { url: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  return (
    <button
      type="button"
      onClick={() => {
        audio.current ??= new Audio(url);
        audio.current.currentTime = 0;
        void audio.current.play();
      }}
      aria-label="अपनी आवाज़ सुनिए · Play original audio"
      className="no-print flex h-12 w-12 items-center justify-center rounded-full border border-border text-primary hover:bg-surface-2"
    >
      <Play size={18} aria-hidden />
    </button>
  );
}
