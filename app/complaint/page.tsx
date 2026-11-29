import Link from 'next/link';
import { displayPhone } from '@/lib/phone';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { FileSignature } from 'lucide-react';
import { pageContext, t3 } from '@/lib/store/page';
import { chainOf, workerByPhone } from '@/lib/store/queries';
import { verifyChain } from '@/lib/chain';
import { QrCode } from '@/components/QrCode';
import { buildLetter } from '@/lib/letter';
import { formatINR } from '@/lib/money';
import { todayIST } from '@/lib/today';
import { EmptyState, LockedState, PageBody } from '@/components/Page';
import { DocActions } from '@/components/DocActions';
import { HelplineCard } from '@/components/HelplineCard';
import { kindLabel, siteCell } from '@/lib/entryLabel';
import type { Lang } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Complaint letter' };

function rowDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** A ready-to-sign complaint about unpaid wages, made from the worker's sealed record. */
export default async function ComplaintPage({ searchParams }: { searchParams: { phone?: string; contractor?: string; lang?: string } }) {
  const { db, session: s, lang, phone } = await pageContext(searchParams);
  if (s.locked) return <PageBody><LockedState name={s.worker?.name} /></PageBody>;

  const raw = workerByPhone(db, phone);
  const owing = s.balances.byContractor.filter((b) => b.balance > 0).sort((a, b) => b.balance - a.balance);
  const contractor = s.contractors.find((c) => c.id === (searchParams.contractor ?? owing[0]?.id));
  if (!raw || !s.worker || !contractor) {
    return (
      <PageBody>
        <EmptyState icon={<FileSignature size={26} aria-hidden />} title={t3(lang, 'शिकायत के लिए कोई बकाया नहीं', 'तक्रारीसाठी कोणतीही थकबाकी नाही', 'Nothing owed to complain about')}>
          <Link href="/papers" className="text-primary underline underline-offset-4">
            {t3(lang, 'कागज़ पर वापस', 'कागदांवर परत', 'Back to papers')}
          </Link>
        </EmptyState>
      </PageBody>
    );
  }

  const code = verifyChain(chainOf(db, raw.id)).code;
  const letter = buildLetter({ worker: raw, contractor, entries: s.entries, today: todayIST(), code }, lang);
  const host = headers().get('host') ?? 'localhost:3000';
  const proto = headers().get('x-forwarded-proto') ?? 'http';
  const verifyUrl = `${proto}://${host}/verify?code=${code}`;
  const shareText = [letter.subject, '', ...letter.paragraphs, '', `${t3(lang, 'बाकी', 'बाकी', 'Owed')}: ${formatINR(letter.owed)}`, `${t3(lang, 'जाँच करें', 'तपासा', 'Verify')}: ${verifyUrl}`].join('\n');

  return (
    <PageBody>
      <DocActions
        backHref="/papers"
        backLabel={t3(lang, 'कागज़', 'कागद', 'Papers')}
        shareTitle={letter.subject}
        shareText={shareText}
        langs={['hi', 'mr', 'en'].map((l) => ({ id: l as Lang, href: `/complaint?contractor=${contractor.id}&lang=${l}`, active: l === lang }))}
      />

      <article lang={lang === 'en' ? 'en' : lang} className="rise mx-auto w-full max-w-[760px] rounded-sm bg-paper px-6 py-10 text-ink shadow-lift sm:px-12 print:max-w-none print:px-0 print:py-0 print:shadow-none">
        <p className="text-right text-body">{letter.dateLabel}</p>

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
        <p className="mt-4 text-body-lg font-semibold">{letter.principalLabel}</p>
        <div
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-label={letter.principalLabel}
          className={`mt-1 min-h-[2.2em] whitespace-pre-wrap rounded-sm border border-dashed border-paper-line px-2 py-1 outline-none focus:border-primary print:border-0 print:border-b print:px-0 ${letter.principal ? 'text-body-lg font-semibold text-ink' : 'text-body text-ink-muted'}`}
        >
          {letter.principal ?? letter.principalHint}
        </div>

        <h2 className="mt-8 text-label uppercase text-ink-muted">{letter.tableTitle}</h2>
        <table className="tabular mt-2 w-full border-collapse text-body">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              {letter.columns.map((c, i) => (
                <th key={c} className={`py-2 pr-2 font-semibold ${i >= 2 ? 'text-right' : ''}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {letter.rows.map((e) => (
              <tr key={e.id} className="border-b border-paper-line">
                <td className="py-1.5 pr-2">{rowDate(e.date, lang)}</td>
                <td className="py-1.5 pr-2">{e.kind === 'payment' ? kindLabel(e, lang) : siteCell(e, lang)}</td>
                <td className="py-1.5 pr-2 text-right">{e.kind === 'payment' ? '—' : formatINR(e.agreed)}</td>
                <td className="py-1.5 pr-2 text-right">{formatINR(e.paid)}</td>
                <td className="py-1.5 text-right">{letter.held.includes(e.id) ? '—' : e.kind === 'payment' ? `−${formatINR(e.paid)}` : formatINR(e.agreed - e.paid)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-ink font-bold">
              <td colSpan={4} className="py-2 text-right">
                {t3(lang, 'कुल बाकी', 'एकूण बाकी', 'Total owed')}
              </td>
              <td className="py-2 text-right">{formatINR(letter.owed)}</td>
            </tr>
          </tfoot>
        </table>

        <p className="mt-8 text-body-lg">{letter.closing}</p>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-body-lg font-semibold">{letter.applicant}</p>
            <p className="tabular text-body">{displayPhone(s.worker.phone)}</p>
          </div>
          <div className="flex flex-col items-start sm:items-end">
            <div className="h-20 w-48 rounded-sm border border-paper-line" aria-hidden />
            <p className="mt-1 text-caption text-ink-muted">{letter.signature}</p>
          </div>
        </div>

        <div className="mt-10 flex items-end justify-between gap-4 border-t border-paper-line pt-3">
          <p className="break-all text-caption text-ink-muted">
            {t3(lang, 'सत्यापन', 'पडताळणी', 'Verification')}: <span className="font-mono font-semibold">{code}</span> · {verifyUrl}
          </p>
          <QrCode value={verifyUrl} size={88} caption={t3(lang, 'स्कैन करके जाँचें', 'स्कॅन करून तपासा', 'Scan to verify')} />
        </div>
      </article>

      <HelplineCard lang={lang} className="mx-auto mt-6 w-full max-w-[760px]" scriptHref={`/claim?contractor=${contractor.id}`} />
    </PageBody>
  );
}
