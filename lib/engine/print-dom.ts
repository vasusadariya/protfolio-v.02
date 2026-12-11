/**
 * DOM → text layer. Every character in the view's DOM is redrawn into an ink
 * map at the same spot, stamped with the moment it should type in:
 *   labels    from their data-t, one character every data-dt
 *   page text in reading order across the whole page
 * A thick halo of each glyph goes into the green channel so the print behind
 * the letters (grass, roots, soil) is knocked out, like a text shadow.
 */
import type { Photo } from '@/lib/tree';
import { getT, green, ink, newLayer, setT, squiggle, tape, type InkLayer } from './ink';
import { makeRng, type Rng } from './rng';
import type { Cam } from './renderer';

export function printDom(dom: HTMLElement, cam: Cam, W: number, docH: number, maxTex: number, photos: Photo[], seed: number, onPhoto: (l: InkLayer) => void) {
  const d = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
  const L = newLayer(0, 0, W, docH, maxTex, d, 1.6e7);
  L.box = [cam.x, cam.y, W / cam.z, docH / cam.z];
  const sy = window.scrollY;
  const rng = document.createRange();

  // page text types in reading order: count its characters first
  const page = dom.querySelector('.page');
  let total = 0;
  if (page) {
    const tw = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    while ((n = tw.nextNode())) total += (n.textContent ?? '').replace(/\s/g, '').length;
  }
  // on phones the text column can't dodge the branches, so clear a patch of paper behind it
  if (page && W < 640) {
    const rc = page.getBoundingClientRect();
    setT(0.01);
    green(L.a);
    L.a.fillRect(rc.left - 14, rc.top + sy - 14, rc.width + 28, rc.height + 28);
  }
  let typed = 0;
  const pageT = () => 0.04 + 0.92 * (total ? typed / total : 0);
  const lblCount = new Map<Element, number>();
  const ends = new Map<Element, number>();

  const tw = document.createTreeWalker(dom, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = tw.nextNode())) {
    const el = n.parentElement;
    if (!el || el.closest('[data-noprint]')) continue;
    const cs = getComputedStyle(el);
    const lite = !!el.closest('small,.meta,.hint');
    const c = lite ? L.l : L.a;
    const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    c.font = font;
    L.a.font = font;
    c.textBaseline = L.a.textBaseline = 'alphabetic';
    const fs = parseFloat(cs.fontSize);
    const host = el.closest<HTMLElement>('[data-t]');
    const inPage = !!el.closest('.page');
    const text = n.textContent ?? '',
      re = /\S+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      rng.setStart(n, m.index);
      rng.setEnd(n, m.index + m[0].length);
      const rc = rng.getClientRects()[0];
      if (!rc) continue;
      const mt = c.measureText(m[0]);
      const as = mt.fontBoundingBoxAscent || fs * 0.88,
        ds = mt.fontBoundingBoxDescent || fs * 0.24;
      const base = rc.top + sy + (rc.height - as - ds) / 2 + as;
      for (let i = 0; i < m[0].length; i++) {
        const ch = m[0][i];
        const x = rc.left + c.measureText(m[0].slice(0, i)).width;
        if (inPage) {
          setT(pageT());
          typed++;
        } else {
          const k = host ? (lblCount.get(host) ?? 0) : i;
          if (host) lblCount.set(host, k + 1);
          setT(Number(host?.dataset.t ?? 0) + k * Number(host?.dataset.dt ?? 0.015));
        }
        green(L.a);
        L.a.lineWidth = 6;
        L.a.strokeText(ch, x, base);
        ink(c);
        c.fillText(ch, x, base);
      }
      for (const sel of ['mark', 'a.lk', 'li']) {
        const e = el.closest(sel);
        if (e) ends.set(e, getT());
      }
    }
  }

  dom.querySelectorAll('mark').forEach((e) => {
    setT(ends.get(e) ?? 0);
    [...e.getClientRects()].forEach((rc) => squiggle(L.a, rc.left, rc.bottom + sy + 1, rc.width));
  });
  dom.querySelectorAll('.page a.lk').forEach((e) => {
    setT(ends.get(e) ?? 0);
    ink(L.l);
    rng.selectNodeContents(e);
    [...rng.getClientRects()].forEach((rc) => L.l.fillRect(rc.left, rc.bottom + sy - 1, rc.width, 1.2));
  });
  dom.querySelectorAll('.lbl.cur span').forEach((e) => {
    setT(0.02);
    ink(L.a);
    const rc = e.getBoundingClientRect();
    L.a.fillRect(rc.left, rc.bottom + sy - 1.5, rc.width, 1.7);
  });
  dom.querySelectorAll('.page li').forEach((e) => {
    const rc = e.getBoundingClientRect();
    setT(Math.max(0, (ends.get(e) ?? 0.05) - 0.05));
    ink(L.a);
    L.a.beginPath();
    L.a.arc(rc.left - 10, rc.top + sy + 11.5, 1.7, 0, 6.28);
    L.a.fill();
  });

  // photos: luminance into the light map's green channel; the shader halftones it
  dom.querySelectorAll<HTMLElement>('.ph').forEach((e) => {
    const i = Number(e.dataset.i),
      p = photos[i],
      rc = e.getBoundingClientRect();
    const x = rc.left,
      y = rc.top + sy,
      w = rc.width,
      h = rc.height,
      rp = makeRng(seed + i);
    const cap = e.parentElement?.querySelector('figcaption');
    const t = Math.max(0, (cap ? firstTime(cap) : 0.5) - 0.04);
    setT(t);
    green(L.a);
    L.a.fillRect(x - 6, y - 6, w + 12, h + 12);
    photo(L, placeholder(w, h, rp), x, y, w, h, t);
    setT(t);
    if (rp() < 0.5) tape(L.l, x + w / 2 - 37, y - 10, 74, rp() * 0.14 - 0.07);
    else {
      tape(L.l, x - 16, y + 6, 70, -0.62);
      tape(L.l, x + w - 54, y - 12, 70, 0.62);
    }
    if (p?.src) {
      const img = new Image();
      img.onload = () => {
        if (photo(L, img, x, y, w, h, t)) onPhoto(L);
      };
      img.src = p.src;
    }
  });
  return L;

  function firstTime(cap: Element) {
    // the caption's first character time: find it by re-walking cheaply
    let k = 0;
    const tw2 = document.createTreeWalker(page!, NodeFilter.SHOW_TEXT);
    let q: Node | null;
    while ((q = tw2.nextNode())) {
      if (cap.contains(q)) return 0.04 + 0.92 * (total ? k / total : 0);
      k += (q.textContent ?? '').replace(/\s/g, '').length;
    }
    return 0.5;
  }
}

function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
  const k = Math.max(w / img.width, h / img.height),
    iw = img.width * k,
    ih = img.height * k;
  g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}

/** photo luminance → green channel of the light map, stamped with time t */
function photo(L: InkLayer, src: HTMLImageElement | HTMLCanvasElement, x: number, y: number, w: number, h: number, t: number) {
  const tf = L.l.getTransform(),
    d = tf.a;
  const tc = document.createElement('canvas');
  tc.width = Math.max(1, Math.round(w * d));
  tc.height = Math.max(1, Math.round(h * d));
  const g = tc.getContext('2d', { willReadFrequently: true })!;
  if (src instanceof HTMLImageElement) cover(g, src, tc.width, tc.height);
  else g.drawImage(src, 0, 0, tc.width, tc.height);
  try {
    const id = g.getImageData(0, 0, tc.width, tc.height),
      D = id.data,
      tb = Math.round(5 + 250 * t);
    for (let i = 0; i < D.length; i += 4) {
      const lum = D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11;
      D[i] = 0;
      D[i + 1] = Math.max(2, lum);
      D[i + 2] = tb;
      D[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
  } catch {
    return false; // cross-origin image without CORS headers
  }
  const l = L.l;
  l.save();
  l.setTransform(1, 0, 0, 1, 0, 0);
  const X = Math.round(x * d + tf.e),
    Y = Math.round(y * d + tf.f);
  l.globalCompositeOperation = 'source-over';
  l.fillStyle = '#000';
  l.fillRect(X, Y, tc.width, tc.height);
  l.drawImage(tc, X, Y);
  l.restore();
  return true;
}

/** soft landscape-with-a-figure, so empty photo slots still print like photos */
function placeholder(w: number, h: number, rp: Rng) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, w | 0);
  cv.height = Math.max(1, h | 0);
  const g = cv.getContext('2d')!;
  const sm = document.createElement('canvas');
  sm.width = Math.ceil(w / 10);
  sm.height = Math.ceil(h / 10);
  const x = sm.getContext('2d')!,
    W = sm.width,
    H = sm.height;
  const gr = x.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#f0f0f0');
  gr.addColorStop(0.6, '#a0a0a0');
  gr.addColorStop(1, '#3c3c3c');
  x.fillStyle = gr;
  x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff';
  x.beginPath();
  x.arc(W * (0.2 + rp() * 0.6), H * (0.2 + rp() * 0.2), Math.max(1, W * 0.09), 0, 6.28);
  x.fill();
  x.fillStyle = '#363636';
  x.beginPath();
  x.moveTo(0, H);
  for (let i = 0; i <= 8; i++) x.lineTo((W * i) / 8, H * (0.55 + rp() * 0.25));
  x.lineTo(W, H);
  x.fill();
  x.fillStyle = '#1a1a1a';
  const cx = W * (0.25 + rp() * 0.5);
  x.beginPath();
  x.ellipse(cx, H * 0.5, W * 0.07, H * 0.09, 0, 0, 6.28);
  x.fill();
  x.fillRect(cx - W * 0.1, H * 0.6, W * 0.2, H * 0.5);
  g.imageSmoothingEnabled = true;
  g.drawImage(sm, 0, 0, cv.width, cv.height);
  return cv;
}
