import type { Metadata } from 'next';
import { displayPhone } from '@/lib/phone';
import { cookies, headers } from 'next/headers';
import { BadgeCheck, CalendarDays, Hourglass } from 'lucide-react';
import { pageContext, t3 } from '@/lib/store/page';
import { chainOf, workerByPhone } from '@/lib/store/queries';
import { UNION_COOKIE, unionFromToken } from '@/lib/store/union-auth';
import { verifyChain } from '@/lib/chain';
import { QrCode } from '@/components/QrCode';
import { corroboration } from '@/lib/corroborate';
import { monthLabel, statementText, WELFARE_DAYS, workDays } from '@/lib/workdays';
import { memberEntries } from '@/lib/union';
import { activeEntries } from '@/lib/money';
import { SCHEME_DOCS, SCHEME_SOURCE, SCHEMES } from '@/lib/schemes';
import { formatINR } from '@/lib/money';
import { todayIST } from '@/lib/today';
import { EmptyState, LockedState, PageBody } from '@/components/Page';
import { DocActions } from '@/components/DocActions';
import type { Lang } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Work-day statement' };

function day(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Days of building work in the last 12 months, for welfare-board registration, with a union attestation box. */
export default async function StatementPage({ searchParams }: { searchParams: { phone?: string; lang?: string; w?: string } }) {
  const { db, session, lang, phone } = await pageContext(searchParams);

  // A union office may open a member's statement to attest it, if that member shares with them.
  const unionId = unionFromToken(cookies().get(UNION_COOKIE)?.value);
  const forUnion = !!(searchParams.w && unionId);
  const worker = forUnion ? db.workers.find((w) => w.id === searchParams.w) : workerByPhone(db, phone);
  const entries = forUnion && unionId && searchParams.w ? memberEntries(db, unionId, searchParams.w) : null;

  if (!forUnion && session.locked) return <PageBody><LockedState name={session.worker?.name} /></PageBody>;
  if (!worker || (forUnion && !entries)) {
    return (
      <PageBody>
        <EmptyState icon={<CalendarDays size={26} aria-hidden />} title={t3(lang, 'कोई रिकॉर्ड नहीं मिला', 'कोणताही रेकॉर्ड सापडला नाही', 'No record found')}>
          {forUnion ? 'This member is not sharing their records with the union.' : t3(lang, 'पहले कॉल करके काम दर्ज करें।', 'आधी कॉल करून काम नोंदवा.', 'Record some work on a call first.')}
        </EmptyState>
      </PageBody>
    );
  }

  const chain = entries ?? chainOf(db, worker.id);
  const contractors = db.contractors.filter((c) => c.workerId === worker.id);
  const today = todayIST();
  const wd = workDays(chain, contractors, today, corroboration(db, worker.id));
  const code = verifyChain(chain).code;
  const tx = statementText(lang, worker);
  const union = db.unions?.find((u) => u.id === worker.unionId);
  const host = headers().get('host') ?? 'localhost:3000';
  const proto = headers().get('x-forwarded-proto') ?? 'http';
  const verifyUrl = `${proto}://${host}/verify?code=${code}`;
  const base = forUnion ? `/statement?w=${worker.id}&` : '/statement?';
  const shareText = [tx.title, tx.summary(wd), tx.corroborated(wd), `${t3(lang, 'सत्यापन', 'पडताळणी', 'Verification')}: ${code}`, verifyUrl].join('\n');
  const pct = Math.min(100, Math.round((wd.days / WELFARE_DAYS) * 100));
  // Injuries at work also matter to a welfare board (accident assistance).
  const injuries = activeEntries(chain).filter((e) => e.kind === 'incident' && e.date >= wd.from);

  return (
    <PageBody>
      <DocActions
        backHref={forUnion ? '/union' : '/papers'}
        backLabel={forUnion ? t3(lang, 'यूनियन', 'युनियन', 'Union') : t3(lang, 'कागज़', 'कागद', 'Papers')}
        shareTitle={tx.title}
        shareText={shareText}
        langs={(['hi', 'mr', 'en'] as Lang[]).map((l) => ({ id: l, href: `${base}lang=${l}`, active: l === lang }))}
      />

      <article lang={lang === 'en' ? 'en' : lang} className="rise mx-auto w-full max-w-[760px] rounded-sm bg-paper px-6 py-10 text-ink shadow-lift sm:px-12 print:max-w-none print:px-0 print:py-0 print:shadow-none">
        <header className="brick-motif rounded-md border border-paper-line p-5">
          <h1 className="text-h1">{tx.title}</h1>
          <p className="text-body text-ink-muted">{tx.purpose}</p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
            <dt className="text-ink-muted">{t3(lang, 'मज़दूर', 'कामगार', 'Worker')}</dt>
            <dd className="font-semibold">
              {worker.nameDeva ? `${worker.nameDeva} · ` : ''}
              {worker.name}
            </dd>
            <dt className="text-ink-muted">{t3(lang, 'फ़ोन', 'फोन', 'Phone')}</dt>
            <dd className="tabular">{displayPhone(worker.phone)}</dd>
            <dt className="text-ink-muted">{t3(lang, 'अवधि', 'कालावधी', 'Period')}</dt>
            <dd className="tabular">
              {day(wd.from, lang)} – {day(wd.to, lang)}
            </dd>
            {union && (
              <>
                <dt className="text-ink-muted">{t3(lang, 'यूनियन', 'युनियन', 'Union')}</dt>
                <dd>{union.name}</dd>
              </>
            )}
          </dl>
        </header>

        <section className="mt-6 grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
          <div className={`flex items-center gap-3 rounded-md border-2 px-5 py-4 ${wd.eligible ? 'border-success' : 'border-warning'}`}>
            {wd.eligible ? <BadgeCheck className="text-success" size={36} aria-hidden /> : <Hourglass className="text-warning" size={36} aria-hidden />}
            <div>
              <p className="tabular text-[44px] font-extrabold leading-none">{wd.days}</p>
              <p className="text-caption text-ink-muted">
                {t3(lang, 'दिन काम', 'दिवस काम', 'work days')} / {WELFARE_DAYS}
              </p>
            </div>
          </div>
          <div>
            <p className="text-body-lg">{tx.summary(wd)}</p>
            <p className="mt-1 text-body text-ink-muted">{tx.corroborated(wd)}</p>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-paper-line print:hidden" aria-hidden>
              <div className={`h-full rounded-full ${wd.eligible ? 'bg-success' : 'bg-warning'}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        </section>

        <table className="tabular mt-8 w-full border-collapse text-body">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="py-2 pr-2 font-semibold">{tx.columns[0]}</th>
              <th className="py-2 pr-2 text-right font-semibold">{tx.columns[1]}</th>
              <th className="py-2 pl-4 font-semibold">{tx.columns[2]}</th>
            </tr>
          </thead>
          <tbody>
            {wd.months.map((m) => (
              <tr key={m.month} className="border-b border-paper-line align-top">
                <td className="py-1.5 pr-2">{monthLabel(m.month, lang)}</td>
                <td className="py-1.5 pr-2 text-right font-semibold">{m.days}</td>
                <td className="py-1.5 pl-4 text-ink-muted">{m.places.join(', ')}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-ink font-bold">
              <td className="py-2">{t3(lang, 'कुल', 'एकूण', 'Total')}</td>
              <td className="py-2 text-right">{wd.days}</td>
              <td />
            </tr>
          </tfoot>
        </table>

        {wd.eligible && (
          <section className="mt-6 rounded-md border border-paper-line p-4" aria-label="Welfare schemes">
            <p className="text-label uppercase text-ink-muted">{t3(lang, 'पंजीकरण के बाद मिल सकने वाली मदद', 'नोंदणीनंतर मिळू शकणारी मदत', 'Help available after registration')}</p>
            <ul className="mt-2 flex flex-col gap-1 text-body">
              {SCHEMES.map((sc) => (
                <li key={sc.id}>
                  {sc.name[lang]}
                  {sc.amount ? <span className="tabular font-semibold"> · {formatINR(sc.amount)}</span> : null}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-caption text-ink-muted">
              {t3(lang, 'साथ ले जाएँ', 'सोबत न्या', 'Bring')}: {SCHEME_DOCS[lang]}. {t3(lang, 'स्रोत', 'स्रोत', 'Source')}: {SCHEME_SOURCE}
            </p>
          </section>
        )}

        {injuries.length > 0 && (
          <section className="mt-6 rounded-md border border-paper-line p-4" aria-label="Injuries at work">
            <p className="text-label uppercase text-ink-muted">{t3(lang, 'काम पर चोट (दर्ज)', 'कामावर दुखापत (नोंद)', 'Injuries at work (recorded)')}</p>
            <ul className="mt-2 flex flex-col gap-1 text-body">
              {injuries.map((e) => (
                <li key={e.id} className="tabular">
                  {day(e.date, lang)}
                  {e.site ? ` · ${e.site}` : ''} · {db.contractors.find((c) => c.id === e.contractorId)?.name ?? '—'}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-8 grid gap-6 sm:grid-cols-2">
          <div className="rounded-md border border-paper-line p-4">
            <p className="text-label uppercase text-ink-muted">{tx.attestTitle}</p>
            <dl className="mt-3 flex flex-col gap-4 text-body">
              {tx.attestLines.map((l) => (
                <div key={l}>
                  <dt className="text-caption text-ink-muted">{l}</dt>
                  <dd className="mt-4 border-b border-dashed border-paper-line" />
                </div>
              ))}
            </dl>
          </div>
          <div className="flex flex-col justify-end">
            <div className="h-24 rounded-sm border border-paper-line" aria-hidden />
            <p className="mt-1 text-caption text-ink-muted">{tx.workerSign}</p>
          </div>
        </section>

        <div className="mt-8 flex items-end justify-between gap-4 border-t border-paper-line pt-3">
          <p className="text-caption text-ink-muted">
            {tx.disclaimer} {t3(lang, 'सत्यापन', 'पडताळणी', 'Verification')}: <span className="font-mono font-semibold">{code}</span> · <span className="break-all">{verifyUrl}</span>
          </p>
          <QrCode value={verifyUrl} size={88} caption={t3(lang, 'स्कैन करके जाँचें', 'स्कॅन करून तपासा', 'Scan to verify')} />
        </div>
      </article>
    </PageBody>
  );
}
