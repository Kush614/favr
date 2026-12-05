// how-to: Context.dev finds a YouTube tutorial for a group request ("assemble an IKEA wardrobe").
// The app shows the video thumbnail; tapping opens YouTube.
import { caller, clip, env, fetchT, handler, HttpError, json } from '../_shared/util.ts';

export type HowToResponse = {
  video_id: string | null;
  url: string | null;
  title: string;
  channel: string;
  thumbnail: string | null;
};

function videoId(u: string): string | null {
  const m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

Deno.serve(
  handler(async (req) => {
    await caller(req);
    const { text } = await req.json();
    const task = String(text ?? '').trim().slice(0, 200);
    if (!task) throw new HttpError(400, 'text required');

    // Context.dev is not always consistent; try the request as written, then as a plain "how to" phrase.
    const plain = task.replace(/^(can someone|could someone|anyone|need a hand|need help|help me)\s*/i, '').replace(/\?$/, '');
    let id: string | null = null;
    let c: Record<string, string> = {};
    for (const phrase of [task, `how to ${plain}`]) {
      const res = await fetchT(
        'https://api.context.dev/v1/web/answers',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${env('CONTEXT_API_KEY')}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'fast',
            task: `Find one popular, beginner-friendly YouTube video that shows how to do this: "${phrase}". Return its youtube.com watch URL, title and channel.`,
            json_format: { youtube_url: '', title: '', channel: '' },
            controls: { sources: ['https://www.youtube.com'] },
            timeoutOpts: { milliseconds: 15000, behavior: 'return-partial' },
          }),
        },
        20000,
      ).catch(() => null);
      if (!res || !res.ok) continue;
      const body = await res.json();
      c = body.json_content ?? {};
      const candidates = [c.youtube_url, ...(body.sources ?? [])].filter((x) => typeof x === 'string');
      id = candidates.map(videoId).find(Boolean) ?? null;
      if (id) break;
    }
    // Fill a missing title/channel from YouTube's public oEmbed (no key needed).
    if (id && (!c.title || !c.channel)) {
      const o = await fetchT(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`, {}, 5000).catch(() => null);
      if (o?.ok) {
        const j = await o.json();
        c = { ...c, title: c.title || j.title, channel: c.channel || j.author_name };
      }
    }
    return json({
      video_id: id,
      // No specific video found: send the user to a YouTube search for the task instead.
      url: id ? `https://www.youtube.com/watch?v=${id}` : `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to ${plain}`)}`,
      title: clip(c.title || (id ? '' : `Search YouTube: how to ${plain}`), 80),
      channel: clip(c.channel ?? '', 40),
      thumbnail: id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null,
    } satisfies HowToResponse);
  }),
);
