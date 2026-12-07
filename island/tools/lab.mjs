// The proof runs. No player input: the island alone for the baseline, then four interventions the player could make.
//   node tools/lab.mjs            runs everything in parallel and writes reports/lab.md and reports/lab.json
//   node tools/lab.mjs report     rewrites reports/lab.md from the saved reports/lab.json without running anything
//   node tools/lab.mjs one <name> <seed> <days>   runs one scenario and prints its JSON
import { spawn } from "node:child_process";
import { writeFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createSim, step } from "../src/core/sim.js";
import { W, H, TICKS_PER_DAY, SPECIES_KEYS, K_TREE, K_BUSH, T_SOIL } from "../src/core/config.js";
import { killAnimal } from "../src/core/animals.js";
import { removeThing, ignite, walkable } from "../src/core/world.js";

const AT = 10; // the intervention happens at the end of this day
const PREY = ["capybara", "deer", "monkey"], HUNTERS = ["leopard", "crocodile"], FRUGI = ["monkey", "hornbill"];

function runOne(name, seed, days) {
  const withBody = name === "noprey" || name === "withprey";
  const sim = createSim(seed, { noPlayer: !withBody });
  const w = sim.world, p = sim.player, attacks = {}, note = {};
  let hits = {}, deathsToday = 0;
  if (withBody) {
    // A stand-in human: stands still inland, kept fed and watered, so only the hunters decide what happens to it.
    let best = null;
    for (let r = 0; r < 40 && !best; r++) for (let k = 0; k < 40 && !best; k++) {
      const x = (W / 2 + (sim.rng() - 0.5) * 2 * r) | 0, y = (H / 2 + (sim.rng() - 0.5) * 2 * r) | 0, i = y * W + x;
      if (walkable(w, i) && w.terrain[i] === T_SOIL && w.wat[i] === 0 && w.wdist[i] > 4) best = { x: x + 0.5, y: y + 0.5 };
    }
    p.x = best.x; p.y = best.y; p.start = best; note.stood = best;
    const hurt = sim.hurtPlayer;
    sim.hurtPlayer = (dmg, by) => { hits[by] = (hits[by] || 0) + 1; const was = p.alive; hurt(dmg, by); if (was && !p.alive) deathsToday++; };
  }
  const rows = [];
  const mothers = () => sim.animals.every((a) => a.founder || a.mother >= 0);
  const start = { animals: sim.animals.length, plants: w.thingCount[K_TREE] + w.thingCount[K_BUSH] };
  for (let d = 1; d <= days; d++) {
    for (let k = 0; k < TICKS_PER_DAY; k++) {
      step(sim);
      if (withBody && k % 20 === 0) { p.hunger = 0.3; p.thirst = 0.3; p.energy = 1; }
      if (name === "fire" && d === AT + 1) {
        // One dry day, then the fire is lit at midday in six places.
        sim.weather.force = 0;
        if (k === 1200) {
          let lit = 0;
          for (let tries = 0; tries < 4000 && lit < 6; tries++) {
            const i = (sim.rng() * W * H) | 0;
            if (w.terrain[i] === T_SOIL && w.wat[i] === 0 && w.grass[i] > 0.5 && ignite(w, i, true)) lit++;
          }
          note.lit = lit;
        }
      }
      if (name === "fire" && d === AT + 2 && k === 3000) sim.weather.force = null;
    }
    const s = sim.history[sim.history.length - 1];
    const row = { day: s.day, pop: s.pop, grass: +s.grass.toFixed(3), moist: +s.moist.toFixed(3), fruit: s.fruit, trees: s.trees, bushes: s.bushes, burned: s.burned, births: s.births, deaths: s.deaths, hunts: s.hunts };
    if (withBody) {
      const leo = sim.animals.filter((a) => a.sp === "leopard");
      row.hits = hits; row.youDied = deathsToday; hits = {}; deathsToday = 0;
      row.leoHunger = +(leo.reduce((t, a) => t + a.hunger, 0) / (leo.length || 1)).toFixed(2);
      row.leoNear = leo.filter((a) => Math.hypot(a.x - p.x, a.y - p.y) < 15).length;
    }
    rows.push(row);
    if (d === AT) {
      if (name === "cut") { let n = 0; for (const t of w.things) if (t && t.alive && t.kind === K_TREE) { removeThing(w, t); sim.count.plantDeaths.cut++; n++; } note.cut = n; }
      if (name === "nopred") { let n = 0; for (const a of [...sim.animals]) if (HUNTERS.includes(a.sp)) { killAnimal(sim, a, "player"); n++; } note.killed = n; }
      if (name === "noprey") { let n = 0; for (const a of [...sim.animals]) if (PREY.includes(a.sp)) { killAnimal(sim, a, "player"); n++; } note.killed = n; }
    }
  }
  // Nothing spawns: every animal alive is a founder or has a mother, and the head counts add up from births and deaths alone.
  const t = sim.total, c = sim.count;
  let births = 0, deaths = 0;
  for (const k of SPECIES_KEYS) { births += t.births[k] + c.births[k]; for (const cause in t.deaths[k]) deaths += t.deaths[k][cause]; for (const cause in c.deaths[k]) deaths += c.deaths[k][cause]; }
  const seeded = t.seeded.tree + t.seeded.bush + c.seeded.tree + c.seeded.bush;
  let plantDeaths = 0; for (const k in t.plantDeaths) plantDeaths += t.plantDeaths[k] + c.plantDeaths[k];
  const audit = {
    allHaveMothers: mothers(),
    animals: { start: start.animals, births, deaths, expected: start.animals + births - deaths, actual: sim.animals.filter((a) => a.alive).length },
    plants: { start: start.plants, seeded, died: plantDeaths, expected: start.plants + seeded - plantDeaths, actual: w.thingCount[K_TREE] + w.thingCount[K_BUSH] },
  };
  return { name, seed, days, note, rows, audit };
}

if (process.argv[2] === "one") {
  process.stdout.write(JSON.stringify(runOne(process.argv[3], +process.argv[4], +process.argv[5])));
} else {
  const saved = process.argv[2] === "report" ? JSON.parse(readFileSync(new URL("../reports/lab.json", import.meta.url), "utf8")) : null;
  const seed = saved ? saved.seed : +(process.argv[2] || 1);
  const jobs = [["baseline", seed, 90], ["cut", seed, 45], ["fire", seed, 45], ["nopred", seed, 90], ["noprey", seed, 30], ["withprey", seed, 30],
    ["baseline", seed + 1, 30], ["baseline", seed + 2, 30], ["baseline", seed + 3, 30]];
  const self = fileURLToPath(import.meta.url);
  const results = saved ? saved.results : await Promise.all(jobs.map(([n, s, d]) => new Promise((res, rej) => {
    const ch = spawn(process.execPath, [self, "one", n, String(s), String(d)]);
    let out = ""; ch.stdout.on("data", (b) => (out += b)); ch.stderr.on("data", (b) => process.stderr.write(b));
    ch.on("close", (code) => (code === 0 ? res(JSON.parse(out)) : rej(new Error(n + " failed"))));
  })));
  const R = {}; for (const r of results) R[r.name + (r.name === "baseline" ? r.seed : "")] = r;
  const base = R["baseline" + seed];
  const sum = (row, keys) => keys.reduce((t, k) => t + row.pop[k], 0);
  const died = (r, from, to, sps, causes) => { let n = 0; for (const row of r.rows) if (row.day > from && row.day <= to) for (const sp of sps) for (const c in row.deaths[sp]) if (!causes || causes.includes(c)) n += row.deaths[sp][c]; return n; };
  const born = (r, from, to, sps) => { let n = 0; for (const row of r.rows) if (row.day > from && row.day <= to) for (const sp of sps) n += row.births[sp]; return n; };
  const at = (r, day) => r.rows.find((x) => x.day === day) || r.rows[r.rows.length - 1];
  const L = [];
  const table = (head, lines) => { L.push("| " + head.join(" | ") + " |", "|" + head.map(() => "---").join("|") + "|"); for (const l of lines) L.push("| " + l.join(" | ") + " |"); L.push(""); };
  const verdicts = [];
  const verdict = (name, ok, text) => { verdicts.push({ name, ok, text }); L.push((ok ? "**Holds.** " : "**Does not hold.** ") + text, ""); };

  L.push("# Living island: proof runs", "", `Seed ${seed}. One game day is 6000 simulation steps (10 real minutes at normal speed). No player input in any run.`,
    "Every number below is printed by `node tools/lab.mjs`; nothing here is typed by hand.", "");
  L.push("## 1. The island alone for 30 days", "", "Animals alive at the end of each day, mean grass cover (0 to 1) and fruit hanging on the island.", "");
  table(["day", ...SPECIES_KEYS, "grass", "fruit"], base.rows.slice(0, 30).map((r) => [r.day, ...SPECIES_KEYS.map((k) => r.pop[k]), r.grass.toFixed(2), r.fruit]));
  const span = (r, n) => SPECIES_KEYS.map((k) => { const v = r.rows.slice(0, n).map((x) => x.pop[k]); return { k, first: v[0], min: Math.min(...v), max: Math.max(...v), last: v[v.length - 1] }; });
  const lim = (s) => s.every((x) => x.min >= 2) && s.every((x) => x.max <= 3 * x.first);
  L.push("Range over the 30 days, and over 60 days on the same island:", "");
  const s30 = span(base, 30), s60 = span(base, 60);
  table(["species", "day 1", "min (30 d)", "max (30 d)", "day 30", "min (60 d)", "max (60 d)", "day 60"], s30.map((x, n) => [x.k, x.first, x.min, x.max, x.last, s60[n].min, s60[n].max, s60[n].last]));
  L.push("Three other islands (seeds " + [seed + 1, seed + 2, seed + 3].join(", ") + "), 30 days each, lowest to highest count:", "");
  table(["species", ...[1, 2, 3].map((n) => "seed " + (seed + n))], SPECIES_KEYS.map((k, n) => [k, ...[1, 2, 3].map((o) => { const s = span(R["baseline" + (seed + o)], 30)[n]; return s.min + " to " + s.max + " (ends " + s.last + ")"; })]));
  const others = [1, 2, 3].map((o) => lim(span(R["baseline" + (seed + o)], 30)));
  verdict("baseline", lim(s30) && others.every(Boolean), `Test: over 30 days no species falls below 2 animals and none exceeds 3 times its day-1 count. Seed ${seed}: ${lim(s30) ? "pass" : "fail"}. Seeds ${seed + 1} to ${seed + 3}: ${others.map((o) => (o ? "pass" : "fail")).join(", ")}. Over 60 days on seed ${seed}: ${lim(s60) ? "pass" : "fail"}.`);

  const days = (r, list) => list.filter((d) => d <= r.days);
  L.push("## 2. All fruit trees cut", "", `At the end of day ${AT}, every tree on the island is removed (${R.cut.note.cut} trees). Bushes are left standing.`, "");
  table(["day", "monkeys", "(untouched)", "hornbills", "(untouched)", "fruit", "(untouched)"], days(R.cut, [10, 12, 14, 16, 18, 20, 25, 30, 35, 40, 45]).map((d) => [d, at(R.cut, d).pop.monkey, at(base, d).pop.monkey, at(R.cut, d).pop.hornbill, at(base, d).pop.hornbill, at(R.cut, d).fruit, at(base, d).fruit]));
  { const win = R.cut.rows.filter((r) => r.day > AT && r.day <= AT + 20);
    const worst = win.reduce((m, r) => (sum(r, FRUGI) / Math.max(1, sum(at(base, r.day), FRUGI)) < sum(m, FRUGI) / Math.max(1, sum(at(base, m.day), FRUGI)) ? r : m), win[0]);
    const a = sum(worst, FRUGI), b = sum(at(base, worst.day), FRUGI), h = died(R.cut, AT, 45, FRUGI, ["hunger"]), hb = died(base, AT, 45, FRUGI, ["hunger"]);
    verdict("cut", a < 0.5 * b && h >= 3 * Math.max(1, hb), `Worst day in the 20 days after the cut: day ${worst.day}, ${a} fruit eaters left (${worst.pop.monkey} monkeys, ${worst.pop.hornbill} hornbills) against ${b} on the untouched island that day. Fruit eaters dead of hunger from day ${AT} to 45: ${h} with the trees cut, ${hb} untouched. On day 45: ${sum(at(R.cut, 45), FRUGI)} against ${sum(at(base, 45), FRUGI)}; trees standing again by then: ${at(R.cut, 45).trees}. Test: at the worst day fewer than half as many fruit eaters as on the untouched island, and at least 3 times the hunger deaths.`); }

  L.push("## 3. Fire", "", `Day ${AT + 1} is kept dry and at midday fire is lit in ${R.fire.note.lit} places. Rain is allowed again from the middle of day ${AT + 2}.`, "");
  table(["day", "tiles burned so far", "trees", "bushes", "grass", ...SPECIES_KEYS], days(R.fire, [10, 11, 12, 13, 15, 20, 25, 30, 35, 40, 45]).map((d) => { const r = at(R.fire, d); return [d, r.burned, r.trees, r.bushes, r.grass.toFixed(2), ...SPECIES_KEYS.map((k) => r.pop[k])]; }));
  { const f = died(R.fire, AT, 45, SPECIES_KEYS, ["fire"]), before = at(R.fire, AT), low = at(R.fire, AT + 3), end = at(R.fire, 45), b = born(R.fire, AT + 3, 45, SPECIES_KEYS);
    const tot = (r) => sum(r, SPECIES_KEYS);
    verdict("fire", low.burned > 500 && f > 0 && R.fire.audit.allHaveMothers && R.fire.audit.animals.expected === R.fire.audit.animals.actual,
      `Burned: ${end.burned} tiles of ${W * H}. Trees ${before.trees} to ${low.trees}, bushes ${before.bushes} to ${low.bushes} within three days. Animals killed by fire: ${f}. All animals: ${tot(before)} before, ${tot(low)} three days later, ${tot(end)} on day 45, with ${b} births in between. Head count check: ${R.fire.audit.animals.start} founders + ${R.fire.audit.animals.births} births - ${R.fire.audit.animals.deaths} deaths = ${R.fire.audit.animals.expected}; alive at the end: ${R.fire.audit.animals.actual}. Test: more than 500 tiles burn, animals die in the fire, and every animal alive at the end is a founder or was born to a mother.`); }

  L.push("## 4. All predators killed", "", `At the end of day ${AT}, every leopard and crocodile is killed (${R.nopred.note.killed} animals).`, "");
  table(["day", "prey", "(untouched)", "grass", "(untouched)", "hunger deaths that day", "(untouched)"], days(R.nopred, [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90]).map((d) => { const r = at(R.nopred, d), b = at(base, d); return [d, sum(r, PREY), sum(b, PREY), r.grass.toFixed(2), b.grass.toFixed(2), died(R.nopred, d - 1, d, PREY, ["hunger"]), died(base, d - 1, d, PREY, ["hunger"])]; }));
  { const tot = (r) => sum(r, PREY);
    const win = (R0, from, to) => R0.rows.filter((r) => r.day > from && r.day <= to);
    const boom = win(R.nopred, AT, AT + 15), peak = Math.max(...boom.map(tot)), peakDay = boom.find((r) => tot(r) === peak).day;
    const bPeak = Math.max(...win(base, AT, AT + 15).map(tot));
    const g = Math.min(...win(R.nopred, AT, AT + 25).map((r) => r.grass)), bg = Math.min(...win(base, AT, AT + 25).map((r) => r.grass));
    const bust = win(R.nopred, peakDay, peakDay + 30), low = Math.min(...bust.map(tot)), lowDay = bust.find((r) => tot(r) === low).day;
    const h = died(R.nopred, AT, lowDay, PREY, ["hunger"]), hb = died(base, AT, lowDay, PREY, ["hunger"]);
    const late = Math.max(...win(R.nopred, lowDay, 90).map(tot));
    verdict("nopred", peak >= 1.1 * bPeak && g <= bg - 0.05 && low <= 0.7 * peak && h >= 3 * Math.max(1, hb),
      `Boom: prey reach ${peak} on day ${peakDay} without predators; the untouched island peaks at ${bPeak} in the same 15 days. Stripped green: lowest grass ${g.toFixed(2)} without predators, ${bg.toFixed(2)} untouched. Crash: prey fall to ${low} by day ${lowDay}, with ${h} dead of hunger since day ${AT} (untouched island: ${hb}). After that, with nothing hunting them, they climb again to ${late} by day 90. Test: a peak at least 10% higher, grass at least 0.05 lower, a fall of 30% or more from the peak, and at least 3 times the hunger deaths.`); }

  { // Read after the fact, so it is a description and not a test.
    const tot = (r) => sum(r, PREY), late = (R0) => R0.rows.filter((r) => r.day > 40 && r.day <= 90);
    const a = late(R.nopred), b = late(base), mx = (rs, f) => Math.max(...rs.map(f)), mn = (rs, f) => Math.min(...rs.map(f));
    L.push(`Not a test, read after the result was known: from day 41 to 90 the prey swing between ${mn(a, tot)} and ${mx(a, tot)} without predators and between ${mn(b, tot)} and ${mx(b, tot)} on the untouched island; the lowest grass is ${mn(a, (r) => r.grass).toFixed(2)} against ${mn(b, (r) => r.grass).toFixed(2)}; prey dead of hunger in those 50 days: ${died(R.nopred, 40, 90, PREY, ["hunger"])} against ${died(base, 40, 90, PREY, ["hunger"])}. Most prey still die of old age in both runs, which is why the boom is small.`, "");
  }

  L.push("## 5. All prey killed", "", `A stand-in human stands still inland at (${R.noprey.note.stood.x}, ${R.noprey.note.stood.y}) and is kept fed, so only the hunters decide what happens. At the end of day ${AT}, every capybara, deer and monkey is killed (${R.noprey.note.killed} animals). The comparison run has the same stand-in and keeps its prey.`, "");
  table(["day", "leopards", "mean leopard hunger", "leopards within 15 tiles", "bites on the human", "(with prey)", "human killed", "(with prey)"], days(R.noprey, [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 30]).map((d) => { const r = at(R.noprey, d), b = at(R.withprey, d); const hit = (x) => Object.values(x.hits).reduce((t, v) => t + v, 0); return [d, r.pop.leopard, r.leoHunger.toFixed(2), r.leoNear, hit(r), hit(b), r.youDied, b.youDied]; }));
  { const hit = (R0) => R0.rows.filter((r) => r.day > AT).reduce((t, r) => t + Object.entries(r.hits).filter(([k]) => HUNTERS.includes(k)).reduce((u, [, v]) => u + v, 0), 0);
    const kills = (R0) => R0.rows.filter((r) => r.day > AT).reduce((t, r) => t + r.youDied, 0);
    const a = hit(R.noprey), b = hit(R.withprey), st = died(R.noprey, AT, 30, HUNTERS, ["hunger"]);
    verdict("noprey", a > b && a > 0, `Bites on the human from day ${AT} to 30: ${a} with no prey, ${b} with prey. The human was killed ${kills(R.noprey)} times with no prey, ${kills(R.withprey)} times with prey. Predators dead of hunger by day 30: ${st}. Leopards left on day 30: ${at(R.noprey, 30).pop.leopard}. Test: the hunters bite the human, and more often than when prey is there.`); }

  L.push("## Nothing spawns", "", "Head counts at the end of each run, from founders, births and deaths alone; plants from the starting stand, sprouted seeds and deaths.", "");
  table(["run", "all animals have a mother or are founders", "animals expected", "animals alive", "plants expected", "plants standing"], results.map((r) => [r.name + " (seed " + r.seed + ")", r.audit.allHaveMothers ? "yes" : "NO", r.audit.animals.expected, r.audit.animals.actual, r.audit.plants.expected, r.audit.plants.actual]));
  const auditOk = results.every((r) => r.audit.allHaveMothers && r.audit.animals.expected === r.audit.animals.actual && r.audit.plants.expected === r.audit.plants.actual);
  verdict("audit", auditOk, "Test: in every run the counts match exactly.");
  L.push("## Summary", "");
  table(["claim", "result"], verdicts.map((v) => [v.name, v.ok ? "holds" : "does not hold"]));
  writeFileSync(new URL("../reports/lab.md", import.meta.url), L.join("\n"));
  writeFileSync(new URL("../reports/lab.json", import.meta.url), JSON.stringify({ seed, verdicts, results }));
  for (const v of verdicts) console.log((v.ok ? "HOLDS  " : "FAILS  ") + v.name + ": " + v.text);
}
