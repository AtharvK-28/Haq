import Link from 'next/link';
import { TapToHear } from '@/components/TapToHear';
import { totalLine } from '@/lib/speakLines';
import { WhoBadge } from '@/components/WhoBadge';
import { whoName } from '@/lib/who';
import { displayPhone } from '@/lib/phone';
import type { Metadata } from 'next';
import { BrickWall as BrickWallIcon, CalendarDays, CalendarRange, AlertTriangle, BadgeCheck, Gavel, PiggyBank, Ban, Bandage, Handshake, Banknote, BookOpen, CalendarClock, CalendarX, FileSignature, FileText, HandCoins, HardHat, Scissors, Undo2, Users } from 'lucide-react';
import { isMoney, kindLabel, noteDetail } from '@/lib/entryLabel';
import { pageContext, t3, verifyUrlFor } from '@/lib/store/page';
import { daysBetween, formatINR, OVERDUE_DAYS, unpaidSince, voidedIds } from '@/lib/money';
import { countWord, renderReply, replyLang } from '@/lib/dialog/replies';
import { devaName } from '@/lib/parser';
import { todayIST } from '@/lib/today';
import { corroboration } from '@/lib/corroborate';
import { witnessesFor } from '@/lib/witness';
import { PhotoButton } from '@/components/PhotoButton';
import { BrickWall } from '@/components/BrickWall';
import { HisaabCard } from '@/components/HisaabCard';
import { MonthCalendar, type DayLine } from '@/components/MonthCalendar';
import { GoalCard } from '@/components/GoalCard';
import { goalProgress, savedTotal } from '@/lib/savings';
import { buildMonths } from '@/lib/calendar';
import { unpaidByDay } from '@/lib/hotspots';
import { verifyChain } from '@/lib/chain';
import { chainOf } from '@/lib/store/queries';
import { wallBricks } from '@/lib/year';
import { WELFARE_DAYS, workDays } from '@/lib/workdays';
import { addDays } from '@/lib/parser';
import { StatusPill } from '@/components/StatusPill';
import { AudioButton, SpeakButton } from '@/components/SpeakButton';
import { EmptyState, LockedState, PageBody, PageHeader } from '@/components/Page';
import type { Entry, Lang } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Diary' };

function dayLabel(iso: string, today: string, lang: Lang): string {
  const d = daysBetween(iso, today);
  if (d === 0) return t3(lang, 'आज', 'आज', 'Today');
  if (d === 1) return t3(lang, 'कल', 'काल', 'Yesterday');
  const [y, m, dd] = iso.split('-').map(Number);
  const locale = lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN';
  return new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

const RECENT_DAYS = 30;

/** Icon and colour for each kind of entry. */
type Look = { icon: typeof HardHat; tone: string };
const WORK_LOOK: Look = { icon: HardHat, tone: 'bg-primary-soft text-primary' };
const KIND_LOOK: Partial<Record<Entry['kind'], Look>> = {
  work: WORK_LOOK,
  payment: { icon: Banknote, tone: 'bg-success-soft text-paid' },
  promise: { icon: CalendarClock, tone: 'bg-info-soft text-info' },
  broken: { icon: CalendarX, tone: 'bg-danger-soft text-danger' },
  deduction: { icon: Scissors, tone: 'bg-warning-soft text-warning' },
  incident: { icon: Bandage, tone: 'bg-danger-soft text-danger' },
  nowork: { icon: Ban, tone: 'bg-surface-2 text-muted' },
  agreement: { icon: Handshake, tone: 'bg-info-soft text-info' },
  complaint: { icon: Gavel, tone: 'bg-info-soft text-info' },
  goal: { icon: PiggyBank, tone: 'bg-success-soft text-success' },
  saving: { icon: PiggyBank, tone: 'bg-success-soft text-success' },
};

export default async function DiaryPage({ searchParams }: { searchParams: { phone?: string; lang?: string; all?: string; view?: string } }) {
  const { db, session: s, lang, phone } = await pageContext(searchParams);
  const today = todayIST();
  const rl = replyLang(lang);

  if (s.locked) return <PageBody><LockedState name={s.worker?.name} /></PageBody>;
  if (!s.worker) {
    return (
      <PageBody>
        <PageHeader deva="डायरी" roman="Diary" />
        <EmptyState icon={<BookOpen size={26} aria-hidden />} title={t3(lang, 'इस नंबर की डायरी अभी खाली है', 'या नंबरची डायरी अजून रिकामी आहे', 'No diary for this number yet')}>
          {t3(lang, 'कॉल करें और दिन का काम बोलें।', 'कॉल करा आणि दिवसाचं काम सांगा.', 'Start a call and say what work you did.')} <span className="tabular">({phone})</span>
        </EmptyState>
      </PageBody>
    );
  }

  const names = new Map(s.contractors.map((c) => [c.id, c]));
  const voided = voidedIds(s.entries);
  const corr = corroboration(db, s.worker.id);
  const witnesses = witnessesFor(db, s.worker.id);
  const bricks = wallBricks(s.entries, today);
  const code = verifyChain(chainOf(db, s.worker.id)).code;
  const wd = workDays(s.entries, s.contractors, today, corr);
  const showAll = searchParams.all === '1';
  // Three views of one diary: the days (default), the month, the wall.
  const view = searchParams.view === 'month' || searchParams.view === 'wall' ? searchParams.view : 'days';
  const cutoff = addDays(today, -RECENT_DAYS);
  // Photos are shown on the entry they are proof for, not as entries of their own.
  const photos = new Map<string, string[]>();
  for (const e of s.entries) if (e.kind === 'photo' && e.ref && e.photoHash && !voided.has(e.id)) photos.set(e.ref, [...(photos.get(e.ref) ?? []), e.photoHash]);
  const visible = s.entries.filter((e) => e.kind !== 'void' && e.kind !== 'photo');
  const shown = (showAll ? visible : visible.filter((e) => e.date >= cutoff)).slice().reverse();
  const hidden = visible.length - shown.length;
  // The month calendar: what each day shows when tapped (same oldest-first allocation as the calendar).
  const months = buildMonths(s.entries, today);
  const left = unpaidByDay(s.entries);
  const lines: Record<string, DayLine> = {};
  for (const e of visible) {
    if (voided.has(e.id)) continue;
    const detail = noteDetail(e, lang);
    const wc = names.get(e.contractorId);
    const who = e.kind === 'nowork' ? kindLabel(e, lang) : wc ? whoName(wc, lang) : '—';
    const what = e.kind === 'nowork' ? detail : [kindLabel(e, lang), detail].filter(Boolean).join(' · ');
    const owed = left.get(e.id) ?? 0;
    lines[e.id] =
      e.kind === 'work'
        ? { who, what, money: owed > 0 ? `${formatINR(owed)} ${t3(lang, 'बाकी', 'बाकी', 'unpaid')}` : `✓ ${formatINR(e.agreed)}`, tone: owed > 0 ? 'owed' : 'paid' }
        : e.kind === 'payment'
          ? { who, what, money: `+${formatINR(e.paid)}`, tone: 'paid' }
          : { who, what, tone: 'muted' };
  }
  const groups = new Map<string, typeof shown>();
  for (const e of shown) groups.set(e.date, [...(groups.get(e.date) ?? []), e]);

  return (
    <PageBody>
      <PageHeader
        deva="डायरी"
        roman="Diary"
        sub={s.worker.name}
        actions={
          <Link href="/papers" className="press flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
            <FileText size={18} aria-hidden /> {t3(lang, 'रिकॉर्ड और पत्र', 'रेकॉर्ड आणि अर्ज', 'Records & letters')}
          </Link>
        }
      />

      <section className="brick-on-primary rise rise-1 grid gap-4 rounded-xl p-5 text-on-primary shadow-lift sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className="text-label uppercase opacity-80">{t3(lang, 'कुल बाकी', 'एकूण बाकी', 'Total owed to you')}</p>
          <TapToHear
            lang={lang}
            text={totalLine(lang, s.balances.total, s.balances.byContractor.filter((b) => b.balance > 0).map((b) => ({ c: names.get(b.id), amount: b.balance })))}
          >
            <span className="tabular text-[52px] font-extrabold leading-[1.05] tracking-tight">{formatINR(s.balances.total)}</span>
          </TapToHear>
        </div>
        <dl className="flex gap-6 text-body">
          <div>
            <dt className="text-caption opacity-80">{t3(lang, '12 महीने में काम', '12 महिन्यांत काम', 'Days in 12 months')}</dt>
            <dd className="tabular flex items-center gap-1.5 text-h2">
              {wd.days}
              {wd.eligible && <BadgeCheck size={20} aria-label={`${WELFARE_DAYS}+ days: welfare-ready`} />}
            </dd>
          </div>
        </dl>
      </section>

      {/* Who owes what: one tap reads it aloud. The papers for each are in Papers. */}
      <section aria-label={t3(lang, 'किसका कितना बाकी', 'कोणाकडे किती बाकी', 'Owed by each contractor')} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {s.balances.byContractor.map((b) => {
          const c = names.get(b.id);
          const contractor = { roman: b.name, deva: devaName(b.name, c?.aliases) };
          const since = unpaidSince(s.entries, b.id);
          const age = since && b.balance > 0 ? daysBetween(since, today) : 0;
          const line =
            b.balance > 0
              ? renderReply('balanceOne', { contractor, total: formatINR(b.balance), days: countWord(b.days, rl) }, rl)
              : renderReply('balanceOneZero', { contractor }, rl);
          return (
            <TapToHear key={b.id} lang={lang} text={line} icon={false} className="shrink-0 rounded-full bg-surface py-1.5 pl-1.5 pr-4 shadow-card">
              {c && <WhoBadge c={c} contractors={s.contractors} lang={lang} size="sm" />}
              <span className="flex flex-col leading-tight">
                <span className="text-body font-semibold">{c ? whoName(c, lang) : b.name}</span>
                <span className={`tabular text-caption font-bold ${b.balance > 0 ? 'text-owed' : 'text-success'}`}>
                  {b.balance > 0 ? formatINR(b.balance) : `✓ ${t3(lang, 'चुकता', 'चुकतं', 'paid')}`}
                  {age >= OVERDUE_DAYS && <span className="ml-1.5 font-semibold text-warning">⚠ {age} {t3(lang, 'दिन', 'दिवस', 'days')}</span>}
                </span>
              </span>
            </TapToHear>
          );
        })}
      </section>

      <nav aria-label={t3(lang, 'डायरी देखें', 'डायरी पाहा', 'Diary views')} className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
        {(
          [
            ['days', t3(lang, 'दिन', 'दिवस', 'Days'), CalendarDays],
            ['month', t3(lang, 'महीना', 'महिना', 'Month'), CalendarRange],
            ['wall', t3(lang, 'दीवार', 'भिंत', 'Wall'), BrickWallIcon],
          ] as const
        ).map(([v, label, Icon]) => (
          <Link
            key={v}
            href={v === 'days' ? '/diary' : `/diary?view=${v}`}
            aria-current={view === v ? 'page' : undefined}
            className={`press flex min-h-12 items-center justify-center gap-2 rounded-lg text-body font-semibold ${view === v ? 'bg-surface text-primary shadow-card' : 'text-muted hover:text-text'}`}
          >
            <Icon size={18} aria-hidden /> {label}
          </Link>
        ))}
      </nav>

      {view === 'month' && <MonthCalendar months={months} lines={lines} today={today} lang={lang} />}

      {view === 'wall' && (
        <>
          <Link
            href="/statement"
            className={`press flex items-center gap-3 rounded-lg px-4 py-3 ${wd.eligible ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}
          >
            <BadgeCheck size={22} className="shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 text-body">
              <span className="font-semibold">
                {wd.eligible
                  ? t3(lang, `${wd.days} दिन काम: वेलफ़ेयर बोर्ड के ${WELFARE_DAYS} दिन पूरे`, `${wd.days} दिवस काम: कल्याण मंडळाचे ${WELFARE_DAYS} दिवस पूर्ण`, `${wd.days} work days: meets the welfare board's ${WELFARE_DAYS}`)
                  : t3(lang, `${wd.days} दिन काम: ${wd.left} दिन और चाहिए`, `${wd.days} दिवस काम: अजून ${wd.left} दिवस हवेत`, `${wd.days} work days: ${wd.left} more needed`)}
              </span>
              <span className="text-text opacity-80"> · {t3(lang, 'प्रमाण पत्र देखें', 'प्रमाणपत्र पहा', 'see the statement')}</span>
            </span>
          </Link>
          <BrickWall bricks={bricks} lang={lang} />
          <GoalCard progress={goalProgress(s.entries, today)} saved={savedTotal(s.entries)} lang={lang} />
          <HisaabCard data={{ name: s.worker.name, bricks, owed: s.balances.total, code, url: verifyUrlFor(code) }} lang={lang} />
        </>
      )}

      {view === 'days' && (
      <>
      {s.drafts.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 rounded-md bg-info-soft px-4 py-3 text-body">
          <StatusPill variant="info" />
          {t3(lang, `${s.drafts.length} अधूरी एंट्री अगली कॉल पर पूछी जाएगी।`, `${s.drafts.length} अपूर्ण नोंद पुढच्या कॉलवर विचारली जाईल.`, `${s.drafts.length} unconfirmed entr${s.drafts.length === 1 ? 'y' : 'ies'} will be read out on the next call.`)}
        </p>
      )}

      <section aria-label="Entries" className="flex flex-col gap-5">
        {[...groups.entries()].map(([date, list]) => (
          <div key={date}>
            <h3 className="mb-2 text-label uppercase text-muted">{dayLabel(date, today, lang)}</h3>
            <ul className="flex flex-col gap-2">
              {list.map((e) => {
                const c = names.get(e.contractorId);
                const isPay = e.kind === 'payment';
                const money = isMoney(e);
                const undone = voided.has(e.id);
                const look = KIND_LOOK[e.kind] ?? WORK_LOOK;
                const Icon = undone ? Undo2 : isPay && e.advance ? HandCoins : look.icon;
                const detail = noteDetail(e, lang);
                return (
                  <li key={e.id} className={`flex items-center gap-3 rounded-lg bg-surface p-3 shadow-card ${undone ? 'opacity-60' : ''}`}>
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md ${undone ? 'bg-surface-2 text-muted' : look.tone}`}>
                      <Icon size={20} strokeWidth={1.75} aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {e.kind === 'nowork' ? kindLabel(e, lang) : c ? whoName(c, lang) : '—'}
                        {e.kind !== 'nowork' && <span className="font-normal text-muted"> · {kindLabel(e, lang)}</span>}
                      </p>
                      <p className={`tabular text-caption text-muted ${undone ? 'line-through' : ''}`}>
                        {!money ? (
                          detail || '\u00a0'
                        ) : isPay ? (
                          <>
                            {t3(lang, 'मिले', 'मिळाले', 'received')} <span className="font-semibold text-paid">{formatINR(e.paid)}</span>
                          </>
                        ) : (
                          <>
                            {t3(lang, 'तय', 'ठरले', 'agreed')} {formatINR(e.agreed)} · {t3(lang, 'मिले', 'मिळाले', 'received')} {formatINR(e.paid)}
                            {detail && <> · {detail}</>}
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {!undone && (corr.get(e.id) ?? 0) > 0 && (
                        <span
                          className="flex items-center gap-1 rounded-sm bg-info-soft px-1.5 py-0.5 text-caption font-semibold text-info"
                          title={t3(lang, 'साथियों ने भी यही दिन दर्ज किया', 'सहकाऱ्यांनीही हाच दिवस नोंदवला', 'Co-workers recorded the same day')}
                        >
                          <Users size={14} aria-hidden /> {corr.get(e.id)}
                          <span className="sr-only"> co-workers recorded the same day</span>
                        </span>
                      )}
                      {!undone && witnesses.get(e.id)?.map((n) => (
                        <span
                          key={n}
                          className="flex items-center gap-1 rounded-sm bg-success-soft px-1.5 py-0.5 text-caption font-semibold text-success"
                          title={t3(lang, `${n} ने गवाही दी`, `${n} यांनी साक्ष दिली`, `${n} confirmed this day`)}
                        >
                          <BadgeCheck size={14} aria-hidden /> {n}
                        </span>
                      ))}
                      {undone ? (
                        <StatusPill variant="danger" label={{ deva: 'हटाई गई', roman: 'Undone' }} />
                      ) : (
                        e.kind === 'work' && <span className={`tabular text-body-lg font-bold ${e.agreed - e.paid > 0 ? 'text-owed' : 'text-success'}`}>{formatINR(e.agreed - e.paid)}</span>
                      )}
                      {photos.get(e.id)?.map((h) => (
                        <a key={h} href={`/api/photo/${h}`} target="_blank" rel="noopener" title={`Sealed photo · SHA-256 ${h.slice(0, 12)}…`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/api/photo/${h}`} alt={t3(lang, 'फ़ोटो सबूत', 'फोटो पुरावा', 'Photo proof')} className="h-12 w-12 rounded-md object-cover" />
                        </a>
                      ))}
                      {!undone && e.kind !== 'nowork' && <PhotoButton entryId={e.id} />}
                      {e.audioUrl && !undone && <AudioButton url={e.audioUrl} />}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {hidden > 0 && (
          <Link href="/diary?all=1" className="press self-center rounded-full bg-surface-2 px-5 py-3 font-semibold hover:text-primary">
            {t3(lang, `पुरानी ${hidden} एंट्री दिखाएँ`, `जुन्या ${hidden} नोंदी दाखवा`, `Show ${hidden} older entries`)}
          </Link>
        )}
      </section>
      </>
      )}
    </PageBody>
  );
}
