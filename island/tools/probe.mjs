// Quick look at one island: counts per day and timing.  node tools/probe.mjs <seed> <days> [--map]
import { createSim, step } from "../src/core/sim.js";
import { W, H, TICKS_PER_DAY, SPECIES_KEYS, K_TREE, K_BUSH, T_SEA, T_SAND, T_ROCK } from "../src/core/config.js";
const seed = +(process.argv[2] || 1), days = +(process.argv[3] || 3);
let t0 = Date.now();
const sim = createSim(seed, { noPlayer: true });
const w = sim.world;
console.log("seed", seed, "gen ms", Date.now() - t0, "land", w.landTiles, "lakes", w.lakes.map((l) => l.tiles.length).join(","), "water", w.waterTiles, "things", JSON.stringify(w.thingCount));
if (process.argv.includes("--map")) {
  for (let y = 0; y < H; y += 2) {
    let row = "";
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x, id = w.thingAt[i];
      row += w.terrain[i] === T_SEA ? " " : w.wat[i] === 2 ? "O" : w.wat[i] === 1 ? "~" : id >= 0 && w.things[id].kind === K_TREE ? "T" : id >= 0 && w.things[id].kind === K_BUSH ? "b" : w.terrain[i] === T_ROCK ? "^" : w.terrain[i] === T_SAND ? "." : w.moist[i] > 0.5 ? ":" : ",";
    }
    console.log(row);
  }
}
const row = (s) => `d${String(s.day).padStart(2)} ` + SPECIES_KEYS.map((k) => (k.slice(0, 4) + String(s.pop[k]).padStart(4))).join(" ") + ` | grass ${s.grass.toFixed(2)} moist ${s.moist.toFixed(2)} fruit ${String(s.fruit).padStart(4)} trees ${s.trees} bush ${s.bushes} water ${String(s.water).padStart(4)}`;
console.log(row(sim.history[0]));
t0 = Date.now();
for (let d = 0; d < days; d++) {
  for (let k = 0; k < TICKS_PER_DAY; k++) step(sim);
  const s = sim.history[sim.history.length - 1];
  const by = {};
  for (const k of SPECIES_KEYS) for (const [c, n] of Object.entries(s.deaths[k])) { const key = c === "leopard" || c === "crocodile" ? "eaten" : c === "old age" ? "old" : c; by[key] = (by[key] || 0) + n; }
  console.log(row(s), "| born", SPECIES_KEYS.map((k) => s.births[k]).join("/"), "| died", Object.entries(by).map(([c, n]) => c + n).join(" "), "| hunts", s.hunts.kills + "/" + s.hunts.tries, "| sprout", s.seeded.tree + "/" + s.seeded.bush);
}
console.log("ms/day", ((Date.now() - t0) / days).toFixed(0));
