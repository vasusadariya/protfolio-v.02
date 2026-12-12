/**
 * Ink-map primitives. Nothing here is what you see: these draw *where ink goes*
 * and *when it appears*, and the shader (shader.ts) decides how it prints.
 *
 * Every draw is stamped with a reveal time T in [0,1] (blue channel). The
 * shader shows a pixel once the layer's progress passes its T, which is how
 * branches grow, leaves pop in, text types and everything retracts again.
 *
 *   ink map  A: R = solid ink   G = foliage field    B = reveal time
 *   light    L: R = light ink   G = photo tone       B = reveal time
 *   (text layers use A.G as a "halo" that knocks the print out behind letters)
 *
 * Canvases are drawn with the 'lighten' blend so each channel keeps its max.
 */
import { r, rr } from './rng';

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

export interface InkLayer {
  A: HTMLCanvasElement;
  L: HTMLCanvasElement;
  a: Ctx;
  l: Ctx;
  /** world rect the textures cover: x, y, w, h */
  box: [number, number, number, number];
}

/** canvases covering canvas-space rect (x,y,w,h); `box` defaults to the same rect in world space */
export function newLayer(x: number, y: number, w: number, h: number, maxTex: number, dPref = 1.5, areaCap = 1.4e7): InkLayer {
  let d = dPref;
  while ((w * d > maxTex || h * d > maxTex || w * h * d * d > areaCap) && d > 0.35) d -= 0.05;
  const mk = (): [HTMLCanvasElement, Ctx] => {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * d));
    cv.height = Math.max(1, Math.round(h * d));
    const c = cv.getContext('2d')!;
    c.fillStyle = '#000';
    c.fillRect(0, 0, cv.width, cv.height);
    c.scale(d, d);
    c.translate(-x, -y);
    c.globalCompositeOperation = 'lighten';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    return [cv, c];
  };
  const [A, a] = mk();
  const [L, l] = mk();
  return { A, L, a, l, box: [x, y, w, h] };
}

/* ── reveal time ── */
let T = 0;
export const setT = (t: number) => {
  T = Math.max(0, Math.min(1, t));
};
export const getT = () => T;
const tb = (t = T) => Math.round(5 + 250 * Math.max(0, Math.min(1, t)));
/** solid / light ink colour at the current time */
export function ink(c: Ctx, t = T) {
  const s = `rgb(255,0,${tb(t)})`;
  c.fillStyle = s;
  c.strokeStyle = s;
}
/** green-channel colour at the current time (foliage field or text halo) */
export function green(c: Ctx, t = T) {
  const s = `rgb(0,255,${tb(t)})`;
  c.fillStyle = s;
  c.strokeStyle = s;
}

/* ── geometry helpers ── */
export const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export function qat(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
}
export function qtan(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
  return [2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1])];
}

/* ── solid ink ── */
export function dot(c: Ctx, x: number, y: number, rad: number) {
  ink(c);
  c.beginPath();
  c.arc(x, y, Math.max(0.3, rad), 0, Math.PI * 2);
  c.fill();
}
export function seg(c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number) {
  ink(c);
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}
/** tapered quadratic stroke that grows from p0 (time t0) to p2 (time t1) */
export function stroke(c: Ctx, p0: Pt, p1: Pt, p2: Pt, w0: number, w1: number, n = 24, t0 = T, t1 = T) {
  let a = p0;
  for (let i = 1; i <= n; i++) {
    const b = qat(p0, p1, p2, i / n);
    setT(t0 + ((t1 - t0) * i) / n);
    seg(c, a[0], a[1], b[0], b[1], w0 + ((w1 - w0) * i) / n);
    a = b;
  }
}

/* ── foliage field: soft ellipses the shader cuts into leaves; they grow outward over `spread` ── */
export function puff(c: Ctx, x: number, y: number, rx: number, ry: number, al: number, spread = 0.05) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(0,255,${tb(T)},${al})`);
  g.addColorStop(0.62, `rgba(0,255,${tb(T + spread * 0.6)},${al * 0.86})`);
  g.addColorStop(1, `rgba(0,255,${tb(T + spread)},0)`);
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, rx, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
export function foliage(c: Ctx, x: number, y: number, rx: number, ry: number, spread = 0.05) {
  puff(c, x, y, rx * 0.8, ry * 0.8, 0.9, spread);
  const n = 5 + ((r() * 4) | 0);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28,
      d = r() * 0.55;
    puff(c, x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d * 0.8, rx * rr(0.45, 0.75), ry * rr(0.5, 0.85), rr(0.72, 0.95), spread);
  }
}

/** trunk drawn in slices so it grows upward from t0 (base) to t1 (top) */
export function trunk(c: Ctx, x: number, yb: number, yt: number, wb: number, wt: number, t0: number, t1: number) {
  const n = 60;
  const at = (i: number): [number, number, number] => {
    const k = i / n;
    return [yb + (yt - yb) * k, (wb + (wt - wb) * k) / 2, Math.sin(k * 9) * 0.25];
  };
  for (let i = 0; i < n; i++) {
    const [ya, wa, ja] = at(i),
      [yb2, wb2, jb] = at(i + 1);
    setT(t0 + ((t1 - t0) * (i + 1)) / n);
    ink(c);
    c.beginPath();
    c.moveTo(x - wa + ja, ya + 0.6);
    c.lineTo(x + wa + ja, ya + 0.6);
    c.lineTo(x + wb2 + jb, yb2);
    c.lineTo(x - wb2 + jb, yb2);
    c.closePath();
    c.fill();
  }
}

/**
 * The tree: a straight trunk with stacked, alternating foliage pads.
 * It grows over [t0, t1]: trunk bottom→top, each pad appearing as the trunk passes it.
 */
export function tree(c: Ctx, tx: number, top: number, bot: number, gy: number, hw: number, wb: number, t0: number, t1: number) {
  const yt = top + hw * 0.1;
  const tAt = (y: number) => t0 + (t1 - t0) * 0.85 * Math.min(1, Math.max(0, (gy - y) / (gy - yt)));
  trunk(c, tx, gy + 3, yt, wb, Math.max(2.2, wb * 0.28), t0, t0 + (t1 - t0) * 0.85);
  let y = top + hw * 0.42,
    side = r() < 0.5 ? -1 : 1;
  while (y < bot) {
    const t = (y - top) / (bot - top),
      env = 0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.92 * t));
    const rx = hw * rr(0.7, 0.98) * env,
      ry = rx * rr(0.5, 0.64),
      cx = tx + side * rx * rr(0.2, 0.45);
    const tip: Pt = [cx + side * rx * 0.35, y - ry * 0.15];
    stroke(c, [tx, y + ry * 0.5], [tx + side * rx * 0.25, y + ry * 0.2], tip, Math.max(3, wb * 0.45), 1.6, 12, tAt(y + ry * 0.5), tAt(y) + 0.03);
    setT(tAt(y) + 0.02);
    foliage(c, cx, y, rx, ry, 0.08);
    limbs(c, tip, side, rx, tAt(y) + 0.05);
    if (r() < 0.5) {
      setT(tAt(y + ry * 0.4) + 0.02);
      foliage(c, tx - side * rx * rr(0.1, 0.3), y + ry * rr(0.3, 0.6), rx * 0.5, ry * 0.6, 0.06);
    }
    side = -side;
    y += ry * rr(1.1, 1.45);
  }
  setT(tAt(top) + 0.03);
  foliage(c, tx + rr(-4, 4), top + hw * 0.12, hw * 0.42, hw * 0.36, 0.08);
}

/** small forked twigs poking out past a pad, each with a tiny leaf bunch */
export function limbs(c: Ctx, from: Pt, side: number, rx: number, t: number) {
  const n = 1 + ((r() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + side * rr(0.25, 1.15),
      L = rx * rr(0.35, 0.65),
      e: Pt = [from[0] + Math.cos(a) * L, from[1] + Math.sin(a) * L];
    setT(t);
    seg(c, from[0], from[1], e[0], e[1], 1.5);
    for (const s of [-1, 1]) {
      const aa = a + s * rr(0.35, 0.6),
        l2 = L * rr(0.25, 0.45);
      seg(c, e[0], e[1], e[0] + Math.cos(aa) * l2, e[1] + Math.sin(aa) * l2, 1.1);
    }
    setT(t + 0.02);
    puff(c, e[0], e[1], rr(4, 7), rr(3.5, 6), 0.9, 0.03);
  }
}

/** twig with an arrow fork at its far end and a couple of leaves; grows from (x0,y0) */
export function twig(c: Ctx, x0: number, y0: number, x1: number, y1: number, t0 = T, t1 = T) {
  const m: Pt = [(x0 + x1) / 2 + rr(-5, 5), (y0 + y1) / 2 + rr(-6, 6)];
  stroke(c, [x0, y0], m, [x1, y1], 3, 1.3, 16, t0, t1);
  setT(t1);
  const a = Math.atan2(y1 - m[1], x1 - m[0]);
  for (const s of [-1, 1]) {
    const aa = a + Math.PI + s * rr(0.45, 0.7),
      L = rr(5, 9);
    seg(c, x1, y1, x1 + Math.cos(aa) * L, y1 + Math.sin(aa) * L, 1.2);
  }
  for (let i = 0; i < 2; i++) {
    const k = rr(0.15, 0.55),
      p = qat([x0, y0], m, [x1, y1], k);
    setT(t0 + (t1 - t0) * k);
    puff(c, p[0] + rr(-2, 2), p[1] + rr(-4, 1), rr(5, 7.5), rr(3.5, 5), 0.9, 0.03);
  }
}

export function grass(c: Ctx, x0: number, x1: number, gy: number) {
  ink(c);
  for (let x = x0; x < x1; x += 2) c.fillRect(x, gy - rr(0, 2), 2.4, rr(3, 7));
  for (let x = x0; x < x1; x += rr(0.7, 1.9)) {
    const h = r() < 0.1 ? rr(22, 40) : rr(6, 21),
      l = rr(-6, 6);
    c.lineWidth = rr(0.7, 1.3);
    c.beginPath();
    c.moveTo(x, gy + 2);
    c.quadraticCurveTo(x + l * 0.3, gy - h * 0.6, x + l, gy - h);
    c.stroke();
  }
  const nw = ((x1 - x0) / 38) | 0;
  for (let i = 0; i < nw; i++) {
    const x = rr(x0, x1),
      h = rr(26, 105),
      l = rr(-12, 12),
      tx = x + l,
      ty = gy - h,
      k = r();
    ink(c);
    c.lineWidth = rr(0.8, 1.2);
    c.beginPath();
    c.moveTo(x, gy);
    c.quadraticCurveTo(x + l * 0.2, gy - h * 0.6, tx, ty);
    c.stroke();
    if (k < 0.3) puff(c, tx, ty, rr(4, 6.5), rr(4, 6), 0.8, 0);
    else if (k < 0.55) {
      for (let j = 0; j < 7; j++) {
        const a = -Math.PI / 2 + rr(-1.1, 1.1),
          L = rr(4, 9);
        seg(c, tx, ty, tx + Math.cos(a) * L, ty + Math.sin(a) * L, 0.6);
        dot(c, tx + Math.cos(a) * L, ty + Math.sin(a) * L, 1.2);
      }
    } else if (k < 0.8) {
      ink(c);
      for (let j = 0; j < 9; j++) {
        c.beginPath();
        c.ellipse(tx + (j % 2 ? 1.9 : -1.9), ty + j * 3, 1.1, 2, j % 2 ? 0.5 : -0.5, 0, 6.28);
        c.fill();
      }
    } else {
      dot(c, tx, ty, 2);
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * 6.28;
        seg(c, tx, ty, tx + Math.cos(a) * 4.5, ty + Math.sin(a) * 4.5, 1.1);
      }
    }
    for (let j = 0; j < 2; j++) {
      const yy = gy - h * rr(0.12, 0.5),
        s = r() < 0.5 ? -1 : 1;
      puff(c, x + l * 0.1 + s * 5, yy - 3, rr(3.5, 5), rr(1.8, 2.5), 0.75, 0);
    }
  }
}

export function roots(c: Ctx, x: number, y: number, a: number, len: number, wd: number, depth: number) {
  if (depth <= 0 || len < 4) return;
  let px = x,
    py = y;
  for (let i = 0; i < 6; i++) {
    a = Math.min(Math.PI - 0.2, Math.max(0.2, a + rr(-0.28, 0.28)));
    const nx = px + (Math.cos(a) * len) / 6,
      ny = py + (Math.sin(a) * len) / 6;
    seg(c, px, py, nx, ny, Math.max(0.6, wd * (1 - i / 12)));
    px = nx;
    py = ny;
    if (r() < 0.3) roots(c, px, py, a + rr(-0.9, 0.9), len * rr(0.3, 0.55), wd * 0.55, depth - 1);
  }
  roots(c, px, py, a + rr(-0.5, 0.5), len * 0.6, wd * 0.7, depth - 1);
}

/** light ink: specks, pebbles and dotted worm trails */
export function soil(l: Ctx, x0: number, x1: number, y0: number, y1: number) {
  const w = x1 - x0,
    area = w * (y1 - y0);
  ink(l);
  for (let i = 0; i < area / 700; i++) {
    l.beginPath();
    l.arc(rr(x0, x1), rr(y0, y1), rr(0.5, 1.4), 0, 6.28);
    l.fill();
  }
  for (let i = 0; i < area / 38000; i++) {
    l.beginPath();
    l.ellipse(rr(x0, x1), rr(y0 + 20, y1), rr(2.5, 8), rr(2, 5.5), rr(0, 3), 0, 6.28);
    l.fill();
  }
  for (let i = 0; i < area / 140000 + 1; i++) {
    const sx = rr(x0 - 60, x0 + w * 0.6),
      y = rr(y0 + 50, y1 - 20),
      len = rr(w * 0.15, w * 0.5),
      ph = r() * 6,
      amp = rr(3, 10);
    for (let s = 0; s < len; s += rr(5, 8)) {
      l.beginPath();
      l.arc(sx + s, y + Math.sin(s / 40 + ph) * amp, rr(0.8, 1.4), 0, 6.28);
      l.fill();
    }
  }
}
export function sky(l: Ctx, x0: number, x1: number, y0: number, y1: number) {
  ink(l);
  for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / 9000; i++) {
    l.beginPath();
    l.arc(rr(x0, x1), rr(y0, y1), rr(0.5, 1.1), 0, 6.28);
    l.fill();
  }
}
export function beetle(c: Ctx, x: number, y: number, s: number, rot: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  ink(c);
  c.beginPath();
  c.ellipse(0, 0, 4 * s, 6 * s, 0, 0, 6.28);
  c.fill();
  dot(c, 0, -7 * s, 2.4 * s);
  for (const k of [-1, 1]) {
    for (let j = 0; j < 3; j++) seg(c, k * 3 * s, (j - 1) * 3.5 * s, k * 8 * s, (j - 1) * 4.6 * s, 0.9);
    seg(c, k * s, -9 * s, k * 4 * s, -13 * s, 0.8);
  }
  c.restore();
}
export function squiggle(c: Ctx, x: number, y: number, w: number) {
  ink(c);
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(x, y);
  for (let i = 2; i <= w; i += 3) c.lineTo(x + i, y + Math.sin(i * 0.33) * 0.9 + rr(-0.35, 0.35));
  c.stroke();
}
export function tape(l: Ctx, x: number, y: number, w: number, a: number) {
  l.save();
  l.translate(x, y);
  l.rotate(a);
  ink(l);
  l.beginPath();
  l.moveTo(0, 0);
  for (let i = 1; i <= 5; i++) l.lineTo((w * i) / 5, rr(-1, 1));
  for (let i = 1; i <= 5; i++) l.lineTo(w + rr(-3, 3), (20 * i) / 5);
  for (let i = 4; i >= 0; i--) l.lineTo((w * i) / 5, 20 + rr(-1, 1));
  for (let i = 4; i >= 1; i--) l.lineTo(rr(-3, 3), (20 * i) / 5);
  l.closePath();
  l.fill();
  l.restore();
}
