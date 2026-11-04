import type { GroupContent } from '../team/data';

/**
 * The standalone copy of /info (one HTML file, `npm run export:info`) cannot call the API when it is opened from a disk
 * or an e-mail, so the export bakes the live data in as `window.__HLSG_SNAPSHOT__`; the page reads it instead of
 * fetching. On incident404.com it is undefined.
 */
export interface Snapshot {
  /** when the data was taken (ISO) */
  at: string;
  group: GroupContent | null;
  metro: unknown[];
}

export const SNAPSHOT: Snapshot | undefined = (window as unknown as { __HLSG_SNAPSHOT__?: Snapshot }).__HLSG_SNAPSHOT__;
