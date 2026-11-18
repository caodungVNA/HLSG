import type { ReactNode } from 'react';
import ClickSpark from './reactbits/ClickSpark';

/**
 * The report button's tap feedback (React Bits ClickSpark): a few small sparks in the accent colour. Loaded after the
 * map is up (lazy), so the start-up bundle stays small; until then the plain button shows.
 */
export default function ReportButtonFx({ children }: { children: ReactNode }) {
  return (
    <ClickSpark sparkColor="#c73a22" sparkCount={8} sparkRadius={22} sparkSize={8} duration={420} style={{ width: 'auto', height: 'auto' }}>
      {children}
    </ClickSpark>
  );
}
