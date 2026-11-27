import { resetDB } from '@/lib/store/db';

export const dynamic = 'force-dynamic';

export async function POST() {
  await resetDB();
  return Response.json({ ok: true });
}
