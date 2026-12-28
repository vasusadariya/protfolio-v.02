'use client';

import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useEffect } from 'react';
import { LEAD } from './lead';

let lenis: Lenis | null = null;

/**
 * Glides the page to `top`. It is asked again on every frame: on some phones the address bar hides on
 * the way, every full-screen section grows, and the place moves while we travel. A jump takes the
 * same time and eases in and out, however far it goes.
 */
let glide: { top: () => number; from: number; start: number } | null = null;
const GLIDE = 1300;
const SETTLE = 700; // stay on the spot this long after landing, for a bar that moves late

export function glideTo(top: () => number) {
  if (lenis) glide = { top, from: scrollY, start: performance.now() };
  else window.scrollTo(0, top());
}

/** Puts the page at `y` at once. */
export function jumpTo(y: number) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
}

const topOf = (el: HTMLElement) =>
  el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);

const CHAPTERS = ['work', 'skills', 'about', 'experience', 'contact'];
const CALM = 0.16; // screens the page may lag behind the wheel while a chapter opens: about one screen a second

/**
 * Story pacing: the way out of the hero, and the opening of every section, have a top speed, so a
 * hard flick cannot skip them; past that the wheel is its normal self. The skills keep it all the
 * way through, up as well as down, since the scroll drives their cards. A gentle scroll never
 * reaches the limit. Returns how much of `delta` to take.
 */
function paced(l: Lenis, delta: number) {
  const opening = CHAPTERS.some((id, i) => {
    const el = document.getElementById(id);
    if (!el?.offsetHeight) return false; // not on this page, or on one kept hidden
    const past = (l.targetScroll - scrollY - el.getBoundingClientRect().top) / innerHeight; // screens into it
    if (id === 'skills' && past > -0.3 && past < el.offsetHeight / innerHeight - 1) return true;
    if (delta < 0) return false;
    return i === 0 ? past < LEAD : past > -0.3 && past < 0.3; // the first one: all the way from the hero
  });
  if (!opening) return delta;
  const way = Math.sign(delta);
  const room = Math.max(0, innerHeight * CALM - way * (l.targetScroll - l.animatedScroll));
  return way * Math.min(Math.abs(delta), room);
}

/**
 * Lenis smooth scrolling for the whole page. In-page links (#about, #contact) glide too.
 * It pauses while something locks the page (the loader sets overflow: hidden on <html>),
 * and stays off for people who ask for reduced motion.
 */
export default function SmoothScroll() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const l: Lenis = (lenis = new Lenis({
      lerp: 0.11,
      virtualScroll: (e) => {
        if (e.event.type === 'wheel') e.deltaY = paced(l, e.deltaY);
        return true;
      },
    }));
    const root = document.documentElement;
    let raf = 0;
    const tick = (now: number) => {
      const locked = root.style.overflow === 'hidden';
      if (locked && !l.isStopped) l.stop();
      else if (!locked && l.isStopped) l.start();
      if (glide && !locked) {
        const x = Math.min(1, (now - glide.start) / GLIDE);
        const k = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
        l.scrollTo(glide.from + (glide.top() - glide.from) * k, { immediate: true });
        if (now - glide.start > GLIDE + SETTLE) glide = null;
      }
      l.raf(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // links to a section on this page glide there
    const off = new AbortController();
    const on = { signal: off.signal };
    const jump = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const hash = (e.target as Element).closest('a')?.getAttribute('href');
      const el = hash?.startsWith('#') && document.getElementById(hash.slice(1));
      if (!el) return;
      e.preventDefault();
      history.pushState(null, '', hash);
      glideTo(() => topOf(el));
    };
    addEventListener('click', jump, on);
    // any scrolling by hand takes over
    const stop = () => (glide = null);
    for (const type of ['wheel', 'pointerdown', 'keydown']) addEventListener(type, stop, { ...on, passive: true });

    return () => {
      off.abort();
      glide = null;
      cancelAnimationFrame(raf);
      l.destroy();
      lenis = null;
    };
  }, []);
  return null;
}
