import './setup.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const PNG = { mime: 'image/png' as const, data: Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex') };
const report = { type: 'construction' as const, title: 'Rào chắn metro', description: 'Thi công ga', lat: 10.77, lng: 106.7, line: null, severity: 'medium' as const };
const ctx = { reporterTrust: 0.5, reporterDistanceKm: 0.1, nearbyActive: [], photoReusedFromRejected: false };

test('free OpenAI-compatible AI (Gemini): picks an available model, parses the verdict, fails closed on junk', async () => {
  process.env.AI_API_KEY = 'test-key';
  const { config } = await import('../src/config.ts');
  Object.assign(config, { aiApiKey: 'test-key', aiModel: 'gemini-old-flash', aiVerifierModel: 'gemini-old-flash', aiEnabled: true });
  const calls: { url: string; body?: { model: string; messages: { content: unknown }[] } }[] = [];
  let reply: string = JSON.stringify({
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
  let first429 = true;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (u.endsWith('/models'))
      return new Response(JSON.stringify({ data: [{ id: 'models/gemini-9.0-flash' }, { id: 'models/gemini-9.5-flash' }, { id: 'models/gemini-9.5-flash-lite' }, { id: 'models/text-embedding' }] }));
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
    assert.equal(chat.length, 2, 'retried once after 429');
    assert.equal(chat[1].body!.model, 'gemini-9.5-flash', 'unknown model replaced by the newest non-lite flash');
    assert.match(JSON.stringify(chat[1].body!.messages[1].content), /data:image\/png;base64,/);

    reply = '{"decision":"approve"}'; // missing fields -> must not auto-approve
    const bad = await aiReview(report, [PNG], ctx);
    assert.equal(bad?.decision, 'uncertain');

    reply = JSON.stringify({ agree: true, confidence: 0.9, concerns: [] });
    assert.deepEqual(await aiVerify(report, [PNG]), { agree: true, confidence: 0.9, concerns: [] });
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.AI_API_KEY;
    Object.assign(config, { aiApiKey: '' });
  }
});
