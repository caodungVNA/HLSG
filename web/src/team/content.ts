import { useEffect, useState } from 'react';
import type { GroupContent } from './data';

/** On incident404.com (and local dev) the API is same-origin; the GitLab Pages copy reads it from the live site. */
export const API_BASE = /\.gitlab\.io$/.test(window.location.hostname) ? 'https://incident404.com' : '';

/** Uploaded photos are stored as /uploads/…; the Pages copy needs the full address. */
export const media = (src: string) => (src.startsWith('/uploads/') ? API_BASE + src : src);

const CACHE = 'hlsg.group';

/**
 * The content moderators saved in /mod, or null while nobody has (then the caller shows the built-in defaults in the
 * chosen language). A copy kept for the session makes the first paint instant; the network answer replaces it.
 */
export function useSavedContent(): GroupContent | null {
  const [content, setContent] = useState<GroupContent | null>(() => {
    try {
      const c = sessionStorage.getItem(CACHE);
      if (c) return JSON.parse(c) as GroupContent;
    } catch {
      /* private mode */
    }
    return null;
  });
  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/api/group`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { content: GroupContent | null } | null) => {
        if (!alive || !j) return;
        setContent(j.content);
        try {
          if (j.content) sessionStorage.setItem(CACHE, JSON.stringify(j.content));
          else sessionStorage.removeItem(CACHE);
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
