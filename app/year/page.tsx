import type { Metadata } from 'next';
import { Sparkles } from 'lucide-react';
import { pageContext, t3, verifyUrlFor } from '@/lib/store/page';
import { chainOf, workerByPhone } from '@/lib/store/queries';
import { verifyChain } from '@/lib/chain';
import { formatINR } from '@/lib/money';
import { minWageFromEnv } from '@/lib/minwage';
import { wallBricks, yearReview } from '@/lib/year';
import { todayIST } from '@/lib/today';
import { EmptyState, LockedState, PageBody } from '@/components/Page';
import { DocActions } from '@/components/DocActions';
import { BrickWall } from '@/components/BrickWall';
import { HisaabCard } from '@/components/HisaabCard';
import type { Lang } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My year' };

function month(m: string, lang: Lang): string {
  const [y, mo] = m.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString(lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function Card({ tone = 'plain', children, n }: { tone?: 'brick' | 'plain'; children: React.ReactNode; n: number }) {
  return (
    <section
      aria-label={`Card ${n}`}
      className={`rise flex min-h-[460px] w-[min(86vw,400px)] shrink-0 snap-center flex-col justify-between gap-6 rounded-3xl p-7 shadow-lift ${tone === 'brick' ? 'brick-on-primary text-on-primary' : 'bg-surface'}`}
    >
      {children}
    </section>
  );
}

function Big({ children, tone }: { children: React.ReactNode; tone?: string }) {
  return <p className={`tabular text-[56px] font-extrabold leading-none tracking-tight ${tone ?? ''}`}>{children}</p>;
}

/** "Mera saal": the year in a few swipeable cards, ending on the worker's brick wall. */
export default async function YearPage({ searchParams }: { searchParams: { phone?: string; lang?: string } }) {
  const { db, session: s, lang, phone } = await pageContext(searchParams);
  if (s.locked) return <PageBody><LockedState name={s.worker?.name} /></PageBody>;
  const today = todayIST();
  const y = yearReview(s.entries, s.contractors, today, minWageFromEnv(process.env).daily);
  if (!s.worker || !y.days) {
    return (
      <PageBody>
        <EmptyState icon={<Sparkles size={26} aria-hidden />} title={t3(lang, 'अभी कोई साल का हिसाब नहीं', 'अजून वर्षाचा हिशोब नाही', 'No year to show yet')}>
          {t3(lang, 'रोज़ का काम बोलते रहिए।', 'रोजचं काम सांगत राहा.', 'Keep telling the app about each day.')}
        </EmptyState>
      </PageBody>
    );
  }
  const raw = workerByPhone(db, phone);
  const code = raw ? verifyChain(chainOf(db, raw.id)).code : '';
  const bricks = wallBricks(s.entries, today);
  const name = s.worker.name;
  const story = [
    t3(lang, `${name} का साल`, `${name} चं वर्ष`, `${name}'s year`),
    t3(lang, `${y.days} दिन काम, ${formatINR(y.earned)} कमाए`, `${y.days} दिवस काम, ${formatINR(y.earned)} कमावले`, `${y.days} days of work, ${formatINR(y.earned)} earned`),
    y.top ? t3(lang, `सबसे ज़्यादा ${y.top.name} के साथ (${y.top.days} दिन)`, `सर्वात जास्त ${y.top.name} कडे (${y.top.days} दिवस)`, `Most with ${y.top.name} (${y.top.days} days)`) : '',
    y.owed > 0 ? t3(lang, `अभी भी बाकी: ${formatINR(y.owed)}`, `अजूनही बाकी: ${formatINR(y.owed)}`, `Still owed: ${formatINR(y.owed)}`) : '',
    t3(lang, `मेरी दीवार: ${y.days} ईंट`, `माझी भिंत: ${y.days} विटा`, `My wall: ${y.days} bricks`),
    `${t3(lang, 'सत्यापन', 'पडताळणी', 'Verification')}: ${code}`,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <PageBody width="page">
      <DocActions backHref="/diary" backLabel={t3(lang, 'डायरी', 'डायरी', 'Diary')} shareTitle={t3(lang, 'मेरा साल', 'माझं वर्ष', 'My year')} shareText={story} />
      <p className="no-print text-caption text-muted">{t3(lang, 'बगल में सरकाइए →', 'बाजूला सरकवा →', 'Swipe sideways →')}</p>
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4">
        <Card tone="brick" n={1}>
          <p className="text-label uppercase opacity-80">{t3(lang, 'मेरा साल', 'माझं वर्ष', 'My year')}</p>
          <div>
            <p className="text-[44px] font-extrabold leading-tight">{name}</p>
            <p className="text-body-lg opacity-90">
              {month(y.from.slice(0, 7), lang)} – {month(y.to.slice(0, 7), lang)}
            </p>
          </div>
          <p className="text-body opacity-90">{t3(lang, 'हर दिन का काम, आपकी आवाज़ में दर्ज।', 'प्रत्येक दिवसाचं काम, तुमच्या आवाजात नोंदलेलं.', 'Every day of work, in your own voice.')}</p>
        </Card>

        <Card n={2}>
          <p className="text-label uppercase text-muted">{t3(lang, 'काम के दिन', 'कामाचे दिवस', 'Days of work')}</p>
          <Big>{y.days}</Big>
          <div className="flex flex-col gap-1 text-body">
            {y.busiest && <p>{t3(lang, `सबसे ज़्यादा काम: ${month(y.busiest.month, lang)}, ${y.busiest.days} दिन`, `सर्वात जास्त काम: ${month(y.busiest.month, lang)}, ${y.busiest.days} दिवस`, `Busiest month: ${month(y.busiest.month, lang)}, ${y.busiest.days} days`)}</p>}
            {y.streak > 1 && <p>{t3(lang, `लगातार सबसे ज़्यादा: ${y.streak} दिन`, `सलग सर्वात जास्त: ${y.streak} दिवस`, `Longest run: ${y.streak} days in a row`)}</p>}
            <p className="text-muted">{y.days >= 90 ? t3(lang, 'वेलफ़ेयर बोर्ड के 90 दिन पूरे ✓', 'कल्याण मंडळाचे 90 दिवस पूर्ण ✓', 'The welfare board’s 90 days: done ✓') : t3(lang, `90 के लिए ${90 - y.days} दिन और`, `90 साठी अजून ${90 - y.days} दिवस`, `${90 - y.days} more days to 90`)}</p>
          </div>
        </Card>

        <Card n={3}>
          <p className="text-label uppercase text-muted">{t3(lang, 'मेहनत की कमाई', 'कष्टाची कमाई', 'What you earned')}</p>
          <Big>{formatINR(y.earned)}</Big>
          <dl className="tabular grid grid-cols-2 gap-3 text-body">
            <div className="rounded-lg bg-bg p-3">
              <dt className="text-caption text-muted">{t3(lang, 'मिले', 'मिळाले', 'Received')}</dt>
              <dd className="text-h2 font-bold text-paid">{formatINR(y.received)}</dd>
            </div>
            <div className="rounded-lg bg-bg p-3">
              <dt className="text-caption text-muted">{t3(lang, 'अभी भी बाकी', 'अजूनही बाकी', 'Still owed')}</dt>
              <dd className={`text-h2 font-bold ${y.owed > 0 ? 'text-owed' : 'text-success'}`}>{formatINR(y.owed)}</dd>
            </div>
          </dl>
        </Card>

        <Card n={4}>
          <p className="text-label uppercase text-muted">{t3(lang, 'किसके साथ, कहाँ', 'कोणाकडे, कुठे', 'Who and where')}</p>
          {y.top && (
            <div>
              <p className="text-[40px] font-extrabold leading-tight">{y.top.name}</p>
              <p className="text-body-lg text-muted">{t3(lang, `सबसे ज़्यादा: ${y.top.days} दिन`, `सर्वात जास्त: ${y.top.days} दिवस`, `Most days: ${y.top.days}`)}</p>
            </div>
          )}
          <p className="text-body">
            {t3(lang, `${y.contractors} ठेकेदार · ${y.sites} साइट`, `${y.contractors} ठेकेदार · ${y.sites} साइट`, `${y.contractors} contractors · ${y.sites} sites`)}
          </p>
        </Card>

        <Card n={5}>
          <p className="text-label uppercase text-muted">{t3(lang, 'सबूत', 'पुरावा', 'Proof')}</p>
          <ul className="flex flex-col gap-2 text-body-lg">
            <li>
              {t3(lang, 'हर एंट्री सील', 'प्रत्येक नोंद सील', 'Every entry sealed')} · <span className="font-mono">{code}</span>
            </li>
            {y.bankBacked > 0 && <li>{t3(lang, `${y.bankBacked} भुगतान बैंक SMS से पक्के`, `${y.bankBacked} भरणा बँक SMS ने पक्के`, `${y.bankBacked} payments backed by a bank SMS`)}</li>}
            {y.brokenPromises > 0 && <li>{t3(lang, `${y.brokenPromises} टूटे वादे दर्ज`, `${y.brokenPromises} मोडलेली वचनं नोंदली`, `${y.brokenPromises} broken promises on record`)}</li>}
            {y.belowMinDays > 0 && <li className="text-warning">{t3(lang, `${y.belowMinDays} दिन सरकारी रेट से कम`, `${y.belowMinDays} दिवस सरकारी दरापेक्षा कमी`, `${y.belowMinDays} days below the legal minimum`)}</li>}
          </ul>
          <p className="text-caption text-muted">{t3(lang, 'यह आपका रिकॉर्ड है, आपकी आवाज़ में।', 'हे तुमचं रेकॉर्ड आहे, तुमच्या आवाजात.', 'This is your record, in your own voice.')}</p>
        </Card>

        <div className="w-[min(92vw,560px)] shrink-0 snap-center">
          <BrickWall bricks={bricks} lang={lang} />
          <div className="mt-3">
            <HisaabCard data={{ name, bricks, owed: y.owed, code, url: verifyUrlFor(code) }} lang={lang} />
          </div>
        </div>
      </div>
    </PageBody>
  );
}
