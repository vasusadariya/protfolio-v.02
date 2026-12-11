'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TRACKS } from '@/content/site';
import { startSynth, type SynthHandle } from '@/lib/audio/synth';
import type { Track } from '@/lib/tree';

const isSynth = (t: Track): t is Extract<Track, { synth: unknown }> => 'synth' in t;

export default function Player({ showNote }: { showNote: boolean }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const [marquee, setMarquee] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const synth = useRef<SynthHandle | null>(null);
  const prog = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLSpanElement>(null);
  const raf = useRef(0);
  const track = TRACKS[i];

  const stop = () => {
    synth.current?.stop();
    synth.current = null;
    audio.current?.pause();
    cancelAnimationFrame(raf.current);
    setPlaying(false);
  };

  const play = (n = i) => {
    stop();
    const t = TRACKS[n];
    setPlaying(true);
    try {
      if (isSynth(t)) {
        const h = startSynth(t.synth);
        synth.current = h;
        const loop = () => {
          if (synth.current !== h) return;
          if (prog.current) prog.current.style.width = ((h.elapsed() % 120) / 120) * 100 + '%';
          raf.current = requestAnimationFrame(loop);
        };
        loop();
      } else if (audio.current) {
        audio.current.src = t.src;
        audio.current.play().catch(stop);
      }
    } catch {
      stop();
    }
  };

  const go = (n: number, autoplay: boolean) => {
    const k = (n + TRACKS.length) % TRACKS.length;
    setI(k);
    if (prog.current) prog.current.style.width = '0';
    if (autoplay) play(k);
    else stop();
  };

  useLayoutEffect(() => {
    if (title.current && box.current) setMarquee(title.current.scrollWidth > box.current.clientWidth + 4);
  }, [i]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.player')) setOpen(false);
    };
    window.addEventListener('click', close);
    return () => {
      window.removeEventListener('click', close);
      synth.current?.stop();
    };
  }, []);

  return (
    <div className="dock">
      {showNote && (
        <div className="note">
          <svg
            width="20"
            height="38"
            viewBox="0 0 20 38"
            fill="none"
            stroke="#b8bbc3"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M17 4C6 3 2 11 4 21c1 5 3 9 5 13" />
            <path d="M4.5 30.5 9 34.5l3.6-4.8" />
          </svg>
          <span>
            this is what&apos;s playing while i ship.
            <br />
            it says more than my resume does!
          </span>
        </div>
      )}
      <div className="pill player">
        <button onClick={() => (playing ? stop() : play())} aria-label={playing ? 'pause' : 'play'}>
          {playing ? '❚❚' : '▶'}
        </button>
        <div className={'tt' + (marquee ? ' run' : '')} ref={box}>
          <span ref={title}>
            {track.title} · {track.artist}
          </span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          aria-label="show tracks"
          aria-expanded={open}
        >
          {open ? '▾' : '▴'}
        </button>
        {track.link && (
          <a href={track.link} target="_blank" rel="noopener noreferrer" aria-label="open track">
            ↗
          </a>
        )}
        <button onClick={() => go(i + 1, playing)} aria-label="next track">
          ⏭︎
        </button>
        <div className="bar">
          <i ref={prog} />
        </div>
        {open && (
          <div className="tracks">
            {TRACKS.map((t, k) => (
              <button
                key={t.title}
                className={k === i ? 'on' : ''}
                onClick={() => {
                  go(k, true);
                  setOpen(false);
                }}
              >
                <span>{t.title}</span>
                <small>{t.artist}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      <audio
        ref={audio}
        preload="none"
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          if (a.duration && prog.current) prog.current.style.width = (a.currentTime / a.duration) * 100 + '%';
        }}
        onEnded={() => go(i + 1, true)}
      />
    </div>
  );
}
