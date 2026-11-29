'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TapToHear } from '@/components/TapToHear';
import { totalLine } from '@/lib/speakLines';
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, Lock, RefreshCw, Sparkles, UserPlus, Users } from 'lucide-react';
import { todayEntries } from '@/lib/todayLine';
import { WhoBadge } from '@/components/WhoBadge';
import { whoName } from '@/lib/who';
import { normalizePhone } from '@/lib/phone';
import type { SessionData } from '@/lib/store/queries';
import { formatINR, overdue } from '@/lib/money';
import { devaName } from '@/lib/parser';
import { todayLocal } from '@/lib/today';
import type { Lang } from '@/lib/types';

const TRY: Record<Lang, Array<{ say: string; show: string }>> = {
  hi: [
    { say: 'Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile', show: '“आज रमेश की साइट पे काम किया, 650 तय, 200 मिले”' },
    { say: 'Ramesh ka kitna baaki hai?', show: '“रमेश का कितना बाकी है?”' },
    { say: 'is hafte ka hisaab sunao', show: '“इस हफ़्ते का हिसाब सुनाओ”' },
    { say: 'Ramesh ki shikayat banao', show: '“रमेश की शिकायत बनाओ”' },
  ],
  mr: [
    { say: 'आज रमेश ठेकेदाराकडे काम केलं साडे सहाशे ठरले दोनशे मिळाले', show: '“आज रमेशकडे काम केलं, 650 ठरले, 200 मिळाले”' },
    { say: 'रमेशकडे किती बाकी आहे', show: '“रमेशकडे किती बाकी आहे?”' },
    { say: 'या आठवड्याचा हिशोब सांगा', show: '“या आठवड्याचा हिशोब सांगा”' },
    { say: 'रमेशची तक्रार अर्ज बनवा', show: '“रमेशची तक्रार बनवा”' },
  ],
  en: [
    { say: 'I worked for Ramesh at Borivali site, 650 agreed, 200 received', show: '“Worked for Ramesh, 650 agreed, 200 received”' },
    { say: 'how much does Ramesh owe me?', show: '“How much does Ramesh owe me?”' },
    { say: 'tell me this week’s summary', show: '“Tell me this week’s summary”' },
    { say: 'make a complaint letter about Ramesh', show: '“Make a complaint letter about Ramesh”' },
  ],
};

const T = {
  hi: { theka: 'ठेके का काम', today: 'आज', notYet: 'आज अभी कुछ नहीं लिखा', notYetSub: 'माइक दबाकर आज का काम बोलिए', agreed: 'तय', got: 'मिले', noWork: 'काम नहीं मिला', more: (n: number) => `+${n} और`, another: 'दूसरा', hello: (n: string) => `नमस्ते ${n} जी`, owed: 'आपका कुल बाकी', none: 'अभी कुछ बाकी नहीं', days: (d: number) => `${d} दिन`, lateTitle: 'देर से बाकी', tryShort: 'बोलकर देखिए:', locked: 'डायरी पर पिन है। कॉल करके पिन बोलिए।', shared: 'इस फ़ोन पर', fresh: 'नया नंबर। कॉल करें, आपका नाम पूछा जाएगा।', welcome: 'स्वागत है', all: 'पूरी डायरी' },
  mr: { theka: 'ठेक्याचं काम', today: 'आज', notYet: 'आज अजून काही नोंदवलं नाही', notYetSub: 'माइक दाबून आजचं काम सांगा', agreed: 'ठरले', got: 'मिळाले', noWork: 'काम मिळालं नाही', more: (n: number) => `+${n} अजून`, another: 'दुसरं', hello: (n: string) => `नमस्कार ${n} जी`, owed: 'तुमचं एकूण बाकी', none: 'आत्ता काही बाकी नाही', days: (d: number) => `${d} दिवस`, lateTitle: 'उशिराचं बाकी', tryShort: 'बोलून पाहा:', locked: 'डायरीला पिन आहे। कॉल करून पिन सांगा।', shared: 'या फोनवर', fresh: 'नवीन नंबर। कॉल करा, तुमचं नाव विचारलं जाईल।', welcome: 'स्वागत आहे', all: 'पूर्ण डायरी' },
  en: { theka: 'contract work', today: 'Today', notYet: 'Nothing logged yet today', notYetSub: 'Press the mic and say today’s work', agreed: 'agreed', got: 'received', noWork: 'no work', more: (n: number) => `+${n} more`, another: 'Another', hello: (n: string) => `Hello, ${n}`, owed: 'Owed to you', none: 'Nothing pending right now', days: (d: number) => `${d} days`, lateTitle: 'Overdue', tryShort: 'Try:', locked: 'This diary has a PIN. Start the call and say it.', shared: 'On this phone', fresh: 'New number. Start the call and you’ll be asked your name.', welcome: 'Welcome', all: 'Full diary' },
} as const;

function dateLabel(lang: Lang): string {
  const [y, m, d] = todayLocal().split('-').map(Number);
  const locale = lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN';
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/**
 * Before the call: who is calling, what today looks like, and what is owed, contractor by contractor.
 * Calm on purpose: the mic below is the one loud thing on the screen.
 */
export function Welcome({ session, phone, lang, onSwitch }: { session: SessionData | null; phone: string; lang: Lang; onSay?: (t: string) => void; onSwitch?: (key: string) => void }) {
  const t = T[lang];
  const w = session?.worker;
  const name = w ? (lang === 'en' ? w.name : w.nameDeva ?? devaName(w.name)) : '';
  const late = session && !session.locked ? overdue(session.entries, session.contractors, todayLocal()) : [];
  const lateDays = new Map(late.map((o) => [o.contractorId, o.days]));
  const owing = session?.balances.byContractor.filter((b) => b.balance > 0) ?? [];
  const today = session && !session.locked ? todayEntries(session.entries, todayLocal()) : [];
  const first = today[0];
  const firstWho = first ? session?.contractors.find((c) => c.id === first.contractorId) : undefined;
  const firstText = !first
    ? ''
    : first.kind === 'nowork'
      ? t.noWork
      : `${firstWho ? whoName(firstWho, lang) : ''} · ${first.theka && !first.thekaDone ? `${t.theka}, ` : first.kind === 'work' ? `${formatINR(first.agreed)} ${t.agreed}, ` : ''}${formatINR(first.paid)} ${t.got}`;

  if (!session) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <div className="h-5 w-40 animate-pulse rounded-md bg-surface-2" />
        <div className="h-9 w-56 animate-pulse rounded-md bg-surface-2" />
        <div className="h-48 animate-pulse rounded-xl bg-surface-2" />
      </div>
    );
  }

  if (!w) {
    return (
      <section className="rise flex items-start gap-4 rounded-xl bg-surface p-5 shadow-card">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          <UserPlus size={24} aria-hidden />
        </span>
        <div>
          <h2 className="text-h2">{t.welcome}</h2>
          <p className="mt-1 text-body text-muted">{t.fresh}</p>
          <p className="tabular mt-2 text-caption text-muted">{phone}</p>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Who and when, as plain words */}
      <header className="rise">
        <p className="text-caption font-semibold text-muted">{dateLabel(lang)}</p>
        <h2 className="text-h1 leading-tight">{t.hello(name)}</h2>
      </header>

      {(session.household?.length ?? 0) > 1 && (
        <nav className="rise flex flex-wrap items-center gap-2" aria-label={t.shared}>
          <span className="flex items-center gap-1.5 text-label uppercase text-muted">
            <Users size={14} aria-hidden /> {t.shared}
          </span>
          {session.household.map((m) => {
            const current = m.key === normalizePhone(phone);
            return (
              <button
                key={m.key}
                type="button"
                aria-pressed={current}
                onClick={() => !current && onSwitch?.(m.key)}
                className={`press flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold ${current ? 'bg-text text-bg' : 'bg-surface shadow-card hover:text-primary'}`}
              >
                {lang === 'en' ? m.name : m.nameDeva ?? devaName(m.name)}
                {m.hasPin && <Lock size={14} aria-label="PIN" />}
              </button>
            );
          })}
        </nav>
      )}

      {session.locked ? (
        <p className="rise flex items-center gap-3 rounded-xl bg-surface px-4 py-4 text-body shadow-card">
          <Lock size={20} className="shrink-0 text-muted" aria-hidden /> {t.locked}
        </p>
      ) : (
        <>
          {/* Today, in one line: done (green) or still to do (amber) */}
          <div className={`rise flex items-start gap-2.5 rounded-lg px-4 py-3 ${first ? 'bg-success-soft' : 'bg-accent-soft'}`}>
            {first ? <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <Clock size={20} className="mt-0.5 shrink-0 text-warning" aria-hidden />}
            <p className="min-w-0 text-body leading-snug">
              {first ? (
                <>
                  <span className="font-semibold">{t.today}:</span> {firstText}
                  {today.length > 1 && <span className="text-muted"> · {t.more(today.length - 1)}</span>}
                </>
              ) : (
                <>
                  <span className="font-semibold">{t.notYet}</span>
                  <span className="block text-caption text-muted">{t.notYetSub}</span>
                </>
              )}
            </p>
          </div>

          {/* What is owed: the total, then each contractor (overdue ones flagged in their row) */}
          <section className="rise rise-1 overflow-hidden rounded-xl bg-surface shadow-card" aria-label={t.owed}>
            <div className="px-5 pb-4 pt-5">
              <p className="text-label uppercase text-muted">{t.owed}</p>
              <TapToHear
                lang={lang}
                className="mt-1"
                text={totalLine(lang, session.balances.total, owing.map((b) => ({ c: session.contractors.find((x) => x.id === b.id), amount: b.balance })))}
              >
                <span className="tabular text-[44px] font-extrabold leading-none tracking-tight">{formatINR(Math.max(0, session.balances.total))}</span>
              </TapToHear>
              {owing.length === 0 && <p className="mt-2 text-body text-muted">{t.none}</p>}
            </div>
            {owing.length > 0 && (
              <ul className="border-t border-border">
                {owing.map((b) => {
                  const c = session.contractors.find((x) => x.id === b.id);
                  const days = lateDays.get(b.id);
                  return (
                    <li key={b.id} className="border-b border-border last:border-0">
                      <Link href="/diary" className="flex min-h-16 items-center gap-3 px-5 py-2.5 hover:bg-surface-2">
                        {c && <WhoBadge c={c} contractors={session.contractors} lang={lang} />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-body-lg font-semibold">{c ? whoName(c, lang) : b.name}</span>
                          {days !== undefined ? (
                            <span className="flex items-center gap-1 text-caption font-semibold text-warning">
                              <AlertTriangle size={13} aria-hidden /> {t.lateTitle} · {t.days(days)}
                            </span>
                          ) : (
                            b.site && <span className="block truncate text-caption text-muted">{b.site}</span>
                          )}
                        </span>
                        <span className="tabular text-body-lg font-bold text-owed">{formatINR(b.balance)}</span>
                        <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/** One thing to try saying, right by the mic: tap it to say it, or ask for another. */
export function SayHint({ lang, onSay }: { lang: Lang; onSay: (t: string) => void }) {
  const t = T[lang];
  const list = TRY[lang];
  // Pick after mounting, so the server and the browser render the same first line.
  const [tip, setTip] = useState(0);
  useEffect(() => setTip(Math.floor(Math.random() * list.length)), [list.length]);
  const shown = list[tip % list.length];
  return (
    <div className="flex w-full max-w-full items-center justify-center gap-1">
      <button
        type="button"
        onClick={() => onSay(shown.say)}
        className="press flex min-h-11 min-w-0 items-center gap-2 rounded-full bg-surface px-4 text-caption shadow-card hover:text-primary"
      >
        <Sparkles size={14} className="shrink-0 text-primary" aria-hidden />
        <span className="shrink-0 text-muted">{t.tryShort}</span>
        <span className="truncate font-semibold">{shown.show}</span>
      </button>
      <button
        type="button"
        onClick={() => setTip((i) => i + 1)}
        aria-label={t.another}
        className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-text"
      >
        <RefreshCw size={16} aria-hidden />
      </button>
    </div>
  );
}
