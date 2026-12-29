/// <reference lib="dom" />
/**
 * Swap - Shows one thing after the other without a gap. Pictures are drawn a moment after what
 * they belong to, so the next one gets ready out of sight while the last one stays.
 */

import React, { useEffect, useRef, useState } from 'react';

const LOOK_MS = 16;
/** Pictures that do not come at all hold nothing up */
const LONGEST_MS = 400;

export const Swap: React.FC<{ id: string | number; children: React.ReactElement }> = ({
  id,
  children,
}) => {
  const [shown, setShown] = useState(id);
  /** What was in sight last, as it was then */
  const last = useRef(children);
  if (shown === id) last.current = children;
  const next = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shown === id) return;
    if (!next.current) {
      setShown(id);
      return;
    }
    const begin = Date.now();
    /** Loaded pictures are drawn with the step after */
    let isLoaded = false;
    const timer = setInterval(() => {
      if (isLoaded || !next.current || Date.now() - begin > LONGEST_MS) {
        setShown(id);
        return;
      }
      isLoaded = [...next.current.querySelectorAll('img')].every(image => image.complete);
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [id, shown]);

  return (
    <div style={PLACE}>
      <div key={shown}>{last.current}</div>
      {shown !== id && (
        <div key={id} ref={next} aria-hidden style={NEXT}>
          {children}
        </div>
      )}
    </div>
  );
};

const PLACE: React.CSSProperties = { position: 'relative' };
const NEXT: React.CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  visibility: 'hidden',
};
