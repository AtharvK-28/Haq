import { mutateDB } from '@/lib/store/db';
import { bad, unlockedWorker } from '@/lib/store/queries';
import { readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { markSkillAsked, setSkill } from '@/lib/store/actions';
import { todayIST } from '@/lib/today';

export const dynamic = 'force-dynamic';

/** "Main mistri hoon": the worker's skill level; or { asked: true } when the question was put today. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; skill?: unknown; asked?: boolean } | null;
  if (!body?.phone || (body.skill === undefined && !body.asked)) return bad('phone and skill (or asked) are required');
  const token = readCookie(req, UNLOCK_COOKIE);
  const ok = await mutateDB((db) => {
    const w = unlockedWorker(db, body.phone ?? '', token);
    if (!w) return false;
    return body.skill !== undefined ? setSkill(db, w, body.skill) : markSkillAsked(db, w, todayIST());
  });
  return ok ? Response.json({ ok: true }) : bad('not found, locked, or not a skill level', 404);
}
