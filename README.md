# Aakash Shahani — Portfolio

[![ci](https://github.com/aakashshahani/aakashshahani.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/aakashshahani/aakashshahani.github.io/actions/workflows/ci.yml)

My portfolio, live at [aakashshahani.github.io](https://aakashshahani.github.io): a 3D night Earth with
my route from Hong Kong to Tampa on the globe and each project in orbit around it. Every project also has
its own page, with a live demo where one exists.

Built with **React, Vite, TypeScript, Tailwind CSS and Three.js** (through React Three Fiber).

## Structure

- `src/world/`: the globe, the journey and the project shapes
- `src/views/`: the home view and the project pages
- `src/live/`: the live tiles on the project pages

All content lives in a single file: [`src/data/content.ts`](src/data/content.ts).
Edit it once and the whole site updates.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
```

## Build & preview

```bash
npm run build      # type-checks then builds to dist/
npm run preview
```

## Deploy

A push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/pages.yml`).
`scripts/spa-routes.mjs` writes a real file for each route, because Pages has no rewrites.

## The project sites

Eight of the projects have a static site on Vercel. `ops/sites.json` lists them, and one command
releases any of them from a computer that has its repo next to this one:

```bash
node ops/release.mjs tickforge --dry-run   # check and build only
node ops/release.mjs tickforge             # and deploy, then check the live site
```

It stops unless the commit is pushed and its CI is green, the pages are there, and every large data
file kept out of Git matches the list in its repo. To undo a release, run `npx vercel rollback` in a
folder linked to that project, or use Instant Rollback in the dashboard.

`ops/check.mjs` runs every day in `.github/workflows/sites.yml`. It fails, which emails the owner, when
a site is down, is missing files or headers, or has been behind its repo for more than two days. It
also checks that ScholarLens' database answers and that every project link works.

## Resume

[`public/resumes/Aakash_Shahani_Resume.pdf`](public/resumes). Replace the file under the same name to update it.

## Assets

- `public/og.jpg` is the social share image, a picture taken from the site itself.
- `npm run gen:og` draws the earlier text-only card (`public/og.png`).
- `node scripts/gen-icons.mjs` — re-renders app icons from `public/favicon.svg`.

## Accessibility & performance

- WebP screenshots, self-contained assets, semantic HTML + Open Graph tags.

---

The code is under the MIT licence. The writing, resume and personal images are © Aakash Shahani.
