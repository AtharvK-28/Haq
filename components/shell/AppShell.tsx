'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, FileText, Mic, Phone, Settings2 } from 'lucide-react';
import { Wordmark } from '../Logo';
import { LangSwitch } from '../LangSwitch';
import { useSettings } from './SettingsProvider';

export const NAV = [
  { href: '/', icon: Mic, deva: 'कॉल', mr: 'कॉल', roman: 'Call' },
  { href: '/diary', icon: BookOpen, deva: 'डायरी', mr: 'डायरी', roman: 'Diary' },
  { href: '/papers', icon: FileText, deva: 'कागज़', mr: 'कागद', roman: 'Papers' },
  { href: '/settings', icon: Settings2, deva: 'सेटिंग', mr: 'सेटिंग', roman: 'Settings' },
] as const;

function isActive(path: string, href: string): boolean {
  if (href === '/') return path === '/';
  if (href === '/papers') return ['/papers', '/record', '/complaint', '/claim', '/statement', '/verify', '/poster', '/ledger'].some((p) => path.startsWith(p));
  return path.startsWith(href);
}

/**
 * App frame. Mobile: top bar + bottom tab bar (thumb zone). Desktop: labelled sidebar.
 * Hidden when printing, so records and letters print clean.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { phone, lang } = useSettings();
  const main = (n: (typeof NAV)[number]) => (lang === 'en' ? n.roman : lang === 'mr' ? n.mr : n.deva);

  return (
    <div className="grain relative min-h-dvh lg:flex">
      <a href="#main" className="sr-only z-overlay rounded-md bg-surface px-4 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col border-r border-border/70 bg-surface/60 px-3 py-6 lg:flex">
        <Link href="/" className="px-2">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
          {NAV.map((n) => {
            const on = isActive(path, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? 'page' : undefined}
                className={`press flex min-h-11 items-center gap-3 rounded-md px-3 font-semibold ${
                  on ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-text'
                }`}
              >
                <n.icon size={20} strokeWidth={1.75} aria-hidden />
                <span lang={lang} className="text-body">
                  {main(n)}
                </span>
                {lang !== 'en' && (
                  <span lang="en" className="text-caption font-normal opacity-80">
                    {n.roman}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-3 px-1">
          <LangSwitch size="sm" />
          <Link href="/settings" className="tabular text-caption text-muted hover:text-text">
            <span className="inline-flex items-center gap-1.5"><Phone size={14} aria-hidden /> {phone}</span>
          </Link>
          <Link href="/union" className="text-caption font-semibold text-muted underline-offset-4 hover:text-text hover:underline">
            For unions · यूनियन कंसोल
          </Link>
          <Link href="/demo" className="flex items-center gap-1.5 text-caption font-semibold text-primary underline-offset-4 hover:underline">
            ✦ Demo tour · डेमो टूर
          </Link>
          <Link href="/phone" className="text-caption text-muted underline-offset-4 hover:text-text hover:underline">
            Keypad phone · साधारण फ़ोन
          </Link>
          <Link href="/verify" className="text-caption text-muted underline-offset-4 hover:text-text hover:underline">
            Verify a record · रिकॉर्ड की जाँच
          </Link>
          <Link href="/ledger" className="text-caption text-muted underline-offset-4 hover:text-text hover:underline">
            Public ledger · सार्वजनिक मुहर
          </Link>
          <Link href="/about" className="text-caption text-muted underline-offset-4 hover:text-text hover:underline">
            About · How it works
          </Link>
        </div>
      </aside>

      <div className="relative z-[1] flex min-h-dvh min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="no-print sticky top-0 z-nav flex h-16 items-center justify-between gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur lg:hidden">
          <Link href="/" aria-label="Mazdoori Hisaab home">
            <Wordmark compact />
          </Link>
          <LangSwitch size="sm" />
        </header>

        <main id="main" className="flex min-w-0 flex-1 flex-col pb-[84px] lg:pb-0">
          {children}
        </main>

        {/* Mobile bottom tab bar */}
        <nav aria-label="Main" className="no-print pb-safe fixed inset-x-0 bottom-0 z-nav border-t border-border bg-surface/95 backdrop-blur lg:hidden">
          {/* Four things a worker does; checking a record (for officers) lives in Papers and the QR codes. */}
          <ul className="mx-auto grid max-w-call grid-cols-4">
            {NAV.map((n) => {
              const on = isActive(path, n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={on ? 'page' : undefined}
                    className={`press flex min-h-[60px] flex-col items-center justify-center gap-0.5 ${on ? 'text-primary' : 'text-muted'}`}
                  >
                    <span className={`flex h-7 w-12 items-center justify-center rounded-full ${on ? 'bg-primary-soft' : ''}`}>
                      <n.icon size={20} strokeWidth={on ? 2.25 : 1.75} aria-hidden />
                    </span>
                    <span lang={lang} className="text-[13px] font-semibold leading-tight">
                      {main(n)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
