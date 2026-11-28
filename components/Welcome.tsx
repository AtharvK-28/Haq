'use client';

import { useState } from 'react';
import { TapToHear } from '@/components/TapToHear';
import { totalLine } from '@/lib/speakLines';
import { AlertTriangle, CheckCircle2, Clock, Lock, RefreshCw, Sparkles, UserPlus, Users } from 'lucide-react';
import { todayEntries } from '@/lib/todayLine';
import { WhoBadge } from '@/components/WhoBadge';
import { whoName } from '@/lib/who';
import { displayPhone, normalizePhone } from '@/lib/phone';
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
  hi: { today: 'आज', notYet: 'आज अभी कुछ नहीं लिखा', notYetSub: 'माइक दबाकर आज का काम बोलिए', agreed: 'तय', got: 'मिले', noWork: 'काम नहीं मिला', more: (n: number) => `+${n} और`, another: 'दूसरा', hello: (n: string) => `नमस्ते ${n} जी`, owed: 'कुल बाकी', none: 'अभी कुछ बाकी नहीं', overdue: (d: number) => `${d} दिन से बाकी`, tryTitle: 'आप बोल सकते हैं', locked: 'डायरी पर पिन है। कॉल करके पिन बोलिए।', shared: 'इस फ़ोन पर', fresh: 'नया नंबर। कॉल करें, आपका नाम पूछा जाएगा।' },
  mr: { today: 'आज', notYet: 'आज अजून काही नोंदवलं नाही', notYetSub: 'माइक दाबून आजचं काम सांगा', agreed: 'ठरले', got: 'मिळाले', noWork: 'काम मिळालं नाही', more: (n: number) => `+${n} अजून`, another: 'दुसरं', hello: (n: string) => `नमस्कार ${n} जी`, owed: 'एकूण बाकी', none: 'आत्ता काही बाकी नाही', overdue: (d: number) => `${d} दिवसांपासून बाकी`, tryTitle: 'तुम्ही सांगू शकता', locked: 'डायरीला पिन आहे। कॉल करून पिन सांगा।', shared: 'या फोनवर', fresh: 'नवीन नंबर। कॉल करा, तुमचं नाव विचारलं जाईल।' },
  en: { today: 'Today', notYet: 'Nothing logged yet today', notYetSub: 'Press the mic and say today’s work', agreed: 'agreed', got: 'received', noWork: 'no work', more: (n: number) => `+${n} more`, another: 'Another', hello: (n: string) => `Hello, ${n}`, owed: 'Total owed to you', none: 'Nothing pending right now', overdue: (d: number) => `unpaid for ${d} days`, tryTitle: 'Try saying', locked: 'This diary has a PIN. Start the call and say it.', shared: 'On this phone', fresh: 'New number. Start the call and you’ll be asked your name.' },
} as const;

/** Before the call: who's calling, what's owed, what's overdue, and what you can say. */
export function Welcome({ session, phone, lang, onSay, onSwitch }: { session: SessionData | null; phone: string; lang: Lang; onSay: (t: string) => void; onSwitch?: (key: string) => void }) {
  const t = T[lang];
  const w = session?.worker;
  const name = w ? (lang === 'en' ? w.name : w.nameDeva ?? devaName(w.name)) : '';
  const late = session && !session.locked ? overdue(session.entries, session.contractors, todayLocal()) : [];
  const owing = session?.balances.byContractor.filter((b) => b.balance > 0) ?? [];
  const today = session && !session.locked ? todayEntries(session.entries, todayLocal()) : [];
  const first = today[0];
  const firstWho = first ? session?.contractors.find((c) => c.id === first.contractorId) : undefined;
  const firstText = !first
    ? ''
    : first.kind === 'nowork'
      ? t.noWork
      : `${firstWho ? whoName(firstWho, lang) : ''} · ${first.kind === 'work' ? `${formatINR(first.agreed)} ${t.agreed}, ` : ''}${formatINR(first.paid)} ${t.got}`;
  // One suggestion at a time (a different one each visit), with a button for another.
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TRY[lang].length));
  const shown = TRY[lang][tip % TRY[lang].length];

  return (
    <div className="flex flex-col gap-5">
      <section className="brick-on-primary rise rounded-xl px-5 pb-5 pt-6 text-on-primary shadow-lift md:px-7 md:pb-7 md:pt-8">
        {!session ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <div className="h-8 w-48 animate-pulse rounded-md bg-white/20" />
            <div className="h-12 w-40 animate-pulse rounded-md bg-white/20" />
          </div>
        ) : !w ? (
          <div className="flex items-start gap-3">
            <UserPlus className="mt-1 shrink-0" size={26} aria-hidden />
            <div>
              <p className="text-h2">{lang === 'en' ? 'Welcome' : lang === 'mr' ? 'स्वागत आहे' : 'स्वागत है'}</p>
              <p className="mt-1 text-body opacity-90">{t.fresh}</p>
              <p className="tabular mt-2 text-caption opacity-75">{phone}</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-[1fr_minmax(200px,auto)] sm:items-end">
            <div>
              <p className="text-[26px] font-bold leading-tight tracking-tight">{t.hello(name)}</p>
              {!session.locked && (
                <div className={`mt-3 flex items-start gap-2 rounded-lg px-3 py-2 ${first ? 'bg-black/15' : 'bg-accent text-text'}`}>
                  {first ? <CheckCircle2 size={20} className="mt-0.5 shrink-0" aria-hidden /> : <Clock size={20} className="mt-0.5 shrink-0" aria-hidden />}
                  <span className="text-body font-semibold leading-snug">
                    {first ? (
                      <>
                        {t.today}: {firstText}
                        {today.length > 1 && <span className="font-normal opacity-85"> · {t.more(today.length - 1)}</span>}
                      </>
                    ) : (
                      <>
                        {t.notYet}
                        <span className="block text-caption font-normal">{t.notYetSub}</span>
                      </>
                    )}
                  </span>
                </div>
              )}
              {session.locked ? (
                <p className="mt-4 flex items-center gap-2 rounded-md bg-black/15 px-3 py-2 text-body">
                  <Lock size={18} aria-hidden /> {t.locked}
                </p>
              ) : (
                <>
                  <p className="mt-6 text-label uppercase opacity-80">{t.owed}</p>
                  <TapToHear
                    lang={lang}
                    text={totalLine(lang, session.balances.total, owing.map((b) => ({ c: session.contractors.find((x) => x.id === b.id), amount: b.balance })))}
                  >
                    <span className="tabular text-[52px] font-extrabold leading-[1.02] tracking-tight md:text-[60px]">
                      {session.balances.total > 0 ? formatINR(session.balances.total) : '₹0'}
                    </span>
                  </TapToHear>
                  {owing.length === 0 && <p className="mt-1 text-body opacity-90">{t.none}</p>}
                  {owing.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2 sm:hidden">
                      {owing.map((b) => {
                        const c = session.contractors.find((x) => x.id === b.id);
                        return (
                          <span key={b.id} className="tabular flex items-center gap-2 rounded-full bg-black/15 py-1 pl-1 pr-3 text-caption font-semibold">
                            {c && <WhoBadge c={c} contractors={session.contractors} lang={lang} size="sm" />}
                            {c ? whoName(c, lang) : b.name} {formatINR(b.balance)}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
            {!session.locked && owing.length > 0 && (
              <ul className="hidden flex-col divide-y divide-white/15 rounded-lg bg-black/15 px-4 py-1 backdrop-blur-sm sm:flex">
                {owing.map((b) => {
                  const c = session.contractors.find((x) => x.id === b.id);
                  return (
                  <li key={b.id} className="flex items-center justify-between gap-6 py-2.5">
                    <span className="flex items-center gap-2.5 font-semibold">
                      {c && <WhoBadge c={c} contractors={session.contractors} lang={lang} size="sm" />}
                      <span>
                        {c ? whoName(c, lang) : b.name}
                        {b.site && <span className="block text-caption font-normal opacity-75">{b.site}</span>}
                      </span>
                    </span>
                    <span className="tabular text-body-lg font-bold">{formatINR(b.balance)}</span>
                  </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>

      {(session?.household?.length ?? 0) > 1 && (
        <nav className="rise rise-1 flex flex-wrap items-center gap-2" aria-label={t.shared}>
          <span className="flex items-center gap-1.5 text-label uppercase text-muted">
            <Users size={14} aria-hidden /> {t.shared}
          </span>
          {session?.household.map((m) => {
            const current = m.key === normalizePhone(phone);
            return (
              <button
                key={m.key}
                type="button"
                aria-pressed={current}
                onClick={() => !current && onSwitch?.(m.key)}
                className={`press flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold ${current ? 'bg-primary text-on-primary' : 'bg-surface shadow-card hover:text-primary'}`}
              >
                {lang === 'en' ? m.name : m.nameDeva ?? devaName(m.name)}
                {m.hasPin && <Lock size={14} aria-label="PIN" />}
              </button>
            );
          })}
        </nav>
      )}

      {late.length > 0 && (
        <section className="rise rise-1 flex items-start gap-3 rounded-lg bg-warning-soft px-4 py-3" aria-label="Overdue wages">
          <AlertTriangle className="mt-0.5 shrink-0 text-warning" size={20} aria-hidden />
          <div className="text-body">
            {late.map((o) => {
              const c = session?.contractors.find((x) => x.id === o.contractorId);
              return (
                <p key={o.contractorId}>
                  <span className="font-semibold">{c ? whoName(c, lang) : ''}</span> · <span className="tabular font-semibold text-owed">{formatINR(o.balance)}</span> {t.overdue(o.days)}
                </p>
              );
            })}
          </div>
        </section>
      )}

      {w && !session?.locked && (
        <section className="rise rise-2" aria-label={t.tryTitle}>
          <p className="mb-2 flex items-center gap-1.5 text-label uppercase text-muted">
            <Sparkles size={14} aria-hidden /> {t.tryTitle}
          </p>
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={() => onSay(shown.say)}
              className="press min-w-0 flex-1 rounded-md bg-surface px-4 py-3 text-left text-body shadow-card hover:text-primary"
            >
              {shown.show}
            </button>
            <button
              type="button"
              onClick={() => setTip((i) => i + 1)}
              aria-label={t.another}
              className="press flex w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-md bg-surface-2 text-muted hover:text-text"
            >
              <RefreshCw size={18} aria-hidden />
              <span className="text-[12px] font-semibold">{t.another}</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
