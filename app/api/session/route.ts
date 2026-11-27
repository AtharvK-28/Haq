import { mutateDB, readDB } from '@/lib/store/db';
import { bad, normalizePhone, sessionFor, workerByPhone } from '@/lib/store/queries';
import { isUnlocked, publicWorker, readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import type { Lang, Worker } from '@/lib/types';

export const dynamic = 'force-dynamic';

const LANGS: Lang[] = ['hi', 'mr', 'en'];

export async function GET(req: Request) {
  const phone = new URL(req.url).searchParams.get('phone');
  if (!phone) return bad('phone is required');
  return Response.json(sessionFor(await readDB(), phone, readCookie(req, UNLOCK_COOKIE)));
}

/** Onboarding: create the worker for a new phone number (name given by voice). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Partial<Worker> | null;
  const phone = normalizePhone(body?.phone);
  const name = body?.name?.trim();
  if (!phone || !name) return bad('phone and name are required');
  const worker = await mutateDB((db) => {
    const existing = workerByPhone(db, phone);
    if (existing) return existing;
    const w: Worker = {
      id: body?.id || `w_${phone.replace(/\D/g, '')}`,
      phone,
      name: name.slice(0, 40),
      ...(body?.nameDeva ? { nameDeva: body.nameDeva.slice(0, 40) } : {}),
      lang: LANGS.includes(body?.lang as Lang) ? (body?.lang as Lang) : 'hi',
      createdAt: new Date().toISOString(),
    };
    db.workers.push(w);
    return w;
  });
  return Response.json(publicWorker(worker), { status: 201 });
}

/** Update the language preference. */
export async function PATCH(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; lang?: Lang } | null;
  if (!body?.phone || !LANGS.includes(body.lang as Lang)) return bad('phone and lang (hi|mr|en) are required');
  const token = readCookie(req, UNLOCK_COOKIE);
  const worker = await mutateDB((db) => {
    const w = workerByPhone(db, body.phone ?? '');
    if (!w || !isUnlocked(w, token)) return null;
    w.lang = body.lang as Lang;
    return w;
  });
  return worker ? Response.json(publicWorker(worker)) : bad('worker not found or locked', 404);
}
