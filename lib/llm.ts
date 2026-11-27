// Optional LLM upgrade for understanding. Server-only.
// Used only when ANTHROPIC_API_KEY is set; any error, refusal or timeout → rule parser.

import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import type { ParseContext, ParseResult, Slot } from './types';
import { parse as ruleParse, matchContractor } from './parser';

export function llmConfigured(): { enabled: boolean; provider: string | null } {
  const provider = (process.env.LLM_PROVIDER || '').toLowerCase();
  const hasKey = !!process.env.ANTHROPIC_API_KEY;
  // Only the Anthropic provider is implemented; anything else keeps the rule parser.
  if (hasKey && (provider === '' || provider === 'anthropic')) return { enabled: true, provider: 'anthropic' };
  return { enabled: false, provider: null };
}

const LLM_INTENTS = ['LOG_WORK', 'LOG_PAYMENT', 'ASK_BALANCE', 'MAKE_RECORD', 'CONFIRM_YES', 'CONFIRM_NO', 'CORRECTION', 'GIVE_NAME', 'REPEAT', 'UNDO', 'SUMMARY', 'UNKNOWN'] as const;

const ParseSchema = z.object({
  intent: z.enum(LLM_INTENTS),
  date: z.string().nullable().describe('YYYY-MM-DD; aaj/आज = today, kal/कल = yesterday, parson/परसों = two days ago'),
  contractor: z.string().nullable().describe('Contractor name in Roman script, without ji/bhai/seth/thekedaar'),
  site: z.string().nullable().describe('Work site / area name in Roman script'),
  agreed: z.number().int().nullable().describe('Agreed daily wage in rupees (tay)'),
  paid: z.number().int().nullable().describe('Money received in rupees (mile/diye); 0 if they say nothing was received'),
  correction_field: z.enum(['agreed', 'paid', 'contractor', 'site', 'date']).nullable(),
  correction_to: z.string().nullable().describe('New value for the corrected field'),
  name: z.string().nullable().describe("The worker's own name, only when they introduce themselves"),
  days: z.number().int().nullable().describe('LOG_WORK over several consecutive days ("teen din"): the number of days, else null'),
  paid_per_day: z.boolean().nullable().describe('true when the paid amount was said per day ("roz 200 mile")'),
  period: z.enum(['today', 'week', 'month']).nullable().describe('SUMMARY only: which period to read out'),
});

const SYSTEM = `You understand short spoken sentences from Indian daily-wage workers keeping a wage diary.
Input is ASR output in Hindi, Marathi, Hinglish or English, in Devanagari or Roman script, often noisy.
Return the single best intent and the fields that were actually said. Never invent amounts or names.
Numbers may be words: "saade chhe sau" = 650, "six fifty" = 650, "dedh hazaar" = 1500, "ढाई सौ" = 250.
Intents: LOG_WORK (worked a day: kaam kiya / tay), LOG_PAYMENT (a contractor paid: X ne N diye / N mile),
ASK_BALANCE (how much is owed: kitna baaki), MAKE_RECORD (record banao), CONFIRM_YES (haan / sahi hai / हो),
CONFIRM_NO (nahi / galat), CORRECTION ("650 nahi 600", "Borivali nahi Andheri"), GIVE_NAME,
REPEAT (phir se boliye / dobara), UNDO (pichhli entry hatao), SUMMARY (is hafte ka hisaab sunao), UNKNOWN.
For several days of work, "agreed" is the wage per day.
The "expect" value tells you what question the worker is answering; a bare number or name answers it.`;

let client: Anthropic | null = null;

export async function llmParse(text: string, ctx: ParseContext): Promise<ParseResult | null> {
  if (!llmConfigured().enabled) return null;
  client ??= new Anthropic();
  const timeout = Number(process.env.LLM_TIMEOUT_MS) || 2000;
  const context = {
    today: ctx.today,
    expect: ctx.expect ?? null,
    onboarding: !!ctx.onboarding,
    known_contractors: ctx.contractors.map((c) => ({ name: c.name, site: c.defaultSite ?? null })),
    current_draft: ctx.draft ?? null,
  };
  try {
    const response = await client.messages.parse(
      {
        model: process.env.LLM_MODEL || 'claude-opus-5-5',
        max_tokens: 1024,
        system: SYSTEM,
        output_config: { effort: 'low', format: zodOutputFormat(ParseSchema) },
        messages: [{ role: 'user', content: `Context: ${JSON.stringify(context)}\nUtterance: ${text}` }],
      },
      { timeout, maxRetries: 0 },
    );
    if (response.stop_reason === 'refusal' || !response.parsed_output) return null;
    return toParseResult(response.parsed_output, text, ctx);
  } catch (err) {
    if (err instanceof Anthropic.APIError) console.warn(`[llm] ${err.status ?? ''} ${err.message} → rule parser`);
    else console.warn('[llm] failed → rule parser', err instanceof Error ? err.message : err);
    return null;
  }
}

function toParseResult(o: z.infer<typeof ParseSchema>, text: string, ctx: ParseContext): ParseResult {
  // Keep the rule parser's script-specific extras (Devanagari names, raw amounts).
  const rules = ruleParse(text, ctx);
  // The rules know intents this schema doesn't (promises, cuts, injuries, PIN…): trust them there.
  if (!(LLM_INTENTS as readonly string[]).includes(rules.intent)) return rules;
  const fields: ParseResult['fields'] = {};
  if (o.date) fields.date = o.date;
  if (o.site) fields.site = o.site;
  if (o.agreed !== null) fields.agreed = o.agreed;
  if (o.paid !== null) fields.paid = o.paid;
  if (o.name) fields.name = o.name;
  if (o.intent === 'LOG_WORK' && o.days && o.days > 1 && o.days <= 31) fields.days = o.days;
  if (fields.days && o.paid_per_day) fields.paidPerDay = true;
  if (o.intent === 'SUMMARY') fields.period = o.period ?? 'week';
  let match: ParseResult['match'];
  if (o.contractor) {
    match = matchContractor(o.contractor, ctx.contractors);
    const saved = match.status === 'auto' ? ctx.contractors.find((c) => c.id === match?.id) : undefined;
    fields.contractor = saved?.name ?? o.contractor;
  }
  if (o.intent === 'CORRECTION' && o.correction_field && o.correction_to !== null) {
    const numeric = o.correction_field === 'agreed' || o.correction_field === 'paid';
    const to = numeric ? Number(o.correction_to) : o.correction_to;
    if (!numeric || Number.isFinite(to)) fields.correction = { field: o.correction_field, to };
  }
  const missing: Slot[] = [];
  if (o.intent === 'LOG_WORK' || o.intent === 'LOG_PAYMENT') {
    if (!fields.contractor) missing.push('contractor');
    if (o.intent === 'LOG_WORK' && fields.agreed === undefined) missing.push('agreed');
    if (fields.paid === undefined) missing.push('paid');
    fields.date ??= ctx.today;
  }
  const result: ParseResult = { intent: o.intent, confidence: 0.9, fields, missing, amounts: rules.amounts, engine: 'llm' };
  if (match) result.match = match;
  if (rules.deva) result.deva = rules.deva;
  return result;
}
