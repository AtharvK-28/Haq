import { formatINR } from '@/lib/money';
import type { Lang } from '@/lib/types';

export interface Brick {
  date: string;
  /** Still unpaid for that day (₹); 0 when fully paid. */
  unpaid: number;
}

const PER_ROW = 10;
const TARGET = 90;

function t(lang: Lang, hi: string, mr: string, en: string): string {
  return lang === 'mr' ? mr : lang === 'en' ? en : hi;
}

function day(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`;
}

/**
 * Every day of work in the last 12 months is a brick, laid oldest first from the bottom in a running
 * bond. Unpaid days glow red until they are paid. The dotted line at 90 is the welfare-board target.
 */
export function BrickWall({ bricks, lang }: { bricks: Brick[]; lang: Lang }) {
  const rows = Math.max(Math.ceil(bricks.length / PER_ROW), TARGET / PER_ROW + 1);
  const unpaid = bricks.filter((b) => b.unpaid > 0);
  const owed = unpaid.reduce((s, b) => s + b.unpaid, 0);
  const left = Math.max(0, TARGET - bricks.length);
  const label = t(
    lang,
    `${bricks.length} दिन का काम, ${unpaid.length} दिन का पैसा बाकी`,
    `${bricks.length} दिवस काम, ${unpaid.length} दिवसांचे पैसे बाकी`,
    `${bricks.length} days of work, ${unpaid.length} days still unpaid`,
  );

  return (
    <section aria-label={label} className="rise rise-2 flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-h2">
            <span lang="hi">{t(lang, 'मेहनत की दीवार', 'कष्टाची भिंत', 'Your wall')}</span>
            {lang !== 'en' && <span className="text-body font-medium text-muted"> · Your wall</span>}
          </h2>
          <p className="text-caption text-muted">{t(lang, 'हर दिन का काम एक ईंट। पिछले 12 महीने।', 'प्रत्येक दिवसाचं काम एक वीट. मागचे 12 महिने.', 'Every day of work is a brick. Last 12 months.')}</p>
        </div>
        <p className="tabular text-left text-body sm:text-right">
          <span className="text-h2 font-extrabold">{bricks.length}</span> <span className="text-muted">{t(lang, 'ईंटें', 'विटा', 'bricks')}</span>
          {unpaid.length > 0 && (
            <span className="block text-caption font-semibold text-owed">
              {unpaid.length} {t(lang, 'लाल ईंटें', 'लाल विटा', 'red')} · {formatINR(owed)} {t(lang, 'बाकी', 'बाकी', 'unpaid')}
            </span>
          )}
        </p>
      </div>

      <div className="brick-wall relative" style={{ ['--rows' as string]: rows }} aria-hidden>
        {/* The welfare-board line: 90 bricks = 9 courses. */}
        <div className="brick-target" style={{ ['--course' as string]: TARGET / PER_ROW }}>
          <span>
            90<em>{t(lang, ' दिन · वेलफ़ेयर बोर्ड', ' दिवस · कल्याण मंडळ', ' days · welfare board')}</em>
          </span>
        </div>
        {bricks.map((b, i) => {
          const course = Math.floor(i / PER_ROW);
          const pos = i % PER_ROW;
          return (
            <span
              key={b.date}
              title={`${day(b.date)} · ${b.unpaid > 0 ? `${formatINR(b.unpaid)} ${t(lang, 'बाकी', 'बाकी', 'unpaid')}` : t(lang, 'पूरा मिला', 'पूर्ण मिळाले', 'paid')}`}
              className={`brick ${b.unpaid > 0 ? 'brick-unpaid' : ''} ${pos % 3 === 1 ? 'brick-b' : pos % 3 === 2 ? 'brick-c' : ''}`}
              style={{
                gridRow: `${rows - course} / span 1`,
                gridColumn: `${(course % 2) + 1 + pos * 2} / span 2`,
                animationDelay: `${Math.min(i * 12, 1400)}ms`,
              }}
            />
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-caption text-muted">
        <span className="flex items-center gap-1.5">
          <span className="brick inline-block h-3 w-6" aria-hidden /> {t(lang, 'पैसा मिला', 'पैसे मिळाले', 'Paid')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="brick brick-unpaid inline-block h-3 w-6" aria-hidden /> {t(lang, 'पैसा बाकी', 'पैसे बाकी', 'Unpaid')}
        </span>
        <span className="ml-auto font-semibold">
          {left > 0
            ? t(lang, `90 तक ${left} ईंटें और`, `90 पर्यंत अजून ${left} विटा`, `${left} more bricks to 90`)
            : t(lang, '90 की दीवार पूरी ✓', '90 ची भिंत पूर्ण ✓', 'The 90-brick wall is built ✓')}
        </span>
      </div>
    </section>
  );
}
