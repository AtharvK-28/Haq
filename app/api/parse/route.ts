import { parse } from '@/lib/parser';
import { llmParse } from '@/lib/llm';
import { bad } from '@/lib/store/queries';
import type { ParseContext } from '@/lib/types';

export const dynamic = 'force-dynamic';

interface Body {
  text?: string;
  alternatives?: string[];
  context?: ParseContext;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body || typeof body.text !== 'string' || !body.context) return bad('text and context are required');
  const ctx: ParseContext = { ...body.context, contractors: body.context.contractors ?? [] };
  const candidates = [body.text, ...(body.alternatives ?? [])].filter((t) => t.trim());

  const llm = await llmParse(body.text, ctx);
  if (llm && llm.intent !== 'UNKNOWN') return Response.json({ ...llm, text: body.text });

  // Rule parser: try the ASR alternatives, keep the first one that is understood.
  for (const text of candidates) {
    const r = parse(text, ctx);
    if (r.intent !== 'UNKNOWN') return Response.json({ ...r, text, engine: 'rules' });
  }
  return Response.json({ ...parse(body.text, ctx), text: body.text, engine: 'rules' });
}
