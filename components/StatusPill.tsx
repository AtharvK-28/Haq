import { AlertTriangle, Check, Clock, FileText } from 'lucide-react';

const VARIANTS = {
  success: { cls: 'text-success border-success', Icon: Check, deva: 'सेव', roman: 'Saved' },
  warning: { cls: 'text-warning border-warning', Icon: Clock, deva: 'पुष्टि बाकी', roman: 'Confirm' },
  danger: { cls: 'text-danger border-danger', Icon: AlertTriangle, deva: 'त्रुटि', roman: 'Error' },
  info: { cls: 'text-info border-info', Icon: FileText, deva: 'ड्राफ्ट', roman: 'Draft' },
} as const;

export type PillVariant = keyof typeof VARIANTS;

/** Colour + icon + word: state is never conveyed by colour alone. */
export function StatusPill({ variant, label }: { variant: PillVariant; label?: { deva: string; roman: string } }) {
  const v = VARIANTS[variant];
  const text = label ?? v;
  return (
    <span className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border bg-surface px-2 text-caption font-semibold ${v.cls}`}>
      <v.Icon size={14} strokeWidth={2.25} aria-hidden />
      <span lang="hi">{text.deva}</span>
      <span lang="en" className="opacity-80">· {text.roman}</span>
    </span>
  );
}
