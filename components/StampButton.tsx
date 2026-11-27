'use client';

import { useState } from 'react';
import { Bitcoin, Download, Loader2 } from 'lucide-react';

/** Stamp one day's anchor on Bitcoin through a free OpenTimestamps calendar, then offer the .ots proof. */
export function StampButton({ date, stamped }: { date: string; stamped: boolean }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>(stamped ? 'done' : 'idle');
  const [error, setError] = useState('');

  if (state === 'done') {
    return (
      <a href={`/api/anchors/${date}?ots=1`} className="press flex min-h-11 items-center gap-1.5 rounded-full bg-success-soft px-3 text-caption font-semibold text-success">
        <Download size={16} aria-hidden /> .ots proof
      </a>
    );
  }
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={state === 'busy'}
        onClick={async () => {
          setState('busy');
          const res = await fetch(`/api/anchors/${date}`, { method: 'POST' }).catch(() => null);
          if (res?.ok) return setState('done');
          const body = (await res?.json().catch(() => null)) as { error?: string } | null;
          setError(body?.error ?? 'Network error');
          setState('error');
        }}
        className="press flex min-h-11 items-center gap-1.5 rounded-full border border-border px-3 text-caption font-semibold hover:bg-surface-2 disabled:opacity-60"
      >
        {state === 'busy' ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Bitcoin size={16} aria-hidden />} Stamp on Bitcoin
      </button>
      {state === 'error' && <span className="max-w-[220px] text-right text-caption text-danger">{error}</span>}
    </span>
  );
}
