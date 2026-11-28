import { PiggyBank } from 'lucide-react';
import { formatINR } from '@/lib/money';
import { FESTIVAL_NAME } from '@/lib/festivals';
import type { GoalProgress } from '@/lib/savings';
import type { Lang } from '@/lib/types';

function t(lang: Lang, hi: string, mr: string, en: string): string {
  return lang === 'mr' ? mr : lang === 'en' ? en : hi;
}

/** The gullak beside the brick wall: what is put aside, and how far to the goal. Private to the worker. */
export function GoalCard({ progress, saved, lang }: { progress?: GoalProgress; saved: number; lang: Lang }) {
  if (!progress && saved <= 0) return null;
  const fest = progress?.goal.label ? FESTIVAL_NAME[progress.goal.label]?.[lang] : undefined;
  const festName = fest ? (lang === 'en' ? fest.roman : fest.deva) : '';
  const title = fest
    ? t(lang, `${festName} के लिए गुल्लक`, `${festName}साठी बचत`, `Savings for ${festName}`)
    : t(lang, 'गुल्लक', 'बचत', 'Savings');
  const pct = progress ? Math.min(100, Math.round((progress.saved / progress.goal.amount) * 100)) : 0;

  return (
    <section aria-label={title} className="rise rise-2 flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-success-soft text-success">
          <PiggyBank size={22} strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-body-lg font-semibold">{title}</h2>
          <p className="tabular text-caption text-muted">
            {progress
              ? `${formatINR(progress.saved)} / ${formatINR(progress.goal.amount)}`
              : t(lang, `${formatINR(saved)} जमा`, `${formatINR(saved)} जमा`, `${formatINR(saved)} saved`)}
          </p>
        </div>
        {progress && <span className="tabular text-h2 font-extrabold text-success">{pct}%</span>}
      </div>
      {progress && (
        <>
          <div className="h-3 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={title}>
            <div className="h-full rounded-full bg-success transition-[width] duration-500 ease-std" style={{ width: `${pct}%` }} />
          </div>
          <p className="tabular text-body text-muted">
            {progress.reached
              ? t(lang, 'लक्ष्य पूरा ✓', 'लक्ष्य पूर्ण ✓', 'Goal reached ✓')
              : [
                  t(lang, `${formatINR(progress.left)} और`, `अजून ${formatINR(progress.left)}`, `${formatINR(progress.left)} to go`),
                  progress.daysLeft !== undefined ? t(lang, `${progress.daysLeft} दिन बाकी`, `${progress.daysLeft} दिवस बाकी`, `${progress.daysLeft} days left`) : '',
                  progress.perDay ? t(lang, `रोज़ करीब ${formatINR(progress.perDay)}`, `रोज सुमारे ${formatINR(progress.perDay)}`, `about ${formatINR(progress.perDay)} a day`) : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
          </p>
        </>
      )}
      <p className="text-caption text-muted">
        {t(lang, 'बोलिए: “आज 200 बचाए”। यह सिर्फ़ आपके लिए है, किसी कागज़ पर नहीं जाता।', 'सांगा: “आज 200 वाचवले”. हे फक्त तुमच्यासाठी आहे, कोणत्याही कागदावर जात नाही.', 'Say: “saved 200 today”. This is just for you; it never goes on any paper.')}
      </p>
    </section>
  );
}
