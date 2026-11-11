import './setup.ts';
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { groupSchema, groupSite, infoExportHtml } from '../src/group-site.ts';
import { DEFAULT_CONTENT } from '../../web/src/team/data.ts';
import { initStore } from '../src/store/index.ts';

before(async () => {
  await initStore();
});

const content = (extra: object = {}) => groupSchema.parse({ ...DEFAULT_CONTENT, ...extra });

test('the product page texts and the links are accepted, and links must be https', () => {
  const ok = content({ page: { stats: [{ v: '12', label: 'lines' }], statsSub: 'x', endTitle: 'a\nb' }, links: [{ title: 'Report', url: 'https://example.com/r.pdf' }] });
  assert.equal(ok.page?.stats[0].v, '12');
  assert.throws(() => content({ links: [{ title: 'x', url: 'http://example.com' }] }));
  assert.throws(() => content({ page: { stats: Array.from({ length: 9 }, () => ({ v: '1', label: 'x' })), statsSub: '', endTitle: '' } }));
  assert.ok(content(), 'content saved before these fields existed still passes');
});

test('the HTML export carries the saved content, cannot close its own script, and leaves an unreadable photo path alone', async () => {
  await groupSite.set(content({ page: { stats: [], statsSub: 'Mô tả </script><b>x</b>', endTitle: '' }, photos: [{ src: `/uploads/${'a'.repeat(32)}.jpg`, caption: '' }] }), 'test');
  const html = await infoExportHtml('<head><!--HLSG_SNAPSHOT--></head><script type="module">1</script>', [{ id: 'm1' }]);
  assert.match(html, /window\.__HLSG_SNAPSHOT__=/);
  assert.ok(html.includes('Mô tả ' + String.fromCharCode(92) + 'u003c/script>'), 'the < of a closing tag is escaped');
  assert.equal(html.split('</script>').length, 3, 'only the two real script elements end');
  assert.ok(html.includes('"id":"m1"'), 'the metro list is in');
  assert.ok(!html.includes('<!--HLSG_SNAPSHOT-->'));
});

test('the built-in minutes, progress and the bundled meeting photo pass the schema; a bad status is refused', () => {
  const ok = content();
  assert.ok((ok.sessions?.length ?? 0) >= 5);
  assert.ok(ok.sessions?.some((s) => s.photo === './team/hop-5.jpg'));
  assert.ok(ok.members.every((m) => m.studentId && m.contact));
  const items = ok.progress!.items;
  assert.throws(() => content({ progress: { asOf: '', note: '', items: [{ ...items[0], status: 'maybe' }] } }));
  assert.throws(() => content({ sessions: [{ ...ok.sessions![0], photo: './team/../x.jpg' }] }));
});
