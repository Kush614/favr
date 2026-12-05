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

    const res = await fetchT(
      'https://api.context.dev/v1/web/answers',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${env('CONTEXT_API_KEY')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'fast',
          task: `Find one popular, beginner-friendly YouTube video that shows how to do this: "${task}". Return its youtube.com watch URL, title and channel.`,
          json_format: { youtube_url: '', title: '', channel: '' },
          controls: { sources: ['https://www.youtube.com'] },
          timeoutOpts: { milliseconds: 25000, behavior: 'return-partial' },
        }),
      },
      30000,
    );
    if (!res.ok) throw new HttpError(502, `Context.dev ${res.status}`);
    const body = await res.json();
    const c = body.json_content ?? {};
    const candidates = [c.youtube_url, ...(body.sources ?? [])].filter((x) => typeof x === 'string');
    const id = candidates.map(videoId).find(Boolean) ?? null;
    return json({
      video_id: id,
      url: id ? `https://www.youtube.com/watch?v=${id}` : null,
      title: clip(c.title ?? '', 80),
      channel: clip(c.channel ?? '', 40),
      thumbnail: id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null,
    } satisfies HowToResponse);
  }),
);
