import 'server-only';
import { OURS, leftovers, shown, type Kept } from './leftovers';

const FOLDER = '/portfolio';

async function ask(url: string, init?: RequestInit) {
  const key = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!key) throw new Error('IMAGEKIT_PRIVATE_KEY is not set');
  const headers = { ...init?.headers, Authorization: `Basic ${Buffer.from(`${key}:`).toString('base64')}` };
  const res = await fetch(url, { cache: 'no-store', ...init, headers });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ImageKit: ${out.message ?? res.status}`);
  return out;
}

/** Puts a file, or whatever a web link leads to, on ImageKit. `exact`: under this very name, over what had it. */
export async function store(file: File | string, name: string, exact = false): Promise<string> {
  const body = new FormData();
  body.set('file', file);
  body.set('fileName', name);
  body.set('folder', FOLDER);
  body.set('tags', OURS);
  body.set('useUniqueFileName', String(!exact));
  return shown((await ask('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', body })).url);
}

// ponytail: the first 1,000 files; page through them with `skip` if there are ever more
const all = (): Promise<Kept[]> => ask(`https://api.imagekit.io/v1/files?${new URLSearchParams({ path: FOLDER, limit: '1000' })}`);

/** The address of the file of that name, if it is there already. */
export async function find(name: string) {
  const file = (await all()).find((f) => f.name === name && f.tags?.includes(OURS));
  return file && shown(file.url);
}

/** Deletes what the site stopped using (leftovers.ts). */
export async function tidy(before: unknown, after: unknown) {
  const fileIds = leftovers(await all(), before, after).slice(0, 100); // as many as it takes at once; the next save takes the rest
  if (!fileIds.length) return;
  await ask('https://api.imagekit.io/v1/files/batch/deleteByFileIds', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileIds }),
  });
}
