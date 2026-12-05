// Shared helpers for Favr Edge Functions. Secrets come from `supabase secrets set`, never the app.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

export function env(name: string) {
  return Deno.env.get(name) ?? '';
}

/** fetch with a hard timeout. */
export async function fetchT(url: string, init: RequestInit, ms: number) {
  return await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
}

/** A Supabase client acting as the caller (RLS applies), plus their user id. */
export async function caller(req: Request): Promise<{ sb: SupabaseClient; userId: string }> {
  const auth = req.headers.get('Authorization') ?? '';
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data, error } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
  if (error || !data.user) throw new HttpError(401, 'Not signed in');
  return { sb, userId: data.user.id };
}

/** Service-role client for writes the caller can't make directly (storage upload, card URL). */
export function admin() {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function handler(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    try {
      return await fn(req);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      console.error(e);
      return json({ error: e instanceof Error ? e.message : 'Unexpected error' }, status);
    }
  };
}

type Msg = { role: 'system' | 'user'; content: string };

/**
 * Text LLM call returning parsed JSON. Goes through NYTE TrustedRouter by default so prompts about
 * friendships are not logged; LLM_PROVIDER=openai switches to OpenAI directly. If the preferred
 * route fails, the other one is tried.
 */
export type Privacy = { route: string; model: string; logged: boolean | null; cost_usd: number | null };

export async function llmJson<T>(messages: Msg[], ms = 20000): Promise<{ data: T; route: string; privacy: Privacy }> {
  const routes = [
    {
      name: 'trustedrouter',
      url: 'https://api.trustedrouter.com/v1/chat/completions',
      key: env('TRUSTEDROUTER_API_KEY'),
      model: env('TRUSTEDROUTER_MODEL') || 'deepseek/deepseek-flash',
    },
    {
      name: 'openai',
      url: 'https://api.openai.com/v1/chat/completions',
      key: env('OPENAI_API_KEY'),
      model: env('OPENAI_TEXT_MODEL') || 'gpt-5.4-mini',
    },
  ].filter((r) => r.key);
  if (env('LLM_PROVIDER') === 'openai') routes.reverse();
  let last: unknown = new Error('No LLM configured');
  for (const r of routes) {
    try {
      const res = await fetchT(
        r.url,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${r.key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: r.model, messages, response_format: { type: 'json_object' } }),
        },
        ms,
      );
      if (!res.ok) throw new Error(`${r.name} ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const body = await res.json();
      const text: string = body.choices?.[0]?.message?.content ?? '';
      const match = text.match(/\{[\s\S]*\}/);
      if (!match) throw new Error(`${r.name}: no JSON in reply`);
      const u = body.usage ?? {};
      const pu = u.provider_usage ?? {};
      const micro = Number(u.total_cost_microdollars ?? u.cost_microdollars ?? pu.total_cost_microdollars);
      const privacy: Privacy = {
        route: r.name,
        model: String(pu.selected_model ?? body.model ?? r.model),
        // TrustedRouter reports whether the prompt or completion was retained.
        logged: typeof pu.contains_prompt_or_completion === 'boolean' ? pu.contains_prompt_or_completion : null,
        cost_usd: Number.isFinite(micro) ? micro / 1e6 : null,
      };
      return { data: JSON.parse(match[0]) as T, route: r.name, privacy };
    } catch (e) {
      console.error('llm route failed', r.name, e);
      last = e;
    }
  }
  throw last;
}

/** Shortens text at a word boundary. */
export function clip(text: string, max = 160) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  return t.slice(0, t.lastIndexOf(' ', max - 1) > 40 ? t.lastIndexOf(' ', max - 1) : max - 1).replace(/[,;:\-–—]$/, '') + '…';
}
