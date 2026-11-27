import type { Metadata } from 'next';
import { HeartHandshake } from 'lucide-react';
import { pageContext, t3 } from '@/lib/store/page';
import { homeNote } from '@/lib/homenote';
import { formatINR } from '@/lib/money';
import { todayIST } from '@/lib/today';
import { EmptyState, LockedState, PageBody, PageHeader } from '@/components/Page';
import { HomeNotePlayer } from '@/components/HomeNotePlayer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Note for home' };

/** "Ghar ke liye hisaab banao": this week's account, as a voice note for the family in the village. */
export default async function HomeNotePage({ searchParams }: { searchParams: { phone?: string; lang?: string } }) {
  const { session: s, lang } = await pageContext(searchParams);
  if (s.locked) return <PageBody><LockedState name={s.worker?.name} /></PageBody>;
  if (!s.worker) {
    return (
      <PageBody>
        <EmptyState icon={<HeartHandshake size={26} aria-hidden />} title={t3(lang, 'अभी कोई हिसाब नहीं', 'अजून हिशोब नाही', 'No account yet')}>
          {t3(lang, 'कॉल करें और काम बोलें।', 'कॉल करा आणि काम सांगा.', 'Start a call and say what work you did.')}
        </EmptyState>
      </PageBody>
    );
  }
  const note = homeNote(s.worker, s.entries, s.contractors, todayIST(), lang);
  const stats: Array<[string, string, string]> = [
    [t3(lang, 'काम के दिन', 'कामाचे दिवस', 'Days worked'), String(note.days), ''],
    [t3(lang, 'कमाए', 'कमावले', 'Earned'), formatINR(note.earned), ''],
    [t3(lang, 'मिले', 'मिळाले', 'Received'), formatINR(note.received), 'text-paid'],
    [t3(lang, 'बाकी', 'बाकी', 'Still owed'), formatINR(note.owed), 'text-owed'],
  ];

  return (
    <PageBody>
      <PageHeader
        deva="घर के लिए"
        roman="Note for home"
        sub={t3(lang, 'इस हफ़्ते का हिसाब, परिवार के लिए आवाज़ में।', 'या आठवड्याचा हिशोब, घरच्यांसाठी आवाजात.', 'This week’s account, as a voice note for your family.')}
      />
      <article className="rise mx-auto flex w-full max-w-[560px] flex-col gap-5 rounded-xl bg-surface p-6 shadow-lift">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-primary">
            <HeartHandshake size={24} aria-hidden />
          </span>
          <p className="text-label uppercase text-muted">{t3(lang, 'पिछले 7 दिन', 'मागचे 7 दिवस', 'Last 7 days')}</p>
        </div>
        <blockquote lang={lang === 'en' ? 'en' : lang} className="rounded-lg bg-bg p-5 text-h2 leading-snug">
          {note.text}
        </blockquote>
        {note.roman && <p className="-mt-2 text-body text-muted">{note.roman}</p>}
        <dl className="tabular grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(([label, value, tone]) => (
            <div key={label} className="rounded-md bg-bg p-3">
              <dt className="text-caption text-muted">{label}</dt>
              <dd className={`text-body-lg font-bold ${tone}`}>{value}</dd>
            </div>
          ))}
        </dl>
        <HomeNotePlayer text={note.text} roman={note.roman} lang={lang} name={s.worker.name} />
        <p className="text-caption text-muted">
          {t3(
            lang,
            'आप ख़ुद भेजते हैं, अपने फ़ोन से। ऐप किसी को कुछ नहीं भेजता, ठेकेदार को कभी नहीं।',
            'तुम्ही स्वतः पाठवता, तुमच्या फोनवरून. अ‍ॅप कोणालाही काहीही पाठवत नाही, ठेकेदाराला कधीच नाही.',
            'You send it yourself, from your phone. The app never sends anything to anyone, and never to the contractor.',
          )}
        </p>
      </article>
    </PageBody>
  );
}
