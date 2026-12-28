export interface Kept {
  fileId: string;
  name: string;
  url: string;
  createdAt: string;
  tags?: string[] | null;
}

/** On every file the admin page puts on ImageKit, so it never touches one put there by hand. */
export const OURS = 'portfolio-admin';

/**
 * The address to show a file from. A video goes out just as it was put there: without orig-true
 * ImageKit converts each one, which uses up the plan's monthly video units.
 */
export const shown = (url: string) => (/\.(mp4|webm)$/i.test((url = url.split('?')[0])) ? `${url}?tr=orig-true` : url);

/**
 * The files nothing on the site uses any more: the ones this save replaced, and uploads that were
 * never saved. Those get a day, as they may belong to a page that is still open and not saved yet.
 */
export function leftovers(files: Kept[], before: unknown, after: unknown, now = Date.now()): string[] {
  const [was, is] = [JSON.stringify(before), JSON.stringify(after)];
  return files
    .filter((f) => {
      const url = f.url.split('?')[0];
      if (!f.tags?.includes(OURS) || is.includes(url)) return false;
      return was.includes(url) || now - Date.parse(f.createdAt) > 24 * 60 * 60 * 1000;
    })
    .map((f) => f.fileId);
}
