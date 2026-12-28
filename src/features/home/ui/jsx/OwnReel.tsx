'use client';

import { useRef, useState } from 'react';
import type { Reel } from '../../content';
import styles from '../css/Experience.module.css';

/**
 * A reel played from a video file of our own, so it works the same everywhere: a click plays it with
 * its sound, the next one stops it and the cover is back. Hovered, it moves silently behind the cover.
 */
export default function OwnReel({ reel }: { reel: Reel }) {
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const at = useRef(0); // where it was stopped: the hover runs it elsewhere

  const toggle = () => {
    const v = video.current!;
    if (on) return v.pause();
    document.querySelectorAll<HTMLVideoElement>('video[data-reel]').forEach((o) => o !== v && o.pause());
    v.muted = false;
    v.currentTime = at.current;
    setOn(true);
    v.play().catch(() => setOn(false));
  };
  const stopped = () => {
    const v = video.current!;
    if (!on) return;
    at.current = v.ended ? 0 : v.currentTime;
    setOn(false);
  };
  const peek = () => {
    if (on) return;
    video.current!.muted = true;
    video.current!.play().catch(() => {});
  };

  return (
    <li className={styles.screen} onPointerEnter={(e) => e.pointerType === 'mouse' && peek()} onPointerLeave={() => !on && video.current!.pause()}>
      {/* the #t makes iPhones show the first frame before it plays */}
      <video ref={video} data-reel className={styles.own} src={`${reel.video}#t=0.001`} playsInline preload="metadata" onPause={stopped} onEnded={stopped} />
      <div className={styles.cover} data-state={on ? 'gone' : 'rest'} data-video="">
        <h4>{reel.title}</h4>
        <p>{reel.text}</p>
      </div>
      <button type="button" className={styles.press} aria-label={`${on ? 'Stop' : 'Play'} reel: ${reel.title}`} onClick={toggle} />
      <a className={styles.view} href={reel.href} target="_blank" rel="noopener noreferrer" aria-label={`View on Instagram: ${reel.title}`}>
        View on Instagram ↗
      </a>
    </li>
  );
}
