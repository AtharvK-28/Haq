import { mutateDB } from '@/lib/store/db';
import { addHousehold } from '@/lib/store/actions';
import { bad } from '@/lib/store/queries';
import type { Lang } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * A second person on a shared phone ("Main Sunita bol rahi hoon" → "haan"): an empty diary of their own.
 * Needs no unlock: it reveals nothing about anyone else's diary, and that diary stays behind its own PIN.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; name?: string; nameDeva?: string; lang?: Lang } | null;
  const name = body?.name?.trim();
  if (!body?.phone || !name) return bad('phone and name are required');
  const lang: Lang = body.lang === 'mr' || body.lang === 'en' ? body.lang : 'hi';
  const key = await mutateDB((db) => addHousehold(db, body.phone ?? '', name, body.nameDeva?.trim() || undefined, lang));
  if (key === 'unknown') return bad('no diary on this phone yet', 404);
  if (key === 'full') return bad('this phone already has four diaries', 409);
  return Response.json({ key }, { status: 201 });
}
