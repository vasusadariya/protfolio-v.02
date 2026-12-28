import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

/**
 * One admin, one password (ADMIN_PASSWORD). Signing in leaves a cookie holding when it runs out and
 * a signature made with the password, so nobody can make one up, and changing the password signs
 * everyone out.
 */
const COOKIE = 'admin';
const WEEK = 60 * 60 * 24 * 7;

const sign = (value: string) => createHmac('sha256', process.env.ADMIN_PASSWORD!).update(value).digest('hex');
const same = (a: string, b: string) => {
  // signed first: equal lengths, and nothing to learn from how long it takes
  const [x, y] = [sign(a), sign(b)].map((s) => Buffer.from(s));
  return timingSafeEqual(x, y);
};

/** Why nobody can sign in yet, if so. A short password on a public page is as good as none. */
export const notReady = () =>
  (process.env.ADMIN_PASSWORD ?? '').length < 12 ? 'Set ADMIN_PASSWORD to 12 letters or more first' : undefined;

export async function isAdmin() {
  const [until, signature] = ((await cookies()).get(COOKIE)?.value ?? '').split('.');
  return !notReady() && !!signature && same(signature, sign(until)) && Number(until) > Date.now();
}

export async function signIn(password: string) {
  if (notReady() || !same(password, process.env.ADMIN_PASSWORD!)) return false;
  const until = String(Date.now() + WEEK * 1000);
  (await cookies()).set(COOKIE, `${until}.${sign(until)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/admin',
    maxAge: WEEK,
  });
  return true;
}

export const signOut = async () => void (await cookies()).delete({ name: COOKIE, path: '/admin' });
