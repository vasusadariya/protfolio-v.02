const UPRIGHT: [number, number] = [360, 640]; // a reel's card

/**
 * The opening seconds of any video as a small, silent clip of `size` (null: its own shape), made right here in the browser:
 * it is played once onto a canvas, which is recorded. About half a MB, so a server action takes it.
 */
export async function clip(file: File, size: [number, number] | null = UPRIGHT, seconds = 4): Promise<Blob> {
  const type = ['video/mp4', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.src = URL.createObjectURL(file);
  try {
    await new Promise((ok, no) => {
      video.onloadeddata = ok;
      video.onerror = no;
    });
    const small = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
    const even = (n: number) => Math.round((n * small) / 2) * 2; // MP4 takes no odd sides
    const [W, H] = size ?? [even(video.videoWidth), even(video.videoHeight)];
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    const k = Math.max(W / video.videoWidth, H / video.videoHeight);
    const [w, h] = [video.videoWidth * k, video.videoHeight * k];
    const draw = () => g.drawImage(video, (W - w) / 2, (H - h) / 2, w, h);

    const rec = new MediaRecorder(c.captureStream(24), { mimeType: type, videoBitsPerSecond: 1_000_000 });
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((ok) => (rec.onstop = ok));
    draw();
    await video.play();
    rec.start();
    const timer = setInterval(() => {
      draw();
      if (!video.ended && video.currentTime < seconds) return;
      clearInterval(timer);
      rec.stop();
    }, 1000 / 24);
    await done;
    return new Blob(parts, { type });
  } finally {
    video.pause();
    URL.revokeObjectURL(video.src);
  }
}
