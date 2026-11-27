import { formatINR } from '@/lib/money';
import { nameKey } from '@/lib/parser/fuzzy';
import type { Hotspot } from '@/lib/hotspots';

/**
 * Schematic positions along Mumbai's Western line, north (0) to south (1). Not a geographic map:
 * no tiles, no location data, just the nakas members name, so it works offline and leaks nothing.
 */
const LINE: Record<string, number> = {
  dahisar: 0, borivali: 0.08, kandivali: 0.2, malad: 0.32, goregaon: 0.44, jogeshwari: 0.54, andheri: 0.64,
  vileparle: 0.72, santacruz: 0.78, bandra: 0.86, mahim: 0.92, dadar: 1,
};

const H = 340;
const TOP = 24;

function tone(frac: number): string {
  if (frac <= 0) return '';
  if (frac < 0.34) return 'bg-warning-soft';
  if (frac < 0.67) return 'bg-danger-soft';
  return 'bg-danger text-on-primary';
}

function week(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`;
}

/** Where wages are held back: a schematic naka map and a site × week table. */
export function HotspotMap({ sites, weeks }: { sites: Hotspot[]; weeks: string[] }) {
  if (!sites.length) return <p className="text-body text-muted">No unpaid days at any naka in the last {weeks.length} weeks.</p>;
  const max = Math.max(...sites.map((s) => s.owed));
  const placed = sites.filter((s) => LINE[nameKey(s.site)] !== undefined);
  const elsewhere = sites.filter((s) => LINE[nameKey(s.site)] === undefined);
  const cellMax = Math.max(1, ...sites.flatMap((s) => Object.values(s.weeks)));

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(240px,320px)_1fr]">
      <figure className="rounded-xl bg-surface p-4 shadow-card">
        <svg viewBox={`0 0 300 ${H + TOP * 2}`} role="img" aria-label="Unpaid wages by naka along the Western line" className="w-full">
          <line x1="70" x2="70" y1={TOP} y2={TOP + H} className="stroke-border" strokeWidth="6" strokeLinecap="round" />
          {Object.entries(LINE).map(([k, f]) => (
            <circle key={k} cx="70" cy={TOP + f * H} r="3" className="fill-muted" />
          ))}
          {placed.map((s) => {
            const y = TOP + LINE[nameKey(s.site)] * H;
            const r = 8 + 22 * Math.sqrt(s.owed / max);
            return (
              <g key={s.site}>
                <circle cx="70" cy={y} r={r} className="fill-danger" fillOpacity="0.28" />
                <circle cx="70" cy={y} r="6" className="fill-danger" />
                <text x="108" y={y - 2} className="fill-text text-[15px] font-semibold">
                  {s.site}
                </text>
                <text x="108" y={y + 16} className="fill-muted text-[12px]">
                  {formatINR(s.owed)} · {s.workers} {s.workers === 1 ? 'worker' : 'workers'}
                </text>
              </g>
            );
          })}
          <text x="70" y="14" textAnchor="middle" className="fill-muted text-[10px]">N ↑</text>
        </svg>
        <figcaption className="mt-1 text-caption text-muted">
          Schematic, Western line. Circle size: money still unpaid for work done there in the last {weeks.length} weeks.
          {elsewhere.length > 0 && ` Elsewhere: ${elsewhere.map((s) => `${s.site} ${formatINR(s.owed)}`).join(', ')}.`}
        </figcaption>
      </figure>

      <div className="overflow-x-auto rounded-xl bg-surface shadow-card">
        <table className="tabular w-full min-w-[520px] border-collapse text-body">
          <thead>
            <tr className="border-b border-border text-left text-label uppercase text-muted">
              <th className="px-3 py-3">Naka / site</th>
              {weeks.map((w) => (
                <th key={w} className="px-2 py-3 text-right font-semibold">
                  {week(w)}
                </th>
              ))}
              <th className="px-3 py-3 text-right">Unpaid</th>
            </tr>
          </thead>
          <tbody>
            {sites.map((s) => (
              <tr key={s.site} className="border-b border-border last:border-0">
                <td className="px-3 py-2 font-semibold">{s.site}</td>
                {weeks.map((w) => {
                  const v = s.weeks[w] ?? 0;
                  return (
                    <td key={w} className={`px-2 py-2 text-right text-caption ${tone(v / cellMax)}`} title={v ? formatINR(v) : 'nothing unpaid'}>
                      {v ? formatINR(v) : '·'}
                    </td>
                  );
                })}
                <td className="px-3 py-2 text-right font-bold text-owed">{formatINR(s.owed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-3 py-2 text-caption text-muted">Week starting Monday. Only members who share their records are counted; no names, no locations.</p>
      </div>
    </div>
  );
}
