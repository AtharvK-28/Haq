import { promises as fs } from 'node:fs';
import path from 'node:path';
import { audioDir, mutateDB, storeMode } from '@/lib/store/db';
import { bad } from '@/lib/store/queries';
import { readDB } from '@/lib/store/db';
import { isUnlocked, readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 5 * 1024 * 1024;
const mem = globalThis as unknown as { __mhAudio?: Map<string, Buffer> };

/** The worker's own voice for an entry: their proof. multipart: file, entryId */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  const entryId = String(form?.get('entryId') ?? '');
  if (!(file instanceof Blob) || !/^[\w-]{1,64}$/.test(entryId)) return bad('file and a valid entryId are required');
  if (file.size === 0 || file.size > MAX_BYTES) return bad('audio must be between 1 byte and 5 MB');

  const db = await readDB();
  const owner = db.workers.find((w) => w.id === db.entries.find((e) => e.id === entryId)?.workerId);
  if (!owner || !isUnlocked(owner, readCookie(req, UNLOCK_COOKIE))) return bad('entry not found or locked', 404);

  const name = `${entryId}.webm`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const keepInMemory = () => {
    mem.__mhAudio ??= new Map();
    mem.__mhAudio.set(name, bytes);
  };
  if (storeMode() === 'memory') keepInMemory();
  else {
    try {
      await fs.mkdir(audioDir(), { recursive: true });
      await fs.writeFile(path.join(audioDir(), name), bytes);
    } catch {
      keepInMemory();
    }
  }
  const audioUrl = `/api/audio/${name}`;
  const found = await mutateDB((db) => {
    const e = db.entries.find((x) => x.id === entryId);
    if (e) e.audioUrl = audioUrl;
    return !!e;
  });
  return found ? Response.json({ audioUrl }) : bad('entry not found', 404);
}
