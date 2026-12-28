'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useTransition, ViewTransition, type ChangeEvent, type CSSProperties, type Dispatch, type SetStateAction } from 'react';
import type { Content, Words } from '../../../home/content';
import { isVideo } from '../../../home/ui/jsx/Follow';
import { logout, save, upload, videoFrom } from '../../actions';
import { clip } from '../../clip';
import { film, fit, media, shrink } from '../../shrink';
import styles from '../css/Admin.module.css';

/** A project as it is typed: lists as plain text, and a key that outlives a rename or a move. */
type Row = Record<(typeof FIELDS)[number]['id'] | 'image', string> & { key: number };

const FIELDS = [
  { id: 'name', label: 'Name', hint: 'Sasta Docker' },
  { id: 'what', label: 'One line about it', hint: 'Docker, rebuilt in Rust.' },
  { id: 'story', label: 'Story, for its own page (optional)', hint: 'Why I built it and what it does.', lines: 3 },
  { id: 'points', label: 'Points, one per line (optional)', hint: 'No daemon: Nothing sits in the background.', lines: 6 },
  { id: 'stack', label: 'Stack, with commas', hint: 'Rust, Redis' },
  { id: 'href', label: 'GitHub link (optional)', hint: 'https://github.com/...' },
  { id: 'live', label: 'Live link (optional)', hint: 'https://...' },
  { id: 'video', label: 'Silent film behind its page: a link, or use the button (optional)', hint: 'https://... .mp4' },
] as const;

const REEL_FIELDS = [
  { id: 'href', label: 'YouTube or Instagram link', hint: 'https://www.youtube.com/watch?v=...' },
  { id: 'title', label: 'Title', hint: 'Elevators' },
  { id: 'text', label: 'One line about it', hint: 'SCAN, state machines, dispatching' },
] as const;
type ReelRow = Record<(typeof REEL_FIELDS)[number]['id'] | 'preview' | 'video', string> & { key: number };

/** Every line of text, by where it is. `lines`: more than one line of typing; `kind`: not plain text. */
const TEXTS: { title: string; fields: { id: keyof Words; label: string; lines?: number; kind?: 'date' }[] }[] = [
  {
    title: 'Name and first screen',
    fields: [
      { id: 'first', label: 'First name' },
      { id: 'last', label: 'Last name' },
      { id: 'role', label: 'Role, by the logo' },
      { id: 'tagline', label: 'Headline, also at the very end' },
      { id: 'ribbon', label: 'Words on the black ribbon' },
      { id: 'badge', label: 'Words round the badge (about 45 letters fit)' },
      { id: 'search', label: 'Line under my name on Google' },
    ],
  },
  {
    title: 'About me',
    fields: [
      { id: 'left', label: 'Headline, left half' },
      { id: 'right', label: 'Headline, right half' },
      { id: 'born', label: 'First line ({age} becomes my age)', lines: 2 },
      { id: 'dreams', label: 'Second line', lines: 2 },
      { id: 'birthday', label: 'Birthday (optional, only for {age})', kind: 'date' },
    ],
  },
  {
    title: 'Other headlines',
    fields: [
      { id: 'work', label: 'Over the projects' },
      { id: 'skills', label: 'Over the skills' },
      { id: 'story', label: 'Over the experience' },
      { id: 'contact', label: 'Over the links' },
      { id: 'creator', label: 'Over the reels, a line each', lines: 3 },
      { id: 'creating', label: 'Under that, about the reels', lines: 2 },
      { id: 'thanks', label: 'At the end of the page', lines: 2 },
    ],
  },
];
const PICTURES = [
  { id: 'portrait', label: 'First screen: cut out, see-through background' },
  { id: 'photo', label: 'About me: standing, cut out, tall' },
  { id: 'ink', label: 'The same photo as a drawing, seen under the mouse (optional)' },
] as const;

/** A page each, in this order. */
const PAGES = [
  { id: 'texts', name: 'Texts' },
  { id: 'pictures', name: 'Pictures', about: 'The ones of me.' },
  { id: 'projects', name: 'Projects', about: 'In this order on the site. Open one to edit it.' },
  { id: 'skills', name: 'Skills', about: 'With commas between them. A technology\u2019s logo is found by its name.' },
  { id: 'experience', name: 'Experience', about: 'Each can have a picture, GIF or short video that follows the mouse over it. It is cut to 4:3.' },
  {
    id: 'reels',
    name: 'Reels',
    about:
      'A YouTube link just plays. For Instagram, paste a link and its video is fetched and played from this site. On Save, videos no longer used are deleted. If one cannot be fetched, add it yourself; without one, the reel plays in Instagram\u2019s own player.',
  },
  { id: 'links', name: 'Links', about: 'The logo is found by the name: GitHub, YouTube, Discord and so on.' },
] as const;

// which way the pages blend into each other (blend.css)
const ON = ['admin-on'];
const BACK = ['admin-back'];
const WAYS = { 'admin-on': 'admin-on', 'admin-back': 'admin-back', default: 'none' };
/** What has the same name on two pages flies from its place on one to its place on the other. Not in the CSS module: that renames them. */
const flies = (name: string): CSSProperties => ({ viewTransitionName: name, viewTransitionClass: 'admin-flies' });

type StopRow = { when: string; title: string; text: string; media: string; key: number };
const STOP_FIELDS = [
  { id: 'when', label: 'When, or what I was', hint: '25+ hackathons' },
  { id: 'title', label: 'Title', hint: '5 times hackathon winner' },
  { id: 'text', label: 'One line about it', hint: 'More than 25 entered, five of them won.' },
] as const;
type SkillRow = { group: string; items: string; key: number };
type SocialRow = { name: string; handle: string; href: string; key: number };

/** A whole reel link: its code is 11 letters. */
const codeOf = (href: string) => href.match(/instagram\.com\/.*(?:reels?|p)\/([\w-]{11})/)?.[1];

let keys = 0;

/** Everything the admin can change, a page for each part, saved in one go. */
export default function Editor({ saved }: { saved: Content }) {
  const [, at, n] = usePathname().slice(1).split('/');
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() =>
    saved.projects.map((p) => ({
      ...p,
      story: p.story ?? '',
      points: p.points?.join('\n') ?? '',
      stack: p.stack.join(', '),
      href: p.href ?? '',
      live: p.live ?? '',
      video: p.video ?? '',
      key: keys++,
    })),
  );
  const [reels, setReels] = useState<ReelRow[]>(() => saved.reels.map((r) => ({ ...r, preview: r.preview ?? '', video: r.video ?? '', key: keys++ })));
  const [words, setWords] = useState(saved.words);
  const [skills, setSkills] = useState<SkillRow[]>(() => saved.skills.map((g) => ({ group: g.group, items: g.items.join(', '), key: keys++ })));
  const [stops, setStops] = useState<StopRow[]>(() => saved.experience.map((s) => ({ ...s, media: s.media ?? '', key: keys++ })));
  const [socials, setSocials] = useState<SocialRow[]>(() => saved.socials.map((s) => ({ ...s, key: keys++ })));
  const [dirty, setDirty] = useState(false);
  const [note, setNote] = useState({ text: '', bad: false });
  const [sending, setSending] = useState(-1); // the card whose file is on its way
  const busy = sending !== -1;
  const [saving, start] = useTransition();

  // closing the tab with unsaved changes asks first
  useEffect(() => {
    if (!dirty) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', ask);
    return () => removeEventListener('beforeunload', ask);
  }, [dirty]);

  // on a phone the tabs run off the side: the open one comes into view
  useEffect(() => {
    document.querySelector('nav [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [at]);

  const touched = () => {
    setDirty(true);
    setNote({ text: '', bad: false });
  };
  /** What can be done to a list of cards. */
  const edit = <T extends { key: number }>(set: Dispatch<SetStateAction<T[]>>) => ({
    change(key: number, patch: Partial<T>) {
      set((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
      touched();
    },
    move(i: number, by: number) {
      set((all) => {
        const next = [...all];
        [next[i], next[i + by]] = [next[i + by], next[i]];
        return next;
      });
      touched();
    },
    remove(key: number, name: string) {
      if (!confirm(`Remove ${name}? It leaves the site when you save.`)) return;
      set((all) => all.filter((x) => x.key !== key));
      touched();
    },
    add(row: Omit<T, 'key'>) {
      set((all) => [...all, { ...row, key: keys++ } as T]);
      touched();
    },
  });
  const project = edit(setRows);
  const reel = edit(setReels);
  const skill = edit(setSkills);
  const stop = edit(setStops);
  const social = edit(setSocials);
  const write = (patch: Partial<Words>) => {
    setWords((all) => ({ ...all, ...patch }));
    touched();
  };

  /** Sends the picked file, made small by `make`, and hands back where it landed. */
  const send = async (key: number, e: ChangeEvent<HTMLInputElement>, make: (f: File) => Promise<Blob>, then: (url: string) => void) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so the same file can be picked again
    if (!file) return;
    setSending(key);
    try {
      const form = new FormData();
      form.set('file', await make(file), 'file');
      const { url, error } = await upload(form);
      if (url) then(url);
      else setNote({ text: error ?? 'The upload failed', bad: true });
    } catch (e) {
      setNote({ text: (e instanceof Error && e.message) || 'That file could not be uploaded', bad: true });
    }
    setSending(-1);
  };

  /** The video, from the link alone. */
  const make = async (key: number, href: string) => {
    setSending(key);
    const { url, error } = await videoFrom(href).catch(() => ({ url: '', error: 'Could not reach the server' }));
    if (url) reel.change(key, { video: url });
    else setNote({ text: error ?? 'The video was not fetched', bad: true });
    setSending(-1);
  };
  /** A new link makes the old video wrong, so it fetches its own. */
  const relink = (r: ReelRow, href: string) => {
    const fresh = codeOf(href) !== codeOf(r.href);
    reel.change(r.key, fresh ? { href, preview: '', video: '' } : { href });
    if (fresh && codeOf(href)) make(r.key, href);
  };

  const submit = () =>
    start(async () => {
      const list = (s: string, by: string) => s.split(by).map((x) => x.trim()).filter(Boolean);
      const projects = rows.map((r) => ({ ...r, stack: list(r.stack, ','), points: list(r.points, '\n') }));
      const error = await save({
        words,
        projects,
        skills: skills.map((g) => ({ ...g, items: list(g.items, ',') })),
        experience: stops,
        reels,
        socials,
      }).catch(() => 'Could not reach the server');
      setNote(error ? { text: error, bad: true } : { text: 'Saved. The site is updated.', bad: false });
      if (!error) setDirty(false);
    });

  const tools = (list: Pick<typeof project, 'move' | 'remove'>, all: { key: number }[], i: number, name: string) => (
    <div className={styles.tools}>
      <button type="button" disabled={i === 0} onClick={() => list.move(i, -1)} aria-label={`Move ${name} up`}>
        ↑
      </button>
      <button type="button" disabled={i === all.length - 1} onClick={() => list.move(i, 1)} aria-label={`Move ${name} down`}>
        ↓
      </button>
      <button type="button" onClick={() => list.remove(all[i].key, name)} aria-label={`Remove ${name}`}>
        Remove
      </button>
    </div>
  );

  const page = PAGES.find((p) => p.id === at);
  const r = at === 'projects' ? rows[Number(n) - 1] : undefined; // the project that is open
  /** What each page holds, for the first one. */
  const inside: Record<(typeof PAGES)[number]['id'], string> = {
    texts: TEXTS.map((g) => g.title).join(', '),
    pictures: 'First screen, about me, the drawing',
    projects: rows.map((x) => x.name).join(', '),
    skills: skills.map((x) => x.group).join(', '),
    experience: stops.map((x) => x.title).join(', '),
    reels: reels.map((x) => x.title).join(', '),
    links: socials.map((x) => x.name).join(', '),
  };

  return (
    <form action={submit}>
      {/* nothing can be typed while it saves, so "saved" is always true of what is on screen */}
      <fieldset disabled={saving} className={styles.all}>
        <header className={styles.bar} style={{ viewTransitionName: 'admin-bar' }}>
          <h1>
            <Link href="/admin" transitionTypes={BACK}>
              Admin
            </Link>
          </h1>
          <p role="status" className={note.bad ? styles.error : undefined}>
            {note.text || (busy ? 'Working on a file' : dirty ? 'Not saved yet' : '')}
          </p>
          <button type="button" onClick={() => logout()}>
            Sign out
          </button>
          <button className={styles.main} disabled={!dirty || busy}>
            {saving ? 'Saving' : 'Save'}
          </button>
          {page && (
            <nav aria-label="Sections">
              {PAGES.map((p, i) => (
                <Link
                  key={p.id}
                  href={`/admin/${p.id}`}
                  aria-current={p === page ? 'page' : undefined}
                  style={p === page ? { viewTransitionName: 'admin-tab' } : undefined}
                  transitionTypes={i > PAGES.indexOf(page) ? ON : BACK}
                >
                  {p.name}
                </Link>
              ))}
            </nav>
          )}
        </header>

        <ViewTransition key={`${at}/${r ? n : ''}`} enter={WAYS} exit={WAYS} default="none">
          <div className={styles.page}>
            {page ? (
              <>
                {r && (
                  <Link href="/admin/projects" transitionTypes={BACK} className={styles.up}>
                    All projects
                  </Link>
                )}
                <h2 style={flies(r ? `admin-name-${r.key}` : `admin-${page.id}`)}>{r ? r.name || 'New project' : page.name}</h2>
                {!r && 'about' in page && <p>{page.about}</p>}
              </>
            ) : (
              <ul className={styles.index}>
                {PAGES.map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/${p.id}`} transitionTypes={ON}>
                      <b style={flies(`admin-${p.id}`)}>{p.name}</b>
                      <span>{inside[p.id]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {at === 'texts' &&
              TEXTS.map((group) => (
                <section key={group.title} className={`${styles.card} ${styles.texts}`}>
                  <h3>{group.title}</h3>
                  {group.fields.map((f) => (
                    <label key={f.id}>
                      {f.label}
                      {f.lines ? (
                        <textarea value={words[f.id]} rows={f.lines} required onChange={(e) => write({ [f.id]: e.target.value })} />
                      ) : (
                        <input type={f.kind ?? 'text'} value={words[f.id]} required onChange={(e) => write({ [f.id]: e.target.value })} />
                      )}
                    </label>
                  ))}
                </section>
              ))}

            {at === 'pictures' && (
              <ul className={`${styles.card} ${styles.me}`}>
                {PICTURES.map((p, i) => (
                  <li key={p.id}>
                    <label className={styles.picture}>
                      {p.label}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {words[p.id] && <img src={words[p.id]} alt="" />}
                      <span>{sending === -2 - i ? 'Uploading' : words[p.id] ? 'Change picture' : 'Add picture'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={busy}
                        // the drawing traces the old photo line for line, so a new photo starts without one
                        onChange={(e) => send(-2 - i, e, fit, (url) => write(p.id === 'photo' ? { photo: url, ink: '' } : { [p.id]: url }))}
                      />
                    </label>
                    {p.id === 'ink' && words.ink && (
                      <button type="button" onClick={() => write({ ink: '' })}>
                        Remove the drawing
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {at === 'projects' && !r && (
              <>
                <ol className={styles.list}>
                  {rows.map((r, i) => (
                    <li key={r.key} className={styles.line}>
                      <Link href={`/admin/projects/${i + 1}`} transitionTypes={ON}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {r.image ? <img src={r.image} alt="" style={flies(`admin-shot-${r.key}`)} /> : <i />}
                        <span>
                          <b style={flies(`admin-name-${r.key}`)}>{r.name || 'No name yet'}</b>
                          {r.what}
                        </span>
                      </Link>
                      {tools(project, rows, i, r.name || 'this project')}
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  onClick={() => {
                    project.add({ name: '', what: '', story: '', points: '', stack: '', href: '', live: '', video: '', image: '' });
                    router.push(`/admin/projects/${rows.length + 1}`, { transitionTypes: ON });
                  }}
                >
                  Add project
                </button>
              </>
            )}

            {r && (
              <div className={styles.card}>
                <div className={styles.files}>
                  <label className={styles.picture}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.image && <img src={r.image} alt={`Screenshot of ${r.name}`} style={flies(`admin-shot-${r.key}`)} />}
                    <span>{sending === r.key ? 'Uploading' : r.image ? 'Change picture' : 'Add picture'}</span>
                    <input type="file" accept="image/*" disabled={busy} onChange={(e) => send(r.key, e, shrink, (image) => project.change(r.key, { image }))} />
                  </label>
                  <label className={styles.picture}>
                    {r.video && <video className={styles.wide} src={`${r.video}#t=2`} muted loop playsInline preload="metadata" onPointerEnter={(e) => e.currentTarget.play()} onPointerLeave={(e) => e.currentTarget.pause()} />}
                    <span>{sending === r.key ? 'Uploading' : r.video ? 'Change film' : 'Add film'}</span>
                    <input type="file" accept="video/mp4,video/webm" disabled={busy} onChange={(e) => send(r.key, e, film, (video) => project.change(r.key, { video }))} />
                  </label>
                </div>
                <div className={styles.fields}>
                  {FIELDS.map((f) => (
                    <label key={f.id}>
                      {f.label}
                      {'lines' in f ? (
                        <textarea
                          value={r[f.id]}
                          placeholder={f.hint}
                          rows={f.lines}
                          onChange={(e) => project.change(r.key, { [f.id]: e.target.value })}
                        />
                      ) : (
                        <input
                          value={r[f.id]}
                          placeholder={f.hint}
                          required={!['live', 'stack', 'video'].includes(f.id)}
                          type={f.id === 'href' || f.id === 'live' ? 'url' : 'text'}
                          onChange={(e) => project.change(r.key, { [f.id]: e.target.value })}
                        />
                      )}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {at === 'skills' && (
              <>
                <ol className={styles.list}>
                  {skills.map((g, i) => (
                    <li key={g.key} className={`${styles.card} ${styles.row}`}>
                      <label>
                        Group
                        <input value={g.group} placeholder="Backend" required onChange={(e) => skill.change(g.key, { group: e.target.value })} />
                      </label>
                      <label>
                        Skills
                        <textarea value={g.items} placeholder="Node.js, Kafka" rows={2} required onChange={(e) => skill.change(g.key, { items: e.target.value })} />
                      </label>
                      {tools(skill, skills, i, g.group || 'this group')}
                    </li>
                  ))}
                </ol>
                <button type="button" disabled={skills.length >= 12} onClick={() => skill.add({ group: '', items: '' })}>
                  Add group
                </button>
              </>
            )}

            {at === 'experience' && (
              <>
                <ol className={styles.list}>
                  {stops.map((s, i) => (
                    <li key={s.key} className={`${styles.card} ${styles.stop}`}>
                      <div className={styles.files}>
                        <label className={styles.picture}>
                          {s.media &&
                            (isVideo(s.media) ? (
                              <video className={styles.four} src={s.media} muted loop autoPlay playsInline />
                            ) : (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img className={styles.four} src={s.media} alt="" />
                            ))}
                          <span>{sending === s.key ? 'Uploading' : s.media ? 'Change' : 'Add picture, GIF or video'}</span>
                          <input type="file" accept="image/*,video/*" disabled={busy} onChange={(e) => send(s.key, e, media, (url) => stop.change(s.key, { media: url }))} />
                        </label>
                        {s.media && (
                          <button type="button" onClick={() => stop.change(s.key, { media: '' })}>
                            Show nothing
                          </button>
                        )}
                      </div>
                      <div className={styles.fields}>
                        {STOP_FIELDS.map((f) => (
                          <label key={f.id}>
                            {f.label}
                            <input value={s[f.id]} placeholder={f.hint} required onChange={(e) => stop.change(s.key, { [f.id]: e.target.value })} />
                          </label>
                        ))}
                      </div>
                      {tools(stop, stops, i, s.title || 'this stop')}
                    </li>
                  ))}
                </ol>
                <button type="button" disabled={stops.length >= 12} onClick={() => stop.add({ when: '', title: '', text: '', media: '' })}>
                  Add stop
                </button>
              </>
            )}

            {at === 'reels' && (
              <>
                <ol className={styles.list}>
                  {reels.map((r, i) => (
                    <li key={r.key} className={`${styles.card} ${styles.reel}`}>
                      <div className={styles.files}>
                        <label className={styles.picture}>
                          {(r.video || r.preview) && <video src={`${r.video || r.preview}#t=0.1`} muted playsInline preload="metadata" />}
                          <span>{sending === r.key ? 'Uploading' : r.video ? 'Change video' : 'Add whole video'}</span>
                          <input type="file" accept="video/mp4,video/webm" disabled={busy} onChange={(e) => send(r.key, e, film, (video) => reel.change(r.key, { video }))} />
                        </label>
                        {!r.video && (
                          <label className={styles.picture}>
                            <span>{sending === r.key ? 'Making the preview' : r.preview ? 'Change preview' : 'Add preview'}</span>
                            <input
                              type="file"
                              accept="video/*"
                              disabled={busy}
                              onChange={(e) => send(r.key, e, clip, (preview) => reel.change(r.key, { preview }))}
                            />
                          </label>
                        )}
                      </div>
                      <div className={styles.fields}>
                        {REEL_FIELDS.map((f) => (
                          <label key={f.id}>
                            {f.label}
                            <input
                              value={r[f.id]}
                              placeholder={f.hint}
                              required
                              type={f.id === 'href' ? 'url' : 'text'}
                              readOnly={f.id === 'href' && busy}
                              onChange={(e) => (f.id === 'href' ? relink(r, e.target.value) : reel.change(r.key, { [f.id]: e.target.value }))}
                            />
                          </label>
                        ))}
                        {codeOf(r.href) && (
                          <button type="button" disabled={busy} onClick={() => make(r.key, r.href)}>
                            {sending === r.key ? 'Fetching the video' : r.video ? 'Check and fetch again' : 'Fetch the video from the link'}
                          </button>
                        )}
                        <label>
                          Whole video: a link, or use the button (optional)
                          <input value={r.video} placeholder="https://..." onChange={(e) => reel.change(r.key, { video: e.target.value })} />
                        </label>
                      </div>
                      {tools(reel, reels, i, r.title || 'this reel')}
                    </li>
                  ))}
                </ol>
                <button type="button" disabled={reels.length >= 6} onClick={() => reel.add({ href: '', title: '', text: '', preview: '', video: '' })}>
                  Add reel
                </button>
              </>
            )}

            {at === 'links' && (
              <>
                <ol className={styles.list}>
                  {socials.map((s, i) => (
                    <li key={s.key} className={`${styles.card} ${styles.row} ${styles.social}`}>
                      <label>
                        Name
                        <input value={s.name} placeholder="YouTube" required onChange={(e) => social.change(s.key, { name: e.target.value })} />
                      </label>
                      <label>
                        Handle
                        <input value={s.handle} placeholder="@me" required onChange={(e) => social.change(s.key, { handle: e.target.value })} />
                      </label>
                      <label>
                        Link
                        <input type="url" value={s.href} placeholder="https://..." required onChange={(e) => social.change(s.key, { href: e.target.value })} />
                      </label>
                      {tools(social, socials, i, s.name || 'this link')}
                    </li>
                  ))}
                </ol>
                <button type="button" disabled={socials.length >= 8} onClick={() => social.add({ name: '', handle: '', href: '' })}>
                  Add link
                </button>
              </>
            )}
          </div>
        </ViewTransition>
      </fieldset>
    </form>
  );
}
