'use client';

import type { Lang } from '@/lib/types';
import { useSettings } from './shell/SettingsProvider';

const LANGS: Array<{ id: Lang; short: string; label: string; name: string }> = [
  { id: 'hi', short: 'हि', label: 'हिंदी', name: 'Hindi' },
  { id: 'mr', short: 'म', label: 'मराठी', name: 'Marathi' },
  { id: 'en', short: 'En', label: 'English', name: 'English' },
];

/** Segmented language control. Changes what the app hears and how it replies. */
export function LangSwitch({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const { lang, setLang } = useSettings();
  return (
    <div role="radiogroup" aria-label="Language · भाषा" className="flex rounded-full bg-surface-2 p-1">
      {LANGS.map((l) => {
        const on = lang === l.id;
        return (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={l.name}
            lang={l.id}
            onClick={() => setLang(l.id)}
            className={`press min-h-11 rounded-full font-semibold ${size === 'sm' ? 'min-w-11 px-2.5 text-caption' : 'px-4 text-body'} ${
              on ? 'bg-surface text-primary shadow-card' : 'text-muted hover:text-text'
            }`}
          >
            {size === 'sm' ? l.short : l.label}
          </button>
        );
      })}
    </div>
  );
}
