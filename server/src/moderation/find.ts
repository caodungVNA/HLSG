import { normalize } from '../search.js';
import { REPORT_TYPES, type Report } from '../types.js';

/**
 * Moderator search over reports: every word typed must appear somewhere, without caring about Vietnamese marks ("tran hung dao"
 * finds "Trần Hưng Đạo"), across the texts in both languages, the kind of report, its id and who sent it.
 */
export function reportMatches(r: Report, query: string): boolean {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const kind = REPORT_TYPES[r.type];
  const hay = normalize(
    [
      r.title,
      r.description,
      r.i18n?.vi?.title,
      r.i18n?.vi?.description,
      r.i18n?.en?.title,
      r.i18n?.en?.description,
      kind?.label,
      kind?.labelEn,
      r.reviewNote,
      r.reviewedBy,
      r.id,
      r.deviceId,
    ]
      .filter(Boolean)
      .join(' '),
  );
  return words.every((w) => hay.includes(w));
}
