// settle-agent: "Settle for me". Starts an agent in a Boat VM browser that finds a way to repay
// roughly the owed amount (coffee delivery or a dinner booking), stops before any confirm or
// payment step, and returns a link plus a short summary. It never pays: the user finishes it.
// The run takes minutes, so the app calls { action: "start" } once and then polls { action: "status" }.
import { caller, env, fetchT, handler, HttpError, json } from '../_shared/util.ts';

const BOAT = 'https://boat.dev/api/v1';

export type SettleAgentResponse =
  | { state: 'starting' | 'running'; sandbox_id: string; prompt_id?: string; progress: string }
  | {
      state: 'done';
      sandbox_id: string;
      link: string | null;
      summary: string;
      price_usd: number | null;
      place?: string | null;
      address?: string | null;
      lat?: number | null;
      lng?: number | null;
    }
  | { state: 'failed'; sandbox_id?: string; error: string };

async function boat(path: string, init: RequestInit = {}, ms = 20000) {
  const res = await fetchT(
    `${BOAT}${path}`,
    { ...init, headers: { Authorization: `Bearer ${env('BOAT_API_KEY')}`, 'Content-Type': 'application/json' } },
    ms,
  );
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.ok === false) throw new HttpError(502, body.message ?? body.error?.message ?? `Boat ${res.status}`);
  return body;
}

function prompt(amount: number, city: string, toName: string) {
  return (
    `You are helping someone repay their friend ${toName} about ${amount} US dollars with a treat instead of cash. ` +
    `Use the browser to find ONE concrete option near ${city}: a coffee or pastry delivery to send ${toName}, ` +
    `or a dinner reservation for two, costing roughly $${amount}.\n` +
    'Rules: never enter payment details, never log in, never create accounts, never place an order and never ' +
    'confirm a booking. Stop at a public page where the user can finish it themselves.\n' +
    'When done, reply with exactly one line of JSON and nothing else: ' +
    '{"link": "<url the user opens to finish>", "summary": "<one or two sentences: what, where, price>", "price_usd": <number>, ' +
    '"place": "<business name>", "address": "<street address, city>", "lat": <latitude or null>, "lng": <longitude or null>}'
  );
}

/** Latest agent text from the sandbox event log. */
async function latestText(sandbox: string) {
  const ev = await boat(`/sandboxes/${sandbox}/events?type=response&sort=desc&limit=5`);
  const items: Array<{ data?: { content?: string } }> = ev.events ?? ev.data ?? ev.items ?? [];
  for (const e of items) {
    const c = e?.data?.content;
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return '';
}

Deno.serve(
  handler(async (req) => {
    await caller(req);
    const body = await req.json();

    if (body.action === 'start') {
      const amount = Math.max(5, Math.min(500, Math.round(Number(body.amount) || 25)));
      const city = String(body.city ?? '').slice(0, 80) || 'San Francisco, CA';
      const toName = String(body.to_name ?? 'my friend').slice(0, 40);
      const created = await boat('/sandboxes', { method: 'POST', body: JSON.stringify({ ttlSeconds: 1800 }) });
      const sandbox: string = created.sandbox.id;
      // Wait briefly for the VM; the app keeps polling if it isn't ready yet.
      for (let i = 0; i < 20; i++) {
        const s = await boat(`/sandboxes/${sandbox}`);
        if (['ready', 'idle', 'running'].includes(s.sandbox.state)) break;
        if (s.sandbox.state === 'error') throw new HttpError(502, 'Agent VM failed to start');
        await new Promise((r) => setTimeout(r, 1500));
      }
      let p;
      try {
        p = await boat(`/sandboxes/${sandbox}/prompt`, {
          method: 'POST',
          body: JSON.stringify({ prompt: prompt(amount, city, toName), ...(env('BOAT_PROVIDER') ? { provider: env('BOAT_PROVIDER') } : {}) }),
        });
      } catch (e) {
        // Don't leave a VM running (and billing) if the agent can't start.
        await boat(`/sandboxes/${sandbox}/stop`, { method: 'POST' }).catch(() => {});
        throw e;
      }
      return json({ state: 'running', sandbox_id: sandbox, prompt_id: p.promptId, progress: 'Agent is opening a browser…' } satisfies SettleAgentResponse);
    }

    if (body.action === 'status') {
      const sandbox = String(body.sandbox_id ?? '');
      const promptId = String(body.prompt_id ?? '');
      if (!/^bx_[a-z0-9]+$/.test(sandbox) || !promptId) throw new HttpError(400, 'sandbox_id and prompt_id required');
      const run = await boat(`/sandboxes/${sandbox}/prompts/${encodeURIComponent(promptId)}`);
      const status: string = run.promptRun?.status ?? 'running';
      const text = await latestText(sandbox).catch(() => '');
      if (status === 'finished') {
        const m = text.match(/\{[^{}]*"link"[\s\S]*?\}/);
        let out: Record<string, unknown> = { link: null, summary: text.slice(0, 300), price_usd: null };
        if (m) {
          try {
            const j = JSON.parse(m[0]);
            out = {
              link: typeof j.link === 'string' && j.link.startsWith('http') ? j.link : null,
              summary: String(j.summary ?? '').slice(0, 300),
              price_usd: Number(j.price_usd) || null,
              place: typeof j.place === 'string' ? j.place.slice(0, 80) : null,
              address: typeof j.address === 'string' ? j.address.slice(0, 160) : null,
              lat: Number.isFinite(Number(j.lat)) && j.lat !== null ? Number(j.lat) : null,
              lng: Number.isFinite(Number(j.lng)) && j.lng !== null ? Number(j.lng) : null,
            };
          } catch { /* keep the raw text as the summary */ }
        }
        boat(`/sandboxes/${sandbox}/stop`, { method: 'POST' }).catch(() => {});
        // The agent sometimes gives an address without coordinates: look it up (OpenStreetMap Nominatim).
        if ((out.lat == null || out.lng == null || (!out.lat && !out.lng)) && typeof out.address === 'string' && out.address) {
          try {
            const q = encodeURIComponent(`${out.place ? `${out.place}, ` : ''}${out.address}`);
            const g = await fetchT(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`, { headers: { 'User-Agent': 'favr-app/1.0' } }, 6000);
            let hit = g.ok ? (await g.json())[0] : null;
            if (!hit) {
              const g2 = await fetchT(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(out.address)}`, { headers: { 'User-Agent': 'favr-app/1.0' } }, 6000);
              hit = g2.ok ? (await g2.json())[0] : null;
            }
            if (hit) { out.lat = Number(hit.lat); out.lng = Number(hit.lon); }
          } catch { /* no map, still fine */ }
        }
        return json({ state: 'done', sandbox_id: sandbox, ...out } as SettleAgentResponse);
      }
      if (status === 'failed' || status === 'interrupted') {
        boat(`/sandboxes/${sandbox}/stop`, { method: 'POST' }).catch(() => {});
        return json({ state: 'failed', sandbox_id: sandbox, error: text.slice(0, 200) || `Agent ${status}` } satisfies SettleAgentResponse);
      }
      const progress = text ? text.split('\n').filter(Boolean).slice(-1)[0].slice(0, 160) : 'Agent is browsing…';
      return json({ state: 'running', sandbox_id: sandbox, prompt_id: promptId, progress } satisfies SettleAgentResponse);
    }

    if (body.action === 'cancel') {
      const sandbox = String(body.sandbox_id ?? '');
      if (/^bx_[a-z0-9]+$/.test(sandbox)) await boat(`/sandboxes/${sandbox}/stop`, { method: 'POST' }).catch(() => {});
      return json({ state: 'failed', sandbox_id: sandbox, error: 'Cancelled' } satisfies SettleAgentResponse);
    }

    throw new HttpError(400, 'action must be start, status or cancel');
  }),
);
