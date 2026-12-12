/**
 * The world: one tree that never gets replaced. This file decides where
 * things are (geometry, cameras) and draws the growable ink layers:
 *   base     the tree, its twigs to the top-level labels, grass, soil, roots
 *   branch   a long branch that grows out of a section's twig, a leaf pad per item
 *   sprig    a short shoot that grows from a twig / leaf toward a page's text
 * World units are css px of the home view (camera 0,0, zoom 1).
 */
import type { SiteNode } from '@/lib/tree';
import { beetle, foliage, grass, lerp, limbs, newLayer, puff, qat, qtan, roots, seg, setT, sky, soil, stroke, tree, twig, type InkLayer, type Pt } from './ink';
import type { Cam } from './renderer';
import { r, reseed, rr, strHash } from './rng';

export interface Anchor {
  node: SiteNode;
  index: number;
  side: 1 | -1;
  /** twig from the canopy (start) to the label (end) */
  start: Pt;
  end: Pt;
  label: Pt;
}

export interface World {
  W: number;
  H: number;
  mob: boolean;
  seed: number;
  gy: number;
  tx: number;
  hw: number;
  top: number;
  bot: number;
  anchors: Map<SiteNode, Anchor>;
}

export interface Item {
  node: SiteNode;
  /** position along the branch 0..1 */
  s: number;
  leaf: Pt;
  label: Pt;
  side: 1 | -1;
  /** reveal time of the item's label in the branch timeline */
  t: number;
}

export interface BranchPlan {
  node: SiteNode;
  cam: Cam;
  p0: Pt;
  p1: Pt;
  p2: Pt;
  items: Item[];
}

export interface PagePlan {
  node: SiteNode;
  cam: Cam;
  textLeft: number;
  textTop: number;
  width: number;
  /** where the sprig starts and ends (world) */
  from: Pt;
  to: Pt;
  /** bold labels along the path, in world space */
  labels: { node: SiteNode; pos: Pt; side: 1 | -1 }[];
}

export const estW = (k: SiteNode) => Math.max(k.name.length * 8, (k.sub ?? '').length * 6.8) + 12;
export const toScreen = (p: Pt, c: Cam): Pt => [(p[0] - c.x) * c.z, (p[1] - c.y) * c.z];
export const toWorld = (s: Pt, c: Cam): Pt => [c.x + s[0] / c.z, c.y + s[1] / c.z];

/* ── the tree ── */
export function planWorld(root: SiteNode, W: number, H: number, seed: number): World {
  reseed(seed);
  const mob = W < 640,
    gy = H * (mob ? 0.86 : 0.92),
    tx = mob ? W / 2 : W * 0.43,
    top = H * 0.15,
    bot = gy - H * 0.24;
  const hw = Math.max(54, Math.min(108, H * 0.135, W * 0.15));
  const anchors = new Map<SiteNode, Anchor>();
  const kids = root.kids ?? [],
    N = kids.length;
  kids.forEach((node, i) => {
    const t = (N - 1 - i + 0.5) / N,
      y = top + (bot - top) * (0.06 + 0.86 * t) + rr(-8, 8),
      side: 1 | -1 = i % 2 ? -1 : 1;
    let lx = tx + side * (hw * 0.85 + (mob ? 22 : 46) + rr(0, mob ? 6 : 18));
    const ew = estW(node),
      ly = y + rr(-10, 6);
    lx = side < 0 ? Math.max(lx, ew + 12) : Math.min(lx, W - ew - 12);
    const start: Pt = [tx + side * hw * rr(0.25, 0.4), y];
    anchors.set(node, { node, index: i, side, start, end: [lx - side * 7, ly], label: [lx, ly] });
  });
  return { W, H, mob, seed, gy, tx, hw, top, bot, anchors };
}

export function drawBase(w: World, maxTex: number): InkLayer {
  const { W, H, gy, tx } = w;
  const x0 = -0.6 * W,
    x1 = 2 * W,
    y0 = -0.75 * H,
    y1 = gy + 2.1 * H;
  const L = newLayer(x0, y0, x1 - x0, y1 - y0, maxTex, 1, 1.1e7);
  reseed(w.seed + 1);
  setT(0);
  sky(L.l, x0, x1, y0, gy);
  soil(L.l, x0, x1, gy + 8, y1);
  grass(L.a, x0, x1, gy);
  setT(0);
  for (let i = 0; i < 9; i++) roots(L.a, tx + rr(-4, 4), gy + 5, Math.PI / 2 + rr(-1.2, 1.2), rr(40, 240), 2.6, 5);
  for (let i = 0; i < 6; i++) beetle(L.a, rr(x0 + W * 0.3, x1 - W * 0.3), rr(gy + 60, y1 - 60), rr(0.9, 1.2), rr(-1, 1));
  tree(L.a, tx, w.top, w.bot, gy, w.hw, w.mob ? 8 : 11, 0.02, 0.8);
  [...w.anchors.values()].forEach((a, i) => twig(L.a, a.start[0], a.start[1], a.end[0], a.end[1], 0.8 + i * 0.02, 0.9 + i * 0.02));
  return L;
}

/* ── a section's branch ── */
export function planBranch(w: World, node: SiteNode): BranchPlan {
  const a = w.anchors.get(node)!;
  const { W, H, mob } = w,
    side = a.side;
  reseed(w.seed + strHash(node.slug));
  const z = mob ? 1.12 : 1.3;
  const p0 = lerp(a.start, a.end, 0.55);
  const s0: Pt = [side > 0 ? (mob ? 0.16 : 0.22) * W : (mob ? 0.84 : 0.78) * W, (mob ? 0.86 : 0.8) * H];
  const cam: Cam = { x: p0[0] - s0[0] / z, y: p0[1] - s0[1] / z, z };
  const p2 = toWorld([side > 0 ? (mob ? 0.9 : 0.84) * W : (mob ? 0.1 : 0.16) * W, (mob ? 0.16 : 0.15) * H], cam);
  const p1 = toWorld([side > 0 ? (mob ? 0.28 : 0.33) * W : (mob ? 0.72 : 0.67) * W, (mob ? 0.34 : 0.3) * H], cam);
  const kids = node.kids ?? [],
    N = kids.length;
  const items: Item[] = kids.map((k, i) => {
    const s = 0.2 + 0.72 * (N === 1 ? 0.5 : i / (N - 1)),
      p = qat(p0, p1, p2, s),
      d = qtan(p0, p1, p2, s),
      L = Math.hypot(d[0], d[1]);
    const s1 = i % 2 ? 1 : -1;
    let nx = (-d[1] / L) * s1,
      ny = (d[0] / L) * s1;
    const dist = rr(48, 64) / z,
      ew = estW(k);
    const fits = (x: number, y: number) => {
      const sx = toScreen([x, y], cam)[0];
      return nx >= 0 ? sx + ew < W - 14 : sx - ew > 14;
    };
    if (!fits(p[0] + nx * dist, p[1] + ny * dist)) {
      nx = -nx;
      ny = -ny;
    }
    return { node: k, s, leaf: p, label: [p[0] + nx * dist, p[1] + ny * dist], side: nx < 0 ? -1 : 1, t: s * 0.78 + 0.08 };
  });
  return { node, cam, p0, p1, p2, items };
}

export function drawBranch(w: World, b: BranchPlan, maxTex: number): InkLayer {
  const pts = [b.p0, b.p1, b.p2, ...b.items.flatMap((i) => [i.leaf, i.label])];
  const m = 140;
  const x0 = Math.min(...pts.map((p) => p[0])) - m,
    x1 = Math.max(...pts.map((p) => p[0])) + m,
    y0 = Math.min(...pts.map((p) => p[1])) - m,
    y1 = Math.max(...pts.map((p) => p[1])) + m;
  const L = newLayer(x0, y0, x1 - x0, y1 - y0, maxTex, 1.5, 6e6);
  const c = L.a,
    { p0, p1, p2 } = b;
  reseed(w.seed + strHash(b.node.slug) + 7);
  stroke(c, p0, p1, p2, 12, 3, 80, 0, 0.78);
  for (let s = 0.05; s < 0.98; s += rr(0.06, 0.09)) {
    const p = qat(p0, p1, p2, s),
      d = qtan(p0, p1, p2, s),
      a = Math.atan2(d[1], d[0]),
      sz = rr(11, 17) * (1.2 - s * 0.5);
    setT(s * 0.78 + 0.01);
    foliage(c, p[0] + Math.sin(a) * rr(-6, 6), p[1] + rr(-5, 5), sz * 1.6, sz * 1.2, 0.05);
    if (r() < 0.45) limbs(c, p, Math.sign(p2[0] - p0[0]) || 1, sz * 1.6, s * 0.78 + 0.03);
  }
  const dir = Math.sign(p2[0] - p0[0]) || 1;
  for (let i = 0; i < 4; i++) {
    const a = -0.6 + rr(-1, 1),
      Ln = rr(10, 22),
      e: Pt = [p2[0] + Math.cos(a) * Ln * dir, p2[1] + Math.sin(a) * Ln];
    setT(0.8);
    seg(c, p2[0], p2[1], e[0], e[1], 1.4);
    puff(c, e[0], e[1], rr(4, 6), rr(3, 5), 0.8, 0.03);
  }
  for (const it of b.items) {
    const tt = it.s * 0.78;
    setT(tt + 0.02);
    foliage(c, it.leaf[0], it.leaf[1], rr(32, 40), rr(22, 28), 0.06);
    const dx = it.label[0] - it.leaf[0],
      dy = it.label[1] - it.leaf[1],
      L2 = Math.hypot(dx, dy),
      ux = dx / L2,
      uy = dy / L2;
    twig(c, it.leaf[0] + ux * 20, it.leaf[1] + uy * 20, it.label[0] - ux * 6, it.label[1] - uy * 6, tt + 0.03, tt + 0.08);
  }
  return L;
}

/* ── a page: camera, text column and the sprig toward it ── */
export function planPage(w: World, node: SiteNode, parent?: { bp: BranchPlan; item: Item }): PagePlan {
  const { W, H, mob } = w;
  const textLeft = mob ? 24 : Math.max(W * 0.37, 260);
  const width = mob ? W - 48 : Math.min(480, W - textLeft - 44);
  if (!parent) {
    // a top-level page (e.g. "me"): zoom into the tree so the ground shows
    const a = w.anchors.get(node)!;
    const z = mob ? 1.05 : 1.3;
    const cam: Cam = { x: w.tx - ((mob ? 0.02 : 0.12) * W) / z, y: w.gy - ((mob ? 0.5 : 0.74) * H) / z, z };
    const ls = toScreen(a.label, cam);
    const groundS = (w.gy - cam.y) * z;
    const tl = mob ? textLeft : Math.max(textLeft, ls[0] + estW(node) + 46);
    const textTop = mob ? groundS + 40 : 90;
    const to = toWorld(mob ? [Math.min(W - 30, ls[0] + 120), ls[1] - 46] : [tl - 18, textTop + 9], cam);
    return {
      node,
      cam,
      textLeft: tl,
      textTop,
      width: mob ? width : Math.min(480, W - tl - 44),
      from: [a.end[0] + a.side * 4, a.end[1]],
      to,
      labels: [{ node, pos: a.label, side: a.side }],
    };
  }
  // an item page: the camera sits on the item's leaf; the text goes on the side
  // away from the tree, and below the branch where the branch passes over it
  const { bp, item } = parent;
  const pa = w.anchors.get(bp.node)!;
  const z = mob ? 1.05 : 1.15;
  const flip = !mob && pa.side < 0 && W >= 900;
  const tl = flip ? Math.max(48, W * 0.08) : textLeft;
  const leafS: Pt = mob ? [item.side < 0 ? W * 0.66 : W * 0.26, 96] : flip ? [tl + width + 130, 150] : [textLeft - 130, 150];
  const cam: Cam = { x: item.leaf[0] - leafS[0] / z, y: item.leaf[1] - leafS[1] / z, z };
  let textTop = mob ? 190 : 110;
  const labelS = toScreen(item.label, cam);
  if (!mob) {
    // keep the item's own label clear of the first line of text
    if (labelS[0] + estW(node) > tl - 10 && labelS[0] - estW(node) < tl + width) textTop = Math.max(textTop, labelS[1] + 34);
    let low = -Infinity;
    for (let i = 0; i <= 60; i++) {
      const sp = toScreen(qat(bp.p0, bp.p1, bp.p2, i / 60), cam);
      if (sp[0] > tl - 20 && sp[0] < tl + width + 20 && sp[1] < H * 0.5) low = Math.max(low, sp[1]);
    }
    if (low > -Infinity) textTop = Math.max(textTop, low + 44);
    textTop = Math.min(textTop, H * 0.45);
  }
  return {
    node,
    cam,
    textLeft: tl,
    textTop,
    width,
    from: item.leaf,
    to: toWorld(flip ? [tl + width + 18, textTop + 9] : [tl - 18, textTop + 9], cam),
    labels: mob
      ? [{ node, pos: item.label, side: item.side }]
      : [
          { node: bp.node, pos: pa.label, side: pa.side },
          { node, pos: item.label, side: item.side },
        ],
  };
}

export function drawSprig(w: World, from: Pt, to: Pt, seedKey: string, maxTex: number): InkLayer {
  const m = 60;
  const x0 = Math.min(from[0], to[0]) - m,
    y0 = Math.min(from[1], to[1]) - m,
    x1 = Math.max(from[0], to[0]) + m,
    y1 = Math.max(from[1], to[1]) + m;
  const L = newLayer(x0, y0, x1 - x0, y1 - y0, maxTex, 1.5, 3e6);
  const c = L.a;
  reseed(w.seed + strHash(seedKey));
  const dx = to[0] - from[0],
    dy = to[1] - from[1];
  const mid: Pt = [from[0] + dx * 0.5 - dy * 0.18, from[1] + dy * 0.5 + dx * 0.12];
  stroke(c, from, mid, to, 4.2, 1.6, 30, 0, 0.85);
  for (const k of [0.3, 0.55, 0.8]) {
    const p = qat(from, mid, to, k);
    setT(k * 0.85 + 0.02);
    foliage(c, p[0] + rr(-4, 4), p[1] + rr(-6, 2), rr(12, 18), rr(9, 13), 0.05);
  }
  setT(0.9);
  const a = Math.atan2(to[1] - mid[1], to[0] - mid[0]);
  for (const s of [-1, 1]) {
    const aa = a + Math.PI + s * 0.55;
    seg(c, to[0], to[1], to[0] + Math.cos(aa) * 8, to[1] + Math.sin(aa) * 8, 1.3);
  }
  return L;
}
