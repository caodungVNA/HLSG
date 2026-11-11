import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const PNG = { mime: 'image/png' as const, data: Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex') };
const report = { type: 'construction' as const, title: 'Rào chắn metro', description: 'Thi công ga', lat: 10.77, lng: 106.7, line: null, severity: 'medium' as const };
const ctx = { reporterTrust: 0.5, reporterDistanceKm: 0.1, nearbyActive: [], photoReusedFromRejected: false };

test('free OpenAI-compatible AI (Gemini): survives a retired model and a rate limit, parses, fails closed on junk', async () => {
  const { config } = await import('../src/config.ts');
  Object.assign(config, { aiApiKey: 'test-key', aiModel: 'gemini-old-flash', aiVerifierModel: 'gemini-old-flash', aiEnabled: true });
  const calls: { url: string; body?: { model: string; messages: { content: unknown }[] } }[] = [];
  let reply = JSON.stringify({
    decision: 'approve',
    confidence: 0.93,
    detected_type: 'construction',
    matches_reported_type: true,
    photo_shows_road_scene: true,
    suspicious_signals: [],
    reasons: ['Rào chắn công trường rõ ràng'],
    suggested_title: 'Thi công metro',
    suggested_severity: 'medium',
  });
  let first404 = true;
  let first429 = true;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (u.endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'models/gemini-9.5-flash' }] }));
    if (first404) {
      first404 = false;
      // what Google answered in production for a retired model
      return new Response(
        '[{"error":{"code":404,"message":"This model models/gemini-old-flash is no longer available to new users. Please update your code to use models/gemini-9.5-flash for the latest features"}}]',
        { status: 404 },
      );
    }
    if (first429) {
      first429 = false;
      return new Response('slow down', { status: 429, headers: { 'retry-after': '0' } });
    }
    return new Response(JSON.stringify({ model: 'gemini-9.5-flash', choices: [{ message: { content: '```json\n' + reply + '\n```' }, finish_reason: 'stop' }] }));
  }) as typeof fetch;
  try {
    const { aiReview, aiVerify } = await import('../src/moderation/ai.ts');
    const v = await aiReview(report, [PNG], ctx);
    assert.equal(v?.decision, 'approve');
    assert.equal(v?.model, 'gemini-9.5-flash');
    const chat = calls.filter((c) => c.url.endsWith('/chat/completions'));
    assert.equal(chat.length, 3, 'retired model -> switch, then one retry after the rate limit');
    assert.equal(chat[0].body!.model, 'gemini-old-flash');
    assert.equal(chat[2].body!.model, 'gemini-9.5-flash', 'switched to the model Google suggested');
    assert.match(JSON.stringify(chat[2].body!.messages[1].content), /data:image\/png;base64,/);

    reply = '{"decision":"approve"}'; // missing fields -> must not auto-approve
    const bad = await aiReview(report, [PNG], ctx);
    assert.equal(bad?.decision, 'uncertain');

    reply = JSON.stringify({ agree: true, confidence: 0.9, concerns: [] });
    assert.deepEqual(await aiVerify(report, [PNG]), { agree: true, confidence: 0.9, concerns: [], concerns_en: [] });
  } finally {
    globalThis.fetch = realFetch;
    Object.assign(config, { aiApiKey: '' });
  }
});

test('AI_MODEL=auto picks the newest general flash model the endpoint lists', async () => {
  const { config } = await import('../src/config.ts');
  Object.assign(config, { aiApiKey: 'k' });
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        data: [{ id: 'models/gemini-3.8-flash' }, { id: 'models/gemini-4.0-flash-lite' }, { id: 'models/gemini-2.5-flash' }, { id: 'models/gemini-4.0-flash-preview' }],
      }),
    )) as typeof fetch;
  try {
    const { resolveModel } = await import('../src/moderation/ai-compat.ts');
    assert.equal(await resolveModel('auto'), 'gemini-3.8-flash');
  } finally {
    globalThis.fetch = realFetch;
    Object.assign(config, { aiApiKey: '' });
  }
});

test('AI overloaded (503 "high demand"): moves to another model at once instead of waiting', async () => {
  const { config } = await import('../src/config.ts');
  Object.assign(config, { aiApiKey: 'test-key', aiModel: 'gemini-busy-flash', aiBaseUrl: 'https://ai.example/v1' });
  const { compatJson } = await import('../src/moderation/ai-compat.ts');
  const used: string[] = [];
  const realFetch = globalThis.fetch;
  const realTimeout = globalThis.setTimeout;
  // no real waiting in the test
  globalThis.setTimeout = ((fn: () => void) => realTimeout(fn, 0)) as typeof setTimeout;
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    if (u.endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'models/gemini-busy-flash' }, { id: 'models/gemini-9-flash-lite' }] }));
    const model = JSON.parse(String(init?.body)).model as string;
    used.push(model);
    if (model === 'gemini-busy-flash') return new Response('{"error":{"code":503,"message":"high demand"}}', { status: 503 });
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' }, finish_reason: 'stop' }], model }));
  }) as typeof fetch;
  try {
    const r = await compatJson({ model: 'gemini-busy-flash', system: 's', schema: {}, images: [], text: 't' });
    assert.equal(r.text, '{"ok":true}');
    assert.equal(r.model, 'gemini-9-flash-lite');
    assert.deepEqual(used, ['gemini-busy-flash', 'gemini-9-flash-lite']);
  } finally {
    globalThis.fetch = realFetch;
    globalThis.setTimeout = realTimeout;
  }
});

test('Gemini is asked for a short think (fast reviews); an endpoint that rejects the field is retried without it', async () => {
  const { config } = await import('../src/config.ts');
  Object.assign(config, { aiApiKey: 'test-key', aiModel: 'gemini-x-flash', aiBaseUrl: 'https://ai.example/v1', aiReasoning: 'low' });
  const { compatJson } = await import('../src/moderation/ai-compat.ts');
  const sent: (string | undefined)[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: string | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    sent.push(body.reasoning_effort);
    if (sent.length === 1) return new Response('{"error":{"message":"Unknown name reasoning_effort"}}', { status: 400 });
    return new Response(JSON.stringify({ choices: [{ message: { content: '{}' }, finish_reason: 'stop' }], model: body.model }));
  }) as typeof fetch;
  try {
    await compatJson({ model: 'gemini-x-flash', system: 's', schema: {}, images: [], text: 't' });
    assert.deepEqual(sent, ['low', undefined]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a model that just answered "busy" is skipped by the next reviews (no wasted call before the fallback)', async () => {
  const { config } = await import('../src/config.ts');
  Object.assign(config, { aiApiKey: 'test-key', aiModel: 'gemini-hot-flash', aiBaseUrl: 'https://ai.example/v1', aiReasoning: 'low' });
  const { compatJson } = await import('../src/moderation/ai-compat.ts');
  const used: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    if (String(url).endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'models/gemini-hot-flash' }, { id: 'models/gemini-cool-flash' }] }));
    const model = JSON.parse(String(init?.body)).model as string;
    used.push(model);
    if (model === 'gemini-hot-flash') return new Response('{"error":{"code":503}}', { status: 503 });
    return new Response(JSON.stringify({ choices: [{ message: { content: '{}' }, finish_reason: 'stop' }], model }));
  }) as typeof fetch;
  try {
    await compatJson({ model: 'gemini-hot-flash', system: 's', schema: {}, images: [], text: 't' });
    await compatJson({ model: 'gemini-hot-flash', system: 's', schema: {}, images: [], text: 't' });
    assert.deepEqual(used, ['gemini-hot-flash', 'gemini-cool-flash', 'gemini-cool-flash']);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('every model refusing: work that can wait is turned away, and stops asking until the pause is over', async () => {
  const { config } = await import('../src/config.ts');
  Object.assign(config, { aiApiKey: 'test-key', aiModel: 'gemini-main-flash', aiEnabled: true });
  let chat = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL) => {
    if (String(url).endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'models/gemini-main-flash' }, { id: 'models/gemini-b-flash' }, { id: 'models/gemini-c-flash' }] }));
    chat++;
    return new Response('quota', { status: 429, headers: { 'retry-after': '0' } });
  }) as typeof fetch;
  try {
    const { compatJson } = await import('../src/moderation/ai-compat.ts');
    const ask = () => compatJson({ model: 'gemini-main-flash', system: 's', schema: {}, images: [], text: 't', lowPriority: true });
    await assert.rejects(ask(), /quá tải/);
    const used = chat;
    assert.ok(used <= 3, `one pass over the models, not a retry storm (${used})`);
    await assert.rejects(ask(), /quá tải/);
    await assert.rejects(ask(), /quá tải/);
    assert.equal(chat, used, 'while the AI is overloaded the next requests are not even sent');
  } finally {
    globalThis.fetch = realFetch;
  }
});
