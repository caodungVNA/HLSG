import type { ReportType } from '../lib/api';

type P = { size?: number; className?: string };
const S = ({ size = 20, className, children }: P & { children: React.ReactNode }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const IconSearch = (p: P) => (
  <S {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </S>
);
export const IconRoute = (p: P) => (
  <S {...p}>
    <circle cx="6" cy="19" r="2.2" />
    <circle cx="18" cy="5" r="2.2" />
    <path d="M8.2 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.8" />
  </S>
);
export const IconLocate = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </S>
);
export const IconPlus = (p: P) => (
  <S {...p}>
    <path d="M12 5v14M5 12h14" />
  </S>
);
/** "Translate" glyph (文 + A) for the language picker. */
export const IconLanguage = (p: P) => (
  <S {...p}>
    <path d="M3 5h9M7.5 3v2" />
    <path d="M10 5c-.9 3.8-3.4 6.8-6.5 8.5" />
    <path d="M5.5 8.5c1.3 2.2 3.2 3.9 5.5 4.8" />
    <path d="m12.5 21 4.25-9.5L21 21" />
    <path d="M14 17.6h5.5" />
  </S>
);
export const IconClose = (p: P) => (
  <S {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </S>
);
export const IconSwap = (p: P) => (
  <S {...p}>
    <path d="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3" />
  </S>
);
export const IconLayers = (p: P) => (
  <S {...p}>
    <path d="m12 3 9 5-9 5-9-5 9-5Z" />
    <path d="m3 13 9 5 9-5" />
  </S>
);
export const IconVolume = ({ off, ...p }: P & { off?: boolean }) => (
  <S {...p}>
    <path d="M4 9v6h4l5 4V5L8 9H4Z" />
    {off ? <path d="m17 9 5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
  </S>
);
export const IconMenu = (p: P) => (
  <S {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </S>
);
export const IconChat = (p: P) => (
  <S {...p}>
    <path d="M5 18.5V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8l-3 2.5Z" />
    <path d="M9 9h6M9 12h4" />
  </S>
);
export const IconUser = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20a7 7 0 0 1 14 0" />
  </S>
);
export const IconCamera = (p: P) => (
  <S {...p}>
    <path d="M4 8h3l1.5-2h7L17 8h3v11H4V8Z" />
    <circle cx="12" cy="13" r="3.5" />
  </S>
);
export const IconCheck = (p: P) => (
  <S {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </S>
);
export const IconThumbDown = (p: P) => (
  <S {...p}>
    <path d="M7 14V4M7 14l4 6c1.5 0 2.5-1 2.2-2.5L12.5 14H18a2 2 0 0 0 2-2.3l-1-5.5A2 2 0 0 0 17 4H7" />
  </S>
);
export const IconSun = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </S>
);
export const IconMoon = (p: P) => (
  <S {...p}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </S>
);
export const IconShield = (p: P) => (
  <S {...p}>
    <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </S>
);
export const IconPen = (p: P) => (
  <S {...p}>
    <path d="m4 20 1-4L16 5l3 3L8 19l-4 1Z" />
    <path d="m14 7 3 3" />
  </S>
);
export const IconMap = (p: P) => (
  <S {...p}>
    <path d="m9 4-5 2v14l5-2 6 2 5-2V4l-5 2-6-2Z" />
    <path d="M9 4v14M15 6v14" />
  </S>
);
export const IconUndo = (p: P) => (
  <S {...p}>
    <path d="M9 6 4 11l5 5" />
    <path d="M4 11h10a5 5 0 0 1 0 10h-3" />
  </S>
);
/** The Android robot's head (downloads on Google Play). */
export const IconAndroid = (p: P) => (
  <S {...p}>
    <path d="M4.5 17.5v-3a7.5 7.5 0 0 1 15 0v3Z" />
    <path d="M7 7.5 5.5 5M17 7.5 18.5 5" />
    <path d="M9 13.5h.01M15 13.5h.01" strokeWidth={2.6} />
  </S>
);
export const IconTrophy = (p: P) => (
  <S {...p}>
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
    <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />
  </S>
);
/** Metro construction progress: a metro train front over a progress bar (same drawing in the Android and Wear apps). */
export const IconMetroProgress = (p: P) => (
  <S {...p}>
    <rect x="5.5" y="2.5" width="13" height="13.5" rx="4" />
    <rect x="8" y="5.5" width="8" height="4" rx="1.2" />
    <path d="M9 12.7h.01M15 12.7h.01" strokeWidth={2.4} />
    <path d="M4 20.5h16" opacity={0.35} />
    <path d="M4 20.5h10.5" />
  </S>
);
export const IconTrash = (p: P) => (
  <S {...p}>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  </S>
);
export const IconSliders = (p: P) => (
  <S {...p}>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </S>
);
export const IconRefresh = (p: P) => (
  <S {...p}>
    <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" />
  </S>
);

/** Maneuver arrows for turn-by-turn. */
export function ManeuverIcon({ maneuver, size = 40 }: { maneuver: string; size?: number }) {
  const rot: Record<string, number> = {
    straight: 0,
    depart: 0,
    slight_right: 35,
    right: 90,
    sharp_right: 135,
    slight_left: -35,
    left: -90,
    sharp_left: -135,
  };
  if (maneuver === 'uturn')
    return (
      <S size={size}>
        <path d="M8 20V9a4 4 0 0 1 8 0v4" />
        <path d="m13 10 3 3 3-3" />
      </S>
    );
  if (maneuver === 'arrive')
    return (
      <S size={size}>
        <path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10Z" />
        <circle cx="12" cy="11" r="2.2" />
      </S>
    );
  const r = rot[maneuver] ?? 0;
  return (
    <S size={size}>
      <g transform={`rotate(${r} 12 12)`}>
        <path d="M12 21V5" />
        <path d="m6.5 10.5 5.5-5.5 5.5 5.5" />
      </g>
    </S>
  );
}

/** Glyphs used inside map pins and report chips. Each type has a distinct silhouette, not just a colour. */
export function ReportGlyph({ type, size = 18 }: { type: ReportType; size?: number }) {
  switch (type) {
    case 'construction':
      return (
        <S size={size}>
          <path d="M3 20h18M6 20l3-12h6l3 12" />
          <path d="M7.5 14h9M8.5 10h7" />
        </S>
      );
    case 'metro_works':
      return (
        <S size={size}>
          <rect x="6" y="3.5" width="12" height="13" rx="3" />
          <path d="M6 11h12M9 20l-2 1.5M15 20l2 1.5M9 16.5 8 20M15 16.5l1 3.5" />
          <circle cx="9.5" cy="13.8" r=".6" fill="currentColor" />
          <circle cx="14.5" cy="13.8" r=".6" fill="currentColor" />
        </S>
      );
    case 'closure':
      return (
        <S size={size}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M7.5 12h9" strokeWidth={3} />
        </S>
      );
    case 'accident':
      return (
        <S size={size}>
          <path d="M12 3.5 21 19H3L12 3.5Z" />
          <path d="M12 10v4M12 16.5v.5" />
        </S>
      );
    case 'jam':
      return (
        <S size={size}>
          <rect x="3" y="9" width="8" height="6" rx="1.5" />
          <rect x="13" y="9" width="8" height="6" rx="1.5" />
          <path d="M5 17.5h.5M9 17.5h.5M15 17.5h.5M19 17.5h.5" />
        </S>
      );
    case 'flood':
      return (
        <S size={size}>
          <path d="M3 15c2 0 2-1.5 4.5-1.5S10 15 12 15s2-1.5 4.5-1.5S19 15 21 15" />
          <path d="M3 19c2 0 2-1.5 4.5-1.5S10 19 12 19s2-1.5 4.5-1.5S19 19 21 19" />
          <path d="M12 3s-3.5 4-3.5 6.5a3.5 3.5 0 0 0 7 0C15.5 7 12 3 12 3Z" />
        </S>
      );
    case 'police':
      return (
        <S size={size}>
          <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" />
          <path d="m12 8 1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 14l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4L12 8Z" />
        </S>
      );
    case 'speed_camera':
      return (
        <S size={size}>
          <path d="M4 8h3l1.5-2h7L17 8h3v10H4V8Z" />
          <circle cx="12" cy="13" r="3.2" />
        </S>
      );
    case 'map_edit':
      return (
        <S size={size}>
          <path d="m4 20 1-4L16 5l3 3L8 19l-4 1Z" />
        </S>
      );
    default:
      return (
        <S size={size}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5v5.5M12 16v.5" />
        </S>
      );
  }
}

export const TYPE_COLOR: Record<ReportType, string> = {
  construction: '#f59e0b',
  metro_works: '#f97316',
  closure: '#ef4444',
  accident: '#e11d48',
  jam: '#a855f7',
  flood: '#0ea5e9',
  hazard: '#eab308',
  police: '#3b82f6',
  speed_camera: '#be123c',
  map_edit: '#14b8a6',
};
