# Living Island: prototype 0.1

A playable prototype of the design document "Living Island" (owner's document of 2026-12-06).
It lives in this folder and shares nothing with the Vampire game except the build tool (esbuild).

- Play: open `island/dist/living-island.html` in a browser. One file, no server, no install.
- Rebuild: `node island/tools/build.mjs`
- Checks: `node island/tools/check.mjs` (about one minute; `--quick` skips the ten-year runs)
- Balance lab, no screen: `node island/tools/lab.mjs [years] [island number] [days between lines] [--map] [--long]`
- Screenshots and a crash test of every tool: `node island/tools/shots.mjs` (writes to `island/reports/`)

## Why a web page when the document says Godot

A prototype answers one question: is the island worth watching and poking? A single HTML file answers
it today on a phone or a laptop. All rules are in `src/sim.js`, which never touches the screen, so
they can be carried over to Godot rule by rule once the numbers feel right. Undo: port `sim.js`.

## What is in

| Design document | In the prototype |
|---|---|
| Law 1, water flows down | Each tile passes water to its lowest neighbour. Three springs, streams, lakes. Dams, ditches and flood waves work |
| Law 2, water is life | Soil moisture spreads from water and rain and dries out. Grass yellows, grays, then withers. Trees last longer |
| Law 3, energy flows up | Grass, fruit, leaves, roots and meat all have food values. Living and moving burn them |
| Law 4, animals act out of need | Danger, thirst, hunger, rest, breeding, group, in that order. `Look` shows the need each animal is acting on |
| Law 5, what goes in comes out | Eating fills the gut; dung later drops seeds of that meal and fertilises the tile |
| Law 6, populations balance | Breeding only when well fed and in company; death by hunger, thirst, age or leopard. Nothing spawns from nothing |
| Law 7, forests make rain | Mature trees raise a region's humidity, which raises the chance that a storm forms there (the document had this after launch) |
| Day and night, wet and dry | 12-day year (6 wet, 6 dry), activity by hour for each animal |
| Fear shapes the land | Prey leave a fear mark where a leopard was seen and avoid feeding there. `Lab` can show the fear map |
| Plants | Grass, guava, wild fig, coconut palm (coconuts ride the tide to other beaches) |
| Animals | Goat, pig, macaque, clouded leopard. Fruit bats are left out (after launch in the document) |
| Player | Two modes. Castaway: hunger, thirst, energy, health; eat, drink, dig, dam, plant, water, chop, burn, spear, sleep. Watch: the same hands anywhere, plus remove and add animals |
| Tech notes | Population graph, a dial for every tunable value, map overlays for soil water, fertility, fear and humidity |

## Simplified or left out (on purpose)

- No crafting, inventory items, shelter, temperature, cooking, fishing, fence, garden, well, bridge or raft.
  Dig and dam cost only energy. Fire needs no wood.
- No sexes: any two adults of a kind can breed. Kept so tiny leopard numbers do not die out by chance.
- Leopards hold territories: none is conceived when there is already about one leopard per 700 land tiles,
  and breeding needs a run of good hunting. Without this they ate the island empty in every test.
- Grass does not die the day the soil dries. It grays in about three days and withers to bare soil in
  about eight more, so one dry season leaves gray thatch that greens again with the rain.
- Water takes only the single lowest way out of a tile, so a ditch must be dug deeper than the stream bed
  to capture a stream, and it then takes the whole stream.
- Animals walk straight and slide round obstacles; only the walk to water uses a real shortest path.
- The full island is simulated all the time (128 x 128 tiles), no cheap far-away update.
- Nothing is saved. Reloading the page grows the island again. No sound.

## What was checked, and how

Verified by a check I ran (`tools/check.mjs`, all pass):

- The same island number gives the same island and the same history.
- Ditch: beside a ditch dug from a stream into dry ground, 32 of 32 tiles turned wet and green within
  three dry-season days; without the ditch, 0 wet and 1 green.
- Dam: a walled reach of stream held 0.71 deep water above (stream depth about 0.01) and the bed just
  below ran dry.
- Fire from five sparks burned 1,628 tiles in the dry season and 88 in the wet season.
- Islands 1 to 4, ten years each with no help: all four animals alive at the end; populations rise and
  fall (for example island 1: goats 29 to 110, pigs 11 to 60, monkeys 17 to 71, leopards 3 to 6);
  221 to 295 plants sprouted from dung on each.
- The built page opens in headless Chromium at 390 x 844 and 1280 x 800 with no script errors, and every
  tool was used once in both modes with time running.

Proxy only:

- "Fun to watch" was judged by me from screenshots and numbers. That is not a person watching it.
- Balance was tuned on four islands. Other island numbers may behave differently.
- Frame rate was not measured. The loop spends at most 12 ms a frame on the simulation and drops speed
  if it cannot keep up; on a slow phone the 48x speed will run slower than 48x.

Could not check:

- A real phone, Safari, touch gestures by a hand (pinch, drag-to-walk). Only synthetic taps were run.
- Whether a newcomer understands the controls without the help text.
- The castaway mode over a long session: survival difficulty is untested by play.

## Known rough edges

- Prey numbers run high (goats can pass 150 on a large island) and most deaths are by hunger, not leopard.
  The leopard matters more through fear than through numbers.
- Animals can crowd a single water tile and overlap.
- A leopard that turns on the castaway is hard to escape without a fire.

## Where things are

| File | What it holds |
|---|---|
| `src/sim.js` | Every rule and number. `PARAMS`, `PLANTS` and `SPECIES` at the top are the tuning tables |
| `src/main.js` | Drawing (pixel art made in code), input, panels, graph |
| `src/page.html`, `src/style.css` | The page |
| `tools/` | build, checks, lab, screenshots |
| `reports/` | Screenshots from the last run of `shots.mjs` |
