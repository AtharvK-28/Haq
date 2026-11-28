'use client';

import { useRef } from 'react';
import { Loader2, Mic, MicOff, Volume2 } from 'lucide-react';
import type { MicState } from '@/hooks/useCall';
import type { Lang } from '@/lib/types';

type Label = { main: string; sub: string; mainLang: string };
const LABELS: Record<Lang, Record<MicState | 'start', Label>> = {
  hi: {
    start: { main: 'कॉल शुरू करें', sub: 'Tap to start', mainLang: 'hi' },
    idle: { main: 'दबाकर बोलिए', sub: 'Hold to speak', mainLang: 'hi' },
    listening: { main: 'सुन रही हूँ…', sub: 'Listening', mainLang: 'hi' },
    processing: { main: 'समझ रही हूँ…', sub: 'Understanding', mainLang: 'hi' },
    speaking: { main: 'बोल रही हूँ', sub: 'Speaking', mainLang: 'hi' },
    blocked: { main: 'माइक बंद है', sub: 'Mic blocked', mainLang: 'hi' },
  },
  mr: {
    start: { main: 'कॉल सुरू करा', sub: 'Tap to start', mainLang: 'mr' },
    idle: { main: 'दाबून बोला', sub: 'Hold to speak', mainLang: 'mr' },
    listening: { main: 'ऐकत आहे…', sub: 'Listening', mainLang: 'mr' },
    processing: { main: 'समजून घेत आहे…', sub: 'Understanding', mainLang: 'mr' },
    speaking: { main: 'बोलत आहे', sub: 'Speaking', mainLang: 'mr' },
    blocked: { main: 'माइक बंद आहे', sub: 'Mic blocked', mainLang: 'mr' },
  },
  en: {
    start: { main: 'Tap to start', sub: 'कॉल शुरू करें', mainLang: 'en' },
    idle: { main: 'Hold to speak', sub: 'दबाकर बोलिए', mainLang: 'en' },
    listening: { main: 'Listening…', sub: 'सुन रही हूँ', mainLang: 'en' },
    processing: { main: 'Understanding…', sub: 'समझ रही हूँ', mainLang: 'en' },
    speaking: { main: 'Speaking', sub: 'बोल रही हूँ', mainLang: 'en' },
    blocked: { main: 'Mic blocked', sub: 'माइक बंद है', mainLang: 'en' },
  },
};

const HOLD_MS = 450;

/**
 * The one action. Tap toggles listening; press-and-hold speaks while held.
 * Keyboard: Space/Enter (handled globally on the call screen for Space).
 */
export function MicButton({
  state,
  active,
  onToggle,
  lang = 'hi',
  size = 'md',
  showLabel = true,
}: {
  state: MicState;
  active: boolean;
  onToggle: () => void;
  lang?: Lang;
  /** md: phones (shrinks on short screens) · lg: desktop call panel */
  size?: 'md' | 'lg';
  /** false: the caller places <MicLabel> itself (the dock does, below its row). */
  showLabel?: boolean;
}) {
  const pressedAt = useRef<number | null>(null);
  const startedByPress = useRef(false);
  const label = LABELS[lang][!active && state === 'idle' ? 'start' : state];

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    pressedAt.current = Date.now();
    startedByPress.current = state !== 'listening';
    onToggle();
  };
  const onPointerUp = () => {
    const held = pressedAt.current !== null && Date.now() - pressedAt.current > HOLD_MS;
    pressedAt.current = null;
    // Push-to-talk: releasing after a long hold finishes the utterance.
    if (held && startedByPress.current && active) onToggle();
  };

  const ring =
    state === 'listening'
      ? 'mic-listening'
      : state === 'speaking'
        ? 'shadow-[0_0_0_8px_var(--info)]'
        : '';
  const fill =
    state === 'processing'
      ? 'bg-surface-2 text-text'
      : state === 'blocked'
        ? 'bg-surface-2 text-danger border-4 border-danger'
        : 'bg-primary text-on-primary hover:bg-primary-hover';
  const Icon = state === 'blocked' ? MicOff : state === 'speaking' ? Volume2 : state === 'processing' ? Loader2 : Mic;

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        aria-pressed={state === 'listening'}
        aria-label={label.sub ? `${label.main} · ${label.sub}` : label.main}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerLeave={() => (pressedAt.current = null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onToggle();
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={`flex touch-none select-none items-center justify-center rounded-full shadow-lift transition-all duration-200 ease-std active:scale-95 ${
          size === 'lg' ? 'h-28 w-28 [@media(min-height:760px)]:h-36 [@media(min-height:760px)]:w-36' : 'h-24 w-24 [@media(min-height:720px)]:h-28 [@media(min-height:720px)]:w-28 [@media(min-height:820px)]:h-32 [@media(min-height:820px)]:w-32'
        } ${fill} ${ring}`}
      >
        <Icon size={size === 'lg' ? 52 : 44} strokeWidth={1.75} className={state === 'processing' ? 'spin' : ''} aria-hidden />
      </button>
      {showLabel && <MicLabel state={state} active={active} lang={lang} size={size} />}
    </div>
  );
}

/** "कॉल शुरू करें" / "सुन रही हूँ…": what the mic is doing, in words. */
export function MicLabel({ state, active, lang = 'hi', size = 'md' }: { state: MicState; active: boolean; lang?: Lang; size?: 'md' | 'lg' }) {
  const label = LABELS[lang][!active && state === 'idle' ? 'start' : state];
  return (
    <p className="flex flex-col items-center text-center leading-tight" aria-live="polite">
      <span lang={label.mainLang} className={size === 'lg' ? 'text-body-lg font-semibold' : 'text-body font-semibold'}>
        {label.main}
      </span>
      {label.sub && lang === 'en' && <span className="text-caption text-muted">{label.sub}</span>}
    </p>
  );
}
