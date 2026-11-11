import { z } from 'zod';
import { loadStoredPhoto } from './moderation/photos.js';
import { store } from './store/index.js';

/**
 * Content of the group website (the group part of /info) that moderators edit in /mod: group info, members, activity photos, the
 * practice / team-work timeline, the prototype video, the rules and the communication plan. Nothing is stored until a
 * moderator saves; until then the site shows the defaults built into web/src/team/data.ts.
 */
const line = (max: number) => z.string().trim().max(max);
const optional = (max: number) => z.string().trim().max(max).nullable();
/** a photo uploaded through /mod (content-hash name in /uploads) or an https link */
const photo = z
  .string()
  .trim()
  .max(600)
  .refine((u) => /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(u) || /^\.\/team\/[\w-]{1,40}\.jpg$/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u), 'uploaded photo or https link');
/** the prototype video: a YouTube / Google Drive link or a direct https video file */
const videoLink = z.string().trim().max(600).regex(/^https:\/\/[^\s"'<>]+$/, 'https link');

export const groupSchema = z
  .object({
    group: z
      .object({
        name: line(80),
        course: line(160),
        school: line(160),
        lecturer: line(120),
        motto: line(200),
        intro: line(2000),
        groupPhoto: photo.nullable(),
      })
      .strict(),
    members: z
      .array(
        z
          .object({
            slug: z.string().regex(/^[a-z0-9-]{1,60}$/),
            name: line(80).min(1),
            role: line(120),
            part: line(400),
            did: z.array(line(400)).max(12),
            photo: photo.nullable(),
            studentId: optional(30),
            contact: optional(160),
            strengths: optional(400),
            accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          })
          .strict(),
      )
      .min(1)
      .max(8),
    video: z.object({ url: videoLink.nullable(), caption: line(300) }).strict(),
    photos: z.array(z.object({ src: photo, caption: line(200) }).strict()).max(24),
    activities: z.array(z.object({ date: line(40), title: line(140), text: line(800), photo: photo.nullable().optional() }).strict()).max(40),
    rules: z.array(line(400)).max(20),
    violations: z.array(line(400)).max(10),
    channels: z.array(z.object({ channel: line(80), known: z.boolean(), use: line(200) }).strict()).max(12),
    /** the product page's own texts; an empty value keeps the built-in text */
    page: z.object({ stats: z.array(z.object({ v: line(12), label: line(90) }).strict()).max(8), statsSub: line(500), endTitle: line(120) }).strict().optional(),
    /** documents and links shown under the sessions (https only) */
    /** meeting minutes (/bbhn) and progress (/tiendo) */
    sessions: z
      .array(
        z
          .object({
            date: line(40),
            time: line(40),
            place: line(160),
            online: z.boolean(),
            goal: line(500),
            results: z.array(line(600)).max(12),
            tasks: z.array(z.object({ who: line(60), what: line(200), when: line(40), result: line(200) }).strict()).max(14),
            photo: photo.nullable(),
            caption: line(200),
          })
          .strict(),
      )
      .max(24)
      .optional(),
    progress: z
      .object({
        asOf: line(40),
        note: line(300),
        items: z
          .array(
            z
              .object({ group: line(100), stt: line(10), name: line(160), owner: line(60), support: line(60), start: line(20), end: line(20), status: z.enum(['done', 'doing', 'todo']) })
              .strict(),
          )
          .max(80),
      })
      .strict()
      .optional(),
    links: z.array(z.object({ title: line(100).min(1), url: videoLink }).strict()).max(12).optional(),
  })
  .strict();

export type GroupContent = z.infer<typeof groupSchema>;
export interface StoredGroup {
  content: GroupContent;
  updatedAt: number;
  updatedBy: string | null;
}

const KEY = 'groupSite';
let cached: StoredGroup | null | undefined;

export const groupSite = {
  /** The saved content, or null while nobody has edited the site yet. */
  async get(): Promise<StoredGroup | null> {
    if (cached !== undefined) return cached;
    const v = (await store.settings.get(KEY)) as StoredGroup | null;
    cached = v && typeof v === 'object' && 'content' in v ? v : null;
    return cached;
  },
  async set(content: GroupContent, by: string | null): Promise<StoredGroup> {
    const next: StoredGroup = { content, updatedAt: Date.now(), updatedBy: by };
    await store.settings.set(KEY, next);
    cached = next;
    return next;
  },
};

/**
 * The /info page as one HTML file: `template` is the page built at deploy time (it holds <!--HLSG_SNAPSHOT-->), filled with the
 * saved content and the metro list. Uploaded photos are folded in as data: addresses so the file stands on its own.
 */
export async function infoExportHtml(template: string, metro: unknown): Promise<string> {
  const saved = await groupSite.get();
  let data = JSON.stringify({ at: new Date().toISOString(), group: saved?.content ?? null, metro });
  for (const url of new Set(data.match(/\/uploads\/[a-f0-9]{32}\.(?:jpg|png|webp)/g) ?? [])) {
    const p = await loadStoredPhoto(url).catch(() => null);
    if (p) data = data.split(url).join(`data:${p.mime};base64,${p.data.toString('base64')}`);
  }
  // nothing inside the data may close the script element
  const snap = `<script>window.__HLSG_SNAPSHOT__=${data.replace(/</g, '\\u003c')};</script>`;
  return template.replace('<!--HLSG_SNAPSHOT-->', () => snap);
}
