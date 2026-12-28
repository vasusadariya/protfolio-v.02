'use client';

import { useEffect, useRef, useState } from 'react';
import Logo from '@/shared/ui/jsx/Logo';
import { flying } from './flight';
import styles from '../css/Loader.module.css';

/**
 * A white sheet over the page while it loads: my name up top, a big count from 000 to 100 and a
 * hairline filling under it. The count follows what has really loaded (the fonts, then every
 * picture and script), but never runs faster than 1.4s from 0 to 100. At 100 the digits roll up
 * and the sheet lifts away, uncovering the hero. Scrolling waits until it has gone.
 */
export default function Loader({ name }: { name: string }) {
  const [n, setN] = useState(0);
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(flying); // coming from a project's page: nothing to load, nothing to cover
  const [typed, setTyped] = useState(false); // the count waits for its font, so it never swaps mid-count
  const shown = useRef(0);

  useEffect(() => {
    if (gone || shown.current === 1) return; // back from another page: it has played
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    let fonts = false;
    let page = document.readyState === 'complete';
    document.fonts.ready.then(() => {
      fonts = true;
      setTyped(true);
    });
    const onLoad = () => (page = true);
    addEventListener('load', onLoad);

    const start = performance.now();
    let last = start;
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const cap = (now - start) / 1400;
      const target = (fonts ? 0.35 : 0.1) + (page ? 0.65 : 0);
      // eased toward what has loaded, in time rather than frames, and always moving, so it lands on 100
      const goal = Math.min(cap, target);
      const step = Math.max(dt * 0.4, (goal - shown.current) * (1 - Math.exp(-8 * dt)));
      shown.current = Math.min(goal, shown.current + step);
      setN(Math.floor(shown.current * 100));
      if (shown.current < 1) raf = requestAnimationFrame(tick);
      else setDone(true);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('load', onLoad);
      root.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens
  }, []);

  // once the sheet has lifted, give the page back
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => {
      document.documentElement.style.overflow = '';
      setGone(true);
    }, 1300);
    return () => clearTimeout(t);
  }, [done]);

  if (gone) return null;
  const digits = String(n).padStart(3, '0').split('');

  return (
    <div className={styles.sheet} data-done={done || undefined} aria-hidden="true">
      <p className={styles.top}>
        <Logo size={22} />
        <span>{name}</span>
      </p>
      <p className={styles.note}>Portfolio ©2026</p>

      <p className={styles.count} data-typed={typed || undefined}>
        {digits.map((d, i) => (
          <span key={i} className={styles.digit} style={{ transitionDelay: `${i * 0.05}s` }}>
            {d}
          </span>
        ))}
      </p>
      <span className={styles.line} style={{ scale: `${n / 100} 1` }} />
    </div>
  );
}
