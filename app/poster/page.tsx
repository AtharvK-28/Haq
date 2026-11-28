import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { PhoneCall, Send, Smartphone } from 'lucide-react';
import { PageBody } from '@/components/Page';
import { DocActions } from '@/components/DocActions';
import { QrCode } from '@/components/QrCode';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Naka poster' };

const BOT = /^[A-Za-z0-9_]{5,32}$/;

/** Only digits, spaces, + and - (it is printed, never dialled by the app). */
function phoneText(v: string | undefined): string | undefined {
  const t = v?.trim();
  return t && /^[+0-9][0-9 -]{5,18}$/.test(t) ? t : undefined;
}

/**
 * The naka poster: one A4 page a union prints and pins up where workers gather in the morning.
 * Three ways in (the app, the Telegram bot, a phone call), the promise, and blanks to fill by hand.
 * ?bot=name and ?call=number override TELEGRAM_BOT_USERNAME and IVR_PHONE_NUMBER for a printout.
 */
export default function PosterPage({ searchParams }: { searchParams: { bot?: string; call?: string } }) {
  const h = headers();
  const app = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host') ?? 'localhost:3000'}`;
  const botName = [searchParams.bot, process.env.TELEGRAM_BOT_USERNAME].map((b) => b?.replace(/^@/, '')).find((b) => b && BOT.test(b));
  const call = phoneText(searchParams.call) ?? phoneText(process.env.IVR_PHONE_NUMBER);

  const ways: Array<{ icon: React.ReactNode; hi: string; mr: string; en: string; qr?: string; foot: React.ReactNode }> = [
    { icon: <Smartphone size={22} aria-hidden />, hi: 'फ़ोन में खोलिए', mr: 'फोनवर उघडा', en: 'Open on a smartphone', qr: app, foot: <span className="break-all">{app.replace(/^https?:\/\//, '')}</span> },
    ...(botName
      ? [{ icon: <Send size={22} aria-hidden />, hi: 'टेलीग्राम पर लिखिए', mr: 'टेलिग्रामवर लिहा', en: 'Message on Telegram', qr: `https://t.me/${botName}`, foot: <span>@{botName}</span> }]
      : []),
    {
      icon: <PhoneCall size={22} aria-hidden />,
      hi: 'किसी भी फ़ोन से कॉल कीजिए',
      mr: 'कोणत्याही फोनवरून कॉल करा',
      en: 'Call from any phone',
      foot: call ? (
        <span className="tabular text-h2 font-extrabold">{call}</span>
      ) : (
        <span className="flex flex-col gap-1">
          <span className="block h-10 border-b-2 border-dashed border-ink-muted" aria-hidden />
          <span className="text-caption text-ink-muted">यूनियन यहाँ नंबर लिखे · Union: write the number here</span>
        </span>
      ),
    },
  ];

  return (
    <PageBody width="page">
      <DocActions
        backHref="/papers"
        backLabel="कागज़ · Papers"
        shareTitle="बोलकर हिसाब रखिए"
        shareText={`बोलकर हिसाब रखिए · बोलून हिशोब ठेवा\n${app}${botName ? `\nTelegram: https://t.me/${botName}` : ''}`}
      />

      <article
        lang="hi"
        className="poster rise mx-auto flex w-full max-w-[794px] flex-col gap-7 rounded-sm bg-paper px-8 py-9 text-ink shadow-lift print:max-w-none print:gap-6 print:px-0 print:py-0 print:shadow-none"
      >
        <header className="brick-motif rounded-md border border-paper-line px-6 py-7 text-center">
          <p className="text-label uppercase tracking-widest text-ink-muted">मज़दूरी हिसाब · मजुरी हिशोब · Haq</p>
          <h1 className="mt-2 text-[60px] font-extrabold leading-[1.05] tracking-tight">बोलकर हिसाब रखिए</h1>
          <p lang="mr" className="mt-1 text-[30px] font-bold leading-tight">बोलून हिशोब ठेवा</p>
          <p lang="en" className="mt-2 text-body-lg text-ink-muted">Keep your wage accounts by speaking. No reading or writing needed.</p>
        </header>

        <ol className="grid gap-4 sm:grid-cols-3 print:grid-cols-3">
          {[
            ['आज का काम बोलिए', 'आजचं काम सांगा', '“आज रमेश की साइट पे काम किया, 650 तय, 200 मिले”'],
            ['“हाँ” बोलने पर ही लिखा जाता है', '“हो” म्हटल्यावरच नोंद होते', 'हर दिन सील होता है: बाद में कोई बदल नहीं सकता'],
            ['बाकी पैसा, एक बोल पर', 'बाकी पैसे, एका वाक्यात', '“रमेश का कितना बाकी है?” · “शिकायत बनाओ” · लेबर ऑफ़िस की फ़ाइल'],
          ].map(([hi, mr, ex], i) => (
            <li key={hi} className="flex flex-col gap-1.5 rounded-md border-2 border-paper-line p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-h2 font-extrabold text-on-primary">{i + 1}</span>
              <span className="text-body-lg font-bold leading-snug">{hi}</span>
              <span lang="mr" className="text-body font-semibold text-ink-muted">{mr}</span>
              <span className="text-caption text-ink-muted">{ex}</span>
            </li>
          ))}
        </ol>

        <section aria-label="तीन रास्ते · Three ways in" className={`grid gap-4 ${ways.length === 3 ? 'sm:grid-cols-3 print:grid-cols-3' : 'sm:grid-cols-2 print:grid-cols-2'}`}>
          {ways.map((w) => (
            <div key={w.en} className="flex flex-col items-center gap-3 rounded-md border-2 border-ink p-4 text-center">
              <span className="flex items-center gap-2 text-body-lg font-bold">
                {w.icon} {w.hi}
              </span>
              <span lang="mr" className="-mt-2 text-body text-ink-muted">
                {w.mr} · <span lang="en">{w.en}</span>
              </span>
              {w.qr ? <QrCode value={w.qr} size={150} /> : <span className="flex h-[150px] w-full items-center justify-center text-[56px]" aria-hidden>☎</span>}
              <span className="w-full text-body font-semibold">{w.foot}</span>
            </div>
          ))}
        </section>

        <ul className="grid gap-2 rounded-md bg-surface-2 p-5 text-body-lg font-semibold print:bg-paper print:border print:border-paper-line">
          <li>✓ ठेकेदार को कभी कुछ नहीं भेजा जाता · <span lang="mr">ठेकेदाराला काहीही पाठवले जात नाही</span></li>
          <li>✓ आपका हिसाब सिर्फ़ आपका, पिन से बंद · <span lang="mr">तुमचा हिशोब फक्त तुमचा, पिनने बंद</span></li>
          <li>✓ मुफ़्त · हिंदी, मराठी, English · <span lang="mr">मोफत</span></li>
        </ul>

        <footer className="grid gap-5 sm:grid-cols-2 print:grid-cols-2">
          {[
            ['यूनियन / संस्था', 'Union / organisation'],
            ['मदद के लिए मिलें (जगह, समय)', 'Help desk (place, time)'],
          ].map(([hi, en]) => (
            <div key={en}>
              <span className="block h-10 border-b-2 border-dashed border-ink-muted" aria-hidden />
              <span className="mt-1 block text-caption text-ink-muted">
                {hi} · <span lang="en">{en}</span>
              </span>
            </div>
          ))}
        </footer>
      </article>

      {!botName && (
        <p className="no-print mx-auto max-w-[794px] text-caption text-muted">
          Telegram QR appears when <code>TELEGRAM_BOT_USERNAME</code> is set (or add <code>?bot=your_bot</code> to this page). A call number can be set with <code>IVR_PHONE_NUMBER</code> or <code>?call=</code>; otherwise there is a blank to write it in.
        </p>
      )}
    </PageBody>
  );
}
