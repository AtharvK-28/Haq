import { whoInitial, whoName, whoTone } from '@/lib/who';
import type { Contractor, Lang } from '@/lib/types';

const TONE = ['bg-who-1', 'bg-who-2', 'bg-who-3', 'bg-who-4', 'bg-who-5', 'bg-who-6'];
const SIZE = { sm: 'h-8 w-8 text-[15px]', md: 'h-11 w-11 text-[20px]', lg: 'h-14 w-14 text-[26px]' };

/** A contractor's badge: their first letter on their own colour (same everywhere). */
export function WhoBadge({ c, contractors, lang, size = 'md' }: { c: Pick<Contractor, 'id' | 'name' | 'aliases'>; contractors: Array<Pick<Contractor, 'id'>>; lang: Lang; size?: keyof typeof SIZE }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-md font-bold leading-none text-on-who ${SIZE[size]} ${TONE[whoTone(c.id, contractors)]}`}
    >
      {whoInitial(whoName(c, lang))}
    </span>
  );
}
