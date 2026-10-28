import { useEffect, useState } from 'react';
import { DEFAULT_CONTENT, type GroupContent } from './data';

/** On incident404.com (and local dev) the API is same-origin; the GitLab Pages copy reads it from the live site. */
export const API_BASE = /\.gitlab\.io$/.test(window.location.hostname) ? 'https://incident404.com' : '';

/** Uploaded photos are stored as /uploads/…; the Pages copy needs the full address. */
export const media = (src: string) => (src.startsWith('/uploads/') ? API_BASE + src : src);

const CACHE = 'hlsg.group';

/**
 * The group website content: what moderators saved in /mod, else the built-in defaults. A copy kept for the session
 * makes moving between pages instant; the network answer replaces it as soon as it arrives.
 */
export function useGroupContent(): GroupContent {
  const [content, setContent] = useState<GroupContent>(() => {
    try {
      const c = sessionStorage.getItem(CACHE);
      if (c) return JSON.parse(c) as GroupContent;
    } catch {
      /* private mode */
    }
    return DEFAULT_CONTENT;
  });
  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/api/group`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { content: GroupContent | null } | null) => {
        if (!alive || !j) return;
        const next = j.content ?? DEFAULT_CONTENT;
        setContent(next);
        try {
          sessionStorage.setItem(CACHE, JSON.stringify(next));
        } catch {
          /* ignore */
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return content;
}
