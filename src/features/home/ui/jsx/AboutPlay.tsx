'use client';

import { useEffect } from 'react';

/**
 * The About photo stays put: the cursor is a spotlight that shows the ink drawing of me under it, and
 * one passes from head to shoes on arrival. Still for people who ask for reduced motion.
 */
export default function AboutPlay() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const about = document.getElementById('about')!;
    const ink = about.querySelector<HTMLElement>('[data-ink]');
    if (!ink) return;
    let cursor: { x: number; y: number } | null = null;
    const spot = { x: 0, y: 0, r: 0, v: 0 }; // the spotlight on me, and how fast it is opening
    let lit = 0; // seconds since the photo came in
    let last = 0;
    let raf = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const me = ink.getBoundingClientRect();
      const over = cursor && cursor.x > me.left && cursor.x < me.right && cursor.y > me.top && cursor.y < me.bottom;
      if (me.top + me.height / 2 < innerHeight) lit += dt;
      const pass = (lit - 0.4) / 1.5; // 0 to 1 as the first light goes down me
      const passing = !over && pass > 0 && pass < 1;
      const x = over ? cursor!.x - me.left : me.width / 2;
      const y = over ? cursor!.y - me.top : pass * me.height;
      if (over || passing) {
        // a closed light opens where it is needed; an open one glides there
        const k = spot.r < 2 ? 1 : 1 - Math.exp(-14 * dt);
        spot.x += (x - spot.x) * k;
        spot.y += (y - spot.y) * k;
      }
      const wide = over ? me.height * 0.15 : passing ? me.height * 0.2 : 0;
      spot.v += ((wide - spot.r) * 120 - spot.v * 16) * dt;
      spot.r += spot.v * dt;
      ink.style.clipPath = `circle(${Math.max(0, spot.r)}px at ${spot.x}px ${spot.y}px)`;
      raf = requestAnimationFrame(frame);
    };

    const off = new AbortController();
    const on = { signal: off.signal };
    const point = (e: PointerEvent) => (cursor = { x: e.clientX, y: e.clientY });
    const rest = () => (cursor = null);
    about.addEventListener('pointermove', point, on);
    about.addEventListener('pointerdown', point, on);
    about.addEventListener('pointerleave', rest, on);
    about.addEventListener('pointercancel', rest, on);

    const io = new IntersectionObserver(
      ([e]) => {
        cancelAnimationFrame(raf);
        if (!e.isIntersecting) return;
        lit = 0;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      },
      { threshold: 0.25 },
    );
    io.observe(about);

    return () => {
      cancelAnimationFrame(raf);
      off.abort();
      io.disconnect();
    };
  }, []);
  return null;
}
