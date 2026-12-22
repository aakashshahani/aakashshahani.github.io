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

## Resume

[`public/resumes/Aakash_Shahani_Resume.pdf`](public/resumes). Replace the file under the same name to update it.

## Assets

- `npm run gen:og` — regenerates the social share image (`public/og.png`).
- `node scripts/gen-icons.mjs` — re-renders app icons from `public/favicon.svg`.

## Accessibility & performance

- WebP screenshots, self-contained assets, semantic HTML + Open Graph tags.

---

The code is under the MIT licence. The writing, resume and personal images are © Aakash Shahani.
