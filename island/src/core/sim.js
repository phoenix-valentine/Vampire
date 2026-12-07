// The whole island in one object, and the one function that moves it forward by a tick.
import {
  W, H, N, DAY, DT, CH, CW, CHN, START_HOUR, SPECIES, SPECIES_KEYS, WATER, WEATHER, GRASS, PLANT, FIRE,
  T_SOIL, T_SAND, K_TREE, K_BUSH,
} from "./config.js";
import { makeRng } from "./rng.js";
import { makeWorld, stepWater, refreshWaterPaths, refreshChunks, stepGrass, stepFire, walkable, tileOf, inMap } from "./world.js";
import { stepPlants } from "./plants.js";
import { addAnimal, newGroup, stepAnimals, findHome } from "./animals.js";
import { makePlayer, stepPlayer, stepShots, hurtPlayer } from "./player.js";

export function lightAt(h) {
  if (h < 5 || h >= 20) return 0;
  if (h < 7) return (h - 5) / 2;
  if (h < 18) return 1;
  return (20 - h) / 2;
}

function emptyCount() {
  const c = { births: {}, deaths: {}, seeded: { tree: 0, bush: 0, grass: 0 }, plantDeaths: { age: 0, drought: 0, fire: 0, cut: 0 }, hunts: { tries: 0, kills: 0 }, matings: 0, poops: 0 };
  for (const k of SPECIES_KEYS) { c.births[k] = 0; c.deaths[k] = {}; }
  return c;
}

export function createSim(seed = 1, opts = {}) {
  const rng = makeRng(seed);
  const sim = {
    seed, rng, tick: 0, time: (START_HOUR / 24) * DAY, day: 1, hour: START_HOUR, light: 1, speed: 1,
    world: null, animals: [], byId: new Map(), groups: new Map(), nextId: 1, nextGroup: 1,
    agrid: [], chunkPrey: new Float32Array(CHN), chunkGroups: new Float32Array(CHN),
    pop: {}, drops: [], structs: [], shots: [], events: [], history: [], heatDirty: false,
    count: emptyCount(), total: emptyCount(), today: {},
    weather: { rain: 0, raining: false, power: 0, until: 0, next: 0, force: null },
    player: null,
  };
  for (let c = 0; c < CHN; c++) sim.agrid.push([]);
  for (const k of SPECIES_KEYS) sim.pop[k] = 0;
  sim.world = makeWorld(seed, rng);
  sim.weather.next = sim.time + rng.exp(WEATHER.dryMean) * DAY * 0.5;
  sim.hurtPlayer = (dmg, by) => hurtPlayer(sim, dmg, by);

  // The player wakes on the southern beach.
  let sx = W / 2, sy = H / 2;
  outer: for (let y = H - 3; y > H / 2; y--) for (let off = 0; off < 30; off++) for (const s of [1, -1]) {
    const x = (W / 2 + off * s) | 0;
    if (walkable(sim.world, y * W + x) && walkable(sim.world, (y - 2) * W + x)) { sx = x + 0.5; sy = y - 1.5; break outer; }
  }
  sim.player = makePlayer(sim, sx, sy);
  if (opts.noPlayer) { sim.player.hidden = true; sim.player.ghost = true; }

  placeFounders(sim);
  sim.history.push(snapshot(sim));
  return sim;
}

// The first animals. Everything born after this has a mother.
function placeFounders(sim) {
  const w = sim.world, rng = sim.rng;
  let taken = [];
  const farFromAll = (x, y, d) => taken.every((t) => Math.hypot(t.x - x, t.y - y) >= d);
  const place = (sp, test, apart) => {
    const S = SPECIES[sp];
    if (S.solitary) taken = [];
    for (let n = 0; n < S.founders; n++) {
      let spot = null;
      for (let k = 0; k < 400 && !spot; k++) {
        const x = rng.range(5, W - 5), y = rng.range(5, H - 5), i = tileOf(x, y);
        if (!walkable(w, i) || w.terrain[i] !== T_SOIL || w.wdist[i] > 30) continue;
        if (Math.hypot(x - sim.player.x, y - sim.player.y) < 14) continue;
        if (!test(x, y, i) || !farFromAll(x, y, k < 250 ? apart : apart * 0.6)) continue;
        spot = { x, y };
      }
      if (!spot) continue;
      taken.push(spot);
      const g = newGroup(sim, sp, spot.x, spot.y);
      const size = rng.between(S.group[0], S.group[1]);
      for (let m = 0; m < size; m++) {
        let x = spot.x, y = spot.y;
        for (let k = 0; k < 10; k++) { const tx = spot.x + rng.range(-2.5, 2.5), ty = spot.y + rng.range(-2.5, 2.5); if (walkable(w, tileOf(tx, ty))) { x = tx; y = ty; break; } }
        const sex = S.solitary ? (n % 2 ? "m" : "f") : m === 0 ? "m" : m === 1 ? "f" : undefined;
        const a = addAnimal(sim, sp, x, y, { group: g.id, founder: true, sex, age: rng.range(S.mature, S.life * (S.solitary ? 0.4 : 0.55)), mateCd: S.solitary ? rng.range(0, 0.5) : undefined });
        if (S.solitary) g.owner = a.id;
        if (a.sex === "f" && !S.solitary && rng() < 0.3) a.preg = rng.range(0.3, 1) * S.gest;
      }
    }
  };
  const chunk = (x, y) => ((y / CH) | 0) * CW + ((x / CH) | 0);
  place("capybara", (x, y, i) => w.wdist[i] <= 3 && w.chunkGrass[chunk(x, y)] > 18, 16);
  place("deer", (x, y, i) => w.wdist[i] > 2 && w.chunkGrass[chunk(x, y)] > 18, 15);
  place("monkey", (x, y) => w.chunkFruit[chunk(x, y)] > 5, 16);
  place("hornbill", (x, y) => w.chunkFruit[chunk(x, y)] > 3, 14);
  place("leopard", () => true, 30);
  // Two crocodiles in each of the largest lakes.
  const lakes = [...w.lakes].sort((a, b) => b.tiles.length - a.tiles.length).slice(0, 3);
  for (const L of lakes) {
    for (let n = 0; n < SPECIES.crocodile.founders; n++) {
      const g = newGroup(sim, "crocodile", L.x, L.y); g.lake = L.id;
      let t = L.tiles[0];
      for (const c of L.tiles) if (w.lakeDepth[c] > w.lakeDepth[t]) t = c;
      const a = addAnimal(sim, "crocodile", (t % W) + 0.5, ((t / W) | 0) + 0.5, { group: g.id, founder: true, sex: n % 2 ? "m" : "f", age: rng.range(6, 24), hunger: rng.range(0.1, 0.5) });
      g.owner = a.id;
    }
  }
}

function stepWeather(sim) {
  const wz = sim.weather, rng = sim.rng;
  const season = 1 + WEATHER.seasonSwing * Math.sin((2 * Math.PI * sim.time) / DAY / WEATHER.seasonDays);
  wz.season = season;
  if (wz.raining) {
    if (sim.time >= wz.until) { wz.raining = false; wz.next = sim.time + Math.min(WEATHER.dryMax, rng.exp(WEATHER.dryMean / season)) * DAY; }
  } else if (sim.time >= wz.next) {
    wz.raining = true; wz.power = rng.range(0.45, 1);
    wz.until = sim.time + Math.min(0.6, Math.max(0.08, rng.exp(WEATHER.rainMean * season))) * DAY;
  }
  const target = wz.force !== null ? wz.force : wz.raining ? wz.power : 0;
  wz.rain += (target - wz.rain) * 0.2;
  if (wz.rain < 0.01) wz.rain = 0;
}

function refreshHeat(sim) {
  const w = sim.world;
  w.heat.fill(0);
  for (const s of sim.structs) {
    if (s.kind !== "campfire" || s.fuel <= 0) continue;
    const x0 = s.x | 0, y0 = s.y | 0;
    for (let ay = -4; ay <= 4; ay++) for (let ax = -4; ax <= 4; ax++) {
      if (ax * ax + ay * ay > 18 || !inMap(x0 + ax, y0 + ay)) continue;
      w.heat[(y0 + ay) * W + x0 + ax] = 1;
    }
  }
  sim.heatDirty = false;
}

export function snapshot(sim) {
  const w = sim.world;
  let m = 0, g = 0, n = 0;
  for (let k = 0; k < w.order.length; k++) { const i = w.order[k]; if (w.cap[i] >= 1 && w.wat[i] === 0) { m += w.moist[i]; g += w.grass[i]; n++; } }
  let fruit = 0, mature = 0;
  for (const t of w.things) if (t && t.alive && (t.kind === K_TREE || t.kind === K_BUSH)) { fruit += t.fruit + t.fallen; if (t.kind === K_TREE && t.grown >= PLANT.tree.mature) mature++; }
  const c = sim.count;
  const snap = {
    day: sim.day, pop: { ...sim.pop }, grass: g / n, moist: m / n, fruit, trees: w.thingCount[K_TREE], fruiting: mature, bushes: w.thingCount[K_BUSH],
    water: w.waterTiles, rainDay: sim.rainToday || 0, burned: w.burnedTotal,
    births: { ...c.births }, deaths: JSON.parse(JSON.stringify(c.deaths)), seeded: { ...c.seeded }, plantDeaths: { ...c.plantDeaths },
    hunts: { ...c.hunts }, you: { ...sim.today },
  };
  return snap;
}

function endOfDay(sim) {
  sim.history.push(snapshot(sim));
  const c = sim.count, t = sim.total;
  for (const k of SPECIES_KEYS) { t.births[k] += c.births[k]; for (const cause in c.deaths[k]) t.deaths[k][cause] = (t.deaths[k][cause] || 0) + c.deaths[k][cause]; }
  for (const k in c.seeded) t.seeded[k] += c.seeded[k];
  for (const k in c.plantDeaths) t.plantDeaths[k] += c.plantDeaths[k];
  t.hunts.tries += c.hunts.tries; t.hunts.kills += c.hunts.kills; t.matings += c.matings; t.poops += c.poops;
  sim.count = emptyCount(); sim.today = {}; sim.rainToday = 0;
}

const WATER_TICKS = Math.round(WATER.step / DT), GRASS_PER_TICK = Math.ceil(N / (GRASS.step / DT));
const FIRE_TICKS = Math.round(FIRE.step / DT), PLANT_TICKS = PLANT.step / DT;

export function step(sim) {
  const w = sim.world;
  sim.tick++; sim.time += DT;
  const dayNow = Math.floor(sim.time / DAY) + 1;
  sim.hour = ((sim.time % DAY) / DAY) * 24;
  sim.light = lightAt(sim.hour);
  if (dayNow !== sim.day) { endOfDay(sim); sim.day = dayNow; }
  if (sim.tick % 10 === 0) { stepWeather(sim); sim.rainToday = (sim.rainToday || 0) + sim.weather.rain / (DAY); }
  if (sim.tick % WATER_TICKS === 0) {
    stepWater(w, sim.weather.rain, sim.light, WATER.step / DAY);
    if (w.waterDirty && sim.tick % (WATER_TICKS * 2) === 0) refreshWaterPaths(w);
  }
  stepGrass(w, sim.rng, GRASS_PER_TICK);
  stepPlants(sim, Math.ceil(w.things.length / PLANT_TICKS));
  if (w.burning.length && sim.tick % FIRE_TICKS === 0) stepFire(w, sim.rng, sim.weather.rain, () => { sim.count.plantDeaths.fire++; });
  if (sim.tick % 30 === 0) refreshChunks(w);
  if (sim.heatDirty) refreshHeat(sim);
  stepAnimals(sim);
  if (!sim.player.ghost) stepPlayer(sim);
  if (sim.shots.length) stepShots(sim);
  if (sim.tick % 10 === 0) {
    const drops = sim.drops;
    for (let k = drops.length - 1; k >= 0; k--) {
      const d = drops[k]; d.ttl -= 1;
      if (d.ttl <= 0 || (d.kind === "carcass" && d.meat <= 0.05)) { drops[k] = drops[drops.length - 1]; drops.pop(); }
    }
    for (const s of sim.structs) if (s.kind === "campfire" && s.fuel > 0) { s.fuel -= 1 / DAY; if (s.fuel <= 0) { s.fuel = 0; sim.heatDirty = true; } }
  }
}

export function run(sim, ticks) { for (let k = 0; k < ticks; k++) step(sim); }

// A number that changes if anything in the island changes: used to prove the same seed gives the same history.
export function fingerprint(sim) {
  let h = 2166136261 >>> 0;
  const mix = (v) => { h ^= Math.floor(v * 1000) & 0xffffffff; h = Math.imul(h, 16777619) >>> 0; };
  for (const a of sim.animals) { mix(a.x); mix(a.y); mix(a.hunger); mix(a.id); }
  const w = sim.world;
  for (let i = 0; i < N; i += 7) { mix(w.grass[i]); mix(w.moist[i]); }
  mix(w.thingCount[K_TREE]); mix(w.thingCount[K_BUSH]); mix(sim.time);
  return h;
}

export { findHome };
