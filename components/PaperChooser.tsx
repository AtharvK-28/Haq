'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileSignature, FileText, Landmark, Users, X } from 'lucide-react';
import type { Lang } from '@/lib/types';
import { Overlay } from './Overlay';

const T: Record<Lang, { complain: string; see: string; choose: string; close: string; union: [string, string]; office: [string, string]; record: [string, string] }> = {
  hi: {
    complain: 'शिकायत करें',
    see: 'हिसाब देखें',
    choose: 'किसे देना है?',
    close: 'बंद करें',
    union: ['यूनियन को दें', 'शिकायत पत्र: आपके हर दिन के हिसाब के साथ'],
    office: ['लेबर ऑफ़िस ले जाएँ', 'दावा फ़ाइल: बकाया, टूटे वादे, कम मज़दूरी, सबूत'],
    record: ['सिर्फ़ हिसाब', 'हर दिन का काम और भुगतान'],
  },
  mr: {
    complain: 'तक्रार करा',
    see: 'हिशोब पाहा',
    choose: 'कोणाला द्यायचं?',
    close: 'बंद करा',
    union: ['युनियनला द्या', 'तक्रार अर्ज: प्रत्येक दिवसाच्या हिशोबासह'],
    office: ['कामगार कार्यालयात न्या', 'दावा फाइल: थकबाकी, मोडलेली वचनं, कमी मजुरी, पुरावा'],
    record: ['फक्त हिशोब', 'प्रत्येक दिवसाचं काम आणि भरणा'],
  },
  en: {
    complain: 'Make a complaint',
    see: 'See the accounts',
    choose: 'Who is it for?',
    close: 'Close',
    union: ['Give to a union', 'Complaint letter, with every day’s accounts'],
    office: ['Take to the labour office', 'Claim file: dues, broken promises, low pay, proof'],
    record: ['Just the accounts', 'Every day of work and payment'],
  },
};

/** One button per contractor in Papers. With money owed it asks who the paper is for, in pictures. */
export function PaperChooser({ contractorId, owed, lang }: { contractorId: string; owed: number; lang: Lang }) {
  const t = T[lang];
  const [open, setOpen] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  if (owed <= 0) {
    return (
      <Link href={`/record?contractor=${contractorId}`} className="press flex min-h-14 items-center gap-2 rounded-md bg-surface-2 px-4 text-body-lg font-semibold hover:text-primary">
        <FileText size={20} aria-hidden /> {t.see}
        <ArrowRight size={18} className="ml-auto text-muted" aria-hidden />
      </Link>
    );
  }

  const choices: Array<{ href: string; icon: React.ReactNode; tone: string; text: [string, string] }> = [
    { href: `/complaint?contractor=${contractorId}`, icon: <Users size={28} aria-hidden />, tone: 'bg-primary-soft text-primary', text: t.union },
    { href: `/claim?contractor=${contractorId}`, icon: <Landmark size={28} aria-hidden />, tone: 'bg-info-soft text-info', text: t.office },
    { href: `/record?contractor=${contractorId}`, icon: <FileText size={28} aria-hidden />, tone: 'bg-surface-2 text-muted', text: t.record },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press flex min-h-14 w-full items-center gap-2 rounded-md bg-primary px-4 text-body-lg font-semibold text-on-primary hover:bg-primary-hover"
      >
        <FileSignature size={20} aria-hidden /> {t.complain}
        <ArrowRight size={18} className="ml-auto" aria-hidden />
      </button>
      {open && (
        <Overlay>
        <div className="fixed inset-0 z-overlay flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t.choose}
            onClick={(e) => e.stopPropagation()}
            className="rise flex w-full max-w-call flex-col gap-3 rounded-t-xl bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-lift sm:rounded-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-h2">{t.choose}</h2>
              <button ref={close} type="button" onClick={() => setOpen(false)} aria-label={t.close} className="press flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
                <X size={20} aria-hidden />
              </button>
            </div>
            {choices.map((c) => (
              <Link key={c.href} href={c.href} className="press flex items-center gap-4 rounded-xl border border-border p-4 hover:shadow-card">
                <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-xl ${c.tone}`}>{c.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body-lg font-bold">{c.text[0]}</span>
                  <span className="block text-caption text-muted">{c.text[1]}</span>
                </span>
                <ArrowRight size={20} className="text-muted" aria-hidden />
              </Link>
            ))}
          </section>
        </div>
        </Overlay>
      )}
    </>
  );
}
