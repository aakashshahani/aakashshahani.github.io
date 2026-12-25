# Aakash Shahani: portfolio

[![ci](https://github.com/aakashshahani/aakashshahani.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/aakashshahani/aakashshahani.github.io/actions/workflows/ci.yml)

My portfolio, live at [aakashshahani.github.io](https://aakashshahani.github.io): a night out in Hong
Kong that runs in the browser. You walk from the harbour into the real waterfront, where the projects play on
the walls and each has something to do: send a wave through the streets, sit down at a poker table, or drive a taxi
whose passengers ask to be taken to a project. See all six walls and there are fireworks. Take the
helicopter from the hotel's roof across the harbour, where every project has its name on a building. Or go down into
the subway and take the train from project to project. The street, the night market, the tea café, the
ferry, the races, the Peak, the basketball court and the Big Buddha are all there to walk around.

![The harbour at night, with the skyline of Hong Kong Island](public/og.jpg)

- **The projects** are lit up on the skyline across the water: press a name for what it is, its site and its code, or
  to be taken to its wall. "See the projects" has them all on one page.
- **In a hurry?** [The tour](https://aakashshahani.github.io/#tour) takes about 35 seconds once the city has loaded,
  and "Resume and contact" is on every screen.
- **The wave:** highwater's equations, worked out on your graphics card over the measured streets
  (`src/station/city/swe.ts`). The depth of the harbour is assumed, so it is a demonstration and not a forecast.
- **The card table:** "Take a seat" loads Python in the page (about 6 MB) and deals you in against PokerSim's own
  engine and bots, for play chips. `scripts/poker-engine.py` packs that engine from the PokerSim repository.
- **The trading floor:** 60 seconds against tickforge's engine. The link at the end lets somebody else try to beat you.
- **Clips:** "Save a clip" records up to 15 seconds of what you see. Nothing is uploaded.
- **Keys:** W A S D or the arrows to walk, drive or fly (Space climbs, Shift comes down), drag to look around (all the way round him, if you like), Esc for the map.
- **Weather:** in the city, "Wait for night" and then "Let it rain".
- **Lights:** at night the fronts by the water carry pictures in bulbs, for Christmas in December and of the city otherwise.
- **Postcards:** "Take a photo" on the ferry, at the Peak and at the Buddha makes one to keep.

Built with **React, Vite, TypeScript, Tailwind CSS and Three.js**. The earlier version, a globe, is still at
[`/globe`](https://aakashshahani.github.io/globe).

## Structure

- `src/station/`: the city. `StationHome.tsx` decides where you are, `engine.ts` draws it, and each place has
  its own file (`night.ts`, `market.ts`, `peak.ts` and so on). `tour.ts` is the list of the tour's shots.
- `station/`: the scripts that make the files the city is built from
- `src/world/`: the globe
- `src/views/`: the project pages
- `src/live/`: the live tiles on the project pages

### How it is made

- The station is modelled and its light worked out ahead of time in Blender (`station/hall.py`,
  `station/bay.py`, `station/light.py`), so the page only has to show it.
- Everything outside the station is built by the page itself from code: buildings, signs, trams, boats,
  weather, fireworks. The surface textures come from `station/textures.py`.
- The harbour front you can walk and drive around is the real one, and so are the harbour the ferry crosses and the city below the Peak. All of it is made from the 3D Visualisation Map of
  the Lands Department, Government of the Hong Kong Special Administrative Region, downloaded from the
  [CSDI Portal](https://portal.csdi.gov.hk). The Government of the Hong Kong SAR owns the intellectual property
  rights in that data. `station/city/` holds the scripts that repack it for the browser; the shops, railings,
  lights, trees, traffic, the crowd, the light show and the helicopter are added by this site, and the lit streets
  on the far shore are invented where the map has none.
- The people are [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars (MIT licence),
  reworked in `station/people.py`.
- The voices are made offline with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) and canto-tts (both
  Apache 2.0) by `station/voices.py`. Every other sound is made by the browser as you hear it (`src/station/sound.ts`).

Project and job details live in [`src/data/content.ts`](src/data/content.ts).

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

- Places are built only when they are needed, and the picture gets simpler by itself when a computer struggles.
- With reduced motion switched on, the camera cuts instead of flying.
- "Resume and contact" also opens every project as a plain list, for a phone or a screen reader.

---

The code is under the MIT licence. The writing, resume and personal images are © Aakash Shahani.
