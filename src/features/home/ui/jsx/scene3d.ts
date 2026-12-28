import type { RefObject } from 'react';

/** The canvases that have run before: whether the browser has taken the context away, and who to tell when it changes. */
type Known = { lost: boolean; tell?: () => void };
const known = new WeakMap<HTMLCanvasElement, Known>();

/**
 * Runs a 3D scene on the canvas in `ref`; `make` starts it and returns its clean-up. Phones allow only
 * a few WebGL contexts, so a scene keeps its one canvas for good: leaving the page and coming back
 * reuses it. Phones also take a context away at will (another app was opened, say): the scene then
 * ends, and starts over once it is given back. Returns the clean-up, for an effect.
 */
export function scene3d(ref: RefObject<HTMLCanvasElement | null>, make: (canvas: HTMLCanvasElement) => () => void) {
  const canvas = ref.current!;
  let end: (() => void) | undefined;

  const it: Known = known.get(canvas) ?? { lost: false };
  if (!known.has(canvas)) {
    known.set(canvas, it);
    // listened to for good, as it can also happen while another page is shown
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); // without this it is never given back
      it.lost = true;
      it.tell?.();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      it.lost = false;
      it.tell?.();
    });
  }

  const tell = () => {
    end?.();
    end = undefined;
    if (it.lost) return;
    try {
      end = make(canvas);
    } catch (e) {
      console.warn('No 3D here:', e); // the page works without
    }
  };
  it.tell = tell;
  tell();

  return () => {
    if (it.tell === tell) it.tell = undefined;
    end?.();
  };
}
