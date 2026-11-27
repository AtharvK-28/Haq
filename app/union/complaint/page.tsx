import Link from 'next/link';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { FileSignature } from 'lucide-react';
import { readDB } from '@/lib/store/db';
import { LANG_COOKIE } from '@/lib/store/auth';
import { UNION_COOKIE, unionFromToken } from '@/lib/store/union-auth';
import { collectiveLetter, unionOverview } from '@/lib/union';
import { formatINR } from '@/lib/money';
import { todayIST } from '@/lib/today';
import { EmptyState, PageBody } from '@/components/Page';
import { DocActions } from '@/components/DocActions';
import type { Lang } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Collective complaint' };

/** One complaint for every consenting member owed by the same contractor. Addressed to a labour office, never the contractor. */
export default async function CollectiveComplaintPage({ searchParams }: { searchParams: { c?: string; lang?: string } }) {
  const unionId = unionFromToken(cookies().get(UNION_COOKIE)?.value);
  const raw = searchParams.lang ?? cookies().get(LANG_COOKIE)?.value;
  const lang: Lang = raw === 'mr' || raw === 'en' ? raw : 'hi';
  if (!unionId) {
    return (
      <PageBody>
        <EmptyState icon={<FileSignature size={26} aria-hidden />} title="Union sign-in needed">
          <Link href="/union" className="text-primary underline underline-offset-4">
            Sign in to the union console
          </Link>
        </EmptyState>
      </PageBody>
    );
  }

  const db = await readDB();
  const union = db.unions?.find((u) => u.id === unionId);
  const today = todayIST();
  const all = unionOverview(db, unionId, today).contractors.find((c) => c.key === searchParams.c);
  if (all && !all.unlocked) {
    return (
      <PageBody>
        <EmptyState icon={<FileSignature size={26} aria-hidden />} title={`Waiting for members: ${all.agreed.length} of ${all.needed} have agreed`}>
          Each owed member is asked privately on their next call. The collective complaint opens only when {all.needed} say yes.{' '}
          <Link href="/union" className="text-primary underline underline-offset-4">
            Back to the union console
          </Link>
        </EmptyState>
      </PageBody>
    );
  }
  // Only the members who said yes are named in the complaint.
  const agreedMembers = all ? all.members.filter((m) => all.agreed.includes(m.workerId)) : [];
  const pattern = all
    ? {
        ...all,
        members: agreedMembers,
        workersOwed: agreedMembers.length,
        owed: agreedMembers.reduce((s, m) => s + m.owed, 0),
        oldestDays: Math.max(0, ...agreedMembers.map((m) => m.oldestDays)),
        avgDaysLate: agreedMembers.length ? Math.round(agreedMembers.reduce((s, m) => s + m.oldestDays, 0) / agreedMembers.length) : 0,
      }
    : undefined;
  if (!pattern) {
    return (
      <PageBody>
        <EmptyState icon={<FileSignature size={26} aria-hidden />} title="Nothing is owed by this contractor to sharing members">
          <Link href="/union" className="text-primary underline underline-offset-4">
            Back to the union console
          </Link>
        </EmptyState>
      </PageBody>
    );
  }

  const letter = collectiveLetter(pattern, union?.name ?? 'Union', lang);
  const date = new Date(`${today}T00:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shareText = [letter.subject, '', ...letter.paragraphs, '', ...pattern.members.map((m) => `${m.name}: ${formatINR(m.owed)} · ${m.code}`)].join('\n');

  return (
    <PageBody>
      <DocActions
        backHref="/union"
        backLabel="Union"
        shareTitle={letter.subject}
        shareText={shareText}
        langs={(['hi', 'mr', 'en'] as Lang[]).map((l) => ({ id: l, href: `/union/complaint?c=${encodeURIComponent(pattern.key)}&lang=${l}`, active: l === lang }))}
      />
      <article lang={lang === 'en' ? 'en' : lang} className="rise mx-auto w-full max-w-[880px] rounded-sm bg-paper px-6 py-10 text-ink shadow-lift sm:px-12 print:max-w-none print:px-0 print:py-0 print:shadow-none">
        <header className="brick-motif flex flex-wrap items-end justify-between gap-2 rounded-md border border-paper-line px-5 py-4">
          <div>
            <p className="text-h2">{union?.name}</p>
            <p className="text-body text-ink-muted">{union?.place}</p>
          </div>
          <p className="text-body">{date}</p>
        </header>

        <div className="mt-6 text-body-lg">
          <p>{letter.to}</p>
          <div
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-label={letter.recipientHint}
            className="mt-1 min-h-[3.5em] whitespace-pre-wrap rounded-sm border border-dashed border-paper-line px-2 py-1 text-body text-ink-muted outline-none focus:border-primary print:border-0 print:px-0"
          >
            {letter.recipientHint}
          </div>
        </div>

        <p className="mt-6 text-body-lg font-bold">{letter.subject}</p>
        <p className="mt-4 text-body-lg">{letter.salutation}</p>
        <div className="mt-3 flex flex-col gap-3 text-body-lg leading-[1.7]">
          {letter.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>

        <div className="mt-8 overflow-x-auto">
          <table className="tabular w-full min-w-[640px] border-collapse text-body">
            <thead>
              <tr className="border-b-2 border-ink text-left">
                {letter.columns.map((c, i) => (
                  <th key={c} className={`py-2 pr-2 font-semibold ${i >= 2 && i <= 6 ? 'text-right' : ''}`}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pattern.members.map((m) => (
                <tr key={m.workerId} className="border-b border-paper-line">
                  <td className="py-1.5 pr-2 font-semibold">{m.name}</td>
                  <td className="py-1.5 pr-2">{m.phone}</td>
                  <td className="py-1.5 pr-2 text-right">{m.days}</td>
                  <td className="py-1.5 pr-2 text-right">{formatINR(m.earned)}</td>
                  <td className="py-1.5 pr-2 text-right">{formatINR(m.received)}</td>
                  <td className="py-1.5 pr-2 text-right font-semibold">{formatINR(m.owed)}</td>
                  <td className="py-1.5 pr-2 text-right">{m.oldestDays}</td>
                  <td className="py-1.5 font-mono text-caption">{m.code}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-ink font-bold">
                <td colSpan={5} className="py-2 text-right">
                  {lang === 'en' ? 'Total owed' : lang === 'mr' ? 'एकूण बाकी' : 'कुल बाकी'}
                </td>
                <td className="py-2 pr-2 text-right">{formatINR(pattern.owed)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="mt-8 text-body-lg">{letter.closing}</p>
        <div className="mt-6 flex flex-col items-start gap-1 sm:items-end">
          <div className="h-24 w-64 rounded-sm border border-paper-line" aria-hidden />
          <p className="text-caption text-ink-muted">{letter.signature}</p>
        </div>
      </article>
    </PageBody>
  );
}
