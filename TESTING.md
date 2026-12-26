# Testing

```bash
npm test        # node --test "test/*.test.mts"
npm run lint
npm run build   # includes the type check
```

The tests use Node's own test runner, no extra framework. CI (`.github/workflows/ci.yml`) runs lint, tests and
build on every push to `main` and on pull requests; the release workflow runs tests and build again.

On 26 December 2026 there were 234 tests and all of them passed, in about half a minute.

The poker test starts the real Python engine and needs Python 3.11 or later. Without it the test is skipped on
your own machine and fails in CI.

## Covered by the tests

| Area | What is checked | Files |
|---|---|---|
| Files the site asks for | present with the same capitals, tracked in Git, not empty or cut short, not too large; textures and models the right way up | `world.test.mts` |
| Words | every character is in the shipped fonts; no banned text; resume has no phone number; map credit is shown where the city is | `text.test.mts` |
| Content | unique project ids, images exist, counts agree with the text | `content.test.mts` |
| Taxi, crashes, helicopter | collisions, springs, dents, loose objects, getting free, nobody on foot is touched | `crash.test.mts` |
| People | keeping out of the camera, passing each other, bumps, outfits, timed actions | `aside`, `pass`, `bump`, `acts`, `food` |
| Feet, walls and news | planted feet do not slide, a press hits the wall under the pointer, the order book matches the engine, news spreads, ends, and moves nobody into the road | `feet`, `touch`, `stir`, `loose` |
| Camera and picking | coming round behind the man, what is under the pointer | `follow`, `near` |
| Updating only what is seen | hidden things, draw order, mirror visibility | `placing.test.mts` |
| Places | every stage is on the line, has an address and a picture | `places.test.mts` |
| Cable car | length, tower heights, smooth ride, clears the ground, download size | `cable.test.mts` |
| Weather and water | storm begins and ends cleanly, no more than three flashes a second, wave runs over real streets | `storm`, `wave` |
| The water's equations | the shader's own text, worked out without a graphics card (`glsl.mts`): still water stays still over uneven ground, none is lost, two dam breaks come within millimetres of the exact answers and closer with a finer grid | `water.test.mts` |
| The night race | the car, drifts, nitro, ramps and rivals, driven by scripted drivers of different skill; the same keys give the same race; a run survives the trip through an address, and a broken one is refused | `race.test.mts`, `race2.test.mts` |
| Poker | recorded hands add up; many hands against the real engine with legal moves and no leaked cards | `seat.test.mts` |
| Trading round | the same link gives the same result; broken or hostile links are refused | `duel.test.mts` |
| Video clips | size, format choice, frame pacing, credit line | `clip.test.mts` |

Several tests read source files as text to pull out lists (`test/kit.mts`, `constant()`). Renaming one of those
lists fails the test with a message saying so.

## Pages opened in a browser

`scripts/open-pages.mjs` opens the built site in Chrome with software graphics: the front page, the city, the ferry, the
night race, the globe, a wrong address, and the front page without WebGL. It fails if one does not come up, writes an
error in the console, asks for a file that is not there or has a shader that does not build. In the city it runs "Check
the water" and reads its numbers. The 3D places are opened without drawing them, so it says nothing about how they look.
It is the job `pages` in `ci.yml`.

## Checked only by hand, in a browser

- How every place looks, and the light, reflections and shaders
- Frame rate, memory and loading on real graphics cards
- Walking, driving and flying feel; touch controls
- Sound and voices
- The clip recorder's real output, photos and postcards
- The poker table's download through Pyodide
- Project sites shown in frames

## Release check by hand

1. A fresh visit: the first picture, the opening, walking.
2. Every place from the line at the bottom, then Back.
3. Resume, email, GitHub and LinkedIn links.
4. A phone, and a narrow window.
5. Reduced motion on.
6. WebGL off: the plain list appears.
7. One poker hand, one trading round opened from its link, one saved clip.

## Not covered

- No test renders a component by itself. The pages are opened (see above), but beyond coming up, only "Check the
  water" is used there: most of `StationHome.tsx`, `engine.ts`, `abroad.ts` and `people.ts` can break unseen.
- The project pages, live tiles, and the globe beyond opening it.
- The contact form.
- Behaviour when the graphics context is lost. Asking again for a dropped download is tested (`net.test.mts`), the message shown
  when it fails for good is not.
- Accessibility (no automated checks, contrast not measured).
- Browsers other than by hand; no list of tested versions is kept.
- The Python and Blender scripts in `station/`.
- Code coverage is not measured.
