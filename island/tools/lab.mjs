// Runs the island with no screen and prints how the populations move.
//   node island/tools/lab.mjs [years=6] [seed=1] [--map]
import { Sim, DAY, YEAR_DAYS, W, H } from "../src/sim.js";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const years = Number(args[0] || 6), seed = Number(args[1] || 1);
const t0 = Date.now();
const sim = new Sim(seed);
const land = sim.landList.length;
console.log(`seed ${seed}: land ${land} tiles, sand ${sim.sandList.length}, built in ${Date.now() - t0} ms`);

function map() {
  let out = "";
  for (let y = 14; y < 102; y += 2) {
    for (let x = 18; x < 100; x++) {
      const i = y * W + x;
      let c = " ";
      if (sim.sea[i]) c = " ";
      else if (sim.springs.includes(i)) c = "S";
      else if (sim.water[i] > 0.005) c = "~";
      else if (sim.plantAt[i]) c = sim.plantAt[i].type === "fig" ? "F" : sim.plantAt[i].type === "palm" ? "P" : "g";
      else if (sim.rock[i]) c = "^";
      else if (sim.sand[i]) c = ":";
      else if (sim.grass[i] > 0.1) c = sim.gh[i] > 0.5 ? "," : "'";
      else c = ".";
      out += c;
    }
    out += "\n";
  }
  console.log(out);
}
if (process.argv.includes("--map")) map();

function line() {
  const c = sim.counts(), hs = sim.hist, k = hs.t.length - 1;
  const young = sim.plants.filter((p) => !p.gone && !p.dead && p.growth < 1).length;
  const byType = {};
  for (const p of sim.plants) if (!p.gone && !p.dead && p.growth >= 1) byType[p.type] = (byType[p.type] || 0) + 1;
  console.log(
    `day ${String(sim.dayNum).padStart(3)} ${sim.wetSeason ? "wet" : "dry"} | goat ${String(c.goat).padStart(3)} pig ${String(c.pig).padStart(3)} monkey ${String(c.monkey).padStart(3)} leopard ${String(c.leopard).padStart(2)}` +
      ` | green ${String(hs.green[k]).padStart(2)}% water ${String(hs.water[k]).padStart(3)} | fig ${byType.fig || 0} guava ${byType.guava || 0} palm ${byType.palm || 0} young ${young}` +
      (process.argv.includes("--long") ? ` | kills ${sim.stats.kills} starved ${sim.stats.starved} thirst ${sim.stats.thirst} old ${sim.stats.old} births ${sim.stats.births} dung-sprouts ${sim.stats.dungSprouts}` : "")
  );
}

line();
const total = years * YEAR_DAYS * DAY;
for (let t = 1; t <= total; t++) {
  sim.step();
  if (t % (Number(args[2] || 6) * DAY) === 0) line();
}
if (process.argv.includes("--map")) map();
console.log(JSON.stringify(sim.stats.by));
console.log(`${years} years in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
