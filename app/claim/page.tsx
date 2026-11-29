import Link from 'next/link';
import { displayPhone } from '@/lib/phone';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { FolderOpen, ShieldCheck } from 'lucide-react';
import { pageContext, t3 } from '@/lib/store/page';
import { chainOf, workerByPhone } from '@/lib/store/queries';
import { verifyChain } from '@/lib/chain';
import { QrCode } from '@/components/QrCode';
import { buildLetter } from '@/lib/letter';
import { activeEntries, balanceFor, daysBetween, formatINR, unpaidSince, voidedIds } from '@/lib/money';
import { corroboration } from '@/lib/corroborate';
import { witnessesFor } from '@/lib/witness';
import { firstInclusion } from '@/lib/anchor';
import { minWageFor, wageGap } from '@/lib/minwage';
import { isMoney, kindLabel, noteDetail } from '@/lib/entryLabel';
import { geoText } from '@/lib/geo';
import { todayIST } from '@/lib/today';
import { EmptyState, LockedState, PageBody } from '@/components/Page';
import { DocActions } from '@/components/DocActions';
import { HelplineCard } from '@/components/HelplineCard';
import { TapToHear } from '@/components/TapToHear';
import { caseFacts, caseLines } from '@/lib/caseSummary';
import { renderReply } from '@/lib/dialog/replies';
import { devaName } from '@/lib/parser';
import { PhoneCall } from 'lucide-react';
import type { Lang } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Claim file' };

function day(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/**
 * The full file for a labour office or helpline, offered by voice after 30 days unpaid:
 * the letter, every day of the account, broken promises, cuts, co-workers' word, the gap to the
 * legal minimum, and the verification code with the public anchor that proves the record's age.
 */
export default async function ClaimPage({ searchParams }: { searchParams: { phone?: string; contractor?: string; lang?: string } }) {
  const { db, session: s, lang, phone } = await pageContext(searchParams);
  if (s.locked) return <PageBody><LockedState name={s.worker?.name} /></PageBody>;
  const raw = workerByPhone(db, phone);
  const owing = s.balances.byContractor.filter((b) => b.balance > 0).sort((a, b) => b.balance - a.balance);
  const contractor = s.contractors.find((c) => c.id === (searchParams.contractor ?? owing[0]?.id));
  if (!raw || !s.worker || !contractor) {
    return (
      <PageBody>
        <EmptyState icon={<FolderOpen size={26} aria-hidden />} title={t3(lang, 'फ़ाइल के लिए कोई बकाया नहीं', 'फाइलसाठी थकबाकी नाही', 'Nothing owed to file')}>
          <Link href="/papers" className="text-primary underline underline-offset-4">
            {t3(lang, 'कागज़ पर वापस', 'कागदांवर परत', 'Back to papers')}
          </Link>
        </EmptyState>
      </PageBody>
    );
  }

  const today = todayIST();
  const chain = chainOf(db, raw.id);
  const check = verifyChain(chain);
  const letter = buildLetter({ worker: raw, contractor, entries: s.entries, today, code: check.code }, lang);
  const voided = voidedIds(chain);
  const rows = chain.filter((e) => e.contractorId === contractor.id && e.kind !== 'void');
  const live = activeEntries(chain).filter((e) => e.contractorId === contractor.id);
  const b = balanceFor(chain, contractor.id);
  const since = unpaidSince(chain, contractor.id);
  const min = minWageFor(process.env, raw.skill);
  const firstDay = live.find((e) => e.kind === 'work')?.date ?? today;
  const gap = wageGap(chain, min.daily, firstDay, today, contractor.id);
  const corr = corroboration(db, raw.id);
  const witnesses = witnessesFor(db, raw.id);
  const backedDays = live.filter((e) => (corr.get(e.id) ?? 0) > 0).length;
  const witnessedDays = live.filter((e) => witnesses.has(e.id)).length;
  const head = chain.at(-1)?.hash;
  const anchored = head ? firstInclusion(db.anchors ?? [], head) : undefined;
  const earliestAnchor = (db.anchors ?? [])
    .filter((a) => live.some((e) => e.createdAt.slice(0, 10) <= a.date))
    .sort((x, y) => x.date.localeCompare(y.date))[0];
  const host = headers().get('host') ?? 'localhost:3000';
  const proto = headers().get('x-forwarded-proto') ?? 'http';
  const verifyUrl = `${proto}://${host}/verify?code=${check.code}`;

  // What to say on the helpline call: the same lines the call reads out ("helpline pe kya bolun?").
  const caseF = caseFacts(chain, contractor, today);
  const say = caseF
    ? caseLines(caseF, { name: { roman: raw.name, deva: raw.nameDeva ?? devaName(raw.name) }, contractor: { roman: contractor.name, deva: devaName(contractor.name, contractor.aliases) } }, lang, today).map((l) =>
        renderReply(l.key, l.vars, lang),
      )
    : [];
  const sayAll = { deva: say.map((l) => l.deva).join(' '), roman: say.map((l) => l.roman).join(' ') };

  const facts: Array<[string, string, string?]> = [
    [t3(lang, 'कुल बकाया', 'एकूण थकबाकी', 'Owed'), formatINR(Math.max(0, b.balance)), 'text-owed'],
    ...(b.balance < 0 ? ([[t3(lang, 'एडवांस बाकी (पेशगी)', 'उचल बाकी', 'Advance outstanding'), formatINR(-b.balance), 'text-warning']] as Array<[string, string, string]>) : []),
    [t3(lang, 'सबसे पुराना बकाया', 'सर्वात जुनी थकबाकी', 'Unpaid since'), since ? `${day(since, lang)} · ${daysBetween(since, today)} ${t3(lang, 'दिन', 'दिवस', 'days')}` : '—'],
    [t3(lang, 'टूटे वादे', 'मोडलेली वचनं', 'Broken promises'), String(live.filter((e) => e.kind === 'broken').length)],
    [t3(lang, 'विवादित कटौती', 'वादग्रस्त कपात', 'Disputed cuts'), formatINR(live.filter((e) => e.kind === 'deduction').reduce((x, e) => x + (e.amount ?? 0), 0))],
    [t3(lang, 'सरकारी न्यूनतम से कम', 'सरकारी किमानपेक्षा कमी', 'Below the legal minimum'), gap.days ? `${gap.days} ${t3(lang, 'दिन', 'दिवस', 'days')} · ${formatINR(gap.gap)}` : '—'],
    [t3(lang, 'साथियों का साथ', 'सहकाऱ्यांचा आधार', 'Co-worker backing'), `${backedDays} ${t3(lang, 'दिन मिलान', 'दिवस जुळले', 'days matched')} · ${witnessedDays} ${t3(lang, 'गवाही', 'साक्ष', 'witnessed')}`],
  ];
  const shareText = [
    `${t3(lang, 'दावा फ़ाइल', 'दावा फाइल', 'Claim file')}: ${s.worker.name} · ${contractor.name}`,
    ...facts.map(([k, v]) => `${k}: ${v}`),
    `${t3(lang, 'सत्यापन', 'पडताळणी', 'Verification')}: ${check.code} · ${verifyUrl}`,
  ].join('\n');

  return (
    <PageBody>
      <DocActions
        backHref="/papers"
        backLabel={t3(lang, 'कागज़', 'कागद', 'Papers')}
        shareTitle={t3(lang, 'दावा फ़ाइल', 'दावा फाइल', 'Claim file')}
        shareText={shareText}
        langs={['hi', 'mr', 'en'].map((l) => ({ id: l as Lang, href: `/claim?contractor=${contractor.id}&lang=${l}`, active: l === lang }))}
      />

      <article lang={lang === 'en' ? 'en' : lang} className="rise mx-auto w-full max-w-[880px] rounded-sm bg-paper px-5 py-8 text-ink shadow-lift sm:px-10 print:max-w-none print:px-0 print:py-0 print:shadow-none">
        <header className="brick-motif rounded-md border border-paper-line p-5">
          <p className="text-label uppercase text-ink-muted">{t3(lang, 'श्रम कार्यालय / हेल्पलाइन के लिए', 'कामगार कार्यालय / हेल्पलाइनसाठी', 'For the labour office / helpline')}</p>
          <h1 className="text-h1">{t3(lang, 'बकाया मज़दूरी की दावा फ़ाइल', 'थकीत मजुरीची दावा फाइल', 'Claim file: unpaid wages')}</h1>
          <p className="mt-1 text-body">
            {s.worker.name} · <span className="tabular">{displayPhone(s.worker.phone)}</span> → {contractor.name}
            {contractor.defaultSite ? ` (${contractor.defaultSite})` : ''}
          </p>
          <p className="mt-3 text-body font-semibold">{letter.principalLabel}</p>
          <div
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-label={letter.principalLabel}
            className={`mt-1 min-h-[2em] whitespace-pre-wrap rounded-sm border border-dashed border-paper-line bg-paper px-2 py-1 outline-none focus:border-primary print:px-0 ${letter.principal ? 'font-semibold text-ink' : 'text-body text-ink-muted'}`}
          >
            {letter.principal ?? letter.principalHint}
          </div>
        </header>

        {say.length > 0 && (
          <section className="mt-5 rounded-md border-2 border-info p-4" aria-label={t3(lang, 'फ़ोन पर यह बोलिए', 'फोनवर असं सांगा', 'What to say on the helpline call')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-body-lg font-bold">
                <PhoneCall size={18} className="text-info" aria-hidden />
                {t3(lang, 'हेल्पलाइन पर फ़ोन करके यह बोलिए', 'हेल्पलाइनला फोन करून असं सांगा', 'Call the helpline and say this')}
              </h2>
              <TapToHear text={sayAll} lang={lang} className="no-print rounded-full bg-info px-3 py-1 font-semibold text-on-primary">
                {t3(lang, 'सुनिए', 'ऐका', 'Listen')}
              </TapToHear>
            </div>
            <ol className="mt-2 flex list-decimal flex-col gap-1 pl-6 text-body-lg leading-snug">
              {say.map((l) => (
                <li key={l.roman}>{lang === 'en' ? l.roman : l.deva}</li>
              ))}
            </ol>
            <p className="mt-2 text-caption text-ink-muted">India Labourline · 1800 833 9020 · {t3(lang, 'मुफ़्त कॉल', 'मोफत फोन', 'free call')}</p>
          </section>
        )}

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {facts.map(([k, v, tone]) => (
            <div key={k} className="rounded-md border border-paper-line p-3">
              <dt className="text-caption text-ink-muted">{k}</dt>
              <dd className={`tabular text-body-lg font-bold ${tone ?? ''}`}>{v}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-8 flex flex-col gap-3 text-body leading-relaxed">
          <h2 className="text-h2">{t3(lang, '1. मज़दूर का पत्र', '1. मजुराचा अर्ज', '1. The worker’s letter')}</h2>
          <p className="font-semibold">{letter.subject}</p>
          {letter.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {gap.days > 0 && (
            <p>
              {t3(
                lang,
                `इसके अलावा, ${gap.days} दिन मुझे सरकारी न्यूनतम मज़दूरी (लगभग ${formatINR(min.daily)} रोज़) से कम दिया गया: कुल ${formatINR(gap.gap)} का अंतर।`,
                `याशिवाय, ${gap.days} दिवस मला सरकारी किमान मजुरीपेक्षा (साधारण ${formatINR(min.daily)} रोज) कमी दिली: एकूण ${formatINR(gap.gap)} फरक.`,
                `In addition, on ${gap.days} days I was paid below the legal minimum wage (about ${formatINR(min.daily)} a day): ${formatINR(gap.gap)} short in all.`,
              )}
            </p>
          )}
        </section>

        <section className="mt-8">
          <h2 className="text-h2">{t3(lang, '2. हर दिन का हिसाब', '2. रोजचा हिशोब', '2. Every day of the account')}</h2>
          <div className="mt-2 overflow-x-auto">
            <table className="tabular w-full min-w-[560px] border-collapse text-body">
              <thead>
                <tr className="border-b-2 border-ink text-left text-label uppercase">
                  <th className="py-2 pr-2">{t3(lang, 'तारीख', 'तारीख', 'Date')}</th>
                  <th className="py-2 pr-2">{t3(lang, 'क्या', 'काय', 'What')}</th>
                  <th className="py-2 pr-2 text-right">{t3(lang, 'तय', 'ठरले', 'Agreed')}</th>
                  <th className="py-2 pr-2 text-right">{t3(lang, 'मिले', 'मिळाले', 'Paid')}</th>
                  <th className="py-2 pr-2">{t3(lang, 'साथ', 'आधार', 'Backing')}</th>
                  <th className="py-2 text-right">Seal</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const undone = voided.has(e.id);
                  const detail = noteDetail(e, lang);
                  const backing = [corr.get(e.id) ? `+${corr.get(e.id)}` : '', ...(witnesses.get(e.id) ?? []).map((n) => `✓ ${n}`)].filter(Boolean).join(' ');
                  return (
                    <tr key={e.id} className={`border-b border-paper-line align-top ${undone ? 'text-ink-muted line-through' : ''}`}>
                      <td className="py-1.5 pr-2">{day(e.date, lang)}</td>
                      <td className="py-1.5 pr-2">
                        {kindLabel(e, lang)}
                        {detail && <span className="text-caption text-ink-muted"> · {detail}</span>}
                        {e.geo && <span className="block text-caption text-ink-muted">📍 {geoText(e.geo, lang)}</span>}
                      </td>
                      <td className="py-1.5 pr-2 text-right">{e.kind === 'work' ? formatINR(e.agreed) : '—'}</td>
                      <td className="py-1.5 pr-2 text-right">{isMoney(e) && e.paid ? formatINR(e.paid) : '—'}</td>
                      <td className="py-1.5 pr-2 text-caption">{backing || '—'}</td>
                      <td className="py-1.5 text-right font-mono text-caption text-ink-muted">{e.hash?.slice(0, 6) ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className={`mt-8 flex flex-wrap items-start gap-3 rounded-md border-2 p-4 ${check.ok ? 'border-success' : 'border-danger'}`} aria-label="Proof">
          <ShieldCheck className={`mt-0.5 shrink-0 ${check.ok ? 'text-success' : 'text-danger'}`} size={24} aria-hidden />
          <div className="min-w-0 flex-1 basis-56 text-body">
            <p className="font-semibold">
              {t3(lang, '3. सबूत', '3. पुरावा', '3. Proof')}: <span className="font-mono">{check.code}</span> · {check.ok ? t3(lang, 'रिकॉर्ड अखंड', 'रेकॉर्ड अखंड', 'record intact') : t3(lang, 'रिकॉर्ड टूटा', 'रेकॉर्ड तुटला', 'record broken')}
            </p>
            <p className="text-ink-muted">
              {t3(lang, 'जाँचें', 'तपासा', 'Check it')}: <span className="break-all">{verifyUrl}</span>
            </p>
            {earliestAnchor && (
              <p className="text-ink-muted">
                {t3(
                  lang,
                  `इस ठेकेदार की एंट्री ${day(earliestAnchor.date, lang)} की सार्वजनिक मुहर (root ${earliestAnchor.root.slice(0, 12)}…) से पहले से मौजूद हैं, यानी बाद में नहीं गढ़ी गईं।`,
                  `या ठेकेदाराच्या नोंदी ${day(earliestAnchor.date, lang)} च्या सार्वजनिक शिक्क्यापूर्वीपासून (root ${earliestAnchor.root.slice(0, 12)}…) आहेत, म्हणजे नंतर बनवलेल्या नाहीत.`,
                  `Entries for this contractor existed before the public anchor of ${day(earliestAnchor.date, lang)} (root ${earliestAnchor.root.slice(0, 12)}…), so they were not made up later.`,
                )}{' '}
                {anchored && t3(lang, `पूरा रिकॉर्ड ${day(anchored.date, lang)} की मुहर में शामिल।`, `पूर्ण रेकॉर्ड ${day(anchored.date, lang)} च्या शिक्क्यात.`, `The full record is in the anchor of ${day(anchored.date, lang)}.`)}{' '}
                <Link href="/ledger" className="underline underline-offset-4">/ledger</Link>
              </p>
            )}
            <p className="mt-1 text-caption text-ink-muted">
              {t3(lang, 'न्यूनतम मज़दूरी', 'किमान मजुरी', 'Minimum wage')}: {min.label} · {min.source}
            </p>
          </div>
          <div className="ml-auto"><QrCode value={verifyUrl} caption={t3(lang, 'स्कैन करके जाँचें', 'स्कॅन करून तपासा', 'Scan to verify')} /></div>
        </section>

        <section className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="h-24 rounded-sm border border-paper-line" aria-hidden />
            <p className="mt-1 text-caption text-ink-muted">{letter.signature} · {letter.applicant}</p>
          </div>
          <div>
            <div className="h-24 rounded-sm border border-paper-line" aria-hidden />
            <p className="mt-1 text-caption text-ink-muted">{t3(lang, 'यूनियन / गवाह', 'युनियन / साक्षीदार', 'Union / witness')}</p>
          </div>
        </section>
        <p className="mt-6 border-t border-paper-line pt-3 text-caption text-ink-muted">
          {t3(
            lang,
            'यह मज़दूर का ख़ुद दर्ज किया और आवाज़ से पुष्टि किया हुआ रिकॉर्ड है, सरकारी प्रमाण पत्र नहीं।',
            'हे मजुराने स्वतः नोंदवलेलं आणि आवाजाने पुष्टी केलेलं रेकॉर्ड आहे, सरकारी प्रमाणपत्र नाही.',
            'Self-recorded by the worker and confirmed by voice; not a government certificate.',
          )}
        </p>
      </article>

      <HelplineCard lang={lang} className="mx-auto mt-6 w-full max-w-[880px]" />
    </PageBody>
  );
}
