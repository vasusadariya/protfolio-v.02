'use client';

import { useEffect } from 'react';

/**
 * Sets --sy on the hero, how far it has scrolled away (0 to 1), for its CSS to move things by. Still
 * for people who ask for reduced motion.
 */
export default function HeroPlay() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const hero = document.getElementById('top')!;
    let raf = 0;
    const frame = () => {
      if (scrollY < innerHeight) hero.style.setProperty('--sy', (scrollY / innerHeight).toFixed(4));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return null;
}
