// value-favor: what would this favor cost to buy? Context.dev Answers API researches local prices.
// Fallback: an LLM estimate, clearly labelled as an estimate.
import { caller, clip, env, fetchT, handler, HttpError, json, llmJson } from '../_shared/util.ts';

export type ValueFavorResponse = {
  value_favrs: number | null;
  reason: string;
  source_url: string | null;
  source: 'context' | 'estimate' | 'none';
  low_usd?: number | null;
  high_usd?: number | null;
  compare?: { label: string; usd: number }[];
};

Deno.serve(
  handler(async (req) => {
    await caller(req);
    const { description, city } = await req.json();
    const what = String(description ?? '').trim().slice(0, 300);
    const where = String(city ?? '').trim().slice(0, 80) || 'San Francisco, CA';
    if (!what) throw new HttpError(400, 'description required');

    try {
      const res = await fetchT(
        'https://api.context.dev/v1/web/answers',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${env('CONTEXT_API_KEY')}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'fast',
            task:
              `Estimate the typical US dollar cost of paying a business or service to do this instead of a friend, ` +
              `in ${where}: "${what}". Use current local prices (for example rideshare fares, pet-sitting rates, ` +
              'hotel nights, task-service rates). Give one number for the whole favor, the low and high end of the ' +
              'local market range, and up to 3 concrete local alternatives with their prices (e.g. "UberX to SFO").',
            json_format: { value_usd: 0, low_usd: 0, high_usd: 0, reason: '', source_url: '', compare: [{ label: '', usd: 0 }] },
            timeoutOpts: { milliseconds: 25000, behavior: 'return-partial' },
          }),
        },
        30000,
      );
      if (!res.ok) throw new Error(`context.dev ${res.status}`);
      const body = await res.json();
      const v = Number(body.json_content?.value_usd);
      if (!(v > 0)) throw new Error('context.dev returned no value');
      const src = body.json_content?.source_url || body.sources?.[0] || null;
      return json({
        value_favrs: Math.max(1, Math.round(v)),
        reason: clip(body.json_content?.reason ?? ''),
        source_url: typeof src === 'string' && src.startsWith('http') ? src : null,
        source: 'context',
        low_usd: Number(body.json_content?.low_usd) > 0 ? Math.round(Number(body.json_content.low_usd)) : null,
        high_usd: Number(body.json_content?.high_usd) > 0 ? Math.round(Number(body.json_content.high_usd)) : null,
        compare: (Array.isArray(body.json_content?.compare) ? body.json_content.compare : [])
          // deno-lint-ignore no-explicit-any
          .filter((c: any) => c && c.label && Number(c.usd) > 0)
          .slice(0, 3)
          // deno-lint-ignore no-explicit-any
          .map((c: any) => ({ label: clip(String(c.label), 40), usd: Math.round(Number(c.usd)) })),
      } satisfies ValueFavorResponse);
    } catch (e) {
      console.error('context.dev failed, estimating', e);
    }

    try {
      const { data } = await llmJson<{ value_usd: number; reason: string }>([
        {
          role: 'system',
          content:
            'Estimate what it would cost in US dollars to pay a service to do this favor instead of a friend. ' +
            'Reply with JSON only: {"value_usd": number, "reason": "one short sentence"}.',
        },
        { role: 'user', content: `In ${where}: ${what}` },
      ]);
      const v = Number(data.value_usd);
      if (!(v > 0)) throw new Error('bad estimate');
      return json({
        value_favrs: Math.max(1, Math.round(v)),
        reason: `Estimate: ${clip(data.reason ?? '', 150)}`,
        source_url: null,
        source: 'estimate',
      } satisfies ValueFavorResponse);
    } catch (e) {
      console.error('estimate failed', e);
      return json({ value_favrs: null, reason: '', source_url: null, source: 'none' } satisfies ValueFavorResponse);
    }
  }),
);
