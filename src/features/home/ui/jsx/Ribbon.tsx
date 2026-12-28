'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A black ribbon waving across the hero behind me, well below my name, with white words drifting
 * along it to the right without end, rushing for a moment when the page is scrolled or tapped. The drawing is as wide as the screen and 300 units tall, so the wave is
 * laid out in fractions of the screen's width (its bends always land where they can be seen,
 * beside me, not hidden behind me) while the words keep their shape. With reduced motion the
 * words stay still.
 */
export default function Ribbon({ text, className }: { text: string; className?: string }) {
  const box = useRef<SVGSVGElement>(null);
  const words = useRef<SVGTextPathElement>(null);
  const [w, setW] = useState(1600);
  const line = `${text} • `;
  const [fill, setFill] = useState(3); // how many lines it takes to cover the ribbon, plus one to slide in
  const one = useRef(1); // one line's length: having slid that far, it looks just as it began

  useEffect(() => {
    const svg = box.current!;
    const ro = new ResizeObserver(() => svg.clientHeight && setW((300 * svg.clientWidth) / svg.clientHeight));
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);

  // measured again when the width changes and once the font is in, so the wrap never shows
  useEffect(() => {
    const svg = box.current!;
    const el = words.current!;
    let off = false;
    const measure = () => {
      if (off || !svg.clientHeight) return; // the page is kept hidden behind another: no words to measure
      // the first line, not a share of them all: the browser drops the very last space
      one.current = el.getSubStringLength(0, line.length) || 1;
      setFill(Math.ceil(svg.querySelector('path')!.getTotalLength() / one.current) + 1);
    };
    const ro = new ResizeObserver(measure); // at once, and when it is back on screen
    ro.observe(svg);
    document.fonts.ready.then(measure);
    return () => {
      off = true;
      ro.disconnect();
    };
  }, [w, line]);

  useEffect(() => {
    const el = words.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let last = performance.now();
    let y = scrollY;
    let along = 0;
    let rush = 0; // extra speed, from scrolling or a tap, dying away
    const tick = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      rush = Math.min(0.9, rush * Math.exp(-dt / 450) + Math.abs(scrollY - y) * 0.004);
      y = scrollY;
      along = (along + dt * (0.05 + rush)) % one.current;
      if (y < innerHeight) el.setAttribute('startOffset', String(along - one.current));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const tap = () => (rush = 0.6);
    addEventListener('pointerdown', tap);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointerdown', tap);
    };
  }, []);

  return (
    <svg ref={box} className={className} viewBox={`0 0 ${w} 300`} aria-hidden="true">
      <path id="hero-ribbon" d={wave(w)} fill="none" stroke="#111" strokeWidth="70" strokeLinecap="butt" />
      <text fill="#fff" dominantBaseline="central">
        <textPath ref={words} href="#hero-ribbon">
          {line.repeat(fill)}
        </textPath>
      </text>
    </svg>
  );
}

/**
 * Like a river running downhill: it comes in high on the left, winds down past my side, bends
 * behind me, swings once more at my right shoulder, then pours down and off the bottom right.
 * x in fractions of the width, y in the ribbon's 300 units.
 */
function wave(w: number) {
  const x = (f: number) => (f * w).toFixed(1);
  return [
    `M ${x(-0.05)} 30`,
    `C ${x(0.1)} 25, ${x(0.17)} 75, ${x(0.27)} 125`,
    `S ${x(0.44)} 150, ${x(0.54)} 150`,
    `S ${x(0.66)} 120, ${x(0.75)} 160`,
    `S ${x(0.9)} 275, ${x(1.05)} 280`,
  ].join(' ');
}
