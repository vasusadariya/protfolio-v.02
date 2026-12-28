'use client';

import { useEffect, useRef, useState } from 'react';
import type { Reel } from '../../content';
import styles from '../css/Experience.module.css';

const AROUND = 208; // px of Instagram's own above and below the video

/**
 * One reel: Instagram's own player, cropped to the video, under a cover of ours with its title. The
 * cover moves while hovered if the reel has a preview, and steps aside to show the reel if not. A
 * click goes straight through it to the player: the cover leaves while the reel plays and is back
 * when it is stopped.
 */
export default function ReelCard({ reel }: { reel: Reel }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  // 'back': just stopped, so it stays put even with the mouse still on it
  const [cover, setCover] = useState<'rest' | 'gone' | 'back'>('rest');
  const [tiny, setTiny] = useState(false); // the browser drew the player far too small: the cover stays on

  // The player tells this page nothing, but every click on the video plays or stops it, and a click
  // moves the focus into it. So the focus is taken back each time, ready to notice the next click.
  // ponytail: counts clicks, so it cannot see a reel that ends by itself; own video files would
  const ready = useRef(false);
  useEffect(() => {
    const f = frame.current!;
    if (!f.src) {
      f.onload = () => (ready.current = true); // a click before this does nothing in there
      f.setAttribute('sandbox', 'allow-scripts allow-same-origin'); // it can play, but never open Instagram
      f.src = `${reel.href}embed/`;
    }
    let keys = false; // going through the page with the Tab key
    const key = (e: KeyboardEvent) => e.key === 'Tab' && (keys = true);
    const point = () => (keys = false);
    // The player says how tall it is, which tells how wide it was drawn. A desktop browser pretending
    // to be a phone draws it at a half or a third of its frame, and no page can mend that.
    let settled = 0;
    const fit = (e: MessageEvent) => {
      if (e.source !== f.contentWindow || e.origin !== 'https://www.instagram.com') return;
      try {
        const { type, details } = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        const inside = (details.height - AROUND) / 1.25; // the video's frame is 4:5
        if (type !== 'MEASURE' || !(inside > 50)) return;
        clearTimeout(settled); // sizes come in a burst while it changes: only the last one counts
        settled = window.setTimeout(() => setTiny(f.offsetWidth / inside > 1.4), 150);
      } catch {} // some other message
    };
    addEventListener('message', fit);
    addEventListener('keydown', key);
    addEventListener('pointermove', point);
    addEventListener('pointerdown', point);
    const look = setInterval(() => {
      if (document.activeElement !== f) return;
      if (keys) return setCover('gone'); // not a click: let them stay in there, and see it
      f.blur();
      if (!ready.current) return;
      video.current?.pause();
      setCover((c) => (c === 'gone' ? 'back' : 'gone'));
    }, 100);
    return () => {
      clearInterval(look);
      clearTimeout(settled);
      removeEventListener('message', fit);
      removeEventListener('keydown', key);
      removeEventListener('pointermove', point);
      removeEventListener('pointerdown', point);
    };
  }, [reel.href]);

  return (
    <li
      className={styles.screen}
      onMouseEnter={() => cover === 'rest' && video.current?.play().catch(() => {})}
      onMouseLeave={() => {
        video.current?.pause();
        setCover((c) => (c === 'back' ? 'rest' : c));
      }}
    >
      <iframe
        ref={frame}
        title={`Reel: ${reel.title}`}
        loading="lazy"
        scrolling="no"
        allow="autoplay; encrypted-media; fullscreen"
      />
      <div className={styles.cover} data-state={tiny ? 'back' : cover} data-video={reel.preview ? '' : undefined}>
        {/* the #t makes iPhones show the first frame before it plays */}
        {reel.preview && <video ref={video} src={`${reel.preview}#t=0.001`} muted loop playsInline preload="metadata" aria-hidden="true" />}
        <h4>{reel.title}</h4>
        <p>{reel.text}</p>
      </div>
      <a className={styles.view} href={reel.href} target="_blank" rel="noopener noreferrer" aria-label={`View on Instagram: ${reel.title}`}>
        View on Instagram ↗
      </a>
    </li>
  );
}
