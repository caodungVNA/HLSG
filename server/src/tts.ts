/**
 * Spoken directions in a real Vietnamese voice for devices that have none.
 *
 * Browsers and phones read text with the voices installed on the device. Many have no Vietnamese voice (Chrome on
 * Windows, Samsung's own speech engine, older Android), and then Vietnamese text comes out in an English accent. The
 * clients use the device's Vietnamese voice when there is one and otherwise play the MP3 this endpoint returns.
 *
 * Source: the public text-to-speech of Google Translate (no key; up to ~200 characters a request, so longer text is
 * cut at word boundaries and the MP3 pieces are joined, which MP3 allows). Answers are kept in memory: navigation
 * says the same short phrases over and over.
 */
const MAX_TEXT = 400;
const PIECE = 180;
const CACHE_MAX = 400;
const cache = new Map<string, Buffer>();

function pieces(text: string): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > PIECE) {
    const cut = Math.max(rest.lastIndexOf(', ', PIECE), rest.lastIndexOf('. ', PIECE), rest.lastIndexOf(' ', PIECE));
    const at = cut > 40 ? cut + 1 : PIECE;
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) out.push(rest);
  return out;
}

async function fetchPiece(text: string, lang: 'vi' | 'en'): Promise<Buffer> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(text)}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(6000) });
  if (!r.ok || !(r.headers.get('content-type') ?? '').includes('audio')) throw new Error(`tts ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

/** MP3 of [text] read in [lang]; throws when the voice service cannot be reached. */
export async function speech(text: string, lang: 'vi' | 'en'): Promise<Buffer> {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
  const key = `${lang}:${clean}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit); // most recently used last
    return hit;
  }
  const parts = await Promise.all(pieces(clean).map((p) => fetchPiece(p, lang)));
  const mp3 = Buffer.concat(parts);
  cache.set(key, mp3);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
  return mp3;
}
