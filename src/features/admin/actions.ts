'use server';

import { refresh, updateTag } from 'next/cache';
import { after } from 'next/server';
import { CONTENT_TAG, readContent, writeContent } from '../home/store';
import { isAdmin, notReady, signIn, signOut } from './auth';
import { clean } from './clean';
import { find, store, tidy } from './files';
import { codeOf, videoOf } from './instagram';

// Anyone can call these, not only the admin page: each one checks who is asking.

const SIGNED_OUT = 'You are signed out. Open this page in a new tab, sign in, then save again here.';
const why = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

export async function login(_: string | undefined, form: FormData) {
  if (await signIn(String(form.get('password') ?? ''))) return refresh() as undefined;
  await new Promise((r) => setTimeout(r, 1000)); // slows guessing down
  return notReady() ?? 'Wrong password';
}

export async function logout() {
  await signOut();
  refresh();
}

/** Saves everything, drops the site's cached copy and the files no longer used. Returns what went wrong, if anything. */
export async function save(input: unknown): Promise<string | undefined> {
  if (!(await isAdmin())) return SIGNED_OUT;
  try {
    const [before, now] = [await readContent(), clean(input)];
    await writeContent(now);
    if (process.env.IMAGEKIT_PRIVATE_KEY) after(() => tidy(before, now).catch(console.error)); // nobody waits for it, and the next save tries again
  } catch (e) {
    return why(e);
  }
  updateTag(CONTENT_TAG);
}

type Sent = { url?: string; error?: string };

const NAMES: Record<string, string> = {
  'image/jpeg': 'picture.jpg',
  'image/png': 'picture.png',
  'image/webp': 'picture.webp',
  'image/gif': 'picture.gif',
  'video/mp4': 'clip.mp4',
  'video/webm': 'clip.webm',
};

/** Keeps a picture or a short clip, made small by the admin page. */
export async function upload(form: FormData): Promise<Sent> {
  if (!(await isAdmin())) return { error: SIGNED_OUT };
  const file = form.get('file');
  if (!(file instanceof File)) return { error: 'That is not a file' };
  const name = NAMES[file.type];
  if (!name) return { error: 'That is not a picture or a clip' };
  try {
    return { url: await store(file, name) }; // ImageKit adds its own ending, so none overwrites another
  } catch (e) {
    return { error: why(e) };
  }
}

/**
 * A reel's whole video from its link alone. One fetched before is used again; a new one is copied from
 * Instagram to ImageKit.
 */
export async function videoFrom(href: unknown): Promise<Sent> {
  if (!(await isAdmin())) return { error: SIGNED_OUT };
  try {
    const name = `reel-${codeOf(String(href))}.mp4`;
    return { url: (await find(name)) ?? (await store(await videoOf(String(href)), name, true)) };
  } catch (e) {
    return { error: `The video was not fetched. ${why(e)}` };
  }
}
