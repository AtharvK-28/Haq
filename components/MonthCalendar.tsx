'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CalDay, CalMonth } from '@/lib/calendar';
import type { Lang } from '@/lib/types';

/** One entry, as the tapped day lists it (labels made on the server). */
export interface DayLine {
  who: string;
  what: string;
  money?: string;
  tone: 'owed' | 'paid' | 'muted';
}

function t(lang: Lang, hi: string, mr: string, en: string): string {
  return lang === 'mr' ? mr : lang === 'en' ? en : hi;
}

const locale = (lang: Lang) => (lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN');

function monthName(month: string, lang: Lang): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale(lang), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function longDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale(lang), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

const WEEK: Record<Lang, string[]> = {
  hi: ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'],
  mr: ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'],
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
};

const CELL: Record<CalDay['state'], string> = {
  paid: 'bg-success text-on-primary',
  unpaid: 'bg-surface text-danger ring-2 ring-inset ring-danger',
  theka: 'bg-info-soft text-info',
  nowork: 'bg-surface-2 text-muted line-through',
  none: 'text-muted hover:bg-surface-2',
};

function stateWord(d: CalDay, lang: Lang, inr: (n: number) => string): string {
  if (d.state === 'paid') return t(lang, 'काम, पैसा मिला', 'काम, पैसे मिळाले', 'worked, paid');
  if (d.state === 'unpaid') return t(lang, `काम, ${inr(d.owed)} बाकी`, `काम, ${inr(d.owed)} बाकी`, `worked, ${inr(d.owed)} unpaid`);
  if (d.state === 'theka') return t(lang, 'ठेके का काम', 'ठेक्याचं काम', 'contract work');
  if (d.state === 'nowork') return t(lang, 'काम नहीं मिला', 'काम मिळालं नाही', 'no work');
  return t(lang, 'कुछ दर्ज नहीं', 'काही नोंद नाही', 'nothing recorded');
}

/** "Diary month calendar": the record at a glance; tap a day to see what was said that day. */
export function MonthCalendar({ months, lines, today, lang }: { months: CalMonth[]; lines: Record<string, DayLine>; today: string; lang: Lang }) {
  const [at, setAt] = useState(months.length - 1);
  const [picked, setPicked] = useState<string | null>(null);
  if (!months.length) return null;
  const mo = months[at];
  const inr = (n: number) => `₹${new Intl.NumberFormat('en-IN').format(n)}`;
  const day = picked ? mo.days.find((d) => d.date === picked) : undefined;
  const go = (step: number) => {
    setAt((i) => Math.min(months.length - 1, Math.max(0, i + step)));
    setPicked(null);
  };

  return (
    <section aria-label={t(lang, 'महीने का कैलेंडर', 'महिन्याचं कॅलेंडर', 'Month calendar')} className="rise rise-2 flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={at === 0}
          aria-label={t(lang, 'पिछला महीना', 'मागचा महिना', 'Previous month')}
          className="press flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 hover:text-primary disabled:opacity-40"
        >
          <ChevronLeft size={22} aria-hidden />
        </button>
        <div className="text-center">
          <h2 className="text-h2" aria-live="polite">
            {monthName(mo.month, lang)}
          </h2>
          <p className="tabular text-caption text-muted">
            {t(lang, `${mo.worked} दिन काम`, `${mo.worked} दिवस काम`, `${mo.worked} days worked`)}
            {mo.unpaidDays > 0 && (
              <>
                {' · '}
                <span className="font-semibold text-owed">
                  {t(
                    lang,
                    `${mo.unpaidDays} दिन का ${inr(mo.owed)} बाकी`,
                    `${mo.unpaidDays} दिवसांचे ${inr(mo.owed)} बाकी`,
                    `${inr(mo.owed)} unpaid for ${mo.unpaidDays} day${mo.unpaidDays === 1 ? '' : 's'}`,
                  )}
                </span>
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={at === months.length - 1}
          aria-label={t(lang, 'अगला महीना', 'पुढचा महिना', 'Next month')}
          className="press flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 hover:text-primary disabled:opacity-40"
        >
          <ChevronRight size={22} aria-hidden />
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,26rem)_1fr] md:items-start">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEK[lang].map((w, i) => (
              <span key={i} className="text-label text-muted" aria-hidden>
                {w}
              </span>
            ))}
            {Array.from({ length: mo.lead }, (_, i) => (
              <span key={`lead-${i}`} aria-hidden />
            ))}
            {mo.days.map((d) => {
              const n = Number(d.date.slice(8));
              const isToday = d.date === today;
              const future = d.date > today;
              return (
                <button
                  key={d.date}
                  type="button"
                  disabled={future}
                  onClick={() => setPicked(picked === d.date ? null : d.date)}
                  aria-pressed={picked === d.date}
                  aria-label={`${longDate(d.date, lang)}: ${stateWord(d, lang, inr)}${d.due ? `, ${t(lang, 'वादा / सुनवाई', 'वचन / सुनावणी', 'promise or hearing due')}` : ''}`}
                  className={`press relative flex aspect-square min-h-11 items-center justify-center rounded-md text-body font-semibold tabular transition-transform duration-200 ease-std ${CELL[d.state]} ${
                    isToday ? 'outline outline-2 outline-offset-2 outline-accent' : ''
                  } ${picked === d.date ? 'scale-110 shadow-lift' : ''} ${future ? 'opacity-30' : ''}`}
                >
                  {n}
                  {d.due && <span className="absolute bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-info" aria-hidden />}
                  {d.note && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-warning" aria-hidden />}
                </button>
              );
            })}
          </div>

          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted" aria-label={t(lang, 'संकेत', 'संकेत', 'Key')}>
            <li className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded bg-success" aria-hidden />
              {t(lang, 'पैसा मिला', 'पैसे मिळाले', 'paid')}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded ring-2 ring-inset ring-danger" aria-hidden />
              {t(lang, 'बाकी', 'बाकी', 'unpaid')}
            </li>
            {mo.days.some((d) => d.state === 'theka') && (
              <li className="flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded bg-info-soft ring-1 ring-inset ring-info" aria-hidden />
                {t(lang, 'ठेका', 'ठेका', 'contract')}
              </li>
            )}
            <li className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded bg-surface-2" aria-hidden />
              {t(lang, 'काम नहीं', 'काम नाही', 'no work')}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-info" aria-hidden />
              {t(lang, 'वादा / सुनवाई', 'वचन / सुनावणी', 'promise or hearing due')}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-warning" aria-hidden />
              {t(lang, 'चोट / कटौती / पक्की बात', 'दुखापत / कपात / बोलणी', 'injury / cut / agreement')}
            </li>
          </ul>
        </div>

        {!day ? (
          <p className="rounded-lg bg-bg p-4 text-body text-muted">
            {t(lang, 'किसी दिन पर दबाइए: उस दिन क्या दर्ज है, यहाँ दिखेगा।', 'एखाद्या दिवसावर दाबा: त्या दिवशी काय नोंदलं ते इथे दिसेल.', 'Tap a day to see what was recorded on it.')}
          </p>
        ) : (
          <div className="rise rounded-lg bg-bg p-4" aria-live="polite">
            <p className="font-semibold">{longDate(day.date, lang)}</p>
            {day.ids.length === 0 ? (
              <p className="text-body text-muted">{t(lang, 'इस दिन कुछ दर्ज नहीं है।', 'या दिवशी काही नोंद नाही.', 'Nothing was recorded on this day.')}</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {day.ids.map((id) => {
                  const l = lines[id];
                  if (!l) return null;
                  return (
                    <li key={id} className="flex items-baseline justify-between gap-3 border-b border-border pb-2 last:border-0 last:pb-0">
                      <span className="min-w-0">
                        <span className="font-semibold">{l.who}</span> <span className="text-muted">· {l.what}</span>
                      </span>
                      {l.money && (
                        <span className={`tabular shrink-0 font-bold ${l.tone === 'owed' ? 'text-owed' : l.tone === 'paid' ? 'text-paid' : 'text-muted'}`}>{l.money}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
