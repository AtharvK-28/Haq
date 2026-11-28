'use client';

import { Volume2 } from 'lucide-react';
import { Speaker } from '@/lib/speech/tts';
import type { Bilingual } from '@/lib/dialog/replies';
import type { Lang } from '@/lib/types';

// One voice for the whole page, so tapping a second thing stops the first.
let shared: Speaker | null = null;

export function hear(text: Bilingual, lang: Lang): void {
  if (!text.roman && !text.deva) return;
  shared ??= new Speaker();
  shared.cancel();
  void shared.speak(text, lang);
}

/** Wraps a number (or any line) so tapping it reads it aloud, for a worker who can't read it. */
export function TapToHear({ text, lang, children, className = '', icon = true }: { text: Bilingual; lang: Lang; children: React.ReactNode; className?: string; icon?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => hear(text, lang)}
      aria-label={`सुनिए · Listen: ${text.roman}`}
      className={`press group inline-flex items-center gap-2 rounded-md text-left ${className}`}
    >
      {children}
      {icon && <span className="no-print flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/10 opacity-80 group-hover:opacity-100" aria-hidden>
        <Volume2 size={18} />
      </span>}
    </button>
  );
}
