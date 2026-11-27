import { Info, MicOff } from 'lucide-react';

export function Banner({ variant, children }: { variant: 'danger' | 'info'; children: React.ReactNode }) {
  const danger = variant === 'danger';
  const Icon = danger ? MicOff : Info;
  return (
    <div
      role={danger ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-md border-l-4 px-4 py-3 text-body ${
        danger ? 'border-danger bg-surface text-text' : 'border-info bg-surface text-text'
      }`}
    >
      <Icon size={20} strokeWidth={1.75} className={`mt-0.5 shrink-0 ${danger ? 'text-danger' : 'text-info'}`} aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
