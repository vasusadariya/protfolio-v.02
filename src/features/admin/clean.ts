import { WORDS, slugOf, type Content, type Words } from '../home/content.ts'; // the ending lets node run the test

const text = (v: unknown, what: string, max = 200) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s) throw new Error(`${what} is empty`);
  if (s.length > max) throw new Error(`${what} is too long (${max} letters at most)`);
  return s;
};

/** Web links only: a "javascript:" one would run on the visitor's page. */
const link = (v: unknown, what: string) => {
  const s = text(v, what, 500);
  if (!/^https?:$/.test(URL.parse(s)?.protocol ?? '')) throw new Error(`${what} must start with https://`);
  return s;
};

/** Ours in /public, or an uploaded one. */
const file = (v: unknown, what: string) => {
  const s = text(v, what, 500);
  return /^\/(?!\/)/.test(s) ? s : link(s, what);
};

/** However the reel's address was copied, the plain one its player needs. */
const reel = (v: unknown, what: string) => {
  const u = URL.parse(text(v, what, 500));
  const tube = /^(www\.|m\.)?youtube\.com$/.test(u?.hostname ?? '') ? (u!.searchParams.get('v') ?? u!.pathname.match(/^\/shorts\/([\w-]+)/)?.[1]) : u?.hostname === 'youtu.be' ? u.pathname.slice(1) : null;
  if (tube && /^[\w-]{11}$/.test(tube)) return `https://www.youtube.com/watch?v=${tube}`;
  const code = /^(www\.)?instagram\.com$/.test(u?.hostname ?? '') && u!.pathname.match(/\/(?:reels?|p)\/([\w-]+)/)?.[1];
  if (!code) throw new Error(`${what} must be a YouTube video or an Instagram reel`);
  return `https://www.instagram.com/reel/${code}/`;
};

const PICTURES = ['portrait', 'photo', 'ink'];
const OPTIONAL = ['ink', 'birthday'];

/** Every line of WORDS, and nothing else. */
function words(v: unknown): Words {
  const given = (v ?? {}) as Record<string, unknown>;
  const out = Object.keys(WORDS).map((id) => {
    if (OPTIONAL.includes(id) && !given[id]) return [id, ''];
    return [id, PICTURES.includes(id) ? file(given[id], `Picture "${id}"`) : text(given[id], `Text "${id}"`, 300)];
  });
  const all = Object.fromEntries(out) as Words;
  if (all.birthday && !/^\d{4}-\d\d-\d\d$/.test(all.birthday)) throw new Error('The birthday is not a date');
  return all;
}

/** A list of so many to so many, each with a name of its own (the page tells them apart by it). */
const list = (v: unknown, what: string, min: number, max: number, id: string) => {
  if (!Array.isArray(v)) throw new Error('Nothing to save');
  if (v.length < min) throw new Error(`Keep at least one of the ${what}`);
  if (v.length > max) throw new Error(`${max} ${what} at most`);
  const ids = v.map((x) => x?.[id]);
  const twice = ids.find((x, i) => x && ids.indexOf(x) !== i);
  if (twice) throw new Error(`Two ${what} are called ${twice}`);
  return v;
};

/** What came from the browser, checked and cut down to the fields we keep. Throws with a message for the admin page. */
export function clean(input: unknown): Content {
  const given = (input ?? {}) as Record<string, unknown>;
  const projects = list(given.projects, 'projects', 1, 30, 'key');
  const reels = list(given.reels, 'reels', 0, 6, 'href');

  const seen = new Set<string>();
  return {
    words: words(given.words),
    projects: projects.map((p, i) => {
      const name = text(p?.name, `Name of project ${i + 1}`, 60);
      const slug = slugOf(name);
      if (!slug) throw new Error(`${name} needs a letter or a number, for its page's address`);
      if (seen.has(slug)) throw new Error(`Two projects are called ${name}`);
      seen.add(slug);
      const stack: unknown[] = Array.isArray(p.stack) ? p.stack.slice(0, 12) : [];
      const points: unknown[] = Array.isArray(p.points) ? p.points.slice(0, 10) : [];
      return {
        name,
        what: text(p.what, `Description of ${name}`),
        ...(p.story ? { story: text(p.story, `Story of ${name}`, 1200) } : {}),
        ...(points.length ? { points: points.map((s) => text(s, `Points of ${name}`, 300)) } : {}),
        stack: stack.map((s) => text(s, `Stack of ${name}`, 40)),
        ...(p.href ? { href: link(p.href, `GitHub link of ${name}`) } : {}),
        ...(p.live ? { live: link(p.live, `Live link of ${name}`) } : {}),
        image: file(p.image, `Picture of ${name}`),
        ...(p.video ? { video: file(p.video, `Video of ${name}`) } : {}),
      };
    }),
    reels: reels.map((r, i) => {
      const title = text(r?.title, `Title of reel ${i + 1}`, 60);
      return {
        href: reel(r.href, `Link of ${title}`),
        title,
        text: text(r.text, `Line about ${title}`),
        ...(r.preview ? { preview: file(r.preview, `Preview of ${title}`) } : {}),
        ...(r.video ? { video: file(r.video, `Video of ${title}`) } : {}),
      };
    }),
    skills: list(given.skills, 'skill groups', 1, 12, 'group').map((g, i) => {
      const group = text(g?.group, `Name of skill group ${i + 1}`, 40);
      const items = [...new Set(Array.isArray(g.items) ? g.items : [])].slice(0, 30);
      if (!items.length) throw new Error(`${group} has no skills in it`);
      return { group, items: items.map((s) => text(s, `Skills of ${group}`, 40)) };
    }),
    experience: list(given.experience, 'stops', 1, 12, 'title').map((s, i) => {
      const title = text(s?.title, `Title of stop ${i + 1}`, 80);
      return {
        when: text(s.when, `When of ${title}`, 40),
        title,
        text: text(s.text, `Line about ${title}`),
        ...(s.media ? { media: file(s.media, `Hover picture of ${title}`) } : {}),
      };
    }),
    socials: list(given.socials, 'links', 1, 8, 'name').map((s, i) => {
      const name = text(s?.name, `Name of link ${i + 1}`, 30);
      return { name, handle: text(s.handle, `${name} handle`, 60), href: link(s.href, `${name} link`) };
    }),
  };
}
