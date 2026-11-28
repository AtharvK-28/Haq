import Link from 'next/link';
import { WhoBadge } from '@/components/WhoBadge';
import { whoName } from '@/lib/who';
import type { Metadata } from 'next';
import { ArrowRight, BadgeCheck, FileSignature, FileText, FolderOpen, HeartHandshake, Landmark, ShieldCheck, Megaphone } from 'lucide-react';
import { pageContext, t3 } from '@/lib/store/page';
import { chainOf, workerByPhone } from '@/lib/store/queries';
import { verifyChain } from '@/lib/chain';
import { formatINR } from '@/lib/money';
import { devaName } from '@/lib/parser';
import { EmptyState, LockedState, PageBody, PageHeader } from '@/components/Page';
import { workDays, WELFARE_DAYS } from '@/lib/workdays';
import { todayIST } from '@/lib/today';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Papers' };

/** Every document the worker can print or share: records and complaint letters. */
export default async function PapersPage({ searchParams }: { searchParams: { phone?: string; lang?: string } }) {
  const { db, session: s, lang, phone } = await pageContext(searchParams);
  if (s.locked) return <PageBody><LockedState name={s.worker?.name} /></PageBody>;

  const raw = workerByPhone(db, phone);
  const check = raw ? verifyChain(chainOf(db, raw.id)) : null;

  return (
    <PageBody>
      <PageHeader
        deva="कागज़"
        roman="Papers"
        sub={t3(
          lang,
          'आपके रिकॉर्ड और शिकायत पत्र, प्रिंट करने या यूनियन को भेजने के लिए। आप कॉल में भी बोल सकते हैं: “रिकॉर्ड बनाओ”, “शिकायत बनाओ”।',
          'तुमचे रेकॉर्ड आणि तक्रार अर्ज, प्रिंट करण्यासाठी किंवा युनियनला पाठवण्यासाठी. कॉलमध्येही सांगू शकता: “रेकॉर्ड बनवा”, “तक्रार बनवा”.',
          'Your records and complaint letters, to print or send to a union. You can also ask during a call: “make a record”, “make a complaint letter”.',
        )}
      />

      {!s.worker ? (
        <EmptyState icon={<FileText size={26} aria-hidden />} title={t3(lang, 'अभी कोई कागज़ नहीं', 'अजून कोणतेही कागद नाहीत', 'No papers yet')}>
          {t3(lang, 'पहले कॉल करके काम दर्ज करें।', 'आधी कॉल करून काम नोंदवा.', 'Record some work on a call first.')}
        </EmptyState>
      ) : (
        <>
          {check && (
            <Link href={`/verify?code=${check.code}`} className={`press rise flex items-center gap-3 rounded-lg px-4 py-3 ${check.ok ? 'bg-success-soft' : 'bg-danger-soft'}`}>
              <ShieldCheck className={check.ok ? 'text-success' : 'text-danger'} size={24} aria-hidden />
              <p className="min-w-0 flex-1 text-body">
                {t3(lang, 'सत्यापन कोड', 'पडताळणी कोड', 'Verification code')}: <span className="tabular font-mono font-semibold">{check.code}</span>
                <span className="text-muted">
                  {' '}
                  · {check.ok ? t3(lang, `${check.count} एंट्री सील, कोई बदलाव नहीं`, `${check.count} नोंदी सील, बदल नाही`, `${check.count} entries sealed, none changed`) : t3(lang, 'रिकॉर्ड बदला गया है', 'रेकॉर्ड बदलला आहे', 'the record was altered')}
                </span>
              </p>
              <ArrowRight size={20} className="shrink-0 text-muted" aria-hidden />
            </Link>
          )}

          {(() => {
            const wd = workDays(s.entries, s.contractors, todayIST());
            return (
              <Link href="/statement" className="press rise rise-1 flex items-center gap-4 rounded-xl bg-surface p-5 shadow-card hover:shadow-lift">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${wd.eligible ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}>
                  <BadgeCheck size={24} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body-lg font-semibold">{t3(lang, 'काम के दिनों का विवरण', 'कामाच्या दिवसांचे विवरण', 'Work-day statement')}</span>
                  <span className="block text-caption text-muted">
                    {t3(lang, 'वेलफ़ेयर बोर्ड पंजीकरण के लिए', 'कल्याण मंडळ नोंदणीसाठी', 'For welfare-board registration')} · {wd.days}/{WELFARE_DAYS}{' '}
                    {t3(lang, 'दिन', 'दिवस', 'days')}
                  </span>
                </span>
                <ArrowRight size={20} className="text-muted" aria-hidden />
              </Link>
            );
          })()}

          <Link href="/record" className="press rise rise-1 flex items-center gap-4 rounded-xl bg-surface p-5 shadow-card hover:shadow-lift">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
              <FileText size={24} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-body-lg font-semibold">{t3(lang, 'पूरा रिकॉर्ड', 'संपूर्ण रेकॉर्ड', 'Full record')}</span>
              <span className="block text-caption text-muted">
                {t3(lang, 'सब ठेकेदार', 'सर्व ठेकेदार', 'All contractors')} · {formatINR(s.balances.total)} {t3(lang, 'बाकी', 'बाकी', 'owed')}
              </span>
            </span>
            <ArrowRight size={20} className="text-muted" aria-hidden />
          </Link>

          <div className="grid gap-4 md:grid-cols-2">
            <Link href="/home-note" className="press flex items-center gap-4 rounded-xl bg-surface p-5 shadow-card hover:shadow-lift">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-accent-soft text-primary">
                <HeartHandshake size={24} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body-lg font-semibold">{t3(lang, 'घर के लिए संदेश', 'घरच्यांसाठी संदेश', 'Note for home')}</span>
                <span className="block text-caption text-muted">{t3(lang, 'इस हफ़्ते का हिसाब, आवाज़ में', 'या आठवड्याचा हिशोब, आवाजात', 'This week’s account, as a voice note')}</span>
              </span>
              <ArrowRight size={20} className="text-muted" aria-hidden />
            </Link>
            <Link href="/ledger" className="press flex items-center gap-4 rounded-xl bg-surface p-5 shadow-card hover:shadow-lift">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-info-soft text-info">
                <Landmark size={24} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body-lg font-semibold">{t3(lang, 'सार्वजनिक मुहर', 'सार्वजनिक शिक्का', 'Public ledger')}</span>
                <span className="block text-caption text-muted">{t3(lang, 'हर रात की छाप: रिकॉर्ड बाद में नहीं बदला जा सकता', 'दररोजचा ठसा: रेकॉर्ड नंतर बदलता येत नाही', 'A nightly fingerprint: records can’t be back-dated')}</span>
              </span>
              <ArrowRight size={20} className="text-muted" aria-hidden />
            </Link>
            <Link href="/poster" className="press flex items-center gap-4 rounded-xl bg-surface p-5 shadow-card hover:shadow-lift md:col-span-2">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                <Megaphone size={24} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body-lg font-semibold">{t3(lang, 'नाका पोस्टर', 'नाका पोस्टर', 'Naka poster')}</span>
                <span className="block text-caption text-muted">{t3(lang, 'छापकर नाके पर लगाइए: ऐप, टेलीग्राम और फ़ोन लाइन', 'छापून नाक्यावर लावा: ॲप, टेलिग्राम आणि फोन लाइन', 'Print it for the naka: the app, Telegram and the phone line')}</span>
              </span>
              <ArrowRight size={20} className="text-muted" aria-hidden />
            </Link>
          </div>

          <section className="grid gap-4 md:grid-cols-2">
            {s.balances.byContractor.map((b, i) => {
              const c = s.contractors.find((x) => x.id === b.id);
              return (
                <article key={b.id} className={`rise rise-${Math.min(4, i + 2)} flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card`}>
                  <div className="flex items-center gap-3">
                    {c && <WhoBadge c={c} contractors={s.contractors} lang={lang} size="lg" />}
                    <h2 className="min-w-0 text-h2">{c ? whoName(c, lang) : b.name}</h2>
                  </div>
                  <div>
                    <p className={`tabular text-body-lg font-bold ${b.balance > 0 ? 'text-owed' : 'text-success'}`}>
                      {b.balance > 0 ? `${formatINR(b.balance)} ${t3(lang, 'बाकी', 'बाकी', 'owed')}` : `✓ ${t3(lang, 'सब चुकता', 'सगळं चुकतं', 'All paid')}`}
                    </p>
                  </div>
                  <div className="mt-auto grid gap-2">
                    <Link href={`/record?contractor=${b.id}`} className="press flex min-h-12 items-center gap-2 rounded-md bg-surface-2 px-4 font-semibold hover:text-primary">
                      <FileText size={18} aria-hidden /> {t3(lang, 'रिकॉर्ड', 'रेकॉर्ड', 'Record')}
                      <ArrowRight size={16} className="ml-auto text-muted" aria-hidden />
                    </Link>
                    {b.balance > 0 ? (
                      <Link href={`/complaint?contractor=${b.id}`} className="press flex min-h-12 items-center gap-2 rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover">
                        <FileSignature size={18} aria-hidden /> {t3(lang, 'शिकायत पत्र', 'तक्रार अर्ज', 'Complaint letter')}
                        <ArrowRight size={16} className="ml-auto" aria-hidden />
                      </Link>
                    ) : null}
                    {b.balance > 0 ? (
                      <Link href={`/claim?contractor=${b.id}`} className="press flex min-h-12 items-center gap-2 rounded-md bg-surface-2 px-4 font-semibold hover:text-primary">
                        <FolderOpen size={18} aria-hidden /> {t3(lang, 'लेबर ऑफ़िस की फ़ाइल', 'कामगार कार्यालयाची फाइल', 'Labour-office file')}
                        <ArrowRight size={16} className="ml-auto text-muted" aria-hidden />
                      </Link>
                    ) : (
                      <p className="px-1 text-caption text-muted">{t3(lang, 'कुछ बाकी नहीं, शिकायत की ज़रूरत नहीं।', 'काही बाकी नाही, तक्रारीची गरज नाही.', 'Nothing owed, so no complaint is needed.')}</p>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}
    </PageBody>
  );
}
