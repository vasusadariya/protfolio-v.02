/** Every line and picture on the site that is not part of a list below. "{age}" becomes my age. */
export const WORDS = {
  first: 'Vasu',
  last: 'Sadariya',
  role: 'Backend & AI engineer',
  /** what a search result says under my name */
  search: 'Vasu Sadariya builds backends and AI agents. Final-year ECE at NIT Surat, open to SDE, backend and AI roles.',
  tagline: 'Agents that prove it first',
  ribbon: 'Backends • AI agents • LLM pipelines • Systems that check themselves',
  badge: 'Backend engineer • AI agents • NIT Surat',
  /** PLACEHOLDER (scripts/check-photos.mjs): chest up, cut out on transparent */
  portrait: '/me/portrait-wide.webp',
  work: 'Selected work',
  skills: 'Things I am good at',
  /** one headline, split either side of me */
  left: 'Circuits',
  right: 'to code.',
  born: 'A final-year electronics student at NIT Surat who ended up on the software side of the board.',
  dreams: 'I build backends, and AI agents that have to prove they are right before they act.',
  /** optional, 'YYYY-MM-DD': only used where a line says {age} */
  birthday: '',
  /** PLACEHOLDER: full body, cut out on transparent, 460 x 1366 */
  photo: '/me/about.webp',
  /** PLACEHOLDER: the same photo traced in ink, line for line, seen under the cursor; none if empty */
  ink: '/me/about-ink.webp',
  story: 'The story so far.',
  /** over the demos, a line each */
  creator: 'Build it.\nBreak it.\nProve it.',
  creating: 'Three hackathon projects, each explained in one short demo.',
  contact: "Let's work together.",
  thanks: "The world can wait.\nThanks for stopping by.",
};
export type Words = typeof WORDS;

export const nameOf = (w: Words) => `${w.first} ${w.last}`.trim();

export const GITHUB = 'https://github.com/vasusadariya';

export interface Project {
  name: string;
  /** one line about it */
  what: string;
  /** a paragraph for its own page */
  story?: string;
  /** what is in it, each "Title: a sentence" */
  points?: string[];
  stack: string[];
  /** the public repo, when there is one */
  href?: string;
  /** the deployed site, when there is one */
  live?: string;
  /** one 16:10 screenshot of the product itself */
  image: string;
  /** a silent looping film about it, playing behind its own page; one in /work/ also needs a -tall cut for phones */
  video?: string;
}

/** The end of its page's address: "Night Navigator" is /work/night-navigator. */
export const slugOf = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The ones worth showing, strongest first. Only the starting point: the saved ones live in the database (store.ts). */
export const PROJECTS: Project[] = [
  {
    name: 'Prove It',
    what: 'An agent skill that A/B tests a change, ships the winner in safe steps, then deletes the flag.',
    story:
      'Winner of the Agent Skills track at Toggle Wars 2026. Ask your coding agent to prove that a change is better, and the skill plans the experiment, runs it, rolls it out and cleans up. A person approves every change that users would see.',
    points: [
      'It can say no: In one simulated test the new button won on clicks, 39.6% to 26.9%, but bounces rose from 43.0% to 52.6%. The skill kept the old one.',
      'The rules come first: Hypothesis, metrics, sample size and stop rule are locked before any data comes in.',
      'The way back is ready: A rollback script exists before the first change goes out.',
      'Safe steps: 50, 75, then 100 percent, with a health check and an automatic rollback.',
      'Nothing left behind: It will not archive a flag while any line of code still reads it.',
    ],
    stack: ['Python', 'Flagsmith', 'Agent Skills'],
    href: `${GITHUB}/flagsmith-prove-it`,
    live: 'https://flagsmith-two.vercel.app/',
    image: '/work/prove-it.webp',
    video: '/work/prove-it.mp4',
  },
  {
    name: 'Alibi',
    what: 'A crew of agents that fixes SonarQube issues overnight and proves each fix changed nothing else.',
    story:
      'Before a fix can merge, Alibi has to show two things: the quality gate passes on that exact commit, and the code still does what it did before. In its official run it worked 6 hours 30 minutes unattended, merged 4 fixes and refused 16.',
    points: [
      'Code decides, models advise: Tests, types, mutation score and the gate pass or fail a fix. No model gets a vote.',
      'It breaks things on purpose: A test only counts if it notices when the code is deliberately broken.',
      'Never on main: Fixes merge into a night branch, and a person merges that in the morning.',
      'Pull the plug: Killed mid-edit on camera, it was back in 6.4 seconds on the same step.',
      'A morning report: What merged, what was refused and why, and what needs you.',
    ],
    stack: ['TypeScript', 'SonarQube', 'SQLite'],
    href: `${GITHUB}/alibi`,
    image: '/work/alibi.webp',
    video: '/work/alibi.mp4',
  },
  {
    name: 'Basera',
    what: 'Turns one line of Hinglish from a night patrol into a real bed, held at the right shelter.',
    story:
      'On cold nights in Delhi the bed exists, but the coordination does not. A volunteer types one line, and Basera works out who needs help, holds the beds and sends the nearest volunteer. It runs on demo data for now.',
    points: [
      'One bed, one winner: When two volunteers race for the last bed, one hold wins and the other family is re-routed straight away.',
      'Holds expire: If nobody confirms in 20 minutes, the beds are freed and the case moves to the next shelter.',
      'Old counts rank lower: A fully stale bed count is treated as if the shelter were 6 km further away.',
      'Careful with models: On safety, the more cautious of the model and the rules wins.',
      'Still up at 1 AM: If the first model is down a second one takes over, and after that plain rules do.',
    ],
    stack: ['AWS Lambda', 'DynamoDB', 'Next.js'],
    href: `${GITHUB}/basera`,
    live: 'https://basera-rakhl2.amplify.app/',
    image: '/work/basera.webp',
    video: '/work/basera.mp4',
  },
  {
    name: 'Radar',
    what: 'Finds freshly funded startups and new job posts, scores them, and drafts the email.',
    story:
      'I built Radar to run my own job hunt. It reads the funding news every three hours, checks careers pages every ten minutes, and scores each lead from 0 to 100 against my profile.',
    points: [
      'Fresh leads: It shows how old a post is, so I can write before everyone else does.',
      'Three people, not a form: It finds up to three people worth writing to and drafts a short email for each.',
      'I press send: Drafts wait in Gmail. It never sends anything by itself.',
      'Guesses are labelled: An address worked out from a pattern is marked as guessed.',
      'Free to run: Everything sits on free tiers.',
    ],
    stack: ['Next.js', 'Supabase', 'Gemini'],
    href: `${GITHUB}/radar`,
    image: '/work/radar.webp',
    video: '/work/radar.mp4',
  },
  {
    name: 'Night Navigator',
    what: 'Picks the route home that feels safe at night, not just the short one.',
    story:
      'My final-year project at SVNIT, built with Somu Yadav and Rudra Suthar and guided by Prof. N. B. Karnikar. The first phase recommended routes with safety in mind. The second plans for the points below.',
    points: [
      'Street by street: Crime information for a street, since one score for a whole city does not help you choose a turn.',
      'Live incidents: What happened tonight matters more than last year\u2019s average.',
      'Reports from people: Someone walking the street can say what the data cannot.',
    ],
    stack: ['Route scoring', 'Crime data', 'Mobile app'],
    image: '/work/night-navigator.webp',
    video: '/work/night-navigator.mp4',
  },
];

export interface Skill {
  group: string;
  items: string[];
}

/** What I work with, in the order it is learnt: each group, and each list, from the basics up. */
export const SKILLS: Skill[] = [
  { group: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'C++'] },
  { group: 'Frontend', items: ['React', 'Next.js', 'Tailwind CSS'] },
  { group: 'Backend', items: ['Node.js', 'NestJS', 'Zod', 'Razorpay', 'Event-Driven', 'Message Queues', 'Caching'] },
  { group: 'Databases', items: ['PostgreSQL', 'Supabase', 'Prisma', 'Redis'] },
  { group: 'Cloud & DevOps', items: ['Git', 'Docker', 'GitHub Actions', 'AWS', 'EC2', 'Lambda', 'Vercel', 'Turborepo', 'SonarQube Cloud'] },
  { group: 'AI', items: ['LLMs', 'AI Agents', 'Claude', 'Google Gemini'] },
];

/** Whole years since `birthday`, as of `now`. */
export function ageOn(birthday: string, now: Date) {
  const [y, m, d] = birthday.split('-').map(Number);
  const had = now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
  return now.getFullYear() - y - (had ? 0 : 1);
}

export interface Stop {
  /** the year, or what I was there */
  when: string;
  title: string;
  text: string;
  /** a picture, GIF or silent clip that follows the mouse over it */
  media?: string;
}

/** What I have done so far, oldest first; the line in the Experience section runs through them all. */
export const EXPERIENCE: Stop[] = [
  { when: '2023', title: 'NIT Surat', text: 'Started a B.Tech in Electronics and Communication Engineering.' },
  {
    when: 'May to July 2025',
    title: 'SDE intern at Qwykli',
    text: 'A role-based REST API with Redis caching, Razorpay payments, and Docker releases to EC2.',
  },
  {
    when: 'May to July 2026',
    title: 'AI engineer intern at CareerPassport.ai',
    text: 'On the founding team. Moved the LLM pipeline to the background, so recruiters waited under 40 seconds and not 60.',
  },
  {
    when: 'November 2026',
    title: 'Won a track at Toggle Wars',
    text: 'Agent Skills track, with Prove It, built over four days.',
    media: '/work/prove-it.mp4',
  },
  {
    when: 'December 2026',
    title: 'Two hackathons in one week',
    text: 'Basera for Winter Hacks, then Alibi for Night Shift.',
    media: '/work/alibi.mp4',
  },
  {
    when: 'Next',
    title: 'Your team',
    text: 'Open to SDE, backend and AI roles from January 2027.',
  },
];

export interface Reel {
  /** https://www.instagram.com/reel/.../ or https://www.youtube.com/watch?v=... */
  href: string;
  title: string;
  text: string;
  /** a few silent seconds of it, shown on hover */
  preview?: string;
  /** the whole of it: then it plays from here, and not in Instagram's player */
  video?: string;
}

/** My demos. The starting point, like PROJECTS. */
export const REELS: Reel[] = [
  { href: 'https://www.youtube.com/watch?v=4bWCG9naQ58', title: 'Prove It', text: 'An experiment, a rollout and a cleanup from one prompt' },
  { href: 'https://www.youtube.com/watch?v=khAP7YmopK0', title: 'Alibi', text: 'An overnight crew, killed mid-edit and back in seconds' },
  { href: 'https://www.youtube.com/watch?v=552Sc9WH4uc', title: 'Basera', text: 'One line of Hinglish, one bed held for the night' },
];

export interface Social {
  /** any brand: its logo is looked up by this name (icons.ts) */
  name: string;
  handle: string;
  href: string;
}

/** What the admin page can change. */
export interface Content {
  words: Words;
  projects: Project[];
  skills: Skill[];
  experience: Stop[];
  reels: Reel[];
  socials: Social[];
}

/** Where to find me. The starting point, like PROJECTS. */
export const SOCIALS: Social[] = [
  { name: 'GitHub', handle: '@vasusadariya', href: GITHUB },
  { name: 'LinkedIn', handle: '/in/vasusadariya', href: 'https://www.linkedin.com/in/vasusadariya' },
];
