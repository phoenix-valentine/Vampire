// Time budget: what share of its time does a species spend in each state, over some days?
import { createSim, step } from "../src/core/sim.js";
import { TICKS_PER_DAY, W } from "../src/core/config.js";
const sim = createSim(+(process.argv[2] || 1), { noPlayer: true });
const from = +(process.argv[3] || 10), to = +(process.argv[4] || 12), sp = process.argv[5] || "capybara";
const tally = {}, gl = []; let n = 0;
for (let d = 1; d <= to; d++) {
  for (let k = 0; k < TICKS_PER_DAY; k++) {
    step(sim);
    if (d < from || k % 20) continue;
    for (const a of sim.animals) if (a.sp === sp && a.weaned) {
      tally[a.state] = (tally[a.state] || 0) + 1; n++;
      if (a.state === "graze") gl.push(sim.world.grass[(a.y | 0) * W + (a.x | 0)]);
    }
  }
}
const out = Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + " " + ((100 * v) / n).toFixed(1) + "%").join(", ");
gl.sort((a, b) => a - b);
console.log(sp, "seed", process.argv[2], "days", from, "-", to, "|", out, "| grass under grazers: median", (gl[gl.length >> 1] || 0).toFixed(2), "p10", (gl[(gl.length * 0.1) | 0] || 0).toFixed(2));
