'use client';

import { useEffect, useRef } from 'react';
import styles from '../css/Stretch.module.css';

/**
 * A word whose letters stretch tall towards the cursor and spring back, and once in a wave on
 * their own as it comes on screen (`after` holds the wave back by that many letters). They grow
 * down, or `up`. Still for people who ask for reduced motion; screen readers get the plain word.
 */
export default function Stretch({ text, up, after = 0 }: { text: string; up?: boolean; after?: number }) {
  const word = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = word.current!;
    const letters = [...el.querySelectorAll<HTMLElement>(`.${styles.ch}`)].map((ch) => ({ ch, at: 0, v: 0 }));
    let cursor: { x: number; y: number } | null = null;
    let since = 0; // seconds since the word came in
    let last = 0;
    let raf = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      // the loader holds the page still while it covers it: the wave waits for it to go
      if (document.documentElement.style.overflow !== 'hidden') since += dt;
      const box = el.getBoundingClientRect();
      const reach = Math.max(110, innerWidth * 0.1);
      letters.forEach((l, i) => {
        const x = box.left + l.ch.offsetLeft + l.ch.offsetWidth / 2; // offsets ignore the stretching
        const far = cursor ? Math.hypot(cursor.x - x, cursor.y - box.top - box.height / 2) / reach : 9;
        const wave = Math.abs(since - 0.35 - (after + i) * 0.07) < 0.12 ? 0.8 : 0;
        l.v += ((Math.max(Math.exp(-far * far), wave) - l.at) * 130 - l.v * 13) * dt;
        l.at += l.v * dt;
      });
      for (const l of letters) l.ch.style.setProperty('--at', l.at.toFixed(4));
      raf = requestAnimationFrame(frame);
    };

    const off = new AbortController();
    const on = { signal: off.signal };
    const point = (e: PointerEvent) => (cursor = { x: e.clientX, y: e.clientY });
    const rest = () => (cursor = null);
    addEventListener('pointermove', point, on);
    addEventListener('pointerdown', point, on);
    addEventListener('pointercancel', rest, on);
    document.documentElement.addEventListener('pointerleave', rest, on); // a lifted finger leaves too

    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (!e.isIntersecting) return;
      since = 0;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    });
    io.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      off.abort();
      io.disconnect();
    };
  }, [text, after]);

  return (
    <span ref={word} className={styles.word} data-up={up || undefined}>
      <span className={styles.sr}>{text}</span>
      <span aria-hidden="true">
        {[...text].map((ch, i) => (
          <span key={i} className={styles.ch}>
            {ch === ' ' ? '\u00a0' : ch}
          </span>
        ))}
      </span>
    </span>
  );
}
