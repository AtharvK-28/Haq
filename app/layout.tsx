import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import { SettingsProvider } from '@/components/shell/SettingsProvider';
import { AppShell } from '@/components/shell/AppShell';
import { OfflineSupport } from '@/components/shell/OfflineSupport';
import { DemoBar } from '@/components/shell/DemoBar';
import { ReminderAgent } from '@/components/shell/ReminderAgent';
import { DEMO_PHONE } from '@/lib/seed';
import type { Lang } from '@/lib/types';

export const metadata: Metadata = {
  title: { default: 'मज़दूरी हिसाब · Mazdoori Hisaab', template: '%s · Mazdoori Hisaab' },
  description: 'A voice-only wage diary for daily-wage workers. Say what happened; it keeps a sealed record you can take to a union.',
  applicationName: 'Mazdoori Hisaab',
  openGraph: {
    title: 'Mazdoori Hisaab · मज़दूरी हिसाब',
    description: 'Speak one sentence a day. Get a voice-confirmed, tamper-evident wage record.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F3EE' },
    { media: '(prefers-color-scheme: dark)', color: '#15120F' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const c = cookies();
  const phone = c.get('mh_phone')?.value;
  const lang = c.get('mh_lang')?.value;
  const initialLang: Lang = lang === 'mr' || lang === 'en' ? lang : 'hi';
  // Easier-reading choices, applied before the first paint.
  const bigText = c.get('mh_text')?.value === 'lg';
  const highContrast = c.get('mh_contrast')?.value === 'high';
  return (
    <html lang={initialLang === 'en' ? 'en' : initialLang} {...(bigText ? { 'data-text': 'lg' } : {})} {...(highContrast ? { 'data-contrast': 'high' } : {})}>
      <head>
        {/* Loaded at runtime so builds work offline; falls back to Noto/system fonts. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Mukta:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-dvh bg-bg text-text">
        <SettingsProvider initialPhone={phone ? decodeURIComponent(phone) : DEMO_PHONE} initialLang={initialLang}>
          <OfflineSupport />
          <DemoBar />
          <ReminderAgent />
          <AppShell>{children}</AppShell>
        </SettingsProvider>
      </body>
    </html>
  );
}
