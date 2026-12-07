// Living Island, second prototype. Every rule of the world is here; nothing in this file draws.
// One tick is a tenth of a second. A day is 15 minutes.
export const W = 256, H = 256, N = W * H, DAY = 9000, YEAR = 6;
const NB4 = [-1, 1, -W, W], NB8 = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1], INF = 65535;
const CELL = 4, FW = W / CELL; // fear is kept on a coarse grid
const RG = 16, RW = W / RG;    // humidity regions

export const SP = {
  goat:    { walk: 0.11, run: 0.40, sense: 7, pSense: 5.5, hp: 100, life: 24, adult: 3, gest: 2, cool: 9, hungerDays: 1.1, thirstDays: 1.0, meat: 5, spread: 4.5, range: 26, minFood: 0.2, split: 9 },
  pig:     { walk: 0.10, run: 0.40, sense: 6.5, pSense: 4.5, hp: 120, life: 20, adult: 3, gest: 1.5, cool: 5, hungerDays: 1.2, thirstDays: 0.9, meat: 6, spread: 2, range: 22, minFood: 0.3, split: 2 },
  monkey:  { walk: 0.12, run: 0.44, sense: 8, pSense: 4.5, hp: 60, life: 30, adult: 4, gest: 2, cool: 5, hungerDays: 1.2, thirstDays: 1.1, meat: 2, spread: 4, range: 18, minFood: 0.5, split: 10 },
  leopard: { walk: 0.10, run: 0.55, sense: 13, pSense: 0, hp: 160, life: 40, adult: 6, gest: 3, cool: 8, hungerDays: 2.6, thirstDays: 1.2, meat: 4, spread: 0, range: 55 },
};
export const NAMES = { goat: "goat", pig: "wild pig", monkey: "monkey", leopard: "leopard" };
export const PL = {
  guava: { need: 0.15, drought: 190, grow: 2, max: 4, perDay: 2.2, wetOnly: true, sprout: 0.05, shade: 0, life: 30, wood: 1, chop: 2, hum: 0.3 },
  fig:   { need: 0.3, drought: 300, grow: 4, max: 8, perDay: 3, sprout: 0.04, shade: 2, life: 90, wood: 5, chop: 6, hum: 1 },
  palm:  { need: 0, drought: 1e9, grow: 3, max: 3, perDay: 0.8, sprout: 0.03, shade: 1, life: 60, wood: 3, chop: 4, hum: 0.4 },
};
const FRUIT = { guava: "guava", fig: "fig", palm: "coconut" };
const SEEDOF = { guava: "guava", fig: "fig", coconut: "palm" };
export const FOOD = {
  guava: { hunger: 14, thirst: 4, seed: "seed_guava", say: "Sweet. You keep the seeds." },
  fig: { hunger: 16, thirst: 3, seed: "seed_fig", say: "You keep the seeds." },
  coconut: { hunger: 14, thirst: 18 },
  meat: { hunger: 12, hp: -8, say: "Raw meat sits badly. Cook it on a fire." },
  cooked: { hunger: 42, hp: 6 },
};
export const RECIPES = [
  { id: "axe", name: "Stone axe", cost: { wood: 2, stone: 2, fiber: 2 }, tool: true, text: "Fells bushes and trees for wood." },
  { id: "fire", name: "Campfire", cost: { wood: 3, stone: 2 }, text: "Light, cooked meat, and leopards keep away. Dry grass beside it can catch." },
  { id: "shelter", name: "Lean-to", cost: { wood: 4, fiber: 6 }, text: "Sleep through the night. You wake here if you die." },
  { id: "shovel", name: "Digging stick", cost: { wood: 2, stone: 1 }, tool: true, text: "Dig a tile lower and carry the earth away. Water finds the ditch. Set the earth down to build a dam." },
  { id: "spear", name: "Spear", cost: { wood: 2, stone: 1, fiber: 2 }, tool: true, text: "Throw it at an animal up to five steps away." },
  { id: "shell", name: "Water shell", cost: { coconut: 1 }, tool: true, text: "Carries three drinks. Pour it on a plant in the dry season." },
  { id: "torch", name: "Torch", cost: { wood: 1, fiber: 2 }, tool: true, text: "Light to walk by at night. It can set dry grass alight." },
  { id: "fence", name: "Fence x3", cost: { wood: 2 }, gives: 3, text: "Animals cannot pass. Keeps goats off young plants." },
];

// What the island tells you about a place you changed: [what happened, how many times, the line].
const TELL = {
  ditch: [
    ["flood", 2, "Water is running into your ditch."],
    ["wet", 8, "The soil along your ditch is turning dark and wet."],
    ["green", 8, "Grass is coming up green along your ditch."],
    ["green", 40, "Your ditch has drawn a green strip through the dry ground."],
    ["drink", 1, "A {sp} came to drink at your ditch.", "flood", 2],
    ["eat", 1, "A {sp} is feeding on what your ditch watered.", "green", 8],
    ["sprout", 1, "A seedling came up in the wet soil by your ditch."],
    ["dry", 6, "The old stream bed below your ditch is running dry."],
    ["wither", 12, "Grass along the old stream is yellowing. Your ditch took its water."],
  ],
  dam: [
    ["flood", 5, "Water is backing up behind your dam."],
    ["flood", 28, "A pond has formed behind your dam."],
    ["dry", 6, "Below your dam the stream has stopped."],
    ["wither", 12, "Grass below your dam is dying of thirst."],
    ["drink", 1, "A {sp} came to drink at your pond.", "flood", 5],
    ["thirst", 1, "A {sp} died of thirst below your dam."],
    ["green", 12, "The banks of your pond are turning green.", "flood", 5],
  ],
  fire: [
    ["burn", 12, "Your fire is spreading through the dry grass."],
    ["burn", 120, "The fire you lit has burned a wide scar."],
    ["killed", 1, "A {sp} died in your fire."],
    ["green", 12, "New grass is coming up through the ash of your fire."],
    ["eat", 3, "A {sp} has come to graze the fresh growth on your burn.", "green", 12],
    ["sprout", 2, "Seedlings are rising from the ash."],
  ],
  cut: [
    ["wither", 6, "Without the shade of the trees you felled, the ground is drying out."],
    ["green", 10, "Grass is taking the clearing you cut."],
    ["hunger", 1, "A {sp} starved near the trees you felled."],
  ],
  plant: [
    ["grown", 1, "What you planted has grown up."],
    ["fruit", 1, "Your planting is bearing fruit."],
    ["eatmine", 1, "A {sp} is eating the fruit of a plant you grew."],
    ["nibbled", 1, "A goat ate one of your seedlings. A fence would stop it."],
    ["sprout", 1, "Your planting is seeding itself: a new seedling came up nearby.", "fruit", 1],
    ["dead", 1, "A plant of yours died of drought."],
  ],
  camp: [
    ["firefear", 1, "A leopard turned away from the light of your fire."],
    ["avoid", 2, "A {sp} bolted when it came near your camp."],
    ["tall", 30, "Grazers keep clear of your camp now. The grass around it is growing tall.", "avoid", 2],
    ["burn", 3, "Your campfire set the dry grass alight."],
  ],
  hunt: [
    ["tall", 20, "With fewer mouths here, the grass where you hunted is growing tall."],
  ],
};
const SITE_NAME = { ditch: "Your ditch", dam: "Your dam", fire: "Your burn", cut: "Your clearing", plant: "Your planting", camp: "Your camp", hunt: "Your hunting ground" };
export { SITE_NAME };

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
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

export class Sim {
  constructor(seed = 1) {
    this.seed = seed; this.rng = mulberry32(seed * 7919 + 13);
    const f = () => new Float32Array(N), u = () => new Uint8Array(N);
    this.h = f(); this.water = f(); this.wv = f(); this.dw = f(); this.moist = f(); this.fert = f(); this.fert0 = f(); this.bias = f();
    this.grass = f(); this.gh = f();
    this.sea = u(); this.sand = u(); this.rock = u(); this.shade = u(); this.st = u(); this.burn = u(); this.ash = u();
    this.dung = u(); this.rooted = u(); this.block = u(); this.dug = u(); this.seen = u();
    this.site = new Uint16Array(N); this.wdist = new Uint16Array(N); this.queue = new Int32Array(N);
    this.objAt = new Int32Array(N).fill(-1); this.objs = []; this.free = [];
    this.fear = new Float32Array(FW * FW); this.hum = new Float32Array(RW * RW);
    this.landList = []; this.sandList = []; this.springs = []; this.lakes = []; this.storms = [];
    this.plants = []; this.fires = []; this.burning = []; this.animals = []; this.groups = []; this.leopards = [];
    this.sites = []; this.out = []; this.nextId = 1; this.shadeDirty = true;
    this.stats = { born: {}, died: {}, kills: 0, sprouts: 0, burned: 0 };
    this.goal = { drank: 0, wood: 0, stone: 0, fiber: 0, ate: 0, slept: 0 };
    this.tick = Math.round(DAY / 24); // 07:00
    this.player = { x: 0, y: 0, hp: 100, hunger: 25, thirst: 30, energy: 100, held: "hand", shell: 0, cd: 0, face: 1, asleep: false, dead: false, moving: false,
      tools: { hand: true }, inv: { wood: 0, stone: 0, fiber: 0, guava: 0, fig: 0, coconut: 0, meat: 0, cooked: 0, earth: 0, seed_guava: 0, seed_fig: 0, fire: 0, fence: 0, shelter: 0 }, spawn: null, hurtT: 0 };
    this.setClock();
    this.gen();
  }

  setClock() {
    const d = this.tick / DAY, fr = d - Math.floor(d);
    this.dayNum = Math.floor(d) + 1;
    this.hour = (fr * 24 + 6) % 24;
    const hr = this.hour;
    this.night = hr >= 21 || hr < 4.5 ? 1 : hr >= 19 ? sstep((hr - 19) / 2) : hr < 6.5 ? 1 - sstep((hr - 4.5) / 2) : 0;
    const sd = (d + 2) % YEAR; // the game opens on the last wet day
    this.dry = sd < 3 ? 0 : sd < 4 ? sstep(sd - 3) : sd < 5.5 ? 1 : 1 - sstep((sd - 5.5) / 0.5);
    this.season = sd < 3 ? "Wet season" : "Dry season";
  }

  // ---------- making the island ----------
  gen() {
    const rng = this.rng, noise = makeNoise(rng), { h, sea, sand, rock, moist, fert, fert0, bias } = this;
    const mx = W * 0.42 + (rng() - 0.5) * 12, my = H * 0.5 + (rng() - 0.5) * 16;
    this.peak = { x: mx, y: my };
    const ox = rng() * 40, oy = rng() * 40;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const nx = (x - W / 2 + 0.5) / (W / 2), ny = (y - H / 2 + 0.5) / (H / 2), d = Math.hypot(nx, ny);
      const n = noise(x / 60 + ox, y / 60 + oy), n2 = noise(x / 18 + 70 + ox, y / 18 + 70 + oy), n3 = noise(x / 9 + 150, y / 9 + 150);
      const e = 0.56 + (n - 0.5) * 1.5 + (n2 - 0.5) * 0.28 - Math.pow(d, 2.6) * 0.95;
      const m = Math.exp(-((x - mx) ** 2 + (y - my) ** 2) / (2 * 28 * 28));
      let hh = e * 8 + m * 9;
      if (hh > 0) hh = hh * 0.85 + 0.12;
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) hh = -3;
      h[i] = hh;
      const k = clamp((x + (n2 - 0.5) * 80 - (mx + 14)) / 48, 0, 1);
      bias[i] = 1 - 0.86 * k * k * (3 - 2 * k);
      fert0[i] = 0.18 + 0.3 * noise(x / 14 + 200, y / 14 + 200);
      fert[i] = fert0[i];
      if (hh > 9.5 || (hh > 2.5 && n3 > 0.74)) rock[i] = 1;
    }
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
    for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
      const i = y * W + x;
      if (sea[i]) { rock[i] = 0; continue; }
      let near = false;
      for (let dy = -3; dy <= 3 && !near; dy++) for (let dx = -3; dx <= 3; dx++) if (sea[i + dy * W + dx]) { near = true; break; }
      if (near && h[i] < 0.9) { sand[i] = 1; rock[i] = 0; this.sandList.push(i); }
      this.landList.push(i);
      moist[i] = sand[i] ? 0.05 : bias[i] * 0.6;
    }
    this.drain();
    const a0 = rng() * Math.PI * 2, cut = new Float32Array(N), lakeSpots = [];
    for (let k = 0; k < 4; k++) {
      const a = a0 + (k * Math.PI * 2) / 4 + (rng() - 0.5) * 0.5, r = 12 + rng() * 6;
      const x = Math.round(mx + Math.cos(a) * r), y = Math.round(my + Math.sin(a) * r);
      this.springs.push(y * W + x);
      const path = [];
      for (let i = y * W + x, n = 0; n < 400 && !sea[i]; n++) {
        path.push(i);
        let best = i;
        for (const d of NB4) if (h[i + d] < h[best]) best = i + d;
        if (best === i) break;
        i = best;
      }
      for (const j of path) { const k = Math.min(1, h[j] / 1.2); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const r = Math.max(Math.abs(dx), Math.abs(dy)), jj = j + dy * W + dx; cut[jj] = Math.max(cut[jj], (r === 0 ? 0.6 : r === 1 ? 0.35 : 0.15) * k); } }
      const c = path[Math.floor(path.length * (0.3 + rng() * 0.3))];
      if (c === undefined || path.length < 24) continue;
      lakeSpots.push([c, 3.5 + rng() * 2]);
      this.lakes.push({ x: c % W, y: (c / W) | 0 });
    }
    for (let i = 0; i < N; i++) if (cut[i] && !sea[i]) { h[i] = Math.max(0.03, h[i] - cut[i]); if (cut[i] > 0.3) rock[i] = 0; }
    for (const [c, lr] of lakeSpots) for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
      const j = c + dy * W + dx, dd = Math.hypot(dx, dy) / lr;
      if (dd < 1 && !sea[j] && !sand[j]) { h[j] = Math.max(0.08, h[j] - 1.6 * (1 - dd * dd)); rock[j] = 0; }
    }
    for (let k = 0; k < 4200; k++) {
      this.stepWater(k < 2800 ? 3 : 1);
      if (k % 6 === 0) this.stepMoist();
    }
    for (const i of this.landList) if (!sand[i]) moist[i] = Math.max(moist[i], bias[i] * 0.85);
    this.computeWaterDist();
    for (const i of this.landList) {
      if (sand[i] || rock[i] || this.water[i] > 0.02) continue;
      if (moist[i] > 0.2) { this.grass[i] = 0.4 + 0.5 * rng(); this.gh[i] = 1; }
    }
    // fig groves by the water, guava in the wet lowland, palms on the beaches
    const groves = [];
    for (let tries = 0; tries < 4000 && groves.length < 10; tries++) {
      const i = this.landList[(rng() * this.landList.length) | 0], x = i % W, y = (i / W) | 0;
      if (this.wdist[i] < 2 || this.wdist[i] > 7 || sand[i] || rock[i] || bias[i] < 0.25) continue;
      if (groves.some((g) => Math.hypot(g.x - x, g.y - y) < 30)) continue;
      groves.push({ x, y });
      const n = 4 + ((rng() * 4) | 0);
      for (let k = 0, t = 0; k < n && t < 60; t++) {
        const xx = x + Math.round((rng() - 0.5) * 12), yy = y + Math.round((rng() - 0.5) * 12);
        if (this.canPlant(yy * W + xx, "fig", 2)) { this.addPlant("fig", xx, yy, 0.75 + rng() * 0.25).fruit = rng() * 6; k++; }
      }
    }
    this.groves = groves;
    this.scatter("fig", 14, (i) => this.wdist[i] >= 1 && this.wdist[i] <= 5, 3);
    this.scatter("guava", 300, (i) => moist[i] > 0.45, 2);
    this.scatter("palm", 130, (i) => sand[i] === 1, 2);
    for (let k = 0; k < 520; k++) { // loose stones: on rock, in stream beds, here and there
      const i = this.landList[(rng() * this.landList.length) | 0];
      if (this.objAt[i] >= 0 || this.water[i] > 0.3) continue;
      if (rock[i] ? rng() < 0.5 : this.water[i] > 0.004 ? rng() < 0.8 : rng() < 0.12) this.addObj({ k: "stone" }, i);
    }
    for (const i of this.landList) if (this.water[i] > 0.004 && this.water[i] < 0.2 && rng() < 0.22) this.dropNear(i, { k: "stone" }, 2); // stream beds are stony
    for (const p of this.plants.slice()) if (p.k !== "guava" && rng() < 0.8) this.dropNear(p.i, { k: "stick" }, 3);
    for (let k = 0; k < 160; k++) { const i = this.sandList[(rng() * this.sandList.length) | 0]; if (this.objAt[i] < 0) this.addObj({ k: "stick" }, i); }
    this.refreshShade();
    // animals: each kind keeps to its own ground, groups well apart
    const place = (sp, groupsN, size, ok, gap) => {
      for (let g = 0, t = 0; g < groupsN && t < 6000; t++) {
        const i = this.landList[(rng() * this.landList.length) | 0], x = i % W, y = (i / W) | 0;
        if (!ok(i) || this.wdist[i] > 30) continue;
        if (this.groups.some((o) => Math.hypot(o.hx - x, o.hy - y) < (o.sp === sp ? gap : 16))) continue;
        const grp = this.newGroup(sp, x, y);
        const n = typeof size === "function" ? size() : size;
        for (let k = 0; k < n; k++) {
          const a = this.spawn(sp, grp, x + (rng() - 0.5) * 5, y + (rng() - 0.5) * 5, SP[sp].adult * (0.4 + rng() * 3));
          if (sp === "pig" && k > 0) { a.age = rng() * 1.2; a.mom = grp.members[0].id; }
        }
        g++;
      }
    };
    place("monkey", 3, () => 5 + ((rng() * 3) | 0), (i) => this.shade[i] === 1 && this.bias[i] > 0.4, 50);
    place("goat", 5, () => 5 + ((rng() * 3) | 0), (i) => this.grass[i] > 0.4 && !this.shade[i] && this.h[i] > 1.2, 45);
    place("pig", 9, () => 1 + ((rng() * 3) | 0), (i) => moist[i] > 0.55 && this.wdist[i] < 8 && this.water[i] < 0.05 && !sand[i], 26);
    place("leopard", 3, 1, (i) => this.grass[i] > 0.2 && this.h[i] > 2, 62);
    // the castaway wakes on a western beach, near fresh water
    let best = this.sandList[0], bs = 1e9;
    for (const i of this.sandList) {
      if (this.water[i] > 0.003 || this.wdist[i] === INF) continue;
      let nearL = false; for (const l of this.leopards) if (Math.hypot(l.x - (i % W), l.y - ((i / W) | 0)) < 45) nearL = true;
      const s = this.wdist[i] + (nearL ? 40 : 0) + rng() * 3 + (this.wdist[i] < 4 ? 8 : 0) + (this.bias[i] < 0.55 ? 25 : 0);
      if (s < bs) { bs = s; best = i; }
    }
    this.player.x = (best % W) + 0.5; this.player.y = ((best / W) | 0) + 0.5;
    this.player.spawn = { x: this.player.x, y: this.player.y };
    // the tide leaves a little to start with: driftwood, stones, and a bush in fruit not far inland
    for (let k = 0; k < 5; k++) { this.dropNear(best, { k: "stick" }, 6); this.dropNear(best, { k: "stone" }, 7); }
    let fruitNear = false;
    for (const p of this.plants) if (p.k === "guava" && p.size >= 0.8 && Math.hypot(p.x - this.player.x, p.y - this.player.y) < 10) { fruitNear = true; p.fruit = Math.max(p.fruit, 3); }
    for (let t = 0; t < 300 && !fruitNear; t++) {
      const x = (best % W) + Math.round((rng() - 0.5) * 18), y = ((best / W) | 0) + Math.round((rng() - 0.5) * 18);
      if (this.canPlant(y * W + x, "guava", 1)) { this.addPlant("guava", x, y, 1).fruit = 3; fruitNear = true; }
    }
    for (let i = 0; i < N; i++) this.st[i] = this.flags(i);
    this.reveal();
  }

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

  scatter(type, count, ok, gap) {
    const L = type === "palm" ? this.sandList : this.landList, rng = this.rng;
    for (let n = 0, t = 0; n < count && t < count * 40; t++) {
      const i = L[(rng() * L.length) | 0];
      if (!ok(i) || !this.canPlant(i, type, gap)) continue;
      const p = this.addPlant(type, i % W, (i / W) | 0, 0.3 + rng() * 0.7);
      p.fruit = p.size > 0.8 ? rng() * PL[type].max * 0.7 : 0; p.age = rng() * PL[type].life * 0.6; n++;
    }
  }

  // ---------- things that sit on a tile ----------
  addObj(o, i) {
    if (this.objAt[i] >= 0) return null;
    const id = this.free.length ? this.free.pop() : this.objs.length;
    o.i = i; o.x = i % W; o.y = (i / W) | 0; o.id = id;
    this.objs[id] = o; this.objAt[i] = id;
    return o;
  }
  delObj(o) {
    if (!o || this.objs[o.id] !== o) return;
    this.objs[o.id] = null; this.objAt[o.i] = -1; this.free.push(o.id);
    if (PL[o.k]) { const k = this.plants.indexOf(o); if (k >= 0) this.plants.splice(k, 1); this.shadeDirty = true; }
    if (o.k === "fire") { const k = this.fires.indexOf(o); if (k >= 0) this.fires.splice(k, 1); }
    if (o.k === "fence" || o.k === "shelter") this.block[o.i] = 0;
    o.gone = true;
  }
  dropNear(i, o, r) {
    for (let t = 0; t < 8; t++) {
      const j = i + Math.round((this.rng() - 0.5) * 2 * r) + Math.round((this.rng() - 0.5) * 2 * r) * W;
      if (j > W && j < N - W && !this.sea[j] && this.objAt[j] < 0 && this.water[j] < 0.2) return this.addObj(o, j);
    }
    return null;
  }
  canPlant(i, type, gap) {
    if (i < 3 * W || i >= N - 3 * W || this.sea[i] || this.rock[i] || this.objAt[i] >= 0 || this.water[i] > 0.02) return false;
    if (type !== "palm" && this.sand[i]) return false;
    const x = i % W, y = (i / W) | 0;
    for (let dy = -gap; dy <= gap; dy++) for (let dx = -gap; dx <= gap; dx++) {
      const o = this.objs[this.objAt[(y + dy) * W + x + dx]];
      if (o && PL[o.k]) return false;
    }
    return true;
  }
  addPlant(type, x, y, size) {
    const p = this.addObj({ k: type, size, fruit: 0, age: 0, dryT: 0, chop: 0, mine: false }, y * W + x);
    if (p) { this.plants.push(p); this.shadeDirty = true; this.grass[p.i] *= 0.5; }
    return p;
  }
  trySprout(i, type, chance) {
    if (this.rng() > chance || !this.canPlant(i, type, 1)) return null;
    if (type !== "palm" && this.moist[i] < PL[type].need + 0.05) return null;
    let near = 0; const x = i % W, y = (i / W) | 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const o = this.objs[this.objAt[(y + dy) * W + x + dx]]; if (o && PL[o.k]) near++; }
    if (near >= 5) return null;
    const p = this.addPlant(type, x, y, 0.05);
    if (p) { this.stats.sprouts++; this.ev(i, "sprout"); }
    return p;
  }
  refreshShade() {
    this.shadeDirty = false; this.shade.fill(0); this.hum.fill(0);
    for (const p of this.plants) {
      if (p.size < 0.6) continue;
      const P = PL[p.k], r = P.shade;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 1) this.shade[p.i + dy * W + dx] = 1;
      this.hum[((p.y / RG) | 0) * RW + ((p.x / RG) | 0)] += P.hum / 14;
    }
    for (let k = 0; k < this.hum.length; k++) if (this.hum[k] > 1) this.hum[k] = 1;
  }

  // ---------- water (law 1): each tile shares its water among its lower neighbours, most to the steepest ----------
  stepWater(mul) {
    const { h, water, sea, dw, wv } = this;
    const flow = 0.02 * mul * (1 - 0.45 * this.dry);
    for (const s of this.springs) water[s] += flow;
    dw.fill(0);
    for (let y = 1; y < H - 1; y++) {
      for (let i = y * W + 1, e = y * W + W - 1; i < e; i++) {
        const w = water[i];
        if (w <= 0) continue;
        if (sea[i]) { water[i] = 0; continue; }
        const s = h[i] + w;
        let a = s - (sea[i - 1] ? 0 : h[i - 1] + water[i - 1]), b = s - (sea[i + 1] ? 0 : h[i + 1] + water[i + 1]);
        let c = s - (sea[i - W] ? 0 : h[i - W] + water[i - W]), d = s - (sea[i + W] ? 0 : h[i + W] + water[i + W]);
        if (a < 0) a = 0; if (b < 0) b = 0; if (c < 0) c = 0; if (d < 0) d = 0;
        const md = a > b ? (a > c ? (a > d ? a : d) : c > d ? c : d) : b > c ? (b > d ? b : d) : c > d ? c : d;
        if (md <= 0) continue;
        const m = Math.min(w, md * 0.5) / (a + b + c + d);
        dw[i] -= m * (a + b + c + d);
        if (a) dw[i - 1] += m * a; if (b) dw[i + 1] += m * b; if (c) dw[i - W] += m * c; if (d) dw[i + W] += m * d;
      }
    }
    const ev = 0.00003 * (1 + 1.6 * this.dry) * (this.night > 0.5 ? 0.6 : 1.2);
    for (let i = W; i < N - W; i++) {
      const d = dw[i];
      if (d === 0 && water[i] <= 0) { if (wv[i] > 0) wv[i] = wv[i] < 0.0005 ? 0 : wv[i] * 0.85; continue; }
      const w = water[i] + d - ev;
      water[i] = w < 0 || sea[i] ? 0 : w;
      wv[i] += (water[i] - wv[i]) * 0.15;
    }
  }

  // ---------- soil moisture (law 2) ----------
  stepMoist() {
    const { moist, water, sea, shade, sand } = this;
    const decay = 0.00012 + 0.0002 * this.dry;
    for (let y = 1; y < H - 1; y++) {
      for (let i = y * W + 1, e = y * W + W - 1; i < e; i++) {
        if (sea[i]) continue;
        if (water[i] > 0.003) { moist[i] = 1; continue; }
        let m = moist[i];
        m += 0.008 * (moist[i - 1] + moist[i + 1] + moist[i - W] + moist[i + W] - 4 * m);
        if (m < 0.92 && (water[i - 1] > 0.003 || water[i + 1] > 0.003 || water[i - W] > 0.003 || water[i + W] > 0.003)) m += 0.03 * (0.95 - m);
        m -= decay * (sand[i] ? 4 : shade[i] ? 0.55 : 1);
        moist[i] = m < 0 ? 0 : m > 1 ? 1 : m;
      }
    }
  }

  // ---------- rain: storms cross from the west; forest makes more of its own (law 7) ----------
  stepStorms() {
    const rng = this.rng, t = this.tick, L = this.landList;
    if (t % 30 === 0 && this.storms.length < 5) {
      const i = L[(rng() * L.length) | 0], hm = this.hum[(((i / W) | 0) >> 4) * RW + ((i % W) >> 4)];
      const pr = 0.05 * ((1 - this.dry) * this.bias[i] + 0.06 * this.bias[i] + 0.5 * hm * (1 - 0.7 * this.dry));
      if (rng() < pr) this.storms.push({ x: (i % W) - 12, y: (i / W) | 0, r: 13 + rng() * 10, life: 600 + rng() * 900, vx: 0.02 + rng() * 0.03, vy: (rng() - 0.5) * 0.03 });
    }
    const { water, moist, sea } = this;
    for (let k = this.storms.length - 1; k >= 0; k--) {
      const s = this.storms[k];
      s.x += s.vx; s.y += s.vy;
      if (--s.life <= 0) { this.storms.splice(k, 1); continue; }
      if (t % 4) continue;
      const r = s.r, r2 = r * r;
      const x0 = Math.max(1, Math.floor(s.x - r)), x1 = Math.min(W - 2, Math.ceil(s.x + r));
      const y0 = Math.max(1, Math.floor(s.y - r)), y1 = Math.min(H - 2, Math.ceil(s.y + r));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x - s.x, dy = y - s.y;
        if (dx * dx + dy * dy > r2) continue;
        const i = y * W + x;
        if (sea[i]) continue;
        water[i] += 0.00008;
        const m = moist[i] + 0.01; moist[i] = m > 1 ? 1 : m;
        if (this.burn[i] > 4) this.burn[i] = 4;
      }
    }
  }
  rainAt(x, y) {
    for (const s of this.storms) { const dx = x - s.x, dy = y - s.y; if (dx * dx + dy * dy < s.r * s.r) return true; }
    return false;
  }

  // ---------- grass and the slow bookkeeping of each tile ----------
  flags(i) {
    const g = this.grass[i], hl = this.gh[i];
    return (this.water[i] > 0.01 ? 1 : 0) | (this.moist[i] > 0.3 ? 2 : 0) | (g > 0.25 && hl > 0.5 ? 4 : 0) | (g > 0.85 && hl > 0.5 ? 8 : 0);
  }
  stepTiles(phase) {
    const { grass, gh, moist, water, sea, sand, rock, fert, fert0, st, rng } = this;
    const rate = 0.045 * (1 - 0.3 * this.dry);
    for (let i = W * 2 + phase; i < N - W * 2; i += 60) {
      if (sea[i]) continue;
      const m = moist[i];
      if (water[i] > 0.25) grass[i] *= 0.9;
      else if (!sand[i] && !rock[i]) {
        let g = grass[i], hl = gh[i];
        if (m >= 0.2) {
          hl = hl + 0.06 > 1 ? 1 : hl + 0.06;
          if (this.rooted[i]) this.rooted[i]--;
          else if (g > 0.012) g += rate * g * (1 - g) * (0.55 + fert[i] * 1.2);
          else if ((grass[i - 1] > 0.3 || grass[i + 1] > 0.3 || grass[i - W] > 0.3 || grass[i + W] > 0.3) ? rng() < 0.12 : rng() < 0.006) { g = 0.05; hl = 1; }
        } else {
          hl = hl - 0.012 < 0 ? 0 : hl - 0.012;
          if (hl <= 0) g = g - 0.004 < 0 ? 0 : g - 0.004;
        }
        grass[i] = g; gh[i] = hl;
      }
      if (fert[i] > fert0[i]) fert[i] -= 0.0004;
      if (this.ash[i]) this.ash[i]--;
      if (this.dung[i]) this.dung[i]--;
      const f = this.flags(i), o = st[i];
      if (f !== o) {
        st[i] = f;
        if (this.site[i]) {
          const c = f ^ o;
          if (c & 1) this.ev(i, f & 1 ? "flood" : "dry");
          if (c & 2) this.ev(i, f & 2 ? "wet" : "unwet");
          if (c & 4) this.ev(i, f & 4 ? "green" : "wither");
          if (c & 8 && f & 8) this.ev(i, "tall");
        }
      }
    }
  }

  stepPlants() {
    const ph = this.tick % 100, rng = this.rng, dt = 100 / DAY;
    for (let k = this.plants.length - 1 - ((this.plants.length - 1 - ph) % 100 + 100) % 100; k >= 0; k -= 100) {
      const p = this.plants[k]; if (!p) continue;
      const P = PL[p.k], ok = this.moist[p.i] >= P.need;
      p.age += dt;
      if (ok) {
        if (p.dryT > 0) p.dryT -= 2;
        if (p.size < 1) { p.size += dt / P.grow; if (p.size >= 1) { p.size = 1; this.shadeDirty = true; if (p.mine) this.ev(p.i, "grown"); } else if (p.size > 0.6 && p.size - dt / P.grow <= 0.6) this.shadeDirty = true; }
      } else p.dryT++;
      if (p.dryT > P.drought * (p.size < 0.3 ? 0.4 : 1) || p.age > P.life) {
        if (p.mine && p.dryT > 0) this.ev(p.i, "dead");
        const i = p.i, big = p.k !== "guava" && p.size > 0.6;
        this.delObj(p);
        if (big) this.addObj({ k: "stick" }, i);
        continue;
      }
      if (p.size >= 0.8 && ok && !(P.wetOnly && this.dry > 0.7)) {
        const before = p.fruit;
        p.fruit = Math.min(P.max, p.fruit + P.perDay * dt);
        if (p.mine && before < 1 && p.fruit >= 1) this.ev(p.i, "fruit");
        if (p.fruit >= P.max - 0.01 && rng() < 0.25) { if (this.dropNear(p.i, { k: "fruit", type: FRUIT[p.k], t: DAY * 1.2 }, 2)) p.fruit -= 1; }
      }
      if (p.k !== "guava" && p.size > 0.8 && rng() < 0.004) this.dropNear(p.i, { k: "stick" }, 2);
    }
    // loose things rot
    if (ph === 0) for (const o of this.objs) {
      if (!o) continue;
      if (o.k === "fruit" || o.k === "carcass") {
        o.t -= 100;
        if (o.t <= 0) {
          const i = o.i, type = o.k === "fruit" ? SEEDOF[o.type] : null;
          this.fert[i] = Math.min(1, this.fert[i] + (o.k === "carcass" ? 0.4 : 0.05));
          this.delObj(o);
          if (type) this.trySprout(i, type, PL[type].sprout);
        }
      } else if (o.k === "fire" && o.fuel > 0) {
        o.fuel -= 100;
        if (o.fuel <= 0) { o.fuel = 0; this.say("Your campfire has burned down to embers. Feed it wood.", "you", o.x, o.y); }
        else for (const d of NB8) if (this.fuelAt(o.i + d) > 0.6 && rng() < 0.04) { this.ignite(o.i + d, true); this.ev(o.i + d, "burn"); }
      }
    }
  }

  // ---------- fire ----------
  fuelAt(i) {
    if (this.sea[i] || this.water[i] > 0.005 || this.burn[i] || this.ash[i] > 20) return 0;
    const g = Math.max(0, this.grass[i] - 0.15), dryness = clamp(1 - this.moist[i] / 0.45, 0, 1) * (this.gh[i] < 0.5 ? 1 : 0.3);
    const o = this.objs[this.objAt[i]];
    return Math.min(1, (g + (o && PL[o.k] ? 0.5 : 0)) * dryness * 1.3);
  }
  ignite(i, force) {
    if (this.burn[i] || this.sea[i] || this.water[i] > 0.005) return false;
    if (!force && this.fuelAt(i) < 0.08) return false;
    this.burn[i] = 30; this.burning.push(i); return true;
  }
  stepFire() {
    const B = this.burning, rng = this.rng;
    for (let k = B.length - 1; k >= 0; k--) {
      const i = B[k];
      if (this.burn[i] % 5 === 0) for (const d of NB8) { const j = i + d; if (!this.burn[j] && rng() < this.fuelAt(j) * 0.17) { this.burn[j] = 30; B.push(j); if (this.site[i] && !this.site[j]) this.site[j] = this.site[i]; this.ev(j, "burn"); } }
      if (--this.burn[i] <= 0) {
        B[k] = B[B.length - 1]; B.pop();
        this.grass[i] = Math.min(this.grass[i], 0.02); this.gh[i] = 1; this.ash[i] = 120; this.fert[i] = Math.min(1, this.fert[i] + 0.15); this.stats.burned++;
        const o = this.objs[this.objAt[i]];
        if (o && (PL[o.k] ? o.size < 0.7 || o.k === "guava" || rng() < 0.3 : o.k === "fruit" || o.k === "stick" || o.k === "fence" || o.k === "shelter")) {
          if (o.k === "shelter") this.say("Your lean-to burned down.", "bad", o.x, o.y);
          this.delObj(o);
        } else if (o && PL[o.k]) o.fruit = 0;
      }
    }
  }

  // ---------- where the water is ----------
  computeWaterDist() {
    const { wdist, water, sea, queue: q } = this; let qh = 0, qt = 0;
    wdist.fill(INF);
    for (let i = W; i < N - W; i++) if (water[i] > 0.005 && !sea[i]) { wdist[i] = 0; q[qt++] = i; }
    while (qh < qt) {
      const i = q[qh++], d = wdist[i] + 1;
      for (const k of NB4) { const j = i + k; if (wdist[j] > d && !sea[j] && !this.block[j] && j > W && j < N - W) { wdist[j] = d; q[qt++] = j; } }
    }
  }
  waterNear(x, y) {
    let i = (y | 0) * W + (x | 0);
    if (this.wdist[i] === INF) return null;
    for (let n = 0; n < 400 && this.wdist[i] > 0; n++) { let b = i; for (const d of NB4) if (this.wdist[i + d] < this.wdist[b]) b = i + d; if (b === i) break; i = b; }
    return { x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5 };
  }

  // ---------- fear: animals remember where danger was (the landscape of fear) ----------
  addFear(x, y, amt) {
    const cx = (x / CELL) | 0, cy = (y / CELL) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = cx + dx, yy = cy + dy; if (xx < 0 || yy < 0 || xx >= FW || yy >= FW) continue;
      const k = yy * FW + xx, v = this.fear[k] + amt * (1 - Math.hypot(dx, dy) / 3.2);
      this.fear[k] = v > 1 ? 1 : v;
    }
  }
  fearAt(x, y) { return this.fear[((y / CELL) | 0) * FW + ((x / CELL) | 0)] || 0; }

  // ---------- the journal: places the player changed, and what followed ----------
  say(t, c, x, y, site) { this.out.push({ k: "toast", t, c, x, y, site }); }
  stamp(kind, x, y, r, down) {
    let s = null;
    for (const o of this.sites) if (o.kind === kind && Math.hypot(o.x - x, o.y - y) < 14) { s = o; break; }
    if (!s) { s = { id: this.sites.length + 1, kind, x, y, day: this.dayNum, n: {}, said: {}, log: [], last: 0 }; this.sites.push(s); }
    s.last = this.tick;
    const mark = (cx, cy, rr) => { for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) { const j = (cy + dy) * W + cx + dx; if (j > 0 && j < N && !this.sea[j]) { this.site[j] = s.id; } } };
    mark(x, y, r);
    if (down) {
      // the water that used to pass here: mark its way down too, so a dried stream is counted
      let i = down === true ? y * W + x : down;
      for (let n = 0; n < 90 && !this.sea[i]; n++) {
        let b = i, bs = this.h[i] + this.water[i];
        for (const d of NB4) { const sj = this.h[i + d] + this.water[i + d]; if (sj < bs) { bs = sj; b = i + d; } }
        if (b === i) break; i = b; mark(i % W, (i / W) | 0, 1);
      }
    }
    return s;
  }
  ev(i, what, sp) {
    const id = this.site[i]; if (!id) return;
    const s = this.sites[id - 1], old = this.tick - s.last > 1.5 * DAY;
    if ((what === "dry" || what === "wither" || what === "unwet") && (old || s.kind === "fire")) return;
    if ((what === "green" || what === "wet") && s.kind === "ditch" && old && this.dry < 0.5) return;
    if (what === "tall" && this.tick - s.last < 0.6 * DAY) return;
    s.n[what] = (s.n[what] || 0) + 1;
    for (const [key, th, text, need, needN] of TELL[s.kind]) {
      if (key !== what || s.said[key + th] || s.n[what] < th || (need && !(s.n[need] >= needN))) continue;
      if (text.includes("{sp}") && !sp) continue;
      s.said[key + th] = 1;
      const t = text.replace("{sp}", NAMES[sp]);
      s.log.push({ day: this.dayNum, t });
      this.say(t, "eco", i % W, (i / W) | 0, s.id);
    }
  }

  // ---------- animals ----------
  newGroup(sp, x, y) {
    const g = { sp, hx: x, hy: y, gx: x, gy: y, cx: x, cy: y, mode: "forage", members: [], patchT: 0, spooked: 0, den: null, wt: null };
    this.groups.push(g); return g;
  }
  spawn(sp, g, x, y, age) {
    const S = SP[sp], r = this.rng;
    const a = { id: this.nextId++, sp, g, x, y, px: x, py: y, hunger: 10 + r() * 30, thirst: 10 + r() * 25, hp: S.hp, age, st: "idle", tx: x, ty: y, t: 0,
      ox: (r() - 0.5) * 2 * S.spread, oy: (r() - 0.5) * 2 * S.spread, preg: 0, cool: r() * S.cool, gut: null, gutT: 0, face: 1, mom: 0, stuck: 0, cdl: 0, cond: 0, wary: 0, hurt: 0, dead: false };
    g.members.push(a); this.animals.push(a);
    if (sp === "leopard") this.leopards.push(a);
    return a;
  }
  pass(x, y) {
    const i = (y | 0) * W + (x | 0);
    return x >= 2 && y >= 2 && x < W - 2 && y < H - 2 && !this.sea[i] && this.water[i] < 0.6 && !this.block[i];
  }
  move(a, tx, ty, sp) {
    const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
    if (a.hp < SP[a.sp].hp * 0.5) sp *= 0.65;
    if (d <= sp) { if (this.pass(tx, ty)) { a.x = tx; a.y = ty; } return true; }
    const nx = a.x + (dx / d) * sp, ny = a.y + (dy / d) * sp;
    if (Math.abs(dx) > 0.05) a.face = dx > 0 ? 1 : -1;
    if (this.pass(nx, ny)) { a.x = nx; a.y = ny; a.stuck = 0; }
    else if (this.pass(nx, a.y) && Math.abs(dx) > 0.01) { a.x = nx; a.stuck++; }
    else if (this.pass(a.x, ny) && Math.abs(dy) > 0.01) { a.y = ny; a.stuck++; }
    else a.stuck += 3;
    return false;
  }
  die(a, cause) {
    if (a.dead) return;
    a.dead = true; a.st = "dead";
    const k = a.g.members.indexOf(a); if (k >= 0) a.g.members.splice(k, 1);
    if (a.sp === "leopard") this.leopards.splice(this.leopards.indexOf(a), 1);
    this.stats.died[a.sp + " " + cause] = (this.stats.died[a.sp + " " + cause] || 0) + 1;
    const i = (a.y | 0) * W + (a.x | 0), S = SP[a.sp];
    this.ev(i, cause, a.sp);
    const meat = Math.max(1, Math.round(S.meat * (a.age < S.adult ? 0.5 : 1)));
    const c = this.objAt[i] < 0 ? this.addObj({ k: "carcass", sp: a.sp, meat, t: DAY * 0.8 }, i) : this.dropNear(i, { k: "carcass", sp: a.sp, meat, t: DAY * 0.8 }, 1);
    const p = this.player, d = Math.hypot(p.x - a.x, p.y - a.y);
    if (d < 16 && cause !== "killed" && cause !== "spear") this.say(cause === "leopard" ? `A leopard has killed a ${NAMES[a.sp]} nearby.` : `A ${NAMES[a.sp]} has died of ${cause === "old" ? "old age" : cause} nearby.`, "eco", a.x, a.y);
    return c;
  }
  food(sp, x, y) {
    let s = 0, n = 0;
    if (sp === "monkey") {
      for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const o = this.objs[this.objAt[((y | 0) + dy) * W + (x | 0) + dx]]; if (o && PL[o.k] && o.size >= 0.8) s += 0.08 + o.fruit * 0.12; }
      return s;
    }
    for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) {
      const i = ((y | 0) + dy) * W + (x | 0) + dx; n++;
      if (i < W || i >= N - W || this.sea[i]) continue;
      if (sp === "goat") s += this.grass[i] * (0.3 + 0.7 * this.gh[i]);
      else if (!this.sand[i] && !this.rock[i] && this.moist[i] > 0.35 && this.water[i] < 0.3) s += 0.45 + this.fert[i];
    }
    return s / n;
  }
  crowd(g, x, y) {
    let c = 0;
    for (const o of this.groups) if (o !== g && o.members.length) { const d = Math.hypot(o.cx - x, o.cy - y); if (d < (o.sp === g.sp ? 26 : 17)) c += o.sp === "leopard" ? 0.6 : 0.8; }
    return c;
  }
  pickPatch(g, R, cx0, cy0, n) {
    const rng = this.rng; let best = null, bs = -1e9;
    for (let k = 0; k < n; k++) {
      const a = rng() * 6.283, r = Math.sqrt(rng()) * R, x = cx0 + Math.cos(a) * r, y = cy0 + Math.sin(a) * r;
      if (!this.pass(x, y)) continue;
      const f = this.food(g.sp, x, y), s = f - 1.2 * this.fearAt(x, y) - Math.hypot(x - g.cx, y - g.cy) / 90 - this.crowd(g, x, y) + rng() * 0.05;
      if (s > bs) { bs = s; best = { x, y, f }; }
    }
    return best;
  }
  mind(g) {
    const M = g.members, S = SP[g.sp], rng = this.rng;
    let cx = 0, cy = 0, th = 0, hu = 0, mt = 0, adults = 0;
    for (const a of M) { cx += a.x; cy += a.y; th += a.thirst; hu += a.hunger; if (a.thirst > mt) mt = a.thirst; if (a.age >= S.adult) adults++; }
    const n = M.length; cx /= n; cy /= n; th /= n; hu /= n; g.cx = cx; g.cy = cy;
    if (g.sp === "leopard") return;
    const hr = this.hour;
    const rest = g.sp === "goat" ? hr >= 20.5 || hr < 5 : g.sp === "monkey" ? hr >= 19.5 || hr < 5.5 : hr >= 22.5 || hr < 4.5;
    if (mt > 70 || th > 45 || (g.mode === "water" && th > 8)) {
      if (g.mode !== "water" || !g.wt || this.tick % 400 < 40) g.wt = this.waterNear(cx, cy);
      if (g.wt) { g.mode = "water"; g.gx = g.wt.x; g.gy = g.wt.y; }
      else g.mode = "forage";
    } else if (rest && hu < 80) {
      if (!g.den || Math.hypot(g.den.x - g.hx, g.den.y - g.hy) > S.range) g.den = this.pickDen(g);
      g.mode = "rest"; g.gx = g.den.x; g.gy = g.den.y;
    } else {
      const was = g.mode; g.mode = "forage";
      const cur = g.patch ? this.food(g.sp, g.patch.x, g.patch.y) : 0;
      if (!g.patch || was !== "forage" || g.spooked || cur < S.minFood || this.tick > g.patchT) {
        let p = this.pickPatch(g, S.range, g.hx, g.hy, 10);
        if ((!p || p.f < S.minFood) && hu > 50) { // the home range is eaten out: move house
          const far = this.pickPatch(g, 70, cx, cy, 16);
          if (far && (!p || far.f > p.f * 1.3)) { p = far; g.hx = far.x; g.hy = far.y; g.den = null; }
        }
        if (p) g.patch = p;
        else if (!g.patch) g.patch = { x: g.hx, y: g.hy };
        g.patchT = this.tick + 1500 + rng() * 2500; g.spooked = 0;
      }
      g.gx = g.patch.x; g.gy = g.patch.y;
    }
    // breeding (law 6): only the well fed, and only in company
    for (const a of M) {
      if (a.age >= S.adult && !a.preg && a.cool <= 0 && a.hunger < 45 && a.thirst < 60 && (adults >= 2 || g.sp === "pig") && rng() < 0.08) a.preg = Math.round(S.gest * DAY);
    }
    // a group that has grown too big splits, and the new one walks off to find its own ground
    if (adults > S.split || (g.sp === "pig" && adults >= 2)) {
      const far = this.pickPatch(g, 75, cx, cy, 20);
      if (far && Math.hypot(far.x - cx, far.y - cy) > 22) {
        const ng = this.newGroup(g.sp, far.x, far.y), leave = g.sp === "pig" ? 1 : Math.floor(adults / 2);
        const grown = M.filter((a) => a.age >= S.adult && !M.some((y) => y.mom === a.id && y.age < S.adult * 0.5)).sort((a, b) => a.age - b.age).slice(0, leave);
        for (const a of grown) { M.splice(M.indexOf(a), 1); a.g = ng; ng.members.push(a); a.mom = 0; }
        ng.patch = far; ng.patchT = this.tick + 3000; ng.cx = cx; ng.cy = cy;
        if (!ng.members.length) this.groups.splice(this.groups.indexOf(ng), 1);
      }
    }
  }
  pickDen(g) {
    const rng = this.rng; let best = { x: g.hx, y: g.hy }, bs = -1e9;
    for (let k = 0; k < 10; k++) {
      const x = g.hx + (rng() - 0.5) * 24, y = g.hy + (rng() - 0.5) * 24; if (!this.pass(x, y)) continue;
      const i = (y | 0) * W + (x | 0);
      const s = (g.sp === "goat" ? this.h[i] * 0.3 + this.rock[i] : this.shade[i] * 2) - this.fearAt(x, y) * 2 + rng() * 0.3;
      if (s > bs) { bs = s; best = { x, y }; }
    }
    return best;
  }
  threat(a, S) {
    const nightK = this.night > 0.6 ? 0.6 : 1, wary = a.wary > 0 ? 1.5 : 1, asleep = a.st === "sleep" ? 0.55 : 1;
    for (const l of this.leopards) {
      if (l.age < 1.5) continue;
      const d = Math.hypot(l.x - a.x, l.y - a.y), vis = S.sense * nightK * wary * asleep * (l.st === "stalk" ? 0.6 : l.st === "sleep" ? 0.35 : 1);
      if (d < vis) return l;
    }
    const p = this.player;
    if (!p.dead) { const d = Math.hypot(p.x - a.x, p.y - a.y); if (d < S.pSense * asleep * (a.hurt > 0 ? 2 : 1) * (p.moving ? 1 : 0.75)) return p; }
    if (this.burning.length) for (let k = 0; k < this.burning.length; k += 1 + ((this.burning.length / 40) | 0)) { const i = this.burning[k]; if (Math.abs((i % W) - a.x) < 4 && Math.abs(((i / W) | 0) - a.y) < 4) return { x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5, fire: true }; }
    return null;
  }
  flee(a, T, S, primary) {
    const rng = this.rng; let ang = Math.atan2(a.y - T.y, a.x - T.x) + (rng() - 0.5) * 0.6;
    for (const t of [0, 0.7, -0.7, 1.4, -1.4, 2.4]) {
      const x = a.x + Math.cos(ang + t) * 5, y = a.y + Math.sin(ang + t) * 5;
      if (this.pass(x, y)) { ang += t; break; }
    }
    a.st = "flee"; a.tx = clamp(a.x + Math.cos(ang) * 14, 3, W - 3); a.ty = clamp(a.y + Math.sin(ang) * 14, 3, H - 3); a.t = 45 + ((rng() * 30) | 0);
    if (!primary) return;
    if (!T.fire) this.addFear(T.x, T.y, T === this.player ? 0.25 : 0.6);
    if (T === this.player) this.ev((a.y | 0) * W + (a.x | 0), "avoid", a.sp);
    a.g.spooked = 1;
    for (const m of a.g.members) if (m !== a && m.st !== "flee" && Math.hypot(m.x - a.x, m.y - a.y) < 9) this.flee(m, T, S, false);
    if (a.sp === "monkey" && T !== this.player && !T.fire) { // the alarm call wakes every animal in earshot
      this.out.push({ k: "call", x: a.x, y: a.y });
      for (const o of this.animals) if (o.sp !== "leopard" && Math.abs(o.x - a.x) < 13 && Math.abs(o.y - a.y) < 13) o.wary = 300;
    }
  }
  birth(a) {
    const S = SP[a.sp], n = a.sp === "pig" ? 1 + ((this.rng() * 2.4) | 0) : 1;
    for (let k = 0; k < n; k++) { const b = this.spawn(a.sp, a.g, a.x, a.y, 0); b.mom = a.id; b.hunger = 20; b.thirst = a.thirst; }
    a.cool = S.cool * (0.8 + this.rng() * 0.4);
    this.stats.born[a.sp] = (this.stats.born[a.sp] || 0) + n;
    if (Math.hypot(this.player.x - a.x, this.player.y - a.y) < 14) this.say(`A ${NAMES[a.sp]} gave birth nearby.`, "eco", a.x, a.y);
  }
  poop(a) {
    const i = (a.y | 0) * W + (a.x | 0);
    if (this.sea[i]) return;
    this.fert[i] = Math.min(1, this.fert[i] + 0.15); this.dung[i] = 200;
    if (a.gut) { const p = this.trySprout(i, a.gut, PL[a.gut].sprout * 2.5); if (p) this.stats.dungSprouts = (this.stats.dungSprouts || 0) + 1; a.gut = null; }
  }
  byId(id) { for (const a of this.animals) if (a.id === id) return a; return null; }

  stepAnimal(a) {
    const S = SP[a.sp];
    a.px = a.x; a.py = a.y;
    a.hunger += 100 / (S.hungerDays * DAY); a.thirst += (100 / (S.thirstDays * DAY)) * (1 + 0.4 * this.dry); a.age += 1 / DAY;
    if (a.cool > 0) a.cool -= 1 / DAY;
    if (a.wary > 0) a.wary--; if (a.hurt > 0) a.hurt--; if (a.cdl > 0) a.cdl--;
    if (a.preg > 0 && --a.preg <= 0) this.birth(a);
    if (a.gutT > 0 && --a.gutT <= 0) this.poop(a);
    if (a.hunger >= 100) { a.hunger = 100; a.hp -= 0.03; } else if (a.hp < S.hp && a.hunger < 60) a.hp += 0.01;
    if (a.thirst >= 100) { a.thirst = 100; a.hp -= 0.05; }
    const ti = (a.y | 0) * W + (a.x | 0);
    if (this.burn[ti]) a.hp -= 4;
    if (a.hp <= 0) return this.die(a, this.burn[ti] ? "killed" : a.thirst >= 100 ? "thirst" : a.hunger >= 100 ? "hunger" : a.hurt > 0 ? "spear" : "wounds");
    if (a.age > S.life) return this.die(a, "old");
    if ((this.tick + a.id) % 5 === 0) { if (a.sp === "leopard") this.thinkLeopard(a, S); else this.think(a, S); }
    switch (a.st) {
      case "flee": this.move(a, a.tx, a.ty, S.run); if (--a.t <= 0 || a.stuck > 12) { a.st = "idle"; a.stuck = 0; } break;
      case "walk": if (this.move(a, a.tx, a.ty, S.walk * (a.fast ? 1.5 : 1)) || a.stuck > 20) { a.st = "idle"; if (a.stuck > 20) { a.ox = (this.rng() - 0.5) * 2 * S.spread; a.oy = (this.rng() - 0.5) * 2 * S.spread; } a.stuck = 0; } break;
      case "graze":
        if (this.move(a, a.tx, a.ty, S.walk * 0.7) && ++a.t % 8 === 0) {
          const g = this.grass[ti], take = Math.min(0.07, g - 0.05);
          if (take < 0.004 || a.hunger < 8) { a.st = "idle"; break; }
          this.grass[ti] = g - take; a.hunger -= take * 5 * (0.45 + 0.55 * this.gh[ti]);
          if (a.gutT <= 0) a.gutT = 900;
          if (this.site[ti] && a.t % 40 === 0) this.ev(ti, "eat", a.sp);
          const o = this.objs[this.objAt[ti]];
          if (o && PL[o.k] && o.size < 0.25 && this.rng() < 0.3) { if (o.mine) this.ev(ti, "nibbled"); this.delObj(o); }
        }
        break;
      case "root":
        if (this.move(a, a.tx, a.ty, S.walk * 0.7) && ++a.t % 12 === 0) {
          if (this.moist[ti] < 0.3 || this.water[ti] > 0.15 || a.hunger < 8 || a.t > 240) { a.st = "idle"; break; }
          a.hunger -= 1.3 + 2.6 * this.fert[ti]; this.grass[ti] *= 0.85; this.rooted[ti] = 30; if (a.gutT <= 0) a.gutT = 900;
          if (this.site[ti] && a.t % 48 === 0) this.ev(ti, "eat", a.sp);
        }
        break;
      case "fruit": // walking to a fruit, on a plant or on the ground
        if (this.move(a, a.tx, a.ty, S.walk) || a.stuck > 20) {
          a.st = "idle"; a.stuck = 0;
          const o = this.objs[this.objAt[(a.ty | 0) * W + (a.tx | 0)]];
          if (o && o.k === "fruit") { a.hunger -= 30; a.gut = SEEDOF[o.type]; a.gutT = 700; this.ev(o.i, "eat", a.sp); this.delObj(o); }
          else if (o && PL[o.k]) {
            if (o.fruit >= 1) { o.fruit -= 1; a.hunger -= 28; a.gut = o.k; a.gutT = 700; this.ev(o.i, o.mine ? "eatmine" : "eat", a.sp); if (this.rng() < 0.3 && o.fruit >= 1 && this.dropNear(o.i, { k: "fruit", type: FRUIT[o.k], t: DAY }, 2)) o.fruit -= 1; }
            else if (o.size > 0.5) a.hunger -= 4; // leaves
            a.t = 30; a.st = "chew";
          }
          if (a.hunger < 0) a.hunger = 0;
        }
        break;
      case "chew": if (--a.t <= 0) a.st = "idle"; break;
      case "drink":
        if (this.move(a, a.tx, a.ty, S.walk)) {
          if (this.water[ti] < 0.003 && this.water[(a.ty | 0) * W + (a.tx | 0)] < 0.003) { a.st = "idle"; break; }
          if (a.t++ === 0) this.ev(ti, "drink", a.sp);
          a.thirst -= 1.2; if (a.thirst <= 2) { a.thirst = 0; a.st = "idle"; }
        }
        break;
      case "stalk": case "chase": case "feed": case "prowl": this.runLeopard(a, S); break;
    }
    if (a.hunger < 0) a.hunger = 0;
  }

  goDrink(a, R) {
    let best = -1, bd = 1e9; const x0 = a.x | 0, y0 = a.y | 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const i = (y0 + dy) * W + x0 + dx; if (i < 0 || i >= N) continue;
      if (this.water[i] > 0.004 && this.water[i] < 0.5 && !this.sea[i]) { const d = dx * dx + dy * dy + this.rng(); if (d < bd) { bd = d; best = i; } }
    }
    if (best < 0) return false;
    a.st = "drink"; a.tx = (best % W) + 0.5; a.ty = ((best / W) | 0) + 0.5; a.t = 0; return true;
  }
  walk(a, x, y, fast) { a.st = "walk"; a.tx = x; a.ty = y; a.fast = fast; }

  think(a, S) {
    if (a.st === "flee") return;
    const T = this.threat(a, S);
    if (T) return this.flee(a, T, S, true);
    const g = a.g, rng = this.rng;
    if (a.mom && a.age < S.adult * 0.45) { // the young stay by their mother and are fed by her
      const m = this.byId(a.mom);
      if (m && !m.dead) {
        if (a.hunger > 30) a.hunger = 30; if (m.st === "drink" && a.thirst > 20) a.thirst -= 6;
        const d = Math.hypot(m.x - a.x, m.y - a.y);
        if (d > 2.2) this.walk(a, m.x + (rng() - 0.5) * 2, m.y + (rng() - 0.5) * 2, d > 5);
        else a.st = m.st === "sleep" ? "sleep" : "idle";
        return;
      }
      a.mom = 0;
    }
    if (a.st === "drink" || a.st === "fruit" || a.st === "chew") return;
    const sx = g.gx + a.ox, sy = g.gy + a.oy, d = Math.hypot(sx - a.x, sy - a.y);
    if (g.mode === "water") {
      if (a.thirst < 6) { if (d > S.spread + 3) this.walk(a, sx, sy); else if (a.st !== "graze" && a.st !== "root") a.st = "idle"; return; }
      if (this.goDrink(a, 3)) return;
      return this.walk(a, g.gx + a.ox * 0.3, g.gy + a.oy * 0.3, a.thirst > 70);
    }
    if (a.thirst > 80 && this.goDrink(a, 4)) return;
    if (g.mode === "rest") { if (d > S.spread + 1) this.walk(a, sx, sy); else a.st = "sleep"; return; }
    if (d > S.spread + 4) return this.walk(a, sx, sy, d > 14);
    if (a.st === "graze" || a.st === "root" || a.st === "walk") return;
    if (a.hunger > 22) {
      if (this.forage(a, S)) return;
      a.ox = (rng() - 0.5) * 2 * S.spread; a.oy = (rng() - 0.5) * 2 * S.spread;
      return this.walk(a, g.gx + a.ox, g.gy + a.oy);
    }
    a.st = "idle";
    if (rng() < 0.04) { a.ox = (rng() - 0.5) * 2 * S.spread; a.oy = (rng() - 0.5) * 2 * S.spread; this.walk(a, g.gx + a.ox, g.gy + a.oy); }
  }
  forage(a, S) {
    const x0 = a.x | 0, y0 = a.y | 0, rng = this.rng;
    if (a.sp === "goat") {
      let best = -1, bs = 0.1;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const i = (y0 + dy) * W + x0 + dx; if (this.sea[i] || this.block[i] || this.water[i] > 0.3) continue;
        const s = this.grass[i] * (0.3 + 0.7 * this.gh[i]) - 0.03 * (Math.abs(dx) + Math.abs(dy)) + rng() * 0.05;
        if (s > bs && this.grass[i] > 0.1) { bs = s; best = i; }
      }
      if (best < 0) return false;
      a.st = "graze"; a.tx = (best % W) + 0.5; a.ty = ((best / W) | 0) + 0.5; a.t = 0; return true;
    }
    const R = a.sp === "monkey" ? 8 : 5; let best = null, bd = 1e9, tree = null, td = 1e9;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const o = this.objs[this.objAt[(y0 + dy) * W + x0 + dx]]; if (!o) continue;
      const d = dx * dx + dy * dy;
      if (o.k === "fruit" ? true : a.sp === "monkey" && PL[o.k] && o.fruit >= 1 && o.size >= 0.8) { if (d < bd) { bd = d; best = o; } }
      else if (a.sp === "monkey" && PL[o.k] && o.size > 0.5 && d < td) { td = d; tree = o; }
    }
    if (!best && a.sp === "monkey" && a.hunger > 55) best = tree;
    if (best) { a.st = "fruit"; a.tx = best.x + 0.5; a.ty = best.y + 0.5; return true; }
    if (a.sp === "pig") {
      for (let k = 0; k < 6; k++) {
        const x = a.x + (rng() - 0.5) * 5, y = a.y + (rng() - 0.5) * 5, i = (y | 0) * W + (x | 0);
        if (this.pass(x, y) && this.moist[i] > 0.35 && !this.sand[i] && !this.rock[i] && this.water[i] < 0.1 && !this.rooted[i]) { a.st = "root"; a.tx = x; a.ty = y; a.t = 0; return true; }
      }
    }
    return false;
  }

  // The leopard: alone, on its own ground, asleep by day, hunting from dusk.
  thinkLeopard(a, S) {
    const g = a.g, rng = this.rng, p = this.player, hr = this.hour;
    if (a.mom && a.age < S.adult) {
      const m = this.byId(a.mom);
      if (m && !m.dead) {
        if (m.st === "feed" && a.hunger > 10) a.hunger -= 1.5; if (a.hunger > 60) a.hunger = 60; if (m.st === "drink") a.thirst = Math.min(a.thirst, 20);
        const d = Math.hypot(m.x - a.x, m.y - a.y);
        if (d > 3) this.walk(a, m.x + (rng() - 0.5) * 3, m.y + (rng() - 0.5) * 3, d > 6); else a.st = m.st === "sleep" ? "sleep" : "idle";
        return;
      }
      a.mom = 0; g.hx = a.x; g.hy = a.y;
    }
    if (a.st === "chase" || a.st === "drink") return;
    const dP = p.dead ? 99 : Math.hypot(p.x - a.x, p.y - a.y);
    if (a.hurt > 0 && a.hp < S.hp * 0.55 && dP < 12) return this.flee(a, p, S, false);
    for (const f of this.fires) if (f.fuel > 0 && Math.abs(f.x - a.x) < 5 && Math.abs(f.y - a.y) < 5) { a.target = null; this.ev(f.i, "firefear"); return this.flee(a, f, S, false); }
    if (a.hunger < 35) a.cond = Math.min(100, a.cond + 0.06); else if (a.hunger > 60) a.cond = Math.max(0, a.cond - 0.08);
    if (a.age >= S.adult && !a.preg && a.cool <= 0 && a.cond > 80 && this.leopards.length >= 2 && this.leopards.length < Math.max(3, Math.round(this.landList.length / 9000))) { a.preg = Math.round(S.gest * DAY); a.cond = 0; }
    if (a.thirst > 55) {
      if (this.goDrink(a, 3)) return;
      const w = this.waterNear(a.x, a.y); if (w) return this.walk(a, w.x, w.y, a.thirst > 80);
    }
    if (a.st === "feed") return;
    const active = hr >= 17 || hr < 8;
    if (a.hunger > 40 && a.cdl <= 0 && (active || a.hunger > 70)) {
      if (a.kill && !a.kill.gone && a.kill.meat > 0) { a.st = "feed"; a.t = 0; return; }
      a.kill = null;
      let best = null, bd = S.sense * (this.night > 0.5 ? 1 : 0.8);
      for (const o of this.animals) {
        if (o.sp === "leopard" || o.dead) continue;
        const d = Math.hypot(o.x - a.x, o.y - a.y) * (o.age < SP[o.sp].adult ? 0.8 : 1) * (o.sp === "monkey" && this.shade[(o.y | 0) * W + (o.x | 0)] ? 1.5 : 1);
        if (d < bd) { bd = d; best = o; }
      }
      const safe = p.held === "torch" || this.fires.some((f) => f.fuel > 0 && Math.hypot(f.x - p.x, f.y - p.y) < 6);
      if (!p.dead && dP < 11 && a.hunger > 60 && this.night > 0.4 && (!safe || a.hunger > 90) && (!best || dP < bd)) best = p;
      if (best) { a.st = "stalk"; a.target = best; a.t = 0; return; }
      // nothing in sight: walk toward the nearest herd on its ground
      if (a.st !== "prowl" || rng() < 0.03) {
        let tg = null, td = 1e9;
        for (const o of this.groups) if (o.sp !== "leopard" && o.members.length) { const d = Math.hypot(o.cx - a.x, o.cy - a.y) + (Math.hypot(o.cx - g.hx, o.cy - g.hy) > S.range ? 40 : 0); if (d < td) { td = d; tg = o; } }
        if (tg) { a.st = "prowl"; a.tx = tg.cx + (rng() - 0.5) * 10; a.ty = tg.cy + (rng() - 0.5) * 10; }
      }
      return;
    }
    if (!active || a.hunger <= 40) {
      if (!g.den || rng() < 0.002) g.den = this.pickDen(g);
      const d = Math.hypot(g.den.x - a.x, g.den.y - a.y);
      if (d > 3) { if (a.st !== "walk") this.walk(a, g.den.x, g.den.y); } else a.st = active ? "idle" : "sleep";
      if (dP < 4 && a.st === "sleep") a.st = "idle";
    } else if (a.st !== "walk" && rng() < 0.05) this.walk(a, g.hx + (rng() - 0.5) * S.range, g.hy + (rng() - 0.5) * S.range);
  }
  runLeopard(a, S) {
    const p = this.player, T = a.target;
    if (a.st === "prowl") { if (this.move(a, a.tx, a.ty, S.walk) || a.stuck > 20) { a.st = "idle"; a.stuck = 0; } return; }
    if (a.st === "feed") {
      const c = a.kill;
      if (!c || c.gone || c.meat <= 0 || a.hunger < 4) { a.st = "idle"; return; }
      if (this.move(a, c.x + 0.5, c.y + 0.5, S.walk) && ++a.t % 30 === 0) { c.meat--; a.hunger = Math.max(0, a.hunger - 18); if (c.meat <= 0) this.delObj(c); }
      return;
    }
    if (!T || T.dead) { a.st = "idle"; a.target = null; return; }
    const d = Math.hypot(T.x - a.x, T.y - a.y);
    if (a.st === "stalk") {
      a.t++;
      if (d > 20 || a.t > 600) { a.st = "idle"; a.target = null; a.cdl = 200; return; }
      if (d < 3.4 || (T.st === "flee" && d < 6)) { a.st = "chase"; a.t = 0; if (T === p) this.say("A leopard is on you. Get to a fire, or fight.", "bad", a.x, a.y); return; }
      this.move(a, T.x, T.y, S.walk * 0.75); return;
    }
    a.t++;
    this.move(a, T.x, T.y, S.run * (T === p ? 0.8 : 1));
    if (d < 0.9) {
      if (T === p) {
        this.hurtPlayer(26, "leopard"); a.st = "stalk"; a.t = 0; a.cdl = 0;
        if (p.dead) { a.target = null; a.st = "idle"; a.hunger = Math.max(0, a.hunger - 50); }
        else { const ang = Math.atan2(a.y - p.y, a.x - p.x); a.x += Math.cos(ang) * 0.5; a.y += Math.sin(ang) * 0.5; this.walk(a, a.x + Math.cos(ang) * 3, a.y + Math.sin(ang) * 3, true); a.target = null; a.cdl = 25; }
        return;
      }
      const easy = T.age < SP[T.sp].adult || T.hp < SP[T.sp].hp * 0.6 || T.hunger > 85;
      if (this.rng() < (easy ? 0.9 : T.sp === "pig" ? 0.4 : 0.6)) { // a grown boar fights back
        this.stats.kills++; a.kill = this.die(T, "leopard"); a.target = null; a.st = a.kill ? "feed" : "idle"; a.t = 0;
        this.addFear(T.x, T.y, 0.8);
      } else { a.st = "idle"; a.target = null; a.cdl = 500; }
    } else if (a.t > 50) { a.st = "idle"; a.target = null; a.cdl = 400; }
  }

  // ---------- the castaway ----------
  walkable(x, y) {
    const i = (y | 0) * W + (x | 0);
    return x >= 2 && y >= 2 && x < W - 2 && y < H - 2 && !this.sea[i] && !this.block[i];
  }
  playerMove(dx, dy, dt) {
    const p = this.player; if (p.dead || p.asleep) return;
    const i = (p.y | 0) * W + (p.x | 0), wd = this.water[i];
    const sp = 3.5 * (p.energy < 10 ? 0.65 : 1) * (wd > 0.6 ? 0.45 : wd > 0.1 ? 0.8 : 1) * (p.hp < 25 ? 0.8 : 1) * dt;
    const nx = p.x + dx * sp, ny = p.y + dy * sp;
    if (this.walkable(nx, p.y)) p.x = nx;
    if (this.walkable(p.x, ny)) p.y = ny;
    if (Math.abs(dx) > 0.1) p.face = dx > 0 ? 1 : -1;
  }
  reveal() {
    const p = this.player, x0 = p.x | 0, y0 = p.y | 0, R = 16;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > R * R) continue;
      const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < W && y < H) this.seen[y * W + x] = 1;
    }
  }
  hurtPlayer(n, cause) {
    const p = this.player; if (p.dead) return;
    p.hp -= n; p.hurtT = 6; p.cause = cause;
    if (p.asleep) { p.asleep = false; this.say("You wake in pain.", "bad"); }
    if (p.hp <= 0) { p.hp = 0; p.dead = true; this.out.push({ k: "dead", cause }); }
  }
  respawn() {
    const p = this.player, s = p.spawn;
    p.dead = false; p.asleep = false; p.hp = 60; p.hunger = 45; p.thirst = 45; p.energy = 70; p.x = s.x; p.y = s.y;
    for (const k of ["guava", "fig", "coconut", "meat", "cooked"]) p.inv[k] = 0;
  }
  stepPlayer() {
    const p = this.player; if (p.dead) return;
    if (p.cd > 0) p.cd--; if (p.hurtT > 0) p.hurtT--;
    p.hunger = Math.min(100, p.hunger + 100 / 12000); p.thirst = Math.min(100, p.thirst + (100 / 8400) * (1 + 0.3 * this.dry));
    if (p.asleep) {
      p.energy = Math.min(100, p.energy + 100 / 2700);
      if ((this.night < 0.05 && p.energy > 60) || p.hunger > 93 || p.thirst > 93) { p.asleep = false; this.goal.slept++; this.say(p.hunger > 93 || p.thirst > 93 ? "Hunger and thirst wake you." : `You wake. Day ${this.dayNum}.`, "you"); }
    } else p.energy = Math.max(0, p.energy - 100 / (1.3 * DAY));
    if (p.hunger >= 100) this.hurtPlayer(0.02, "hunger"); if (p.thirst >= 100) this.hurtPlayer(0.03, "thirst");
    if (p.hunger < 60 && p.thirst < 60 && p.hp < 100) p.hp += p.asleep ? 0.03 : 0.012;
    if (this.burn[(p.y | 0) * W + (p.x | 0)]) this.hurtPlayer(1.5, "fire");
    if (this.tick % 5 === 0) this.reveal();
  }
  eat(k) {
    const p = this.player, F = FOOD[k]; if (!F || p.inv[k] <= 0 || p.dead) return;
    p.inv[k]--; p.hunger = Math.max(0, p.hunger - F.hunger); if (F.thirst) p.thirst = Math.max(0, p.thirst - F.thirst);
    if (F.hp) p.hp = clamp(p.hp + F.hp, 1, 100);
    if (F.seed) p.inv[F.seed]++;
    this.goal.ate++;
    this.out.push({ k: "float", x: p.x, y: p.y - 1, t: F.seed ? "+1 seed" : "eaten" });
    if (F.say && !this["said_" + k]) { this["said_" + k] = 1; this.say(F.say, "you"); }
  }
  drinkShell() { const p = this.player; if (p.shell > 0) { p.shell--; p.thirst = Math.max(0, p.thirst - 35); this.out.push({ k: "float", x: p.x, y: p.y - 1, t: "drank" }); } else this.say("The shell is empty. Fill it at fresh water.", "you"); }
  craft(id) {
    const p = this.player, R = RECIPES.find((r) => r.id === id); if (!R) return false;
    for (const k in R.cost) if ((p.inv[k] || 0) < R.cost[k]) return false;
    for (const k in R.cost) p.inv[k] -= R.cost[k];
    if (R.tool) { p.tools[id] = true; p.held = id; } else { p.inv[id] += R.gives || 1; p.held = id; }
    this.goal["made_" + id] = 1;
    return true;
  }
  sleep() {
    const p = this.player;
    if (this.night < 0.3 && p.energy > 45) return this.say("It is light and you are not tired yet.", "you");
    p.asleep = true;
  }
  throwSpear(a) {
    const p = this.player; if (p.cd > 0 || p.dead || a.dead) return;
    const d = Math.hypot(a.x - p.x, a.y - p.y); if (d > 5.6) return;
    p.cd = 12; p.energy = Math.max(0, p.energy - 0.5);
    const hit = this.rng() < 0.95 - 0.1 * d + (a.st === "flee" ? -0.1 : 0.12);
    this.out.push({ k: "spear", x0: p.x, y0: p.y, x1: a.x, y1: a.y, hit });
    if (!hit) { if (a.sp !== "leopard") this.flee(a, p, SP[a.sp], true); return; }
    a.hp -= 60; a.hurt = 600; this.addFear(a.x, a.y, 0.5);
    this.out.push({ k: "float", x: a.x, y: a.y - 1, t: "hit" });
    if (a.hp <= 0) { const c = this.die(a, "spear"); this.stamp("hunt", a.x | 0, a.y | 0, 9); if (a.sp === "leopard") this.say("The leopard is dead. Nothing hunts this ground now but you.", "eco", a.x, a.y); return c; }
    if (a.sp === "leopard") { if (a.hp > SP.leopard.hp * 0.55) { a.st = "stalk"; a.target = p; a.t = 0; } }
    else this.flee(a, p, SP[a.sp], true);
  }
  // The one verb: do the sensible thing with what is in hand, at this tile.
  useAt(tx, ty) {
    const p = this.player; if (p.dead || p.asleep || p.cd > 0) return;
    if (tx < 2 || ty < 2 || tx >= W - 2 || ty >= H - 2) return;
    const i = ty * W + tx, held = p.held, o = this.objs[this.objAt[i]], inv = p.inv, G = this.goal;
    const F = (t) => this.out.push({ k: "float", x: tx + 0.5, y: ty, t });
    p.cd = 3;
    if (o) {
      switch (o.k) {
        case "stone": inv.stone++; G.stone++; this.delObj(o); return F("+1 stone");
        case "stick": inv.wood++; G.wood++; this.delObj(o); return F("+1 wood");
        case "fruit": inv[o.type]++; this.delObj(o); return F("+1 " + o.type);
        case "carcass": o.meat--; inv.meat++; p.cd = 6; if (o.meat <= 0) this.delObj(o); return F("+1 meat");
        case "fire":
          if (inv.meat > 0 && o.fuel > 0) { inv.meat--; inv.cooked++; return F("cooked"); }
          if (inv.wood > 0 && o.fuel < DAY * 1.6) { inv.wood--; o.fuel += DAY * 0.35; return F("fed the fire"); }
          return this.say(o.fuel > 0 ? "The fire is burning well. Bring raw meat to cook." : "The fire is out. It needs wood.", "you");
        case "shelter": return this.sleep();
        case "fence": this.delObj(o); inv.fence++; return F("+1 fence");
      }
      if (PL[o.k]) {
        const P = PL[o.k];
        if (held === "axe") {
          p.cd = 5; p.energy = Math.max(0, p.energy - 0.3);
          if (++o.chop < Math.ceil(P.chop * Math.max(0.3, o.size))) return F("chop");
          const wood = Math.max(1, Math.round(P.wood * o.size)), fr = Math.floor(o.fruit);
          inv.wood += wood; G.wood += wood; if (fr > 0) inv[FRUIT[o.k]] += fr;
          this.delObj(o); this.stamp("cut", tx, ty, 3); G.felled = 1;
          return F(`+${wood} wood` + (fr ? `, +${fr} ${FRUIT[o.k]}` : ""));
        }
        if (held === "torch") { if (this.ignite(i)) { this.stamp("fire", tx, ty, 2); return F("alight"); } return this.say("Too green and damp to burn.", "you"); }
        if (held === "shell" && p.shell > 0) { p.shell--; this.moist[i] = Math.min(1, this.moist[i] + 0.5); o.dryT = Math.max(0, o.dryT - 60); return F("watered"); }
        if (o.fruit >= 1 && o.size >= 0.8) { o.fruit -= 1; inv[FRUIT[o.k]]++; return F("+1 " + FRUIT[o.k]); }
        return this.say(o.size < 0.8 ? "Still growing." : o.k === "guava" && this.dry > 0.7 ? "Guava does not fruit in the dry season." : "No ripe fruit on it. An axe would bring it down for wood.", "you");
      }
    }
    const wet = this.water[i] > 0.004 && !this.sea[i];
    switch (held) {
      case "shovel":
        if (this.sea[i] || this.water[i] > 0.7 || this.h[i] < -0.9) return this.say("You cannot dig here.", "you");
        this.h[i] -= 0.5; inv.earth++; this.grass[i] = 0; this.dug[i] = Math.min(4, this.dug[i] + 1); p.energy = Math.max(0, p.energy - 0.4); p.cd = 4; G.dug = (G.dug || 0) + 1;
        this.stamp("ditch", tx, ty, 3, true);
        { let surf = -1; for (const d of NB4) if (this.water[i + d] > 0.004 && !this.sea[i + d]) surf = Math.max(surf, this.h[i + d] + this.water[i + d]);
          if (surf > 0 && this.h[i] > surf - 0.02 && this.water[i] < 0.004) this.say("Still higher than the water beside it. Water will not climb: dig again.", "you"); }
        return F("+1 earth");
      case "earth": {
        if (inv.earth <= 0 || this.sea[i]) return;
        if (Math.hypot(p.x - tx - 0.5, p.y - ty - 0.5) < 0.75) return this.say("Step off the tile first.", "you");
        let nearW = -1; for (let dy = -2; dy <= 2 && nearW < 0; dy++) for (let dx = -2; dx <= 2; dx++) if (this.water[i + dy * W + dx] > 0.004) { nearW = i + dy * W + dx; break; }
        const hadWater = wet ? i : nearW;
        this.h[i] += 0.5; inv.earth--; this.grass[i] = 0; this.dug[i] = 0; p.cd = 4; if (!inv.earth) p.held = p.tools.shovel ? "shovel" : "hand";
        if (hadWater >= 0) { this.stamp("dam", tx, ty, 4, hadWater); G.dammed = 1; }
        return F("earth set");
      }
      case "shell":
        if (wet) { p.shell = 3; return F("shell filled"); }
        if (p.shell > 0) { p.shell--; this.moist[i] = Math.min(1, this.moist[i] + 0.5); return F("poured"); }
        return this.say("The shell is empty. Fill it at fresh water.", "you");
      case "seed_guava": case "seed_fig": case "coconut": {
        const type = held === "coconut" ? "palm" : held.slice(5);
        if (inv[held] <= 0) return;
        if (!this.canPlant(i, type, 1)) return this.say(this.sand[i] && type !== "palm" ? "Only palms grow in sand." : "No room to plant here.", "you");
        const pl = this.addPlant(type, tx, ty, 0.05); pl.mine = true; inv[held]--; if (!inv[held]) p.held = "hand";
        this.stamp("plant", tx, ty, 4); G.planted = 1;
        if (type !== "palm" && this.moist[i] < PL[type].need) this.say("The soil is dry here. It will need water to grow.", "you");
        return F("planted");
      }
      case "fire": case "fence": case "shelter": {
        if (inv[held] <= 0 || this.sea[i] || this.water[i] > 0.05) return this.say("Not in the water.", "you");
        if (Math.hypot(p.x - tx - 0.5, p.y - ty - 0.5) < 0.75 && held !== "fire") return this.say("Step off the tile first.", "you");
        const b = this.addObj(held === "fire" ? { k: "fire", fuel: DAY * 0.6 } : { k: held }, i); if (!b) return;
        inv[held]--; this.grass[i] = 0;
        if (held === "fire") { this.fires.push(b); this.stamp("camp", tx, ty, 8); G.fire = 1; for (const d of NB8) if (this.fuelAt(i + d) > 0.6) { this.say("Dry grass touches your fire. Pull it up, or it may catch.", "bad"); break; } }
        else { this.block[i] = 1; if (held === "shelter") { this.stamp("camp", tx, ty, 8); p.spawn = { x: tx + 0.5, y: ty + 1.5 }; G.shelter = 1; this.say("Your lean-to is up. Tap it to sleep. You will wake here if you die.", "you"); } }
        if (!inv[held]) p.held = "hand";
        return F("built");
      }
      case "torch":
        if (this.ignite(i)) { this.stamp("fire", tx, ty, 2); G.burned = 1; return F("alight"); }
        if (!wet) return this.say("Nothing here dry enough to burn.", "you");
    }
    if (wet) { p.thirst = Math.max(0, p.thirst - 35); G.drank++; p.cd = 4; return F("drank"); }
    if (this.sea[i]) return this.say("Salt water. You cannot drink it.", "you");
    if (this.grass[i] >= 0.35) { this.grass[i] -= 0.3; inv.fiber++; G.fiber++; return F("+1 grass"); }
    p.cd = 0;
  }

  // ---------- one tick ----------
  step() {
    this.tick++;
    this.setClock();
    this.stepWater(1);
    if (this.tick % 6 === 0) this.stepMoist();
    this.stepStorms();
    this.stepTiles(this.tick % 60);
    this.stepPlants();
    if (this.burning.length) this.stepFire();
    if (this.tick % 300 === 0) { this.computeWaterDist(); if (this.shadeDirty) this.refreshShade(); }
    if (this.tick % 100 === 50) for (let k = 0; k < this.fear.length; k++) this.fear[k] *= 0.985;
    for (let k = this.groups.length - 1; k >= 0; k--) {
      const g = this.groups[k];
      if (!g.members.length) { this.groups.splice(k, 1); continue; }
      if ((this.tick + k * 7) % 40 === 0) this.mind(g);
    }
    const A = this.animals;
    for (let k = 0; k < A.length; k++) if (!A[k].dead) this.stepAnimal(A[k]);
    if (this.tick % 50 === 0) this.animals = A.filter((a) => !a.dead);
    this.stepPlayer();
  }
  counts() { const c = { goat: 0, pig: 0, monkey: 0, leopard: 0 }; for (const a of this.animals) if (!a.dead) c[a.sp]++; return c; }
}
