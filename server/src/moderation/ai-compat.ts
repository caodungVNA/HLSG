import { config } from '../config.js';
import type { ImageMime } from './photos.js';

/**
 * Vision review through any OpenAI-compatible chat-completions endpoint. Default: Google Gemini via
 * Google AI Studio (free tier, image input). Groq and OpenRouter also work by changing AI_BASE_URL / AI_MODEL.
 * Output is requested as a JSON object and validated by the caller with zod; anything off-schema fails closed.
 */

export class CompatAiError extends Error {}

const base = () => config.aiBaseUrl.replace(/\/+$/, '');
const headers = () => ({ Authorization: `Bearer ${config.aiApiKey}`, 'Content-Type': 'application/json' });

let resolved: { wanted: string; model: string } | null = null;
const resolving = new Map<string, Promise<string>>();

/**
 * Free model line-ups change often. If the configured model is not offered by the endpoint, fall back to the newest
 * general "flash" model it lists, so a renamed model never silently switches AI review off.
 */
export async function resolveModel(wanted: string): Promise<string> {
  if (resolved?.wanted === wanted) return resolved.model;
  let p = resolving.get(wanted);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`${base()}/models`, { headers: headers(), signal: AbortSignal.timeout(10_000) });
        if (!res.ok) return wanted;
        const ids = ((await res.json()) as { data?: { id: string }[] }).data?.map((m) => m.id.replace(/^models\//, '')) ?? [];
        if (!ids.length || ids.includes(wanted)) return wanted;
        const version = (id: string) => Number(/(\d+(?:\.\d+)?)/.exec(id)?.[1] ?? 0);
        const pick = ids
          .filter((id) => /flash/i.test(id) && !/(lite|image|tts|audio|live|embed|exp|preview|thinking)/i.test(id))
          .sort((a, b) => version(b) - version(a))[0];
        if (pick) console.warn(`[ai] model "${wanted}" is not offered by ${base()}; using "${pick}"`);
        return pick ?? wanted;
      } catch {
        return wanted;
      }
    })().then((m) => {
      resolved = { wanted, model: m };
      resolving.delete(wanted);
      return m;
    });
    resolving.set(wanted, p);
  }
  return p;
}

/** One JSON-only completion with images. Retries once on rate limits (free tiers allow ~10–15 requests / minute). */
export async function compatJson(opts: {
  model: string;
  system: string;
  schema: object;
  images: { mime: ImageMime; data: Buffer }[];
  text: string;
}): Promise<{ text: string; model: string }> {
  const model = await resolveModel(opts.model);
  const content: object[] = [];
  opts.images.forEach((img, i) => {
    content.push({ type: 'text', text: `Photo ${i + 1}:` });
    content.push({ type: 'image_url', image_url: { url: `data:${img.mime};base64,${img.data.toString('base64')}` } });
  });
  content.push({ type: 'text', text: opts.text });
  const body = JSON.stringify({
    model,
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `${opts.system}\n\nAnswer with ONE JSON object only (no markdown), matching this JSON Schema exactly:\n${JSON.stringify(opts.schema)}`,
      },
      { role: 'user', content },
    ],
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`${base()}/chat/completions`, { method: 'POST', headers: headers(), body, signal: AbortSignal.timeout(60_000) });
    if (res.status === 429 && attempt === 0) {
      const wait = Math.min(20, Number(res.headers.get('retry-after')) || 8);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    if (!res.ok) throw new CompatAiError(`AI ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const j = (await res.json()) as { choices?: { message?: { content?: string | null }; finish_reason?: string }[]; model?: string };
    const choice = j.choices?.[0];
    if (choice?.finish_reason === 'content_filter') throw new CompatAiError('AI từ chối đánh giá nội dung này');
    const text = (choice?.message?.content ?? '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    if (!text) throw new CompatAiError('AI không trả về kết quả');
    return { text, model: j.model ?? model };
  }
  throw new CompatAiError('AI đang quá tải (rate limit)');
}
