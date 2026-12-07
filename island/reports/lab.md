# Living island: proof runs

Seed 1. One game day is 6000 simulation steps (10 real minutes at normal speed). No player input in any run.
Every number below is printed by `node tools/lab.mjs`; nothing here is typed by hand.

## 1. The island alone for 30 days

Animals alive at the end of each day, mean grass cover (0 to 1) and fruit hanging on the island.

| day | capybara | deer | monkey | hornbill | leopard | crocodile | grass | fruit |
|---|---|---|---|---|---|---|---|---|
| 1 | 58 | 45 | 35 | 19 | 4 | 6 | 0.76 | 702 |
| 2 | 65 | 50 | 39 | 19 | 4 | 6 | 0.79 | 1076 |
| 3 | 68 | 53 | 43 | 22 | 4 | 6 | 0.79 | 1142 |
| 4 | 75 | 62 | 49 | 28 | 4 | 6 | 0.78 | 1595 |
| 5 | 74 | 66 | 51 | 28 | 6 | 7 | 0.78 | 1295 |
| 6 | 78 | 67 | 51 | 28 | 5 | 7 | 0.76 | 1387 |
| 7 | 83 | 66 | 52 | 28 | 5 | 7 | 0.75 | 1035 |
| 8 | 91 | 69 | 55 | 30 | 5 | 7 | 0.74 | 1146 |
| 9 | 94 | 73 | 58 | 33 | 5 | 7 | 0.72 | 1100 |
| 10 | 95 | 78 | 61 | 36 | 5 | 7 | 0.71 | 617 |
| 11 | 95 | 87 | 63 | 36 | 5 | 7 | 0.69 | 791 |
| 12 | 100 | 89 | 63 | 36 | 5 | 7 | 0.67 | 897 |
| 13 | 104 | 91 | 62 | 36 | 5 | 7 | 0.65 | 925 |
| 14 | 104 | 92 | 62 | 35 | 5 | 7 | 0.63 | 582 |
| 15 | 103 | 94 | 62 | 35 | 5 | 8 | 0.62 | 742 |
| 16 | 101 | 95 | 60 | 35 | 5 | 8 | 0.61 | 812 |
| 17 | 99 | 97 | 58 | 32 | 5 | 8 | 0.59 | 497 |
| 18 | 102 | 95 | 58 | 31 | 5 | 8 | 0.58 | 747 |
| 19 | 94 | 94 | 56 | 31 | 7 | 8 | 0.57 | 990 |
| 20 | 92 | 91 | 56 | 31 | 7 | 8 | 0.55 | 1106 |
| 21 | 88 | 88 | 55 | 30 | 7 | 8 | 0.55 | 886 |
| 22 | 83 | 82 | 56 | 27 | 7 | 8 | 0.57 | 1237 |
| 23 | 83 | 79 | 51 | 27 | 7 | 8 | 0.59 | 1424 |
| 24 | 83 | 78 | 50 | 25 | 7 | 8 | 0.62 | 1211 |
| 25 | 78 | 74 | 47 | 24 | 7 | 8 | 0.62 | 1507 |
| 26 | 73 | 69 | 52 | 23 | 7 | 8 | 0.63 | 1628 |
| 27 | 70 | 65 | 53 | 22 | 7 | 8 | 0.67 | 1610 |
| 28 | 68 | 65 | 54 | 24 | 7 | 8 | 0.67 | 1240 |
| 29 | 64 | 64 | 54 | 23 | 7 | 8 | 0.69 | 899 |
| 30 | 60 | 60 | 53 | 22 | 6 | 8 | 0.71 | 687 |

Range over the 30 days, and over 60 days on the same island:

| species | day 1 | min (30 d) | max (30 d) | day 30 | min (60 d) | max (60 d) | day 60 |
|---|---|---|---|---|---|---|---|
| capybara | 58 | 58 | 104 | 60 | 38 | 104 | 73 |
| deer | 45 | 45 | 97 | 60 | 43 | 97 | 72 |
| monkey | 35 | 35 | 63 | 53 | 35 | 63 | 57 |
| hornbill | 19 | 19 | 36 | 22 | 19 | 37 | 32 |
| leopard | 4 | 4 | 7 | 6 | 4 | 7 | 5 |
| crocodile | 6 | 6 | 8 | 8 | 6 | 8 | 8 |

Three other islands (seeds 2, 3, 4), 30 days each, lowest to highest count:

| species | seed 2 | seed 3 | seed 4 |
|---|---|---|---|
| capybara | 56 to 92 (ends 61) | 33 to 101 (ends 38) | 54 to 88 (ends 58) |
| deer | 43 to 104 (ends 75) | 43 to 85 (ends 53) | 42 to 91 (ends 91) |
| monkey | 36 to 80 (ends 56) | 31 to 62 (ends 38) | 21 to 75 (ends 24) |
| hornbill | 20 to 47 (ends 29) | 15 to 34 (ends 18) | 19 to 56 (ends 56) |
| leopard | 4 to 7 (ends 6) | 4 to 7 (ends 6) | 4 to 6 (ends 5) |
| crocodile | 6 to 13 (ends 13) | 6 to 8 (ends 8) | 6 to 7 (ends 7) |

**Holds.** Test: over 30 days no species falls below 2 animals and none exceeds 3 times its day-1 count. Seed 1: pass. Seeds 2 to 4: pass, pass, pass. Over 60 days on seed 1: pass.

## 2. All fruit trees cut

At the end of day 10, every tree on the island is removed (593 trees). Bushes are left standing.

| day | monkeys | (untouched) | hornbills | (untouched) | fruit | (untouched) |
|---|---|---|---|---|---|---|
| 10 | 61 | 61 | 36 | 36 | 617 | 617 |
| 12 | 61 | 63 | 36 | 36 | 71 | 897 |
| 14 | 16 | 62 | 31 | 35 | 44 | 582 |
| 16 | 6 | 60 | 20 | 35 | 126 | 812 |
| 18 | 6 | 58 | 16 | 31 | 528 | 747 |
| 20 | 6 | 56 | 16 | 31 | 1071 | 1106 |
| 25 | 8 | 47 | 13 | 24 | 1731 | 1507 |
| 30 | 12 | 53 | 16 | 22 | 1772 | 687 |
| 35 | 15 | 54 | 17 | 20 | 1710 | 1557 |
| 40 | 20 | 57 | 14 | 20 | 1838 | 1660 |
| 45 | 25 | 54 | 16 | 22 | 1767 | 778 |

**Holds.** Worst day in the 20 days after the cut: day 22, 20 fruit eaters left (6 monkeys, 14 hornbills) against 83 on the untouched island that day. Fruit eaters dead of hunger from day 10 to 45: 68 with the trees cut, 0 untouched. On day 45: 41 against 76; trees standing again by then: 2. Test: at the worst day fewer than half as many fruit eaters as on the untouched island, and at least 3 times the hunger deaths.

## 3. Fire

Day 11 is kept dry and at midday fire is lit in 6 places. Rain is allowed again from the middle of day 12.

| day | tiles burned so far | trees | bushes | grass | capybara | deer | monkey | hornbill | leopard | crocodile |
|---|---|---|---|---|---|---|---|---|---|---|
| 10 | 0 | 591 | 651 | 0.71 | 95 | 78 | 61 | 36 | 5 | 7 |
| 11 | 4712 | 411 | 369 | 0.40 | 95 | 86 | 61 | 36 | 5 | 7 |
| 12 | 4712 | 414 | 372 | 0.31 | 102 | 88 | 62 | 36 | 5 | 7 |
| 13 | 4712 | 417 | 373 | 0.22 | 102 | 90 | 62 | 36 | 5 | 7 |
| 15 | 4712 | 432 | 378 | 0.41 | 19 | 51 | 37 | 33 | 5 | 8 |
| 20 | 4712 | 453 | 395 | 0.90 | 7 | 42 | 18 | 29 | 7 | 8 |
| 25 | 4712 | 458 | 390 | 0.93 | 5 | 49 | 19 | 22 | 7 | 8 |
| 30 | 4712 | 452 | 381 | 0.92 | 0 | 54 | 15 | 21 | 6 | 8 |
| 35 | 4712 | 458 | 372 | 0.94 | 0 | 53 | 16 | 23 | 6 | 8 |
| 40 | 4712 | 472 | 359 | 0.93 | 0 | 56 | 16 | 28 | 5 | 7 |
| 45 | 4712 | 486 | 366 | 0.92 | 0 | 61 | 24 | 34 | 5 | 6 |

**Holds.** Burned: 4712 tiles of 25600. Trees 591 to 417, bushes 651 to 373 within three days. Animals killed by fire: 4. All animals: 282 before, 302 three days later, 130 on day 45, with 146 births in between. Head count check: 163 founders + 328 births - 362 deaths = 129; alive at the end: 129. Test: more than 500 tiles burn, animals die in the fire, and every animal alive at the end is a founder or was born to a mother.

## 4. All predators killed

At the end of day 10, every leopard and crocodile is killed (12 animals).

| day | prey | (untouched) | grass | (untouched) | hunger deaths that day | (untouched) |
|---|---|---|---|---|---|---|
| 10 | 234 | 234 | 0.71 | 0.71 | 0 | 0 |
| 15 | 273 | 259 | 0.58 | 0.62 | 0 | 0 |
| 20 | 262 | 239 | 0.47 | 0.55 | 4 | 0 |
| 25 | 199 | 199 | 0.59 | 0.62 | 1 | 1 |
| 30 | 177 | 173 | 0.74 | 0.71 | 0 | 0 |
| 35 | 188 | 148 | 0.76 | 0.83 | 0 | 0 |
| 40 | 202 | 147 | 0.78 | 0.85 | 0 | 0 |
| 45 | 214 | 149 | 0.76 | 0.83 | 0 | 0 |
| 50 | 244 | 156 | 0.70 | 0.83 | 0 | 0 |
| 55 | 286 | 178 | 0.49 | 0.80 | 1 | 0 |
| 60 | 237 | 202 | 0.49 | 0.76 | 5 | 0 |
| 65 | 202 | 205 | 0.69 | 0.72 | 0 | 0 |
| 70 | 185 | 220 | 0.78 | 0.71 | 0 | 0 |
| 75 | 202 | 229 | 0.73 | 0.68 | 0 | 0 |
| 80 | 217 | 218 | 0.74 | 0.65 | 0 | 0 |
| 85 | 243 | 215 | 0.68 | 0.68 | 0 | 0 |
| 90 | 284 | 199 | 0.51 | 0.73 | 0 | 0 |

**Does not hold.** Boom: prey reach 276 on day 16 without predators; the untouched island peaks at 259 in the same 15 days. Stripped green: lowest grass 0.47 without predators, 0.55 untouched. Crash: prey fall to 172 by day 32, with 30 dead of hunger since day 10 (untouched island: 3). After that, with nothing hunting them, they climb again to 286 by day 90. Test: a peak at least 10% higher, grass at least 0.05 lower, a fall of 30% or more from the peak, and at least 3 times the hunger deaths.

Not a test, read after the result was known: from day 41 to 90 the prey swing between 185 and 286 without predators and between 145 and 229 on the untouched island; the lowest grass is 0.46 against 0.65; prey dead of hunger in those 50 days: 53 against 12. Most prey still die of old age in both runs, which is why the boom is small.

## 5. All prey killed

A stand-in human stands still inland at (80.5, 80.5) and is kept fed, so only the hunters decide what happens. At the end of day 10, every capybara, deer and monkey is killed (228 animals). The comparison run has the same stand-in and keeps its prey.

| day | leopards | mean leopard hunger | leopards within 15 tiles | bites on the human | (with prey) | human killed | (with prey) |
|---|---|---|---|---|---|---|---|
| 8 | 6 | 0.37 | 2 | 0 | 0 | 0 | 0 |
| 9 | 6 | 0.32 | 1 | 0 | 0 | 0 | 0 |
| 10 | 6 | 0.36 | 1 | 0 | 0 | 0 | 0 |
| 11 | 6 | 0.19 | 0 | 0 | 0 | 0 | 0 |
| 12 | 6 | 0.44 | 0 | 0 | 0 | 0 | 0 |
| 13 | 6 | 0.56 | 0 | 7 | 0 | 1 | 0 |
| 14 | 6 | 0.43 | 1 | 17 | 0 | 3 | 0 |
| 15 | 6 | 0.51 | 0 | 7 | 0 | 1 | 0 |
| 16 | 6 | 0.62 | 1 | 7 | 0 | 1 | 0 |
| 18 | 5 | 0.41 | 0 | 0 | 0 | 0 | 0 |
| 20 | 5 | 0.36 | 1 | 6 | 0 | 1 | 0 |
| 22 | 5 | 0.58 | 1 | 7 | 0 | 1 | 0 |
| 24 | 5 | 0.43 | 1 | 7 | 0 | 1 | 0 |
| 26 | 5 | 0.43 | 1 | 7 | 0 | 1 | 0 |
| 28 | 6 | 0.41 | 0 | 12 | 0 | 2 | 0 |
| 30 | 5 | 0.40 | 1 | 18 | 0 | 3 | 0 |

**Holds.** Bites on the human from day 10 to 30: 175 with no prey, 0 with prey. The human was killed 28 times with no prey, 0 times with prey. Predators dead of hunger by day 30: 8. Leopards left on day 30: 5. Test: the hunters bite the human, and more often than when prey is there.

## Nothing spawns

Head counts at the end of each run, from founders, births and deaths alone; plants from the starting stand, sprouted seeds and deaths.

| run | all animals have a mother or are founders | animals expected | animals alive | plants expected | plants standing |
|---|---|---|---|---|---|
| baseline (seed 1) | yes | 240 | 240 | 1363 | 1363 |
| cut (seed 1) | yes | 125 | 125 | 1196 | 1196 |
| fire (seed 1) | yes | 129 | 129 | 851 | 851 |
| nopred (seed 1) | yes | 285 | 285 | 1236 | 1236 |
| noprey (seed 1) | yes | 83 | 83 | 1250 | 1250 |
| withprey (seed 1) | yes | 215 | 215 | 1417 | 1417 |
| baseline (seed 2) | yes | 239 | 239 | 1587 | 1587 |
| baseline (seed 3) | yes | 162 | 162 | 1311 | 1311 |
| baseline (seed 4) | yes | 240 | 240 | 1448 | 1448 |

**Holds.** Test: in every run the counts match exactly.

## Summary

| claim | result |
|---|---|
| baseline | holds |
| cut | holds |
| fire | holds |
| nopred | does not hold |
| noprey | holds |
| audit | holds |
