'use client';

import { useEffect, useMemo, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { PHOTOS, TREE } from '@/content/site';
import { indexTree } from '@/lib/tree';
import { Engine } from '@/lib/engine';
import Player from './Player';
import { BackButton, Frame, Grain } from './Chrome';

/**
 * Lives in the root layout, so it survives navigation: the canvas, the
 * engine and the music keep running while the URL changes underneath.
 */
export default function Shell() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<HTMLElement>(null);
  const engine = useRef<Engine | null>(null);
  const shown = useRef(false);
  const router = useRouter();
  const pathname = usePathname();
  const idx = useMemo(() => indexTree(TREE), []);

  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : '/';
  const node = idx.byPath.get(path) ?? TREE;
  const parent = idx.parentOf.get(node);
  const isRoot = node === TREE;

  useEffect(() => {
    const e = new Engine({ canvas: canvas.current!, dom: world.current!, root: TREE, idx, photos: PHOTOS });
    engine.current = e;
    // shared visitor count: counted once per browser session, read on later visits
    let first = true;
    try {
      first = !sessionStorage.getItem('vasu-counted');
      sessionStorage.setItem('vasu-counted', '1');
    } catch {}
    fetch('/api/visits', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ inc: first }) })
      .then((r) => r.json())
      .then((d: { count: number | null }) => {
        if (engine.current === e && d.count) e.setVisits(d.count);
      })
      .catch(() => {});
    return () => {
      e.destroy();
      engine.current = null;
      shown.current = false;
    };
  }, [idx]);

  useEffect(() => {
    let live = true;
    const ready = document.fonts?.ready ?? Promise.resolve();
    ready.then(() => {
      if (!live || !engine.current) return;
      void engine.current.go(node);
      shown.current = true;
    });
    document.title = isRoot ? 'vasu (｀・ω・´)' : `${node.name} · vasu`;
    return () => {
      live = false;
    };
  }, [node, isRoot]);

  const goBack = () => {
    if (parent) router.push(idx.pathOf.get(parent) ?? '/', { scroll: false });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if ((e.key === 'Escape' || e.key === 'Backspace') && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable && parent) {
        e.preventDefault();
        router.push(idx.pathOf.get(parent) ?? '/', { scroll: false });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [parent, router, idx]);

  // the world layer is plain DOM built by the engine, so route its internal links through the Next router
  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    const href = a?.getAttribute('href');
    if (!a || !href || !href.startsWith('/') || a.target || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (href !== path) router.push(href, { scroll: false });
  };
  const onDoubleClick = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement;
    if (isRoot && (t === world.current || t.classList.contains('hint'))) engine.current?.regrow();
  };

  return (
    <>
      <canvas ref={canvas} className="sheet" aria-hidden="true" />
      <main ref={world} className="world" onClick={onClick} onDoubleClick={onDoubleClick} />
      <Frame />
      <BackButton hidden={isRoot} onClick={goBack} />
      <Player showNote={isRoot} />
      <Grain />
    </>
  );
}
