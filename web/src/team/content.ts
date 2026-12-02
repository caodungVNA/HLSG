import { useEffect, useState } from 'react';
import { SNAPSHOT } from '../lib/snapshot';
import type { GroupContent } from './data';

/**
 * On incident404.com (and local dev) the API is same-origin; the GitLab Pages copy and the standalone HTML file
 * (opened from a disk) read it, and the uploaded photos, from the live site.
 */
export const API_BASE =
  /\.gitlab\.io$/.test(window.location.hostname) || window.location.protocol === 'file:' || SNAPSHOT ? 'https://trackerrt.n1.tinhgon.xyz' : '';

/** Uploaded photos are stored as /uploads/…; the Pages copy needs the full address. */
export const media = (src: string) => (src.startsWith('/uploads/') ? API_BASE + src : src.startsWith('./') && API_BASE ? `${API_BASE}/info/${src.slice(2)}` : src);

const CACHE = 'hlsg.group';

/**
 * The content moderators saved in /mod, or null while nobody has (then the caller shows the built-in defaults in the
 * chosen language). A copy kept for the session makes the first paint instant; the network answer replaces it.
 */
export function useSavedContent(): GroupContent | null {
  const [content, setContent] = useState<GroupContent | null>(() => {
    if (SNAPSHOT) return SNAPSHOT.group;
    try {
      const c = sessionStorage.getItem(CACHE);
      if (c) return JSON.parse(c) as GroupContent;
    } catch {
      /* private mode */
    }
    return null;
  });
  useEffect(() => {
    if (SNAPSHOT) return; // the standalone file: baked in, no API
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
