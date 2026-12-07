# Living Island: Castaway (second prototype)

Made from scratch on 2026-12-07 after the owner's notes on the first prototype (`island/`):
survival game first, ecosystem second; the player is a participant, not a god; animals spread out and
readable; a long day; and everything the player does must visibly change the island.

- Play: open `island2/dist/castaway.html`. One file, no install.
- Rebuild: `node island2/tools/build.mjs`
- Checks: `node island2/tools/check.mjs` (about two minutes; `--quick` skips the 18-day runs)
- Balance lab: `node island2/tools/lab.mjs [days] [island number] [--map]`
- Browser playthrough and screenshots: `node island2/tools/shots.mjs` (writes `island2/reports/`)

## What changed from the first prototype

| Owner's note | What was done |
|---|---|
| A game to play, not a god view | One mode: a castaway with health, food, water and rest. No free camera, no tools at a distance |
| Gather, craft, build, survive | Sticks, stones, grass, fruit, meat. Eight recipes: axe, campfire, lean-to, digging stick, spear, water shell, torch, fence. A short chain of goals leads through the first day |
| What I do must change things, and I must see it | Each place you dig, dam, fell, burn, plant, camp or hunt becomes a numbered site. The island counts what follows there and tells you on screen ("Grass is coming up green along your ditch", "A goat came to drink at your pond"), with a marker pointing to the spot. The Map lists every site and its story |
| Too many animals in one spot, island too small | Island four times the area (256 x 256 tiles), about the same number of animals. Goats in herds, monkeys in troops by the fig groves, pigs alone or sow with young, leopards alone on their own ground. Each group has a home range and picks feeding ground away from other groups |
| Hard to tell things apart | Camera follows the castaway up close. Each animal has its own shape and colour, a dark outline, a shadow, and a mark for what it is doing (! fleeing, z asleep, a drop when drinking) |
| Day far too short | A day is 15 minutes: about 9 of daylight, dusk, and 4 to 5 of night. My memory of other survival games (not looked up): 8 minutes in the shortest, 20 to 24 in the longest. Sleeping in a lean-to passes the night while the island keeps running |

## The rules that are in

Water runs downhill and is shared among lower neighbours; streams sit in shallow valleys, so a ditch dug
lower than the stream fills, and a wall across a valley holds a pond. Soil is wet near water and after rain.
Grass grows on wet soil, yellows, grays and withers on dry soil. Guava, fig and palm grow, fruit, drop fruit,
die of drought or age, and sprout from dung and fallen fruit. Goats graze, pigs root and eat fallen fruit,
monkeys eat fruit in the trees and scream when a leopard is near, leopards sleep by day and hunt from dusk.
All of them drink, breed only when fed, flee from you, and remember where they were frightened.
A year is six days: three wet, three dry. The game opens on the last wet day. Fire spreads through dry grass.

## Left out or simplified

- No saving. No sound. No fruit bats. No sexes. No cooking beyond meat on a fire, no shelter levels,
  no temperature, no fishing, no raft.
- Tools never wear out. A thrown spear comes back to hand.
- Leopard numbers are capped by land area, as in the first prototype.
- Streams run in straight segments (an effect of how the land is drained); it looks artificial.
- A dam on a steep reach holds little; on a gentle reach it holds a pond.
- The "field notes" line in the Map shows whole-island animal counts. A castaway would not know them;
  it is there so the prototype can be judged.

## What was checked

Verified by a check I ran (`tools/check.mjs`, 21 checks, all pass on the committed code):

- Same island number gives the same island and history.
- Ditches at 8 stream sites, dug the way the on-screen hint says (lower than the stream): 8 of 8 filled,
  1.7 digs a tile on average, and the journal reported it at each.
- Dry season: beside new ditches 60 of 60 watched tiles turned wet and green; with no ditch 0 wet, 10 green.
  The journal went on to report a goat drinking and feeding there.
- Dams at 8 stream sites, seven wide and two high: 5 of 8 held a pond of 4 or more tiles (largest 27).
  2 held nothing.
- Five sparks burned 1,010 tiles in the dry season and 5 in the wet season.
- Islands 1 to 3, 18 days with no player: all four animals alive, none above 90 or below 5
  (for example island 1: goats 26 to 51, pigs 8 to 24, monkeys 15 to 40, leopards 3).
- Different kinds within 3 steps of each other in 3.8% to 6.9% of sightings.
- In headless Chromium at 390 x 844 and 1280 x 800: no script errors; a held key, a mouse drag and a tap
  on a stick moved the castaway and picked the stick up; all eight recipes crafted; ditch, dam, campfire,
  lean-to, fence, planting, felling, spear kill, eating, night and death screen all ran.

Proxy only:

- Frame time 16.7 ms median in headless Chromium at phone size. Not a phone.
- "Readable" and "feels like a survival game" are my judgement from screenshots.
- Balance of hunger, thirst and danger was set by arithmetic, not by playing a full day by hand.

Could not check:

- A real phone or Safari, real finger drags, whether Google Fonts load inside the artifact frame.
- Whether the first ten minutes are clear and fun to a person.
- Long play (several days): only the animals were run that long, not a played castaway.
