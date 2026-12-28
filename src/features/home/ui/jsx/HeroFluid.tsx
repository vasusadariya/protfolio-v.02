import Image from 'next/image';
import Logo from '@/shared/ui/jsx/Logo';
import { nameOf, type Words } from '../../content';
import HeroPlay from './HeroPlay';
import Ribbon from './Ribbon';
import Roll from './Roll';
import Stretch from './Stretch';
import styles from '../css/HeroFluid.module.css';

const LINKS = [
  { href: '#work', label: 'Work' },
  { href: '#about', label: 'About' },
];

/**
 * The home hero, set like a minimal poster: me, looking off to the side, cut out on white; my
 * first and last name either side of me; the line on top; a slowly turning badge in the corner.
 * No entrance animation, and nothing follows the cursor but my name's
 * letters, which stretch towards it. On hover the links' letters roll, the badge whirls and fills, a
 * line draws under the corner note.
 */
export default function HeroFluid({ words }: { words: Words }) {
  return (
    <section id="top" className={styles.hero}>
      <HeroPlay />
      <header className={styles.top}>
        <a href="#top" className={styles.brand} aria-label="Back to top">
          <Logo size={26} className={styles.mark} />
          <span className={styles.who}>{nameOf(words)}</span>
          <em className={styles.role}>{words.role}</em>
        </a>
        <nav aria-label="Main" className={styles.nav}>
          <ul className={styles.links}>
            {LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href}>
                  <Roll text={link.label} />
                </a>
              </li>
            ))}
          </ul>
          <a href="#contact" className={styles.cta}>
            <Roll text="Contact" />
            <span className={styles.drop} aria-hidden="true">
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M8 2v11M3.5 8.5 8 13l4.5-4.5" />
              </svg>
            </span>
          </a>
        </nav>
      </header>

      <h1 className={styles.line}>{words.tagline}.</h1>

      <Ribbon className={styles.ribbon} text={words.ribbon} />

      <div className={styles.photo}>
        <Image draggable={false} src={words.portrait} unoptimized={!words.portrait.startsWith('/')} alt={nameOf(words)} fill sizes="(max-width: 760px) 100vw, 60vw" priority />
      </div>

      <p className={styles.first}>
        <Stretch text={words.first} up />
      </p>
      <p className={styles.last}>
        <Stretch text={words.last} after={words.first.length} />
      </p>

      <svg className={styles.badge} viewBox="0 0 100 100" aria-hidden="true">
        <g className={styles.whirl}>
          <g className={styles.ring}>
            <path id="badge-ring" d="M50 50 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" fill="none" />
            <text>
              <textPath href="#badge-ring">{words.badge} •</textPath>
            </text>
          </g>
        </g>
        <circle className={styles.dot} cx="50" cy="50" r="20" />
        <path className={styles.plus} d="M50 44v12M44 50h12" strokeWidth="1.5" />
      </svg>

      <p className={styles.corner}>Portfolio © 2026</p>
    </section>
  );
}
