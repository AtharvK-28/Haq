import Link from 'next/link';
import { EntryList, type EntryRow } from '@/components/EntryList';
import { entryLine } from '@/lib/speakLines';
import { TapToHear } from '@/components/TapToHear';
import { totalLine } from '@/lib/speakLines';
import { WhoBadge } from '@/components/WhoBadge';
import { whoName } from '@/lib/who';
import { displayPhone } from '@/lib/phone';
import type { Metadata } from 'next';
import { BrickWall as BrickWallIcon, CalendarDays, CalendarRange, AlertTriangle, BadgeCheck, Gavel, PiggyBank, Ban, Bandage, Handshake, Banknote, BookOpen, CalendarClock, CalendarX, FileSignature, FileText, HandCoins, HardHat, Scissors, Undo2, Users } from 'lucide-react';
import { isMoney, kindLabel, noteDetail } from '@/lib/entryLabel';
import { geoText } from '@/lib/geo';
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
      e.kind === 'work' && e.theka && !e.thekaDone
        ? { who, what, ...(e.paid ? { money: `+${formatINR(e.paid)}` } : {}), tone: 'muted' }
        : e.kind === 'work'
        ? { who, what, money: owed > 0 ? `${formatINR(owed)} ${t3(lang, 'बाकी', 'बाकी', 'unpaid')}` : `✓ ${formatINR(e.agreed)}`, tone: owed > 0 ? 'owed' : 'paid' }
        : e.kind === 'payment'
          ? { who, what, money: `+${formatINR(e.paid)}`, tone: 'paid' }
          : { who, what, tone: 'muted' };
  }
  const groups = new Map<string, typeof shown>();
  for (const e of shown) groups.set(e.date, [...(groups.get(e.date) ?? []), e]);
  // Each row prepared here: one labelled amount, and everything else for the sheet it opens.
  const row = (e: Entry): EntryRow => {
    const c = names.get(e.contractorId);
    const undone = voided.has(e.id);
    const detail = noteDetail(e, lang);
    const owed = left.get(e.id) ?? 0;
    const name = c ? whoName(c, lang) : '';
    let chip: EntryRow['chip'];
    let sub = detail;
    const details: Array<[string, string]> = [[t3(lang, 'तारीख', 'तारीख', 'Date'), dayLabel(e.date, today, lang)]];
    if (undone) chip = { text: t3(lang, 'हटाई गई', 'काढली', 'Undone'), tone: 'danger' };
    else if (e.kind === 'work' && e.theka && !e.thekaDone) {
      // A day on a lump-sum job: no wage of its own, so neither owed nor paid.
      chip = { text: t3(lang, 'ठेका', 'ठेका', 'contract'), tone: 'muted' };
      sub = [e.site, detail, e.paid ? `${t3(lang, 'मिले', 'मिळाले', 'received')} ${formatINR(e.paid)}` : ''].filter(Boolean).join(' · ');
      if (e.site) details.push([t3(lang, 'साइट', 'साइट', 'Site'), e.site]);
    } else if (e.kind === 'work') {
      chip = owed > 0 ? { text: `${t3(lang, 'बाकी', 'बाकी', 'owed')} ${formatINR(owed)}`, tone: 'owed' } : { text: `${t3(lang, 'पूरा मिला', 'पूर्ण मिळाले', 'paid')} ✓`, tone: 'paid' };
      // By the piece, the measure comes first: it is what a dispute is about.
      const money = `${t3(lang, 'तय', 'ठरले', 'agreed')} ${formatINR(e.agreed)} · ${t3(lang, 'मिले', 'मिळाले', 'received')} ${formatINR(e.paid)}`;
      sub = (e.pieceQty !== undefined ? [e.site, detail, money] : [e.site, money, detail]).filter(Boolean).join(' · ');
      if (e.pieceQty !== undefined) details.push([t3(lang, 'नाप × रेट', 'माप × दर', 'Measure × rate'), detail]);
      details.push([t3(lang, 'तय', 'ठरले', 'Agreed'), formatINR(e.agreed)], [t3(lang, 'उस दिन मिले', 'त्या दिवशी मिळाले', 'Paid that day'), formatINR(e.paid)], [t3(lang, 'अभी बाकी', 'आता बाकी', 'Still owed'), formatINR(owed)]);
      if (e.site) details.push([t3(lang, 'साइट', 'साइट', 'Site'), e.site]);
      if (e.geo) details.push([t3(lang, 'फ़ोन की जगह', 'फोनची जागा', 'Phone location'), geoText(e.geo, lang)]);
    } else if (e.kind === 'payment') {
      chip = e.advance ? { text: `${t3(lang, 'एडवांस', 'उचल', 'advance')} ${formatINR(e.paid)}`, tone: 'warning' } : { text: `+${formatINR(e.paid)} ${t3(lang, 'मिले', 'मिळाले', 'received')}`, tone: 'paid' };
      sub = kindLabel(e, lang);
      details.push([t3(lang, 'मिले', 'मिळाले', 'Received'), formatINR(e.paid)]);
    } else if (e.amount !== undefined && (e.kind === 'promise' || e.kind === 'deduction' || e.kind === 'saving' || e.kind === 'goal')) {
      chip = { text: formatINR(e.amount), tone: e.kind === 'deduction' ? 'owed' : 'muted' };
      sub = [kindLabel(e, lang), detail].filter(Boolean).join(' · ');
    } else {
      sub = e.kind === 'nowork' ? detail : [kindLabel(e, lang), detail].filter(Boolean).join(' · ');
    }
    return {
      id: e.id,
      kind: e.kind,
      ...(e.advance ? { advance: true } : {}),
      ...(c ? { who: { id: c.id, name: c.name, aliases: c.aliases } } : {}),
      title: e.kind === 'nowork' || !name ? kindLabel(e, lang) : name,
      sub,
      ...(chip ? { chip } : {}),
      undone,
      corroborated: undone ? 0 : corr.get(e.id) ?? 0,
      witnesses: undone ? [] : witnesses.get(e.id) ?? [],
      speech: entryLine(e, c, lang, today),
      words: e.transcript,
      details,
      photos: photos.get(e.id) ?? [],
      ...(e.audioUrl && !undone ? { audioUrl: e.audioUrl } : {}),
      canPhoto: !undone && e.kind !== 'nowork' && !!c,
    };
  };
  const rowGroups = [...groups.entries()].map(([date, list]) => ({ label: dayLabel(date, today, lang), rows: list.map(row) }));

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

      {/* Calm, like the call screen: dark numbers on a white card. */}
      <section className="rise rise-1 flex flex-wrap items-end justify-between gap-4 rounded-xl bg-surface p-5 shadow-card">
        <div>
          <p className="text-label uppercase text-muted">{t3(lang, 'आपका कुल बाकी', 'तुमचं एकूण बाकी', 'Owed to you')}</p>
          <TapToHear
            lang={lang}
            className="mt-1"
            text={totalLine(lang, s.balances.total, s.balances.byContractor.filter((b) => b.balance > 0).map((b) => ({ c: names.get(b.id), amount: b.balance })))}
          >
            <span className="tabular text-[44px] font-extrabold leading-none tracking-tight">{formatINR(Math.max(0, s.balances.total))}</span>
          </TapToHear>
        </div>
        <dl className="rounded-lg bg-surface-2 px-4 py-2.5">
          <dt className="text-caption text-muted">{t3(lang, '12 महीने में काम', '12 महिन्यांत काम', 'Days in 12 months')}</dt>
          <dd className="tabular flex items-center gap-1.5 text-h2">
            {wd.days}
            {wd.eligible && <BadgeCheck size={20} className="text-success" aria-label={`${WELFARE_DAYS}+ days: welfare-ready`} />}
          </dd>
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
        <EntryList groups={rowGroups} contractors={s.contractors} lang={lang} />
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
