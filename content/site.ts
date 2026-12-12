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
    {
      slug: 'me',
      name: 'me',
      hi: true,
      photos: true,
      body: [
        "i'm vasu. [[final-year ece]] at nit surat (svnit), building things from surat, india.",
        "i'm a [[backend + ai engineer]]: queues, pipelines and llm plumbing, the parts nobody notices until they're slow.",
        'most recently i was a {founding ai engineer intern|/work/careerpassport} at careerpassport.ai. before that, {sde intern|/work/qwykli} at qwykli.',
        'now: building {jobradar|/projects/jobradar}, getting team hackops ready for aws winter hacks, and looking for [[sde, backend and ai engineer roles]] starting 2027.',
        'into llm tooling, dsa, startups and [[preparing like harvey specter]].',
        `find me on {github|${SITE.github}} and {linkedin|${SITE.linkedin}}.`,
      ],
    },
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
                'moved application-form generation into [[inngest background jobs]], cutting ~1.1–1.45s of page-load latency (fire-and-forget, with a bounded polling fallback).',
                'built the [[mux video infrastructure]]: signed playback urls and webhook pipelines.',
                'tracked down silent zod parse failures when the llm returned inconsistent field types, and fixed them with z.preprocess coercion.',
                'shipped batches of ui fixes on the express and evaluation pages ahead of a ceo demo.',
              ],
            },
          ],
          links: [['careerpassport.ai', 'https://careerpassport.ai']],
        },
        { slug: 'qwykli', name: 'qwykli', sub: 'sde intern', meta: 'software engineering intern', body: ['sde intern at qwykli. (more on this soon.)'] },
        {
          slug: 'cev',
          name: 'cutting edge visionaries',
          sub: 'chief executive · treasurer',
          meta: 'nit surat · fintech chapter',
          body: ["one of four chief executives of [[cev]], nit surat's fintech chapter. i held the treasurer portfolio."],
        },
        {
          slug: 'mindbend',
          name: 'mindbend',
          sub: 'joint co-curricular affairs secretary',
          meta: "gujarat's largest techno-managerial fest",
          body: ["joint co-curricular affairs secretary for [[mindbend]], gujarat's largest techno-managerial fest."],
        },
      ],
    },
    {
      slug: 'projects',
      name: 'projects',
      kids: [
        {
          slug: 'flagsmith-prove-it',
          name: 'flagsmith-prove-it',
          sub: 'agent skill · won track 4',
          meta: 'toggle wars 2026 · wemakedevs × flagsmith · track 4: agent skills',
          body: ['an agent skill for flagsmith, built solo over the toggle wars weekend as team hackops.', 'it [[won track 4]].'],
          links: [
            ['github', 'https://github.com/vasusadariya/flagsmith-prove-it'],
            ['live site', 'https://flagsmith-two.vercel.app/'],
            ['demo video', 'https://youtu.be/4bWCG9naQ58'],
          ],
        },
        {
          slug: 'jobradar',
          name: 'jobradar',
          sub: 'next.js · supabase',
          meta: 'personal tool · in progress',
          body: [
            "my off-campus job hunt, automated. one dashboard that catches \"we're hiring\" posts [[while they're fresh]] (under 24h old, under 100 likes), tracks seed-funding news, finds the founder's email and drafts a direct email under five lines. no dms, no forms.",
            'runs entirely on free tiers. next: make the site fast, then turn it into a chrome extension.',
          ],
          links: [['github', 'https://github.com/vasusadariya/radar']],
        },
        {
          slug: 'fear-free-night-navigator',
          name: 'fear-free night navigator',
          sub: 'final-year project',
          meta: 'b.tech final-year project · svnit',
          body: [
            'safety-aware route recommendation for getting around at night. built with somu yadav and rudra suthar, guided by prof. n.b karnikar.',
            'phase 2 adds [[street-level crime info]], live incident updates, user-reported safety info and a mobile app.',
          ],
        },
        {
          slug: 'trustgate',
          name: 'trustgate',
          sub: 'fastapi · yolov8',
          meta: 'kyc fraud detection microservice',
          body: ['a [[kyc fraud-detection]] microservice built with fastapi, yolov8, easyocr, pytorch and keras.'],
        },
        {
          slug: 'globetrotter',
          name: 'globetrotter',
          sub: 'ai travel planner',
          meta: 'ai travel planner',
          body: ['an ai travel planner with [[route optimization]].'],
        },
        {
          slug: 'leadsync',
          name: 'leadsync',
          sub: 'offline-first pwa',
          meta: 'offline-first crm',
          body: ['a crm that keeps working [[without a network]]: an offline-first pwa on indexeddb and service workers.'],
        },
        {
          slug: 'helperbuddy',
          name: 'helperbuddy',
          sub: 'marketplace · razorpay',
          meta: 'multi-role marketplace',
          body: ['a [[multi-role marketplace]] with razorpay payments.'],
        },
        { slug: 'stackit', name: 'stackit', sub: 'ai-moderated q&a', meta: 'q&a forum', body: ['a q&a forum with [[ai moderation]].'] },
      ],
    },
    {
      slug: 'wins',
      name: 'wins',
      kids: [
        {
          slug: 'toggle-wars',
          name: 'toggle wars',
          sub: 'track 4 winner',
          meta: 'wemakedevs × flagsmith · nov 26–29, 2026',
          body: ['led team hackops and built {flagsmith-prove-it|/projects/flagsmith-prove-it}. it [[won track 4]] (agent skills).'],
        },
        {
          slug: 'google-winter-of-code',
          name: 'google winter of code',
          sub: '1st place',
          meta: 'first place',
          body: ['[[first place]] at google winter of code.'],
        },
        { slug: 'dotslash', name: 'dotslash', sub: 'top 8', meta: 'hackathon', body: ['finished in the [[top 8]] at dotslash.'] },
        {
          slug: 'aossie',
          name: 'aossie',
          sub: 'merged pr · agora blockchain',
          meta: 'open source',
          body: ['contributed to [[agora blockchain]] through aossie; the pr got merged.'],
        },
      ],
    },
    {
      slug: 'log',
      name: 'log',
      kids: [
        {
          slug: 'winter-hacks',
          name: 'dec 17',
          sub: 'next up',
          meta: 'dec 17–20, 2026',
          body: ['aws winter hacks. team hackops again. the goal: [[top 10]] for the amazon fast-track, ideally first.'],
        },
        {
          slug: 'night-navigator-phase-2',
          name: 'dec 8',
          meta: 'dec 8, 2026',
          body: ['presented phase 2 of {fear-free night navigator|/projects/fear-free-night-navigator}. i took slides 1–8.'],
        },
        { slug: 'toggle-wars', name: 'nov 29', meta: 'nov 29, 2026', body: ['wrapped toggle wars solo as team hackops.', 'update: it [[won track 4]].'] },
        {
          slug: 'jobradar',
          name: 'nov',
          meta: 'nov 2026',
          body: ['started {jobradar|/projects/jobradar}. first the tracker and funding feed, the rest after.'],
        },
      ],
    },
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
