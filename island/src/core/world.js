// The land: height, water that flows downhill, moisture, grass, fire, and the things that stand on tiles.
import {
  W, H, N, CH, CW, CHN, DAY, T_SEA, T_SAND, T_SOIL, T_ROCK,
  K_TREE, K_BUSH, K_BOULDER, K_STONE, WATER, GRASS, PLANT, FIRE,
} from "./config.js";
import { hash2 } from "./rng.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const tileOf = (x, y) => (y | 0) * W + (x | 0);
export const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const NB8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

function vnoise(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, seed) {
  let sum = 0, amp = 0.5, tot = 0;
  for (let o = 0; o < 4; o++) { sum += vnoise(x, y, seed + o * 17) * amp; tot += amp; x *= 2; y *= 2; amp *= 0.5; }
  return sum / tot;
}

class Heap {
  constructor(key) { this.a = []; this.key = key; }
  push(v) {
    const a = this.a, key = this.key; let i = a.length; a.push(v);
    while (i > 0) { const p = (i - 1) >> 1; if (key[a[p]] <= key[v]) break; a[i] = a[p]; i = p; }
    a[i] = v;
  }
  pop() {
    const a = this.a, key = this.key, top = a[0], last = a.pop();
    if (a.length) {
      let i = 0; const n = a.length;
      for (;;) {
        let c = 2 * i + 1; if (c >= n) break;
        if (c + 1 < n && key[a[c + 1]] < key[a[c]]) c++;
        if (key[a[c]] >= key[last]) break;
        a[i] = a[c]; i = c;
      }
      a[i] = last;
    }
    return top;
  }
  get size() { return this.a.length; }
}

export function makeWorld(seed, rng) {
  const w = {
    seed,
    height: new Float32Array(N), terrain: new Uint8Array(N), wat: new Uint8Array(N),
    moist: new Float32Array(N), grass: new Float32Array(N), cap: new Float32Array(N),
    flowTo: new Int32Array(N).fill(-1), order: null, Q: new Float32Array(N), Qs: new Float32Array(N),
    lakeId: new Int16Array(N).fill(-1), lakeDepth: new Float32Array(N), lakes: [],
    thingAt: new Int32Array(N).fill(-1), things: [], freeThings: [], thingCount: { 1: 0, 2: 0, 3: 0, 4: 0 },
    fire: new Float32Array(N), burnt: new Float32Array(N), burning: [],
    wall: new Uint8Array(N), heat: new Uint8Array(N), // heat: tiles near a lit campfire
    wdist: new Uint16Array(N).fill(65535), wnext: new Int32Array(N).fill(-1), waterDirty: true,
    chunkGrass: new Float32Array(CHN), chunkFruit: new Float32Array(CHN), chunkThings: [],
    grassCursor: 0, plantCursor: 0, landTiles: 0, waterTiles: 0,
    burnedTotal: 0,
  };
  for (let c = 0; c < CHN; c++) w.chunkThings.push([]);
  const { height, terrain } = w;

  // 1. Height: noise shaped into one island.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const e = fbm(x / 36, y / 36, seed);
    const dx = (x - W / 2) / (W * 0.5), dy = (y - H / 2) / (H * 0.5);
    const d = Math.sqrt(dx * dx + dy * dy) + (vnoise(x / 26 + 50, y / 26 + 50, seed + 7) - 0.5) * 0.36;
    let h = (0.18 + 0.82 * e) * (1 - smooth(0.5, 0.98, d)) - 0.1;
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) h = -0.1;
    height[y * W + x] = h;
  }

  // 2. Bowls that will hold lakes.
  const bowls = [];
  for (let tries = 0; tries < 4000 && bowls.length < 5; tries++) {
    const x = rng.between(22, W - 23), y = rng.between(22, H - 23), h = height[y * W + x];
    if (h < 0.1 || h > 0.42) continue;
    if (bowls.some((b) => Math.hypot(b.x - x, b.y - y) < 34)) continue;
    bowls.push({ x, y, s: rng.range(2.4, 3.8), amp: h * 0.8 });
  }
  for (const b of bowls) {
    const r = Math.ceil(b.s * 3);
    for (let y = b.y - r; y <= b.y + r; y++) for (let x = b.x - r; x <= b.x + r; x++) {
      if (!inMap(x, y)) continue;
      const i = y * W + x; if (height[i] <= 0) continue;
      const dd = (x - b.x) * (x - b.x) + (y - b.y) * (y - b.y);
      height[i] = Math.max(0.012, height[i] - b.amp * Math.exp(-dd / (2 * b.s * b.s)));
    }
  }

  // 3. Fill hollows so every tile drains to the sea, and remember which way each tile drains.
  const filled = new Float32Array(N), seen = new Uint8Array(N), popAt = new Int32Array(N);
  const heap = new Heap(filled);
  for (let i = 0; i < N; i++) if (height[i] <= 0) { filled[i] = height[i]; seen[i] = 1; }
  for (let i = 0; i < N; i++) {
    if (height[i] > 0) continue;
    const x = i % W, y = (i / W) | 0;
    let coast = false;
    for (const [ax, ay] of NB8) { const nx = x + ax, ny = y + ay; if (inMap(nx, ny) && height[ny * W + nx] > 0) coast = true; }
    if (coast) heap.push(i);
  }
  const popped = [];
  while (heap.size) {
    const c = heap.pop(); const cx = c % W, cy = (c / W) | 0;
    if (height[c] > 0) { popAt[c] = popped.length; popped.push(c); }
    for (const [ax, ay] of NB8) {
      const nx = cx + ax, ny = cy + ay; if (!inMap(nx, ny)) continue;
      const n = ny * W + nx; if (seen[n]) continue;
      seen[n] = 1; filled[n] = Math.max(height[n], filled[c] + 0.0004); w.flowTo[n] = c; heap.push(n);
    }
  }
  // Hollows become lakes; tiny ones are filled in.
  const lakeSeen = new Uint8Array(N);
  for (const start of popped) {
    if (lakeSeen[start] || filled[start] - height[start] < 0.006) continue;
    const tiles = [], stack = [start]; lakeSeen[start] = 1;
    while (stack.length) {
      const c = stack.pop(); tiles.push(c); const cx = c % W, cy = (c / W) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = cx + NB8[k][0], ny = cy + NB8[k][1]; const n = ny * W + nx;
        if (!inMap(nx, ny) || lakeSeen[n] || height[n] <= 0 || filled[n] - height[n] < 0.006) continue;
        lakeSeen[n] = 1; stack.push(n);
      }
    }
    if (tiles.length < 10) { for (const t of tiles) height[t] = filled[t]; continue; }
    if (tiles.length > 130) {
      // Keep only the deepest part of a very large hollow.
      tiles.sort((a, b) => (filled[b] - height[b]) - (filled[a] - height[a]));
      for (const t of tiles.splice(130)) height[t] = filled[t];
    }
    let maxD = 0, outlet = tiles[0];
    for (const t of tiles) { maxD = Math.max(maxD, filled[t] - height[t]); if (popAt[t] < popAt[outlet]) outlet = t; }
    const id = w.lakes.length;
    for (const t of tiles) { w.lakeId[t] = id; w.lakeDepth[t] = (filled[t] - height[t]) / maxD; }
    let sx = 0, sy = 0; for (const t of tiles) { sx += t % W; sy += (t / W) | 0; }
    w.lakes.push({ id, tiles, outlet, level: 0.85, x: sx / tiles.length + 0.5, y: sy / tiles.length + 0.5, wet: tiles.length, drinks: [] });
  }
  w.order = Int32Array.from(popped.reverse());
  w.landTiles = popped.length;

  // 4. Ground types.
  for (let i = 0; i < N; i++) {
    const h = height[i];
    terrain[i] = h <= 0 ? T_SEA : h < 0.03 ? T_SAND : h > 0.62 ? T_ROCK : T_SOIL;
    if (w.lakeId[i] >= 0) terrain[i] = T_SOIL;
    w.cap[i] = terrain[i] === T_SOIL ? 1 : terrain[i] === T_SAND ? GRASS.sandCap : 0;
    w.moist[i] = terrain[i] === T_SEA ? 1 : 0.5;
  }

  // 5. Let rain and sun run for a while so streams and lakes settle before anything lives here.
  for (let s = 0; s < 260; s++) {
    stepWater(w, s % 60 < 14 ? 0.8 : 0, 0.5, WATER.step / DAY);
    if (s % 20 === 0) refreshWaterPaths(w);
  }
  refreshWaterPaths(w);

  // 6. Grass, trees, bushes, boulders and loose stones.
  for (let i = 0; i < N; i++) {
    if (w.cap[i] <= 0 || w.wat[i] === 2) continue;
    w.grass[i] = w.cap[i] * clamp(0.2 + 0.75 * w.moist[i] + (hash2(i % W, (i / W) | 0, seed + 3) - 0.5) * 0.3, 0.05, 0.95);
  }
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
    const i = y * W + x;
    if (terrain[i] === T_SEA || w.wat[i]) continue;
    const h = height[i], r = rng();
    if (terrain[i] === T_SOIL) {
      const forest = smooth(0.42, 0.68, vnoise(x / 13, y / 13, seed + 31));
      const wet = clamp((w.moist[i] - 0.2) / 0.4, 0.2, 1.3);
      if (r < (0.012 + 0.11 * forest) * wet && !treeNear(w, x, y, 1)) {
        const t = addThing(w, K_TREE, i, rng);
        t.age = rng.range(0, t.life * 0.8); t.grown = Math.min(PLANT.tree.mature, t.age);
        t.fruit = t.grown >= PLANT.tree.mature ? rng.int(3) : 0;
      } else if (r > 0.965 - 0.02 * (1 - forest)) {
        const t = addThing(w, K_BUSH, i, rng);
        t.age = rng.range(0, t.life * 0.8); t.grown = Math.min(PLANT.bush.mature, t.age);
        t.fruit = t.grown >= PLANT.bush.mature ? rng.int(3) : 0;
      } else if (r > 0.5 && r < 0.503 + (h > 0.45 ? 0.03 : 0)) addThing(w, K_BOULDER, i, rng);
      else if (r > 0.6 && r < 0.604) addThing(w, K_STONE, i, rng);
    } else if (terrain[i] === T_SAND) {
      if (r < 0.03) addThing(w, K_STONE, i, rng);
    } else if (terrain[i] === T_ROCK) {
      if (r < 0.1) addThing(w, K_BOULDER, i, rng); else if (r < 0.14) addThing(w, K_STONE, i, rng);
    }
  }
  refreshChunks(w);
  return w;
}

function treeNear(w, x, y, r) {
  for (let ay = -r; ay <= r; ay++) for (let ax = -r; ax <= r; ax++) {
    const nx = x + ax, ny = y + ay; if (!inMap(nx, ny)) continue;
    const id = w.thingAt[ny * W + nx];
    if (id >= 0 && w.things[id].kind === K_TREE) return true;
  }
  return false;
}

export function addThing(w, kind, i, rng) {
  const id = w.freeThings.length ? w.freeThings.pop() : w.things.length;
  const P = kind === K_TREE ? PLANT.tree : kind === K_BUSH ? PLANT.bush : null;
  const t = {
    id, kind, i, x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5, alive: true,
    age: 0, grown: 0, fruit: 0, fallen: 0, prog: 0, stress: 0, wet: w.moist[i], sticks: kind === K_BUSH ? 2 : 0,
    life: P ? P.life + rng.range(-P.lifeSwing, P.lifeSwing) : 0,
    hits: kind === K_TREE ? 4 : kind === K_BOULDER ? 6 : kind === K_BUSH ? 2 : 1,
    planted: false,
  };
  w.things[id] = t; w.thingAt[i] = id; w.thingCount[kind]++;
  w.chunkThings[chunkOf(i)].push(id);
  return t;
}

export function removeThing(w, t) {
  if (!t.alive) return;
  t.alive = false; w.thingAt[t.i] = -1; w.thingCount[t.kind]--;
  const list = w.chunkThings[chunkOf(t.i)]; const k = list.indexOf(t.id);
  if (k >= 0) { list[k] = list[list.length - 1]; list.pop(); }
  w.freeThings.push(t.id);
}

export const chunkOf = (i) => (((i / W) | 0) / CH | 0) * CW + ((i % W) / CH | 0);
export const isMature = (t) => t.grown >= (t.kind === K_TREE ? PLANT.tree.mature : PLANT.bush.mature);

// Land animals and the player can stand here.
export function walkable(w, i) { return w.terrain[i] !== T_SEA && w.wat[i] !== 2 && !w.wall[i]; }
export function walkableXY(w, x, y) { return inMap(x, y) && walkable(w, (y | 0) * W + (x | 0)); }

// Rain soaks in, sun dries, the rest runs downhill and gathers into streams and lakes.
export function stepWater(w, rain, sun, dtd) {
  const { order, moist, Q, Qs, flowTo, wat, lakeId } = w;
  Q.fill(0);
  const evap = WATER.evap * (0.35 + 0.65 * sun) * dtd, gain = rain * WATER.rainGain * dtd;
  let changed = false, wet = 0;
  for (let k = 0; k < order.length; k++) {
    const i = order[k];
    let m = moist[i] + gain;
    m -= m * evap;
    const over = m - WATER.field;
    if (over > 0) { const r = over * WATER.drain; m -= r * dtd; Q[i] += r; }
    if (m > 1) { Q[i] += (m - 1) * 4; m = 1; }
    moist[i] = m;
    const q = Q[i], d = flowTo[i];
    if (d >= 0) Q[d] += q;
    const qs = (Qs[i] += (q - Qs[i]) * 0.12);
    if (lakeId[i] < 0) {
      const was = wat[i], now = (was ? qs > WATER.streamOff : qs > WATER.streamOn) ? 1 : 0;
      if (now !== was) { wat[i] = now; changed = true; }
      wet += now;
    }
  }
  for (const L of w.lakes) {
    const gainL = Qs[L.outlet] / (L.tiles.length * WATER.lakeFill) - WATER.lakeEvap * (0.4 + 0.6 * sun);
    L.level = clamp(L.level + gainL * dtd, 0, 1);
    const cut = (1 - L.level) * 0.94; let n = 0;
    for (const t of L.tiles) {
      const now = w.lakeDepth[t] >= cut ? 2 : 0;
      if (now !== wat[t]) { wat[t] = now; changed = true; if (now) w.grass[t] = 0; }
      if (now) { n++; moist[t] = 1; }
    }
    L.wet = n; wet += n;
  }
  w.waterTiles = wet;
  if (changed) w.waterDirty = true;
  const bank = WATER.bank, wdist = w.wdist;
  for (let k = 0; k < order.length; k++) {
    const i = order[k], d = wdist[i];
    if (d < 4 && moist[i] < bank[d]) moist[i] += (bank[d] - moist[i]) * 0.25;
  }
}

// For every tile: how far the nearest drinkable water is, and which neighbour leads there.
export function refreshWaterPaths(w) {
  const { wdist, wnext, wat } = w;
  wdist.fill(65535); wnext.fill(-1);
  const queue = [];
  for (let k = 0; k < w.order.length; k++) {
    const i = w.order[k]; if (!walkable(w, i)) continue;
    let src = wat[i] === 1;
    if (!src) {
      const x = i % W, y = (i / W) | 0;
      for (let n = 0; n < 4; n++) {
        const nx = x + NB8[n][0], ny = y + NB8[n][1];
        if (inMap(nx, ny) && wat[ny * W + nx] === 2) { src = true; break; }
      }
    }
    if (src) { wdist[i] = 0; wnext[i] = i; queue.push(i); }
  }
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q], cx = c % W, cy = (c / W) | 0, d = wdist[c] + 1;
    for (let n = 0; n < 8; n++) {
      const nx = cx + NB8[n][0], ny = cy + NB8[n][1]; if (!inMap(nx, ny)) continue;
      const j = ny * W + nx;
      if (wdist[j] <= d || !walkable(w, j)) continue;
      if (n >= 4 && (!walkable(w, cy * W + nx) || !walkable(w, ny * W + cx))) continue;
      wdist[j] = d; wnext[j] = c; queue.push(j);
    }
  }
  w.waterDirty = false;
}

// Coarse knowledge of the land that animals use when nothing is in sight.
export function refreshChunks(w) {
  const { chunkGrass, chunkFruit, grass } = w;
  chunkGrass.fill(0); chunkFruit.fill(0);
  for (let k = 0; k < w.order.length; k++) {
    const i = w.order[k]; if (grass[i] > 0.15 && !w.wall[i]) chunkGrass[chunkOf(i)] += grass[i];
  }
  let fruit = 0, grassSum = 0;
  for (let c = 0; c < CHN; c++) {
    grassSum += chunkGrass[c];
    let f = 0;
    for (const id of w.chunkThings[c]) { const t = w.things[id]; f += (t.fruit + t.fallen) * (t.kind === K_BUSH ? 0.45 : 1); if (t.kind === K_TREE || t.kind === K_BUSH) fruit += t.fruit + t.fallen; }
    chunkFruit[c] = f;
  }
  w.fruitTotal = fruit; w.grassTotal = grassSum;
}

// Grass grows where there is water and room, dies back where it is dry, and creeps onto bare ground.
export function stepGrass(w, rng, count) {
  const { grass, moist, cap, burnt, wat, terrain, thingAt, things } = w;
  const dtd = GRASS.step / DAY;
  let i = w.grassCursor;
  for (let k = 0; k < count; k++, i = i + 1 === N ? 0 : i + 1) {
    const c0 = cap[i];
    if (c0 <= 0 || wat[i] === 2) continue;
    if (burnt[i] > 0) { burnt[i] = Math.max(0, burnt[i] - dtd / FIRE.ashDays); if (burnt[i] > 0.55) continue; }
    let g = grass[i];
    const id = thingAt[i];
    const c = id >= 0 && things[id].kind === K_TREE && things[id].grown >= PLANT.tree.mature ? c0 * GRASS.shade : c0;
    const m = moist[i];
    if (g > 0) {
      if (m < GRASS.dryAt) g = Math.max(Math.min(g, GRASS.floor), g - GRASS.wilt * dtd);
      else g += GRASS.rate * g * (1 - g / c) * clamp((m - 0.08) / 0.25, 0.2, 1) * dtd;
      grass[i] = g;
    } else if (terrain[i] !== T_ROCK && m > GRASS.dryAt && rng() < GRASS.creep) {
      const x = i % W, y = (i / W) | 0;
      for (let n = 0; n < 4; n++) {
        const j = (y + NB8[n][1]) * W + x + NB8[n][0];
        if (grass[j] > 0.4) { grass[i] = 0.05; break; }
      }
    }
  }
  w.grassCursor = i;
}

export function ignite(w, i, force) {
  if (w.fire[i] > 0 || w.terrain[i] === T_SEA || w.wat[i]) return false;
  const id = w.thingAt[i], t = id >= 0 ? w.things[id] : null;
  const plant = t && (t.kind === K_TREE || t.kind === K_BUSH);
  if (!force && w.grass[i] + (plant ? 0.5 : 0) < 0.12) return false;
  w.fire[i] = plant ? FIRE.plantBurn : FIRE.grassBurn * (0.5 + w.grass[i]);
  w.burning.push(i);
  return true;
}

// Fire eats grass and plants, jumps to dry neighbours, and stops at water, wet ground and bare ground.
export function stepFire(w, rng, rain, onPlantBurned) {
  const { fire, burnt, grass, moist, burning } = w;
  const n0 = burning.length;
  for (let k = n0 - 1; k >= 0; k--) {
    const i = burning[k];
    fire[i] -= FIRE.step;
    const out = rain > 0.3 && rng() < rain * FIRE.rainOut;
    if (fire[i] <= 0 || out) {
      fire[i] = 0; burning[k] = burning[burning.length - 1]; burning.pop();
      if (out) { grass[i] *= 0.4; continue; }
      burnt[i] = 1; grass[i] = GRASS.floor; w.burnedTotal++; // the roots live on under the ash
      const id = w.thingAt[i];
      if (id >= 0) { const t = w.things[id]; if (t.kind === K_TREE || t.kind === K_BUSH) { onPlantBurned(t); removeThing(w, t); } }
      continue;
    }
    const x = i % W, y = (i / W) | 0;
    for (let n = 0; n < 8; n++) {
      const nx = x + NB8[n][0], ny = y + NB8[n][1]; if (!inMap(nx, ny)) continue;
      const j = ny * W + nx;
      if (fire[j] > 0 || burnt[j] > 0.5 || w.wat[j] || w.terrain[j] === T_SEA) continue;
      const id = w.thingAt[j], t = id >= 0 ? w.things[id] : null;
      const fuel = Math.min(1, grass[j] + (t && (t.kind === K_TREE || t.kind === K_BUSH) ? 0.5 : 0));
      if (fuel < 0.12) continue;
      const dry = clamp(1 - moist[j] * 1.6, 0.03, 1);
      const p = FIRE.spread * fuel * dry * dry * (n >= 4 ? 0.7 : 1) * (rain > 0.2 ? FIRE.rainOut : 1);
      if (rng() < p) ignite(w, j, false);
    }
  }
}
