// Living Island: the simulation. No drawing and no browser calls in this file,
// so it runs the same in the page and in the headless lab (tools/lab.mjs).
// One tick is 1/600 of a day. All randomness comes from one seeded generator.

export const W = 128, H = 128, N = W * H;
export const DAY = 600, YEAR_DAYS = 12, WET_DAYS = 6;
export const RG = 8, RW = W / RG, RN = RW * RW; // regions of 8 x 8 tiles
const INF = 65535;
const NB4 = [-1, 1, -W, W];
const NB8 = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1];

// Every value here gets a slider in the page.
export const PARAMS = {
  rain: { v: 1, min: 0, max: 3, label: "Rain" },
  spring: { v: 1, min: 0, max: 3, label: "Spring flow" },
  evap: { v: 1, min: 0, max: 3, label: "Drying of soil and water" },
  grassGrow: { v: 1, min: 0, max: 3, label: "Grass growth" },
  fruit: { v: 1, min: 0, max: 3, label: "Fruit growth" },
  appetite: { v: 1, min: 0.3, max: 3, label: "Animal appetite" },
  breeding: { v: 1, min: 0, max: 3, label: "Breeding" },
  leopardSkill: { v: 1, min: 0, max: 2, label: "Leopard hunting skill" },
  fearK: { v: 1, min: 0, max: 3, label: "Fear of predators" },
  fire: { v: 1, min: 0, max: 3, label: "Fire spread" },
  forestRain: { v: 1, min: 0, max: 4, label: "Rain made by forest" },
};

export const PLANT_TYPES = ["guava", "fig", "palm"];
export const PLANTS = {
  guava: { name: "Guava bush", need: 0.15, drought: 0.1, growDays: 9, fruitMax: 4, fruitPerDay: 1.6, wetOnly: true, food: 11, sprout: 0.05, humid: 0.3, shade: 1, lifeDays: 60, wood: 1 },
  fig: { name: "Wild fig", need: 0.38, drought: 0.06, growDays: 20, fruitMax: 8, fruitPerDay: 2.2, wetOnly: false, food: 14, sprout: 0.16, humid: 1, shade: 2, lifeDays: 220, wood: 4 },
  palm: { name: "Coconut palm", need: 0, drought: 0.02, growDays: 14, fruitMax: 3, fruitPerDay: 0.5, wetOnly: false, food: 16, sprout: 0.04, humid: 0.4, shade: 1, lifeDays: 150, wood: 3 },
};

export const SPECIES_LIST = ["goat", "pig", "monkey", "leopard"];
export const SPECIES = {
  goat: { name: "Wild goat", prey: true, speed: 0.07, flee: 0.16, sense: 7, nightVis: 0.5, lifeDays: 60, adultDays: 8, gestDays: 5, litter: [1], coolDays: 10, hungerDays: 3, thirstDays: 2.6, meat: 100, alarmR: 7, alarmAll: false, herdR: 9 },
  pig: { name: "Wild pig", prey: true, speed: 0.06, flee: 0.14, sense: 5, nightVis: 0.7, lifeDays: 55, adultDays: 7, gestDays: 4, litter: [1, 2, 2], coolDays: 8, hungerDays: 3, thirstDays: 2.2, meat: 110, alarmR: 4, alarmAll: false, herdR: 7 },
  monkey: { name: "Macaque", prey: true, speed: 0.08, flee: 0.19, sense: 9, nightVis: 0.45, lifeDays: 90, adultDays: 11, gestDays: 5, litter: [1], coolDays: 10, hungerDays: 3, thirstDays: 2.8, meat: 45, alarmR: 13, alarmAll: true, herdR: 9 },
  leopard: { name: "Clouded leopard", prey: false, speed: 0.075, sprint: 0.23, sense: 10, nightVis: 1, lifeDays: 110, adultDays: 15, gestDays: 8, litter: [1, 1, 2], coolDays: 14, hungerDays: 6, thirstDays: 3, meat: 60, alarmR: 0, herdR: 0 },
};
for (const k in SPECIES) {
  const S = SPECIES[k];
  S.key = k;
  S.hungerRate = 100 / (S.hungerDays * DAY);
  S.thirstRate = 100 / (S.thirstDays * DAY);
  S.adult = S.adultDays * DAY;
  S.gest = Math.round(S.gestDays * DAY);
  S.cool = Math.round(S.coolDays * DAY);
  S.life = S.lifeDays * DAY;
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(rng) {
  const G = 64, g = new Float32Array(G * G);
  for (let i = 0; i < g.length; i++) g[i] = rng();
  const s = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = g[(yi & 63) * G + (xi & 63)], b = g[(yi & 63) * G + ((xi + 1) & 63)];
    const c = g[((yi + 1) & 63) * G + (xi & 63)], d = g[((yi + 1) & 63) * G + ((xi + 1) & 63)];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, y) => {
    let f = 0, amp = 0.5, sum = 0;
    for (let o = 0; o < 4; o++) { f += s(x, y) * amp; sum += amp; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; amp *= 0.5; }
    return f / sum;
  };
}

// Hours of the day (0-24) in which each animal is up and about.
export function isActive(sp, hour) {
  if (sp === "goat") return (hour >= 5 && hour < 11) || (hour >= 15 && hour < 19.5);
  if (sp === "monkey") return (hour >= 6 && hour < 11.5) || (hour >= 14 && hour < 18.5);
  if (sp === "pig") return (hour >= 4.5 && hour < 9.5) || (hour >= 16 && hour < 22);
  return hour >= 17 || hour < 6.5; // leopard
}

export class Sim {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = mulberry32(seed * 7919 + 13);
    this.p = {};
    for (const k in PARAMS) this.p[k] = PARAMS[k].v;
    this.tick = 0;
    this.h = new Float32Array(N);
    this.water = new Float32Array(N);
    this.dw = new Float32Array(N);
    this.moist = new Float32Array(N);
    this.fert = new Float32Array(N);
    this.fert0 = new Float32Array(N);
    this.grass = new Float32Array(N);
    this.gh = new Float32Array(N); // grass health 0..1
    this.fear = new Float32Array(N);
    this.bias = new Float32Array(N); // share of the season's rain this tile gets
    this.sea = new Uint8Array(N);
    this.sand = new Uint8Array(N);
    this.rock = new Uint8Array(N);
    this.shade = new Uint8Array(N);
    this.burn = new Uint8Array(N);
    this.ash = new Uint8Array(N);
    this.dug = new Uint8Array(N);
    this.poop = new Uint8Array(N);
    this.fallen = new Uint8Array(N);
    this.fallenType = new Uint8Array(N);
    this.wdist = new Uint16Array(N);
    this.queue = new Int32Array(N);
    this.plantAt = new Array(N).fill(null);
    this.plants = [];
    this.animals = [];
    this.leopards = [];
    this.carcasses = [];
    this.storms = [];
    this.fires = [];
    this.camps = [];
    this.springs = [];
    this.lakes = [];
    this.events = [];
    this.buckets = [];
    for (let i = 0; i < RN; i++) this.buckets.push([]);
    this.hum = new Float32Array(RN);
    this.grassSum = new Float32Array(RN);
    this.fruitSum = new Float32Array(RN);
    this.preyCount = new Float32Array(RN);
    this.landList = [];
    this.sandList = [];
    this.nextId = 1;
    this.deadCount = 0;
    this.stats = { births: 0, kills: 0, starved: 0, thirst: 0, old: 0, sprouts: 0, dungSprouts: 0, burned: 0, by: {} };
    this.hist = { every: 60, t: [], goat: [], pig: [], monkey: [], leopard: [], green: [], trees: [], water: [] };
    this.lastText = {};
    this.player = { isPlayer: true, active: false, dead: false, asleep: false, x: 0, y: 0, hunger: 25, thirst: 25, energy: 90, health: 100, seeds: { guava: 0, fig: 0, palm: 0 }, waterCarry: 0, wood: 0, state: "" };
    this.setClock();
    this.gen();
  }

  // ---------- time ----------
  setClock() {
    const t = this.tick;
    this.hour = (((t % DAY) / DAY) * 24 + 6) % 24;
    const hr = this.hour;
    let n = 0;
    if (hr >= 19.5 || hr < 4.5) n = 1;
    else if (hr >= 18) n = (hr - 18) / 1.5;
    else if (hr < 6) n = 1 - (hr - 4.5) / 1.5;
    this.night = n;
    const doy = (t / DAY) % YEAR_DAYS;
    let dry;
    if (doy < 0.5) dry = 0.5 - doy;
    else if (doy < WET_DAYS - 0.5) dry = 0;
    else if (doy < WET_DAYS + 0.5) dry = doy - (WET_DAYS - 0.5);
    else if (doy < YEAR_DAYS - 0.5) dry = 1;
    else dry = 1 - (doy - (YEAR_DAYS - 0.5));
    this.dry = dry;
    this.dayNum = Math.floor(t / DAY);
    this.wetSeason = this.dayNum % YEAR_DAYS < WET_DAYS;
  }

  emit(kind, x, y, text, sp) {
    if (text) {
      // the same line at most once per quarter day, so the ticker stays readable
      const last = this.lastText[text];
      if (last !== undefined && this.tick - last < 150) text = null;
      else this.lastText[text] = this.tick;
    }
    this.events.push({ tick: this.tick, kind, x, y, text, sp });
    if (this.events.length > 300) this.events.splice(0, 100);
  }

  // ---------- island ----------
  gen() {
    const rng = this.rng, noise = makeNoise(rng), { h, sea, sand, rock, moist, fert, fert0, bias } = this;
    const mx = W * 0.4 + (rng() - 0.5) * 6, my = H * 0.48 + (rng() - 0.5) * 8;
    this.peak = { x: mx, y: my };
    const ox = rng() * 40, oy = rng() * 40;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const nx = (x - W / 2 + 0.5) / (W / 2), ny = (y - H / 2 + 0.5) / (H / 2);
      const d = Math.hypot(nx, ny);
      const n = noise(x / 30 + ox, y / 30 + oy), n2 = noise(x / 9 + 70 + ox, y / 9 + 70 + oy);
      const e = 0.36 + (n - 0.5) * 1.5 + (n2 - 0.5) * 0.28 - Math.pow(d, 2.3) * 1.25;
      const m = Math.exp(-((x - mx) ** 2 + (y - my) ** 2) / (2 * 14 * 14));
      let hh = e * 8 + m * 9;
      if (hh > 0) hh = hh * 0.85 + 0.12;
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) hh = -3;
      h[i] = hh;
      const k = Math.min(1, Math.max(0, (x + (n2 - 0.5) * 44 - (mx + 6)) / 24)); // rain shadow east of the mountain, with a ragged edge
      bias[i] = 1 - 0.86 * k * k * (3 - 2 * k);
      fert0[i] = 0.18 + 0.3 * noise(x / 7 + 200, y / 7 + 200);
      fert[i] = fert0[i];
    }
    // the sea is every below-zero tile joined to the map edge; inland hollows become lake beds
    const q = this.queue; let qh = 0, qt = 0;
    sea[0] = 1; q[qt++] = 0;
    while (qh < qt) {
      const i = q[qh++], x = i % W, y = (i / W) | 0;
      for (let k = 0; k < 4; k++) {
        const xx = x + (k === 0 ? -1 : k === 1 ? 1 : 0), yy = y + (k === 2 ? -1 : k === 3 ? 1 : 0);
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx;
        if (!sea[j] && h[j] < 0) { sea[j] = 1; q[qt++] = j; }
      }
    }
    for (let i = 0; i < N; i++) if (!sea[i] && h[i] < 0.05) h[i] = 0.05;
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      const i = y * W + x;
      if (sea[i]) continue;
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (sea[i + dy * W + dx]) { near = true; break; }
      if (near && h[i] < 0.9) { sand[i] = 1; this.sandList.push(i); }
      if (h[i] > 9.6) rock[i] = 1;
      this.landList.push(i);
      moist[i] = sand[i] ? 0.05 : bias[i] * 0.6;
    }
    this.drain();
    // springs on the mountain, one for each side, and a lake bed on the way down from each
    const a0 = rng() * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const a = a0 + (k * Math.PI * 2) / 3 + (rng() - 0.5) * 0.5, r = 6 + rng() * 3;
      const x = Math.round(mx + Math.cos(a) * r), y = Math.round(my + Math.sin(a) * r);
      this.springs.push(y * W + x);
      const path = [];
      for (let i = y * W + x, n = 0; n < 200 && !sea[i]; n++) {
        path.push(i);
        let best = i;
        for (const d of NB4) if (h[i + d] < h[best]) best = i + d;
        if (best === i) break;
        i = best;
      }
      const c = path[Math.floor(path.length * (0.35 + rng() * 0.3))];
      if (c === undefined || path.length < 14) continue;
      const cx = c % W, cy = (c / W) | 0, lr = 2.6 + rng() * 1.6;
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
        const j = c + dy * W + dx, dd = Math.hypot(dx, dy) / lr;
        if (dd < 1 && !sea[j] && !sand[j]) h[j] = Math.max(0.08, h[j] - 1.3 * (1 - dd * dd));
      }
      this.lakes.push({ x: cx, y: cy });
    }
    for (let k = 0; k < 2200; k++) {
      this.stepWater(k < 1400 ? 3 : 1);
      if (k % 6 === 0) this.stepMoist();
    }
    for (const i of this.landList) if (!sand[i]) moist[i] = Math.max(moist[i], bias[i] * 0.8);
    this.computeWaterDist();
    // grass wherever the soil is moist enough
    for (const i of this.landList) {
      if (sand[i] || rock[i] || this.water[i] > 0.02) continue;
      if (moist[i] > 0.22) { this.grass[i] = 0.35 + 0.5 * rng(); this.gh[i] = 1; }
    }
    this.scatterPlants("fig", 28, (i) => this.wdist[i] >= 1 && this.wdist[i] <= 4 && this.water[i] < 0.004 && !sand[i] && !rock[i], 2);
    this.scatterPlants("guava", 70, (i) => moist[i] > 0.45 && this.water[i] < 0.004 && !sand[i] && !rock[i], 2);
    this.scatterPlants("palm", 34, (i) => sand[i] === 1, 2);
    this.computeRegions();
    this.scatterAnimals("goat", 30, 3, (i) => this.grass[i] > 0.3 && this.wdist[i] < 14);
    this.scatterAnimals("pig", 14, 2, (i) => this.moist[i] > 0.5 && this.wdist[i] < 8 && this.water[i] < 0.05);
    this.scatterAnimals("monkey", 18, 2, (i) => this.shade[i] === 1 && this.moist[i] > 0.5);
    this.scatterAnimals("leopard", 3, 3, (i) => this.grass[i] > 0.2 && this.wdist[i] < 20);
    // the castaway starts on a beach
    let best = this.sandList[0], bs = -1;
    for (const i of this.sandList) { const s = (i % W) + rng() * 20; if (s > bs && this.bias[i] > 0.5) { bs = s; best = i; } }
    this.player.x = (best % W) + 0.5; this.player.y = ((best / W) | 0) + 0.5;
    this.record();
  }

  // Raise every hollow just enough that all land drains to the sea (a priority flood from the shore).
  drain() {
    const { h, sea } = this, done = new Uint8Array(N), heap = [];
    const push = (i) => { let k = heap.length; heap.push(i); while (k > 0) { const p = (k - 1) >> 1; if (h[heap[p]] <= h[heap[k]]) break; const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let k = 0; ;) {
          const l = 2 * k + 1, r = l + 1; let m = k;
          if (l < heap.length && h[heap[l]] < h[heap[m]]) m = l;
          if (r < heap.length && h[heap[r]] < h[heap[m]]) m = r;
          if (m === k) break;
          const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m;
        }
      }
      return top;
    };
    for (let y = 1; y < H - 1; y++) for (let i = y * W + 1, e = y * W + W - 1; i < e; i++) {
      if (sea[i]) { done[i] = 1; continue; }
      if (sea[i - 1] || sea[i + 1] || sea[i - W] || sea[i + W]) { done[i] = 1; push(i); }
    }
    for (let i = 0; i < N; i++) if (sea[i]) done[i] = 1;
    while (heap.length) {
      const i = pop();
      for (const d of NB4) {
        const j = i + d;
        if (done[j]) continue;
        done[j] = 1;
        if (h[j] < h[i] + 0.03) h[j] = h[i] + 0.03;
        push(j);
      }
    }
  }

  scatterPlants(type, count, ok, gap) {
    const rng = this.rng, L = this.landList;
    for (let tries = 0, made = 0; tries < count * 60 && made < count; tries++) {
      const i = L[(rng() * L.length) | 0];
      if (!ok(i) || this.plantAt[i]) continue;
      const x = i % W, y = (i / W) | 0;
      let clear = true;
      for (let dy = -gap; dy <= gap && clear; dy++) for (let dx = -gap; dx <= gap; dx++) if (this.plantAt[i + dy * W + dx]) { clear = false; break; }
      if (!clear) continue;
      const pl = this.addPlant(type, x, y);
      pl.growth = rng() < 0.75 ? 1 : 0.2 + rng() * 0.7;
      pl.health = 1;
      pl.age = (rng() * PLANTS[type].lifeDays * DAY * 0.5) | 0;
      if (pl.growth >= 1) pl.fruit = (rng() * PLANTS[type].fruitMax) | 0;
      made++;
    }
  }

  scatterAnimals(sp, count, groups, ok) {
    const rng = this.rng, L = this.landList, S = SPECIES[sp];
    const per = Math.ceil(count / groups);
    let made = 0;
    const homes = [];
    for (let g = 0; g < groups; g++) {
      let home = -1;
      for (let tries = 0; tries < 4000; tries++) {
        const i = L[(rng() * L.length) | 0];
        if (!ok(i)) continue;
        let far = true;
        for (const o of homes) if (Math.hypot((o % W) - (i % W), ((o / W) | 0) - ((i / W) | 0)) < 22) far = false;
        if (far || tries > 3000) { home = i; break; }
      }
      if (home < 0) continue;
      homes.push(home);
      for (let k = 0; k < per && made < count; k++) {
        for (let tries = 0; tries < 30; tries++) {
          const x = (home % W) + 0.5 + (rng() - 0.5) * 6, y = ((home / W) | 0) + 0.5 + (rng() - 0.5) * 6;
          if (!this.passable(x, y)) continue;
          const a = this.spawn(sp, x, y, S.adult * (1 + rng() * 2.5));
          a.hunger = 15 + rng() * 25; a.thirst = 10 + rng() * 30;
          made++;
          break;
        }
      }
    }
  }

  // ---------- water (law 1) ----------
  stepWater(springMul) {
    const { h, water, sea, dw } = this, p = this.p;
    const flow = 0.012 * p.spring * springMul * (1 - 0.45 * this.dry);
    for (const s of this.springs) water[s] += flow;
    dw.fill(0);
    for (let y = 1; y < H - 1; y++) {
      for (let i = y * W + 1, e = y * W + W - 1; i < e; i++) {
        const w = water[i];
        if (w <= 0) continue;
        if (sea[i]) { water[i] = 0; continue; }
        const s = h[i] + w;
        let best = -1, bs = s;
        let j = i - 1, sj = sea[j] ? 0 : h[j] + water[j]; if (sj < bs) { bs = sj; best = j; }
        j = i + 1; sj = sea[j] ? 0 : h[j] + water[j]; if (sj < bs) { bs = sj; best = j; }
        j = i - W; sj = sea[j] ? 0 : h[j] + water[j]; if (sj < bs) { bs = sj; best = j; }
        j = i + W; sj = sea[j] ? 0 : h[j] + water[j]; if (sj < bs) { bs = sj; best = j; }
        if (best >= 0) { const m = Math.min(w, (s - bs) * 0.5); dw[i] -= m; dw[best] += m; }
      }
    }
    const ev = 0.00003 * (1 + 1.6 * this.dry) * p.evap * (this.night > 0.5 ? 0.6 : 1.2);
    for (let i = W; i < N - W; i++) {
      const d = dw[i];
      if (d === 0 && water[i] <= 0) continue;
      const w = water[i] + d - ev;
      water[i] = w < 0 || sea[i] ? 0 : w;
    }
  }

  // ---------- soil moisture (law 2): wet tiles pass moisture to nearby soil ----------
  stepMoist() {
    const { moist, water, sea, shade } = this;
    const decay = (0.0013 + 0.003 * this.dry) * this.p.evap;
    for (let y = 1; y < H - 1; y++) {
      for (let i = y * W + 1, e = y * W + W - 1; i < e; i++) {
        if (sea[i]) continue;
        if (water[i] > 0.003) { moist[i] = 1; continue; }
        let m = moist[i];
        m += 0.04 * (moist[i - 1] + moist[i + 1] + moist[i - W] + moist[i + W] - 4 * m);
        m -= decay * (shade[i] ? 0.55 : 1);
        moist[i] = m < 0 ? 0 : m > 1 ? 1 : m;
      }
    }
  }

  // ---------- rain: storms come in on the wind, and forest adds its own (law 7) ----------
  stepStorms() {
    const rng = this.rng, t = this.tick, p = this.p, L = this.landList;
    if (t % 20 === 0) {
      for (let k = 0; k < 3; k++) {
        const i = L[(rng() * L.length) | 0];
        const r = (((i / W) | 0) >> 3) * RW + ((i % W) >> 3);
        const pr = ((1 - this.dry) * 0.05 + 0.003) * this.bias[i] * p.rain + this.hum[r] * 0.03 * p.forestRain * Math.min(1, p.rain);
        if (rng() < pr && this.storms.length < 6) {
          this.storms.push({ x: (i % W) - 6, y: (i / W) | 0, r: 9 + rng() * 7, life: 160 + rng() * 220, vx: 0.02 + rng() * 0.03, vy: (rng() - 0.5) * 0.03 });
        }
      }
    }
    const { water, moist, sea } = this;
    for (let k = this.storms.length - 1; k >= 0; k--) {
      const s = this.storms[k];
      s.x += s.vx; s.y += s.vy;
      if (--s.life <= 0) { this.storms.splice(k, 1); continue; }
      if (t % 2) continue;
      const r = s.r, r2 = r * r;
      const x0 = Math.max(1, Math.floor(s.x - r)), x1 = Math.min(W - 2, Math.ceil(s.x + r));
      const y0 = Math.max(1, Math.floor(s.y - r)), y1 = Math.min(H - 2, Math.ceil(s.y + r));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x - s.x, dy = y - s.y;
        if (dx * dx + dy * dy > r2) continue;
        const i = y * W + x;
        if (sea[i]) continue;
        water[i] += 0.0001;
        const m = moist[i] + 0.012; moist[i] = m > 1 ? 1 : m;
      }
    }
  }

  rainAt(x, y) {
    for (const s of this.storms) { const dx = x - s.x, dy = y - s.y; if (dx * dx + dy * dy < s.r * s.r) return true; }
    return false;
  }

  // ---------- grass, and the slow per-tile bookkeeping ----------
  stepGrass(phase) {
    const { grass, gh, moist, fert, fert0, water, sea, sand, rock, fear, dug, poop, ash, fallen } = this;
    const rng = this.rng, grow = 0.04 * this.p.grassGrow * (1 - 0.3 * this.dry);
    for (let i = W + 1 + phase; i < N - W - 1; i += 20) {
      if (sea[i]) continue;
      fear[i] *= 0.975;
      fert[i] += (fert0[i] - fert[i]) * 0.002;
      if (dug[i]) dug[i]--;
      if (poop[i]) poop[i]--;
      if (ash[i]) ash[i]--;
      if (fallen[i] && rng() < 0.012) {
        fallen[i]--;
        const type = PLANT_TYPES[this.fallenType[i]];
        if (this.trySprout(i, type, PLANTS[type].sprout * 0.15)) this.stats.sprouts++;
      }
      let g = grass[i];
      if (g <= 0) continue;
      if (water[i] > 0.08 || rock[i] || sand[i]) { g -= 0.05; grass[i] = g < 0.01 ? 0 : g; continue; }
      const m = moist[i];
      let hl = gh[i];
      if (m >= 0.22) {
        hl = Math.min(1, hl + 0.08);
        g += grow * g * (1 - g) * (0.4 + fert[i] * 1.2) * hl;
        if (g > 0.4 && hl > 0.5 && rng() < 0.03) {
          const j = i + NB4[(rng() * 4) | 0];
          if (grass[j] <= 0 && !sea[j] && !sand[j] && !rock[j] && moist[j] >= 0.22 && water[j] < 0.1) { grass[j] = 0.06; gh[j] = 1; }
        }
      } else {
        hl -= ((0.22 - m) / 0.22) * 0.012; // from green to gray in about three dry days
        if (hl <= 0) { hl = 0; g -= 0.004; } // gray thatch withers to bare soil in about eight more
      }
      gh[i] = hl;
      grass[i] = g < 0.01 ? 0 : g;
    }
    // wind carries a little grass seed to bare, wet ground
    for (let k = 0; k < 2; k++) {
      const i = this.landList[(rng() * this.landList.length) | 0];
      if (grass[i] <= 0 && moist[i] > 0.3 && !sand[i] && !rock[i] && water[i] < 0.1 && rng() < 0.15) { grass[i] = 0.05; gh[i] = 1; }
    }
  }

  // ---------- plants ----------
  addPlant(type, x, y) {
    const i = y * W + x;
    const pl = { type, i, x, y, growth: 0.03, health: 0.8, fruit: 0, acc: 0, age: 0, dead: 0, gone: false, id: this.nextId++ };
    this.plants.push(pl);
    this.plantAt[i] = pl;
    return pl;
  }

  canHold(i, type) {
    if (this.sea[i] || this.rock[i] || this.plantAt[i] || this.water[i] > 0.02 || this.burn[i]) return false;
    if (type === "palm") return this.sand[i] === 1;
    return !this.sand[i];
  }

  trySprout(i, type, chance) {
    const T = PLANTS[type];
    if (!this.canHold(i, type)) return false;
    if (this.moist[i] < T.need * 0.9) return false;
    let near = 0;
    const gap = type === "fig" ? 2 : 1;
    for (let dy = -gap; dy <= gap; dy++) for (let dx = -gap; dx <= gap; dx++) { const q = this.plantAt[i + dy * W + dx]; if (q && !q.dead) near += q.type === type ? 1 : 0.5; }
    if (near >= (type === "fig" ? 1 : 2.5)) return false;
    let crowd = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const q = this.plantAt[i + dy * W + dx]; if (q && !q.dead) crowd++; }
    if (crowd >= 4) return false; // a thicket leaves no light for seedlings
    if (this.rng() >= chance * (0.5 + this.fert[i])) return false;
    this.addPlant(type, i % W, (i / W) | 0);
    return true;
  }

  removePlant(pl) {
    if (pl.gone) return;
    pl.gone = true;
    if (this.plantAt[pl.i] === pl) this.plantAt[pl.i] = null;
  }

  dropFruit(pl) {
    const j = pl.i + NB8[(this.rng() * 8) | 0];
    if (this.sea[j]) return;
    if (pl.type === "palm" && this.rng() < 0.35) {
      // the tide carries some coconuts to another beach
      const k = this.sandList[(this.rng() * this.sandList.length) | 0];
      if (this.trySprout(k, "palm", PLANTS.palm.sprout)) this.stats.sprouts++;
      return;
    }
    if (this.fallen[j] < 3) { this.fallen[j]++; this.fallenType[j] = PLANT_TYPES.indexOf(pl.type); }
  }

  stepPlants() {
    const t = this.tick, P = this.plants, rng = this.rng, per = 1 / 20;
    for (let k = t % 30; k < P.length; k += 30) {
      const pl = P[k];
      if (pl.gone) continue;
      const T = PLANTS[pl.type], i = pl.i;
      if (pl.dead) {
        if (--pl.dead <= 0) { this.removePlant(pl); this.fert[i] = Math.min(1, this.fert[i] + 0.3); }
        continue;
      }
      pl.age += 30;
      const m = this.moist[i], ok = m >= T.need;
      const tender = pl.growth < 0.15 ? 3 : pl.growth < 0.5 ? 1.6 : 1;
      if (ok) pl.health = Math.min(1, pl.health + 0.12 * per);
      else pl.health -= T.drought * per * tender * (1 - m / T.need);
      if (this.water[i] > 0.5) pl.health -= 0.3 * per; // standing water drowns roots
      if (pl.age > T.lifeDays * DAY) pl.health -= 0.1 * per;
      if (pl.health <= 0) { pl.health = 0; pl.dead = 4 * 20; pl.fruit = 0; continue; }
      if (ok && pl.health > 0.5 && pl.growth < 1) pl.growth = Math.min(1, pl.growth + (per / T.growDays) * (0.5 + this.fert[i]));
      if (pl.growth >= 1) {
        const season = T.wetOnly ? 1 - this.dry : 1 - 0.4 * this.dry;
        if (pl.health > 0.6 && season > 0.05) {
          pl.acc += T.fruitPerDay * per * this.p.fruit * season * (0.6 + 0.8 * this.fert[i]);
          if (pl.acc >= 1) {
            pl.acc -= 1;
            if (pl.fruit < T.fruitMax) pl.fruit++;
            else this.dropFruit(pl);
          }
        } else if (pl.fruit > 0 && rng() < 0.08) { pl.fruit--; this.dropFruit(pl); }
      }
    }
    if (t % 300 === 0) this.plants = P.filter((pl) => !pl.gone);
  }

  // ---------- fire ----------
  fuel(i) {
    return this.grass[i] * (1.25 - 0.75 * this.gh[i]) + (this.plantAt[i] ? 0.5 : 0);
  }

  ignite(i) {
    if (this.sea[i] || this.water[i] > 0.006 || this.burn[i]) return false;
    if (this.fuel(i) < 0.08) return false;
    this.burn[i] = 26 + ((this.rng() * 12) | 0);
    this.fires.push(i);
    return true;
  }

  stepFire() {
    const F = this.fires, rng = this.rng;
    if (F.length > 40) this.emit("fire", F[0] % W, (F[0] / W) | 0, "A fire is running wild");
    for (let k = F.length - 1; k >= 0; k--) {
      const i = F[k];
      if (this.water[i] > 0.01) this.burn[i] = 1;
      if (--this.burn[i] <= 0) {
        this.burn[i] = 0;
        F[k] = F[F.length - 1]; F.pop();
        this.grass[i] = 0; this.gh[i] = 1; this.ash[i] = 200; this.fallen[i] = 0;
        this.fert[i] = Math.min(1, this.fert[i] + 0.45);
        this.stats.burned++;
        const pl = this.plantAt[i];
        if (pl && !pl.dead) {
          if (pl.type === "guava" || pl.growth < 0.5) { pl.health = 0; pl.dead = 40; pl.fruit = 0; }
          else pl.health -= 0.55;
        }
        continue;
      }
      this.spreadFrom(i, 0.2);
    }
    for (let k = this.camps.length - 1; k >= 0; k--) {
      const c = this.camps[k];
      if (--c.t <= 0 || this.water[c.i] > 0.01) { this.burn[c.i] = 0; this.ash[c.i] = 200; this.camps.splice(k, 1); continue; }
      this.burn[c.i] = 255;
      this.spreadFrom(c.i, 0.012 * this.dry);
    }
  }

  spreadFrom(i, k) {
    const j = i + NB8[(this.rng() * 8) | 0];
    if (this.burn[j] || this.sea[j]) return;
    const f = this.fuel(j);
    if (f < 0.08) return;
    const dry = 1 - this.moist[j] * 0.9;
    let p = k * f * dry * dry * this.p.fire;
    if (this.rainAt(j % W, (j / W) | 0)) p *= 0.1;
    if (this.rng() < p) this.ignite(j);
  }

  // ---------- fields the animals read ----------
  computeWaterDist() {
    const wd = this.wdist, q = this.queue, { water, sea } = this;
    let qh = 0, qt = 0;
    wd.fill(INF);
    for (let y = 1; y < H - 1; y++) for (let i = y * W + 1, e = y * W + W - 1; i < e; i++) if (!sea[i] && water[i] > 0.005) { wd[i] = 0; q[qt++] = i; }
    while (qh < qt) {
      const i = q[qh++], d = wd[i] + 1;
      for (let k = 0; k < 8; k++) {
        const j = i + NB8[k];
        if (wd[j] <= d || sea[j] || water[j] >= 0.7) continue;
        wd[j] = d; q[qt++] = j;
      }
    }
  }

  computeRegions() {
    const { hum, grassSum, fruitSum, preyCount, shade, grass, gh, fallen } = this;
    grassSum.fill(0); fruitSum.fill(0); preyCount.fill(0); shade.fill(0);
    const tree = new Float32Array(RN);
    for (const pl of this.plants) {
      if (pl.gone || pl.dead) continue;
      const r = (pl.y >> 3) * RW + (pl.x >> 3), T = PLANTS[pl.type];
      fruitSum[r] += pl.fruit;
      if (pl.growth >= 1) {
        tree[r] += T.humid;
        for (let dy = -T.shade; dy <= T.shade; dy++) for (let dx = -T.shade; dx <= T.shade; dx++) shade[pl.i + dy * W + dx] = 1;
      }
    }
    for (const i of this.landList) {
      const r = (((i / W) | 0) >> 3) * RW + ((i % W) >> 3);
      if (gh[i] > 0.4) grassSum[r] += grass[i];
      fruitSum[r] += fallen[i];
    }
    for (const a of this.animals) if (!a.dead && a.sp !== "leopard") preyCount[((a.y | 0) >> 3) * RW + ((a.x | 0) >> 3)]++;
    for (let ry = 0; ry < RW; ry++) for (let rx = 0; rx < RW; rx++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = rx + dx, yy = ry + dy;
        if (xx < 0 || yy < 0 || xx >= RW || yy >= RW) continue;
        s += tree[yy * RW + xx]; n++;
      }
      hum[ry * RW + rx] = Math.min(1, (tree[ry * RW + rx] * 0.5 + (s / n) * 0.5) / 5);
    }
  }

  addFear(x, y, r, amt) {
    const f = this.fear, x0 = Math.max(1, (x - r) | 0), x1 = Math.min(W - 2, (x + r) | 0), y0 = Math.max(1, (y - r) | 0), y1 = Math.min(H - 2, (y + r) | 0);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const d = Math.hypot(xx + 0.5 - x, yy + 0.5 - y);
      if (d >= r) continue;
      const i = yy * W + xx, v = f[i] + amt * (1 - d / r);
      f[i] = v > 1 ? 1 : v;
    }
  }

  // ---------- animals ----------
  spawn(sp, x, y, age) {
    const S = SPECIES[sp];
    const a = { id: this.nextId++, sp, x, y, px: x, py: y, dir: 1, age, cond: 40, life: S.life * (0.8 + 0.4 * this.rng()), hunger: 20, thirst: 20, energy: 80, health: 100, state: "idle", wait: (this.rng() * 8) | 0, timer: 0, tx: x, ty: y, fx: 0, fy: 0, food: "", tp: null, ti: 0, patience: 0, gut: [], mom: null, preg: 0, cool: (this.rng() * S.cool * 0.6) | 0, alarmCd: 0, huntCd: 0, stuck: 0, target: null, carc: null, dead: false, cause: "" };
    this.animals.push(a);
    return a;
  }

  passable(x, y) {
    const xi = x | 0, yi = y | 0;
    if (xi < 1 || yi < 1 || xi >= W - 1 || yi >= H - 1) return false;
    const i = yi * W + xi;
    return !this.sea[i] && this.water[i] < 0.7;
  }

  // Walk straight at the target and slide along what blocks the way. Returns true on arrival.
  move(a, tx, ty, sp) {
    let dx = tx - a.x, dy = ty - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) return true;
    if (this.water[(a.y | 0) * W + (a.x | 0)] > 0.08) sp *= 0.6;
    if (d <= sp) { if (this.passable(tx, ty)) { a.x = tx; a.y = ty; } return true; }
    dx = (dx / d) * sp; dy = (dy / d) * sp;
    if (dx > 0.01) a.dir = 1; else if (dx < -0.01) a.dir = -1;
    if (this.passable(a.x + dx, a.y + dy)) { a.x += dx; a.y += dy; a.stuck = 0; }
    else if (Math.abs(dx) > 0.001 && this.passable(a.x + Math.sign(dx) * sp, a.y)) { a.x += Math.sign(dx) * sp; a.stuck++; }
    else if (Math.abs(dy) > 0.001 && this.passable(a.x, a.y + Math.sign(dy) * sp)) { a.y += Math.sign(dy) * sp; a.stuck++; }
    else a.stuck += 3;
    return false;
  }

  wanderTo(a, x, y, wait) {
    a.state = "wander"; a.tx = Math.min(W - 2, Math.max(1, x)); a.ty = Math.min(H - 2, Math.max(1, y)); a.wait = wait;
  }

  die(a, cause) {
    if (a.dead) return null;
    const S = SPECIES[a.sp];
    a.dead = true; a.cause = cause; this.deadCount++;
    const key = a.sp + " " + cause + (a.age < S.adult ? " (young)" : "");
    this.stats.by[key] = (this.stats.by[key] || 0) + 1;
    const young = a.age < S.adult;
    const c = { x: a.x, y: a.y, sp: a.sp, meat: S.meat * (young ? 0.4 : 1) * (cause === "starved" ? 0.5 : 1), age: 0, gone: false };
    this.carcasses.push(c);
    if (cause === "starved") { this.stats.starved++; this.emit("death", a.x, a.y, `A ${S.name.toLowerCase()} starved`, a.sp); }
    else if (cause === "thirst") { this.stats.thirst++; this.emit("death", a.x, a.y, `A ${S.name.toLowerCase()} died of thirst`, a.sp); }
    else if (cause === "old") this.stats.old++;
    return c;
  }

  stepAnimals() {
    let A = this.animals;
    for (const b of this.buckets) b.length = 0;
    this.leopards.length = 0;
    for (const a of A) {
      this.buckets[((a.y | 0) >> 3) * RW + ((a.x | 0) >> 3)].push(a);
      if (a.sp === "leopard") this.leopards.push(a);
    }
    const n = A.length;
    for (let k = 0; k < n; k++) if (!A[k].dead) this.updateAnimal(A[k]);
    if (this.deadCount) {
      A = this.animals = this.animals.filter((a) => !a.dead);
      this.deadCount = 0;
      for (const sp of SPECIES_LIST) {
        if (!this.extinct) this.extinct = {};
        if (!this.extinct[sp] && !A.some((a) => a.sp === sp)) { this.extinct[sp] = this.tick; this.emit("extinct", 0, 0, `The last ${SPECIES[sp].name.toLowerCase()} is gone`, sp); }
      }
    }
  }

  near(a, R, fn) {
    const x0 = Math.max(0, ((a.x - R) | 0) >> 3), x1 = Math.min(RW - 1, ((a.x + R) | 0) >> 3);
    const y0 = Math.max(0, ((a.y - R) | 0) >> 3), y1 = Math.min(RW - 1, ((a.y + R) | 0) >> 3), R2 = R * R;
    for (let ry = y0; ry <= y1; ry++) for (let rx = x0; rx <= x1; rx++) {
      const b = this.buckets[ry * RW + rx];
      for (let k = 0; k < b.length; k++) {
        const o = b[k];
        if (o === a || o.dead) continue;
        const dx = o.x - a.x, dy = o.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 <= R2) fn(o, d2);
      }
    }
  }

  updateAnimal(a) {
    const S = SPECIES[a.sp], p = this.p, t = this.tick, rng = this.rng;
    a.px = a.x; a.py = a.y; a.age++;
    const young = a.age < S.adult;
    const mom = a.mom && !a.mom.dead ? a.mom : null;
    const nursing = young && a.age < S.adult * 0.4 && mom && (mom.x - a.x) ** 2 + (mom.y - a.y) ** 2 < 16;
    if (nursing) a.hunger += a.hunger > 20 ? -0.4 : S.hungerRate; // milk; the mother pays for it below
    else a.hunger += S.hungerRate * p.appetite * (a.preg > 0 ? 1.3 : 1);
    a.thirst += S.thirstRate * (1 + 0.35 * this.dry) * (this.night > 0.5 ? 0.6 : 1.1);
    const resting = a.state === "rest";
    a.energy += resting ? 100 / (0.22 * DAY) : -100 / (0.75 * DAY);
    if (a.energy > 100) a.energy = 100; else if (a.energy < 0) a.energy = 0;
    let cause = "";
    if (a.hunger >= 100) { a.hunger = 100; a.health -= 100 / (1.2 * DAY); cause = "starved"; }
    if (a.thirst >= 100) { a.thirst = 100; a.health -= 100 / (0.6 * DAY); cause = "thirst"; }
    if (!cause && a.health < 100 && a.hunger < 70) a.health += 0.05;
    if (a.age > a.life) { a.health -= 0.15; if (!cause) cause = "old"; }
    if (a.health <= 0) { this.die(a, cause || "old"); return; }
    while (a.gut.length && a.gut[0].at <= t) this.poopAt(a, a.gut.shift().type);
    if (a.preg > 0 && --a.preg === 0) this.birth(a, S);
    if (a.hunger < 35) { if (a.cond < 100) a.cond += 0.02; } else if (a.hunger > 55 && a.cond > 0) a.cond -= 0.03;
    if (a.cool > 0) a.cool--;
    if (a.alarmCd > 0) a.alarmCd--;
    if (a.huntCd > 0) a.huntCd--;

    if ((t + a.id) % 2 === 0 && a.state !== "chase") {
      const th = S.prey ? this.senseThreat(a, S) : this.senseFire(a);
      if (th) this.startFlee(a, th.x, th.y, true, th.predator);
    }
    if (a.stuck > 8) { a.stuck = 0; if (a.state !== "flee") this.wanderTo(a, a.x + (rng() - 0.5) * 10, a.y + (rng() - 0.5) * 10, 25); }

    const st = a.state;
    if (st === "idle" || (--a.wait <= 0 && (st === "wander" || st === "rest" || st === "toRest" || st === "follow" || st === "play" || st === "toFood" || st === "toWater"))) {
      a.wait = 6 + (a.id % 5);
      if (S.prey) this.thinkPrey(a, S, young, mom);
      else this.thinkLeopard(a, S, young, mom);
    }
    this.act(a, S, young);
  }

  senseFire(a) {
    if (!this.fires.length && !this.camps.length) return null;
    const x = a.x | 0, y = a.y | 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 1 || yy < 1 || xx >= W - 1 || yy >= H - 1) continue;
      if (this.burn[yy * W + xx]) return { x: xx + 0.5, y: yy + 0.5, predator: false };
    }
    return null;
  }

  senseThreat(a, S) {
    const asleep = a.state === "rest" && this.night > 0.5;
    const vis = (this.night > 0.5 ? S.nightVis : 1) * (asleep ? 0.6 : 1) * (a.thirst > 85 ? 0.5 : 1); // desperate for water, it takes risks
    let th = null, thd = 1e9;
    for (const L of this.leopards) {
      if (L.dead) continue;
      const dx = L.x - a.x, dy = L.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 > S.sense * S.sense) continue;
      let R = S.sense * vis;
      if (L.state === "stalk") R *= 0.62; else if (L.state === "rest" || L.state === "feed") R *= 0.45;
      if (this.shade[(L.y | 0) * W + (L.x | 0)]) R *= 0.7; // a leopard in cover is hard to see
      if (d2 < R * R && d2 < thd) { th = L; thd = d2; }
    }
    if (th) return { x: th.x, y: th.y, predator: true };
    const pl = this.player;
    if (pl.active && !pl.dead) {
      const dx = pl.x - a.x, dy = pl.y - a.y, d2 = dx * dx + dy * dy, R = S.sense * 0.7 * vis * (pl.asleep ? 0.3 : 1);
      if (d2 < R * R) return { x: pl.x, y: pl.y, predator: false };
    }
    return this.senseFire(a);
  }

  startFlee(a, fx, fy, primary, predator) {
    const S = SPECIES[a.sp], rng = this.rng, was = a.state === "flee";
    a.state = "flee"; a.fx = fx; a.fy = fy; a.timer = 45 + ((rng() * 30) | 0);
    if (!primary || !S.prey) return;
    if (predator && !was) { this.addFear(fx, fy, 4.5, 0.6 * this.p.fearK); this.addFear(a.x, a.y, 3, 0.3 * this.p.fearK); }
    if (a.alarmCd > 0 || !S.alarmR) return;
    a.alarmCd = 120;
    let n = 0;
    this.near(a, S.alarmR, (b) => {
      if (b.sp === "leopard" || b.state === "flee") return;
      if (!S.alarmAll && b.sp !== a.sp) return;
      const reach = SPECIES[b.sp].sense * 1.6; // the call warns everyone, but only those close to the danger run
      if ((b.x - fx) ** 2 + (b.y - fy) ** 2 > reach * reach || b.thirst > 80) return;
      b.state = "flee"; b.fx = fx; b.fy = fy; b.timer = 35 + ((rng() * 30) | 0); b.alarmCd = 60; n++;
    });
    if (predator) this.emit("alarm", a.x, a.y, n > 0 ? `${S.name} alarm call: leopard` : null, a.sp);
  }

  birth(a, S) {
    const n = S.litter[(this.rng() * S.litter.length) | 0];
    for (let k = 0; k < n; k++) {
      const b = this.spawn(a.sp, a.x, a.y, 0);
      b.mom = a; b.hunger = 15; b.thirst = a.thirst * 0.5; b.cool = 0;
    }
    this.stats.births += n;
    this.stats.by[a.sp + " born"] = (this.stats.by[a.sp + " born"] || 0) + n;
    this.emit("birth", a.x, a.y, null, a.sp);
  }

  poopAt(a, type) {
    const i = (a.y | 0) * W + (a.x | 0);
    if (this.sea[i]) return;
    this.fert[i] = Math.min(1, this.fert[i] + 0.25);
    this.poop[i] = 12;
    if (type === "grass") {
      if (this.grass[i] < 0.05 && !this.sand[i] && !this.rock[i] && this.water[i] < 0.1) { this.grass[i] = 0.12; this.gh[i] = 1; }
    } else if (type && this.trySprout(i, type, PLANTS[type].sprout)) {
      this.stats.sprouts++; this.stats.dungSprouts++;
      this.emit("sprout", a.x, a.y, `A ${PLANTS[type].name.toLowerCase()} sprouted from ${a.sp} dung`, a.sp);
    }
  }

  gutAdd(a, type) {
    if (a.gut.length < 5) a.gut.push({ type, at: this.tick + 60 + ((this.rng() * 90) | 0) });
  }

  mateNear(a, R) {
    const S = SPECIES[a.sp];
    let found = false;
    this.near(a, R, (b) => { if (b.sp === a.sp && b.age >= S.adult) found = true; });
    return found;
  }

  thinkPrey(a, S, young, mom) {
    const rng = this.rng, hour = this.hour;
    if (a.thirst > 50) { a.state = "toWater"; return; }
    const act = isActive(a.sp, hour);
    if (young && mom) {
      const d2 = (mom.x - a.x) ** 2 + (mom.y - a.y) ** 2;
      if (a.age < S.adult * 0.4) {
        if (d2 > 5) { a.state = "follow"; return; }
        if (mom.state === "rest") { a.state = "rest"; return; }
        if (act && rng() < 0.35) { this.startPlay(a); return; }
        a.state = "wander"; a.tx = mom.x + (rng() - 0.5) * 3; a.ty = mom.y + (rng() - 0.5) * 3; return;
      }
      if (d2 > 64) { a.state = "follow"; return; }
    }
    // law 6: only a well-fed adult with company breeds
    if (!young && a.preg <= 0 && a.cool <= 0 && a.hunger < 40 && a.thirst < 55 && rng() < 0.1 * this.p.breeding * (1 - 0.7 * this.dry)) {
      if (this.mateNear(a, 7)) { a.preg = S.gest; a.cool = S.cool; }
    }
    if ((a.hunger > 45 && (act || a.hunger > 68)) || (act && a.hunger > 20 && a.energy > 25)) {
      if (this.findFood(a, S)) return;
    }
    if (!act || a.energy < 18 || (a.state === "rest" && a.energy < 60)) { this.goRest(a); return; }
    if (young && act && rng() < 0.3) { this.startPlay(a); return; }
    this.social(a, S);
  }

  startPlay(a) {
    let pal = null;
    const S = SPECIES[a.sp];
    this.near(a, 6, (b) => { if (b.sp === a.sp && b.age < S.adult && !pal) pal = b; });
    a.state = "play"; a.target = pal; a.timer = 30 + ((this.rng() * 30) | 0); a.wait = a.timer + 2;
    a.tx = a.x + (this.rng() - 0.5) * 6; a.ty = a.y + (this.rng() - 0.5) * 6;
  }

  goRest(a) {
    if (a.state === "rest") return;
    const i = (a.y | 0) * W + (a.x | 0), hour = this.hour;
    if (a.sp === "pig" && hour > 9.5 && hour < 16 && this.wdist[i] > 1 && this.wdist[i] < 14) { a.state = "toRest"; a.food = "wallow"; a.wait = 60; return; }
    if (!this.shade[i]) {
      const x = a.x | 0, y = a.y | 0;
      let best = -1, bd = 99;
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 1 || yy < 1 || xx >= W - 1 || yy >= H - 1) continue;
        const j = yy * W + xx;
        if (!this.shade[j] || this.sea[j] || this.water[j] > 0.1 || this.fear[j] > 0.4) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = j; }
      }
      if (best >= 0) { a.state = "toRest"; a.food = ""; a.tx = (best % W) + 0.5; a.ty = ((best / W) | 0) + 0.5; a.wait = 50; return; }
    }
    a.state = "rest";
  }

  social(a, S) {
    const rng = this.rng;
    let cx = 0, cy = 0, n = 0;
    this.near(a, S.herdR, (b) => { if (b.sp === a.sp) { cx += b.x; cy += b.y; n++; } });
    if (n > 0) {
      cx /= n; cy /= n;
      if ((cx - a.x) ** 2 + (cy - a.y) ** 2 > 12) { this.wanderTo(a, cx + (rng() - 0.5) * 4, cy + (rng() - 0.5) * 4, 20); return; }
    }
    const i = (a.y | 0) * W + (a.x | 0);
    if (this.fear[i] > 0.2) { // drift out of a place where a predator was seen
      let bx = a.x, by = a.y, bf = this.fear[i];
      for (let k = 0; k < 8; k++) {
        const x = a.x + Math.cos(k * 0.785) * 4, y = a.y + Math.sin(k * 0.785) * 4;
        if (!this.passable(x, y)) continue;
        const f = this.fear[(y | 0) * W + (x | 0)];
        if (f < bf) { bf = f; bx = x; by = y; }
      }
      if (bx !== a.x) { this.wanderTo(a, bx, by, 20); return; }
    }
    if (rng() < 0.2) this.wanderTo(a, a.x + (rng() - 0.5) * 5, a.y + (rng() - 0.5) * 5, 20);
    else a.state = "idle";
  }

  bestRegion(a, arr, reach) {
    const rx = (a.x | 0) >> 3, ry = (a.y | 0) >> 3, rng = this.rng;
    let best = -1, bs = 1.5;
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
      const xx = rx + dx, yy = ry + dy;
      if (xx < 0 || yy < 0 || xx >= RW || yy >= RW || (dx === 0 && dy === 0)) continue;
      const r = yy * RW + xx, s = (arr[r] / (1 + 0.5 * Math.hypot(dx, dy))) * (0.8 + 0.4 * rng());
      if (s > bs) { bs = s; best = r; }
    }
    if (best < 0) return false;
    a.state = "toFood"; a.food = "travel"; a.patience = 60; a.wait = 60;
    a.tx = (best % RW) * 8 + 1 + rng() * 6; a.ty = ((best / RW) | 0) * 8 + 1 + rng() * 6;
    return true;
  }

  findFood(a, S) {
    const rng = this.rng, x = a.x | 0, y = a.y | 0, fearK = 0.6 * this.p.fearK;
    const scan = (R, score, distK = 0.1) => {
      let best = -1, bs = 0;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 1 || yy < 1 || xx >= W - 1 || yy >= H - 1) continue;
        const j = yy * W + xx;
        if (this.sea[j] || this.water[j] > 0.3 || this.burn[j]) continue;
        const v = score(j);
        if (v <= 0) continue;
        const s = v - distK * Math.sqrt(dx * dx + dy * dy) - this.fear[j] * fearK + rng() * 0.05;
        if (best < 0 || s > bs) { bs = s; best = j; }
      }
      return best;
    };
    const goTile = (j, food) => { a.state = "toFood"; a.food = food; a.ti = j; a.tp = null; a.tx = (j % W) + 0.5; a.ty = ((j / W) | 0) + 0.5; a.patience = 90; a.wait = 100; return true; };
    const goPlant = (pl, food) => { a.state = "toFood"; a.food = food; a.tp = pl; a.tx = pl.x + 0.5; a.ty = pl.y + 0.5; a.patience = 140; a.wait = 150; return true; };
    const nearPlant = (R, ok) => {
      let best = null, bs = 1e9;
      for (const pl of this.plants) {
        if (pl.gone || pl.dead) continue;
        const dx = pl.x - a.x, dy = pl.y - a.y;
        if (dx > R || dx < -R || dy > R || dy < -R || !ok(pl)) continue;
        const s = Math.hypot(dx, dy) + this.fear[pl.i] * 8 * this.p.fearK + rng();
        if (s < bs) { bs = s; best = pl; }
      }
      return best;
    };

    if (a.sp === "goat") {
      const need = a.hunger > 75 ? 0.03 : 0.14;
      let j = scan(6, (i) => (this.grass[i] > need && this.gh[i] > 0.4 ? 0.3 + this.grass[i] : 0), 0.3); // stay on a tile for a few bites
      if (j >= 0) return goTile(j, "grass");
      if (a.hunger < 80 && this.bestRegion(a, this.grassSum, 6)) return true; // walk to where it is still green
      j = scan(6, (i) => (this.grass[i] > need ? 0.3 + this.grass[i] * 0.5 : 0), 0.3);
      if (j >= 0) return goTile(j, "grass");
      if (a.hunger > 50) {
        const pl = nearPlant(6, (q) => q.type === "guava" || (q.type === "fig" && q.growth < 0.5));
        if (pl) return goPlant(pl, "browse");
      }
      return this.bestRegion(a, this.grassSum, 5);
    }
    if (a.sp === "pig") {
      let j = scan(6, (i) => (this.fallen[i] > 0 ? 1 : 0));
      if (j >= 0) return goTile(j, "fallen");
      j = scan(5, (i) => (!this.dug[i] && !this.sand[i] && !this.rock[i] && this.moist[i] > 0.4 && this.water[i] < 0.05 ? 0.2 + this.fert[i] * 0.6 + this.moist[i] * 0.2 : 0));
      if (j >= 0) return goTile(j, "root");
      if (this.bestRegion(a, this.fruitSum, 4)) return true;
      const i = y * W + x;
      if (this.wdist[i] > 3 && this.wdist[i] < INF) { a.state = "toRest"; a.food = "wallow"; a.wait = 40; return true; } // damp ground is by the water
      return false;
    }
    // monkey
    let pl = nearPlant(10, (q) => q.fruit > 0);
    if (pl) return goPlant(pl, "fruit");
    if (this.bestRegion(a, this.fruitSum, 5)) return true;
    pl = nearPlant(6, (q) => q.growth >= 1);
    if (pl) return goPlant(pl, "leaves");
    return false;
  }

  eat(a) {
    const rng = this.rng;
    const i = a.ti, pl = a.tp;
    switch (a.food) {
      case "grass": {
        const floor = a.hunger > 75 ? 0.015 : 0.06; // a starving goat grazes down to bare dirt
        const bite = Math.min(0.22, this.grass[i] - floor);
        if (bite > 0.005) {
          this.grass[i] -= bite;
          a.hunger -= bite * 14 * (0.45 + 0.55 * this.gh[i]);
          if (bite > 0.1 && rng() < 0.25) this.gutAdd(a, "grass");
          const q = this.plantAt[i];
          if (q && !q.dead && q.growth < 0.5 && q.type !== "palm") q.health -= 0.35; // seedlings get eaten with the grass
        }
        break;
      }
      case "browse": if (pl && !pl.gone && !pl.dead) { pl.health -= 0.12; a.hunger -= 5; } break;
      case "fruit":
        if (pl && !pl.gone && pl.fruit > 0) {
          pl.fruit--; a.hunger -= PLANTS[pl.type].food; this.gutAdd(a, pl.type);
          if (pl.fruit > 0 && rng() < 0.3) { pl.fruit--; this.dropFruit(pl); } // monkeys are messy eaters
        }
        break;
      case "leaves": if (pl && !pl.gone && !pl.dead) { pl.health -= 0.008; a.hunger -= 0.8; } break;
      case "fallen":
        if (this.fallen[i] > 0) { this.fallen[i]--; a.hunger -= 12; this.gutAdd(a, PLANT_TYPES[this.fallenType[i]]); }
        break;
      case "root":
        a.hunger -= 2 + 4 * this.fert[i];
        this.grass[i] *= 0.7; this.dug[i] = 250;
        break;
    }
    if (a.hunger < 0) a.hunger = 0;
  }

  findPrey(a, S) {
    let best = null, bs = 1e9;
    const R = S.sense * (this.night > 0.3 ? 1 : 0.75);
    this.near(a, R, (b, d2) => {
      if (b.sp === "leopard") return;
      const young = b.age < SPECIES[b.sp].adult;
      const s = Math.sqrt(d2) * (young ? 0.7 : 1) * (b.sp === "monkey" ? 1.25 : 1);
      if (s < bs) { bs = s; best = b; }
    });
    const pl = this.player;
    if (!best && pl.active && !pl.dead && a.hunger > 70) {
      const d = Math.hypot(pl.x - a.x, pl.y - a.y);
      if (d < 12 && !this.senseFire(pl)) best = pl; // a starving leopard turns on the castaway
    }
    return best;
  }

  thinkLeopard(a, S, young, mom) {
    const rng = this.rng, hour = this.hour;
    if (a.state === "stalk" || a.state === "chase" || a.state === "feed") return;
    if (a.thirst > 60) { a.state = "toWater"; return; }
    if (young && mom && !(a.age > S.adult * 0.6 && a.hunger > 70)) {
      if (mom.state === "feed" && mom.carc && mom.carc.meat > 0 && a.hunger > 20) { a.state = "feed"; a.carc = mom.carc; return; }
      if ((mom.x - a.x) ** 2 + (mom.y - a.y) ** 2 > 6) { a.state = "follow"; return; }
      a.state = mom.state === "rest" ? "rest" : "idle";
      return;
    }
    const act = isActive("leopard", hour);
    if (a.hunger > 30) {
      let best = null, bd = 14 * 14;
      for (const c of this.carcasses) { if (c.meat < 4) continue; const d2 = (c.x - a.x) ** 2 + (c.y - a.y) ** 2; if (d2 < bd) { bd = d2; best = c; } }
      if (best) { a.state = "feed"; a.carc = best; return; }
      if ((act || a.hunger > 65) && a.huntCd <= 0 && a.energy > 25) {
        const prey = this.findPrey(a, S);
        if (prey) { a.state = "stalk"; a.target = prey; a.timer = 170; return; }
        if (a.state === "wander") return;
        const rx = (a.x | 0) >> 3, ry = (a.y | 0) >> 3;
        let br = -1, bs = 0;
        for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
          const xx = rx + dx, yy = ry + dy;
          if (xx < 0 || yy < 0 || xx >= RW || yy >= RW) continue;
          const r = yy * RW + xx, s = (this.preyCount[r] / (1 + 0.35 * Math.hypot(dx, dy))) * (0.7 + 0.6 * rng());
          if (s > bs) { bs = s; br = r; }
        }
        if (br >= 0) this.wanderTo(a, (br % RW) * 8 + 4, ((br / RW) | 0) * 8 + 4, 40);
        else this.wanderTo(a, a.x + (rng() - 0.5) * 24, a.y + (rng() - 0.5) * 24, 40);
        a.food = "roam";
        return;
      }
    } else if (!young && a.preg <= 0 && a.cool <= 0 && a.cond > 80 && act && rng() < 0.3 * this.p.breeding) {
      let mate = null, bd = 1e9, crowd = 0;
      for (const L of this.leopards) {
        if (L === a || L.dead || L.age < S.adult) continue;
        const d2 = (L.x - a.x) ** 2 + (L.y - a.y) ** 2;
        if (d2 < 30 * 30) crowd++;
        if (d2 < bd) { bd = d2; mate = L; }
      }
      const room = Math.max(3, Math.round(this.landList.length / 700)); // one territory per seven hundred tiles or so
      if (mate && crowd < 2 && this.leopards.length < room) {
        if (bd < 16) { a.preg = S.gest; a.cool = S.cool; a.cond = 40; }
        else { this.wanderTo(a, mate.x, mate.y, 30); a.food = "roam"; return; }
      }
    }
    if (!young && rng() < 0.3) { // solitary: give way to a neighbour that is too close
      for (const L of this.leopards) {
        if (L === a || L.dead || L.age < S.adult || L.id > a.id || L.mom === a || a.mom === L) continue;
        const dx = a.x - L.x, dy = a.y - L.y, d2 = dx * dx + dy * dy;
        if (d2 < 49) { const d = Math.sqrt(d2) || 1; this.wanderTo(a, a.x + (dx / d) * 14, a.y + (dy / d) * 14, 50); a.food = "roam"; return; }
      }
    }
    if (!act || a.energy < 30 || (a.state === "rest" && a.energy < 70)) { this.goRest(a); return; }
    if (rng() < 0.3) { this.wanderTo(a, a.x + (rng() - 0.5) * 14, a.y + (rng() - 0.5) * 14, 30); a.food = ""; }
    else if (a.state !== "wander") a.state = "idle";
  }

  catchPrey(a, T) {
    if (T.isPlayer) {
      T.health -= 34; T.asleep = false;
      this.emit("hurt", T.x, T.y, "A leopard mauled you");
      a.huntCd = 240; this.wanderTo(a, a.x + (a.x - T.x) * 6, a.y + (a.y - T.y) * 6, 50); a.food = "roam";
      return;
    }
    const c = this.die(T, "killed");
    this.stats.kills++;
    this.addFear(T.x, T.y, 5, 1 * this.p.fearK);
    this.emit("kill", T.x, T.y, `A leopard killed a ${SPECIES[T.sp].name.toLowerCase()}`, T.sp);
    this.near(T, 9, (b) => { if (b.sp !== "leopard" && b.state !== "flee") { b.state = "flee"; b.fx = a.x; b.fy = a.y; b.timer = 50; } });
    a.state = "feed"; a.carc = c;
  }

  act(a, S, young) {
    const rng = this.rng;
    switch (a.state) {
      case "flee": {
        let dx = a.x - a.fx, dy = a.y - a.fy;
        const d = Math.hypot(dx, dy) || 1;
        const an = a.id * 2.4;
        this.move(a, a.x + (dx / d) * 4 + Math.cos(an) * 1.5, a.y + (dy / d) * 4 + Math.sin(an) * 1.5, (S.flee || S.speed * 1.6) * (young ? 0.85 : 1));
        a.energy -= 0.04;
        if (--a.timer <= 0) { a.state = "idle"; a.wait = 0; }
        break;
      }
      case "toWater": case "toRest": {
        if (a.state === "toRest" && a.food !== "wallow") {
          if (this.move(a, a.tx, a.ty, S.speed)) a.state = "rest";
          break;
        }
        const i = (a.y | 0) * W + (a.x | 0), d0 = this.wdist[i];
        if (d0 <= 1) {
          if (a.state === "toWater") { a.state = "drink"; a.timer = 14; } else a.state = "rest";
          break;
        }
        if (d0 === INF) { this.wanderTo(a, a.x + (rng() - 0.5) * 16, a.y + (rng() - 0.5) * 16, 40); break; }
        let best = -1, bd = d0;
        for (let k = 0; k < 8; k++) { const j = i + NB8[k]; if (this.wdist[j] < bd) { bd = this.wdist[j]; best = j; } }
        if (best < 0) { a.state = "idle"; break; }
        this.move(a, (best % W) + 0.5, ((best / W) | 0) + 0.5, S.speed * (a.thirst > 75 ? 1.6 : 1.15));
        break;
      }
      case "drink":
        a.thirst = Math.max(0, a.thirst - 8);
        if (--a.timer <= 0) { a.state = "idle"; a.wait = 0; }
        break;
      case "toFood": {
        const arrived = this.move(a, a.tx, a.ty, S.speed * (a.hunger > 70 ? 1.3 : 1));
        const close = a.tp ? (a.tx - a.x) ** 2 + (a.ty - a.y) ** 2 < 1.7 : arrived;
        if (close || arrived) {
          if (a.food === "travel") { a.state = "idle"; a.wait = 0; }
          else { a.state = "eat"; a.timer = a.food === "leaves" ? 14 : 8; }
        } else if (--a.patience <= 0) { a.state = "idle"; a.wait = 0; }
        break;
      }
      case "eat":
        if (--a.timer <= 0) { this.eat(a); a.state = "idle"; a.wait = 0; }
        break;
      case "wander":
        if (this.move(a, a.tx, a.ty, S.speed * (a.food === "roam" ? 1 : 0.6))) { a.state = "idle"; a.food = ""; }
        break;
      case "follow":
        if (a.mom && !a.mom.dead) { if ((a.mom.x - a.x) ** 2 + (a.mom.y - a.y) ** 2 > 1.5) this.move(a, a.mom.x, a.mom.y, S.speed * 1.5); else a.state = "idle"; }
        else a.state = "idle";
        break;
      case "play": {
        const T = a.target && !a.target.dead ? a.target : null;
        const tx = T ? T.x + Math.cos(this.tick * 0.2 + a.id) * 1.5 : a.tx, ty = T ? T.y + Math.sin(this.tick * 0.2 + a.id) * 1.5 : a.ty;
        this.move(a, tx, ty, (S.flee || 0.15) * 0.7);
        if (--a.timer <= 0) { a.state = "idle"; a.wait = 0; }
        break;
      }
      case "stalk": {
        const T = a.target;
        if (!T || T.dead || --a.timer <= 0) { a.state = "idle"; a.huntCd = 40; break; }
        const d = Math.hypot(T.x - a.x, T.y - a.y);
        if (d > 15) { a.state = "idle"; break; }
        if (T.state === "flee") {
          if (d < 7) { a.state = "chase"; a.timer = 48; } else { a.state = "idle"; a.huntCd = 60; }
          break;
        }
        if (d < 2.3) {
          let ps = 0.72 * this.p.leopardSkill;
          if (T.sp === "monkey" && this.shade[(T.y | 0) * W + (T.x | 0)]) ps *= 0.45; // monkeys in a tree are hard to catch
          if (T.isPlayer) ps = 1;
          if (rng() < ps) this.catchPrey(a, T);
          else { if (!T.isPlayer) this.startFlee(T, a.x, a.y, true, true); a.state = "chase"; a.timer = 40; }
          break;
        }
        this.move(a, T.x, T.y, S.speed * 0.75);
        break;
      }
      case "chase": {
        const T = a.target;
        if (!T || T.dead) { a.state = "idle"; break; }
        const d = Math.hypot(T.x - a.x, T.y - a.y);
        a.energy -= 1.1;
        this.move(a, T.x, T.y, S.sprint);
        if (d < 0.9 && this.tick % 5 === 0 && rng() < (T.isPlayer ? 0.8 : 0.4 * this.p.leopardSkill)) { this.catchPrey(a, T); break; }
        if (--a.timer <= 0 || a.energy < 8 || d > 12) { a.state = "rest"; a.huntCd = 220; a.wait = 60; }
        break;
      }
      case "feed": {
        const c = a.carc;
        if (!c || c.gone || c.meat <= 0) { a.state = "idle"; a.wait = 0; break; }
        if ((c.x - a.x) ** 2 + (c.y - a.y) ** 2 > 0.7) { this.move(a, c.x, c.y, S.speed); break; }
        const bite = Math.min(0.9, c.meat, a.hunger);
        a.hunger -= bite; c.meat -= bite;
        if (a.hunger <= 1) { a.state = "rest"; a.wait = 80; }
        break;
      }
    }
  }

  stepCarcasses() {
    for (let k = this.carcasses.length - 1; k >= 0; k--) {
      const c = this.carcasses[k];
      c.age += 10;
      if (c.meat <= 0.5 || c.age > 2 * DAY) {
        c.gone = true;
        const i = (c.y | 0) * W + (c.x | 0);
        this.fert[i] = Math.min(1, this.fert[i] + 0.5);
        for (const d of NB8) this.fert[i + d] = Math.min(1, this.fert[i + d] + 0.2);
        this.carcasses.splice(k, 1);
      }
    }
  }

  // ---------- the player: one more animal, with hands ----------
  stepPlayer() {
    const pl = this.player;
    if (!pl.active || pl.dead) return;
    pl.hunger = Math.min(100, pl.hunger + 100 / (2.5 * DAY));
    pl.thirst = Math.min(100, pl.thirst + (100 / (1.5 * DAY)) * (1 + 0.3 * this.dry));
    pl.energy = Math.max(0, Math.min(100, pl.energy + (pl.asleep ? 100 / (0.3 * DAY) : -100 / (1.5 * DAY))));
    if (pl.hunger >= 100 || pl.thirst >= 100) pl.health -= 100 / DAY;
    else if (pl.hunger < 60 && pl.thirst < 60 && pl.health < 100) pl.health += 100 / (3 * DAY);
    if (pl.asleep && (pl.energy >= 99 || pl.thirst > 85 || pl.hunger > 90)) pl.asleep = false;
    if (pl.health <= 0) { pl.health = 0; pl.dead = true; pl.asleep = false; this.emit("playerDead", pl.x, pl.y, "You died. The island goes on without you"); }
  }

  playerWalk(dx, dy) {
    const pl = this.player;
    const ok = (x, y) => {
      const xi = x | 0, yi = y | 0;
      if (xi < 2 || yi < 2 || xi >= W - 2 || yi >= H - 2) return false;
      const i = yi * W + xi;
      return this.h[i] > -0.6 && this.water[i] < 1.4;
    };
    if (this.water[(pl.y | 0) * W + (pl.x | 0)] > 0.2 || this.sea[(pl.y | 0) * W + (pl.x | 0)]) { dx *= 0.55; dy *= 0.55; }
    if (ok(pl.x + dx, pl.y + dy)) { pl.x += dx; pl.y += dy; }
    else if (ok(pl.x + dx, pl.y)) pl.x += dx;
    else if (ok(pl.x, pl.y + dy)) pl.y += dy;
  }

  tire(n) { const pl = this.player; if (pl.active) pl.energy = Math.max(0, pl.energy - n); }

  // Each action answers { ok, msg } so the page can say what happened.
  use(i) {
    const pl = this.player, x = (i % W) + 0.5, y = ((i / W) | 0) + 0.5;
    for (const c of this.carcasses) {
      if ((c.x - x) ** 2 + (c.y - y) ** 2 < 1.5 && c.meat > 1) {
        const bite = Math.min(40, c.meat); c.meat -= bite; pl.hunger = Math.max(0, pl.hunger - bite);
        return { ok: true, msg: "You ate meat from the carcass" };
      }
    }
    const q = this.plantAt[i];
    if (q && !q.dead && q.fruit > 0) {
      q.fruit--; pl.hunger = Math.max(0, pl.hunger - PLANTS[q.type].food * 1.4); pl.seeds[q.type]++;
      if (q.type === "palm") pl.thirst = Math.max(0, pl.thirst - 30);
      return { ok: true, msg: q.type === "palm" ? "You drank and ate a coconut, and kept one to plant" : `You ate a ${q.type === "fig" ? "fig" : "guava"} and kept its seeds` };
    }
    if (this.fallen[i] > 0) {
      const type = PLANT_TYPES[this.fallenType[i]];
      this.fallen[i]--; pl.hunger = Math.max(0, pl.hunger - 12); pl.seeds[type]++;
      return { ok: true, msg: "You ate fallen fruit and kept its seeds" };
    }
    if (this.sea[i]) return { ok: false, msg: "Sea water. You cannot drink it" };
    if (this.water[i] > 0.005) { pl.thirst = 0; pl.waterCarry = 8; return { ok: true, msg: "You drank and filled a coconut shell with water" }; }
    if (q && !q.dead) return { ok: false, msg: q.growth < 1 ? "This plant is too young to fruit" : "No ripe fruit here" };
    return { ok: false, msg: "" };
  }

  dig(i) {
    if (this.sea[i]) return { ok: false, msg: "You cannot dig the sea" };
    if (this.plantAt[i]) return { ok: false, msg: "Cut the plant first" };
    if (this.h[i] <= 0.06) return { ok: false, msg: "This is as deep as it goes" };
    this.h[i] = Math.max(0.05, this.h[i] - 0.5); this.grass[i] = 0; this.dug[i] = 250; this.rock[i] = 0;
    this.tire(1.5);
    return { ok: true, msg: "" };
  }

  raise(i) {
    if (this.sea[i]) return { ok: false, msg: "Too deep to build here" };
    if (this.plantAt[i]) return { ok: false, msg: "Cut the plant first" };
    this.h[i] += 0.5; this.grass[i] = 0; this.dug[i] = 250;
    this.tire(1.5);
    return { ok: true, msg: "" };
  }

  plant(i, type) {
    const pl = this.player;
    if (type === "grass") {
      if (this.sea[i] || this.water[i] > 0.1 || this.grass[i] > 0.1) return { ok: false, msg: "" };
      this.grass[i] = 0.15; this.gh[i] = 1; this.tire(0.5);
      return { ok: true, msg: "" };
    }
    if (this.sea[i] || this.plantAt[i] || this.water[i] > 0.02) return { ok: false, msg: "Nothing can be planted here" };
    if (pl.active && pl.seeds[type] <= 0) return { ok: false, msg: `No ${type} seeds. Eat a ${type === "palm" ? "coconut" : type} to get some` };
    if (pl.active) pl.seeds[type]--;
    this.addPlant(type, i % W, (i / W) | 0);
    this.tire(1);
    return { ok: true, msg: "" };
  }

  pour(i) {
    const pl = this.player;
    if (this.sea[i]) return { ok: false, msg: "" };
    if (pl.active && pl.waterCarry <= 0) return { ok: false, msg: "The shell is empty. Fill it at fresh water" };
    if (pl.active) pl.waterCarry--;
    this.moist[i] = 1;
    for (const d of NB8) this.moist[i + d] = Math.min(1, this.moist[i + d] + 0.5);
    return { ok: true, msg: "" };
  }

  cut(i) {
    const q = this.plantAt[i];
    if (!q) return { ok: false, msg: "Nothing to cut here" };
    this.removePlant(q);
    this.player.wood += Math.max(1, Math.round(PLANTS[q.type].wood * q.growth));
    this.tire(q.growth * 3);
    return { ok: true, msg: `You cut down a ${PLANTS[q.type].name.toLowerCase()}` };
  }

  light(i) {
    if (this.sea[i] || this.water[i] > 0.006) return { ok: false, msg: "Too wet to burn" };
    if (this.ignite(i)) return { ok: true, msg: "" };
    if (this.burn[i]) return { ok: false, msg: "" };
    this.camps.push({ i, t: DAY }); this.burn[i] = 255;
    return { ok: true, msg: "You lit a campfire. It burns for a day and keeps animals away" };
  }

  // Kill the animal nearest to a point. The castaway throws a spear and can miss.
  strike(x, y) {
    const pl = this.player;
    let best = null, bd = 2.2;
    for (const a of this.animals) { if (a.dead) continue; const d2 = (a.x - x) ** 2 + (a.y - y) ** 2; if (d2 < bd) { bd = d2; best = a; } }
    if (!best) return { ok: false, msg: "" };
    const name = SPECIES[best.sp].name.toLowerCase();
    if (pl.active) {
      const d = Math.hypot(best.x - pl.x, best.y - pl.y);
      if (d > 6) return { ok: false, msg: "Too far to throw" };
      this.tire(3);
      if (this.rng() > 0.8 - 0.09 * d) { this.startFlee(best, pl.x, pl.y, true, false); return { ok: false, msg: `Your spear missed the ${name}` }; }
    }
    this.die(best, "speared");
    this.near(best, 8, (b) => { if (b.sp !== "leopard") { b.state = "flee"; b.fx = x; b.fy = y; b.timer = 50; } });
    return { ok: true, msg: `You killed a ${name}` };
  }

  addAnimal(x, y, sp) {
    if (!this.passable(x, y)) return { ok: false, msg: "" };
    this.spawn(sp, x, y, SPECIES[sp].adult * 1.2);
    if (this.extinct) delete this.extinct[sp];
    return { ok: true, msg: "" };
  }

  // ---------- one tick ----------
  step() {
    this.tick++;
    const t = this.tick;
    const wasWet = this.wetSeason;
    this.setClock();
    if (wasWet !== this.wetSeason) this.emit("season", 0, 0, this.wetSeason ? "The rains return. Wet season begins" : "The rains stop. Dry season begins");
    this.stepWater(1);
    this.stepStorms();
    if (t % 6 === 0) this.stepMoist();
    this.stepGrass(t % 20);
    this.stepPlants();
    if (this.fires.length || this.camps.length) this.stepFire();
    if (t % 100 === 0) this.computeWaterDist();
    if (t % 60 === 0) this.computeRegions();
    this.stepAnimals();
    if (t % 10 === 0) this.stepCarcasses();
    this.stepPlayer();
    if (t % this.hist.every === 0) this.record();
  }

  counts() {
    const c = { goat: 0, pig: 0, monkey: 0, leopard: 0 };
    for (const a of this.animals) if (!a.dead) c[a.sp]++;
    return c;
  }

  record() {
    const hs = this.hist, c = this.counts();
    let green = 0, wet = 0, trees = 0;
    for (const i of this.landList) { if (this.grass[i] > 0.1 && this.gh[i] > 0.5) green++; if (this.water[i] > 0.005) wet++; }
    for (const pl of this.plants) if (!pl.gone && !pl.dead && pl.growth >= 1) trees++;
    hs.t.push(this.tick); hs.goat.push(c.goat); hs.pig.push(c.pig); hs.monkey.push(c.monkey); hs.leopard.push(c.leopard);
    hs.green.push(Math.round((green / this.landList.length) * 100)); hs.trees.push(trees); hs.water.push(wet);
    if (hs.t.length > 1600) { // halve the record and sample half as often
      for (const k of ["t", "goat", "pig", "monkey", "leopard", "green", "trees", "water"]) hs[k] = hs[k].filter((_, j) => j % 2 === 0);
      hs.every *= 2;
    }
  }
}
