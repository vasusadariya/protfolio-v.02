export type Rng = () => number;

/** mulberry32 — small, fast, seedable */
export function makeRng(seed: number): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const strHash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** shared random source for the drawing primitives; reseeded per scene so a view always grows the same way */
let rnd: Rng = makeRng(1);
export const reseed = (seed: number) => {
  rnd = makeRng(seed);
};
export const r = () => rnd();
export const rr = (a: number, b: number) => a + (b - a) * rnd();
