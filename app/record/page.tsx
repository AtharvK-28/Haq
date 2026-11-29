import type { Metadata } from 'next';
import { displayPhone } from '@/lib/phone';
import { headers } from 'next/headers';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { pageContext, t3 } from '@/lib/store/page';
import { chainOf, workerByPhone } from '@/lib/store/queries';
import { balanceFor, formatINR, heldIds, voidedIds } from '@/lib/money';
import { verifyChain } from '@/lib/chain';
import { QrCode } from '@/components/QrCode';
import { devaName } from '@/lib/parser';
import { LockedState, PageBody } from '@/components/Page';
import { DocActions } from '@/components/DocActions';
import { corroboration } from '@/lib/corroborate';
import { isMoney, kindLabel, noteDetail, siteCell } from '@/lib/entryLabel';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Wage record' };

function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Printable, dated record for a union, NGO or helpline. Devanagari renders natively (no jsPDF). */
export default async function RecordPage({ searchParams }: { searchParams: { phone?: string; contractor?: string; lang?: string } }) {
  const { db, session: s, lang, phone } = await pageContext(searchParams);
  if (s.locked) return <PageBody><LockedState name={s.worker?.name} /></PageBody>;

  const worker = workerByPhone(db, phone);
  // The chain is checked in saved order, over every entry of this worker.
  const chain = worker ? chainOf(db, worker.id) : [];
  const check = verifyChain(chain);
  const voided = voidedIds(chain);
  const held = heldIds(chain);
  const corr = worker ? corroboration(db, worker.id) : new Map<string, number>();
  const backed = [...corr.keys()].filter((id) => !voided.has(id)).length;

  const contractors = searchParams.contractor ? s.contractors.filter((c) => c.id === searchParams.contractor) : s.contractors;
  const ids = new Set(contractors.map((c) => c.id));
  const entries = s.entries.filter((e) => e.confirmed && isMoney(e) && ids.has(e.contractorId));
  // Promises, broken promises, cuts, injuries (and days without work, on the full record).
  const notes = s.entries.filter(
    (e) => e.confirmed && !isMoney(e) && e.kind !== 'void' && !voided.has(e.id) && (ids.has(e.contractorId) || (e.kind === 'nowork' && !searchParams.contractor)),
  );
  const generated = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const total = contractors.reduce((sum, c) => sum + balanceFor(s.entries, c.id).balance, 0);
  const multi = contractors.length > 1;
  const host = headers().get('host') ?? 'localhost:3000';
  const proto = headers().get('x-forwarded-proto') ?? 'http';
  const verifyUrl = `${proto}://${host}/verify?code=${check.code}`;

  const shareLines = [
    `मज़दूरी रिकॉर्ड · Wage record: ${s.worker?.name ?? ''} (${s.worker?.phone ?? phone})`,
    ...contractors.map((c) => {
      const b = balanceFor(s.entries, c.id);
      return `${c.name}${c.defaultSite ? ` (${c.defaultSite})` : ''}: ${formatINR(b.balance)} baaki · ${b.days} din`;
    }),
    ...entries
      .filter((e) => !voided.has(e.id))
      .map((e) => {
        const c = s.contractors.find((x) => x.id === e.contractorId)?.name ?? '';
        return e.kind === 'payment'
          ? `${longDate(e.date)} · ${c} · payment ${formatINR(e.paid)}`
          : `${longDate(e.date)} · ${c} · tay ${formatINR(e.agreed)}, mile ${formatINR(e.paid)}`;
      }),
    ...notes.map((e) => {
      const c = s.contractors.find((x) => x.id === e.contractorId)?.name;
      return [longDate(e.date), c, kindLabel(e, 'en'), noteDetail(e, 'en')].filter(Boolean).join(' · ');
    }),
    `Total owed: ${formatINR(total)}`,
    `Verification code: ${check.code} (${check.ok ? 'chain intact' : 'CHAIN BROKEN'})`,
    `Check it: ${verifyUrl}`,
    'Self-recorded by the worker and voice-confirmed.',
  ];

  return (
    <PageBody>
      <DocActions
        backHref="/papers"
        backLabel={t3(lang, 'कागज़', 'कागद', 'Papers')}
        shareTitle="Mazdoori Hisaab · Wage record"
        shareText={shareLines.join('\n')}
      />

      <article className="rise mx-auto w-full max-w-[880px] rounded-sm bg-paper px-5 py-8 text-ink shadow-lift sm:px-10 print:max-w-none print:px-0 print:py-0 print:shadow-none">
        <header className="brick-motif rounded-md border border-paper-line p-5">
          <h1 className="text-h1">
            <span lang="hi">मज़दूरी हिसाब — मज़दूरी रिकॉर्ड</span>
          </h1>
          <p lang="en" className="text-body text-ink-muted">
            Mazdoori Hisaab · Wage record
          </p>
          {s.worker ? (
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
              <dt className="text-ink-muted">मज़दूर · Worker</dt>
              <dd className="font-semibold">{s.worker.name}</dd>
              <dt className="text-ink-muted">फ़ोन · Phone</dt>
              <dd className="tabular">{displayPhone(s.worker.phone)}</dd>
              <dt className="text-ink-muted">ठेकेदार · Contractor</dt>
              <dd className="font-semibold">
                {contractors.length === 1 ? (
                  <>
                    {devaName(contractors[0].name, contractors[0].aliases)} · {contractors[0].name}
                    {contractors[0].defaultSite ? ` (${contractors[0].defaultSite})` : ''}
                  </>
                ) : (
                  'सभी · All'
                )}
              </dd>
              <dt className="text-ink-muted">बनाया · Generated</dt>
              <dd className="tabular">{generated} IST</dd>
            </dl>
          ) : (
            <p className="mt-4 text-body">No worker found for {phone}.</p>
          )}
        </header>

        {s.worker && (
          <>
            <div className="mt-6 overflow-x-auto">
              <table className="tabular w-full min-w-[560px] border-collapse text-body">
                <thead>
                  <tr className="border-b-2 border-ink text-left text-label uppercase">
                    <th className="py-2 pr-2">तारीख · Date</th>
                    {multi && <th className="py-2 pr-2">ठेकेदार</th>}
                    <th className="py-2 pr-2">साइट · Site</th>
                    <th className="py-2 pr-2 text-right">तय · Agreed</th>
                    <th className="py-2 pr-2 text-right">मिले · Paid</th>
                    <th className="py-2 pr-2 text-right">बाकी · Owed</th>
                    <th className="py-2 pr-2 text-right" title="Co-workers who recorded the same day at the same site">साथी · Co-workers</th>
                    <th className="py-2 text-right">Seal</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => {
                    const c = s.contractors.find((x) => x.id === e.contractorId);
                    const undone = voided.has(e.id);
                    const strike = undone ? 'line-through' : '';
                    return (
                      <tr key={e.id} className={`border-b border-paper-line align-top ${undone ? 'text-ink-muted' : ''}`}>
                        <td className="py-2 pr-2">{longDate(e.date)}</td>
                        {multi && <td className="py-2 pr-2">{c?.name}</td>}
                        <td className="py-2 pr-2">
                          {e.kind === 'payment' ? (e.theka ? `${kindLabel(e, 'hi')} · ${kindLabel(e, 'en')}` : 'भुगतान · Payment') : siteCell(e, lang)}
                          {undone && <span className="ml-1 text-caption font-semibold"> · हटाई गई · Undone</span>}
                        </td>
                        <td className={`py-2 pr-2 text-right ${strike}`}>{e.kind === 'payment' ? '—' : formatINR(e.agreed)}</td>
                        <td className={`py-2 pr-2 text-right ${strike}`}>{formatINR(e.paid)}</td>
                        <td className={`py-2 pr-2 text-right ${strike}`}>{held.has(e.id) ? '—' : e.kind === 'payment' ? `−${formatINR(e.paid)}` : formatINR(e.agreed - e.paid)}</td>
                        <td className="py-2 pr-2 text-right">{corr.get(e.id) ? `+${corr.get(e.id)}` : '—'}</td>
                        <td className="py-2 text-right font-mono text-caption text-ink-muted">{e.hash?.slice(0, 6) ?? '—'}</td>
                      </tr>
                    );
                  })}
                  {entries.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-4 text-ink-muted">
                        No confirmed entries.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-ink">
                    <td colSpan={multi ? 5 : 4} className="py-3 text-right text-h2">
                      कुल बाकी · Total owed
                    </td>
                    <td colSpan={3} className="py-3 text-right text-h2">
                      {formatINR(total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {notes.length > 0 && (
              <section className="mt-6" aria-label="Also recorded">
                <h2 className="text-h2">
                  <span lang="hi">और दर्ज बातें</span> · Also recorded
                </h2>
                <ul className="mt-2 flex flex-col">
                  {notes.map((e) => {
                    const c = s.contractors.find((x) => x.id === e.contractorId);
                    const hi = noteDetail(e, 'hi');
                    const en = noteDetail(e, 'en');
                    return (
                      <li key={e.id} className="flex flex-wrap gap-x-3 border-b border-paper-line py-2 text-body">
                        <span className="tabular w-28 shrink-0">{longDate(e.date)}</span>
                        <span className="font-semibold">
                          <span lang="hi">{kindLabel(e, 'hi')}</span> · {kindLabel(e, 'en')}
                        </span>
                        {c && <span>{c.name}</span>}
                        {(hi || en) && (
                          <span className="tabular text-ink-muted">
                            <span lang="hi">{hi}</span>
                            {en && hi !== en ? ` · ${en}` : ''}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section className={`mt-6 flex flex-wrap items-start gap-3 rounded-md border-2 p-4 ${check.ok ? 'border-success' : 'border-danger'}`} aria-label="Record verification">
              {check.ok ? <ShieldCheck className="mt-0.5 shrink-0 text-success" size={24} aria-hidden /> : <ShieldAlert className="mt-0.5 shrink-0 text-danger" size={24} aria-hidden />}
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-body-lg font-semibold">
                  <span lang="hi">सत्यापन कोड</span> · Verification code: <span className="tabular font-mono">{check.code}</span>
                </p>
                {check.ok ? (
                  <p className="text-body text-ink-muted">
                    All {check.count} entries are sealed in a hash chain. Each entry&apos;s seal covers the one before it, so no past entry has been changed, removed or reordered since it was saved.
                    Mistakes are undone by adding a cancelling entry, never by deleting. {backed > 0 && `${backed} work days are also recorded by co-workers at the same site. `}Anyone can check this code at{' '}
                    <span className="break-all font-mono">{verifyUrl}</span>.
                  </p>
                ) : (
                  <p className="text-body font-semibold text-danger">Warning: entry {check.brokenAt} was changed after it was saved. Entries from that point on cannot be trusted.</p>
                )}
              </div>
              <div className="ml-auto">
                <QrCode value={verifyUrl} caption="स्कैन करके जाँचें · Scan to verify" />
              </div>
            </section>

            <section className="mt-6 text-caption text-ink-muted">
              <p className="font-semibold">मज़दूर के अपने शब्द · Worker&apos;s own words (as recognised)</p>
              <ol className="mt-1 list-decimal pl-5">
                {entries.map((e) => (
                  <li key={e.id} className={voided.has(e.id) ? 'line-through' : ''}>
                    {longDate(e.date)}: “{e.transcript || '—'}”{e.audioUrl ? ' (audio kept)' : ''}
                  </li>
                ))}
              </ol>
            </section>

            <footer className="mt-8 border-t border-paper-line pt-4 text-body">
              <p lang="hi">यह रिकॉर्ड मज़दूर द्वारा स्वयं दर्ज और आवाज़ से पुष्टि किया गया है।</p>
              <p lang="en" className="text-ink-muted">
                Self-recorded by the worker and voice-confirmed. Each entry was read back and confirmed with a spoken “haan” before saving.
              </p>
            </footer>
          </>
        )}
      </article>
    </PageBody>
  );
}
