import { readDB } from '@/lib/store/db';
import { bad } from '@/lib/store/queries';
import { isUnlocked, readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { readPhoto } from '@/lib/store/photos';

export const dynamic = 'force-dynamic';

/** A worker's own photo: private, behind the same PIN lock as their entries. */
export async function GET(req: Request, { params }: { params: { hash: string } }) {
  if (!/^[0-9a-f]{64}$/.test(params.hash)) return bad('invalid photo id');
  const db = await readDB();
  const entry = db.entries.find((e) => e.kind === 'photo' && e.photoHash === params.hash);
  const owner = db.workers.find((w) => w.id === entry?.workerId);
  if (!owner || !isUnlocked(owner, readCookie(req, UNLOCK_COOKIE))) return bad('photo not found', 404);
  const bytes = await readPhoto(params.hash);
  if (!bytes) return bad('photo not found', 404);
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });
}
