// Headless run: node island2/tools/lab.mjs [days=12] [seed=1] [--map]
import { Sim, W, H, DAY } from "../src/sim.js";
const days = +process.argv[2] || 12, seed = +process.argv[3] || 1;
let t0 = Date.now();
const s = new Sim(seed);
console.log("gen ms", Date.now() - t0, "land", s.landList.length, "plants", s.plants.length, "groups", s.groups.length, "player", s.player.x | 0, s.player.y | 0);
const line = () => {
  let wt = 0, green = 0, gray = 0, wsum = 0;
  for (const i of s.landList) { if (s.water[i] > 0.005) wt++; wsum += s.water[i]; if (s.grass[i] > 0.25) { if (s.gh[i] > 0.5) green++; else gray++; } }
  const c = s.counts(), pc = { guava: 0, fig: 0, palm: 0 }; for (const p of s.plants) pc[p.k]++;
  console.log(`day ${s.dayNum} ${s.hour.toFixed(0)}h dry ${s.dry.toFixed(2)} | goat ${c.goat} pig ${c.pig} monkey ${c.monkey} leopard ${c.leopard} groups ${s.groups.length} | green ${(green / s.landList.length * 100).toFixed(0)}% gray ${(gray / s.landList.length * 100).toFixed(0)}% water ${wt} (${wsum.toFixed(1)}) storms ${s.storms.length} | guava ${pc.guava} fig ${pc.fig} palm ${pc.palm}`);
};
line();
if (process.argv.includes("--map")) {
  for (let y = 0; y < H; y += 4) { let r = ""; for (let x = 0; x < W; x += 2) { const i = y * W + x; r += s.sea[i] ? " " : s.water[i] > 0.2 ? "O" : s.water[i] > 0.005 ? "~" : s.rock[i] ? "^" : s.sand[i] ? "." : s.objAt[i] >= 0 && s.objs[s.objAt[i]].k === "fig" ? "F" : s.grass[i] > 0.25 ? (s.gh[i] > 0.5 ? "," : "-") : "_"; } console.log(r); }
  for (const g of s.groups) console.log(g.sp, g.hx | 0, g.hy | 0, g.members.length);
}
t0 = Date.now();
for (let d = 0; d < days * 2; d++) { for (let k = 0; k < DAY / 2; k++) { s.step(); s.out.length = 0; } line(); }
console.log("ms per tick", ((Date.now() - t0) / (days * DAY)).toFixed(3), JSON.stringify(s.stats));
