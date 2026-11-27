'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogIn, LogOut, Users } from 'lucide-react';

export function UnionLogin({ demoCode }: { demoCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch('/api/union/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) router.refresh();
    else setError(res?.status === 401 ? 'That access code is not right.' : 'Connection failed. Please try again.');
  };

  return (
    <div className="rise mx-auto flex w-full max-w-md flex-col gap-5 rounded-xl bg-surface p-6 shadow-lift">
      <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary-soft text-primary">
        <Users size={26} aria-hidden />
      </span>
      <div>
        <h1 className="text-h2">
          <span lang="hi">यूनियन कंसोल</span> · Union console
        </h1>
        <p className="mt-1 text-body text-muted">For union and NGO offices. You will only see members who chose to share their records with you.</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="union-code" className="text-label uppercase text-muted">
          Access code
        </label>
        <input
          id="union-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
          className="tabular min-h-12 rounded-md border border-border bg-bg px-3 font-mono text-body-lg uppercase outline-none focus:border-primary"
          aria-invalid={!!error}
          aria-describedby={error ? 'union-error' : demoCode ? 'union-demo' : undefined}
        />
        {error && (
          <p id="union-error" className="text-body text-danger">
            {error}
          </p>
        )}
        {demoCode && (
          <p id="union-demo" className="text-caption text-muted">
            Demo access code: <button type="button" onClick={() => setCode(demoCode)} className="font-mono font-semibold text-primary underline underline-offset-4">{demoCode}</button>
          </p>
        )}
        <button type="submit" disabled={busy || !code.trim()} className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">
          {busy ? <Loader2 size={18} className="spin" aria-hidden /> : <LogIn size={18} aria-hidden />} Sign in
        </button>
      </form>
    </div>
  );
}

export function UnionLogout() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => void fetch('/api/union/login', { method: 'DELETE' }).then(() => router.refresh())}
      className="press flex min-h-11 items-center gap-2 rounded-full bg-surface-2 px-4 text-body font-semibold text-muted hover:text-text"
    >
      <LogOut size={16} aria-hidden /> Sign out
    </button>
  );
}
