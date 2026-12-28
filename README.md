# Vasu Sadariya, portfolio

Design and original code by [Bhavya Dhanwani](https://github.com/Bhavya-Dhanwani/portfolio), used with his permission. Content, project films, demo player, skills shading and logo are this site's own.

Next.js 16, React 19, Three.js.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Replace the placeholder pictures

These five still show Bhavya. Put yours in under the same names. `npm run build` refuses to run until all five are replaced, so his face can't go online under your name.

| File | What goes there |
| --- | --- |
| `public/me/portrait-wide.webp` | First screen: chest up, background removed, 851 x 887, head near the middle |
| `public/me/about.webp` | About: full body, background removed, 460 x 1366 |
| `public/me/about-ink.webp` | The same photo as a line drawing, same size |
| `public/me/sketch.webp` | Footer: a full-body ink drawing, 518 x 1432 |
| `public/me/me.glb` | The falling 3D figure |

If you don't want the line drawing, set `ink: ''` in `content.ts` and delete `about-ink.webp`.

## Change the words

Everything is in `src/features/home/content.ts`.

## Project films

`films/film.html` draws them and `films/render.py` saves them to `public/work`.

## The admin page (optional)

`/admin` edits the site in the browser. It needs the MongoDB, ImageKit and password settings in `.env.example`. Without them the site simply shows what `content.ts` says.

## Licenses

Archivo: SIL Open Font License. Brand icons: Simple Icons (CC0). Outline icons: Tabler (MIT).
