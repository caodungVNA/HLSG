/**
 * The HLSG mark: the clock tower and gates of Bến Thành Market in coral – the heart of Saigon and the central station of
 * metro line 1. Drawn by web/scripts/hlsg-mark.mjs into static SVG files, shown here as an image (one cached
 * file instead of 20 kB of strokes in every script bundle). Default: the paper tile (/icon.svg); pages served from a
 * sub-folder pass their own copy (`src="./favicon.svg"` on /info).
 */
export function HlsgMark({ size = 32, src = '/icon.svg', className }: { size?: number; src?: string; className?: string }) {
  return <img className={className} src={src} width={size} height={size} alt="" decoding="async" draggable={false} />;
}
