/**
 * Shared visitor counter for "hi, visitor #n." on the me page.
 *
 * Uses Upstash Redis over its REST API (free tier is plenty). Set either pair of env vars
 * in Vercel → Project → Settings → Environment Variables:
 *   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN   (Upstash console)
 *   KV_REST_API_URL + KV_REST_API_TOKEN                 (Vercel Marketplace → Upstash)
 * Without them the route answers { count: null } and the page just says "hi, visitor."
 *
 * POST { inc: true } counts a new visit; POST { inc: false } only reads.
 */
const URL_ = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const KEY = 'vasu:visits';

export async function POST(request: Request) {
  if (!URL_ || !TOKEN) return Response.json({ count: null });
  let inc = false;
  try {
    inc = Boolean((await request.json())?.inc);
  } catch {}
  try {
    const res = await fetch(`${URL_}/${inc ? 'incr' : 'get'}/${KEY}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${TOKEN}` },
      cache: 'no-store',
    });
    const { result } = (await res.json()) as { result: number | string | null };
    const count = Number(result);
    return Response.json({ count: Number.isFinite(count) && count > 0 ? count : null });
  } catch {
    return Response.json({ count: null });
  }
}
