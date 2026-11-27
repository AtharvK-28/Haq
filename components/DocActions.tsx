'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Check, Printer, Share2 } from 'lucide-react';
import type { Lang } from '@/lib/types';

const LANG_LABEL: Record<Lang, string> = { hi: 'हिंदी', mr: 'मराठी', en: 'English' };

/**
 * Toolbar above a printable document: back, document language, share, print.
 * Sharing is always worker-initiated (share sheet or WhatsApp) and never goes to the contractor.
 */
export function DocActions({
  backHref,
  backLabel,
  shareTitle,
  shareText,
  langs,
}: {
  backHref: string;
  backLabel: string;
  shareTitle: string;
  shareText: string;
  langs?: Array<{ id: Lang; href: string; active: boolean }>;
}) {
  const [shared, setShared] = useState(false);

  const share = async () => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ title: shareTitle, text: shareText });
        setShared(true);
        return;
      } catch (err) {
        if ((err as DOMException).name === 'AbortError') return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener');
    setShared(true);
  };

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-3">
      <Link href={backHref} className="press flex min-h-12 items-center gap-1.5 rounded-full px-3 font-semibold text-muted hover:bg-surface-2 hover:text-text">
        <ArrowLeft size={18} aria-hidden /> {backLabel}
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        {langs && (
          <div role="group" aria-label="Document language" className="flex rounded-full bg-surface-2 p-1">
            {langs.map((l) => (
              <Link
                key={l.id}
                href={l.href}
                aria-current={l.active ? 'true' : undefined}
                className={`press flex min-h-10 items-center rounded-full px-3 text-caption font-semibold ${l.active ? 'bg-surface text-primary shadow-card' : 'text-muted hover:text-text'}`}
              >
                {LANG_LABEL[l.id]}
              </Link>
            ))}
          </div>
        )}
        <button type="button" onClick={() => void share()} className="press flex min-h-12 items-center gap-2 rounded-full bg-success-soft px-4 font-semibold text-success hover:brightness-95">
          {shared ? <Check size={18} aria-hidden /> : <Share2 size={18} aria-hidden />} <span lang="hi">भेजिए</span>
          <span className="text-caption font-normal">· Share</span>
        </button>
        <button type="button" onClick={() => window.print()} className="press flex min-h-12 items-center gap-2 rounded-full bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover">
          <Printer size={18} aria-hidden /> <span lang="hi">प्रिंट</span>
          <span className="text-caption font-normal">· Print / PDF</span>
        </button>
      </div>
    </div>
  );
}
