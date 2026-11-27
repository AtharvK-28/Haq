'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useSettings } from './SettingsProvider';
import { loggedOn, markShown, msUntil, notify, REMIND_EVENT, REMIND_HOUR, REMIND_TEXT, reminderOn, shownToday } from '@/lib/reminder';
import { todayLocal } from '@/lib/today';
import type { SessionData } from '@/lib/store/queries';

async function nothingLoggedToday(phone: string): Promise<boolean> {
  const s = (await fetch(`/api/session?phone=${encodeURIComponent(phone)}`).then((r) => r.json()).catch(() => null)) as SessionData | null;
  // Locked (PIN) or offline: we can't tell, so remind anyway.
  if (!s || s.locked) return true;
  return !loggedOn(s.entries, todayLocal());
}

/**
 * The evening reminder while the app is open: a notification at 7 pm if nothing was logged today,
 * and a gentle nudge on screen when the app is opened after 7 pm. Only when the worker turned it on.
 */
export function ReminderAgent() {
  const { phone, lang } = useSettings();
  const [nudge, setNudge] = useState(false);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const read = () => setOn(reminderOn());
    read();
    window.addEventListener(REMIND_EVENT, read);
    return () => window.removeEventListener(REMIND_EVENT, read);
  }, []);

  useEffect(() => {
    if (!on) {
      setNudge(false);
      return;
    }
    let cancelled = false;
    const check = async (asNotification: boolean) => {
      const day = todayLocal();
      if (shownToday(day) || !(await nothingLoggedToday(phone)) || cancelled) return;
      markShown(day);
      if (asNotification && (await notify(lang))) return;
      setNudge(true);
    };
    // Opened after 7 pm: nudge on screen.
    if (new Date().getHours() >= REMIND_HOUR) void check(false);
    // Open at 7 pm: a notification.
    const t = setTimeout(() => void check(true), msUntil(REMIND_HOUR, new Date()));
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [on, phone, lang]);

  if (!nudge) return null;
  return (
    <div role="status" className="no-print fixed inset-x-0 top-0 z-overlay flex justify-center px-3 pt-[max(8px,env(safe-area-inset-top))]">
      <div className="flex items-center gap-2 rounded-full bg-accent py-1.5 pl-4 pr-1.5 text-body font-semibold text-text shadow-lift">
        <BellRing size={18} aria-hidden />
        <Link href="/" onClick={() => setNudge(false)} className="underline-offset-4 hover:underline">
          {REMIND_TEXT[lang].body}
        </Link>
        <button type="button" onClick={() => setNudge(false)} aria-label="Close reminder" className="flex h-9 w-9 items-center justify-center rounded-full hover:brightness-95">
          <X size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}
