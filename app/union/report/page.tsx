import Link from 'next/link';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { readDB } from '@/lib/store/db';
import { UNION_COOKIE, unionFromToken } from '@/lib/store/union-auth';
import { monthlyReport, shiftMonth } from '@/lib/report';
import { formatINR } from '@/lib/money';
import { minWageFromEnv } from '@/lib/minwage';
import { todayIST } from '@/lib/today';
import { EmptyState, PageBody } from '@/components/Page';
import { DocActions } from '@/components/DocActions';
import { Lock } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Monthly naka report' };

function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function trend(now: number, before: number): string {
  if (!before) return now ? 'new this month' : '—';
  const pct = Math.round(((now - before) / before) * 100);
  return pct === 0 ? 'same as last month' : `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs last month`;
}

/** One page for a union meeting, a labour office or the press: a naka's month, in numbers. */
export default async function ReportPage({ searchParams }: { searchParams: { month?: string } }) {
  const unionId = unionFromToken(cookies().get(UNION_COOKIE)?.value);
  if (!unionId) {
    return (
      <PageBody>
        <EmptyState icon={<Lock size={26} aria-hidden />} title="Sign in to the union console first">
          <Link href="/union" className="text-primary underline underline-offset-4">
            Union console
          </Link>
        </EmptyState>
      </PageBody>
    );
  }
  const today = todayIST();
  const thisMonth = today.slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(searchParams.month ?? '') && (searchParams.month ?? '') <= thisMonth ? (searchParams.month as string) : thisMonth;
  const db = await readDB();
  const union = db.unions?.find((u) => u.id === unionId);
  const min = minWageFromEnv(process.env);
  const r = monthlyReport(db, unionId, month, today, min.daily);
  const prev = monthlyReport(db, unionId, shiftMonth(month, -1), today, min.daily);
  const partial = r.to < `${month}-28`;

  const kpis: Array<[string, string, string, string?]> = [
    ['Work days recorded', String(r.workDays), `${r.active} of ${r.members} members worked · ${trend(r.workDays, prev.workDays)}`],
    ['Earned', formatINR(r.earned), `received this month: ${formatINR(r.received)}`],
    ['Still held back', formatINR(r.heldBack), `of wages earned this month, unpaid today · ${trend(r.heldBack, prev.heldBack)}`, 'text-owed'],
    ['Below the legal minimum', `${r.belowMin.days} days`, `${formatINR(r.belowMin.gap)} short in all (at about ${formatINR(min.daily)}/day)`, 'text-warning'],
    ['Promises broken', String(r.broken), `disputed cuts: ${formatINR(r.cuts)}`],
    ['Injuries · days without work', `${r.injuries} · ${r.noWorkDays}`, `${r.bankBacked} ${r.bankBacked === 1 ? 'payment' : 'payments'} backed by a bank SMS`],
  ];
  const shareText = [
    `${union?.name ?? 'Union'} · ${monthName(month)}${partial ? ' (so far)' : ''}`,
    ...kpis.map(([k, v, sub]) => `${k}: ${v} (${sub})`),
    ...r.contractors.slice(0, 5).map((c) => `${c.name}: ${formatINR(c.heldBack)} held back, ${c.workers} workers, ${c.broken} broken promises`),
    'Self-recorded by workers, voice-confirmed and sealed; counts across members who chose to share. No names.',
  ].join('\n');

  return (
    <PageBody width="page">
      <DocActions backHref="/union" backLabel="Union console" shareTitle={`Naka report · ${monthName(month)}`} shareText={shareText} />

      <article className="rise mx-auto w-full max-w-[920px] rounded-sm bg-paper px-5 py-8 text-ink shadow-lift sm:px-10 print:max-w-none print:px-0 print:py-0 print:shadow-none">
        <header className="brick-motif flex flex-wrap items-end justify-between gap-3 rounded-md border border-paper-line p-5">
          <div>
            <p className="text-label uppercase text-ink-muted">
              <span lang="hi">मासिक नाका रिपोर्ट</span> · Monthly naka report
            </p>
            <h1 className="text-h1">
              {monthName(month)}
              {partial && <span className="text-body font-medium text-ink-muted"> · so far (to {r.to})</span>}
            </h1>
            <p className="text-body">
              {union?.name} · {union?.place}
            </p>
          </div>
          <nav className="no-print flex items-center gap-1" aria-label="Month">
            <Link href={`/union/report?month=${shiftMonth(month, -1)}`} className="press flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-2" aria-label="Previous month">
              <ChevronLeft size={20} aria-hidden />
            </Link>
            {month < thisMonth && (
              <Link href={`/union/report?month=${shiftMonth(month, 1)}`} className="press flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-2" aria-label="Next month">
                <ChevronRight size={20} aria-hidden />
              </Link>
            )}
          </nav>
        </header>

        <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="This month">
          {kpis.map(([k, v, sub, tone]) => (
            <div key={k} className="rounded-md border border-paper-line p-4">
              <p className="text-label uppercase text-ink-muted">{k}</p>
              <p className={`tabular text-[28px] font-extrabold leading-tight ${tone ?? ''}`}>{v}</p>
              <p className="text-caption text-ink-muted">{sub}</p>
            </div>
          ))}
        </section>

        <section className="mt-8" aria-label="By contractor">
          <h2 className="text-h2">
            <span lang="hi">ठेकेदार</span> · By contractor
          </h2>
          <div className="mt-2 overflow-x-auto">
            <table className="tabular w-full min-w-[620px] border-collapse text-body">
              <thead>
                <tr className="border-b-2 border-ink text-left text-label uppercase">
                  <th className="py-2 pr-2">Contractor</th>
                  <th className="py-2 pr-2 text-right">Workers</th>
                  <th className="py-2 pr-2 text-right">Work days</th>
                  <th className="py-2 pr-2 text-right">Earned</th>
                  <th className="py-2 pr-2 text-right">Held back</th>
                  <th className="py-2 pr-2 text-right">Below min.</th>
                  <th className="py-2 pr-2 text-right">Broken promises</th>
                  <th className="py-2 text-right">Cuts</th>
                </tr>
              </thead>
              <tbody>
                {r.contractors.map((c) => (
                  <tr key={c.name} className="border-b border-paper-line">
                    <td className="py-1.5 pr-2 font-semibold">{c.name}</td>
                    <td className="py-1.5 pr-2 text-right">{c.workers}</td>
                    <td className="py-1.5 pr-2 text-right">{c.workDays}</td>
                    <td className="py-1.5 pr-2 text-right">{formatINR(c.earned)}</td>
                    <td className={`py-1.5 pr-2 text-right font-semibold ${c.heldBack ? 'text-owed' : ''}`}>{c.heldBack ? formatINR(c.heldBack) : '—'}</td>
                    <td className="py-1.5 pr-2 text-right">{c.belowMinDays || '—'}</td>
                    <td className="py-1.5 pr-2 text-right">{c.broken || '—'}</td>
                    <td className="py-1.5 text-right">{c.cuts ? formatINR(c.cuts) : '—'}</td>
                  </tr>
                ))}
                {r.contractors.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-4 text-ink-muted">
                      Nothing recorded this month.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {r.sites.length > 0 && (
          <section className="mt-8" aria-label="By naka">
            <h2 className="text-h2">
              <span lang="hi">नाका / साइट</span> · Where wages were held back
            </h2>
            <ul className="mt-2 flex flex-col">
              {r.sites.map((s) => (
                <li key={s.site} className="flex items-baseline justify-between gap-3 border-b border-paper-line py-1.5 text-body">
                  <span className="font-semibold">{s.site}</span>
                  <span className="tabular">
                    <span className="font-semibold text-owed">{formatINR(s.heldBack)}</span> <span className="text-ink-muted">· {s.workers} workers</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-8 border-t border-paper-line pt-3 text-caption text-ink-muted">
          Self-recorded by workers, confirmed by voice and sealed in tamper-evident records; counts across the {r.members} members who chose to share with the union. No names, no phone numbers.
          “Held back” is what is still unpaid today for work done this month (payments clear the oldest days first). Minimum wage: {min.label}; {min.source}
        </p>
      </article>
    </PageBody>
  );
}
