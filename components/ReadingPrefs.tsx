'use client';

import { useEffect, useState } from 'react';
import { Contrast, Type } from 'lucide-react';
import type { Lang } from '@/lib/types';

// Easier reading: bigger letters (A+) and darker grey text (high contrast). Kept in cookies so the
// page arrives already sized (the root layout sets data-text / data-contrast on <html>).
export const TEXT_COOKIE = 'mh_text';
export const CONTRAST_COOKIE = 'mh_contrast';

function save(name: string, on: boolean, attr: 'text' | 'contrast', value: string): void {
  document.cookie = `${name}=${on ? value : ''}; Path=/; Max-Age=${on ? 31536000 : 0}; SameSite=Lax`;
  if (on) document.documentElement.dataset[attr] = value;
  else delete document.documentElement.dataset[attr];
}

export function setBigText(on: boolean): void {
  save(TEXT_COOKIE, on, 'text', 'lg');
}
export function setHighContrast(on: boolean): void {
  save(CONTRAST_COOKIE, on, 'contrast', 'high');
}
export function bigTextOn(): boolean {
  return document.documentElement.dataset.text === 'lg';
}

const T: Record<Lang, { big: [string, string]; contrast: [string, string] }> = {
  hi: { big: ['बड़े अक्षर', 'सारे शब्द थोड़े बड़े'], contrast: ['गहरे अक्षर', 'धूप में भी साफ़ दिखें'] },
  mr: { big: ['मोठी अक्षरं', 'सगळे शब्द थोडे मोठे'], contrast: ['गडद अक्षरं', 'उन्हातही स्पष्ट दिसतील'] },
  en: { big: ['Bigger text', 'Every word a little larger'], contrast: ['Darker text', 'Easier to read in sunlight'] },
};

/** Two big switches for Settings (and the first-use guide). */
export function ReadingSwitches({ lang }: { lang: Lang }) {
  const [big, setBig] = useState(false);
  const [high, setHigh] = useState(false);
  useEffect(() => {
    setBig(document.documentElement.dataset.text === 'lg');
    setHigh(document.documentElement.dataset.contrast === 'high');
  }, []);
  const t = T[lang];
  const items = [
    { on: big, label: t.big, icon: <Type size={22} aria-hidden />, flip: () => { setBigText(!big); setBig(!big); } },
    { on: high, label: t.contrast, icon: <Contrast size={22} aria-hidden />, flip: () => { setHighContrast(!high); setHigh(!high); } },
  ];
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {items.map((x) => (
        <button
          key={x.label[0]}
          type="button"
          role="switch"
          aria-checked={x.on}
          onClick={x.flip}
          className={`press flex min-h-16 items-center gap-3 rounded-lg border-2 px-4 text-left ${x.on ? 'border-primary bg-primary-soft' : 'border-border bg-surface'}`}
        >
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${x.on ? 'bg-primary text-on-primary' : 'bg-surface-2 text-muted'}`}>{x.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-body-lg font-semibold">{x.label[0]}</span>
            <span className="block text-caption text-muted">{x.label[1]}</span>
          </span>
          <span className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${x.on ? 'bg-primary' : 'bg-border'}`} aria-hidden>
            <span className={`block h-5 w-5 rounded-full bg-surface shadow-card transition-transform ${x.on ? 'translate-x-5' : ''}`} />
          </span>
        </button>
      ))}
    </div>
  );
}
