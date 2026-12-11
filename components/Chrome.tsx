'use client';

import { useEffect, useRef } from 'react';

/** dark rounded frame around the sheet */
export function Frame() {
  return <div className="frame" aria-hidden="true" />;
}

/** paper grain over the HTML bits the shader doesn't print (pills, note) */
export function Grain() {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const g = document.createElement('canvas');
    g.width = g.height = 200;
    const x = g.getContext('2d')!,
      d = x.createImageData(200, 200);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = 170 + Math.random() * 85;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    if (el.current) el.current.style.backgroundImage = `url(${g.toDataURL()})`;
  }, []);
  return <div ref={el} className="grain" aria-hidden="true" />;
}

export function BackButton({ hidden, onClick }: { hidden: boolean; onClick: () => void }) {
  return (
    <button className="pill back" hidden={hidden} onClick={onClick} aria-label="back">
      <svg width="26" height="16" viewBox="0 0 26 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 3.5C24 3.5 20 10 9 10.5H3M7 6 2.6 10.4 7 14.6" />
        <path d="M14 10.6l1.2-2.4M18 9.4l1-2.2" strokeWidth="1.2" />
      </svg>
    </button>
  );
}
