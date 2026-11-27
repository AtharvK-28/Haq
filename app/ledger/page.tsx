import type { Metadata } from 'next';
import { Landmark } from 'lucide-react';
import { mutateDB } from '@/lib/store/db';
import { pageContext, t3 } from '@/lib/store/page';
import { ensureAnchors } from '@/lib/anchor';
import { todayIST } from '@/lib/today';
import { PageBody, PageHeader } from '@/components/Page';
import { StampButton } from '@/components/StampButton';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Public ledger' };

function day(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/**
 * Public on purpose: one fingerprint per night of every worker's record. It reveals nothing about
 * anyone, but once printed on a union notice board (or stamped on Bitcoin) nobody, including us,
 * can later claim a record was made up after the fact.
 */
export default async function LedgerPage({ searchParams }: { searchParams: { lang?: string } }) {
  const { lang } = await pageContext(searchParams);
  const anchors = await mutateDB((db) => {
    ensureAnchors(db, todayIST(), new Date().toISOString());
    return [...(db.anchors ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  });

  return (
    <PageBody>
      <PageHeader
        deva="सार्वजनिक मुहर"
        roman="Public ledger"
        sub={t3(
          lang,
          'हर रात सभी मज़दूरों के रिकॉर्ड की एक छाप। इसमें किसी का नाम या हिसाब नहीं है, पर इसे छापने के बाद कोई नहीं कह सकता कि रिकॉर्ड बाद में बनाया गया।',
          'दररोज रात्री सर्व मजुरांच्या रेकॉर्डचा एक ठसा. यात कोणाचं नाव किंवा हिशोब नाही, पण तो छापल्यावर रेकॉर्ड नंतर बनवलं असं कोणी म्हणू शकत नाही.',
          'One fingerprint of every worker’s record, each night. It contains no names and no amounts, but once it is printed nobody can claim a record was made up later.',
        )}
      />

      <section className="grid gap-3 rounded-xl bg-surface p-5 text-body shadow-card sm:grid-cols-3">
        {[
          [t3(lang, '1. हर रिकॉर्ड', '1. प्रत्येक रेकॉर्ड', '1. Every record'), t3(lang, 'हर मज़दूर की आखिरी एंट्री का हैश (चेन का सिरा)।', 'प्रत्येक मजुराच्या शेवटच्या नोंदीचा हॅश.', 'The hash of each worker’s latest entry (the head of their chain).')],
          [t3(lang, '2. एक जड़', '2. एक मूळ', '2. One root'), t3(lang, 'सबको मिलाकर एक Merkle root बनता है।', 'सगळे मिळून एक Merkle root.', 'All heads are combined into one Merkle root.')],
          [t3(lang, '3. सबके सामने', '3. सर्वांसमोर', '3. In public'), t3(lang, 'यूनियन के नोटिस बोर्ड पर छापें, या Bitcoin पर मुहर लगाएँ (मुफ़्त)।', 'युनियनच्या फलकावर छापा, किंवा Bitcoin वर शिक्का (मोफत).', 'Print it on the union notice board, or stamp it on Bitcoin (free).')],
        ].map(([h, p]) => (
          <div key={h}>
            <p className="font-semibold">{h}</p>
            <p className="text-muted">{p}</p>
          </div>
        ))}
      </section>

      <ul className="flex flex-col gap-2" aria-label="Anchors">
        {anchors.map((a) => (
          <li key={a.date} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-surface p-4 shadow-card">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
              <Landmark size={20} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{day(a.date)}</p>
              <p className="truncate font-mono text-caption text-muted" title={a.root}>
                root {a.root}
              </p>
            </div>
            <span className="tabular text-caption text-muted">
              {a.count} {t3(lang, 'रिकॉर्ड', 'रेकॉर्ड', 'records')}
            </span>
            <a href={`/api/anchors/${a.date}`} className="press flex min-h-11 items-center rounded-full px-3 text-caption font-semibold text-primary hover:bg-surface-2">
              {t3(lang, 'छापने के लिए', 'छापण्यासाठी', 'Printable')}
            </a>
            <StampButton date={a.date} stamped={!!a.ots} />
          </li>
        ))}
      </ul>
      <p className="text-caption text-muted">
        {t3(
          lang,
          'Bitcoin मुहर OpenTimestamps से लगती है: सर्वर से सिर्फ़ एक हैश जाता है। प्रमाण कुछ घंटों में पक्का होता है (ots upgrade / ots verify)।',
          'Bitcoin शिक्का OpenTimestamps ने लागतो: सर्व्हरवरून फक्त एक हॅश जातो. पुरावा काही तासांत पक्का होतो (ots upgrade / ots verify).',
          'Bitcoin stamps use OpenTimestamps: only a hash leaves the server. The proof completes within a few hours (ots upgrade / ots verify).',
        )}
      </p>
    </PageBody>
  );
}
