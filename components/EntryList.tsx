'use client';

import { useEffect, useRef, useState } from 'react';
import { Ban, Bandage, BadgeCheck, Banknote, CalendarClock, CalendarX, Gavel, HandCoins, Handshake, HardHat, PiggyBank, Scissors, Undo2, Users, Volume2, X } from 'lucide-react';
import { WhoBadge } from './WhoBadge';
import { PhotoButton } from './PhotoButton';
import { AudioButton } from './SpeakButton';
import { hear } from './TapToHear';
import { Overlay } from './Overlay';
import type { Bilingual } from '@/lib/dialog/replies';
import type { Contractor, Entry, Lang } from '@/lib/types';

/** One entry, prepared on the server (labels, the amount chip, what to say aloud). */
export interface EntryRow {
  id: string;
  kind: Entry['kind'];
  advance?: boolean;
  /** The contractor, for the badge (none for "no work" and savings). */
  who?: Pick<Contractor, 'id' | 'name' | 'aliases'>;
  title: string;
  sub: string;
  chip?: { text: string; tone: 'owed' | 'paid' | 'muted' | 'warning' | 'danger' };
  undone: boolean;
  corroborated: number;
  witnesses: string[];
  speech: Bilingual;
  /** The worker's own words, as recognised. */
  words: string;
  details: Array<[string, string]>;
  photos: string[];
  audioUrl?: string;
  canPhoto: boolean;
}

const ICON: Partial<Record<Entry['kind'], typeof HardHat>> = {
  work: HardHat,
  payment: Banknote,
  promise: CalendarClock,
  broken: CalendarX,
  deduction: Scissors,
  incident: Bandage,
  nowork: Ban,
  agreement: Handshake,
  complaint: Gavel,
  goal: PiggyBank,
  saving: PiggyBank,
};

const CHIP = {
  owed: 'bg-danger-soft text-owed',
  paid: 'bg-success-soft text-paid',
  muted: 'bg-surface-2 text-muted',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};

const T: Record<Lang, { listen: string; words: string; proof: string; coworkers: (n: number) => string; witness: string; fix: string; close: string; own: string }> = {
  hi: { listen: 'सुनिए', words: 'आपने कहा', proof: 'सबूत', coworkers: (n) => `${n} साथियों ने भी यही दिन लिखा`, witness: 'गवाह', fix: 'गलत है? कॉल में बोलिए: “हटाओ”, या “650 नहीं 600 था”।', close: 'बंद करें', own: 'अपनी आवाज़' },
  mr: { listen: 'ऐका', words: 'तुम्ही म्हणालात', proof: 'पुरावा', coworkers: (n) => `${n} सहकाऱ्यांनीही हाच दिवस नोंदवला`, witness: 'साक्षीदार', fix: 'चूक आहे? कॉलमध्ये सांगा: “काढून टाका”, किंवा “650 नाही 600 होते”.', close: 'बंद करा', own: 'तुमचा आवाज' },
  en: { listen: 'Listen', words: 'You said', proof: 'Proof', coworkers: (n) => `${n} co-workers logged the same day`, witness: 'Witness', fix: 'Wrong? On a call, say “remove it”, or “not 650, 600”.', close: 'Close', own: 'Your voice' },
};

/** The diary's days: compact rows; tap one for everything about it. */
export function EntryList({ groups, contractors, lang }: { groups: Array<{ label: string; rows: EntryRow[] }>; contractors: Array<Pick<Contractor, 'id'>>; lang: Lang }) {
  const [open, setOpen] = useState<EntryRow | null>(null);
  return (
    <>
      {groups.map((g) => (
        <div key={g.label}>
          <h3 className="mb-2 text-label uppercase text-muted">{g.label}</h3>
          <ul className="flex flex-col gap-2">
            {g.rows.map((r) => {
              const Icon = r.undone ? Undo2 : r.kind === 'payment' && r.advance ? HandCoins : ICON[r.kind] ?? HardHat;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => setOpen(r)}
                    className={`press flex w-full items-center gap-3 rounded-lg bg-surface p-3 text-left shadow-card ${r.undone ? 'opacity-60' : ''}`}
                  >
                    {r.who && !r.undone ? (
                      <WhoBadge c={r.who} contractors={contractors} lang={lang} />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-surface-2 text-muted">
                        <Icon size={20} strokeWidth={1.75} aria-hidden />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{r.title}</span>
                      <span className={`tabular block truncate text-caption text-muted ${r.undone ? 'line-through' : ''}`}>
                        {r.sub}
                        {r.corroborated > 0 && !r.undone && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 text-info">
                            <Users size={12} aria-hidden /> {r.corroborated}
                          </span>
                        )}
                        {r.witnesses.length > 0 && !r.undone && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 text-success">
                            <BadgeCheck size={12} aria-hidden /> {r.witnesses.length}
                          </span>
                        )}
                      </span>
                    </span>
                    {r.chip && <span className={`tabular shrink-0 rounded-full px-3 py-1 text-body font-bold ${CHIP[r.chip.tone]}`}>{r.chip.text}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {open && (
        <Overlay>
          <EntrySheet row={open} lang={lang} contractors={contractors} onClose={() => setOpen(null)} />
        </Overlay>
      )}
    </>
  );
}

function EntrySheet({ row: r, lang, contractors, onClose }: { row: EntryRow; lang: Lang; contractors: Array<Pick<Contractor, 'id'>>; onClose: () => void }) {
  const t = T[lang];
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-overlay flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={r.title}
        onClick={(e) => e.stopPropagation()}
        className="rise flex max-h-[88dvh] w-full max-w-call flex-col gap-4 overflow-y-auto rounded-t-xl bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-lift sm:rounded-xl"
      >
        <div className="flex items-start gap-3">
          {r.who && <WhoBadge c={r.who} contractors={contractors} lang={lang} size="lg" />}
          <div className="min-w-0 flex-1">
            <h2 className="text-h2">{r.title}</h2>
            <p className="text-body text-muted">{r.sub}</p>
          </div>
          <button ref={close} type="button" onClick={onClose} aria-label={t.close} className="press flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-2">
            <X size={20} aria-hidden />
          </button>
        </div>

        {r.chip && <p className={`tabular self-start rounded-full px-4 py-1.5 text-h2 font-extrabold ${CHIP[r.chip.tone]}`}>{r.chip.text}</p>}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => hear(r.speech, lang)}
            className="press flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover"
          >
            <Volume2 size={20} aria-hidden /> {t.listen}
          </button>
          {r.audioUrl && !r.undone && (
            <span className="flex items-center gap-2 text-body text-muted">
              <AudioButton url={r.audioUrl} /> {t.own}
            </span>
          )}
        </div>

        {r.details.length > 0 && (
          <dl className="tabular grid grid-cols-2 gap-2">
            {r.details.map(([k, v]) => (
              <div key={k} className="rounded-md bg-bg px-3 py-2">
                <dt className="text-caption text-muted">{k}</dt>
                <dd className="text-body-lg font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {r.words && (
          <figure className="rounded-md border-l-4 border-primary bg-bg px-4 py-3">
            <figcaption className="text-caption text-muted">{t.words}</figcaption>
            <blockquote className="text-body-lg">“{r.words}”</blockquote>
          </figure>
        )}

        {(r.corroborated > 0 || r.witnesses.length > 0) && (
          <ul className="flex flex-col gap-1 text-body">
            {r.corroborated > 0 && (
              <li className="flex items-center gap-2 text-info">
                <Users size={18} aria-hidden /> {t.coworkers(r.corroborated)}
              </li>
            )}
            {r.witnesses.map((n) => (
              <li key={n} className="flex items-center gap-2 text-success">
                <BadgeCheck size={18} aria-hidden /> {t.witness}: {n}
              </li>
            ))}
          </ul>
        )}

        {(r.photos.length > 0 || r.canPhoto) && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-label uppercase text-muted">{t.proof}</span>
            {r.photos.map((h) => (
              <a key={h} href={`/api/photo/${h}`} target="_blank" rel="noopener" title={`SHA-256 ${h.slice(0, 12)}…`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photo/${h}`} alt={t.proof} className="h-16 w-16 rounded-md object-cover" />
              </a>
            ))}
            {r.canPhoto && <PhotoButton entryId={r.id} />}
          </div>
        )}

        <p className="text-caption text-muted">{t.fix}</p>
      </section>
    </div>
  );
}
