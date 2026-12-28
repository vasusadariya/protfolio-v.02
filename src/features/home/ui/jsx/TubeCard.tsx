'use client';

import { useRef, useState } from 'react';
import type { Reel } from '../../content';
import styles from '../css/Experience.module.css';

export const tubeId = (href: string) => href.match(/youtube\.com\/watch\?v=([\w-]{11})/)?.[1];

/** A demo on YouTube: the same card as a reel, but a wide video needs room, so it opens over the page. */
export default function TubeCard({ reel }: { reel: Reel }) {
  const box = useRef<HTMLDialogElement>(null);
  const [on, setOn] = useState(false); // YouTube's player is only fetched once it is asked for

  return (
    <li className={styles.screen}>
      <div className={styles.cover} data-state="tube">
        <h4>{reel.title}</h4>
        <p>{reel.text}</p>
      </div>
      <button
        type="button"
        className={styles.press}
        aria-label={`Play demo: ${reel.title}`}
        onClick={() => {
          setOn(true);
          box.current!.showModal();
        }}
      />
      <a className={styles.view} href={reel.href} target="_blank" rel="noopener noreferrer" aria-label={`View on YouTube: ${reel.title}`}>
        View on YouTube ↗
      </a>
      <dialog
        ref={box}
        className={styles.tube}
        aria-label={`${reel.title} demo`}
        onClose={() => setOn(false)}
        onClick={(e) => e.target === e.currentTarget && box.current!.close()}
      >
        {on && (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${tubeId(reel.href)}?autoplay=1&rel=0`}
            title={`${reel.title} demo`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}
        <button type="button" onClick={() => box.current!.close()}>
          Close
        </button>
      </dialog>
    </li>
  );
}
