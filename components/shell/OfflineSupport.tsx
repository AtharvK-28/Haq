'use client';

import { useEffect, useState } from 'react';
import { CloudOff, CloudUpload } from 'lucide-react';
import { flush, OUTBOX_EVENT, pending } from '@/lib/outbox';
import { DEMO_EVENT, simulatedOffline } from '@/lib/demo';

/**
 * Works with no signal: registers the service worker (production builds), shows when the phone is
 * offline and how many confirmed entries are waiting, and sends them as soon as signal returns.
 */
export function OfflineSupport() {
  const [online, setOnline] = useState(true);
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    const refresh = () => setWaiting(pending().length);
    const up = () => {
      setOnline(true);
      void flush().then(refresh);
    };
    const down = () => setOnline(false);
    // The demo's "pretend no signal" switch behaves like a real outage.
    const demo = () => {
      if (simulatedOffline()) down();
      else if (navigator.onLine) up();
    };
    setOnline(navigator.onLine && !simulatedOffline());
    refresh();
    if (navigator.onLine && pending().length) void flush().then(refresh);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    window.addEventListener(OUTBOX_EVENT, refresh);
    window.addEventListener(DEMO_EVENT, demo);
    // "online" can fire a moment before requests go through: keep trying while anything waits.
    const retry = setInterval(() => {
      if (navigator.onLine && pending().length) void flush().then(refresh);
    }, 4000);
    return () => {
      clearInterval(retry);
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
      window.removeEventListener(OUTBOX_EVENT, refresh);
      window.removeEventListener(DEMO_EVENT, demo);
    };
  }, []);

  if (online && !waiting) return null;
  return (
    <div role="status" className="no-print pointer-events-none fixed inset-x-0 top-0 z-overlay flex justify-center px-3 pt-[max(8px,env(safe-area-inset-top))]">
      <p className="flex items-center gap-2 rounded-full bg-text px-4 py-2 text-caption font-semibold text-bg shadow-lift">
        {online ? <CloudUpload size={16} aria-hidden /> : <CloudOff size={16} aria-hidden />}
        {online ? (
          <span>
            <span lang="hi">{waiting} एंट्री भेजी जा रही हैं</span> · Sending {waiting}
          </span>
        ) : (
          <span>
            <span lang="hi">सिग्नल नहीं। एंट्री फ़ोन पर रखी हैं{waiting ? ` (${waiting})` : ''}</span> · No signal: saved on this phone, sealed when back online
          </span>
        )}
      </p>
    </div>
  );
}
