// node --test src/features/admin/clean.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXPERIENCE, PROJECTS, REELS, SKILLS, SOCIALS, WORDS } from '../home/content.ts';
import { clean } from './clean.ts';
import { OURS, leftovers, shown } from './leftovers.ts';

const project = { name: ' One ', what: 'A thing', stack: ['Rust'], href: 'https://a.dev', image: '/work/a.webp' };
const reel = { href: 'https://www.instagram.com/reel/Ab_1-c/', title: 'R', text: 'About' };
const good = {
  words: WORDS,
  projects: [project],
  skills: [{ group: 'All of it', items: ['Rust'] }],
  experience: [{ when: '2023', title: 'Start', text: 'First line', media: '/story/a.mp4' }],
  reels: [reel],
  socials: [{ name: 'X', handle: '@me', href: 'https://x.com/me' }],
};
const bad = (change) => () => clean({ ...good, projects: [{ ...project, ...change }] });

test('keeps only known fields, trimmed', () => {
  const out = clean({ ...good, projects: [{ ...project, live: '', evil: 1 }], more: 1 });
  assert.deepEqual(out, { ...good, projects: [{ ...project, name: 'One' }] });
});

test('keeps the story and points when there are any', () => {
  const full = { ...project, name: 'One', story: 'Why', points: ['Fast: very'] };
  assert.deepEqual(clean({ ...good, projects: [full] }).projects[0], full);
});

test('reels: any way of copying the link works, anything else does not', () => {
  const one = (change) => clean({ ...good, reels: [{ ...reel, ...change }] }).reels[0];
  for (const href of ['https://www.instagram.com/reels/Ab_1-c/?igsh=x', 'https://instagram.com/me/reel/Ab_1-c', 'https://www.instagram.com/p/Ab_1-c/'])
    assert.deepEqual(one({ href }), reel);
  assert.equal(one({ preview: '/reels/a.mp4' }).preview, '/reels/a.mp4');
  assert.throws(() => one({ href: 'https://evil.dev/instagram.com/reel/Ab_1-c/' }), /Instagram reel/);
  assert.throws(() => one({ href: 'https://www.instagram.com/me/' }), /Instagram reel/);
  for (const href of ['https://youtu.be/4bWCG9naQ58?t=3', 'https://m.youtube.com/watch?v=4bWCG9naQ58&t=1', 'https://www.youtube.com/shorts/4bWCG9naQ58'])
    assert.equal(one({ href }).href, 'https://www.youtube.com/watch?v=4bWCG9naQ58');
  assert.throws(() => one({ href: 'https://evil.dev/watch?v=4bWCG9naQ58' }), /YouTube/);
  assert.throws(() => one({ preview: 'javascript:alert(1)' }), /https/);
  assert.equal(one({ video: '/reels/b.mp4' }).video, '/reels/b.mp4');
  assert.throws(() => one({ video: 'javascript:alert(1)' }), /https/);
  assert.throws(() => clean({ ...good, reels: Array(7).fill(reel) }), /6 reels/);
});

test('what the site starts with can be saved as it is', () => {
  const start = { words: WORDS, projects: PROJECTS, skills: SKILLS, experience: EXPERIENCE, reels: REELS, socials: SOCIALS };
  assert.deepEqual(clean(start), start);
});

test('texts, skills, stops and links', () => {
  const one = (change) => () => clean({ ...good, ...change });
  assert.equal(one({ words: { ...WORDS, ink: '', birthday: '', more: 1 } })().words.ink, '');
  assert.equal('more' in one({ words: { ...WORDS, more: 1 } })().words, false);
  assert.throws(one({ words: { ...WORDS, tagline: ' ' } }), /tagline/);
  assert.throws(one({ words: { ...WORDS, portrait: 'javascript:alert(1)' } }), /https/);
  assert.throws(one({ words: { ...WORDS, birthday: 'soon' } }), /date/);
  assert.throws(one({ skills: [{ group: 'A', items: [] }] }), /no skills/);
  assert.throws(one({ experience: [good.experience[0], good.experience[0]] }), /Two stops/);
  assert.throws(one({ experience: [{ ...good.experience[0], media: 'data:text/html,x' }] }), /https/);
  assert.throws(one({ socials: [{ name: 'X', handle: '@me', href: 'javascript:alert(1)' }] }), /https/);
  assert.throws(one({ socials: [] }), /at least one/);
});

test('refuses what would break or attack the page', () => {
  assert.throws(bad({ href: 'javascript:alert(1)' }), /https/);
  assert.throws(bad({ live: 'javascript:alert(1)' }), /https/);
  assert.throws(bad({ image: '//evil.dev/a.png' }), /https/);
  assert.throws(bad({ name: { $gt: '' } }), /empty/);
  assert.throws(() => clean({ ...good, projects: [] }), /at least one/);
  assert.throws(() => clean({ ...good, projects: [project, project] }), /Two projects/);
  assert.throws(() => clean({ ...good, projects: [project, { ...project, name: 'one!' }] }), /Two projects/);
  assert.throws(bad({ name: '???' }), /letter/);
  assert.throws(() => clean({ ...good, projects: [null] }), /empty/);
  assert.throws(() => clean(null), /Nothing/);
});

test('deletes only its own files that nothing uses', () => {
  const now = Date.parse('2026-01-10');
  const f = (name, more) => ({ fileId: name, name, url: `https://ik.io/me/${name}?updatedAt=1`, createdAt: '2026-01-09T20:00:00Z', tags: [OURS], ...more });
  const files = [f('kept.mp4'), f('replaced.mp4'), f('just-uploaded.mp4'), f('forgotten.mp4', { createdAt: '2026-01-01' }), f('by-hand.mp4', { createdAt: '2025-01-01', tags: null })];
  const before = { reels: [{ video: 'https://ik.io/me/kept.mp4?tr=w-540' }, { video: 'https://ik.io/me/replaced.mp4?tr=w-540' }] };
  const after = { reels: [{ video: 'https://ik.io/me/kept.mp4?tr=w-540' }] };
  assert.deepEqual(leftovers(files, before, after, now), ['replaced.mp4', 'forgotten.mp4']);
});

test('a video is shown as it is, so ImageKit converts nothing', () => {
  assert.equal(shown('https://ik.imagekit.io/x/reel.mp4?updatedAt=1'), 'https://ik.imagekit.io/x/reel.mp4?tr=orig-true');
  assert.equal(shown('https://ik.imagekit.io/x/picture.webp'), 'https://ik.imagekit.io/x/picture.webp');
});
