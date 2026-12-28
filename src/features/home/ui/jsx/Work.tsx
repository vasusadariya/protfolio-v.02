'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { slugOf, type Project } from '../../content';
import Roll from './Roll';
import { dock, lift, veilOf } from './flight';
import { glideTo, jumpTo } from './SmoothScroll';
import { LEAD } from './lead';
import { scene3d } from './scene3d';
import { mountWorkScene } from './workScene';
import styles from '../css/Work.module.css';

const pad = (n: number) => String(n).padStart(2, '0');

/** Where the page is scrolled to when project i of n is at the front of the ring. */
function topOfProject(track: HTMLElement, i: number, n: number) {
  const t = (i + 0.25) / (n - 0.5); // where the scene's dwell() lands exactly on i
  const lead = LEAD * innerHeight;
  return track.getBoundingClientRect().top + scrollY + lead + t * (track.offsetHeight - innerHeight - lead);
}

/**
 * Selected work, on the same white page as the hero. One screenshot per project, bent round a
 * ring that hangs in the air (workScene.ts); scrolling or dragging turns it so each project comes to
 * the front. Under the ring, the one in front: number and name on the left; what it is, what it is
 * built with and where to see it on the right. Clicking it opens its own page (ProjectPage.tsx).
 */
export default function Work({ title, projects }: { title: string; projects: Project[] }) {
  const N = projects.length;
  const router = useRouter();
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const peek = useRef({ i: -1 }); // the project whose name is hovered in the list
  const ring = useRef<ReturnType<typeof mountWorkScene>>(null);
  const [active, setActive] = useState(-1); // -1: none in front yet

  // the ring
  useEffect(() => {
    const el = track.current!;
    const go = (i: number) => glideTo(() => topOfProject(el, i, projects.length));
    const open = (i: number) => {
      lift();
      router.push(`/work/${slugOf(projects[i].name)}`);
    };
    return scene3d(canvas, (c) => {
      const r = (ring.current = mountWorkScene(c, el, projects, setActive, go, open, peek.current, pill.current!));
      return () => {
        ring.current = null;
        r.unmount();
      };
    });
  }, [projects, router]);

  // a picture flies from here to its project's page, and back to its place in the ring (flight.ts)
  useLayoutEffect(() => {
    const el = track.current!;
    const stage = el.firstElementChild as HTMLElement;
    const names = el.querySelectorAll<HTMLElement>('h3');
    let timer = 0;
    const inView = () => {
      const { top, bottom } = stage.getBoundingClientRect();
      return top < innerHeight / 2 && bottom > innerHeight / 2;
    };
    return dock({
      place: '/',
      pics: () =>
        projects.map((p, i) => ({
          slug: slugOf(p.name),
          text: p.name,
          image: () => ring.current?.image(i),
          pose: () => (ring.current && inView() ? ring.current.pose(i) : undefined),
          name: () => {
            const css = getComputedStyle(names[i]);
            const { left, top } = names[i].getBoundingClientRect();
            return { x: left, y: top + parseFloat(css.paddingTop), size: parseFloat(css.fontSize) };
          },
          hide: (on, name) => {
            ring.current?.hide(on ? i : -1);
            names[i].style.opacity = on && name ? '0' : '';
          },
        })),
      copy: () => {
        if (!ring.current || !inView()) return;
        const section = el.parentElement!.cloneNode() as HTMLElement;
        const still = stage.cloneNode(true) as HTMLElement;
        const [rest, front] = ring.current.shot();
        const on = still.querySelector<HTMLElement>('article:not([inert])');
        const i = on ? [...on.parentElement!.children].indexOf(on) : -1;
        for (const c of [rest, front]) c.className = styles.canvas;
        if (i >= 0) {
          front.dataset.pic = slugOf(projects[i].name);
          on!.querySelector('h3')!.dataset.name = front.dataset.pic;
        }
        still.querySelector('canvas')!.replaceWith(rest, front);
        still.style.marginTop = `${stage.getBoundingClientRect().top}px`;
        section.append(still);
        return veilOf(section, 0);
      },
      ready: (from) => {
        const i = projects.findIndex((p) => from === `/work/${slugOf(p.name)}`);
        if (i < 0) return;
        jumpTo(topOfProject(el, i, projects.length));
        ring.current?.snap(i);
        // the words are there at once too, not rolling over from the project seen before
        el.dataset.still = '';
        clearTimeout(timer);
        timer = window.setTimeout(() => delete el.dataset.still, 900);
      },
    });
  }, [projects]);

  const at = Math.max(active, 0);

  return (
    <section id="work" className={styles.work} aria-label="Selected work">
      <div ref={track} className={styles.track} style={{ '--n': N } as CSSProperties}>
        <div className={styles.stage}>
          <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
          <span ref={pill} className={styles.pill} aria-hidden="true" />

          <p className={styles.label}>
            <span className={styles.dot} aria-hidden="true" />
            {title}
          </p>
          <p className={styles.count}>
            <span className={styles.reel} style={{ '--at': at } as CSSProperties}>
              {projects.map((q, i) => (
                <span key={q.name} aria-hidden={i !== at}>
                  {pad(i + 1)}
                </span>
              ))}
            </span>
            &nbsp;/ {pad(N)}
          </p>

          {/* every project's words, one on top of another: scrolling on rolls one set out as the next
              rolls in, and scrolling back rolls them the other way */}
          <div className={styles.panels} data-on={active >= 0 || undefined}>
            {projects.map((p, i) => (
              <article
                key={p.name}
                className={styles.panel}
                data-at={i === active ? 'on' : i < active ? 'past' : 'next'}
                inert={i !== active}
              >
                <div>
                  <p className={styles.kicker} data-in="0">
                    <span>Project {pad(i + 1)}</span>
                  </p>
                  <h3 className={styles.name} aria-label={p.name}>
                    {[...p.name].map((ch, n) => (
                      <span key={n} aria-hidden="true" style={{ '--i': n } as CSSProperties}>
                        {ch === ' ' ? '\u00a0' : ch}
                      </span>
                    ))}
                  </h3>
                </div>
                <div className={styles.body} data-in="1">
                  <p className={styles.what}>
                    <span>{p.what}</span>
                  </p>
                  <p className={styles.stack}>
                    <span>{p.stack.join('  /  ')}</span>
                  </p>
                  <p className={styles.links}>
                    <span>
                      <Link prefetch href={`/work/${slugOf(p.name)}`} className={styles.code}>
                        <Roll text="View project" /> →
                      </Link>
                      {p.href && (
                        <a href={p.href} target="_blank" rel="noopener noreferrer" className={styles.code}>
                          <Roll text="GitHub" /> ↗
                        </a>
                      )}
                      {p.live && (
                        <a href={p.live} target="_blank" rel="noopener noreferrer" className={styles.live}>
                          <Roll text="Live site" /> ↗
                        </a>
                      )}
                    </span>
                  </p>
                </div>
              </article>
            ))}
          </div>

          <nav className={styles.nav} aria-label="Projects">
            {projects.map((q, i) => (
              <button
                key={q.name}
                type="button"
                onClick={() => glideTo(() => topOfProject(track.current!, i, N))}
                onPointerEnter={() => (peek.current.i = i)}
                onPointerLeave={() => (peek.current.i = -1)}
                aria-current={i === active || undefined}
              >
                <span>{pad(i + 1)}</span> {q.name}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
