# Architecture

A static React app. Routes are in `src/App.tsx`: `/`, `/work`, `/work/:id`, `/about` and `/contact` are written pages (`src/views/`, with
what they share in `src/home/` and the running tiles of the projects in `src/live/`), `/hk` is the 3D city (`src/station/`).
Facts about projects and jobs are in `src/data/content.ts`; `src/data/pages.ts` says the same in plain words, and a test
checks that it has no number that the facts do not have. Everything was on one long page, and the city at `/`, until
30 December 2026: `src/lib/addresses.ts` sends old links such as `/#work` and `/#ferry` to where these are now.

GitHub Pages cannot rewrite addresses, so `scripts/spa-routes.mjs` writes one file per address from the built
`index.html`, each with its own title, description and preview picture. What is on the screen before any code has loaded
is in `index.html` for the front page and in `scripts/front-hk.html` for the city.

## The bars (`src/stage/`)

One canvas (`Stage.tsx`) lies behind the words of all written pages and stays when the page changes. It draws one set of 40,000
small lit boxes, which take the shape of whatever the open page asks for (`Model.tsx`): the Earth, or data of a project.
It draws only while something moves and can be seen.

- `engine.ts`: WebGL 2, no 3D library. A shader moves the boxes as springs (transform feedback), another draws them with a shadow map.
  Never more than 2.6 million dots. Where one picture in ten comes late (`steady.ts`) it draws fewer dots, then no shadow; a
  picture that stands still is drawn once more at full sharpness. On a screen of 120 pictures a second it draws every second one.
- `fit.ts` works out, from the bars themselves, how small a shape has to be and where to stand so that all of it stays in its
  own part of the page. Bars that fly out of that part fold away, so that none is ever over the words.
- `type.ts` reads the words that are on the screen and cuts them into upright bars; `words.ts` flies those from one page's words
  to the next page's (`flight.ts`: a page says when it goes and when the next one is there). The words themselves are always
  text in the document. The reading is done in slices while nothing happens, so that a click has nothing to wait for. Large
  titles stay built of bars, smaller ones and all other text turn into the real letters once they have landed.
- `steps.ts` says how the shape stands beside each paragraph of a project's page. The scroll itself takes the bars from one to
  the next: `walk.ts` says where the reader is (1.5 is half way from the second part to the third), the page gives a path of
  shapes (`ask.ts`), and `Engine.between()` holds the bars that far between two of them, each with its own moment on the way.
  With motion off it goes from one to the next at once.
- `settings.ts` keeps the two choices in the menu, dark or light and motion or still. `src/index.css` has the colors of both.
- `scripts/shapes.py` makes the shapes from the projects' own files and packs them into `public/stage/*.bin.gz` (1 to 550 kB);
  beside each function it says where the data comes from. `shapes.ts` says it for visitors, `load.ts` unpacks them.
- `play.ts` is the one control on each project's page. It changes the boxes by the number that each carries (its group), and says
  in words what is seen. The numbers for that are in `numbers.json`, also written by `shapes.py`.
- `live.ts` is a second canvas that moves into the tile that is pointed at in the list of projects.
- `public/stage/*.webp` are pictures of the shapes (`scripts/stills.mjs`): they are there before the code is, and stay if the
  browser has no WebGL 2. With reduced motion the boxes are drawn once and stand still. The same happens where a computer
  manages less than eight pictures a second, unless the visitor asks for motion in the menu.
- `src/home/Through.tsx` is a second front page, at `/?opening=work`: no globe, the scroll goes through the projects.

`scripts/gen-og.mjs` makes the pictures that go with shared links.

## Which file does what (`src/station/`)

**The core**

| File | Job |
|---|---|
| `StationHome.tsx` | The page: which stage you are in, travel between places, input, the frame loop, the interface on top |
| `engine.ts` | The renderer: scene, camera moves, floor mirror, reflections, shader warm-up, the last lens pass, adapting to the graphics card |
| `abroad.ts` | The places further off: builds each one once, moves you in, runs its frame logic |
| `labels.ts` | Which floating signs fit between the bars and each other |
| `poster.ts` | The information boards at four places, and where the camera takes one in on arrival |
| `guide.ts` | Everything the cards say: walls, shops, boards, lanterns, stops; the temple's fortunes and the set meals |
| `old.ts` | Addresses from when this was a portfolio, and where each leads now |
| `reels.ts` | The six programmes on the big walls, the train's screen and the television, drawn live on canvases that are shared |
| `tide.ts` | The tide, the moon and the sun for any moment |
| `xiangqi.ts`, `chessworker.ts`, `match.ts` | Chinese chess: the rules, the opponent (in a worker), and the one game everybody watches |
| `lessons.ts` | Lines of Cantonese with their recordings |
| `places.ts` | The list of places, the line at the bottom, the next place to suggest |
| `people.ts`, `moves.ts`, `poses.ts`, `feet.ts`, `hands.ts`, `food.ts`, `munch.ts`, `loose.ts` | The man you steer, passers-by, their animation, feet that stay where they are put, sitting, gestures, food eaten bite by bite, and things that swing |
| `lobby.ts`, `promenade.ts`, `ways.ts` | The way from the flat to the harbour front: lift, footbridge, quay. Its map data is in `public/city/east` |
| `quay.ts` | The walk along the water that joins the two, with its lamps, people and posters. Fetched when he comes down from the flat or nears the end of the harbour front. Its map data is in `public/city/quay` |
| `city/haze.ts`, `city/contact.ts`, `under.ts`, `street-rain.ts` | Light in the rain, dark under feet and things, spray |
| `flat.ts`, `flatplan.ts`, `flatshape.ts`, `flatprints.ts` | The flat: what moves, where things are, its walls and furniture, and the pictures on the wall. After a change to the last one run `node scripts/flat-light.mjs 160` and put the number it prints into `LIGHT` |
| `lens.ts` | The last step of each picture: glow, exposure that follows the light, grain |
| `aside.ts`, `bump.ts`, `follow.ts`, `near.ts`, `placing.ts`, `breath.ts` | People keeping out of the view, bumps, the camera coming round, picking things, updating only what is seen, building in small pieces |
| `materials.ts`, `signs.ts` | Lit materials and texture loading; every sign drawn on a canvas |
| `net.ts` | Asking again for a download that was dropped |
| `sound.ts`, `skyline.ts`, `chatter.ts` | Sounds made in the browser, the skyline's notes, what people say |
| `Panels.tsx`, `LineBar.tsx`, `Shops.tsx`, `Chess.tsx`, `Duel.tsx`, `Clip.tsx`, `Cable.tsx`, `Typhoon.tsx`, `WaterCard.tsx` | The interface panels |
| `record.ts`, `tour.ts`, `map.ts` | Video clips, the tour's shots, the subway map |

**Places**

| File | Place |
|---|---|
| `harbour.ts`, `street.ts`, `drones.ts`, `fireworks.ts`, `landmarks.ts`, `neon.ts` | The waterfront you start on |
| `letter.ts`, `SkyNote.tsx` | A message the drones write over the harbour. It travels in the link (`#say=`) and is stored nowhere |
| `dress.ts`, `between.ts`, `extras.ts`, `omens.ts`, `data.ts` | Entrance hall, platforms, train, and what there is at which stop |
| `night.ts`, `traffic.ts`, `above.ts` | Neon street |
| `autos.ts` | Private cars and the delivery van, each shaped from a few measures |
| `src/station/city/flow.ts` | Traffic on every road of the map: which lane, who gives way at a crossing, when to signal. Rules only, no drawing, tested in `test/flow.test.mts`. `cars.ts` draws whoever is within 220 m, `big/traffic.ts` those further off |
| `src/station/city/pavement.ts` | Where people walk along every road of the map: corners on both sides, joined round the houses, and the ways over the road. `Strollers.follow` moves the crowd onto it, `Flow.walk` says when it is safe to cross. Tested in `test/pavement.test.mts` and `test/flow.test.mts` |
| `market.ts`, `lion.ts`, `goddess.ts`, `stands.ts`, `cafe.ts` | Night market and tea café |
| `court.ts`, `races.ts`, `horse.ts`, `runners.ts` | Basketball and racing |
| `ferry.ts`, `FerryName.tsx`, `crossing.ts`, `peak.ts`, `below.ts` | Ferry and the Peak |
| `dawn.ts`, `cabin.ts`, `cableway.ts`, `island.ts`, `lanterns.ts` | Cable car and Big Buddha |
| `floor.ts`, `exchange/` | The old stock exchange; `sim.js` is a matching engine in C++ compiled to WebAssembly |
| `model.ts`, `sculptor.ts`, `sculpt.ts`, `shapes.ts` | Sculpted shapes, worked out in a web worker |

**The city (`city.ts` and `city/`)**

| File | Job |
|---|---|
| `blocks.ts`, `walls.ts`, `shops.ts`, `ground.ts` | The streets, shop fronts and ground |
| `windows.ts`, `big/strings.ts` | Who has a light on at night (offices by the floor, homes by the flat, stairs in lines), and the street lamps of the whole map seen from the air. Tested in `test/lights.test.mts` |
| `cars.ts`, `rules.ts`, `drive.ts`, `fares.ts`, `meter.ts`, `tyres.ts`, `crash.ts`, `impact.ts`, `crunch.ts` | Traffic, the taxi, collisions, dents and their sound |
| `heli.ts`, `pads.ts`, `boats.ts`, `gate.ts`, `chart.ts` | Helicopter, boats, ways out, corner map |
| `swe.ts`, `proof.ts` (exact answers to hold it against), `wave.ts`, `bed.ts`, `storm.ts`, `gale.ts`, `rain.ts`, `route.ts` | Water and weather |
| `streets.ts`, `fronts.ts`, `kerb.ts`, `parts.ts`, `sheet.ts`, `shop.ts`, `road.ts`, `stands.ts` | The streets at eye height: shop boards, awnings, windows, railings, shelters, what is painted on the road, and who stands about there |
| `shows.ts`, `neon.ts`, `panels.ts`, `famous.ts`, `plants.ts`, `street.ts` | Light shows, signs, trees, lamps |
| `cast.ts`, `folk.ts`, `things.ts` | The bodies everybody else is made of, their clothes and faces, the simpler versions for further off, shadows, and the bags, telephones, cups and umbrellas they carry |
| `strollers.ts`, `acts.ts`, `stir.ts` | Crowds in the streets, and how news of a crash or a firework passes from one to the next |
| `touch.ts` | A press on a house: which windows light up, who comes to them, and the order book on the towers |
| `hollow.ts` | The wall shader without what is only seen from close by. It is ready in about a third of the time, so walls start with it |
| `inside.ts`, `../InsideCard.tsx` | The view of the city as triangles and as blocks, and what the renderer is doing |
| `splat.ts`, `table.ts` | The lorry made of points and the chess table |
| `terrain.ts`, `land.ts`, `land-tile.ts`, `land-worker.ts`, `paving.ts` | The ground everywhere else, in squares that go along with him |
| `rows/` | Shop fronts, signs, goods and window gear for any street, read off the walls of the houses by a worker and hung up near him |
| `light.ts` | One light for everything: `uDusk` runs from just before sunset to night, and before that the height of the sun says how far into the afternoon it is |
| `isle.ts`, `isle-map.ts`, `quarter.ts`, `quarter-map.ts`, `tunnel.ts`, `where.ts` | The streets on the island, their lanes and heights, the road tunnel to them, and the light that goes with the visitor |

## Stages, loading and putting away

`StationHome` holds one `Stage` (loading, harbour, hall, moving, map, train, tour, a far place, or `flat`, the
plain list). `to()` changes it and resets what belongs to the old one. `cut()` fades to black, makes the change,
waits for the first frames and fades back.

Start: `front-hk.html` shows a still picture, then `StationHome` creates the `Engine`, builds the harbour, and
builds the station (hall, platform, people) in the background.

A far place:

1. `Abroad.raise(where)` calls that place's builder once; a second call gets the same promise, a failed one is
   forgotten so it can be tried again.
2. The builder imports the module (its own chunk), builds it, adds people and calls `open()`, which compiles
   shaders ahead of time (`Engine.warm`), takes the reflection picture and registers ground, start and people.
3. `travel()` shows it (`Engine.show`), moves the man in and poses the camera.

Putting away is hiding. `Engine.show` leaves only one place visible; places are not disposed, so returning is
instant and memory grows with each place visited. The exception is the city: `city/blocks.ts` frees the detailed
version of a block once it is far away, and fetches it again when near.
All detailed blocks together share one allowance (`city/budget.ts`: 320 MB, 150 MB on phones and slow cards); past it,
the block out of view for longest goes first. Above 15 m/s in the taxi or the helicopter no detailed block is fetched.
Leaving the page stops the loop, silences
sound and disposes the renderer.

## The frame loop

In `StationHome`, one `requestAnimationFrame` loop:

1. Stop if the page is the plain list; skip if the tab is hidden or a cut is holding the last picture.
2. On the map or sitting in the train, draw every third or second frame.
3. Step the man, then the camera (`engine.step`), then only the current place (people, traffic, weather, sound).
4. Adjust sharpness if frames are slow (before drawing, because resizing clears the canvas).
5. `engine.render()`: cull people out of view, draw the floor mirror, draw the scene to an off-screen target,
   then the lens pass (glow, vignette, grain).

Two quality controls live in `engine.ts`: `Effort` drops detail on slow machines, `Finer` raises resolution
when the graphics card has time to spare.

## Where the city's data comes from

The source is the Lands Department's 3D Visualisation Map (CSDI Portal). The scripts in `station/city/` turn
map sheets into what the page fetches, roughly in this order: `pull.py` (download), `undraco.mjs`, `bake.py`
(125 m blocks with packed textures), `seal.mjs` (near and far meshes, `.hk` and `.ktx2`), `maps.py` (walking,
height, lamp and ground maps), then `kerbs.py`, `beds.py`, `quaylamps.py`, `ground.py`. `sky.py` holds
what the big map's `scan.py` shares with the older far views; `truck.py` packs the splat.

## The big map

Everything but the harbour front itself, seven kilometres by six, is one set in `public/city/big`, drawn by
`src/station/city/big`. There is one instance (`Big.of`), and the walk, the ferry and the Peak each put it into
their own world while they are on (`into`).

- **Houses** come in squares. A far look of 500 m is fetched for all of the map, nearest to the harbour front and
  to the way in first. A near look of 250 m comes within 620 m of the camera, at most 70 MB of them, closest first.
- **The ground** is one grid of patches lifted by a map of heights. Roads and shore are kept as distances
  to their edge, so kerbs and quays stay sharp from close by with a dot every two metres.
- **Doubles**: a house that the quay or the promenade draws in detail carries a mark, and `Big.yield` hides it
  and sinks the ground under it, but only on foot. From the ferry and the Peak the big map's own houses show.
- **Beyond the map** (`beyond.ts`) the land goes on from the real edge into made up hills and plain blocks.
- **The mirror** under the promenade floor leaves out the ground, the trees and the cars, and on the visitor's own
  shore the squares more than 250 m off (layer `SOLID`).
- `plan.ts`, `squares.ts` and `approach.ts` have no three.js in them and are tested in `test/big.test.mts`.

### The streets on the island

A second piece of ground, 800 m by 740 m, can be walked and driven. Its files are in `public/city/isle` (2.9 MB) and are
fetched when the taxi enters the tunnel or the helicopter comes within 700 m, so nobody else pays for them.

- The world keeps its coordinates. When he arrives, `City.go` sends the cars and the people there: they are the same
  ones, on other lanes and pavements (`Cars.learn` and `move`, `Strollers.learn` and `move`). `City.level`, `at`, `road`
  and `tall` ask whichever ground a spot lies on.
- The shaders look up roofs, lamps and the ground in pictures of one area. `where.ts` gives them either the harbour
  front's, always, or the area he is in now.
- The houses are the big map's own. `isle.ts` adds the ground, the paint, the tram rails, lamps, trees and signs, and
  the big map leaves a gap in its own ground there.
- The tunnel hangs 60 m over the harbour, clear of the boats, and is only drawn while he is in it. The streets
  load while he drives.
- Its maps were made by `isle.py`, which became `tiles.py`; `more.py` adds near squares to a finished map.
  `sink.mjs` puts the roads of bridges in them out of the way of the one that is driven on.

### The ground everywhere else

North of the harbour front the ground comes in squares of 256 m (`public/city/land`), and goes along with him.

- `station/city/big/tiles.py` works out one field for a whole box of the map and cuts the squares from it, so that
  neighbours fit. `land-tile.ts` says what a file holds and reads it, in a worker (`land-worker.ts`).
- **Nothing large at once.** `pour.ts` is one line for all that goes to the graphics card: strips of packed pictures and squares of ground, a megabyte
  and two and a half milliseconds between two frames. A square of ground is drawn when its last piece lies there.
- `land.ts` keeps four squares by four round him, in rolls: a new square takes the place of the one that has gone out
  at the other side. It answers how high the ground is, where walls, kerbs and lawns are, and what is a bridge. Whoever
  asks says how high his feet are: on a bridge he stays on it, and under it he walks through.
- `terrain.ts` sends for the squares he will need in four seconds, lays one a frame, and draws a sheet that lies finer
  near him and fades into the big map's ground 288 m away. The light in the streets comes from the same squares.
- A square that is late stops nobody hard: the taxi goes only as fast as it can still brake (`Town.known` in `drive.ts`).
- The harbour front (`LEFT_OUT`) keeps its own ground. The squares take its heights along the seam.
- Limits: one floor above the ground, and only roads that the Transport Department calls bridges. Footbridges and
  podiums cannot be walked on. Streets under a bridge get their height from where they come out on either side.
- `net.py` makes `ways.gz`, the one map of roads that cars, people and paint all go by: which way each road goes, its
  width and middle, where it opens into the junction, where there are lights, bus lanes and bus stops. Which way,
  bridges, lights, bus lanes and stops are the Transport Department's; widths, middles and openings come from the
  road surface in the squares.
- `crossing` and `lanes` in `plan.ts` say where people cross, where cars stop and where the lanes lie. `flow.ts`,
  `pavement.ts` and `marks.ts` all ask there, so what is painted, driven and walked agrees.
- `marks.ts` works out the paint of a road from that when he comes near (nothing of it is fetched): lane lines, stop
  lines, crossings at lights, boxes, arrows, bus stops. `paint.ts` draws it, in the light of the ground under it.
- The Department's lists have no zebra crossings, so there are none. At a light every arm with a pavement on both
  sides gets a crossing; in the real street some have none.
- The road on a bridge is a sheet of its own over the model of the bridge (`DECK` in `terrain.ts`).

`station/city/big/bake.sh` makes the files, after `pull.py` (sheets in `sheets.sh`), `shape.py`, `land.py`,
`scan.py` and `orth.py`. It takes shapes from the glTF models and colours from the scan. `names.py` paints over company names
and advertisements found by looking; look again after painting more squares. Like the rest it needs
a `sheets.json` with links that carry a key, and has not been run from a fresh clone.

`station/city/requirements.txt` lists the Python packages. `pull.py` takes single files out of the zips on the
server (`rz.py`) and needs a `sheets.json` with the links to the sheets, which carry a key from the Lands
Department's download page and so are not in the repository. The whole chain has not been run from a fresh clone.

Rooms and light: `station/hall.py`, `bay.py`, `light.py` (Blender), `textures.py`, `people.py`, `voices.py`,
`fonts.py`, `pack.mjs`.

## Adding a place

1. Write `src/station/<name>.ts` with a class that has `root`, `build()`, `ground`, `start` and `step(dt)`.
2. `abroad.ts`: add the name to `Far`, map it in `raise()`, write the builder ending in `this.open(...)`, and
   call its `step` in `Abroad.step`.
3. `engine.ts`: add it to `Place`.
4. `StationHome.tsx`: add it to `FAR` (loading text and address), `AFOOT`, `WHERE`, and `ambience()` for its sound.
5. `places.ts`: add an entry to `PLACES` and map the stage in `OF`.
6. Add the pictures `public/station/wait/<name>.webp` and `public/station/cards/<pic>.webp`.
7. New Chinese text: run `python station/fonts.py`.
8. `npm test`: it fails for a stage missing from the line, a missing picture or a missing character.

## Things to know before upgrading three.js

`engine.ts` replaces `Skeleton.prototype.update` and a built-in shader chunk, and `placing.ts` replaces
`Object3D.prototype.updateMatrixWorld`. Check all three after any version change.
