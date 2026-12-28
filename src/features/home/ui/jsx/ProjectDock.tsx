'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { dock, flat, veilOf } from './flight';
import { jumpTo } from './SmoothScroll';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Runs a project's page. It turns the scroll into the numbers its styles move by and plays the
 * film. It also hands the page's pictures
 * (data-pic) and names (data-name) to the flight between pages (flight.ts).
 */
export default function ProjectDock({ slug }: { slug: string }) {
  const mark = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const page = mark.current!.closest('main')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const story = page.querySelector('[data-story]');
    const points = [...page.querySelectorAll<HTMLElement>('[data-point]')];
    const film = page.querySelector('video');
    if (!still) film?.play().catch(() => {}); // a phone saving power may say no: the poster stays

    const move = () => {
      if (!page.offsetHeight) return; // hidden: another page is shown
      const h = innerHeight;
      const set = (name: string, v: number) => page.style.setProperty(name, v.toFixed(4));
      set('--seen', clamp(scrollY / h));
      const s = story?.getBoundingClientRect();
      set('--read', s ? smooth(clamp((h * 0.8 - s.top) / (h * 0.3))) * smooth(clamp((s.bottom - h * 0.1) / (h * 0.3))) : 0);
      // the picture turns to face whichever point is passing
      let turn = 0;
      points.forEach((li, i) => {
        const b = li.getBoundingClientRect();
        turn += (i % 2 ? 1 : -1) * smooth(clamp(1 - Math.abs(b.top + b.height / 2 - h / 2) / (h * 0.5)));
      });
      set('--turn', turn);
    };
    move();
    addEventListener('scroll', move, { passive: true });
    addEventListener('resize', move);
    return () => {
      removeEventListener('scroll', move);
      removeEventListener('resize', move);
      film?.pause();
    };
  }, []);

  useLayoutEffect(() => {
    const page = mark.current!.closest('main')!;
    return dock({
      place: `/work/${slug}`,
      pics: () =>
        [...page.querySelectorAll<HTMLImageElement>('img[data-pic]')].map((img) => {
          const name = page.querySelector<HTMLElement>(`[data-name="${img.dataset.pic}"]`)!;
          return {
            slug: img.dataset.pic!,
            text: name.dataset.text!,
            image: () => (img.naturalWidth ? img : undefined),
            pose: () => flat(img),
            name: () => {
              const { left, top } = name.getBoundingClientRect();
              const { fontSize, color } = getComputedStyle(name);
              return { x: left, y: top, size: parseFloat(fontSize), ink: color };
            },
            hide: (on, named) => {
              img.style.opacity = on ? '0' : '';
              name.style.opacity = on && named ? '0' : '';
            },
          };
        }),
      ready: (from) => from === '/' && jumpTo(0), // also when the browser goes forward to it
      copy: () => {
        const twin = page.cloneNode(true) as HTMLElement;
        // a copied film is blank: a picture of its current frame stands in
        const films = page.querySelectorAll('video');
        twin.querySelectorAll('video').forEach((v, i) => {
          const f = films[i];
          if (f.readyState < 2) return;
          const c = document.createElement('canvas');
          [c.width, c.height] = [f.videoWidth, f.videoHeight];
          c.getContext('2d')!.drawImage(f, 0, 0);
          v.replaceWith(c);
        });
        const veil = veilOf(twin, scrollY);
        veil.style.background = '#111';
        return veil;
      },
    });
  }, [slug]);

  return <span ref={mark} hidden />;
}
