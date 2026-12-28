'use client';

import { useEffect, useRef } from 'react';
import { nameOf, type Words } from '../../content';
import { crowdScene } from './crowdScene';
import Roll from './Roll';
import styles from '../css/Footer.module.css';

const STOPS = ['Work', 'Skills', 'About', 'Contact'];

/**
 * The end of the page: me as an ink drawing, looking at you, standing still while a crowd rushes
 * past (crowdScene.ts). My shoes are the only colour in it.
 */
export default function Footer({ words }: { words: Words }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => crowdScene(canvas.current!), []);

  return (
    <footer className={styles.footer}>
      <div className={styles.top}>
        <p className={styles.thanks}>
          {words.thanks}
        </p>
        <nav aria-label="Footer" className={styles.nav}>
          {STOPS.map((s) => (
            <a key={s} href={`#${s.toLowerCase()}`}>
              <Roll text={s} />
            </a>
          ))}
          <a href="#top" className={styles.up}>
            <Roll text="Back to top" /> ↑
          </a>
        </nav>
      </div>

      <canvas ref={canvas} className={styles.crowd} role="img" aria-label={`A sketch of ${nameOf(words)} standing still in a rushing crowd`} />

      <p className={styles.small}>
        <span>© 2026 {nameOf(words)}</span>
        <a href="https://github.com/vasusadariya/protfolio-v.02" target="_blank" rel="noopener noreferrer">
          love -- Vasu Sadariya ❤︎
        </a>
      </p>
    </footer>
  );
}
