'use client';

import { useSyncExternalStore } from 'react';
import { ageOn, nameOf, type Words } from '../../content';
import AboutPlay from './AboutPlay';
import Stretch from './Stretch';
import styles from '../css/About.module.css';

const noop = () => () => {};

/**
 * Who I am, as one poster: me rising from the bottom edge, down the middle, the headline split either side of me
 * (first half top left, second half bottom right) and a line of story in each empty corner.
 */
export default function About({ words }: { words: Words }) {
  // worked out in the visitor's browser, so it turns over on my birthday without a rebuild
  // (the server leaves it blank; the loader covers the page until it is filled in)
  const age = useSyncExternalStore(noop, () => String(ageOn(words.birthday, new Date())), () => '');
  const { left, right, born, dreams } = words;
  return (
    <section id="about" className={styles.about} aria-label="About">
      <AboutPlay />
      <h2 className={styles.line}>
        <span className={styles.left}>
          <Stretch text={left} />
        </span>{' '}
        <span className={styles.right}>
          <Stretch text={right} up after={left.length} />
        </span>
      </h2>
      <div className={styles.me}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img draggable={false} src={words.photo} width={884} height={1551} alt={nameOf(words)} loading="lazy" />
        {/* the same picture in ink, seen only through the spotlight (AboutPlay) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {words.ink && <img data-ink draggable={false} className={styles.ink} src={words.ink} width={884} height={1551} alt="" loading="lazy" />}
      </div>
      <p className={styles.born}>{born.replace('{age}', age)}</p>
      <p className={styles.dreams}>{dreams}</p>
    </section>
  );
}
