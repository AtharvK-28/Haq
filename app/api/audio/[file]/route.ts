import { promises as fs } from 'node:fs';
import path from 'node:path';
import { audioDir, storeMode } from '@/lib/store/db';
import { bad } from '@/lib/store/queries';
import { readDB } from '@/lib/store/db';
import { isUnlocked, readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';

export const dynamic = 'force-dynamic';

const mem = globalThis as unknown as { __mhAudio?: Map<string, Buffer> };

export async function GET(req: Request, { params }: { params: { file: string } }) {
  if (!/^[\w-]{1,64}\.webm$/.test(params.file)) return bad('invalid file name');
  // The worker's own voice is private: same PIN lock as their entries.
  const db = await readDB();
  const entryId = params.file.replace(/\.webm$/, '');
  const owner = db.workers.find((w) => w.id === db.entries.find((e) => e.id === entryId)?.workerId);
  if (!owner || !isUnlocked(owner, readCookie(req, UNLOCK_COOKIE))) return bad('audio not found', 404);
  let bytes: Buffer | undefined;
  bytes = mem.__mhAudio?.get(params.file);
  if (!bytes && storeMode() === 'file') bytes = await fs.readFile(path.join(audioDir(), params.file)).catch(() => undefined);
  if (!bytes) return bad('audio not found', 404);
  return new Response(new Uint8Array(bytes), {
    headers: { 'Content-Type': 'audio/webm', 'Cache-Control': 'private, max-age=3600' },
  });
}
