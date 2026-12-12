'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TRACKS } from '@/content/site';
import { startSynth, type SynthHandle } from '@/lib/audio/synth';
import { SpotifyPlayer, toUri, type PlaybackState } from '@/lib/audio/spotify';
import type { SpotifyTrack, SynthTrack, Track } from '@/lib/tree';

const isSynth = (t: Track): t is SynthTrack => 'synth' in t;
const isSpotify = (t: Track): t is SpotifyTrack => 'spotify' in t;
const linkOf = (t: Track) => (isSpotify(t) ? t.spotify : 'link' in t ? t.link : undefined);

export default function Player({ showNote }: { showNote: boolean }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [marquee, setMarquee] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const synth = useRef<SynthHandle | null>(null);
  const spotify = useRef<SpotifyPlayer | null>(null);
  const spState = useRef<PlaybackState | null>(null);
  const prog = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLSpanElement>(null);
  const raf = useRef(0);
  const cur = useRef(0);
  const goRef = useRef<(n: number, autoplay: boolean) => void>(() => {});
  const track = TRACKS[i];
  const link = linkOf(track);

  const setProgress = (k: number) => {
    if (prog.current) prog.current.style.width = Math.max(0, Math.min(1, k)) * 100 + '%';
  };

  const stop = () => {
    synth.current?.stop();
    synth.current = null;
    audio.current?.pause();
    spotify.current?.pause();
    cancelAnimationFrame(raf.current);
    setPlaying(false);
    setLoading(false);
  };

  const play = (n = i) => {
    stop();
    const t = TRACKS[n];
    cur.current = n;
    setPlaying(true);
    try {
      if (isSynth(t)) {
        const h = startSynth(t.synth);
        synth.current = h;
        const loop = () => {
          if (synth.current !== h) return;
          setProgress((h.elapsed() % 120) / 120);
          raf.current = requestAnimationFrame(loop);
        };
        loop();
      } else if (isSpotify(t)) {
        setLoading(!spState.current);
        spotify.current?.play(toUri(t.spotify));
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
    cur.current = k;
    setProgress(0);
    if (autoplay) play(k);
    else stop();
  };
  useEffect(() => {
    goRef.current = go;
  });

  // Spotify: create the hidden embed early so the first click plays immediately
  useEffect(() => {
    const first = TRACKS.find(isSpotify);
    if (!first) return;
    let wasPlaying = false;
    const sp = new SpotifyPlayer((s) => {
      spState.current = s;
      const t = TRACKS[cur.current];
      if (!isSpotify(t)) return;
      if (!s.isPaused) setLoading(false);
      if (s.duration) setProgress(s.position / s.duration);
      // the embed stops at the end of the track (or the 30s preview): move on
      const ended = wasPlaying && s.isPaused && s.duration > 0 && (s.position >= s.duration - 900 || s.position === 0);
      wasPlaying = !s.isPaused;
      if (ended) goRef.current(cur.current + 1, true);
    });
    spotify.current = sp;
    const idle = window.setTimeout(() => void sp.warm(toUri(first.spotify)).catch(() => {}), 1200);
    return () => {
      clearTimeout(idle);
      sp.destroy();
      spotify.current = null;
    };
  }, []);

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
          {loading ? '…' : playing ? '❚❚' : '▶'}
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
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" aria-label={isSpotify(track) ? 'open in spotify' : 'open track'}>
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
                key={t.title + k}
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
          if (a.duration) setProgress(a.currentTime / a.duration);
        }}
        onEnded={() => go(i + 1, true)}
      />
    </div>
  );
}
