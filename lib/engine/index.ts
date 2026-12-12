/**
 * Engine: one persistent world and a camera that travels over it.
 *
 * Going somewhere runs one transition:
 *   1. exit     the current text un-types; branches/sprigs that aren't on the
 *               new path retract back into their twig
 *   2. travel   the camera glides (pan + zoom) to the new view
 *   3. grow     the new branch grows out of the clicked twig in its direction
 *               (items' leaves pop in as it passes and their labels type in),
 *               or a sprig grows toward a page and the page text types in
 * Clicking again mid-transition cancels it and starts from wherever things are.
 */
import type { Indexed, Photo, SiteNode } from '@/lib/tree';
import type { InkLayer } from './ink';
import { printDom } from './print-dom';
import { Printer, type Cam } from './renderer';
import { branchDom, hiLine, pageDom, rootDom } from './views';
import { drawBase, drawBranch, drawSprig, planBranch, planPage, planWorld, type World } from './world';

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  dom: HTMLElement;
  root: SiteNode;
  idx: Indexed;
  photos: Photo[];
}

type Grown = [SiteNode | null, SiteNode | null];
const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const easeOut = (k: number) => 1 - Math.pow(1 - k, 2.2);
const linear = (k: number) => k;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export class Engine {
  readonly printer: Printer;
  private world: World | null = null;
  private node: SiteNode | null = null;
  /** which nodes currently own the depth-1 and depth-2 growth slots */
  private grown: Grown = [null, null];
  private token = 0;
  private seed = (Math.random() * 1e9) | 0;
  private size = { w: 0, h: 0 };
  private resizeTimer = 0;
  private reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private o: EngineOptions) {
    this.printer = new Printer(o.canvas);
    if (!this.printer.ok) document.documentElement.classList.add('nogl');
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onResize);
    o.dom.addEventListener('click', this.onTap);
  }

  /** on touch screens there is no hover: tapping a print toggles its colour photo */
  private onTap = (e: MouseEvent) => {
    const ph = (e.target as HTMLElement).closest('.ph');
    if (!ph) return;
    this.o.dom.querySelectorAll('.ph.on').forEach((x) => x !== ph && x.classList.remove('on'));
    ph.classList.toggle('on');
  };

  private onScroll = () => this.printer.requestRender();
  private onResize = () => {
    clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => {
      const w = document.documentElement.clientWidth;
      // mobile url bars change the height while scrolling; only rebuild on real changes
      if (w === this.size.w && Math.abs(window.innerHeight - this.size.h) < 140) return;
      if (this.node) void this.jump(this.node);
    }, 220);
  };

  /* ── helpers ── */
  private path(n: SiteNode): SiteNode[] {
    const out: SiteNode[] = [];
    for (let c: SiteNode | undefined = n; c; c = this.o.idx.parentOf.get(c)) out.unshift(c);
    return out;
  }
  /** what must be grown in slots 1 and 2 for a node */
  private needs(n: SiteNode): Grown {
    const p = this.path(n);
    return [p[1] ?? null, p[2] ?? null];
  }
  private anim(ms: number, fn: (k: number) => void, ease = easeInOut): Promise<boolean> {
    const tok = this.token;
    if (this.reduce || ms <= 0) {
      fn(1);
      this.printer.render();
      return Promise.resolve(true);
    }
    return new Promise((res) => {
      const t0 = performance.now();
      let last = t0;
      const step = (now: number) => {
        if (tok !== this.token) return res(false);
        this.frames.push(now - last);
        last = now;
        const k = Math.min(1, (now - t0) / ms);
        fn(ease(k));
        this.printer.render();
        if (k < 1) requestAnimationFrame(step);
        else {
          this.checkSpeed();
          res(true);
        }
      };
      requestAnimationFrame(step);
    });
  }
  /** if animations run below ~45fps, render at a lower resolution next time (natochi does the same) */
  private frames: number[] = [];
  private checkSpeed() {
    const f = this.frames.slice(-40).filter((d) => d > 0 && d < 200);
    this.frames = [];
    if (f.length < 20) return;
    const med = f.sort((a, b) => a - b)[f.length >> 1];
    if (med > 22 && this.printer.lowerQuality()) this.printer.render();
  }

  private wait(ms: number) {
    const tok = this.token;
    return new Promise<boolean>((res) => setTimeout(() => res(tok === this.token), this.reduce ? 0 : ms));
  }
  private ensureWorld(fresh = false) {
    const W = document.documentElement.clientWidth,
      H = window.innerHeight;
    if (!fresh && this.world && this.world.W === W && Math.abs(this.world.H - H) < 140) return false;
    this.size = { w: W, h: H };
    this.printer.resize(W, H);
    this.world = planWorld(this.o.root, W, H, this.seed);
    this.printer.setLayer(0, drawBase(this.world, this.printer.maxTex));
    return true;
  }

  /** camera, DOM and growth layers for a node (nothing animated yet) */
  private layout(n: SiteNode) {
    const w = this.world!,
      { dom, idx, photos } = this.o;
    dom.replaceChildren();
    window.scrollTo(0, 0);
    const p = this.path(n);
    let cam: Cam = { x: 0, y: 0, z: 1 },
      docH = w.H,
      grow1: (() => InkLayer) | null = null,
      grow2: (() => InkLayer) | null = null,
      kind: 'root' | 'branch' | 'page' = 'root';
    const maxTex = this.printer.maxTex;
    if (p.length === 1) docH = rootDom(dom, w, idx);
    else if (p.length === 2 && n.kids) {
      kind = 'branch';
      const bp = planBranch(w, n);
      cam = bp.cam;
      docH = branchDom(dom, w, idx, bp);
      grow1 = () => drawBranch(w, bp, maxTex);
    } else if (p.length === 2) {
      kind = 'page';
      const pp = planPage(w, n);
      cam = pp.cam;
      docH = pageDom(dom, w, idx, pp, photos, this.visits);
      grow1 = () => drawSprig(w, pp.from, pp.to, n.slug, maxTex);
    } else {
      kind = 'page';
      const bp = planBranch(w, p[1]);
      const item = bp.items.find((i) => i.node === n)!;
      const pp = planPage(w, n, { bp, item });
      cam = pp.cam;
      docH = pageDom(dom, w, idx, pp, photos, this.visits);
      grow1 = () => drawBranch(w, bp, maxTex);
      grow2 = () => drawSprig(w, pp.from, pp.to, p[1].slug + '/' + n.slug, maxTex);
    }
    dom.style.height = docH + 'px';
    const text = printDom(dom, cam, w.W, docH, maxTex, photos, w.seed, (l) => this.printer.refresh(l));
    return { cam, kind, grow1, grow2, text };
  }

  /* ── public API ── */

  /** navigate with the full grow/travel/type transition */
  async go(n: SiteNode) {
    const first = !this.node;
    const tok = ++this.token;
    const pr = this.printer;
    if (first || this.ensureWorld()) return this.intro(n, tok, first);
    if (n === this.node) return;
    const need = this.needs(n),
      drop = [need[0] !== this.grown[0], need[1] !== this.grown[1]];
    this.node = n;

    // 1. exit: un-type and retract what doesn't belong to the new path
    const from = [...pr.prog];
    const ok = await this.anim(
      420,
      (k) => {
        pr.prog[3] = lerp(from[3], 0, k);
        if (drop[0]) pr.prog[1] = lerp(from[1], 0, k);
        if (drop[1] || drop[0]) pr.prog[2] = lerp(from[2], 0, k);
      },
      linear,
    );
    if (!ok) return;
    if (drop[0]) {
      pr.setLayer(1, null);
      this.grown[0] = null;
    }
    if (drop[0] || drop[1]) {
      pr.setLayer(2, null);
      this.grown[1] = null;
    }

    // 2. travel + 3. grow
    const v = this.layout(n);
    pr.setLayer(3, v.text);
    pr.prog[3] = 0;
    if (!this.grown[0] && v.grow1) {
      pr.setLayer(1, v.grow1());
      pr.prog[1] = 0;
    }
    if (!this.grown[1] && v.grow2) {
      pr.setLayer(2, v.grow2());
      pr.prog[2] = 0;
    }
    const c0 = { ...pr.cam },
      c1 = v.cam;
    const travel = this.anim(950, (k) => {
      pr.cam = { x: lerp(c0.x, c1.x, k), y: lerp(c0.y, c1.y, k), z: Math.exp(lerp(Math.log(c0.z), Math.log(c1.z), k)) };
    });
    if (!(await this.wait(380))) return;
    await this.growIn(v.kind, need, tok);
    await travel;
  }

  private async growIn(kind: 'root' | 'branch' | 'page', need: Grown, tok: number) {
    const pr = this.printer;
    const g1 = !this.grown[0] && need[0],
      g2 = !this.grown[1] && need[1];
    this.grown = [need[0], need[1]];
    if (kind === 'root') {
      if (!(await this.wait(450))) return;
      await this.anim(900, (k) => (pr.prog[3] = k), linear);
      return;
    }
    if (kind === 'branch') {
      // branch and its labels share one timeline: labels type as their leaf appears
      const p0 = pr.prog[1];
      await this.anim(
        g1 ? 1500 : 500,
        (k) => {
          pr.prog[1] = g1 ? lerp(p0, 1, k) : 1;
          pr.prog[3] = k;
        },
        easeOut,
      );
      return;
    }
    // page: grow the branch (if coming from elsewhere), then the sprig, then type
    if (g1 && need[1]) {
      if (!(await this.anim(1100, (k) => (pr.prog[1] = k), easeOut))) return;
    }
    const slot = need[1] ? 2 : 1;
    if ((slot === 2 && g2) || (slot === 1 && g1)) {
      if (!(await this.anim(650, (k) => (pr.prog[slot] = k), easeOut))) return;
    }
    pr.prog[slot] = 1;
    if (tok !== this.token) return;
    const len = (this.o.dom.querySelector('.page')?.textContent ?? '').length;
    await this.anim(Math.min(2600, 500 + len * 2.2), (k) => (pr.prog[3] = k), linear);
  }

  /** first load (or regrow): the tree grows out of the grass, then everything for the target view */
  private async intro(n: SiteNode, tok: number, first: boolean) {
    const pr = this.printer;
    this.ensureWorld(!first);
    this.node = n;
    this.grown = [null, null];
    pr.setLayer(1, null);
    pr.setLayer(2, null);
    const v = this.layout(n);
    pr.setLayer(3, v.text);
    pr.prog = [0, 0, 0, 0];
    pr.cam = { x: 0, y: 0, z: 1 };
    if (v.grow1) pr.setLayer(1, v.grow1());
    if (v.grow2) pr.setLayer(2, v.grow2());
    pr.render();
    if (v.kind === 'root') {
      const typing = (async () => {
        if (!(await this.wait(1150))) return;
        await this.anim(900, (k) => (pr.prog[3] = k), linear);
      })();
      await Promise.all([this.anim(1600, (k) => (pr.prog[0] = k), easeOut), typing]);
      return;
    }
    if (!(await this.anim(1600, (k) => (pr.prog[0] = k), easeOut))) return;
    const c1 = v.cam;
    const travel = this.anim(950, (k) => {
      pr.cam = { x: lerp(0, c1.x, k), y: lerp(0, c1.y, k), z: Math.exp(lerp(0, Math.log(c1.z), k)) };
    });
    if (!(await this.wait(380))) return;
    await this.growIn(v.kind, this.needs(n), tok);
    await travel;
  }

  /** rebuild instantly at the current view (resize) */
  private async jump(n: SiteNode) {
    ++this.token;
    this.ensureWorld(true);
    const pr = this.printer;
    this.node = n;
    const v = this.layout(n);
    pr.setLayer(3, v.text);
    pr.setLayer(1, v.grow1 ? v.grow1() : null);
    pr.setLayer(2, v.grow2 ? v.grow2() : null);
    this.grown = this.needs(n);
    pr.cam = v.cam;
    pr.prog = [1, 1, 1, 1];
    pr.render();
  }

  /** the shared visitor count arrived: reprint the "hi, visitor" line in place */
  private visits: number | null = null;
  setVisits(v: number | null) {
    this.visits = v;
    const span = this.o.dom.querySelector('.hi .tip');
    const w = this.world;
    if (!span || !w || v == null) return;
    span.textContent = hiLine(v);
    span.setAttribute('data-tip', `you're visitor number ${v.toLocaleString('en-US')} on this tree`);
    const cam = this.printer.cam;
    const docH = parseFloat(this.o.dom.style.height) || w.H;
    const text = printDom(this.o.dom, cam, w.W, docH, this.printer.maxTex, this.o.photos, w.seed, (l) => this.printer.refresh(l));
    this.printer.setLayer(3, text);
    this.printer.render();
  }

  /** a new random tree (double-click the sky on the home view) */
  regrow() {
    this.seed = (Math.random() * 1e9) | 0;
    if (this.node) void this.intro(this.node, ++this.token, false);
  }

  destroy() {
    ++this.token;
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onResize);
    this.o.dom.removeEventListener('click', this.onTap);
    clearTimeout(this.resizeTimer);
    this.printer.destroy();
  }
}
