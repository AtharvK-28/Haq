'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Undo2 } from 'lucide-react';
import type { Bilingual } from '@/lib/dialog/replies';
import type { Lang } from '@/lib/types';

const SHOW_MS = 10_000;

const T: Record<Lang, { saved: string; undo: string }> = {
  hi: { saved: 'लिख लिया', undo: 'हटाएँ' },
  mr: { saved: 'लिहून घेतलं', undo: 'काढा' },
  en: { saved: 'Saved', undo: 'Remove' },
};

/** A short two-note chime and a buzz, so a save is noticed without looking. */
function chime(): void {
  try {
    navigator.vibrate?.(80);
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 1320].forEach((hz, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const at = ctx.currentTime + i * 0.13;
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.08, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(at);
      o.stop(at + 0.18);
    });
    setTimeout(() => void ctx.close().catch(() => undefined), 600);
  } catch {
    // no sound is fine
  }
}

/**
 * "✓ लिख लिया" for ten seconds after every save, with what was saved and a हटाएँ button. Undo goes
 * through the call ("हटाओ"), so the app still asks "हटा दूँ?" and waits for हाँ.
 */
export function SavedToast({ signal, line, lang, onUndo }: { signal: number; line: Bilingual | null; lang: Lang; onUndo: () => void }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!signal) return;
    chime();
    setShown(signal);
    const t = setTimeout(() => setShown(0), SHOW_MS);
    return () => clearTimeout(t);
  }, [signal]);
  if (!shown || !line) return null;
  const t = T[lang];
  return (
    <div role="status" className="rise pointer-events-auto relative overflow-hidden rounded-xl bg-success px-4 py-3 text-on-primary shadow-lift">
      <div className="flex items-center gap-3">
        <CheckCircle2 size={30} className="shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-h2 leading-tight">{t.saved}</p>
          <p className="truncate text-body opacity-95">{lang === 'en' ? line.roman : line.deva}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShown(0);
            onUndo();
          }}
          className="press flex min-h-12 shrink-0 items-center gap-1.5 rounded-full bg-black/20 px-4 font-semibold hover:bg-black/30"
        >
          <Undo2 size={18} aria-hidden /> {t.undo}
        </button>
      </div>
      {/* Drains over the ten seconds the undo button stays. */}
      <span key={shown} className="absolute bottom-0 left-0 h-1 w-full origin-left bg-white/50" style={{ animation: `mh-drain ${SHOW_MS}ms linear forwards` }} aria-hidden />
    </div>
  );
}
