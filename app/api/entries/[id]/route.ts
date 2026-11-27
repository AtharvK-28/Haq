import { mutateDB } from '@/lib/store/db';
import { bad } from '@/lib/store/queries';

export const dynamic = 'force-dynamic';

/**
 * Entries are append-only (tamper-evident chain): the facts of a saved entry can't be
 * edited or deleted. A mistake is undone by voice, which appends a 'void' entry.
 * Only the audio link, which is not part of the hash, can be attached.
 */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const patch = (await req.json().catch(() => null)) as { audioUrl?: unknown } | null;
  if (!patch || typeof patch.audioUrl !== 'string' || !/^\/api\/audio\/[\w-]+\.webm$/.test(patch.audioUrl)) {
    return bad('only audioUrl can be changed; say "pichhli entry hatao" to undo an entry');
  }
  const audioUrl = patch.audioUrl;
  const updated = await mutateDB((db) => {
    const e = db.entries.find((x) => x.id === params.id);
    if (e) e.audioUrl = audioUrl;
    return e ?? null;
  });
  return updated ? Response.json(updated) : bad('entry not found', 404);
}

export function DELETE() {
  return bad('entries are append-only; undo by voice adds a cancelling entry instead', 405);
}
