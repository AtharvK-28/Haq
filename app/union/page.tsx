import Link from 'next/link';
import { hotspots } from '@/lib/hotspots';
import { HotspotMap } from '@/components/HotspotMap';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { AlertTriangle, ArrowRight, BadgeCheck, FileSignature, FileText, IndianRupee, ShieldCheck, Users } from 'lucide-react';
import { readDB } from '@/lib/store/db';
import { UNION_COOKIE, DEMO_UNION_CODE, isDemoCode, unionFromToken } from '@/lib/store/union-auth';
import { unionOverview } from '@/lib/union';
import { formatINR } from '@/lib/money';
import { WELFARE_DAYS } from '@/lib/workdays';
import { todayIST } from '@/lib/today';
import { PageBody } from '@/components/Page';
import { UnionLogin, UnionLogout } from './UnionLogin';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Union console' };

function Kpi({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub: string; tone?: 'owed' | 'success' | 'warning' }) {
  const color = tone === 'owed' ? 'text-owed' : tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-warning' : 'text-text';
  return (
    <div className="rise flex flex-col gap-1 rounded-xl bg-surface p-4 shadow-card md:p-5">
      <p className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-muted md:text-label">
        {icon} {label}
      </p>
      <p className={`tabular text-[26px] font-extrabold leading-tight tracking-tight md:text-[34px] ${color}`}>{value}</p>
      <p className="text-caption text-muted">{sub}</p>
    </div>
  );
}

/** For union / NGO offices: patterns across members who chose to share, and collective action. */
export default async function UnionPage() {
  const unionId = unionFromToken(cookies().get(UNION_COOKIE)?.value);
  if (!unionId) {
    return (
      <PageBody width="call">
        <UnionLogin demoCode={isDemoCode() ? DEMO_UNION_CODE : undefined} />
      </PageBody>
    );
  }

  const db = await readDB();
  const union = db.unions?.find((u) => u.id === unionId);
  const o = unionOverview(db, unionId, todayIST());
  const heat = hotspots(db, unionId, todayIST());

  return (
    <PageBody width="page">
      <div className="rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-label uppercase text-muted">
            <span lang="hi">यूनियन कंसोल</span> · Union console
          </p>
          <h1 className="text-[30px] font-bold leading-tight tracking-tight md:text-h1">{union?.name ?? 'Union'}</h1>
          <p className="text-body text-muted">{union?.place}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/union/report" className="press flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">
            <FileText size={18} aria-hidden /> Monthly report
          </Link>
          <UnionLogout />
        </div>
      </div>

      <p className="flex items-start gap-2 rounded-md bg-info-soft px-4 py-3 text-body text-info">
        <ShieldCheck className="mt-0.5 shrink-0" size={18} aria-hidden />
        <span>
          {o.sharing} of {o.members} members share their records with you. {o.notSharing > 0 && `${o.notSharing} ${o.notSharing === 1 ? 'has' : 'have'} not, and ${o.notSharing === 1 ? 'is' : 'are'} not shown anywhere here. `}
          Workers can stop sharing at any time; contractors are never contacted by the app.
        </span>
      </p>

      <section className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4" aria-label="Summary">
        <Kpi icon={<IndianRupee size={14} aria-hidden />} label="Owed to members" value={formatINR(o.totalOwed)} sub={`${o.workersOwed} members are owed money`} tone="owed" />
        <Kpi icon={<AlertTriangle size={14} aria-hidden />} label="Contractors overdue" value={String(o.overdueContractors)} sub="unpaid for 7 days or more" tone="warning" />
        <Kpi icon={<BadgeCheck size={14} aria-hidden />} label="Welfare-ready" value={`${o.eligibleForWelfare}/${o.sharing}`} sub={`${WELFARE_DAYS}+ work days in 12 months`} tone="success" />
        <Kpi icon={<Users size={14} aria-hidden />} label="Members sharing" value={`${o.sharing}/${o.members}`} sub="consent given by each worker" />
      </section>

      <section aria-labelledby="patterns" className="flex flex-col gap-4">
        <div>
          <h2 id="patterns" className="text-h2">
            <span lang="hi">ठेकेदारों का पैटर्न</span> · Contractor patterns
          </h2>
          <p className="text-body text-muted">The same contractor across many members. One worker can be ignored; a group with sealed, corroborated records is harder to ignore.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {o.contractors.map((c, i) => (
            <article key={c.key} className={`rise rise-${Math.min(4, i + 1)} flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-card`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-h2">{c.name}</h3>
                  <p className="text-caption text-muted">{c.sites.join(' · ')}</p>
                </div>
                {c.oldestDays >= 7 && (
                  <span className="flex shrink-0 items-center gap-1 rounded-sm bg-warning-soft px-2 py-1 text-caption font-semibold text-warning">
                    <AlertTriangle size={14} aria-hidden /> {c.oldestDays} days
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
                <p className="tabular text-[38px] font-extrabold leading-none tracking-tight text-owed">{formatINR(c.owed)}</p>
                <dl className="flex flex-wrap gap-x-5 gap-y-2 text-body">
                  <div>
                    <dt className="text-caption text-muted">Workers</dt>
                    <dd className="tabular font-bold">{c.workersOwed}</dd>
                  </div>
                  <div>
                    <dt className="text-caption text-muted">Avg. late</dt>
                    <dd className="tabular font-bold">{c.avgDaysLate} d</dd>
                  </div>
                  <div>
                    <dt className="text-caption text-muted">Corroborated</dt>
                    <dd className="tabular font-bold">{c.corroboratedDays} d</dd>
                  </div>
                  {c.brokenPromises > 0 && (
                    <div>
                      <dt className="text-caption text-muted">Broken promises</dt>
                      <dd className="tabular font-bold text-danger">{c.brokenPromises}</dd>
                    </div>
                  )}
                  {c.cuts > 0 && (
                    <div>
                      <dt className="text-caption text-muted">Cuts disputed</dt>
                      <dd className="tabular font-bold text-warning">{formatINR(c.cuts)}</dd>
                    </div>
                  )}
                </dl>
              </div>
              <ul className="flex flex-col divide-y divide-border rounded-md bg-bg px-3">
                {c.members.map((m) => (
                  <li key={m.workerId} className="flex items-baseline justify-between gap-3 py-2 text-body">
                    <span>
                      <span className="font-semibold">{m.name}</span> <span className="tabular text-caption text-muted">{m.phone}</span>
                    </span>
                    <span className="tabular whitespace-nowrap">
                      <span className="font-semibold text-owed">{formatINR(m.owed)}</span>
                      <span className="text-caption text-muted"> · {m.oldestDays} d</span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-col gap-2">
                <p className="flex items-center gap-2 text-caption text-muted">
                  <span className="flex gap-1" aria-hidden>
                    {Array.from({ length: Math.max(c.needed, c.workersOwed) }, (_, k) => (
                      <span key={k} className={`h-2.5 w-2.5 rounded-full ${k < c.agreed.length ? 'bg-success' : 'bg-surface-2'}`} />
                    ))}
                  </span>
                  <span>
                    <span lang="hi" className="font-semibold">सब मिलके</span> · {c.agreed.length} of {c.workersOwed} owed members agreed
                    {c.unlocked ? '' : ` · opens at ${c.needed}`}
                  </span>
                </p>
                {c.unlocked ? (
                  <Link href={`/union/complaint?c=${encodeURIComponent(c.key)}`} className="press flex min-h-12 items-center gap-2 rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover">
                    <FileSignature size={18} aria-hidden /> <span lang="hi">सामूहिक शिकायत</span> · Collective complaint
                    <ArrowRight size={16} className="ml-auto" aria-hidden />
                  </Link>
                ) : (
                  <p className="flex min-h-12 items-center gap-2 rounded-md bg-surface-2 px-4 text-body text-muted">
                    <FileSignature size={18} aria-hidden /> Members are asked privately on their next call
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="hotspots" className="flex flex-col gap-3">
        <div>
          <h2 id="hotspots" className="text-h2">
            <span lang="hi">पैसा कहाँ रुका है</span> · Where wages are held back
          </h2>
          <p className="text-body text-muted">Unpaid days by naka and by week, so the union knows where to go first.</p>
        </div>
        <HotspotMap sites={heat.sites} weeks={heat.weeks} />
      </section>

      <section aria-labelledby="members" className="flex flex-col gap-3">
        <h2 id="members" className="text-h2">
          <span lang="hi">सदस्य</span> · Members
        </h2>
        <div className="overflow-x-auto rounded-xl bg-surface shadow-card">
          <table className="tabular w-full min-w-[640px] border-collapse text-body">
            <thead>
              <tr className="border-b border-border text-left text-label uppercase text-muted">
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3 text-right">Owed</th>
                <th className="px-4 py-3 text-right">Work days (12 mo)</th>
                <th className="px-4 py-3 text-right" title="Days the member said there was no work, last 30 days">No work (30 d)</th>
                <th className="px-4 py-3">Welfare</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Statement</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {o.workers.map((w) => (
                <tr key={w.workerId} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <span className="font-semibold">{w.name}</span> <span className="text-caption text-muted">{w.phone}</span>
                  </td>
                  <td className={`px-4 py-3 text-right font-semibold ${w.owed > 0 ? 'text-owed' : 'text-success'}`}>{formatINR(w.owed)}</td>
                  <td className="px-4 py-3 text-right">{w.workDays}</td>
                  <td className="px-4 py-3 text-right text-muted">{w.noWork30 || '—'}</td>
                  <td className="px-4 py-3">
                    {w.eligible ? (
                      <span className="inline-flex items-center gap-1 rounded-sm bg-success-soft px-2 py-0.5 text-caption font-semibold text-success">
                        <BadgeCheck size={14} aria-hidden /> Ready to register
                      </span>
                    ) : (
                      <span className="text-caption text-muted">{WELFARE_DAYS - w.workDays} days short</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/statement?w=${w.workerId}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                      Statement
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </PageBody>
  );
}
