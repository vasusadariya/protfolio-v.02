# vasu — portfolio

A portfolio that grows as a tree, screen-printed in silver ink on dark paper.
Every branch is a section, every leaf a page; pages scroll down past the grass
into soil, roots and taped halftone prints.

**Stack:** Next.js 16 (App Router, TypeScript, Turbopack) · React 19 · raw WebGL 1
(custom GLSL print shader, no 3D library) · Canvas 2D for the ink maps · Web Audio
API for the generative player · self-hosted Libre Franklin via `@fontsource` ·
ESLint + Prettier · Spotify iFrame API for the music pill.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static-generates every page of the tree
npm start
```

Deploy: push to GitHub and import the repo on Vercel (zero config), then point
`vasusadariya.dev` at it.

## Edit content

Everything lives in **`content/site.ts`**. The tree has 4 branches, like natochi.cv:

```
vasu
├── me            one page: short lines + a pile of taped photos (PHOTOS)
├── work          careerpassport.ai · qwykli · jobradar · flagsmith-prove-it ·
│                 night navigator · wins · small builds
├── log           dated entries, newest first (dec 17, dec 12, dec 8, nov 29, nov)
└── work with me  github · linkedin · email · resume
```

Page blocks (`body: [...]`):

| block | what it is |
| --- | --- |
| `'text'` | a paragraph. `[[words]]` = hand-drawn underline, `{text\|https://…}` = link, `{text\|/work/jobradar}` = link to another limb |
| `{ loud: 'WE WON.' }` | a loud first line, like natochi's diary posts |
| `{ ul: ['…', '…'] }` | `·` bullets |
| `{ img: { src: '/photos/x.jpg', w: 16, h: 10, note: '…' } }` | a photo between paragraphs: silver print, real colour on hover (skipped while `src` is empty) |

Photos: put files in `public/photos/` and point `src` at them (`'/photos/hackops.jpg'`).
On "me" they form the pile beside the text: hover lifts one out, straightens it and shows
it in colour with its note. On phones they stack below the text, and a tap shows the colour.

To-dos you can fill any time: `SITE.email`, `SITE.resume`, the qwykli lines, real photos.

Each node's `slug` becomes its URL: `/`, `/work`, `/work/jobradar`, `/log/2026-11-29`, …
Unknown paths return a real 404.

## Visitor counter ("hi, visitor #n.")

`app/api/visits/route.ts` counts one visit per browser session in Upstash Redis (free tier).
Create a database at upstash.com (or Vercel → Storage → Marketplace → Upstash), then add
to Vercel → Project → Settings → Environment Variables:

```
UPSTASH_REDIS_REST_URL=…
UPSTASH_REDIS_REST_TOKEN=…
```

(The Vercel Marketplace integration names them `KV_REST_API_URL` / `KV_REST_API_TOKEN`;
both work.) Redeploy. Without them the line just reads "hi, visitor."

## How the graphics and flow work

There is **one world**: a single tree that is never replaced, and a camera
(pan + zoom) that travels over it.

- **First load:** the trunk grows up out of the grass, leaf pads appear bottom-up,
  then the labels type in.
- **Click a section with items** (projects, work, wins, log, work with me): the
  text un-types, the camera glides to that twig, and a long branch grows out of
  it in the twig's direction (up-right for right-side twigs, up-left for left ones).
  Each item's leaf pad pops in as the branch passes and its label types in.
- **Click a page** (me, or any item): the camera settles on the twig or leaf, a
  sprig grows toward the text, and the text types in. Scroll down past the grass
  into the soil, roots and photo prints.
- **Back** (↩ pill, Esc or Backspace) plays it in reverse: text un-types, the
  branch retracts into its twig, and the camera returns.

How it is drawn:

```
content/site.ts ─► lib/engine/world.ts   geometry: the tree, each section's branch,
                                          each page's sprig, and the camera per view
                   lib/engine/ink.ts      draws invisible ink maps; every stroke is
                                          stamped with the time it appears (blue channel)
                   lib/engine/views.ts    invisible DOM per view (clickable, selectable)
                   lib/engine/print-dom.ts redraws every character of that DOM into a
                                          text map, stamped in typing order
                          │
                          ▼
                   lib/engine/renderer.ts 4 texture slots: base tree · depth-1 growth ·
                   lib/engine/shader.ts   depth-2 growth · text. The GLSL "printer"
                                          reveals ink as each slot's progress passes
                                          its time, then prints it: ragged warped
                                          edges, leaf lace, halftone photos, pores, grain
                   lib/engine/index.ts    runs the transitions (exit → travel → grow
                                          → type) and cancels them if you click again
```

- Growing, retracting, typing and un-typing are all the same thing: animating
  one progress value per slot.
- `components/Shell.tsx` sits in the root layout, so the canvas, engine and music
  survive navigation. It reads the URL and calls `engine.go(node)`.
- Trees are seeded per visit; double-click the sky on the home view to regrow.
- Without WebGL the site falls back to plain readable text.

## Music (Spotify)

`TRACKS` in `content/site.ts` takes Spotify links (track, album or playlist; a
share link or an embed URL both work). The pill drives Spotify's official embed,
kept invisible, so there are no API keys and no login flow. Visitors hear the
30-second preview, or the full song if they're logged in to Spotify in that
browser. ↗ opens the song in Spotify, and the next track plays when one ends.

## Project layout

```
app/
  layout.tsx            fonts, metadata, persistent <Shell/>
  [[...slug]]/page.tsx  static params + per-page metadata for every tree node
  not-found.tsx         404
  globals.css           palette, world layer, pills, player
  icon.svg              favicon
components/
  Shell.tsx             canvas + world layer + routing glue
  Player.tsx            music pill (synth + audio tracks)
  Chrome.tsx            frame, grain, back button
content/site.ts         all your content
lib/
  tree.ts               types + path index
  engine/               index.ts (transitions) · world.ts · views.ts · ink.ts
                        print-dom.ts · renderer.ts · shader.ts · rng.ts
  audio/spotify.ts      Spotify embed controller for the pill
  audio/synth.ts        generative Web Audio loop (optional track type)
public/photos, public/music
```

Palette: paper `#2a282c`, ink `#b8bbc3` (in `globals.css` and `lib/engine/renderer.ts`).
