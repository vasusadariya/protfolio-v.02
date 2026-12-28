/**
 * Blends one page into the next. A page docks here with the pictures it shows; when it is left, a copy
 * of what was on screen stays on top, and if the next page shows one of the same pictures, that picture
 * flies from its old place to its new one, bending or unrolling on the way, with its name beside it,
 * while the copy fades. It works for links and for the browser's back and forward alike, from any
 * scroll position. Reduced motion: pages just change.
 */

/** Where a picture is, in px: its top and bottom edge at COLS + 1 places from left to right. */
export interface Pose {
  top: [number, number][];
  bottom: [number, number][];
  /** the part of the image that shows: x0, y0, x1, y1 from 0 to 1 */
  src: [number, number, number, number];
  radius: number;
}

/** A project's picture and name on a page. Everything is asked for live, as it may move. */
export interface Pic {
  slug: string;
  image: () => HTMLImageElement | undefined;
  pose: () => Pose | undefined;
  /** `ink`: its colour, when it is not the home page's black */
  name: () => { x: number; y: number; size: number; ink?: string } | undefined;
  text: string;
  /** takes it off the page while it flies, with its name or without */
  hide: (on: boolean, name?: boolean) => void;
}

interface Port {
  place: string;
  pics: () => Pic[];
  /** a still copy of what is on screen (see veilOf) */
  copy: () => HTMLElement | undefined;
  /** called on every frame until the flight sets off, to get into position for a picture from there */
  ready?: (from: string) => unknown;
}

export const COLS = 240;
const FLIGHT = 1150;
const STALE = 3000; // a page not changed by then is not going to
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

type Still = { slug: string; text: string; image?: HTMLImageElement; pose?: Pose; name?: ReturnType<Pic['name']> };
type Trip = { place: string; top: boolean; at: number; stills: Still[]; veil?: HTMLElement };

let here: Port | null = null;
let trip: Trip | null = null; // a page is being left, or was just now
let stop: ((keep?: boolean) => void) | null = null; // ends the flight in the air
let aloft = false; // that flight has set off; until then it is waiting under the copy

/** True while a page is being left for another of ours: the loader then has nothing to cover. */
export const flying = () => !!trip;

/** Covers the page with a copy of how it looks right now; called just before it is left. `top`: for the hero. */
export function lift(top = false) {
  if (!here || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  stop?.();
  trip?.veil?.remove();
  const stills = here.pics().map((p) => {
    const pose = p.pose();
    let name = p.name();
    if (name && (name.y + name.size < 0 || name.y > innerHeight)) name = undefined; // not seen, so it does not fly
    // scrolled out of sight: it comes in from just past the edge, not from far away
    if (pose) {
      const ys = [...pose.top, ...pose.bottom].map(([, y]) => y);
      const [hi, lo] = [Math.min(...ys), Math.max(...ys)];
      const dy = lo < 0 ? -30 - lo : hi > innerHeight ? innerHeight + 30 - hi : 0;
      for (const point of [...pose.top, ...pose.bottom]) point[1] += dy;
    }
    return { slug: p.slug, text: p.text, image: p.image(), pose, name };
  });
  const left: Trip = (trip = { place: here.place, top, at: performance.now(), stills, veil: here.copy() });
  const { veil } = left;
  if (!veil) return;
  document.body.append(veil);
  const view = veil.querySelector('[data-scroll]')!;
  view.scrollTo(0, Number(veil.dataset.y));
  // it sinks back at once, so a press is answered even while the next page is still being built
  view.animate({ transform: ['none', 'scale(0.95)'] }, { duration: 900, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)', fill: 'forwards' });
  setTimeout(() => {
    if (trip !== left) return;
    trip = null;
    veil.remove();
  }, STALE);
}

if (typeof window !== 'undefined') {
  // back and forward: by the time popstate is heard, Next has already changed the page.
  // ponytail: browsers without the Navigation API just change pages here
  type Going = Event & { navigationType: string; destination: { url: string; sameDocument: boolean } };
  const { navigation } = window as { navigation?: EventTarget };
  navigation?.addEventListener('navigate', (event) => {
    const e = event as Going;
    const to = new URL(e.destination.url).pathname;
    if (e.navigationType === 'traverse' && e.destination.sameDocument && here && here.place !== to) lift();
  });
  addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element).closest?.('a');
      if (!a || a.target || a.origin !== location.origin || a.pathname === location.pathname) return;
      if (!e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) lift(a.pathname === '/' && !a.hash);
    },
    { capture: true },
  );
}

/** For a layout effect: the page is on screen. Returns what to do when it goes. */
export function dock(port: Port) {
  here = port;
  const from = trip;
  trip = null;
  let mine: typeof stop = null;
  if (from && from.place !== port.place) {
    land(from, port);
    mine = stop;
  } else from?.veil?.remove();

  return () => {
    if (here === port) here = null;
    if (!mine || stop !== mine) return;
    // React's strict mode docks, undocks and docks again: hand the trip on to the next
    const again = !trip && !aloft;
    stop(again);
    if (again) trip = from;
  };
}

const slugIn = (place: string) => place.split('/work/')[1];

function land(from: Trip, port: Port) {
  stop?.();
  const { veil } = from;
  aloft = false;
  const began = performance.now();
  const canvas = document.createElement('canvas');
  const word = document.createElement('span');
  let raf = 0;
  let start = 0;
  let last = began;
  let calm = 0;
  let pic: Pic | undefined;
  let still: Still | undefined;

  const end = (keep?: boolean) => {
    cancelAnimationFrame(raf);
    pic?.hide(false);
    if (!keep) veil?.remove();
    word.remove();
    canvas.remove();
    if (stop === end) stop = null;
  };
  stop = end;

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (!start) {
      // the copy covers the new page until it has got going, so its start-up never stutters the flight
      calm = now - last < 34 ? calm + 1 : 0;
      last = now;
      const waited = now - began;
      if (!from.top) port.ready?.(from.place);
      // the picture the new page is about, or else the one of the page we came from
      const pics = port.pics();
      pic = undefined;
      for (const slug of [slugIn(port.place), slugIn(from.place)]) {
        if (pic || !slug || from.top) continue;
        const p = pics.find((x) => x.slug === slug);
        const s = from.stills.find((x) => x.slug === slug && x.pose && x.image);
        const pose = s && p?.pose();
        if (pose && pose.top[COLS / 2][1] < innerHeight && pose.bottom[COLS / 2][1] > 0) [pic, still] = [p, s];
      }
      // going back between two projects there may be nothing to fly: then they just melt together
      const patience = from.place === '/' || port.place === '/' ? 700 : 260;
      if ((!pic || calm < 3) && waited < patience) return;
      start = now;
      aloft = true;
      for (const el of veil?.querySelectorAll<HTMLElement>(`[data-pic="${still?.slug}"], [data-name="${still?.slug}"]`) ?? []) el.style.opacity = '0';
      veil?.animate({ opacity: [1, 0] }, { duration: 520, easing: 'ease', fill: 'forwards' });
      if (!pic) {
        cancelAnimationFrame(raf);
        setTimeout(end, 520);
        return;
      }
      pic.hide(true, !!still!.name);
      // take it from where the copy has sunk to by now
      const view = veil?.querySelector('[data-scroll]');
      const sunk = view ? new DOMMatrix(getComputedStyle(view).transform).a : 1;
      const [cx, cy] = [innerWidth / 2, innerHeight / 2];
      const { pose, name } = still!;
      for (const p of [...pose!.top, ...pose!.bottom]) [p[0], p[1]] = [cx + (p[0] - cx) * sunk, cy + (p[1] - cy) * sunk];
      if (name) [name.x, name.y, name.size] = [cx + (name.x - cx) * sunk, cy + (name.y - cy) * sunk, name.size * sunk];
      canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:91;pointer-events:none';
      word.style.cssText =
        'position:fixed;left:0;top:0;z-index:92;pointer-events:none;white-space:nowrap;transform-origin:0 0;line-height:1;letter-spacing:-0.04em;font-weight:700;font-kerning:none;font-family:var(--font-wide),sans-serif';
      word.animate({ color: [name?.ink ?? '#111', pic.name()?.ink ?? '#111'] }, { duration: 420, fill: 'forwards' });
      word.textContent = still!.name ? still!.text : '';
      word.ariaHidden = 'true';
      document.body.append(canvas, word);
      // what is new on the page follows the picture in, once the name has passed and the copy is gone
      document.querySelectorAll<HTMLElement>('[data-in]').forEach((el) => {
        if (el.closest('[data-veil]') || !el.offsetHeight) return;
        el.animate(
          { opacity: [0, 1], translate: ['0 36px', '0 0'] },
          { duration: 800, delay: 760 + Number(el.dataset.in) * 80, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' },
        );
      });
    }

    const t = (now - start) / FLIGHT;
    const to = pic!.pose();
    if (t >= 1 || !to) return end();
    paint(canvas, still!.image!, still!.pose!, to, t);
    const a = still!.name;
    const b = pic!.name();
    if (a && b) {
      const k = inOut(t);
      word.style.fontSize = `${b.size}px`;
      word.style.transform = `translate(${mix(a.x, b.x, k)}px, ${mix(a.y, b.y, k)}px) scale(${mix(a.size / b.size, 1, k)})`;
    }
  };
  raf = requestAnimationFrame(tick);
}

/** One frame of the flight: the picture in upright strips, its middle leading and its ends trailing. */
function paint(canvas: HTMLCanvasElement, image: HTMLImageElement, a: Pose, b: Pose, t: number) {
  const dpr = Math.min(devicePixelRatio, 2);
  const w = Math.round(innerWidth * dpr);
  const h = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  const g = canvas.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);

  const at = (i: number, edge: 'top' | 'bottom') => {
    const k = inOut(Math.min(1, Math.max(0, t * 1.2 - 0.2 * ((2 * i) / COLS - 1) ** 2)));
    return [mix(a[edge][i][0], b[edge][i][0], k) * dpr, mix(a[edge][i][1], b[edge][i][1], k) * dpr];
  };
  const top = a.top.map((_, i) => at(i, 'top'));
  const bottom = a.top.map((_, i) => at(i, 'bottom'));
  const k = inOut(t);
  const [x0, y0, x1, y1] = a.src.map((v, i) => mix(v, b.src[i], k));
  const { naturalWidth: iw, naturalHeight: ih } = image;

  // the outline, with round corners
  const r = mix(a.radius, b.radius, k) * dpr;
  const skip = Math.min(COLS / 2, Math.ceil((r / Math.max(1, top[COLS][0] - top[0][0])) * COLS) + 1); // at most half: it may be seen edge-on
  g.save();
  g.beginPath();
  for (let i = skip; i <= COLS - skip; i++) g.lineTo(top[i][0], top[i][1]);
  g.arcTo(top[COLS][0], top[COLS][1], bottom[COLS][0], bottom[COLS][1], r);
  g.arcTo(bottom[COLS][0], bottom[COLS][1], bottom[COLS - skip][0], bottom[COLS - skip][1], r);
  for (let i = COLS - skip; i >= skip; i--) g.lineTo(bottom[i][0], bottom[i][1]);
  g.arcTo(bottom[0][0], bottom[0][1], top[0][0], top[0][1], r);
  g.arcTo(top[0][0], top[0][1], top[skip][0], top[skip][1], r);
  g.closePath();
  g.clip();

  const sw = ((x1 - x0) * iw) / COLS;
  const sh = (y1 - y0) * ih;
  for (let i = 0; i < COLS; i++) {
    const [p, q, s, z] = [top[i], top[i + 1], bottom[i], bottom[i + 1]];
    const slope = (q[1] - p[1] + z[1] - s[1]) / 2; // between that of its top and its bottom
    g.setTransform((q[0] - p[0]) / sw, slope / sw, (s[0] - p[0]) / sh, (s[1] - p[1]) / sh, p[0], p[1]);
    const wide = Math.min(sw * 1.3, iw - x0 * iw - i * sw); // each strip runs under the next: no seams
    g.drawImage(image, x0 * iw + i * sw, y0 * ih, wide, sh, 0, 0, wide, sh);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.lineWidth = 2 * dpr; // half of it is clipped away
  g.strokeStyle = '#1112';
  g.stroke();
  g.restore();
}

/** Holds a copy of an element still over the page, scrolled to `y`. Ids go, so links find the real ones. */
export function veilOf(el: HTMLElement, y: number) {
  const veil = document.createElement('div');
  veil.dataset.veil = '';
  veil.dataset.y = String(y);
  veil.inert = true;
  veil.style.cssText = 'position:fixed;inset:0;z-index:90;overflow:hidden;background:#fff;pointer-events:none';
  const view = document.createElement('div');
  view.dataset.scroll = '';
  view.style.cssText = 'height:100%;overflow:hidden'; // scrolled, not shifted, so what sticks still sticks
  el.removeAttribute('id');
  for (const x of el.querySelectorAll('[id]')) x.removeAttribute('id');
  view.append(el);
  veil.append(view);
  return veil;
}

/** The pose of a flat image on the page, cut like `object-fit: cover` from wherever it is panned to, turned or not. */
export function flat(img: HTMLImageElement): Pose | undefined {
  const { offsetWidth: w, offsetHeight: h, naturalWidth: iw, naturalHeight: ih } = img;
  if (!w || !iw) return;
  const box = img.getBoundingClientRect();
  const css = getComputedStyle(img);
  const turn = ((parseFloat(css.rotate) || 0) * Math.PI) / 180;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const point = (x: number, y: number): [number, number] => [
    box.left + box.width / 2 + x * c - y * s,
    box.top + box.height / 2 + x * s + y * c,
  ];
  const edge = (y: number) => Array.from({ length: COLS + 1 }, (_, i) => point((i / COLS - 0.5) * w, y));
  const pan = (parseFloat(css.objectPosition.split(' ')[1]) || 0) / 100;
  const fit = (iw / ih) * (h / w); // under 1: too tall for the box, cut at the bottom
  return {
    top: edge(-h / 2),
    bottom: edge(h / 2),
    src: fit < 1 ? [0, (1 - fit) * pan, 1, (1 - fit) * pan + fit] : [0.5 - 0.5 / fit, 0, 0.5 + 0.5 / fit, 1],
    radius: parseFloat(css.borderTopLeftRadius) || 0,
  };
}
