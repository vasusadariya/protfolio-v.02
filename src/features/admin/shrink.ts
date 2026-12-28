import { clip } from './clip';

const W = 1600;
const H = 1000;

/** Any picture as the 16:10 JPEG the gallery wall wants: cropped from the top, light enough to send. */
export async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; // JPEG has no transparency
  g.fillRect(0, 0, W, H);
  const k = Math.max(W / img.width, H / img.height);
  g.drawImage(img, (W - img.width * k) / 2, 0, img.width * k, img.height * k);
  const jpeg = (quality: number) => new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), 'image/jpeg', quality));
  const fine = await jpeg(0.9);
  return fine.size < 900_000 ? fine : jpeg(0.6); // a server action takes 1 MB
}

const MB = 1024 * 1024;
const FITS = 4 * MB; // what a server action takes (next.config.ts)
const plays = (file: File) => /^video\/(mp4|webm)$/.test(file.type);

/** A picture in its own shape and with its transparency, no side longer than `max`. */
export async function fit(file: File, max = 2000): Promise<Blob> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.round(img.width * k), Math.round(img.height * k)];
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((b) => ok(b!), 'image/webp', 0.9)); // a PNG where WebP cannot be made
}

/** What follows the mouse: a GIF as it is, a picture made small, a video as it is or its first seconds. */
export async function media(file: File): Promise<Blob> {
  if (file.type === 'image/gif') {
    if (file.size > FITS) throw new Error('A GIF can be 4 MB at most. A video of it is far smaller.');
    return file;
  }
  if (file.type.startsWith('image/')) return fit(file, 900);
  return plays(file) && file.size < 1.5 * MB ? file : clip(file, null, 6);
}

/** A film goes up as it is, so its quality is kept. */
export async function film(file: File): Promise<Blob> {
  if (!plays(file)) throw new Error('A film must be an .mp4 or .webm');
  if (file.size > FITS) throw new Error('A film can be 4 MB at most. Make it smaller, or paste a link to it.');
  return file;
}
