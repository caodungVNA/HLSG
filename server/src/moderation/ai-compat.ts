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
const version = (id: string) => Number(/(\d+(?:\.\d+)?)/.exec(id)?.[1] ?? 0);

/** Newest general-purpose "flash" model the endpoint lists (skips lite / image / audio / preview variants). */
async function newestFlash(exclude: string[] = []): Promise<string | null> {
  try {
    const res = await fetch(`${base()}/models`, { headers: headers(), signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    const ids = ((await res.json()) as { data?: { id: string }[] }).data?.map((m) => m.id.replace(/^models\//, '')) ?? [];
    return (
      ids
        .filter((id) => /flash/i.test(id) && !/(lite|image|tts|audio|live|embed|exp|preview|thinking)/i.test(id) && !exclude.includes(id))
        .sort((a, b) => version(b) - version(a))[0] ?? null
    );
  } catch {
    return null;
  }
}

/**
 * Other usable models of the endpoint, best first (full "flash" before "flash-lite"), for when the main model is
 * overloaded (Gemini answers 503 "high demand" at busy times).
 */
async function fallbackModels(exclude: string[]): Promise<string[]> {
  try {
    const res = await fetch(`${base()}/models`, { headers: headers(), signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return [];
    const ids = ((await res.json()) as { data?: { id: string }[] }).data?.map((m) => m.id.replace(/^models\//, '')) ?? [];
    const rank = (id: string) => (/gemma/i.test(id) ? 2 : /lite/i.test(id) ? 1 : 0);
    return ids
      .filter(
        (id) =>
          (/flash/i.test(id) || /gemma-3-(12|27)b/i.test(id)) && !/(image|tts|audio|live|embed|exp|thinking|native)/i.test(id) && !exclude.includes(id),
      )
      .sort((a, b) => rank(a) - rank(b) || version(b) - version(a))
      .slice(0, 6);
  } catch {
    return [];
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let running = 0;
let lastStart = 0;
const waiting: (() => void)[] = [];
/** Up to 3 calls at once, starts spaced 0.8 s apart (a review and its verifier start together; free quotas are per minute). */
async function slot() {
  while (running >= 3) await new Promise<void>((r) => waiting.push(r));
  running++;
  const gap = lastStart + 800 - Date.now();
  if (gap > 0) await sleep(gap);
  lastStart = Date.now();
}
function release() {
  running--;
  waiting.shift()?.();
}
/** Nothing is with the AI and nothing waits for it: the moment for background work. */
export const aiQuiet = () => running === 0 && waiting.length === 0;

/** What the moderator page shows about the AI: model in use, last error, totals, how long a call takes. */
export const aiStatus = { model: '', lastOk: 0, lastError: '', lastErrorAt: 0, ok: 0, failed: 0, fallbacks: 0, lastMs: 0, avgMs: 0 };

/**
 * Models that answered "busy" (429 / 5xx) or timed out lately are skipped for a while: at busy hours Gemini's newest
 * model refuses most calls, and asking it first every time added its refusal (and a retry) to every review.
 */
const busyUntil = new Map<string, number>();
const BUSY_SKIP_MS = 10 * 60_000;
const markBusy = (m: string) => busyUntil.set(m, Date.now() + BUSY_SKIP_MS);
const isBusy = (m: string) => (busyUntil.get(m) ?? 0) > Date.now();
/**
 * Every model refused within one call: the key or the provider is overloaded, and trying the next model only adds requests to
 * the pile. Until this time nothing urgent asks again, and work that can wait is turned away at once.
 */
let allBusyUntil = 0;
const ALL_BUSY_MS = 30_000;
const OVERLOADED = 'AI đang quá tải – hệ thống sẽ tự duyệt lại sau ít phút';

/** Result of the last AI key check (shown in /api/health; the key itself never appears). */
export const aiKeyCheck = { checkedAt: 0, ok: null as boolean | null, status: 0, detail: '' };

/** Cheap check that the AI key is accepted: lists the models (no tokens used). */
export async function checkAiKey(): Promise<void> {
  if (!config.aiApiKey) {
    Object.assign(aiKeyCheck, { checkedAt: Date.now(), ok: null, status: 0, detail: 'AI_API_KEY not set' });
    return;
  }
  try {
    const res = await fetch(`${base()}/models`, { headers: headers(), signal: AbortSignal.timeout(10_000) });
    const detail = res.ok ? '' : (await res.text()).split(config.aiApiKey).join('***').replace(/\s+/g, ' ').slice(0, 220);
    Object.assign(aiKeyCheck, { checkedAt: Date.now(), ok: res.ok, status: res.status, detail });
  } catch (err) {
    Object.assign(aiKeyCheck, { checkedAt: Date.now(), ok: false, status: 0, detail: (err as Error).name });
  }
}

export async function resolveModel(wanted: string): Promise<string> {
  if (resolved?.wanted === wanted) return resolved.model;
  let p = resolving.get(wanted);
  if (!p) {
    p = (async () => {
      // "auto" (default): always the newest flash model – free model line-ups are retired every few months.
      if (wanted === 'auto') return (await newestFlash()) ?? 'gemini-flash-latest';
      return wanted;
    })().then((m) => {
      resolved = { wanted, model: m };
      resolving.delete(wanted);
      return m;
    });
    resolving.set(wanted, p);
  }
  return p;
}

/**
 * One JSON-only completion with images. Busy / rate-limited answers (429, 500, 502, 503, 504) and network errors are
 * retried with growing pauses; if the model stays overloaded the request moves to the next available model.
 */
export async function compatJson(opts: {
  model: string;
  system: string;
  schema: object;
  images: { mime: ImageMime; data: Buffer }[];
  text: string;
  timeoutMs?: number;
  /** work that can wait: turned away at once while the AI is overloaded, so it never competes with the review of reports */
  lowPriority?: boolean;
}): Promise<{ text: string; model: string }> {
  await slot();
  const started = Date.now();
  try {
    const r = await compatJsonNow(opts);
    aiStatus.ok++;
    aiStatus.lastOk = Date.now();
    aiStatus.model = r.model;
    aiStatus.lastMs = Date.now() - started;
    aiStatus.avgMs = Math.round(aiStatus.avgMs ? aiStatus.avgMs * 0.8 + aiStatus.lastMs * 0.2 : aiStatus.lastMs);
    console.log(`[ai] ${(aiStatus.lastMs / 1000).toFixed(1)} s ${r.model}`);
    return r;
  } catch (err) {
    aiStatus.failed++;
    aiStatus.lastError = (err as Error).message;
    aiStatus.lastErrorAt = Date.now();
    throw err;
  } finally {
    release();
  }
}

async function compatJsonNow(opts: {
  model: string;
  system: string;
  schema: object;
  images: { mime: ImageMime; data: Buffer }[];
  text: string;
  timeoutMs?: number;
  /** work that can wait: turned away at once while the AI is overloaded, so it never competes with the review of reports */
  lowPriority?: boolean;
}): Promise<{ text: string; model: string }> {
  const cooling = allBusyUntil - Date.now();
  if (cooling > 0) {
    if (opts.lowPriority) throw new CompatAiError(OVERLOADED);
    await sleep(cooling); // a report's review waits out the pause instead of adding to the pile
  }
  let model = await resolveModel(opts.model);
  let fallbacks: string[] | null = null;
  if (isBusy(model)) {
    // still marked busy: go straight to the first available fallback
    fallbacks = await fallbackModels([model]);
    model = fallbacks.find((m) => !isBusy(m)) ?? model;
  }
  const content: object[] = [];
  opts.images.forEach((img, i) => {
    content.push({ type: 'text', text: `Photo ${i + 1}:` });
    content.push({ type: 'image_url', image_url: { url: `data:${img.mime};base64,${img.data.toString('base64')}` } });
  });
  content.push({ type: 'text', text: opts.text });
  const instructions = `${opts.system}\n\nAnswer with ONE JSON object only (no markdown), matching this JSON Schema exactly:\n${JSON.stringify(opts.schema)}`;
  const bodyFor = (m: string) =>
    /gemma/i.test(m)
      ? JSON.stringify({ model: m, temperature: 0, messages: [{ role: 'user', content: [{ type: 'text', text: instructions }, ...content] }] })
      : JSON.stringify({
          model: m,
          temperature: 0,
          ...(reasoning ? { reasoning_effort: reasoning } : {}),
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: instructions },
            { role: 'user', content },
          ],
        });
  // Gemini "thinks" at length by default (10–30 s per photo review); a short think is plenty for this yes/no check.
  // Endpoints that do not know the field answer 400 once, then it is left out.
  let reasoning: string | null = config.aiReasoning === 'off' ? null : config.aiReasoning;
  let switchedModel = false;
  let busyOnModel = 0;
  const tried = new Set<string>([model]);
  for (let attempt = 0; attempt < 10; attempt++) {
    let res: Response;
    try {
      // a photo check with a short think answers in a few seconds; 30 s means the model is stuck (long text asks for more)
      res = await fetch(`${base()}/chat/completions`, { method: 'POST', headers: headers(), body: bodyFor(model), signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000) });
    } catch (err) {
      if (attempt >= 5) throw new CompatAiError(`Không kết nối được AI: ${(err as Error).message}`);
      if ((err as Error).name === 'TimeoutError') {
        // stuck model: try another one instead of waiting on it again
        markBusy(model);
        fallbacks ??= await fallbackModels([...tried]);
        const next = fallbacks.find((m) => !tried.has(m) && !isBusy(m));
        if (next) {
          console.warn(`[ai] "${model}" timed out, using "${next}"`);
          aiStatus.fallbacks++;
          model = next;
          tried.add(next);
          continue;
        }
      }
      await sleep(1000 * (attempt + 1));
      continue;
    }
    if ([429, 500, 502, 503, 504].includes(res.status)) {
      await res.text().catch(() => '');
      busyOnModel++;
      markBusy(model);
      if (busyOnModel >= 1) {
        // overloaded: move to another model of the same provider
        fallbacks ??= await fallbackModels([...tried]);
        const next = fallbacks.find((m) => !tried.has(m) && !isBusy(m));
        if (next) {
          console.warn(`[ai] "${model}" busy (${res.status}), using "${next}" for this review`);
          aiStatus.fallbacks++;
          model = next;
          tried.add(next);
          busyOnModel = 0;
          continue;
        }
      }
      // no other model left to ask: pause everyone's requests for a while, then wait here and ask this one again
      const wait = Math.min(20, Number(res.headers.get('retry-after')) || [2, 5, 10, 20][Math.min(3, busyOnModel - 1)]);
      allBusyUntil = Date.now() + Math.max(ALL_BUSY_MS, wait * 1000);
      if (opts.lowPriority) throw new CompatAiError(OVERLOADED);
      await sleep(wait * 1000);
      continue;
    }
    if (res.status === 404 || res.status === 400) {
      const errText = await res.text();
      if (res.status === 400 && reasoning && /reasoning|thinking/i.test(errText)) {
        reasoning = null;
        continue;
      }
      // Retired model ("no longer available ... use models/X"): switch to the suggested / newest model and retry.
      if (res.status === 404 && /model/i.test(errText)) busyUntil.set(model, Date.now() + 24 * 3_600_000); // retired: never asked again today
      if (!switchedModel && /model/i.test(errText)) {
        switchedModel = true;
        const suggested = /use (?:models\/)?([\w.-]*flash[\w.-]*)/i.exec(errText)?.[1];
        const next = suggested ?? (await newestFlash([model]));
        if (next && next !== model) {
          console.warn(`[ai] model "${model}" unavailable, switching to "${next}"`);
          if (resolved?.model === model) resolved = { wanted: opts.model, model: next }; // only the main model's replacement is kept
          model = next;
          continue;
        }
      }
      throw new CompatAiError(`AI ${res.status}: ${errText.slice(0, 200)}`);
    }
    if (!res.ok) throw new CompatAiError(res.status === 401 || res.status === 403 ? 'Sai hoặc hết hạn AI_API_KEY' : `AI ${res.status}: ${(await res.text()).slice(0, 160)}`);
    const j = (await res.json()) as { choices?: { message?: { content?: string | null }; finish_reason?: string }[]; model?: string };
    const choice = j.choices?.[0];
    if (choice?.finish_reason === 'content_filter') throw new CompatAiError('AI từ chối đánh giá nội dung này');
    const text = (choice?.message?.content ?? '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    if (!text) throw new CompatAiError('AI không trả về kết quả');
    allBusyUntil = 0;
    return { text, model: j.model ?? model };
  }
  throw new CompatAiError(OVERLOADED);
}
