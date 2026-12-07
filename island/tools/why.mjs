// Why is a species not breeding? Tally, on one day, what holds each adult female back.
import { createSim, step } from "../src/core/sim.js";
import { SPECIES, TICKS_PER_DAY } from "../src/core/config.js";
const sim = createSim(+(process.argv[2] || 1), { noPlayer: true });
const days = (process.argv[3] || "20").split(",").map(Number), sp = process.argv[4] || "capybara", S = SPECIES[sp];
for (let d = 1; d <= Math.max(...days); d++) {
  for (let k = 0; k < TICKS_PER_DAY; k++) step(sim);
  if (days.indexOf(d) < 0) continue;
  const A = sim.animals.filter((a) => a.sp === sp), F = A.filter((a) => a.sex === "f" && a.age >= S.mature);
  const M = A.filter((a) => a.sex === "m" && a.age >= S.mature);
  const r = { preg: 0, kids: 0, rest: 0, cond: 0, plenty: 0, ready: 0 };
  for (const f of F) {
    if (f.preg >= 0) r.preg++; else if (f.kids > 0) r.kids++; else if (f.mateCd > 0) r.rest++;
    else if (f.cond < S.breedCond) r.cond++; else if (f.plenty < (S.breedPlenty || 0)) r.plenty++; else r.ready++;
  }
  const avg = (L, k) => (L.reduce((s, a) => s + a[k], 0) / (L.length || 1)).toFixed(2);
  console.log("day", d, sp, "all", A.length, "young", A.filter((a) => a.age < S.mature).length, "F", F.length, "M", M.length, JSON.stringify(r),
    "F cond", avg(F, "cond"), "plenty", avg(F, "plenty"), "hunger", avg(F, "hunger"), "| M ok", M.filter((a) => a.cond >= 0.45 && a.hunger <= 0.6).length,
    "groups", new Set(A.map((a) => a.group)).size);
}
