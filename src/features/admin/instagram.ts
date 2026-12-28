import 'server-only';

type Page = {
  data?: { shortcode: string; media_url?: string }[];
  paging?: { next?: string };
  error?: { code: number; message: string };
};

/** The letters that name a reel in its link. */
export const codeOf = (href: string) => new URL(href).pathname.match(/\/(?:reels?|p)\/([\w-]+)/)?.[1];

/**
 * The video file behind one of my own reels, from Instagram's official API. The link it gives only
 * works for a while, so it has to be copied somewhere at once.
 */
// ponytail: the token is made by hand and lasts 60 days; refresh it from a cron if that gets tiresome
export async function videoOf(href: string): Promise<string> {
  const token = process.env.INSTAGRAM_TOKEN;
  if (!token) throw new Error('INSTAGRAM_TOKEN is not set, so pick the video yourself');
  const code = codeOf(href);
  let next: string | undefined = `https://graph.instagram.com/v27.0/me/media?${new URLSearchParams({
    fields: 'shortcode,media_url',
    limit: '100',
    access_token: token,
  })}`;
  for (let i = 0; next && i < 5; i++) {
    const page: Page = await (await fetch(next, { cache: 'no-store' })).json();
    if (page.error?.code === 190) throw new Error('The Instagram token has run out: make a new one for INSTAGRAM_TOKEN');
    if (page.error) throw new Error(`Instagram: ${page.error.message}`);
    const found = page.data?.find((m) => m.shortcode === code);
    if (found?.media_url) return found.media_url;
    if (found) throw new Error('Instagram does not hand this one over (usually its music), so pick the video yourself');
    next = page.paging?.next;
  }
  throw new Error('That reel is not on your own account');
}
