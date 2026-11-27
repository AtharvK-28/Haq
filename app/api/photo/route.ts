import { createHash } from 'node:crypto';
import { mutateDB } from '@/lib/store/db';
import { storePhoto } from '@/lib/store/photos';
import { bad } from '@/lib/store/queries';
import { isUnlocked, readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { sealEntry } from '@/lib/chain';
import type { Entry } from '@/lib/types';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 4 * 1024 * 1024;
/**
 * A photo as proof for an entry (the site, the attendance register). The browser re-encodes it
 * first (which drops location metadata); the server stores it privately and seals its SHA-256
 * into the worker's chain as a 'photo' entry, so the picture can't be swapped later.
 * multipart: file, entryId
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  const entryId = String(form?.get('entryId') ?? '');
  if (!(file instanceof Blob) || !/^[\w-]{1,64}$/.test(entryId)) return bad('file and a valid entryId are required');
  if (file.size === 0 || file.size > MAX_BYTES) return bad('photo must be between 1 byte and 4 MB');
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return bad('photo must be JPEG, PNG or WebP');
  const bytes = Buffer.from(await file.arrayBuffer());
  const hash = createHash('sha256').update(bytes).digest('hex');
  const token = readCookie(req, UNLOCK_COOKIE);

  const result = await mutateDB((db): Entry | string => {
    const ref = db.entries.find((e) => e.id === entryId);
    const owner = db.workers.find((w) => w.id === ref?.workerId);
    if (!ref || !owner || !isUnlocked(owner, token)) return 'entry not found or locked';
    const chain = db.entries.filter((e) => e.workerId === owner.id);
    const existing = chain.find((e) => e.kind === 'photo' && e.photoHash === hash && e.ref === ref.id);
    if (existing) return existing;
    const e: Entry = {
      id: `p_${Date.now().toString(36)}`,
      workerId: owner.id,
      contractorId: ref.contractorId,
      kind: 'photo',
      date: ref.date,
      agreed: 0,
      paid: 0,
      transcript: 'photo',
      confirmed: true,
      createdAt: new Date().toISOString(),
      photoHash: hash,
      ref: ref.id,
    };
    const sealed = sealEntry(e, chain);
    db.entries.push(sealed);
    return sealed;
  });
  if (typeof result === 'string') return bad(result, 404);

  await storePhoto(hash, bytes);
  return Response.json(result, { status: 201 });
}
