/** One person's box on the crowd sheet: 25 strangers, five by five, their feet on the box's floor. */
const W = 464;
const H = 643;
const SIDE = 5;
const HIP = 0.55; // how far down the box the legs begin

/**
 * The crowd from back to front, sized against me. Everyone's head is near my eye level, as it is
 * when you stand in a crowd, so the far ones' feet are higher up. `ink` fades the far ones,
 * `per` is how much width (in my heights) each person gets, `smear` blurs the close ones.
 */
const ROWS = [
  { size: 0.54, ink: 0.2, speed: 0.6, per: 0.11, smear: 0 },
  { size: 0.67, ink: 0.34, speed: 0.85, per: 0.15, smear: 0 },
  { size: 0.81, ink: 0.56, speed: 1.2, per: 0.21, smear: 0 },
  { size: 0.96, ink: 0.92, speed: 1.7, per: 0.36, smear: 0 },
  { size: 1.35, ink: 1, speed: 3.4, per: 2.2, smear: 34 }, // in front of me
];

const picture = (src: string) => {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
};

/**
 * Me, a still ink drawing in the middle looking at you, while everyone else rushes by. Point at me
 * and the world slows right down. Drawn on `canvas`, which it fills; returns the clean-up.
 */
export function crowdScene(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let me: HTMLImageElement | null = null;
  let sheet: HTMLImageElement | null = null;
  let sheets: HTMLCanvasElement[] = []; // the crowd sheet as each row wears it
  let people: { row: number; who: number; x: number; dir: number; speed: number; phase: number }[] = [];
  let w = 0;
  let h = 0;
  let tall = 0; // my height
  let floor = 0; // where I stand
  let pace = 1;
  let onMe = false;
  let dead = false;
  let raf = 0;
  let last = 0;

  const layout = () => {
    // the footer is one screen tall and this gets what is left: in a very short window, nothing
    if (!sheet || canvas.clientHeight < 40 || !canvas.clientWidth) return;
    const dpr = Math.min(devicePixelRatio, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    tall = Math.min(h * 0.86, w * 1.45);
    floor = h * 0.985;
    sheets = ROWS.map((row) => {
      const k = Math.min(1, (tall * row.size * dpr) / H);
      const c = document.createElement('canvas');
      c.width = Math.round(W * SIDE * k);
      c.height = Math.round(H * SIDE * k);
      const x = c.getContext('2d')!;
      const copies = row.smear ? 24 : 1;
      for (let i = 0; i < copies; i++) {
        // each copy over the last in equal shares: a run of steps averaged into a blur
        x.globalAlpha = 1 / (i + 1);
        x.drawImage(sheet!, (i / copies - 0.5) * row.smear * k, 0, c.width, c.height);
      }
      x.globalAlpha = 1 - row.ink;
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      return c;
    });
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    // dealt like a deck, so nobody comes twice until everyone is out
    const deck = Array.from({ length: SIDE * SIDE }, (_, i) => i).sort(() => Math.random() - 0.5);
    let dealt = 0;
    people = ROWS.flatMap((row, r) => {
      const n = Math.max(1, Math.round(w / (tall * row.per)));
      return Array.from({ length: n }, (_, i) => ({
        row: r,
        who: deck[dealt++ % deck.length],
        x: ((i + rand(0.1, 0.9)) / n) * w,
        dir: Math.random() < 0.5 ? -1 : 1,
        speed: row.speed * rand(0.8, 1.3),
        phase: rand(0, 6),
      }));
    });
    draw(0);
  };

  // someone not in this row already, nor anywhere in the three clear rows if this is one of them
  const stranger = (p: (typeof people)[number]) => {
    const here = new Set(people.filter((q) => q.row === p.row || (q.row > 1 && p.row > 1)).map((q) => q.who));
    const free = Array.from({ length: SIDE * SIDE }, (_, i) => i).filter((i) => !here.has(i));
    return free.length ? free[Math.floor(Math.random() * free.length)] : p.who;
  };

  const person = (p: (typeof people)[number]) => {
    const src = sheets[p.row];
    const k = src.width / (W * SIDE);
    const size = tall * ROWS[p.row].size * 1.1; // the box, a little taller than most people in it
    const wide = (size * W) / H;
    const open = 0.42 + 0.58 * Math.abs(Math.cos(p.phase)); // feet apart, then passing each other
    const feet = floor - tall * 0.95 * (1 - ROWS[p.row].size);
    const top = feet - size - (1 - open) * size * 0.025; // up on the passing step
    const sx = (p.who % SIDE) * W * k;
    const sy = Math.floor(p.who / SIDE) * H * k;
    const sw = W * k;
    const sh = H * k;
    // the legs are drawn in slices, so they can close at the feet and not at the hip
    const slices = Math.round(10 + 26 * ROWS[p.row].size ** 2);
    g.save();
    g.translate(p.x, top);
    g.scale(p.dir, 1);
    g.drawImage(src, sx, sy, sw, sh * HIP, -wide / 2, 0, wide, size * HIP);
    const step = (1 - HIP) / slices;
    for (let i = 0; i < slices; i++) {
      const at = HIP + i * step;
      const narrow = wide * (1 + (open - 1) * ((i + 0.5) / slices) ** 0.8);
      // each a hair taller than its share, so no seam shows
      g.drawImage(src, sx, sy + sh * at, sw, sh * step, -narrow / 2, size * at, narrow, size * step + 0.6);
    }
    g.restore();
  };

  const draw = (dt: number) => {
    g.clearRect(0, 0, w, h);
    const walk = (front: boolean) => {
      for (const p of people) {
        if ((p.row === ROWS.length - 1) !== front) continue;
        const size = tall * ROWS[p.row].size;
        const gone = p.speed * tall * pace * dt;
        p.x += gone * p.dir;
        p.phase += (gone / (size * 0.62)) * Math.PI;
        const out = size * 0.6;
        if (p.x > w + out || p.x < -out) {
          // gone: somebody else comes in from the other side
          p.x = p.dir > 0 ? -out : w + out;
          p.who = stranger(p);
        }
        person(p);
      }
    };
    walk(false);
    const wide = (tall * me!.width) / me!.height;
    const breath = still ? 1 : 1 + Math.sin(performance.now() / 900) * 0.003;
    // my drawing stops at the thighs, so it goes down to the very edge, where it fades out
    g.drawImage(me!, w / 2 - wide / 2, h - tall * breath, wide, tall * breath);
    walk(true);
  };

  const frame = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    pace += ((onMe ? 0.07 : 1) - pace) * (1 - Math.exp(-6 * dt));
    draw(dt);
    raf = requestAnimationFrame(frame);
  };

  const off = new AbortController();
  const on = { signal: off.signal };
  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    onMe = Math.abs(e.clientX - r.left - w / 2) < tall * 0.25 && e.clientY - r.top > floor - tall;
  };
  const leave = () => (onMe = false);
  canvas.addEventListener('pointermove', point, on);
  canvas.addEventListener('pointerdown', point, on);
  canvas.addEventListener('pointerleave', leave, on);
  canvas.addEventListener('pointercancel', leave, on);

  const ro = new ResizeObserver(layout);
  let seen = false;
  // the drawings load a screen ahead; it runs only while it is near
  const io = new IntersectionObserver(
    async ([e]) => {
      seen = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (!seen) return;
      if (!sheet) {
        const [a, b] = await Promise.all([picture('/me/sketch.webp'), picture('/me/crowd.webp')]);
        if (dead) return;
        if (!sheet) {
          [me, sheet] = [a, b];
          ro.observe(canvas); // lays out at once
          layout();
        }
      }
      if (still || !seen) return;
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    { rootMargin: '100% 0px' },
  );
  io.observe(canvas);

  return () => {
    dead = true;
    cancelAnimationFrame(raf);
    off.abort();
    ro.disconnect();
    io.disconnect();
  };
}
