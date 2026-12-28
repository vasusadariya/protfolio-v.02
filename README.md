# Vasu Sadariya, portfolio

Design and original code by [Bhavya Dhanwani](https://github.com/Bhavya-Dhanwani/portfolio), used with his permission. Content, project films, demo player, skills shading and logo are this site's own.

Next.js 16, React 19, Three.js.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## The pictures

| File | What it is |
| --- | --- |
| `public/me/vasu.webp` | First screen: chest up, background removed, 1050 x 960 |
| `public/me/about.webp` | About: head to thighs, background removed, 884 x 1551 |
| `public/me/about-ink.webp` | The same photo as a line drawing, same size |
| `public/me/sketch.webp` | The footer drawing, same size |
| `public/me/me.glb` | The falling robot, built by `node scripts/robot.mjs` |

After changing `me.glb`, raise the `?v=` number in `SkillsScene.tsx` so browsers fetch the new one.

## Change the words

Everything is in `src/features/home/content.ts`.

## Project films

`films/film.html` draws them and `films/render.py` saves them to `public/work`.

## The admin page (optional)

`/admin` edits the site in the browser. It needs the MongoDB, ImageKit and password settings in `.env.example`. Without them the site simply shows what `content.ts` says.

## Licenses

Archivo: SIL Open Font License. Brand icons: Simple Icons (CC0). Outline icons: Tabler (MIT).
