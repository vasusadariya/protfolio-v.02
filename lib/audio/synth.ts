/** Tiny generative lo-fi loop: triangle pads, a sine bass and plucked notes through a lowpass and a feedback delay. */
import type { SynthTrack } from '@/lib/tree';

let ac: AudioContext | null = null;
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export interface SynthHandle {
  stop(): void;
  /** seconds since start */
  elapsed(): number;
}

export function startSynth(p: SynthTrack['synth']): SynthHandle {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ac = ac ?? new Ctor();
  const A = ac;
  void A.resume();
  const out = A.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(0.2, A.currentTime + 2);
  const lp = A.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = p.cut;
  const dl = A.createDelay();
  dl.delayTime.value = p.beat * 0.75;
  const fb = A.createGain();
  fb.gain.value = 0.33;
  dl.connect(fb);
  fb.connect(dl);
  lp.connect(out);
  lp.connect(dl);
  dl.connect(out);
  out.connect(A.destination);

  const tone = (type: OscillatorType, m: number, t: number, peak: number, att: number, dur: number) => {
    const o = A.createOscillator(),
      g = A.createGain();
    o.type = type;
    o.frequency.value = mtof(m);
    o.detune.value = Math.random() * 10 - 5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(lp);
    o.start(t);
    o.stop(t + dur + 0.05);
  };

  let step = 0,
    next = A.currentTime + 0.1;
  const tick = () => {
    while (next < A.currentTime + 0.4) {
      const ch = p.chords[Math.floor(step / 8) % p.chords.length];
      if (step % 8 === 0) {
        ch.forEach((m) => tone('triangle', m, next, 0.035, 1.2, p.beat * 8.5));
        tone('sine', ch[0] - 12, next, 0.08, 0.05, p.beat * 7);
      }
      if (Math.random() < 0.62) tone('sine', ch[(step * 3 + (step >> 3)) % ch.length] + 12, next, 0.09, 0.01, 0.9);
      step++;
      next += p.beat;
    }
  };
  tick();
  const iv = window.setInterval(tick, 90);
  const t0 = A.currentTime;
  return {
    stop() {
      clearInterval(iv);
      out.gain.cancelScheduledValues(A.currentTime);
      out.gain.setTargetAtTime(0, A.currentTime, 0.25);
      setTimeout(() => out.disconnect(), 1500);
    },
    elapsed: () => A.currentTime - t0,
  };
}
