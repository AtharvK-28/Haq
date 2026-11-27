'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CalendarDays, Sparkles, X } from 'lucide-react';
import { DEMO_EVENT, demoDate, isDemoPhone, setDemoDate } from '@/lib/demo';
import { useSettings } from './SettingsProvider';

function nice(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** A small reminder that the demo date is in use, so nobody mistakes it for the real day. */
export function DemoBar() {
  const { phone } = useSettings();
  const [date, setDate] = useState<string | undefined>(undefined);

  useEffect(() => {
    const read = () => setDate(demoDate());
    read();
    window.addEventListener(DEMO_EVENT, read);
    return () => window.removeEventListener(DEMO_EVENT, read);
  }, []);

  if (!date || !isDemoPhone(phone)) return null;
  return (
    <div className="no-print fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-3 z-overlay flex items-center gap-2 rounded-full bg-accent py-1.5 pl-3 pr-1.5 text-caption font-semibold text-text shadow-lift lg:bottom-4">
      <CalendarDays size={15} aria-hidden />
      <span>
        Demo date: <span className="tabular">{nice(date)}</span>
      </span>
      <Link href="/demo" className="flex h-8 w-8 items-center justify-center rounded-full hover:brightness-95" aria-label="Open the demo tour">
        <Sparkles size={15} aria-hidden />
      </Link>
      <button type="button" onClick={() => setDemoDate(null)} className="flex h-8 w-8 items-center justify-center rounded-full hover:brightness-95" aria-label="Back to today">
        <X size={15} aria-hidden />
      </button>
    </div>
  );
}
