import { useEffect, useState } from 'react';

/**
 * A word that changes every few seconds with a short slide-up (CSS only – no animation library on the map page).
 * Screen readers get the whole list once instead of a moving word.
 */
export function RotatingWords({ words, interval = 2600 }: { words: string[]; interval?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setI((n) => (n + 1) % words.length);
    }, interval);
    return () => window.clearInterval(id);
  }, [words.length, interval]);
  return (
    <span className="rotating-words">
      <span className="sr-only">{words.join(', ')}</span>
      <span key={i} className="rotating-words__word" aria-hidden="true">
        {words[i]}
      </span>
    </span>
  );
}
