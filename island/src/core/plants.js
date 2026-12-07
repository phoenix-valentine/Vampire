// Trees and bushes: they grow from seeds, drink, fruit, age and die. Nothing here creates a plant without a seed.
import { W, H, DAY, T_SOIL, K_TREE, K_BUSH, PLANT } from "./config.js";
import { addThing, removeThing, inMap } from "./world.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function stepPlants(sim, count) {
  const w = sim.world, things = w.things, rng = sim.rng, dtd = PLANT.step / DAY;
  let c = w.plantCursor;
  for (let k = 0; k < count && things.length; k++, c++) {
    if (c >= things.length) c = 0;
    const t = things[c];
    if (!t || !t.alive || (t.kind !== K_TREE && t.kind !== K_BUSH)) continue;
    const P = t.kind === K_TREE ? PLANT.tree : PLANT.bush, i = t.i;
    // Roots reach deeper than grass: a plant feels the average of the last day or two, not the last hour.
    t.wet += (w.moist[i] - t.wet) * Math.min(1, dtd * 0.9);
    const m = t.wet;
    t.age += dtd;
    if (t.age > t.life) { sim.count.plantDeaths.age++; removeThing(w, t); continue; }
    if (m < 0.08) {
      // Long drought kills plants a few at a time, the young first.
      t.stress += dtd;
      if (t.stress > (t.grown >= P.mature ? P.drought : P.drought * 0.5) && rng() < 0.25 * dtd) { sim.count.plantDeaths.drought++; removeThing(w, t); continue; }
    } else if (t.stress > 0) t.stress = Math.max(0, t.stress - dtd * 0.6);
    // Plants pull water out of their own tile, so crowded and dry ground carries fewer of them.
    w.moist[i] = Math.max(0, w.moist[i] - P.drink * dtd * (t.grown >= P.mature ? 1 : 0.4));
    if (t.grown < P.mature) { if (m > 0.2) t.grown += dtd * clamp((m - 0.1) / 0.3, 0.3, 1); continue; }
    if (t.kind === K_BUSH && t.sticks < 2) t.sticks = Math.min(2, t.sticks + dtd * 0.8);
    if (m > P.needs && t.fruit < P.maxFruit) {
      t.prog += P.fruitRate * dtd * clamp((m - 0.1) / 0.2, 0.1, 1);
      if (t.prog >= 1) { t.prog -= 1; t.fruit++; }
    }
    if (P.fall > 0) {
      if (t.fruit > 0 && rng() < P.fall * dtd * t.fruit) { t.fruit--; if (t.fallen < P.maxFallen) t.fallen++; }
      if (t.fallen > 0 && rng() < P.rot * dtd * t.fallen) t.fallen--;
    }
  }
  w.plantCursor = c;
}

// A seed landed on tile i. It becomes a plant only if the ground, the water and the neighbours allow it.
export function dropSeed(sim, kind, i, by) {
  const w = sim.world, rng = sim.rng;
  if (kind === "grass") {
    if (w.cap[i] > 0 && w.wat[i] !== 2 && w.burnt[i] < 0.55 && w.grass[i] < 0.05 && rng() < 0.7) { w.grass[i] = 0.07; sim.count.seeded.grass++; return true; }
    return false;
  }
  const K = kind === "tree" ? K_TREE : K_BUSH, P = kind === "tree" ? PLANT.tree : PLANT.bush;
  if (w.terrain[i] !== T_SOIL || w.wat[i] || w.wall[i] || w.thingAt[i] >= 0 || w.burnt[i] > 0.4) return false;
  if (w.moist[i] < P.sproutAt) return false;
  if (by !== "player" && rng() > P.germ) return false;
  // Competition for light: no tree right next to a tree, and no thicket.
  const x = i % W, y = (i / W) | 0;
  let close = 0, near = 0;
  for (let ay = -2; ay <= 2; ay++) for (let ax = -2; ax <= 2; ax++) {
    const nx = x + ax, ny = y + ay; if (!inMap(nx, ny)) continue;
    const id = w.thingAt[ny * W + nx]; if (id < 0) continue;
    const o = w.things[id]; if (o.kind !== K_TREE && o.kind !== K_BUSH) continue;
    if (Math.abs(ax) <= 1 && Math.abs(ay) <= 1) { if (o.kind === K_TREE || K === K_TREE) close++; else close += 0.5; }
    near++;
  }
  if (close >= 1 || near >= 5) return false;
  const t = addThing(w, K, i, rng);
  t.planted = by === "player"; t.by = by;
  sim.count.seeded[kind]++;
  return t;
}
