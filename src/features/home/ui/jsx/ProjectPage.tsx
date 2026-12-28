import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import Logo from '@/shared/ui/jsx/Logo';
import { slugOf, type Project } from '../../content';
import ProjectDock from './ProjectDock';
import Roll from './Roll';
import SmoothScroll from './SmoothScroll';
import Stretch from './Stretch';
import styles from '../css/ProjectPage.module.css';

const pad = (n: number) => String(n).padStart(2, '0');

/** `after` holds its wave back until the name has landed here from the page before. */
function Name({ name, after }: { name: string; after?: number }) {
  return (
    <span className={styles.name} data-name={slugOf(name)} data-text={name} style={{ '--len': name.length } as CSSProperties}>
      <Stretch text={name} after={after} />
    </span>
  );
}

/** Its film, filling the screen (each with a tall cut for phones); without one, its screenshot, slowly wandered over. */
function Film({ p }: { p: Project }) {
  return (
    <div className={styles.film} aria-hidden="true">
      {p.video ? (
        <video key={p.video} poster={p.image} muted loop playsInline preload="none">
          {p.video.startsWith('/work/') && <source src={p.video.replace('.mp4', '-tall.mp4')} media="(max-aspect-ratio: 4/5)" />}
          <source src={p.video} />
        </video>
      ) : (
        <Image unoptimized draggable={false} src={p.image} alt="" width={1280} height={800} />
      )}
    </div>
  );
}

/**
 * One project, as one scene. Its film plays behind everything and its picture hangs in the middle
 * and stays there, while the name, the story and what is in it go by. Then the page ends, on a white card
 * for the next project. Only a click opens it; scrolling never does.
 * Images are unoptimized: an uploaded one comes from ImageKit, already shrunk.
 * `data-in` marks what follows the picture in from the page before, in order.
 */
export default function ProjectPage({ projects, i, owner }: { projects: Project[]; i: number; owner: string }) {
  const p = projects[i];
  const next = projects[(i + 1) % projects.length];
  const more = next !== p;
  const words = p.story?.split(' ') ?? [];

  return (
    <main className={styles.page}>
      <SmoothScroll />
      <ProjectDock slug={slugOf(p.name)} />

      <div className={styles.back}>
        <Film p={p} />
      </div>
      <div className={styles.front}>
        <div className={styles.card}>
          <Image unoptimized priority draggable={false} data-pic={slugOf(p.name)} src={p.image} alt={`Screenshot of ${p.name}`} width={1280} height={800} />
        </div>
      </div>
      <header className={styles.bar}>
        <Link href="/" className={styles.brand} aria-label="Home">
          <Logo size={26} />
          <span>{owner}</span>
        </Link>
        <Link href="/#work" className={styles.all}>
          ← <Roll text="All work" />
        </Link>
      </header>

      <section className={styles.cover}>
        <h1 className={styles.title}>
          <Name name={p.name} after={16} />
        </h1>
        <div className={styles.facts}>
          <p className={styles.kicker} data-in="0">
            Project {pad(i + 1)} / {pad(projects.length)}
            <br />
            {p.stack.join('  /  ')}
          </p>
          <p className={styles.what} data-in="1">
            {p.what}
          </p>
          <p className={styles.links} data-in="2">
            {p.live && (
              <a href={p.live} target="_blank" rel="noopener noreferrer" className={styles.live}>
                <Roll text="Live site" /> ↗
              </a>
            )}
            {p.href && (
              <a href={p.href} target="_blank" rel="noopener noreferrer" className={styles.code}>
                <Roll text="GitHub" /> ↗
              </a>
            )}
          </p>
        </div>
      </section>

      {p.story && (
        <p className={styles.story} data-story>
          {words.map((w, n) => (
            <span key={n} style={{ '--k': n / words.length } as CSSProperties}>
              {w}{' '}
            </span>
          ))}
        </p>
      )}

      {p.points && (
        <ol className={styles.points} aria-label="What is inside">
          {p.points.map((point, n) => {
            const at = point.indexOf(': ');
            return (
              <li key={point} data-point>
                <div>
                  <span className={styles.number}>{n + 1}</span>
                  <h2>{at < 0 ? point : point.slice(0, at)}</h2>
                  {at > 0 && <p>{point.slice(at + 2)}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {more && (
        <section className={styles.next} aria-label="Next project">
          <Link prefetch href={`/work/${slugOf(next.name)}`} className={styles.open}>
            <span className={styles.label}>Next project</span>
            <Image unoptimized draggable={false} data-pic={slugOf(next.name)} src={next.image} alt="" width={1280} height={800} />
            <span className={styles.about}>
              <Name name={next.name} />
              <span className={styles.what}>{next.what}</span>
              <span className={styles.go}>
                <Roll text="Open project" /> →
              </span>
            </span>
          </Link>
        </section>
      )}
    </main>
  );
}
