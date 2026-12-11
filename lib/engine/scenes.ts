/**
 * The three views. Each one lays out its DOM (labels / text column) inside the
 * world layer and draws the matching ink map. Text is printed afterwards by
 * print-dom.ts, once the DOM has its final positions.
 */
import type { Indexed, Photo, SiteNode } from '@/lib/tree';
import { beetle, foliage, grass, newScene, puff, qat, qtan, roots, seg, sky, soil, stroke, tree, twig, type InkScene } from './ink';
import { makeRng, rr } from './rng';

export interface SceneCtx {
  world: HTMLElement;
  W: number;
  H: number;
  maxTex: number;
  idx: Indexed;
  photos: Photo[];
  seed: number;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (s: string) =>
  esc(s)
    .replace(/\[\[(.+?)\]\]/g, '<mark>$1</mark>')
    .replace(/\{(.+?)\|(.+?)\}/g, (_m, t: string, u: string) =>
      u.startsWith('/') ? `<a class="lk" href="${u}">${t}</a>` : `<a class="lk" href="${u}" target="_blank" rel="noopener">${t}</a>`,
    );
const estW = (k: SiteNode) => Math.max(k.name.length * 8, (k.sub ?? '').length * 6.8) + 12;

function addLabel(ctx: SceneCtx, k: SiteNode, x: number, y: number, side: number, current = false) {
  const a = document.createElement('a');
  a.className = 'lbl ' + (side < 0 ? 'l' : 'r') + (current ? ' cur' : '');
  if (k.href) {
    a.href = k.href;
    if (!k.href.startsWith('mailto:')) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
  } else if (!current) a.href = ctx.idx.pathOf.get(k) ?? '/';
  else a.setAttribute('aria-current', 'page');
  a.innerHTML = `<span>${esc(k.name)}${current ? '.' : ''}</span>` + (k.sub ? `<small>${esc(k.sub)}</small>` : '');
  a.style.left = x + 'px';
  a.style.top = y + 'px';
  ctx.world.appendChild(a);
  return a;
}

/* ── view 1: the whole tree; branches are the menu ── */
export function rootScene(ctx: SceneCtx, n: SiteNode): InkScene {
  const { W, H } = ctx,
    mob = W < 640,
    gy = H * (mob ? 0.82 : 0.86),
    tx = W / 2,
    top = H * 0.17,
    bot = gy - H * 0.22;
  const hw = Math.max(56, Math.min(120, H * 0.145, W * 0.17));
  const s = newScene(W, H, ctx.maxTex),
    c = s.a;
  sky(s.l, W, 0, gy);
  tree(c, tx, top, bot, gy, hw, mob ? 6 : 8);
  const kids = n.kids ?? [],
    N = kids.length;
  kids.forEach((kid, i) => {
    const t = (N - 1 - i + 0.5) / N,
      y = top + (bot - top) * (0.06 + 0.86 * t) + rr(-8, 8),
      side = i % 2 ? -1 : 1;
    let lx = tx + side * (hw * 0.95 + (mob ? 24 : 62) + rr(0, mob ? 6 : 26));
    const ew = estW(kid),
      ly = y + rr(-10, 6);
    lx = side < 0 ? Math.max(lx, ew + 12) : Math.min(lx, W - ew - 12);
    twig(c, tx + side * hw * rr(0.25, 0.4), y, lx - side * 7, ly);
    addLabel(ctx, kid, lx, ly, side);
  });
  grass(c, 0, W, gy);
  soil(s.l, W, gy + 8, H);
  for (let i = 0; i < 5; i++) roots(c, tx + rr(-3, 3), gy + 5, Math.PI / 2 + rr(-1.1, 1.1), rr(20, 55), 1.8, 4);

  const ant = document.createElement('div');
  ant.className = 'ant';
  ant.dataset.noprint = '';
  ant.setAttribute('aria-hidden', 'true');
  ant.style.top = gy - 7 + 'px';
  ant.innerHTML =
    '<svg width="16" height="9" viewBox="0 0 16 9" fill="#b8bbc3" stroke="#b8bbc3" stroke-width=".8" stroke-linecap="round"><ellipse cx="3.5" cy="4.6" rx="3" ry="2.2"/><ellipse cx="8" cy="4.6" rx="1.8" ry="1.5"/><circle cx="11.8" cy="4.2" r="1.7"/><path d="M6 6l-2 2.6M8 6l0 2.8M9.5 6l2 2.6M13 3l2-2.4" fill="none"/></svg>';
  ctx.world.appendChild(ant);
  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.textContent = 'double-click the sky to regrow';
  ctx.world.appendChild(hint);
  return s;
}

/* ── view 2: one branch; each item is a leaf pad with a label ── */
export function branchScene(ctx: SceneCtx, n: SiteNode): InkScene {
  const { W, H } = ctx,
    mob = W < 640,
    s = newScene(W, H, ctx.maxTex),
    c = s.a;
  sky(s.l, W, 0, H);
  const p0: [number, number] = [-30, H * (mob ? 0.88 : 0.92)],
    p1: [number, number] = [W * (mob ? 0.3 : 0.36), H * 0.45],
    p2: [number, number] = [W * (mob ? 0.84 : 0.8), H * (mob ? 0.2 : 0.16)];
  stroke(c, p0, p1, p2, 7, 1.4, 60);
  for (let t = 0.06; t < 0.98; t += rr(0.05, 0.08)) {
    const p = qat(p0, p1, p2, t),
      d = qtan(p0, p1, p2, t),
      a = Math.atan2(d[1], d[0]),
      sz = rr(10, 17) * (1.15 - t * 0.5);
    foliage(c, p[0] + Math.sin(a) * rr(-6, 6), p[1] + rr(-5, 5), sz * 1.6, sz * 1.2);
  }
  const tip = qat(p0, p1, p2, 1);
  for (let i = 0; i < 4; i++) {
    const a = -0.6 + rr(-1, 1),
      L = rr(10, 22),
      e: [number, number] = [tip[0] + Math.cos(a) * L, tip[1] + Math.sin(a) * L];
    seg(c, tip[0], tip[1], e[0], e[1], 0.9);
    puff(c, e[0], e[1], rr(4, 6), rr(3, 5), 0.8);
  }
  const items = n.kids ?? [],
    N = items.length;
  items.forEach((k, i) => {
    const t = 0.2 + 0.72 * (N === 1 ? 0.5 : i / (N - 1)),
      p = qat(p0, p1, p2, t),
      d = qtan(p0, p1, p2, t),
      L = Math.hypot(d[0], d[1]);
    const s1 = i % 2 ? 1 : -1;
    let nx = (-d[1] / L) * s1,
      ny = (d[0] / L) * s1;
    const dist = rr(48, 64),
      ew = estW(k);
    let lx = p[0] + nx * dist;
    if ((nx >= 0 && lx + ew > W - 14) || (nx < 0 && lx - ew < 14)) {
      nx = -nx;
      ny = -ny;
      lx = p[0] + nx * dist;
    }
    const ly = p[1] + ny * dist;
    foliage(c, p[0], p[1], rr(28, 34), rr(19, 24));
    twig(c, p[0] + nx * 16, p[1] + ny * 16, lx - nx * 6, ly - ny * 6);
    addLabel(ctx, k, lx, ly, nx < 0 ? -1 : 1);
  });
  addLabel(ctx, n, mob ? 22 : W * 0.07, H * (mob ? 0.08 : 0.1), 1, true);
  return s;
}

/* ── view 3: a page beside a cropped tree; scrolls down into the soil ── */
export function pageScene(ctx: SceneCtx, n: SiteNode): InkScene {
  const { W, H } = ctx,
    mob = W < 720;
  const left = mob ? 26 : Math.max(W * 0.37, 250),
    top = mob ? 140 : 86,
    width = mob ? W - 50 : Math.min(480, W - left - 44);
  const page = document.createElement('article');
  page.className = 'page';
  let html = '';
  if (n.hi) {
    let v = 1;
    try {
      v = Number(localStorage.getItem('vasu-visits') ?? 0) + 1;
      localStorage.setItem('vasu-visits', String(v));
    } catch {}
    html += `<p class="hi"><span title="you've been here ${v} time${v > 1 ? 's' : ''}">hi, visitor.</span></p>`;
  }
  if (n.meta) html += `<p class="meta">${esc(n.meta)}</p>`;
  for (const b of n.body ?? []) html += typeof b === 'string' ? `<p>${fmt(b)}</p>` : `<ul>${b.ul.map((x) => `<li>${fmt(x)}</li>`).join('')}</ul>`;
  if (n.links)
    html += `<p class="links">${n.links.map(([t, u]) => `<a class="lk" href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join('')}</p>`;
  if (n.photos) {
    const rp = makeRng(ctx.seed + 3);
    html += ctx.photos
      .map((p, i) => {
        const dw = Math.round(Math.min(width * 0.86, p.w >= p.h ? 350 : 280)),
          dh = Math.round((dw * p.h) / p.w),
          ml = Math.round(rp() * Math.max(0, width - dw - 20) * 0.5);
        return `<figure style="margin-left:${ml}px"><div class="ph" data-i="${i}" role="img" aria-label="${esc(p.note)}" style="width:${dw}px;height:${dh}px"></div><figcaption>↑ ${esc(p.note)}</figcaption></figure>`;
      })
      .join('');
    if (ctx.photos.some((p) => !p.src)) html += `<p class="meta">(placeholder prints. real photos soon.)</p>`;
  }
  page.innerHTML = html;
  Object.assign(page.style, { left: left + 'px', top: top + 'px', width: width + 'px' });
  ctx.world.appendChild(page);

  const kids = [...page.children] as HTMLElement[];
  const txt = kids.filter((e) => e.tagName !== 'FIGURE' && !(n.photos && e === page.lastElementChild)).pop();
  const tEnd = top + (txt ? txt.offsetTop + txt.offsetHeight : 0);
  const SH = Math.max(H, top + page.offsetHeight + 130),
    gy = Math.min(SH - 90, Math.max(H * 0.6, tEnd + 50));

  const s = newScene(W, SH, ctx.maxTex),
    c = s.a;
  const tx = mob ? 8 : W * 0.085,
    hw = mob ? 70 : Math.min(130, Math.max(80, W * 0.11));
  sky(s.l, W, 0, gy);
  tree(c, tx, -hw * 0.6, mob ? 120 : gy - 170, gy, hw, mob ? 6 : 10);
  const ty = mob ? 62 : 150,
    lx = tx + hw * 1.05 + (mob ? 24 : 40);
  twig(c, tx + hw * 0.55, ty + rr(-6, 6), lx - 7, ty);
  addLabel(ctx, n, lx, ty, 1, true);
  grass(c, 0, W, gy, [left - 30, left + width + 30, Math.max(10, gy - tEnd - 14)]);
  soil(s.l, W, gy + 8, SH);
  for (let i = 0; i < 7; i++) roots(c, tx + rr(-4, 4), gy + 5, Math.PI / 2 + rr(-1.2, 0.9), rr(60, mob ? 130 : 220), 2.6, 5);
  beetle(c, W * rr(0.72, 0.92), Math.min(SH - 30, gy + rr(70, 220)), 1.1, rr(-0.6, 0.6));
  return s;
}
