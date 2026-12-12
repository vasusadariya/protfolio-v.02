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

const ROT = [-4, 3.5, -2, 5, -3, 2.5];
const tipFor = (v: number | null) => (v ? `you're visitor number ${v.toLocaleString('en-US')} on this tree` : 'thanks for stopping by');

export function hiLine(v: number | null) {
  return `hi, visitor${v ? ` #${v.toLocaleString('en-US')}` : ''}.`;
}

export function pageDom(dom: HTMLElement, w: World, idx: Indexed, p: PagePlan, photos: Photo[], visits: number | null) {
  for (const l of p.labels) label(dom, idx, l.node, toScreen(l.pos, p.cam), l.side, { current: true, t: 0 });
  const n = p.node;
  const W = w.W;

  // the photo pile sits beside the text on wide screens (like natochi), else stacks below
  const PILE = 300;
  let width = p.width;
  let beside = false;
  if (n.photos && !w.mob) {
    const room = W - 28 - PILE - 54 - p.textLeft;
    if (room >= 330) {
      beside = true;
      width = Math.min(width, Math.max(330, Math.min(420, room)));
    }
  }

  const page = document.createElement('article');
  page.className = 'page';
  let html = '';
  if (n.hi) html += `<p class="hi"><span class="tip" data-tip="${esc(tipFor(visits))}">${hiLine(visits)}</span></p>`;
  if (n.meta) html += `<p class="meta">${esc(n.meta)}</p>`;
  for (const b of n.body ?? []) {
    if (typeof b === 'string') html += `<p>${fmt(b)}</p>`;
    else if ('ul' in b) html += `<ul>${b.ul.map((x) => `<li>${fmt(x)}</li>`).join('')}</ul>`;
    else if ('loud' in b) html += `<p class="loud">${esc(b.loud)}</p>`;
    else if (b.img.src) {
      const iw = Math.round(width),
        ih = Math.round((iw * b.img.h) / b.img.w);
      html += `<figure class="inl"><div class="ph" data-src="${esc(b.img.src)}" role="img" aria-label="${esc(b.img.note)}" style="width:${iw}px;height:${ih}px"><img class="real" alt="" src="${esc(b.img.src)}" loading="lazy" decoding="async"></div>${b.img.note ? `<figcaption>↑ ${esc(b.img.note)}</figcaption>` : ''}</figure>`;
    }
  }
  if (n.links)
    html += `<p class="links">${n.links.map(([t, u]) => `<a class="lk" href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join('')}</p>`;
  if (n.photos && !beside) {
    const rp = makeRng(w.seed + 3);
    html += photos
      .map((ph, i) => {
        const dw = Math.round(Math.min(width * 0.86, ph.w >= ph.h ? 350 : 280)),
          dh = Math.round((dw * ph.h) / ph.w),
          ml = Math.round(rp() * Math.max(0, width - dw - 20) * 0.5);
        return `<figure class="stk" style="margin-left:${ml}px"><div class="ph" data-i="${i}" role="img" aria-label="${esc(ph.note)}" style="width:${dw}px;height:${dh}px"><img class="real" alt=""${ph.src ? ` src="${esc(ph.src)}"` : ''}></div><figcaption>↑ ${esc(ph.note)}</figcaption></figure>`;
      })
      .join('');
  }
  if (n.photos && photos.some((ph) => !ph.src)) html += `<p class="meta">(placeholder prints. real photos soon.)</p>`;
  page.innerHTML = html;
  Object.assign(page.style, { left: p.textLeft + 'px', top: p.textTop + 'px', width: width + 'px' });
  dom.appendChild(page);

  const groundS = (w.gy - p.cam.y) * p.cam.z;
  const fig = page.querySelector('figure.stk');
  if (fig instanceof HTMLElement) {
    const top = p.textTop + fig.offsetTop;
    if (top < groundS + 60 && top > groundS - 260) fig.style.marginTop = parseFloat(getComputedStyle(fig).marginTop) + (groundS + 60 - top) + 'px';
  }
  let bottom = p.textTop + page.offsetHeight;

  if (beside) {
    // overlapping, taped, slightly rotated prints; hover lifts one out in colour
    const x0 = p.textLeft + width + 54,
      y0 = p.textTop - 6;
    let y = 0;
    const N = photos.length;
    photos.forEach((ph, i) => {
      const r = ph.w / ph.h,
        V = PILE * (r > 1.15 ? 0.6 : 0.52),
        pw = Math.round(r >= 1 ? V : V * r),
        phh = Math.round(r >= 1 ? V / r : V),
        jit = ((i * 37) % 11) - 5,
        x = x0 + (i % 2 ? PILE - pw - 4 + jit * 0.6 : 4 + jit),
        top = y0 + y,
        rot = ROT[i % ROT.length];
      y += Math.round(phh * 0.62);
      // where the lifted print goes: bigger, straight, kept on screen
      const s = Math.min(2.3, (W * 0.42) / pw, (w.H * 0.66) / phh),
        w2 = pw * s,
        h2 = phh * s,
        cx = x + pw / 2,
        cy = top + phh / 2;
      const tx = Math.min(Math.max(cx, p.textLeft + w2 / 2 - 60), W - 26 - w2 / 2),
        ty = Math.max(cy, 26 + h2 / 2);
      const el = document.createElement('div');
      el.className = 'ph pp';
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', ph.note);
      Object.assign(el.dataset, {
        i: String(i),
        x: String(x),
        y: String(top),
        w: String(pw),
        h: String(phh),
        rot: String(rot),
        t: String(0.12 + (0.72 * i) / Math.max(1, N - 1)),
      });
      el.style.cssText = `left:${x}px;top:${top}px;width:${pw}px;height:${phh}px;--rot:${rot}deg;--hx:${tx - cx}px;--hy:${ty - cy}px;--s:${s};z-index:${i + 1}`;
      el.innerHTML = `<img class="real" alt=""${ph.src ? ` src="${esc(ph.src)}"` : ''}>`;
      const note = document.createElement('div');
      note.className = 'pnote';
      note.dataset.noprint = '';
      note.style.cssText = `left:${tx - w2 / 2 + 6}px;top:${ty + h2 / 2 + 8}px`;
      note.innerHTML = `<svg width="16" height="22" viewBox="0 0 16 22" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 2c-3 5-3 11 2 17h7"/><path d="M2 6 5 2l3 3.5"/></svg><span>${esc(ph.note)}</span>`;
      dom.appendChild(el);
      dom.appendChild(note);
    });
    const last = photos[photos.length - 1];
    if (last) bottom = Math.max(bottom, y0 + y + Math.round(PILE * 0.6 * Math.min(1, last.h / last.w)) + 40);
  }
  // tall enough to scroll down past the grass into the soil
  return Math.max(w.H, bottom + 140, groundS + 280);
}
