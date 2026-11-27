/** Brand mark: a mic over a brick course, with the ₹ baseline in safety yellow. */
export function LogoMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={className}>
      <rect width="64" height="64" rx="16" fill="var(--primary)" />
      <path d="M8 44h48M8 52h48M20 44v8M44 44v8M32 52v4" stroke="var(--on-primary)" strokeOpacity=".18" strokeWidth="2" />
      <rect x="24" y="10" width="16" height="26" rx="8" fill="var(--on-primary)" />
      <path d="M17 27a15 15 0 0 0 30 0" stroke="var(--accent)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M32 42v4" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={compact ? 32 : 40} />
      <span className="flex flex-col leading-none">
        <span lang="hi" className={`font-bold tracking-tight ${compact ? 'text-[19px]' : 'text-[22px]'}`}>
          मज़दूरी हिसाब
        </span>
        <span lang="en" className="mt-0.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">
          Mazdoori Hisaab
        </span>
      </span>
    </span>
  );
}
