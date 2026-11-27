'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, SearchX, ShieldAlert, ShieldCheck } from 'lucide-react';
import { formatINR } from '@/lib/money';
import type { VerifyResult } from '@/lib/verify';

function when(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
}
function day(iso?: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function VerifyForm({ initialCode }: { initialCode: string }) {
  const [input, setInput] = useState(initialCode);
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; result?: VerifyResult; message?: string }>({ status: 'idle' });

  const check = useCallback(async (value: string) => {
    if (!value.trim()) return;
    setState({ status: 'loading' });
    try {
      const res = await fetch(`/api/verify?code=${encodeURIComponent(value)}`);
      const body = (await res.json()) as VerifyResult & { error?: string };
      if (!res.ok) setState({ status: 'error', message: body.error ?? 'Could not check this code.' });
      else setState({ status: 'done', result: body });
    } catch {
      setState({ status: 'error', message: 'Connection failed. Please try again.' });
    }
  }, []);

  useEffect(() => {
    if (initialCode) void check(initialCode);
  }, [initialCode, check]);

  const r = state.result;

  return (
    <div className="flex flex-col gap-5">
      <form
        className="rise rise-1 flex flex-col gap-3 rounded-xl bg-surface p-4 shadow-card"
        onSubmit={(e) => {
          e.preventDefault();
          void check(input);
        }}
      >
        <label htmlFor="verify-input" className="text-label uppercase text-muted">
          Code or shared message
        </label>
        <textarea
          id="verify-input"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="MH-EB3A-40E6"
          className="tabular w-full resize-y rounded-md border border-border bg-bg px-3 py-2 font-mono text-body-lg outline-none focus:border-primary"
          aria-describedby="verify-help"
        />
        <p id="verify-help" className="text-caption text-muted">
          Only a summary is shown: the worker&apos;s name, a masked phone number and the amounts. The full record stays with the worker.
        </p>
        <button type="submit" disabled={state.status === 'loading'} className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-body-lg font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">
          {state.status === 'loading' ? <Loader2 size={20} className="spin" aria-hidden /> : <ShieldCheck size={20} aria-hidden />}
          <span lang="hi">जाँचें</span> · Check
        </button>
      </form>

      <div aria-live="polite">
        {state.status === 'error' && <p className="rounded-md bg-danger-soft px-4 py-3 text-body text-danger">{state.message}</p>}

        {state.status === 'done' && r && !r.found && (
          <div className="rise flex items-start gap-3 rounded-xl bg-surface p-5 shadow-card">
            <SearchX className="mt-0.5 shrink-0 text-muted" size={24} aria-hidden />
            <div>
              <p className="text-body-lg font-semibold">No record has this code.</p>
              <p className="text-body text-muted">Check the code for typos. It looks like MH- followed by eight letters and digits.</p>
            </div>
          </div>
        )}

        {state.status === 'done' && r?.found && (
          <section className={`rise overflow-hidden rounded-xl bg-surface shadow-lift`}>
            <div className={`flex items-start gap-3 px-5 py-4 ${r.ok ? 'bg-success-soft' : 'bg-danger-soft'}`}>
              {r.ok ? <ShieldCheck className="mt-0.5 shrink-0 text-success" size={28} aria-hidden /> : <ShieldAlert className="mt-0.5 shrink-0 text-danger" size={28} aria-hidden />}
              <div>
                <p className={`text-h2 ${r.ok ? 'text-success' : 'text-danger'}`}>{r.ok ? 'Genuine and unchanged' : 'Changed after it was shared'}</p>
                <p className="text-body">
                  {r.ok
                    ? `Every entry up to this code still matches its seal. Sealed ${when(r.sealedAt)} IST.`
                    : 'At least one entry in this record no longer matches its seal. Do not rely on it.'}
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4 text-body">
              <div>
                <dt className="text-caption text-muted">Worker</dt>
                <dd className="font-semibold">{r.worker?.name}</dd>
              </div>
              <div>
                <dt className="text-caption text-muted">Phone</dt>
                <dd className="tabular">{r.worker?.phone}</dd>
              </div>
              <div>
                <dt className="text-caption text-muted">Entries</dt>
                <dd className="tabular">{r.entries}</dd>
              </div>
              <div>
                <dt className="text-caption text-muted">Backed by co-workers</dt>
                <dd className="tabular">{r.corroborated ?? 0} work days</dd>
              </div>
              <div>
                <dt className="text-caption text-muted">Witnessed by name</dt>
                <dd className="tabular">{r.witnessed ?? 0} days</dd>
              </div>
              <div>
                <dt className="text-caption text-muted">Publicly anchored</dt>
                <dd className="tabular" title={r.anchorRoot}>
                  {r.anchoredOn ? (
                    <a href="/ledger" className="underline underline-offset-4">
                      by {day(r.anchoredOn)}
                    </a>
                  ) : (
                    'tonight'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-muted">Period</dt>
                <dd className="tabular">
                  {day(r.firstDate)} – {day(r.lastDate)}
                </dd>
              </div>
            </dl>
            <div className="border-t border-border px-5 py-4">
              <p className="mb-2 text-label uppercase text-muted">Owed at the time of sharing</p>
              <ul className="flex flex-col gap-1.5">
                {r.contractors?.map((c) => (
                  <li key={c.name} className="flex items-baseline justify-between gap-3">
                    <span>
                      {c.name}
                      {c.site && <span className="text-muted"> · {c.site}</span>}
                    </span>
                    <span className={`tabular font-semibold ${c.balance > 0 ? 'text-owed' : 'text-success'}`}>{formatINR(c.balance)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-baseline justify-between border-t border-border pt-3 text-h2">
                <span>Total</span>
                <span className="tabular">{formatINR(r.total ?? 0)}</span>
              </p>
            </div>
            {(r.laterEntries ?? 0) > 0 && (
              <p className="border-t border-border px-5 py-3 text-caption text-muted">
                {r.laterEntries} more entr{r.laterEntries === 1 ? 'y has' : 'ies have'} been added since this was shared{r.intactNow ? ', and the full record is still intact.' : '.'}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
