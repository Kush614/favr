// wrapped: "Friendship Wrapped" story for a group. The app sends the computed stats; TrustedRouter
// writes the warm story copy (prompt not logged) and Runware paints a pink cover.
import { caller, env, fetchT, handler, HttpError, json, llmJson, type Privacy } from '../_shared/util.ts';

export type WrappedSlide = { emoji: string; kicker: string; headline: string; body: string };
export type WrappedResponse = { title: string; slides: WrappedSlide[]; cover_url: string | null; privacy: Privacy | null };

async function cover(): Promise<string | null> {
  try {
    const res = await fetchT(
      'https://api.runware.ai/v1',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${env('RUNWARE_API_KEY')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify([{
          taskType: 'imageInference',
          taskUUID: crypto.randomUUID(),
          model: 'bfl:flux@3-image-klein',
          width: 768,
          height: 1152,
          positivePrompt:
            'Wordless flat vector illustration, absolutely no text, letters or numbers. A group of four happy friends ' +
            'hugging under falling hearts and confetti, city skyline behind them. Entirely pink palette: hot pink, ' +
            'bubblegum pink, pale pink, deep plum outlines, soft pink background. Warm, joyful, simple rounded shapes.',
        }]),
      },
      30000,
    );
    if (!res.ok) return null;
    return (await res.json()).data?.[0]?.imageURL ?? null;
  } catch {
    return null;
  }
}

Deno.serve(
  handler(async (req) => {
    await caller(req);
    const { group_name, stats } = await req.json();
    if (!stats) throw new HttpError(400, 'stats required');
    const [copy, coverUrl] = await Promise.all([
      llmJson<{ title: string; slides: WrappedSlide[] }>([
        {
          role: 'system',
          content:
            'You write a warm, playful "Friendship Wrapped" story (like Spotify Wrapped) about kindness in a friend group. ' +
            'Never talk about money, debt, owing or paying back; it is about showing up for each other. Use only the facts given. ' +
            'Reply with JSON only: {"title":"","slides":[{"emoji":"","kicker":"","headline":"","body":""}]} with 5 slides: ' +
            '1) the group total, 2) the MVP who showed up most, 3) the most-loved favor type, 4) a sweet pair (who helps whom most), ' +
            '5) a closing line about the group. kicker <= 4 words, headline <= 9 words, body <= 22 words.',
        },
        { role: 'user', content: `Group: ${String(group_name ?? 'Our group').slice(0, 60)}\nFacts: ${JSON.stringify(stats).slice(0, 3000)}` },
      ]).catch(() => null),
      cover(),
    ]);
    const slides = (copy?.data.slides ?? []).slice(0, 6).map((s) => ({
      emoji: String(s.emoji ?? '💗').slice(0, 4),
      kicker: String(s.kicker ?? '').slice(0, 40),
      headline: String(s.headline ?? '').slice(0, 80),
      body: String(s.body ?? '').slice(0, 180),
    }));
    return json({
      title: String(copy?.data.title ?? 'Friendship Wrapped').slice(0, 60),
      slides,
      cover_url: coverUrl,
      privacy: copy?.privacy ?? null,
    } satisfies WrappedResponse);
  }),
);
