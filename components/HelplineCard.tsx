import Link from 'next/link';
import { ListChecks, PhoneCall } from 'lucide-react';
import { HELPLINE, helplineSay, helplineText } from '@/lib/helpline';
import { TapToHear } from './TapToHear';
import type { Lang } from '@/lib/types';

/**
 * Who can actually get the money back: India Labourline, a free call. The worker taps to call;
 * the app never calls or messages anyone for them. Not printed (`no-print`): it is for the worker.
 */
export function HelplineCard({ lang, className = '', scriptHref }: { lang: Lang; className?: string; /** The claim file, whose top says what to say on the call. */ scriptHref?: string }) {
  const t = helplineText(lang);
  return (
    <section aria-label={t.title} className={`no-print flex flex-col gap-3 rounded-xl border-2 border-info bg-surface p-5 shadow-card ${className}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-info text-on-primary" aria-hidden>
          <PhoneCall size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-label uppercase text-muted">{t.title}</p>
          <TapToHear text={helplineSay(lang)} lang={lang} className="mt-0.5">
            <span>
              <span className="block text-h2">{t.name}</span>
              <span className="tabular block text-body-lg font-bold">{HELPLINE.number}</span>
            </span>
          </TapToHear>
        </div>
      </div>
      <p className="text-body text-muted">{t.what}</p>
      {scriptHref && (
        <Link href={scriptHref} className="press flex min-h-12 items-center gap-2 self-start rounded-full bg-info-soft px-4 font-semibold text-info">
          <ListChecks size={18} aria-hidden /> {lang === 'en' ? 'What to say on the call' : lang === 'mr' ? 'फोनवर काय सांगायचं' : 'फ़ोन पर क्या बोलें'}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-caption text-muted">{t.hours}</span>
        <a href={HELPLINE.tel} className="press flex min-h-12 items-center gap-2 rounded-full bg-info px-5 font-bold text-on-primary">
          <PhoneCall size={18} aria-hidden /> {t.call} {HELPLINE.number}
        </a>
      </div>
    </section>
  );
}
