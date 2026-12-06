// Automated checks of the island's rules. Each one maps to a "Test:" line in the design document.
//   node island/tools/check.mjs [--quick]
import { Sim, W, DAY, YEAR_DAYS } from "../src/sim.js";

let failed = 0;
const ok = (name, pass, detail) => { console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`); if (!pass) failed++; };
const run = (s, ticks) => { for (let t = 0; t < ticks; t++) s.step(); };
const sum = (arr) => { let v = 0; for (let i = 0; i < arr.length; i++) v += arr[i]; return v; };

// 1. same island number, same history
{
  const a = new Sim(5), b = new Sim(5);
  run(a, 2 * DAY); run(b, 2 * DAY);
  ok("same number gives the same island and the same history", JSON.stringify(a.counts()) === JSON.stringify(b.counts()) && sum(a.water) === sum(b.water) && sum(a.grass) === sum(b.grass));
}

// stream helpers
function streamPath(s, k) {
  const path = [];
  for (let i = s.springs[k], n = 0; n < 200 && !s.sea[i]; n++) {
    path.push(i);
    let best = i;
    for (const d of [-1, 1, -W, W]) if ((s.sea[i + d] ? 0 : s.h[i + d] + s.water[i + d]) < (s.sea[best] ? 0 : s.h[best] + s.water[best])) best = i + d;
    if (best === i) break;
    i = best;
  }
  return path;
}

// 2. stage 1: dig a ditch and the grass follows it
{
  const mk = () => { const s = new Sim(1); run(s, 9 * DAY); return s; };
  const a = mk(), b = mk();
  let done = null;
  outer: for (let k = 0; k < 3; k++) {
    const path = streamPath(a, k);
    for (let n = 4; n < path.length - 2; n++) {
      const s0 = path[n];
      if (a.water[s0] < 0.004) continue;
      const bed = Math.min(a.h[s0], a.h[path[n + 1]]); // water takes the lowest way out, so the ditch must start below the stream bed
      if (bed < 1.2) continue;
      for (const d of [-1, 1, -W, W]) {
        if (s0 + d === path[n + 1] || s0 + d === path[n - 1]) continue;
        let dry = 0, good = true;
        for (let q = 1; q <= 12; q++) { const t = s0 + d * q; if (a.sea[t] || a.sand[t] || a.rock[t] || a.water[t] > 0.003) { good = false; break; } if (q >= 5 && a.moist[t] < 0.15) dry++; }
        if (good && dry >= 7) { done = { s0, d, bed }; break outer; }
      }
    }
  }
  if (!done) ok("dig a ditch and the grass follows it", false, "no dry ground beside a stream found to test on");
  else {
    const { s0, d, bed } = done, band = [];
    for (let q = 1; q <= 12; q++) {
      const t = s0 + d * q;
      if (a.plantAt[t]) a.cut(t);
      while (a.h[t] > bed - 0.15 - 0.05 * q && a.dig(t).ok);
      const side = Math.abs(d) === 1 ? W : 1;
      if (q >= 5) for (const o of [-2, -1, 1, 2]) band.push(t + o * side);
    }
    const before = band.filter((t) => a.moist[t] > 0.22).length;
    run(a, 2.7 * DAY); run(b, 2.7 * DAY);
    const green = (s) => band.filter((t) => s.grass[t] > 0.05 && s.gh[t] > 0.5).length, wet = (s) => band.filter((t) => s.moist[t] > 0.22).length;
    ok("dig a ditch: the soil beside it turns wet", wet(a) >= band.length * 0.6 && wet(b) <= band.length * 0.3, `wet tiles beside the ditch ${before} before, ${wet(a)} of ${band.length} after three dry days, ${wet(b)} with no ditch`);
    ok("dig a ditch: the grass follows it", green(a) >= green(b) + 6, `green tiles beside the ditch ${green(a)}, with no ditch ${green(b)}`);
  }
}

// 3. dam a stream: water stands above, the bed below runs dry
{
  const s = new Sim(1);
  run(s, DAY);
  let tested = false;
  for (let k = 0; k < 3 && !tested; k++) {
    const path = streamPath(s, k);
    for (let n = 5; n < path.length - 8; n++) {
      const t = path[n], dir = path[n + 1] - t;
      if (path[n + 2] - path[n + 1] !== dir || path[n + 3] - path[n + 2] !== dir || t - path[n - 1] !== dir) continue; // a straight reach
      const below = [path[n + 1], path[n + 2], path[n + 3]];
      if (below.some((q) => s.water[q] < 0.004)) continue;
      const side = Math.abs(dir) === 1 ? W : 1;
      const wall = [-3, -2, -1, 0, 1, 2, 3].map((o) => t + o * side);
      for (let q = 1; q <= 4; q++) wall.push(t - dir * q - 3 * side, t - dir * q + 3 * side); // two arms uphill, so the water cannot walk round the ends
      for (const q of wall) { if (s.plantAt[q]) s.cut(q); for (let r = 0; r < 4; r++) s.raise(q); }
      run(s, 600);
      const dryBelow = below.filter((q) => s.water[q] < 0.003).length, above = Math.max(s.water[path[n - 1]], s.water[path[n - 2]]);
      ok("dam a stream: water stands above it and the bed below runs dry", dryBelow === 3 && above > 0.03, `dry tiles just below ${dryBelow} of 3, depth above ${above.toFixed(2)} (stream depth was about 0.01)`);
      tested = true;
      break;
    }
  }
  if (!tested) ok("dam a stream: water stands above it and the bed below runs dry", false, "no straight reach of stream found to test on");
}

// 4. fire runs wild in the dry season and fizzles in the wet season
{
  const burn = (day) => {
    const s = new Sim(1);
    run(s, day * DAY);
    s.storms.length = 0;
    const spots = s.landList.filter((i) => s.grass[i] > 0.3 && s.wdist[i] > 8 && !s.plantAt[i]);
    for (let k = 0; k < 5; k++) s.ignite(spots[Math.floor((spots.length * (k + 0.5)) / 5)]);
    for (let t = 0; t < 400; t++) { s.storms.length = 0; s.step(); }
    return s.stats.burned;
  };
  const dry = burn(10.5), wet = burn(2.5);
  ok("fire runs wild in the dry season and stays small in the wet season", dry > 150 && wet < dry / 5, `tiles burned from five sparks: dry season ${dry}, wet season ${wet}`);
}

// 5. stages 2 to 4: the food web holds without help, and groves plant themselves
if (!process.argv.includes("--quick")) {
  const years = 10;
  for (const seed of [1, 2, 3, 4]) {
    const s = new Sim(seed);
    const low = { goat: 1e9, pig: 1e9, monkey: 1e9, leopard: 1e9 }, high = { goat: 0, pig: 0, monkey: 0, leopard: 0 };
    let bad = false;
    for (let t = 1; t <= years * YEAR_DAYS * DAY; t++) {
      s.step();
      if (t % DAY === 0) { const c = s.counts(); for (const k in c) { low[k] = Math.min(low[k], c[k]); high[k] = Math.max(high[k], c[k]); } }
    }
    for (const a of s.animals) if (!Number.isFinite(a.x + a.y + a.hunger + a.thirst)) bad = true;
    if (!Number.isFinite(sum(s.water) + sum(s.moist) + sum(s.grass))) bad = true;
    const span = Object.keys(low).map((k) => `${k} ${low[k]}-${high[k]}`).join(", ");
    ok(`island ${seed}: all four animals still alive after ${years} years with no help`, Object.values(low).every((v) => v > 0), span);
    ok(`island ${seed}: populations move in waves`, high.goat >= low.goat * 1.5 && high.pig >= low.pig * 1.5, `lowest to highest count over the ${years} years`);
    ok(`island ${seed}: new plants grew from seeds in dung`, s.stats.dungSprouts > 20, `${s.stats.dungSprouts} sprouts from dung`);
    ok(`island ${seed}: no broken numbers`, !bad);
  }
}
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks pass");
process.exit(failed ? 1 : 0);
