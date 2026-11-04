import { useEffect, useState, type CSSProperties } from 'react';

/*
 * The Bến Thành clock tower – the HLSG mark (geometry from web/scripts/hlsg-mark.mjs, 64 × 64 grid) – as live SVG: every
 * part is its own shape, so the /info opening can build the market up from the street, and the clock has two real
 * hands that show the time in Saigon.
 */

const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const arch = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y + h}V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2}V${y + h}Z`;

/** Hours and minutes in Saigon now, wherever the visitor is. */
export function saigonTime(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { h: n('hour') % 24, m: n('minute') };
}

export const clockText = ({ h, m }: { h: number; m: number }) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

/** Saigon time, refreshed every 20 s (enough for a clock without seconds). */
export function useSaigonTime() {
  const [t, setT] = useState(saigonTime);
  useEffect(() => {
    const id = window.setInterval(() => setT(saigonTime()), 20_000);
    return () => window.clearInterval(id);
  }, []);
  return t;
}

/** The hands' angles: the hour hand moves on with the minutes, like a real clock. */
export const handAngles = ({ h, m }: { h: number; m: number }) => ({ hour: ((h % 12) + m / 60) * 30, minute: m * 6 });

export function BenThanh({
  className = '',
  time,
  street = 'currentColor',
  paper = '#faf4ec',
}: {
  className?: string;
  time: { h: number; m: number };
  /** the street line: ink on paper, cream on the night scene */
  street?: string;
  paper?: string;
}) {
  const { hour, minute } = handAngles(time);
  return (
    <svg
      className={`bt ${className}`}
      viewBox="0 0 64 64"
      aria-hidden="true"
      style={{ '--hr': `${hour}deg`, '--mn': `${minute}deg` } as CSSProperties}
    >
      <g transform="translate(0 2)">
        <path className="bt__street" d="M2 52h60a1.3 1.3 0 0 1 0 2.6h-60a1.3 1.3 0 0 1 0-2.6Z" fill={street} />
        <path className="bt__part bt__wings" d={rect(5, 35, 54, 17)} />
        <path className="bt__part bt__cornice" d={rect(3.5, 32.5, 57, 3)} />
        <path className="bt__part bt__tower" d={rect(21, 18, 22, 34)} />
        <path className="bt__part bt__tcornice" d={rect(19, 14.5, 26, 4.5)} />
        <path className="bt__part bt__lantern" d={rect(26.5, 9, 11, 6)} />
        <path className="bt__part bt__spire" d={rect(30.5, 5, 3, 4.5)} />
        <path className="bt__open bt__gate" d={arch(26.5, 41.5, 11, 10.5)} fill={paper} />
        <path className="bt__open" d={arch(9.5, 40.5, 5.5, 6.5)} fill={paper} />
        <path className="bt__open" d={arch(49, 40.5, 5.5, 6.5)} fill={paper} />
        <circle className="bt__face" cx="32" cy="26.2" r="6.2" fill={paper} />
        {/* the hands turn about the centre of the face (32, 26.2) */}
        <rect className="bt__hand bt__hand--h" x="31.15" y="22.7" width="1.7" height="4.4" rx="0.85" />
        <rect className="bt__hand bt__hand--m" x="31.3" y="20.9" width="1.4" height="6.1" rx="0.7" />
      </g>
    </svg>
  );
}
