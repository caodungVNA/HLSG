import { z } from 'zod';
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
  .refine((u) => /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u), 'uploaded photo or https link');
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
    activities: z.array(z.object({ date: line(40), title: line(140), text: line(800) }).strict()).max(40),
    rules: z.array(line(400)).max(20),
    violations: z.array(line(400)).max(10),
    channels: z.array(z.object({ channel: line(80), known: z.boolean(), use: line(200) }).strict()).max(12),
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
