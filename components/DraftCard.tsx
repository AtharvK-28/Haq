'use client';

import { CalendarClock, Check, PencilLine, Undo2, X } from 'lucide-react';
import type { DialogState, DraftKind } from '@/lib/dialog/machine';
import { addDays } from '@/lib/parser';
import { balanceFor, formatINR } from '@/lib/money';
import { StatusPill } from './StatusPill';

const DRAFT_MODES = new Set(['CONFIRMING', 'CONFIRM_SANITY', 'CONFIRM_CONTRACTOR', 'CONFIRM_REPEAT', 'ASK_FIELD', 'ASK_WHAT_WRONG']);

function Row({ deva, roman, value, strong = false, tone }: { deva: string; roman: string; value: React.ReactNode; strong?: boolean; tone?: 'owed' | 'paid' }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border py-1 last:border-0">
      <span className="text-body text-muted">
        <span lang="hi">{deva}</span> <span lang="en" className="text-caption">· {roman}</span>
      </span>
      <span className={`tabular text-right ${strong ? 'text-h2' : 'text-body-lg font-semibold'} ${tone === 'owed' ? 'text-owed' : tone === 'paid' ? 'text-paid' : ''}`}>
        {value}
      </span>
    </div>
  );
}

function YesNo({ onAnswer }: { onAnswer: (v: 'yes' | 'no') => void }) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-3">
      <button type="button" onClick={() => onAnswer('yes')} className="flex h-12 items-center justify-center gap-2 rounded-md border-2 border-success bg-surface text-body-lg font-semibold text-success hover:bg-surface-2">
        <Check size={20} aria-hidden /> <span lang="hi">हाँ</span>
      </button>
      <button type="button" onClick={() => onAnswer('no')} className="flex h-12 items-center justify-center gap-2 rounded-md border-2 border-danger bg-surface text-body-lg font-semibold text-danger hover:bg-surface-2">
        <X size={20} aria-hidden /> <span lang="hi">नहीं</span>
      </button>
    </div>
  );
}

const KIND_NAME: Record<DraftKind, [string, string]> = {
  work: ['काम', 'Work'],
  payment: ['भुगतान', 'Payment'],
  promise: ['पैसे देने का वादा', 'Promise to pay'],
  deduction: ['कटौती', 'Cut (disputed)'],
  incident: ['काम पर चोट', 'Injury at work'],
  agreement: ['पक्की बात', 'Agreement at hiring'],
};

function shortDate(iso: string, today: string): string {
  if (iso === today) return 'आज · Today';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** The entry waiting for a spoken "haan". Buttons are a secondary path for accessibility. */
export function DraftCard({ dialog, savedFlash, onAnswer }: { dialog: DialogState; savedFlash: boolean; onAnswer: (v: 'yes' | 'no') => void }) {
  const d = dialog.draft;
  if (savedFlash) {
    return (
      <div className="flex items-center gap-3 rounded-lg border-2 border-success bg-surface p-4 shadow-card" role="status">
        <Check className="text-success" size={28} aria-hidden />
        <p className="text-body-lg font-semibold">
          <span lang="hi">लिख लिया</span> <span lang="en" className="text-muted">· Saved</span>
        </p>
      </div>
    );
  }

  if (dialog.mode === 'CONFIRM_UNDO') {
    return (
      <section aria-label="Confirm undo" className="rounded-lg border-2 border-danger bg-surface p-4 shadow-card">
        <p className="flex items-center gap-2 text-body-lg font-semibold">
          <Undo2 size={20} className="text-danger" aria-hidden /> <span lang="hi">आखिरी एंट्री हटाएँ?</span> <span lang="en" className="text-body text-muted">· Undo last entry?</span>
        </p>
        <p className="text-caption text-muted">It stays in the record, struck out, so the history can&apos;t be rewritten.</p>
        <YesNo onAnswer={onAnswer} />
      </section>
    );
  }

  if (dialog.mode === 'CONFIRM_FIX' && dialog.fix) {
    const fix = dialog.fix;
    const target = dialog.entries.find((e) => e.id === fix.id);
    return (
      <section aria-label="Confirm change" className="rounded-lg border-2 border-warning bg-surface p-4 shadow-card">
        <p className="flex items-center gap-2 text-body-lg font-semibold">
          <PencilLine size={20} className="text-warning" aria-hidden /> <span lang="hi">सेव की गई एंट्री बदलें?</span>{' '}
          <span lang="en" className="text-body text-muted">· Change a saved entry?</span>
        </p>
        {target && (
          <Row
            deva={fix.field === 'agreed' ? 'तय' : 'मिले'}
            roman={`${shortDate(target.date, dialog.today)} · ${fix.field === 'agreed' ? 'Agreed' : 'Received'}`}
            value={
              <>
                <span className="text-muted line-through">{formatINR(target[fix.field])}</span> → {formatINR(fix.to)}
              </>
            }
          />
        )}
        <p className="text-caption text-muted">The old entry stays in the record, struck out.</p>
        <YesNo onAnswer={onAnswer} />
      </section>
    );
  }

  if (dialog.mode === 'CONFIRM_PROMISE') {
    const promise = dialog.entries.find((e) => e.id === dialog.promiseId);
    const who = dialog.contractors.find((c) => c.id === promise?.contractorId)?.name;
    return (
      <section aria-label="Was the promise kept?" className="rounded-lg border-2 border-info bg-surface p-4 shadow-card">
        <p className="flex items-center gap-2 text-body-lg font-semibold">
          <CalendarClock size={20} className="text-info" aria-hidden /> <span lang="hi">वादे के पैसे मिले?</span>{' '}
          <span lang="en" className="text-body text-muted">· Were you paid as promised?</span>
        </p>
        {promise && (
          <Row
            deva={who ?? 'ठेकेदार'}
            roman={promise.dueDate ? `by ${shortDate(promise.dueDate, dialog.today)}` : 'Promise'}
            value={promise.amount !== undefined ? formatINR(promise.amount) : '—'}
          />
        )}
        <YesNo onAnswer={onAnswer} />
      </section>
    );
  }

  if (!d || !DRAFT_MODES.has(dialog.mode)) return null;

  const pending = (v: number | undefined) => (v === undefined ? <span className="text-muted">—</span> : formatINR(v));
  const awaitingYes = dialog.mode === 'CONFIRMING' || dialog.mode === 'CONFIRM_SANITY' || dialog.mode === 'CONFIRM_CONTRACTOR' || dialog.mode === 'CONFIRM_REPEAT';
  const days = d.kind === 'work' ? Math.max(1, d.days ?? 1) : 1;
  const when = days > 1 ? `${shortDate(addDays(d.date, -(days - 1)), dialog.today)} – ${shortDate(d.date, dialog.today)}` : shortDate(d.date, dialog.today);

  const overtime = d.kind === 'work' ? d.overtime ?? 0 : 0;
  let balance: number | undefined;
  if (d.kind === 'work' && d.agreed !== undefined) balance = d.agreed * days + overtime - (d.paid ?? 0);
  if (d.kind === 'payment' && d.paid !== undefined) {
    const now = d.contractorId ? balanceFor(dialog.entries, d.contractorId).balance : 0;
    balance = now - d.paid;
  }

  return (
    <section aria-label="Entry to confirm" className="rounded-lg border-2 border-warning bg-surface p-4 shadow-card">
      <div className="mb-1 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-label uppercase text-muted">
            {d.kind === 'payment' && d.advance ? (
              <>
                <span lang="hi">एडवांस</span> · Advance
              </>
            ) : (
              <>
                <span lang="hi">{KIND_NAME[d.kind][0]}</span> · {KIND_NAME[d.kind][1]}
              </>
            )}
            {days > 1 ? ` · ${days} din` : ''}
            {d.half ? ' · आधा दिन' : ''} · {when}
          </p>
          <p className="truncate text-body-lg font-semibold">
            {d.contractor ?? <span className="text-muted">ठेकेदार? · Contractor?</span>}
            {(d.kind === 'work' || d.kind === 'incident') && d.site && <span className="font-normal text-muted"> · {d.site}</span>}
          </p>
        </div>
        <StatusPill variant={dialog.mode === 'ASK_FIELD' || dialog.mode === 'ASK_WHAT_WRONG' ? 'info' : 'warning'} />
      </div>
      {d.lump && <Row deva="पूरे काम के" roman="Whole job" value={pending(d.agreed)} strong />}
      {d.lump && d.paid ? <Row deva="मिले" roman="Received" value={formatINR(d.paid)} tone="paid" /> : null}
      {d.theka && <Row deva={d.thekaDone ? 'ठेका पूरा' : 'ठेके का काम'} roman={d.thekaDone ? 'Contract finished' : 'Contract work'} value={d.thekaDone ? formatINR(d.agreed ?? 0) : '✓'} />}
      {d.kind === 'work' && !d.theka && <Row deva={days > 1 ? 'रोज़ तय' : 'तय'} roman={days > 1 ? 'Per day' : 'Agreed'} value={pending(d.agreed)} />}
      {overtime > 0 && <Row deva="ओवरटाइम" roman={d.hours ? `Overtime · ${d.hours} h` : 'Overtime'} value={formatINR(overtime)} />}
      {(d.kind === 'work' || d.kind === 'payment') && (
        <>
          <Row deva="मिले" roman="Received" value={pending(d.paid)} tone="paid" />
          {d.theka && !d.thekaDone ? null : balance !== undefined && balance < 0 ? (
            // Paid more than was owed: the extra is an advance on the worker, never "−₹350 owed".
            <Row deva="आप पर एडवांस" roman="Advance (on you)" value={formatINR(-balance)} strong />
          ) : (
            <Row deva={d.kind === 'payment' ? 'अब बाकी' : 'बाकी'} roman="Owed" value={pending(balance)} strong tone="owed" />
          )}
        </>
      )}
      {d.kind === 'promise' && (
        <>
          <Row deva="कब तक" roman="By" value={d.dueDate ? shortDate(d.dueDate, dialog.today) : <span className="text-muted">—</span>} />
          <Row deva="रकम" roman="Amount" value={pending(d.amount)} strong />
        </>
      )}
      {d.kind === 'agreement' && !d.lump && (
        <>
          <Row deva="रोज़" roman="Per day" value={pending(d.agreed)} strong />
          {d.days ? <Row deva="कितने दिन" roman="Days" value={String(d.days)} /> : null}
        </>
      )}
      {d.kind === 'deduction' && <Row deva="काटे" roman="Cut (not taken off what you're owed)" value={pending(d.amount)} strong tone="owed" />}
      {awaitingYes && <YesNo onAnswer={onAnswer} />}
    </section>
  );
}
