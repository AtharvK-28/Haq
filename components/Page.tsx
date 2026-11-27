import Link from 'next/link';
import { Lock, Mic } from 'lucide-react';

/** Page title: Devanagari first, Roman/English beside it (DESIGN_SYSTEM: bilingual by default). */
export function PageHeader({ deva, roman, sub, actions }: { deva: string; roman: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="rise flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[30px] font-bold leading-[1.15] tracking-tight md:text-h1">
          <span lang="hi">{deva}</span> <span lang="en" className="text-body-lg font-medium text-muted">· {roman}</span>
        </h1>
        {sub && <div className="mt-1 max-w-[62ch] text-body text-muted">{sub}</div>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function PageBody({ children, width = 'diary' }: { children: React.ReactNode; width?: 'call' | 'diary' | 'page' }) {
  const max = width === 'call' ? 'max-w-call' : width === 'page' ? 'max-w-page' : 'max-w-diary';
  return <div className={`mx-auto flex w-full ${max} flex-col gap-6 px-4 pb-10 pt-5 md:px-8 md:pt-8`}>{children}</div>;
}

/** Shown on private pages when the worker has a PIN and this browser hasn't unlocked yet. */
export function LockedState({ name }: { name?: string }) {
  return (
    <div className="rise mx-auto flex max-w-md flex-col items-center gap-4 rounded-xl bg-surface px-6 py-10 text-center shadow-lift">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Lock size={28} strokeWidth={1.75} aria-hidden />
      </span>
      <h2 className="text-h2">
        <span lang="hi">डायरी पर पिन लगा है</span>
      </h2>
      <p className="text-body text-muted">
        {name ? `${name}'s diary is protected by a voice PIN. ` : 'This diary is protected by a voice PIN. '}
        Start a call and say the PIN to open it on this device for 30 minutes.
      </p>
      <Link href="/" className="press flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-body-lg font-semibold text-on-primary hover:bg-primary-hover">
        <Mic size={20} aria-hidden /> <span lang="hi">कॉल करें</span> · Call
      </Link>
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon: React.ReactNode; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 text-muted">{icon}</span>
      <h2 className="text-body-lg font-semibold">{title}</h2>
      {children && <div className="max-w-[48ch] text-body text-muted">{children}</div>}
    </div>
  );
}
