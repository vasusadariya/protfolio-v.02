import type { Photo, SiteNode, Track } from '@/lib/tree';

/* ─────────────────────────────────────────────────────────────────────────
   EVERYTHING ON THE SITE COMES FROM THIS FILE.

   Text markup inside body strings:
     [[words]]          → hand-drawn underline
     {text|https://…}   → outbound link
     {text|/projects/x} → link to another branch of the tree
   ───────────────────────────────────────────────────────────────────────── */

export const SITE = {
  name: 'vasu',
  url: 'https://www.vasusadariya.dev',
  github: 'https://github.com/vasusadariya',
  linkedin: 'https://www.linkedin.com/in/vasusadariya',
  /** e.g. 'hi@vasusadariya.dev' → adds an email leaf under "work with me" */
  email: '',
  /** e.g. '/resume.pdf' (put the file in /public) → adds a resume leaf */
  resume: '',
};

/** Drop images in /public/photos and point src at them. Any photo gets the halftone print look. */
export const PHOTOS: Photo[] = [
  { src: '', w: 4, h: 4, note: 'team hackops, the weekend we won track 4 at toggle wars' },
  { src: '', w: 4, h: 3, note: 'svnit, where most of this got built' },
  { src: '', w: 3, h: 4, note: 'mindbend, back when i was joint co-curricular affairs secretary' },
  { src: '', w: 16, h: 9, note: '3am. one more commit, then sleep' },
];

/** The music pill. Paste Spotify links (track, album or playlist; the "share → copy link"
 *  URL or an embed URL both work). Visitors hear Spotify's 30s preview, or the full song
 *  if they're logged in to Spotify in that browser. ↗ opens the song in Spotify.
 *  Other track types also work:
 *    { title, artist, src: '/music/song.mp3', link: 'https://…' }        your own audio file
 *    { title, artist, synth: { beat, cut, chords } }                     generated in the browser */
export const TRACKS: Track[] = [
  { title: 'i really do', artist: 'karan aujla', spotify: 'https://open.spotify.com/track/2Dp6icDc5dvYnWvxZOjj75' },
  { title: 'dusty blue', artist: 'charles bradley', spotify: 'https://open.spotify.com/track/3scZqAlg5RsE67pAUgSCGx' },
];

export const TREE: SiteNode = {
  slug: '',
  name: 'vasu',
  kids: [
    /* ── me: one page, short lines + the photo pile ── */
    {
      slug: 'me',
      name: 'me',
      hi: true,
      photos: true,
      body: [
        "i'm vasu. [[final-year ece]] at nit surat, building from surat, india.",
        'i build the [[backend + ai]] parts of products: queues, pipelines, llm plumbing.',
        'last: founding ai engineer intern at {careerpassport.ai|/work/careerpassport}; {sde intern at qwykli|/work/qwykli} before that.',
        'now: shipping {jobradar|/work/jobradar}, leading team hackops at aws winter hacks, and looking for [[sde / ai engineer roles]] for 2027.',
        'into llm tooling, dsa, startups and [[harvey specter-level preparation]].',
        `find me on {github|${SITE.github}} and {linkedin|${SITE.linkedin}}.`,
      ],
    },

    /* ── work: everything i've built, one limb each ── */
    {
      slug: 'work',
      name: 'work',
      kids: [
        {
          slug: 'careerpassport',
          name: 'careerpassport.ai',
          sub: 'founding ai engineer intern',
          meta: 'founding ai engineer intern · recruiter-focused ats',
          body: [
            'joined early and worked across the whole monorepo: next.js 15, nestjs 11, prisma, supabase, turborepo.',
            {
              ul: [
                'moved application-form generation into [[inngest background jobs]]: ~1.1–1.45s gone from page load (fire-and-forget, with a bounded polling fallback).',
                'built the [[mux video infrastructure]]: signed playback urls and webhook pipelines.',
                'found the silent zod parse failures when the llm sent inconsistent field types, and fixed them with z.preprocess coercion.',
                'batched ui fixes on the express and evaluation pages before a ceo demo.',
              ],
            },
          ],
          links: [['careerpassport.ai', 'https://careerpassport.ai']],
        },
        {
          slug: 'qwykli',
          name: 'qwykli',
          sub: 'sde intern',
          meta: 'software engineering intern',
          // TODO(vasu): 2–3 lines on what you built at qwykli
          body: ['sde intern at qwykli. (more on this soon.)'],
        },
        {
          slug: 'jobradar',
          name: 'jobradar',
          sub: 'next.js · supabase',
          meta: 'personal tool · in progress',
          body: [
            "my off-campus job hunt, automated. one dashboard that catches \"we're hiring\" posts [[while they're fresh]] (under 24h old, under 100 likes), tracks seed-funding news, finds the founder's email and drafts a direct email under five lines.",
            'no dms, no forms.',
            { img: { src: '', w: 16, h: 10, note: 'the dashboard' } },
            'runs entirely on free tiers. next: make it fast, then turn it into a chrome extension.',
          ],
          links: [['github', 'https://github.com/vasusadariya/radar']],
        },
        {
          slug: 'flagsmith-prove-it',
          name: 'flagsmith-prove-it',
          sub: 'agent skill · won track 4',
          meta: 'toggle wars 2026 · wemakedevs × flagsmith · track 4: agent skills',
          body: [
            'an agent skill for flagsmith, built solo over the toggle wars weekend as team hackops.',
            { img: { src: '', w: 16, h: 9, note: 'the landing page' } },
            'it [[won track 4]].',
          ],
          links: [
            ['github', 'https://github.com/vasusadariya/flagsmith-prove-it'],
            ['live site', 'https://flagsmith-two.vercel.app/'],
            ['demo video', 'https://youtu.be/4bWCG9naQ58'],
          ],
        },
        {
          slug: 'night-navigator',
          name: 'night navigator',
          sub: 'final-year project',
          meta: 'fear-free night navigator · b.tech final-year project · svnit',
          body: [
            'safety-aware route recommendation for getting around at night.',
            'built with somu yadav and rudra suthar, guided by prof. n.b karnikar.',
            'phase 2 adds [[street-level crime info]], live incident updates, user-reported safety info and a mobile app.',
          ],
        },
        {
          slug: 'wins',
          name: 'wins',
          sub: 'hackathons · open source · campus',
          meta: 'the scoreboard so far',
          body: [
            {
              ul: [
                'toggle wars (wemakedevs × flagsmith): [[won track 4]] with {flagsmith-prove-it|/work/flagsmith-prove-it}.',
                'google winter of code: [[first place]].',
                'dotslash: top 8.',
                'aossie: merged pr to agora blockchain.',
                "cutting edge visionaries, nit surat's fintech chapter: one of four chief executives, held the treasurer portfolio.",
                "mindbend, gujarat's largest techno-managerial fest: joint co-curricular affairs secretary.",
              ],
            },
          ],
        },
        {
          slug: 'small-builds',
          name: 'small builds',
          sub: 'side projects',
          meta: 'smaller things, one line each',
          body: [
            {
              ul: [
                'trustgate: kyc fraud-detection microservice. fastapi, yolov8, easyocr, pytorch, keras.',
                'globetrotter: ai travel planner with route optimization.',
                'leadsync: offline-first pwa crm on indexeddb and service workers.',
                'helperbuddy: multi-role marketplace with razorpay.',
                'stackit: ai-moderated q&a forum.',
              ],
            },
          ],
        },
      ],
    },

    /* ── log: dated diary entries, newest first ── */
    {
      slug: 'log',
      name: 'log',
      kids: [
        {
          slug: '2026-12-17',
          name: 'dec 17',
          sub: 'next up',
          meta: 'dec 17–20, 2026',
          body: ['aws winter hacks. team hackops again.', 'the goal: [[top 10]] for the amazon fast-track. ideally first.'],
        },
        {
          slug: '2026-12-12',
          name: 'dec 12',
          meta: 'dec 12, 2026',
          body: ['portfolio v0.2 went live: a tree that grows when you click it.', "you're on it right now."],
        },
        {
          slug: '2026-12-08',
          name: 'dec 8',
          meta: 'dec 8, 2026',
          body: ['presented phase 2 of {fear-free night navigator|/work/night-navigator}. i took slides 1–8.'],
        },
        {
          slug: '2026-11-29',
          name: 'nov 29',
          meta: 'nov 29, 2026',
          body: [
            { loud: 'WE WON.' },
            'wrapped toggle wars solo as team hackops.',
            { img: { src: '', w: 4, h: 3, note: 'team hackops' } },
            'update: {flagsmith-prove-it|/work/flagsmith-prove-it} [[won track 4]].',
          ],
        },
        {
          slug: '2026-11',
          name: 'nov',
          meta: 'nov 2026',
          body: ['started {jobradar|/work/jobradar}. the tracker and the funding feed first, the rest after.'],
        },
      ],
    },

    /* ── work with me: a small sprig of links ── */
    {
      slug: 'contact',
      name: 'work with me',
      kids: [
        { slug: 'github', name: 'github', href: SITE.github },
        { slug: 'linkedin', name: 'linkedin', href: SITE.linkedin },
        ...(SITE.email ? [{ slug: 'email', name: SITE.email, href: 'mailto:' + SITE.email }] : []),
        ...(SITE.resume ? [{ slug: 'resume', name: 'resume', href: SITE.resume }] : []),
      ],
    },
  ],
};
