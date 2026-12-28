'use client';

import { useEffect, useRef } from 'react';
import styles from '../css/Experience.module.css';

const GAP = 28; // from the mouse to the picture
export const isVideo = (src: string) => /\.(mp4|webm|mov)(\?|$)/i.test(src);

/**
 * The picture, GIF or clip that trails the mouse over whatever in the same box has `data-media`: the
 * number of its own in `media`. It swings as it is pulled along, and keeps to the roomier side.
 */
export default function Follow({ media }: { media: (string | undefined)[] }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current!;
    const area = el.parentElement!;
    const shots = [...el.children] as HTMLElement[];
    const clips = [...el.querySelectorAll('video')];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let on: HTMLElement | undefined; // the one shown
    let top: HTMLElement | undefined; // the one last shown: it stays in the box as that closes
    const [to, at] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
    let tilt = 0;
    let last = 0;
    let gone = 0; // when it was last let go of
    let raf = 0;
    let near = false;

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000) || 0.016;
      last = now;
      const k = still ? 1 : 1 - Math.exp(-11 * dt);
      const was = at.x;
      at.x += (to.x - at.x) * k;
      at.y += (to.y - at.y) * k;
      tilt += (Math.max(-14, Math.min(14, (at.x - was) / dt / 90)) - tilt) * k;
      el.style.translate = `${at.x}px ${at.y}px`;
      el.style.rotate = `${still ? 0 : tilt}deg`;
      raf = on || now - gone < 500 ? requestAnimationFrame(frame) : 0;
    };
    const pick = (next?: HTMLElement) => {
      if (next === on) return;
      if (on instanceof HTMLVideoElement) on.pause();
      on = next;
      el.toggleAttribute('data-on', !!on);
      if (!on) return void (gone = performance.now());
      top?.removeAttribute('data-on');
      top = on;
      on.dataset.on = '';
      if (on instanceof HTMLVideoElement) {
        on.currentTime = 0;
        on.play().catch(() => {}); // let go of before it could start
      }
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return; // a finger covers it, and has nothing to hover with
      if (!near) clips.forEach((v) => (v.preload = 'auto')); // fetched once the mouse is near
      near = true;
      const over = (e.target as Element).closest<HTMLElement>('[data-media]');
      const next = shots.find((s) => s.dataset.n === over?.dataset.media);
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      to.x = e.clientX < innerWidth / 2 ? e.clientX + GAP : e.clientX - GAP - w;
      to.y = Math.max(12, Math.min(innerHeight - h - 12, e.clientY - h / 2));
      if (next && !on && !raf) Object.assign(at, to); // it opens at the mouse, not where it was last
      pick(next);
      if (on && !raf) raf = requestAnimationFrame(frame);
    };
    const leave = () => pick();

    area.addEventListener('pointerover', move); // the page scrolled under a mouse that is still
    area.addEventListener('pointermove', move);
    area.addEventListener('pointerleave', leave);
    return () => {
      leave();
      cancelAnimationFrame(raf);
      area.removeEventListener('pointerover', move);
      area.removeEventListener('pointermove', move);
      area.removeEventListener('pointerleave', leave);
    };
  }, [media]);

  return (
    <div ref={box} className={styles.follow} aria-hidden="true">
      {media.map((src, n) =>
        !src ? null : isVideo(src) ? (
          <video key={n} data-n={n} src={src} muted loop playsInline preload="none" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={n} data-n={n} src={src} alt="" loading="lazy" draggable={false} />
        ),
      )}
    </div>
  );
}
