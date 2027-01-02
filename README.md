# Aakash Shahani: portfolio

[![ci](https://github.com/aakashshahani/aakashshahani.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/aakashshahani/aakashshahani.github.io/actions/workflows/ci.yml)

**[The portfolio](https://aakashshahani.github.io)** · **[Hong Kong in 3D](https://aakashshahani.github.io/hk)** ·
[Resume](https://aakashshahani.github.io/resumes/Aakash_Shahani_Resume.pdf)

![The front page: my name beside a globe built from small red and white bars, on a dark red ground](public/og.jpg)

Two things are in this repo. One is the portfolio, as short pages: the front page, [work](https://aakashshahani.github.io/work)
with a page for each project, [about](https://aakashshahani.github.io/about) and
[contact](https://aakashshahani.github.io/contact). The other is a 3D Hong Kong at `/hk`: you walk from the harbour into the real waterfront, and drive, sail and fly from there.

![The harbour at night, with the skyline of Hong Kong Island](public/og-hk.jpg)

On the written pages, 40,000 small bars take the shape of each project's own data: an order book, the highest water of a
hurricane, taxi pickups by the hour. Each project page has one control that changes them.

## What you can do in Hong Kong

- **Walk** along the real waterfront and on, up Nathan Road and down any side street of the Kowloon side of the map. The ground,
  the houses, the roads and which way they go come from government data; the shops and their signs are made up.
- **Fly a helicopter** over both sides of the harbour, up to the Peak, or **drive a taxi**: pick people up, and watch the meter, which charges what a
  red taxi charges. Both can be damaged, and repaired.
- **Sit out a typhoon.** The storm signals go up from No. 1 to No. 10, the eye passes over, and the shallow water
  equations, worked out on your graphics card, bring the sea over the promenade.
- **Send a wave through the streets**, over the measured ground.
- **Check the water.** The same shader works out two dam breaks whose answers are known exactly, on your graphics
  card, and shows how far off it is and how that falls with a finer grid. Under "Here" in the city, or
  [/hk#water](https://aakashshahani.github.io/hk#water).
- **Play Chinese chess** at the table by the water, by the real rules, against an opponent with two strengths.
- **Trade for 60 seconds** on the old stock exchange floor, then send a link so somebody can try to beat you.
- **Learn some Cantonese**: hear a line people say in the street, and pick what it means.
- **Go shopping on the neon street**: change money, crack a safe, read today's paper, drink a bowl of herbal tea.
- **Take the subway** to six landmarks, and have your ticket stamped at each.
- **Ride the cable car** with a glass floor up to the Big Buddha.
- **Eat, sit down and say hello.** Buy something at the market and finish it, take a seat, press somebody to greet them.
- **See how it is drawn**: every triangle of the map in its own colour, with the frame rate, the draw calls and the height of
  any roof you press (`/hk#inside`).
- **Write in the sky**: 8,000 drones fly your message over the harbour, and a link sends it to a friend.
- **Visit** the neon street, night market, tea café, ferry, races, the Peak, a basketball court and the Big Buddha.
- **Save** a clip of up to 15 seconds, or a postcard. Nothing is uploaded.

The line along the bottom goes to every place, and lists what there is to do where you are.

The mouse is enough. Click where he should go, twice to run, or hold the button to keep walking; drag to look around.
In the taxi and the helicopter, the pointer steers. The arrow keys do the same everywhere. Also: E for the main button, H for the
taxi's horn, 1 to 3 to wave, clap and point, Esc for the map. In the city, "Wait for night", then "Let it rain", then "Wait for the sun". At night the fronts by the water carry
pictures in lights.

## Run it

Needs Node 22.

```bash
npm install
npm run dev       # http://localhost:5173
npm test
npm run lint
npm run build     # type check, then build into dist/
npm run preview
```

## How it is built

React, Vite, TypeScript, Tailwind CSS, and three.js for the city. There is no server: the site is static files.

```mermaid
flowchart LR
  subgraph made["Made ahead of time (station/, scripts/)"]
    gov["Government 3D map"] --> city["public/city: 125 m blocks"]
    blender["Blender rooms and baked light"] --> rooms["public/station: models, light, voices"]
  end
  subgraph page["In the browser (src/)"]
    home["StationHome: where you are"] --> engine["engine: draws each frame"]
    home --> places["places, built when first visited"]
    places --> engine
  end
  city --> places
  rooms --> places
```

More in [ARCHITECTURE.md](ARCHITECTURE.md). The tests are described in [TESTING.md](TESTING.md).

## What is real and what is not

**Real**

- The waterfront, the harbour the ferry crosses and the city below the Peak come from the Hong Kong
  government's 3D map.
- The cable car's towers are where the true ones stand, over the true ground.
- The tide on the big wall follows the Hong Kong Observatory's tables for Quarry Bay, to within 0.14 m.
- The lorry on the square was worked out from 219 photographs of a real one (Tanks and Temples data set).
- The taxi fare is the Transport Department's for urban taxis.

**Added or invented**

- Shops, railings, lights, trees, traffic, crowds, light shows and the helicopter are added by this site.
  Trees stand where the map's scan has them.
- Which windows are lit, the traffic on the far streets, and the hills and plain blocks
  beyond the map (north and east of it) are invented; the hills stand at their real summits. Where the map has
  no photographs (the hills south of the Peak) the woods are drawn.
- The depth of the harbour is assumed, so the wave and the typhoon are demonstrations and not forecasts.
- The cable car's cabin, ropes and clouds are modelled by eye, and its 25 minutes are cut to one.
- The subway stops are named after landmarks; only the spoken announcements name real stations. The lines are not the real ones.
- Shop names, share prices, exchange rates and horses are invented.
- Voices are synthetic.

## Tests

`npm test` checks the game logic (driving, collisions, flight, the cable car ride, Chinese chess, shared trade links,
clips) and the files the site asks for (present, spelled right, not cut short, every character in the fonts).
It does not start a browser: pictures, sound and feel are checked by hand. See [TESTING.md](TESTING.md).

## Download sizes

Compressed with gzip from the build of 25 December 2026:

| File | Size |
|---|---|
| three.js | 185 kB |
| City walk code (`StationHome`) | 210 kB |
| App and React | 90 kB |
| Harbour front code (`city`, `blocks`), on demand | 124 kB |

The city's data is much larger (`public/city` is about 150 MB in all) and is fetched block by block as needed.
Frame rate and load time have not been measured formally, so none are quoted here.

## Browsers and limits

- Needs WebGL 2. Without it, or if the browser drops the graphics context, you get a plain list of the places.
- Weak machines get a coarser picture, fewer people and fewer reflections automatically.
- With reduced motion switched on, most camera moves become cuts and nothing sways or shakes. The wave, the typhoon and the
  cable car still move.
- Places stay in memory once visited, so a long visit uses more of it.
- The simulator loads nothing from outside. On the project pages, live prices and the contact form need outside services
  (Coinbase, FormSubmit), and fonts come from Google Fonts.

## Deploy and undo

A push to `main` runs the tests, builds the site and publishes it to GitHub Pages
(`.github/workflows/pages.yml`). `scripts/spa-routes.mjs` writes a real file for each route, because Pages has
no rewrites. To undo a release, revert the commit and push.

Eight projects have static sites on Vercel, listed in `ops/sites.json`:

```bash
node ops/release.mjs tickforge --dry-run   # check and build only
node ops/release.mjs tickforge             # deploy, then check the live site
```

It stops unless the commit is pushed and CI is green. To undo, run `npx vercel rollback` in a folder linked to
that project. `ops/check.mjs` runs daily and fails, which emails me, when a project site is down, incomplete or
out of date, or a project link is broken.

## Editing content

Project and job details are in [`src/data/content.ts`](src/data/content.ts). To update the resume, replace
`public/resumes/Aakash_Shahani_Resume.pdf`.

## Credits and licences

- **3D city data:** 3D Visualisation Map, Lands Department, Government of the Hong Kong Special Administrative
  Region, from the [CSDI Portal](https://portal.csdi.gov.hk). The Government of the Hong Kong SAR owns the
  intellectual property rights in that data.
- **Cable car terrain:** [5 m terrain model](https://data.gov.hk/en-data/dataset/hk-landsd-openmap-5m-grid-dtm), Lands
  Department, HKSAR Government.
- **Cable car towers, trails, buildings and runways:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
- **People:** [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars (MIT), reworked in
  `station/people.py`.
- **Voices:** made offline with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) and canto-tts (both Apache
  2.0). Other sounds are made by the browser as you hear them.
- **Fonts:** Source Serif 4, Noto Serif HK, Source Sans 3 and Bricolage Grotesque. The shop boards in the city are drawn with WDXL Lubrifont TC, LXGW WenKai TC,
  Noto Serif TC, Noto Sans TC, Chiron GoRound TC, Cactus Classical Serif, Oswald and Playfair Display (all SIL Open Font License).
- **Project pages:** Earth and night light imagery from NASA; the protein is entry 1NRG of the Protein Data Bank; the truck is
  from the Tanks and Temples data set; a sample of 644 news titles from the MIND data set, for
  non-commercial demonstration; 3Dmol.js.

The code written for this site is under the MIT licence. The writing, resume and personal images are
© Aakash Shahani. Map data, avatars, fonts, data sets and other third party files keep their own terms.
