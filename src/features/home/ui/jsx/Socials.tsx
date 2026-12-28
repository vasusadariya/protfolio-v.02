'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import type { Social } from '../../content';
import type { Icon } from '../../icons';
import Roll from './Roll';
import { scene3d } from './scene3d';
import { socialsScene } from './socialsScene';
import styles from '../css/Socials.module.css';

/**
 * Where to find me (the hero's Contact button lands here): the headline, then
 * each place as its own logo, solid and big, over its name. They watch the
 * cursor, and the hovered one comes forward. Only the logo and its text can be clicked. The links are plain links, so they work with or without the 3D.
 */
export default function Socials({ title, socials, icons }: { title: string; socials: Social[]; icons: Record<string, Icon> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => scene3d(canvas, (c) => socialsScene(c, [...list.current!.querySelectorAll('a')], icons)), [socials, icons]);

  return (
    <section id="contact" className={styles.socials} aria-label="Socials">
      <h2 className={styles.title}>{title}</h2>

      <div className={styles.stage}>
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
        <ul ref={list} className={styles.list} style={{ '--n': Math.min(4, socials.length) } as CSSProperties}>
          {socials.map((s) => (
            <li key={s.name}>
              <a href={s.href} target="_blank" rel="noopener noreferrer" className={styles.link} data-mark={s.name}>
                <span className={styles.slot}>
                  <span className={styles.logo} data-logo />
                </span>
                <span className={styles.name}>
                  <Roll text={s.name} />
                </span>
                <span className={styles.handle}>{s.handle}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
