# Testing

```bash
npm test        # node --test "test/*.test.mts"
npm run lint
npm run build   # includes the type check
```

The tests use Node's own test runner, no extra framework. CI (`.github/workflows/ci.yml`) runs lint, tests and
build on every push to `main` and on pull requests; the release workflow runs tests and build again.

On 1 January 2027 there were 350 tests and all of them passed, in about half a minute.

## Covered by the tests

| Area | What is checked | Files |
|---|---|---|
| Files the site asks for | present with the same capitals, tracked in Git, not empty or cut short, not too large; textures and models the right way up | `world.test.mts` |
| Words | every character is in the shipped fonts; no banned text; resume has no phone number; map credit is shown where the city is | `text.test.mts` |
| Content | unique project ids, images exist, counts agree with the text | `content.test.mts` |
| Taxi, crashes, helicopter | collisions, springs, dents, loose objects, getting free, nobody on foot is touched | `crash.test.mts` |
| Big map | unpacking, which squares are had, traffic lanes, heights at known spots, the way in clears every roof, every file named is there, sizes | `big.test.mts` |
| Paint on the roads | roads go the way they really do, no line where a car drives, everything on the road, people cross on the yellow bars and cars stop before them, words and arrows face the driver | `marks.test.mts` |
| The ground in squares | neighbours know the same of their border, the road from the harbour to Jordan is open and has no step, every street can be walked to, a bridge and the street under it, a square that comes late | `land.test.mts` |
| Lanes at the harbour front | on the road, on the left, the right way, and each knows where it meets another | `lanes.test.mts` |
| Streets on the island | maps unpack, every lane lies on a road and goes through no wall, crossings end on pavements, room at the taxi stand and for the helicopter, the free lane in the tunnel | `isle.test.mts` |
| People | keeping out of the camera, passing each other, bumps, outfits, timed actions | `aside`, `pass`, `bump`, `acts`, `food` |
| Feet, walls and news | planted feet do not slide, a press hits the wall under the pointer, the order book matches the engine, news spreads, ends, and moves nobody into the road | `feet`, `touch`, `stir`, `loose` |
| Camera and picking | coming round behind the man, what is under the pointer | `follow`, `near` |
| Updating only what is seen | hidden things, draw order, mirror visibility | `placing.test.mts` |
| Places | every stage is on the line, has an address and a picture | `places.test.mts` |
| Cable car | length, tower heights, smooth ride, clears the ground, download size | `cable.test.mts` |
| Weather and water | storm begins and ends cleanly, no more than three flashes a second, wave runs over real streets | `storm`, `wave` |
| The water's equations | the shader's own text, worked out without a graphics card (`glsl.mts`): still water stays still over uneven ground, none is lost, two dam breaks come within millimetres of the exact answers and closer with a finer grid | `water.test.mts` |
| Chinese chess | how every piece moves, check, mate, repetition, what the opponent finds | `chess.test.mts` |
| The tide | against the Observatory's published hours | `tide.test.mts` |
| No portfolio in the city | no project is named in any file of it, its maker once, every old address leads somewhere | `pure.test.mts` |
| Trading round | the same link gives the same result; broken or hostile links are refused | `duel.test.mts` |
| Video clips | size, format choice, frame pacing, credit line | `clip.test.mts` |

Several tests read source files as text to pull out lists (`test/kit.mts`, `constant()`). Renaming one of those
lists fails the test with a message saying so.

## Pages opened in a browser

`scripts/open-pages.mjs` opens the built site in Chrome with software graphics: the written pages, the harbour, the city,
the ferry by its old address, a project page, a wrong address, and both the front page and the city without WebGL. It fails if one does not come up, writes an
error in the console, asks for a file that is not there or has a shader that does not build. In the city it runs "Check
the water" and reads its numbers. The 3D places are opened without drawing them, so it says nothing about how they look.
It is the job `pages` in `ci.yml`.

## Checked only by hand, in a browser

- How every place looks, and the light, reflections and shaders
- Frame rate, memory and loading on real graphics cards
- Walking, driving and flying feel; touch controls
- Sound and voices
- The clip recorder's real output, photos and postcards

## Release check by hand

1. A fresh visit: the first picture, the opening, walking.
2. Every place from the line at the bottom, then Back.
3. The menu, its list of places, and the way back to the portfolio.
4. A phone, and a narrow window.
5. Reduced motion on.
6. WebGL off: the plain list appears.
7. A few moves of chess, one trading round opened from its link, one saved clip.

## Not covered

- No test renders a component by itself. The pages are opened (see above), but beyond coming up, only "Check the
  water" is used there: most of `StationHome.tsx`, `engine.ts`, `abroad.ts` and `people.ts` can break unseen.
- The live tiles, and how the bars look and move. `test/stage.test.mts` checks their data: every shape unpacks, stands on the
  ground and has its picture, every control says something true at both ends, and at every step of every project's page the
  whole shape stays inside its own part, on a laptop and on a phone. How a change of pages looks was filmed and looked at by hand,
  and so was the scroll from one shape to the next.
- The contact form.
- Behaviour when the graphics context is lost. Asking again for a dropped download is tested (`net.test.mts`), the message shown
  when it fails for good is not.
- Accessibility beyond contrast: `test/home.test.mts` measures the colors of text on every ground, dark and light. The order of
  the keys and the focus rings were gone through by hand.
- Browsers other than by hand; no list of tested versions is kept.
- The Python and Blender scripts in `station/`.
- Code coverage is not measured.
