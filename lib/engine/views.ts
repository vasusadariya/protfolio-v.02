/**
 * The DOM for each view. It is invisible (the shader prints the text) but it
 * is what you click, select and what screen readers read. Everything is
 * placed in screen coordinates for the view's resting camera; data-t on a
 * label is when (in the view's timeline) it starts typing.
 */
import type { Indexed, Photo, SiteNode } from '@/lib/tree';
import { makeRng } from './rng';
import { toScreen, type BranchPlan, type PagePlan, type World } from './world';
import type { Pt } from './ink';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (s: string) =>
  esc(s)
    .replace(/\[\[(.+?)\]\]/g, '<mark>$1</mark>')
    .replace(/\{(.+?)\|(.+?)\}/g, (_m, t: string, u: string) =>
      u.startsWith('/') ? `<a class="lk" href="${u}">${t}</a>` : `<a class="lk" href="${u}" target="_blank" rel="noopener">${t}</a>`,
    );

function label(dom: HTMLElement, idx: Indexed, k: SiteNode, [x, y]: Pt, side: number, opts: { current?: boolean; t?: number; dt?: number } = {}) {
  const a = document.createElement('a');
  a.className = 'lbl ' + (side < 0 ? 'l' : 'r') + (opts.current ? ' cur' : '');
  if (k.href) {
    a.href = k.href;
    if (!k.href.startsWith('mailto:')) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
  } else a.href = idx.pathOf.get(k) ?? '/';
  if (opts.current) a.setAttribute('aria-current', 'page');
  a.dataset.t = String(opts.t ?? 0);
  a.dataset.dt = String(opts.dt ?? 0.012);
  a.innerHTML = `<span>${esc(k.name)}${opts.current ? '.' : ''}</span>` + (k.sub ? `<small>${esc(k.sub)}</small>` : '');
  a.style.left = x + 'px';
  a.style.top = y + 'px';
  dom.appendChild(a);
  return a;
}

export function rootDom(dom: HTMLElement, w: World, idx: Indexed) {
  [...w.anchors.values()].forEach((a, i) => label(dom, idx, a.node, a.label, a.side, { t: 0.05 + i * 0.07, dt: 0.022 }));
  const ant = document.createElement('div');
  ant.className = 'ant';
  ant.dataset.noprint = '';
  ant.setAttribute('aria-hidden', 'true');
  ant.style.top = w.gy - 7 + 'px';
  ant.innerHTML =
    '<svg width="16" height="9" viewBox="0 0 16 9" fill="#b8bbc3" stroke="#b8bbc3" stroke-width=".8" stroke-linecap="round"><ellipse cx="3.5" cy="4.6" rx="3" ry="2.2"/><ellipse cx="8" cy="4.6" rx="1.8" ry="1.5"/><circle cx="11.8" cy="4.2" r="1.7"/><path d="M6 6l-2 2.6M8 6l0 2.8M9.5 6l2 2.6M13 3l2-2.4" fill="none"/></svg>';
  dom.appendChild(ant);
  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.dataset.t = '0.6';
  hint.textContent = 'double-click the sky to regrow';
  dom.appendChild(hint);
  return w.H;
}

export function branchDom(dom: HTMLElement, w: World, idx: Indexed, b: BranchPlan) {
  const a = w.anchors.get(b.node)!;
  label(dom, idx, b.node, toScreen(a.label, b.cam), a.side, { current: true, t: 0 });
  for (const it of b.items) label(dom, idx, it.node, toScreen(it.label, b.cam), it.side, { t: it.t });
  return w.H;
}

export function pageDom(dom: HTMLElement, w: World, idx: Indexed, p: PagePlan, photos: Photo[]) {
  for (const l of p.labels) label(dom, idx, l.node, toScreen(l.pos, p.cam), l.side, { current: true, t: 0 });
  const n = p.node;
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
    const rp = makeRng(w.seed + 3);
    html += photos
      .map((ph, i) => {
        const dw = Math.round(Math.min(p.width * 0.86, ph.w >= ph.h ? 350 : 280)),
          dh = Math.round((dw * ph.h) / ph.w),
          ml = Math.round(rp() * Math.max(0, p.width - dw - 20) * 0.5);
        return `<figure style="margin-left:${ml}px"><div class="ph" data-i="${i}" role="img" aria-label="${esc(ph.note)}" style="width:${dw}px;height:${dh}px"></div><figcaption>↑ ${esc(ph.note)}</figcaption></figure>`;
      })
      .join('');
    if (photos.some((ph) => !ph.src)) html += `<p class="meta">(placeholder prints. real photos soon.)</p>`;
  }
  page.innerHTML = html;
  Object.assign(page.style, { left: p.textLeft + 'px', top: p.textTop + 'px', width: p.width + 'px' });
  dom.appendChild(page);
  const groundS = (w.gy - p.cam.y) * p.cam.z;
  const fig = page.querySelector('figure');
  if (fig) {
    const top = p.textTop + fig.offsetTop;
    if (top < groundS + 60 && top > groundS - 260) fig.style.marginTop = parseFloat(getComputedStyle(fig).marginTop) + (groundS + 60 - top) + 'px';
  }
  // tall enough to scroll down past the grass into the soil
  return Math.max(w.H, p.textTop + page.offsetHeight + 140, groundS + 280);
}
