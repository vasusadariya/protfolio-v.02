'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { Reel, Stop, Words } from '../../content';
import Follow from './Follow';
import OwnReel from './OwnReel';
import ReelCard from './ReelCard';
import TubeCard, { tubeId } from './TubeCard';
import styles from '../css/Experience.module.css';

const HEAD = 0.62; // how far down the screen the tip of the line keeps

/**
 * What I have done, on one line. It starts under the headline, swings from one stop to the next as
 * the page scrolls, lighting each as it gets there, and ends over my reels.
 */
export default function Experience({ words, stops, reels }: { words: Words; stops: Stop[]; reels: Reel[] }) {
  const road = useRef<HTMLDivElement>(null);
  const media = useMemo(() => stops.map((s) => s.media), [stops]);

  useEffect(() => {
    const box = road.current!;
    const svg = box.querySelector('svg')!;
    const [track, line] = svg.querySelectorAll('path');
    const tip = svg.querySelector('circle')!;
    const knots = [...box.querySelectorAll<HTMLElement>('[data-knot]')];
    let total = 0;

    // drawn from the tip down: wherever the line crosses HEAD, that is how much of it shows
    const draw = () => {
      const b = box.getBoundingClientRect();
      if (!total || !b.height || !line.getTotalLength()) return; // the line is not laid yet, or is not on screen: it has no points to ask for
      const y = innerHeight * HEAD - b.top;
      let lo = 0;
      let hi = total;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (line.getPointAtLength(mid).y < y) lo = mid;
        else hi = mid;
      }
      line.style.strokeDashoffset = String(total - lo);
      const at = line.getPointAtLength(lo);
      tip.setAttribute('cx', String(at.x));
      tip.setAttribute('cy', String(at.y));
      for (const k of knots) k.closest('li')?.toggleAttribute('data-on', k.getBoundingClientRect().top - b.top <= y);
    };

    // through every knot, leaving and arriving straight down, so it only ever runs downwards
    const lay = () => {
      const b = box.getBoundingClientRect();
      const at = knots.map((k) => {
        const r = k.getBoundingClientRect();
        return [r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top];
      });
      let d = `M ${at[0][0]} 0`;
      let [x, y] = [at[0][0], 0];
      for (const [nx, ny] of at) {
        const mid = (y + ny) / 2;
        d += ` C ${x} ${mid}, ${nx} ${mid}, ${nx} ${ny}`;
        [x, y] = [nx, ny];
      }
      track.setAttribute('d', d);
      line.setAttribute('d', d);
      total = line.getTotalLength();
      line.style.strokeDasharray = String(total);
      draw();
    };

    const ro = new ResizeObserver(lay);
    ro.observe(box);
    addEventListener('scroll', draw, { passive: true });
    return () => {
      ro.disconnect();
      removeEventListener('scroll', draw);
    };
  }, []);

  return (
    <section id="experience" className={styles.experience} aria-label="Experience">
      <h2 className={styles.headline}>{words.story}</h2>
      <div ref={road} className={styles.road}>
        <svg className={styles.line} aria-hidden="true">
          <path />
          <path />
          <circle r="11" />
        </svg>
        <ol className={styles.stops}>
          {stops.map((s, i) => (
            <li key={s.title} className={styles.stop}>
              <i data-knot className={styles.knot} />
              <div className={styles.words} data-media={s.media && i}>
                <p className={styles.when}>{s.when}</p>
                <h3 className={styles.title}>{s.title}</h3>
                <p className={styles.text}>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <i data-knot className={styles.end} />
        <h3 className={styles.creator}>
          {words.creator.split('\n').map((l) => (
            <span key={l}>{l} </span>
          ))}
        </h3>
        <p className={styles.creating}>{words.creating}</p>
        <ul className={styles.reels} aria-label="My demos">
          {reels.map((r) => (
            r.video ? <OwnReel key={r.href} reel={r} /> : tubeId(r.href) ? <TubeCard key={r.href} reel={r} /> : <ReelCard key={r.href} reel={r} />
          ))}
        </ul>
        <Follow media={media} />
      </div>
    </section>
  );
}
