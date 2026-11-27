import { llmConfigured } from '@/lib/llm';
import { storeMode } from '@/lib/store/db';
import { serverVoices } from '@/lib/speech/serverTts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const llm = llmConfigured();
  return Response.json({ ok: true, llm: llm.enabled, provider: llm.provider, store: storeMode(), voices: await serverVoices() });
}
