// Rule checks for the second prototype: node island2/tools/check.mjs [--quick]
import { Sim, W, H, DAY } from "../src/sim.js";
let fails = 0;
const ok = (name, pass, note = "") => { console.log(`${pass ? "PASS" : "FAIL"}  ${name}${note ? "  (" + note + ")" : ""}`); if (!pass) fails++; };
const run = (s, n) => { for (let k = 0; k < n; k++) { s.step(); s.out.length = 0; } };
const sig = (s) => { let a = 0; for (let i = 0; i < W * H; i += 7) a = (a * 31 + Math.round(s.water[i] * 1e4) + Math.round(s.grass[i] * 100)) % 1000000007; for (const x of s.animals) a = (a * 31 + Math.round(x.x * 100)) % 1000000007; return a; };
{ const a = new Sim(1), b = new Sim(1); run(a, 800); run(b, 800); ok("same number gives the same island and the same history", sig(a) === sig(b)); }

// stream tiles with dry open ground to the south
// dig a line south from stream tile i the way a player would: each tile until it is lower than the stream's surface
function digLine(s, i, n) {
  const p = s.player, surf = s.h[i] + s.water[i]; p.tools.shovel = true; let digs = 0;
  p.dead = false; p.hp = 100; p.hunger = 0; p.thirst = 0; // the checks are about the island, not about staying fed
  for (let k = 1; k <= n; k++) for (let d = 0; d < 4; d++) { p.cd = 0; p.held = "shovel"; s.useAt(i % W, ((i / W) | 0) + k); digs++; if (s.h[i + k * W] < surf - 0.04) break; }
  return digs;
}
function spots(s, n) {
  const out = [];
  for (const i of s.landList) {
    if (!(s.water[i] > 0.008 && s.water[i] < 0.1)) continue;
    let free = true; for (let k = 1; k <= 9; k++) { const j = i + k * W; if (s.sea[j] || s.water[j] > 0.002 || s.objAt[j] >= 0 || s.rock[j] || s.sand[j]) free = false; for (const d of [-1, 1]) if (s.water[j + d] > 0.002) free = false; }
    if (free && !out.some((o) => Math.abs((o % W) - (i % W)) + Math.abs(((o / W) | 0) - ((i / W) | 0)) < 12)) out.push(i);
    if (out.length >= n) break;
  }
  return out;
}
{ // ditches: one dig deep, six tiles long, led south off a stream, at eight places
  const s = new Sim(1); run(s, 200);
  const S = spots(s, 8); let caught = 0, wetAll = 0;
  let digs = 0; for (const i of S) digs += digLine(s, i, 6);
  run(s, 1200);
  for (const i of S) { let wet = 0; for (let k = 1; k <= 6; k++) if (s.water[i + k * W] > 0.004) wet++; if (wet >= 4) caught++; wetAll += wet; }
  ok("a ditch dug lower than the stream, led off it, fills with water", caught >= Math.ceil(S.length * 0.75), `${caught} of ${S.length} ditches filled, ${wetAll} of ${S.length * 6} dug tiles hold water after 2 minutes; ${(digs / S.length / 6).toFixed(1)} digs a tile`);
  const told = s.sites.filter((q) => q.kind === "ditch" && q.said.flood2).length;
  ok("the journal reports water entering the ditch", told >= 1, `${told} of ${s.sites.filter((q) => q.kind === "ditch").length} ditch sites told`);
}
{ // a ditch in the dry season: soil and grass beside it, against the same place with no ditch
  const mk = (dig) => { const s = new Sim(1); run(s, Math.round(DAY * 2.9)); const S = spots(s, 60).filter((i) => s.moist[i + 7 * W] < 0.25).slice(0, 3); if (dig) for (const i of S) digLine(s, i, 9); run(s, Math.round(DAY * 0.55)); let wet = 0, green = 0, n = 0; for (const i of S) for (let k = 5; k <= 9; k++) for (const d of [-2, -1, 1, 2]) { const j = i + k * W + d; n++; if (s.moist[j] > 0.3) wet++; if (s.grass[j] > 0.2 && s.gh[j] > 0.5) green++; } return { wet, green, n, sites: s.sites }; };
  const a = mk(true), b = mk(false);
  ok("dry season: the soil beside a new ditch turns wet", a.wet > b.wet + a.n * 0.4, `wet tiles beside it ${a.wet} of ${a.n}, with no ditch ${b.wet}`);
  ok("dry season: the grass follows the ditch", a.green > b.green + a.n * 0.3, `green tiles beside it ${a.green} of ${a.n}, with no ditch ${b.green}`);
  ok("the journal tells the player what the ditch did", a.sites.some((q) => q.said.green8 || q.said.wet8), a.sites.map((q) => q.log.map((l) => l.t).join(" | ")).join(" || ").slice(0, 300));
}
{ // dams: at eight places, a wall of earth across the stream valley, seven wide and two steps high
  const s = new Sim(1); run(s, 200);
  const S = []; for (const i of s.landList) if (s.water[i] > 0.008 && s.water[i] < 0.1 && !S.some((o) => Math.abs((o % W) - (i % W)) + Math.abs(((o / W) | 0) - ((i / W) | 0)) < 25)) S.push(i);
  S.length = Math.min(S.length, 8);
  const p = s.player; p.inv.earth = 999; p.x = 5; p.y = 5;
  for (const i of S) {
    let b = -1, bs = 1e9; for (const d of [-1, 1, -W, W]) if (s.water[i + d] > 0.004 && s.h[i + d] < s.h[i] && s.h[i + d] < bs) { bs = s.h[i + d]; b = i + d; }
    if (b < 0) continue;
    const dx = (b % W) - (i % W), dy = ((b / W) | 0) - ((i / W) | 0), bx = b % W, by = (b / W) | 0;
    for (let r = 0; r < 2; r++) for (let k = -3; k <= 3; k++) { p.cd = 0; p.held = "earth"; s.useAt(bx + (dy ? k : 0), by + (dx ? k : 0)); }
  }
  run(s, 2500);
  const ponds = S.map((i) => { let n = 0; for (let yy = -8; yy <= 8; yy++) for (let xx = -8; xx <= 8; xx++) if (s.water[i + yy * W + xx] > 0.15) n++; return n; });
  const held = ponds.filter((n) => n >= 4).length, dams = s.sites.filter((q) => q.kind === "dam");
  ok("dam a stream: a pond stands behind it at most places", held >= S.length / 2, `${held} of ${S.length} dams hold a pond of 4 tiles or more; pond sizes ${ponds.join(", ")}`);
  ok("the journal reports the dams", dams.filter((q) => Object.keys(q.said).length > 0).length >= dams.length / 2, dams.length ? dams[0].log.map((l) => l.t).join(" | ") : "no dam site");
}
{ // fire by season
  const burn = (days) => { const s = new Sim(1); run(s, Math.round(DAY * days)); const L = s.landList.filter((i) => s.grass[i] > 0.5 && s.bias[i] > 0.5 && s.bias[i] < 0.8); for (let k = 0; k < 5; k++) s.ignite(L[Math.floor(L.length * (k + 0.5) / 5)], true); run(s, 1500); return s.stats.burned + s.burning.length; };
  const wet = burn(0.2), dry = burn(2.6);
  ok("fire runs in the dry season and dies in the wet season", dry > wet * 5 && dry > 100, `tiles burned from five sparks: dry season ${dry}, wet season ${wet}`);
}
if (!process.argv.includes("--quick")) for (const seed of [1, 2, 3]) {
  const s = new Sim(seed), lo = { goat: 1e9, pig: 1e9, monkey: 1e9, leopard: 1e9 }, hi = { goat: 0, pig: 0, monkey: 0, leopard: 0 }; let crowd = 0, samples = 0, bad = false;
  for (let d = 0; d < 18 * 4; d++) {
    run(s, DAY / 4);
    const c = s.counts(); for (const k in c) { lo[k] = Math.min(lo[k], c[k]); hi[k] = Math.max(hi[k], c[k]); }
    // how often do different kinds stand together? count animals with another species within 3 tiles
    for (const a of s.animals) { samples++; for (const b of s.animals) if (b.sp !== a.sp && a.sp !== "leopard" && b.sp !== "leopard" && Math.abs(a.x - b.x) < 3 && Math.abs(a.y - b.y) < 3) { crowd++; break; } }
    for (const a of s.animals) if (!(a.x === a.x) || !(a.hunger === a.hunger)) bad = true;
  }
  const c = s.counts();
  ok(`island ${seed}: all four animals alive after 18 days with no player`, c.goat > 0 && c.pig > 0 && c.monkey > 0 && c.leopard > 0, Object.keys(lo).map((k) => `${k} ${lo[k]}-${hi[k]}`).join(", "));
  ok(`island ${seed}: no kind explodes or collapses`, hi.goat < 110 && hi.pig < 90 && hi.monkey < 90 && lo.goat >= 10 && lo.pig >= 5 && lo.monkey >= 6);
  ok(`island ${seed}: different kinds keep apart`, crowd / samples < 0.08, `${(crowd / samples * 100).toFixed(1)}% of animal sightings had another kind within 3 steps`);
  ok(`island ${seed}: no broken numbers`, !bad);
}
console.log(fails ? `\n${fails} check(s) failed` : "\nall checks pass");
process.exit(fails ? 1 : 0);
