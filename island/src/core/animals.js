// Animals. Each one has hunger, thirst, energy, health and an urge to breed, and those needs are the
// only reason it ever moves. Nothing is created here except by birth.
import { W, H, DAY, DT, CH, CW, CHN, SPECIES, PLANT, K_TREE, K_BUSH, T_SEA, T_SOIL, GRASS, FIRE } from "./config.js";
import { walkable, walkableXY, tileOf, inMap, isMature } from "./world.js";
import { dropSeed } from "./plants.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const PLAYER_ID = -2;

export function addAnimal(sim, sp, x, y, o = {}) {
  const S = SPECIES[sp], rng = sim.rng;
  const a = {
    id: sim.nextId++, sp, x, y, px: x, py: y, dir: rng() < 0.5 ? 1 : -1,
    sex: o.sex || (rng() < 0.5 ? "f" : "m"),
    age: o.age ?? 0, life: S.life * rng.range(0.8, 1.15),
    hunger: o.hunger ?? rng.range(0.1, 0.4), thirst: o.thirst ?? rng.range(0.05, 0.35), energy: rng.range(0.6, 1),
    cond: o.cond ?? rng.range(0.45, 0.7), hp: S.hp,
    state: "idle", t: 0, think: rng.range(0, 1.5), tx: x, ty: y, target: -1,
    gut: null, gutNext: null, preg: -1, mateCd: o.mateCd ?? rng.range(0, 1.2),
    mother: o.mother ?? -1, weaned: o.mother === undefined || o.mother < 0, kids: 0,
    group: o.group, fleeX: 0, fleeY: 0, huntCd: 0, stamina: 0, attackCd: 0, provoked: 0,
    inTree: false, air: false, fast: false, eating: false, trek: false, nap: false, plenty: 0.62,
    alive: true, founder: !!o.founder, born: sim.day, side: rng() < 0.5 ? 1 : -1, blocked: 0, lastHurt: null,
  };
  sim.animals.push(a); sim.byId.set(a.id, a);
  sim.pop[sp]++;
  return a;
}

export function newGroup(sim, sp, x, y) {
  const g = { id: sim.nextGroup++, sp, cx: x, cy: y, n: 0, goal: null, goalT: 0, home: { x, y }, lake: -1, owner: -1 };
  sim.groups.set(g.id, g);
  return g;
}

function isActive(S, hour) {
  for (const [a, b] of S.active) if (hour >= a && hour < b) return true;
  return false;
}

function forNear(sim, x, y, r, fn) {
  const x0 = Math.max(0, ((x - r) / CH) | 0), x1 = Math.min(CW - 1, ((x + r) / CH) | 0);
  const y0 = Math.max(0, ((y - r) / CH) | 0), y1 = Math.min(CW - 1, ((y + r) / CH) | 0);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const list = sim.agrid[cy * CW + cx];
    for (let k = 0; k < list.length; k++) fn(list[k]);
  }
}
export { forNear };

function anchorOf(sim, a, S) {
  const g = sim.groups.get(a.group);
  if (!g) return a;
  if (g.goal) return g.goal;
  if (S.solitary) return g.home;
  return { x: g.cx, y: g.cy };
}

function canStand(sim, a, S, x, y) {
  if (!inMap(x, y)) return false;
  if (S.flies) return true;
  const w = sim.world, i = (y | 0) * W + (x | 0);
  if (S.aquatic || S.swims) return w.terrain[i] !== T_SEA && !w.wall[i];
  return walkable(w, i);
}

// One step toward a point. Returns true on arrival. Slides around what it cannot cross.
function stepTo(sim, a, S, tx, ty, speed) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
  if (d < 0.06) return true;
  const w = sim.world;
  let sp = speed * DT;
  if (S.flies) a.air = true;
  else if (S.aquatic) { if (w.wat[tileOf(a.x, a.y)] !== 2) sp = Math.min(sp, (speed > S.swim ? speed : S.walk) * DT); }
  else if (w.wat[tileOf(a.x, a.y)] !== 0) sp *= 0.7;
  a.inTree = false;
  if (Math.abs(dx) > 0.05) a.dir = dx < 0 ? -1 : 1;
  let nx, ny;
  if (sp >= d) { nx = tx; ny = ty; } else { nx = a.x + (dx / d) * sp; ny = a.y + (dy / d) * sp; }
  if (canStand(sim, a, S, nx, ny)) { a.x = nx; a.y = ny; if (a.blocked > 0) a.blocked--; return sp >= d; }
  const base = Math.atan2(dy, dx);
  for (let k = 0; k < 6; k++) {
    const off = (k < 2 ? 0.75 : k < 4 ? 1.5 : 2.3) * (k % 2 ? -1 : 1) * a.side;
    nx = a.x + Math.cos(base + off) * sp; ny = a.y + Math.sin(base + off) * sp;
    if (canStand(sim, a, S, nx, ny)) {
      a.x = nx; a.y = ny;
      if (++a.blocked > 60) { a.side = -a.side; a.blocked = 0; }
      return false;
    }
  }
  return false;
}

function logEvent(sim, kind, a, extra) {
  const ev = sim.events;
  ev.push({ day: sim.day, hour: sim.hour, kind, sp: a.sp, x: a.x, y: a.y, extra });
  if (ev.length > 400) ev.splice(0, 100);
}

export function killAnimal(sim, a, cause) {
  if (!a.alive) return;
  const S = SPECIES[a.sp];
  a.alive = false; a.hp = 0; a.cause = cause;
  sim.pop[a.sp]--;
  const d = sim.count.deaths[a.sp];
  d[cause] = (d[cause] || 0) + 1;
  if (!a.weaned) { const mom = sim.byId.get(a.mother); if (mom) mom.kids = Math.max(0, mom.kids - 1); }
  const size = clamp(0.3 + 0.7 * (a.age / S.mature), 0.3, 1);
  const lean = cause === "hunger" || cause === "thirst" ? 0.5 : cause === "fire" ? 0.6 : 1;
  sim.drops.push({ id: sim.nextId++, kind: "carcass", sp: a.sp, x: a.x, y: a.y, meat: S.meat * size * lean, ttl: 1.3 * DAY, cause });
  logEvent(sim, "death", a, cause);
}

export function hurtAnimal(sim, a, dmg, by) {
  if (!a.alive) return;
  const S = SPECIES[a.sp];
  a.hp -= dmg; a.lastHurt = by;
  if (a.hp <= 0) { killAnimal(sim, a, by); return; }
  if (by === "player") {
    const p = sim.player;
    if ((a.sp === "leopard" || a.sp === "crocodile") && a.hp > S.hp * 0.45) { a.provoked = 30; a.state = "chase"; a.target = PLAYER_ID; a.stamina = S.stamina || 3; }
    else startFlee(sim, a, S, p.x, p.y, true);
  }
}

function nerve(a) { return a.hunger > 0.97 || a.thirst > 0.93 ? 0.2 : a.hunger > 0.8 || a.thirst > 0.8 ? 0.5 : 1; }

function startFlee(sim, a, S, tx, ty, alarm, from) {
  a.state = "flee"; a.fleeX = tx; a.fleeY = ty; a.t = 2.2 + sim.rng() * 1.8; a.eating = false; a.nap = false;
  a.refuge = -1;
  if (S.swims && from !== "crocodile") {
    // Capybaras run for deep water, where a leopard will not follow.
    const w = sim.world, x0 = a.x | 0, y0 = a.y | 0; let bd = 7;
    for (let ay = -6; ay <= 6; ay++) for (let ax = -6; ax <= 6; ax++) {
      const x = x0 + ax, y = y0 + ay; if (!inMap(x, y) || w.wat[y * W + x] !== 2) continue;
      const d = Math.hypot(ax, ay), dt = Math.hypot(x + 0.5 - tx, y + 0.5 - ty);
      if (d < bd && dt > d * 0.8) { bd = d; a.refuge = y * W + x; }
    }
    if (a.refuge >= 0) a.t += 3;
  } else if (S.climbs && !S.flies) {
    // Monkeys run for the nearest tree and climb out of reach.
    const w = sim.world; let bd = 7;
    forThings(w, a.x, a.y, 7, (t) => {
      if (t.kind !== K_TREE || !isMature(t) || w.fire[t.i] > 0) return;
      const d = Math.hypot(t.x - a.x, t.y - a.y), dt = Math.hypot(t.x - tx, t.y - ty);
      if (d < bd && dt > d * 0.7) { bd = d; a.refuge = t.i; }
    });
    if (a.refuge >= 0) a.t += 2;
  }
  if (alarm && !S.solitary) {
    forNear(sim, a.x, a.y, 7, (o) => {
      if (o.group === a.group && o !== a && o.alive && o.state !== "flee" && sim.rng() < 0.85) startFlee(sim, o, S, tx, ty, false, from);
    });
  }
}

// What is this animal afraid of right now? Returns the nearest danger or null.
function findThreat(sim, a, S, asleep, scale) {
  const w = sim.world;
  let best = null, bd = 1e9;
  const see = S.sense * scale * (asleep ? 0.75 : 1);
  if (S.fears.length && !(a.inTree && S.climbs)) {
    forNear(sim, a.x, a.y, see, (o) => {
      if (!o.alive || S.fears.indexOf(o.sp) < 0) return;
      const st = o.state;
      const f = st === "lurk" || st === "tolurk" ? 0.12 : st === "stalk" ? 0.72 : st === "sleep" || st === "eatmeat" || st === "idle" ? 0.3 : 1;
      const d = Math.hypot(o.x - a.x, o.y - a.y);
      if (d > see * f) return;
      if (st === "stalk" && sim.rng() > 0.4) return;
      if (d < bd) { bd = d; best = o; }
    });
  }
  const p = sim.player;
  if (p.alive && !p.hidden) {
    const d = Math.hypot(p.x - a.x, p.y - a.y);
    let r = S.fearPlayer * (asleep ? 0.5 : 1) * (a.inTree ? 0.5 : 1);
    if (p.tool === "torch") r = Math.max(r, 4.5);
    if ((a.sp === "leopard" || a.sp === "crocodile") && a.hp < SPECIES[a.sp].hp * 0.45) r = 7;
    if (d < r * scale && d < bd) { bd = d; best = p; }
  }
  const i = tileOf(a.x, a.y);
  if (w.heat[i]) {
    for (const s of sim.structs) if (s.kind === "campfire" && s.fuel > 0) {
      const d = Math.hypot(s.x - a.x, s.y - a.y);
      if (d < 4.5 * scale && d < bd) { bd = d; best = s; }
    }
  }
  if (w.burning.length && !a.air) {
    const x = a.x | 0, y = a.y | 0;
    for (let ay = -2; ay <= 2; ay++) for (let ax = -2; ax <= 2; ax++) {
      const nx = x + ax, ny = y + ay;
      if (inMap(nx, ny) && w.fire[ny * W + nx] > 0) {
        const d = Math.hypot(ax, ay);
        if (d < bd) { bd = d; best = { x: nx + 0.5, y: ny + 0.5 }; }
      }
    }
  }
  return best;
}

function foodAt(S, t) {
  if (!t || !t.alive || !isMature(t)) return 0;
  if (t.kind === K_BUSH) return S.berryFood > 0 ? t.fruit : 0;
  if (t.kind === K_TREE) return (S.climbs ? t.fruit : 0) + (S.flies ? 0 : t.fallen);
  return 0;
}

function findFruit(sim, a, S, r) {
  const w = sim.world, anc = anchorOf(sim, a, S);
  const x0 = Math.max(0, ((a.x - r) / CH) | 0), x1 = Math.min(CW - 1, ((a.x + r) / CH) | 0);
  const y0 = Math.max(0, ((a.y - r) / CH) | 0), y1 = Math.min(CW - 1, ((a.y + r) / CH) | 0);
  let best = null, bs = 0;
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const list = w.chunkThings[cy * CW + cx];
    for (let k = 0; k < list.length; k++) {
      const t = w.things[list[k]], f = foodAt(S, t);
      if (f <= 0 || w.fire[t.i] > 0 || w.heat[t.i]) continue;
      const d = Math.hypot(t.x - a.x, t.y - a.y);
      if (d > r) continue;
      const s = Math.min(f, 3) * (t.kind === K_TREE ? 1 : 0.5) / (1 + 0.3 * d) - 0.015 * Math.hypot(t.x - anc.x, t.y - anc.y);
      if (!best || s > bs) { best = t; bs = s; }
    }
  }
  return best;
}

// How laden is the forest around this animal: fruit hanging, as a share of what its plants could carry.
function fullness(sim, a, S) {
  const w = sim.world, cx0 = (a.x / CH) | 0, cy0 = (a.y / CH) | 0;
  let sum = 0, cap = 0;
  for (let cy = Math.max(0, cy0 - 1); cy <= Math.min(CW - 1, cy0 + 1); cy++) for (let cx = Math.max(0, cx0 - 1); cx <= Math.min(CW - 1, cx0 + 1); cx++) {
    const list = w.chunkThings[cy * CW + cx];
    for (let k = 0; k < list.length; k++) {
      const t = w.things[list[k]];
      if (!t || !t.alive || !isMature(t)) continue;
      if (t.kind === K_TREE) cap += PLANT.tree.maxFruit; else if (t.kind === K_BUSH && S.berryFood > 0) cap += PLANT.bush.maxFruit; else continue;
      sum += foodAt(S, t);
    }
  }
  return cap ? Math.min(1, sum / cap) : 0;
}

function findGrass(sim, a, S) {
  const w = sim.world, anc = anchorOf(sim, a, S), r = 6;
  const x0 = a.x | 0, y0 = a.y | 0;
  let best = -1, bs = -1e9;
  for (let ay = -r; ay <= r; ay++) for (let ax = -r; ax <= r; ax++) {
    const x = x0 + ax, y = y0 + ay;
    if (!inMap(x, y)) continue;
    const i = y * W + x, g = w.grass[i];
    if (g < 0.3 || w.fire[i] > 0 || w.heat[i] || !walkable(w, i)) continue;
    const s = g - 0.07 * Math.hypot(ax, ay) - 0.03 * Math.hypot(x + 0.5 - anc.x, y + 0.5 - anc.y) + (ax === 0 && ay === 0 ? 0.2 : 0);
    if (s > bs) { bs = s; best = i; }
  }
  return best;
}

// Nothing to eat in sight: head for the richest part of the land this animal knows about.
function goSearch(sim, a, S, map) {
  const w = sim.world, rng = sim.rng, g = sim.groups.get(a.group);
  a.eating = false;
  if (g && !g.goal) {
    const cx0 = (a.x / CH) | 0, cy0 = (a.y / CH) | 0, far = a.hunger > 0.7 ? 14 : 7;
    let best = -1, bs = 0;
    for (let cy = Math.max(0, cy0 - far); cy <= Math.min(CW - 1, cy0 + far); cy++) {
      for (let cx = Math.max(0, cx0 - far); cx <= Math.min(CW - 1, cx0 + far); cx++) {
        const c = cy * CW + cx, v = map[c];
        if (v < (map === w.chunkGrass ? 9 : 1.5) || (cx === cx0 && cy === cy0)) continue;
        let s = v / (1 + 0.55 * Math.hypot(cx - cx0, cy - cy0)) * (0.8 + 0.4 * rng());
        if (S.homeNearWater && w.wdist[(cy * CH + 4) * W + cx * CH + 4] > 10) s *= 0.25;
        s /= 1 + 0.6 * sim.chunkGroups[c];
        if (s > bs) { bs = s; best = c; }
      }
    }
    if (best >= 0) {
      for (let k = 0; k < 12; k++) {
        const x = (best % CW) * CH + rng() * CH, y = ((best / CW) | 0) * CH + rng() * CH;
        if (walkableXY(w, x, y)) { g.goal = { x, y }; g.goalT = 100; break; }
      }
    }
  }
  if (g && g.goal) { a.tx = g.goal.x + rng.range(-2, 2); a.ty = g.goal.y + rng.range(-2, 2); }
  else {
    const ang = rng() * 6.283, d = rng.range(6, 16);
    a.tx = clamp(a.x + Math.cos(ang) * d, 2, W - 2); a.ty = clamp(a.y + Math.sin(ang) * d, 2, H - 2);
  }
  a.plenty *= 0.93;
  a.state = "search"; a.t = 25; a.think = 2.5;
}

function goSleep(sim, a, S) {
  if (a.state === "sleep") { a.think = 3; return; }
  a.eating = false;
  if (S.climbs && !a.inTree) {
    const w = sim.world; let best = null, bd = 9;
    forThings(w, a.x, a.y, 8, (t) => {
      if (t.kind !== K_TREE || !isMature(t) || w.fire[t.i] > 0) return;
      const d = Math.hypot(t.x - a.x, t.y - a.y); if (d < bd) { bd = d; best = t; }
    });
    if (best && bd > 0.6) { a.state = "tosleep"; a.target = best.id; a.tx = best.x; a.ty = best.y; a.t = 12; a.think = 12; return; }
    if (best) a.inTree = true;
  } else if (!S.solitary && !S.climbs) {
    const anc = anchorOf(sim, a, S);
    if (Math.hypot(anc.x - a.x, anc.y - a.y) > S.spread * 1.3) { regroup(sim, a, S, anc); return; }
  }
  a.state = "sleep"; a.think = 3;
}

function forThings(w, x, y, r, fn) {
  const x0 = Math.max(0, ((x - r) / CH) | 0), x1 = Math.min(CW - 1, ((x + r) / CH) | 0);
  const y0 = Math.max(0, ((y - r) / CH) | 0), y1 = Math.min(CW - 1, ((y + r) / CH) | 0);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const list = w.chunkThings[cy * CW + cx];
    for (let k = 0; k < list.length; k++) fn(w.things[list[k]]);
  }
}

function regroup(sim, a, S, anc) {
  const rng = sim.rng, r = S.solitary ? S.territory * 0.3 : S.spread * 0.5;
  a.tx = anc.x + rng.range(-r, r); a.ty = anc.y + rng.range(-r, r);
  a.state = "regroup"; a.t = 30; a.think = 3;
}

function goDrink(sim, a, S) {
  const w = sim.world, i = tileOf(a.x, a.y);
  a.eating = false;
  if (w.wat[i] === 2) { a.state = "drink"; return; }
  if (w.wdist[i] === 65535) {
    if (S.flies) { regroup(sim, a, S, anchorOf(sim, a, S)); return; }
    a.state = "idle"; a.note = "nowater"; a.think = 4; return;
  }
  a.state = "todrink"; a.t = 90;
}

function nearestCarcass(sim, x, y, r) {
  let best = null, bd = r;
  for (const c of sim.drops) {
    if (c.kind !== "carcass" || c.meat <= 0.05) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

function playerIsPrey(sim, a, S, r) {
  const p = sim.player;
  if (!p.alive || p.hidden || p.tool === "torch" && a.provoked <= 0) return false;
  if (sim.world.heat[tileOf(p.x, p.y)]) return false;
  return Math.hypot(p.x - a.x, p.y - a.y) < r;
}

function goHunt(sim, a, S) {
  const rng = sim.rng, w = sim.world;
  const c = nearestCarcass(sim, a.x, a.y, S.sense + 3);
  if (c) { a.state = "tomeat"; a.target = c.id; a.tx = c.x; a.ty = c.y; a.t = 30; a.think = 30; return; }
  if (a.age < S.mature * 0.7) { rest(sim, a, S); return; }
  if (a.huntCd > 0) { rest(sim, a, S); return; }
  let best = null, bs = 1e9;
  forNear(sim, a.x, a.y, S.sense, (o) => {
    if (!o.alive || o.inTree || o.air || S.prey.indexOf(o.sp) < 0 || sim.world.wat[tileOf(o.x, o.y)] === 2) return;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d > S.sense) return;
    const s = d + (o.weaned ? 0 : -2.5) + (o.state === "sleep" ? -2 : 0) + (o.state === "flee" ? 4 : 0);
    if (s < bs) { bs = s; best = o; }
  });
  if (best) { a.state = "stalk"; a.target = best.id; a.t = 45; sim.count.hunts.tries++; return; }
  if (a.hunger > 0.72 && playerIsPrey(sim, a, S, S.sense + 4)) { a.state = "stalk"; a.target = PLAYER_ID; a.t = 45; return; }
  // Prowl: walk to where prey is, inside the territory unless starving.
  const g = sim.groups.get(a.group), home = g ? g.home : a;
  const reach = a.hunger > 0.75 ? 90 : S.territory;
  let bc = -1, bv = 0;
  for (let cidx = 0; cidx < CHN; cidx++) {
    const v = sim.chunkPrey[cidx]; if (v <= 0) continue;
    const x = (cidx % CW) * CH + 4, y = ((cidx / CW) | 0) * CH + 4;
    if (Math.hypot(x - home.x, y - home.y) > reach) continue;
    const s = v / (4 + Math.hypot(x - a.x, y - a.y)) * (0.7 + 0.6 * rng());
    if (s > bv) { bv = s; bc = cidx; }
  }
  // A hungry hunter also follows the scent of the human, and with no other prey left that is where it goes.
  const p = sim.player;
  if (a.hunger > 0.72 && p.alive && !p.hidden) {
    const d = Math.hypot(p.x - a.x, p.y - a.y), s = 2 / (4 + d);
    if (d < 90 && s > bv) { bv = s; bc = -2; }
  }
  if (bc === -2) { a.tx = p.x; a.ty = p.y; }
  else if (bc >= 0) { a.tx = (bc % CW) * CH + rng() * CH; a.ty = ((bc / CW) | 0) * CH + rng() * CH; }
  else { const ang = rng() * 6.283; a.tx = clamp(home.x + Math.cos(ang) * 12, 2, W - 2); a.ty = clamp(home.y + Math.sin(ang) * 12, 2, H - 2); }
  a.state = "prowl"; a.t = 30; a.think = 2;
}

function hasRoom(sim, f, S) {
  const g = sim.groups.get(f.group);
  if (!g) return false;
  if (S.aquatic) {
    const L = sim.world.lakes[g.lake]; if (!L) return false;
    let n = 0;
    for (const o of sim.animals) if (o.alive && o.sp === f.sp) { const og = sim.groups.get(o.group); if (og && og.lake === g.lake) n++; }
    return n < Math.max(2, L.wet / 40);
  }
  if (!S.territory) return true;
  // A female breeds only where no older female already holds the ground.
  for (const o of sim.animals) {
    if (o === f || !o.alive || o.sp !== f.sp || o.sex !== "f" || o.age < S.mature || o.age < f.age) continue;
    const og = sim.groups.get(o.group);
    if (og && og !== g && Math.hypot(og.home.x - g.home.x, og.home.y - g.home.y) < S.territory * 1.7) return false;
  }
  return true;
}

function receptive(f, a, S) {
  return f.alive && f.sp === a.sp && f.sex === "f" && f.age >= S.mature && f.preg < 0 && f.mateCd <= 0 &&
    f.cond >= S.breedCond && f.plenty >= (S.breedPlenty || 0) && f.kids === 0 && f.state !== "flee" && f.state !== "mating";
}

function tryMate(sim, a, S) {
  if (a.sex !== "m" || a.age < S.mature || a.mateCd > 0 || a.cond < 0.45 || a.hunger > 0.6) return false;
  let best = null, bd = 1e9;
  const test = (f) => {
    if (f === a || !receptive(f, a, S)) return;
    // A hornbill nests in a hole in a big tree: no grown tree near, no brood.
    if (S.nests) { let tree = false; forThings(sim.world, f.x, f.y, 9, (t) => { if (t.kind === K_TREE && isMature(t)) tree = true; }); if (!tree) return; }
    const d = Math.hypot(f.x - a.x, f.y - a.y);
    if (d < bd) { bd = d; best = f; }
  };
  if (S.solitary) {
    for (const f of sim.animals) if (f.sp === a.sp && f !== a && receptive(f, a, S) && hasRoom(sim, f, S)) test(f);
    if (bd > 170) best = null;
    if (!best) { a.mateCd = 0.3; return false; }
  }
  else {
    forNear(sim, a.x, a.y, 16, test); if (bd > 16) best = null;
    // Where the species has grown thin, a male will travel a long way to find a mate.
    if (!best && sim.pop[a.sp] < 30) { bd = 1e9; for (const f of sim.animals) if (f.sp === a.sp) test(f); if (bd > 70) best = null; }
  }
  if (!best) { a.mateCd = 0.06; return false; }
  a.state = "tomate"; a.target = best.id; a.t = S.solitary || bd > 16 ? 120 : 25; a.think = a.t;
  return true;
}

function rest(sim, a, S) {
  const anc = anchorOf(sim, a, S);
  const d = Math.hypot(anc.x - a.x, anc.y - a.y);
  const g = sim.groups.get(a.group);
  if (d > (S.solitary ? S.territory * 0.7 : g && g.goal ? 4 : S.spread)) { regroup(sim, a, S, anc); return; }
  a.state = "idle"; a.think = 1.5 + sim.rng() * 1.5;
}

// The young stay with their mother and drink her milk until they are weaned.
function youngThink(sim, a, S, mom) {
  const d = Math.hypot(mom.x - a.x, mom.y - a.y);
  a.think = 0.7;
  if (d > 1.7) { a.state = "follow"; return; }
  if (a.hunger > 0.25 && mom.state !== "flee" && mom.state !== "chase" && mom.state !== "stalk" && mom.state !== "mating") { a.state = "nurse"; a.t = 2.5; a.think = 2.5; return; }
  if (mom.state === "sleep") { a.state = "sleep"; a.think = 2; if (mom.inTree) a.inTree = true; return; }
  a.state = "idle";
}

function crocThink(sim, a, S, active) {
  const w = sim.world, rng = sim.rng, g = sim.groups.get(a.group);
  let L = g && g.lake >= 0 ? w.lakes[g.lake] : null;
  if (!L || L.wet < 4) {
    let best = null;
    for (const o of w.lakes) if (o.wet >= 4 && (!best || Math.hypot(o.x - a.x, o.y - a.y) < Math.hypot(best.x - a.x, best.y - a.y))) best = o;
    if (!best) { a.state = "idle"; a.think = 5; return; }
    if (g) { g.lake = best.id; g.home = { x: best.x, y: best.y }; }
    a.trek = true; a.state = "trek"; a.tx = best.x; a.ty = best.y; a.t = 240; a.think = 240;
    return;
  }
  a.trek = false;
  if (w.wdist[tileOf(a.x, a.y)] > 2 && w.wat[tileOf(a.x, a.y)] !== 2) { a.state = "trek"; a.tx = L.x; a.ty = L.y; a.t = 120; a.think = 120; return; }
  if (a.hunger > S.eatAt) {
    const c = nearestCarcass(sim, a.x, a.y, 6);
    if (c && w.wdist[tileOf(c.x, c.y)] <= 2) { a.state = "tomeat"; a.target = c.id; a.tx = c.x; a.ty = c.y; a.t = 30; a.think = 30; return; }
  }
  if (tryMate(sim, a, S)) return;
  const edge = [];
  if (!active && a.hunger < 0.8) {
    // Bask: haul out on the bank and sleep in the sun.
    if (a.state === "sleep") { a.think = 4; return; }
    for (let k = 0; k < 30 && edge.length < 1; k++) {
      const t = L.tiles[rng.int(L.tiles.length)], x = t % W, y = (t / W) | 0;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (y + ay) * W + x + ax;
        if (w.wat[j] === 0 && w.wdist[j] === 0 && walkable(w, j)) { edge.push(j); break; }
      }
    }
    if (edge.length) { a.tx = (edge[0] % W) + 0.5; a.ty = ((edge[0] / W) | 0) + 0.5; a.state = "tobask"; a.t = 60; a.think = 60; return; }
    a.state = "sleep"; a.think = 4; return;
  }
  if (a.state === "lurk" && rng() < 0.9) { a.think = 6; return; }
  // Lurk under water at the bank, most often where animals have been drinking.
  if (L.drinks.length && rng() < 0.7) {
    const dpos = L.drinks[rng.int(L.drinks.length)];
    let bj = -1, bd = 1e9;
    for (const t of L.tiles) {
      if (w.wat[t] !== 2) continue;
      const d = Math.hypot((t % W) + 0.5 - dpos.x, ((t / W) | 0) + 0.5 - dpos.y);
      if (d < bd) { bd = d; bj = t; }
    }
    if (bj >= 0) edge.push(bj);
  }
  for (let k = 0; k < 40 && !edge.length; k++) {
    const t = L.tiles[rng.int(L.tiles.length)];
    if (w.wat[t] !== 2) continue;
    if (w.wat[t + 1] !== 2 || w.wat[t - 1] !== 2 || w.wat[t + W] !== 2 || w.wat[t - W] !== 2) edge.push(t);
    else if (k > 30) edge.push(t);
  }
  if (!edge.length) { a.state = "idle"; a.think = 4; return; }
  a.tx = (edge[0] % W) + 0.5; a.ty = ((edge[0] / W) | 0) + 0.5; a.state = "tolurk"; a.t = 60; a.think = 60;
}

// Decide what to do next. The most urgent need wins; with no need left, rest.
function think(sim, a, S) {
  const rng = sim.rng;
  a.fast = false; a.note = "";
  a.think = 1 + rng() * 0.8;
  if (!a.weaned) {
    const mom = sim.byId.get(a.mother);
    if (mom && mom.alive) return youngThink(sim, a, S, mom);
  }
  const active = isActive(S, sim.hour);
  if (a.provoked > 0 && playerIsPrey(sim, a, S, 14)) { a.state = "chase"; a.target = PLAYER_ID; a.stamina = S.stamina || 3; return; }
  if (S.aquatic) return crocThink(sim, a, S, active);
  const urgentDrink = a.thirst > 0.85, urgentEat = a.hunger > 0.85;
  if (a.energy < 0.08) a.nap = true; else if (a.energy > 0.5 || urgentDrink || urgentEat) a.nap = false;
  if (!urgentDrink && !urgentEat && (!active || a.nap)) return goSleep(sim, a, S);
  const uT = a.thirst / S.drinkAt, uH = a.hunger / (a.eating ? S.eatAt * 0.2 : S.eatAt);
  if (urgentDrink || (uT >= 1 && uT >= uH && !urgentEat)) return goDrink(sim, a, S);
  if (uH >= 1) {
    if (S.diet === "meat") return goHunt(sim, a, S);
    if (S.fruit && (S.diet === "fruit" || a.hunger > S.eatAt * 0.6)) {
      const t = findFruit(sim, a, S, S.diet === "fruit" ? S.sense + 3 : 5);
      if (t) { a.state = "tofruit"; a.target = t.id; a.tx = t.x; a.ty = t.y; a.t = 25; a.think = 4; return; }
    }
    if (S.diet === "grass") {
      const i = findGrass(sim, a, S);
      if (i >= 0) { a.state = "graze"; a.tx = (i % W) + 0.5; a.ty = ((i / W) | 0) + 0.5; a.t = 20; a.think = 2.2; return; }
      return goSearch(sim, a, S, sim.world.chunkGrass);
    }
    return goSearch(sim, a, S, sim.world.chunkFruit);
  }
  a.eating = false;
  if (active && tryMate(sim, a, S)) return;
  if (S.territory && active && a.age >= S.mature) {
    // Keep the territory: drive off another adult of the same sex.
    const g = sim.groups.get(a.group);
    let intruder = null;
    if (g && Math.hypot(g.home.x - a.x, g.home.y - a.y) < S.territory * 0.6) {
      forNear(sim, a.x, a.y, 7, (o) => {
        if (o !== a && o.alive && o.sp === a.sp && o.sex === a.sex && o.age >= S.mature && o.group !== a.group && Math.hypot(o.x - a.x, o.y - a.y) < 7) intruder = o;
      });
    }
    if (intruder) {
      // A fight over ground: the one caught on another's ground is clawed and driven off.
      a.state = "chaseoff"; a.target = intruder.id; a.t = 4; a.think = 4;
      startFlee(sim, intruder, S, a.x, a.y, false);
      hurtAnimal(sim, intruder, S.hp * 0.45, "rival"); sim.count.fights = (sim.count.fights || 0) + 1;
      return;
    }
  }
  rest(sim, a, S);
}

function poop(sim, a, S) {
  const w = sim.world, gut = a.gut, rng = sim.rng;
  a.gut = null;
  const x = a.x | 0, y = a.y | 0;
  const near = () => { const nx = x + rng.between(-2, 2), ny = y + rng.between(-2, 2); return inMap(nx, ny) ? ny * W + nx : y * W + x; };
  for (let k = 0; k < gut.tree; k++) dropSeed(sim, "tree", near(), a.sp);
  for (let k = 0; k < gut.bush; k++) dropSeed(sim, "bush", near(), a.sp);
  if (gut.grass > 0.3) { dropSeed(sim, "grass", y * W + x, a.sp); dropSeed(sim, "grass", near(), a.sp); }
  sim.count.poops++;
  if (sim.drops.length < 500) sim.drops.push({ id: sim.nextId++, kind: "dung", x: a.x, y: a.y, ttl: 0.35 * DAY, sp: a.sp });
  if (!a.air && a.state !== "sleep") { a.back = a.state; a.state = "poop"; a.t = 1.3; }
}

function eatSeeds(a, kind, n) {
  if (!a.gutNext) a.gutNext = { t: 0, tree: 0, bush: 0, grass: 0 };
  a.gutNext[kind] += n;
}

function giveBirth(sim, a, S) {
  const rng = sim.rng, n = rng.between(S.litter[0], S.litter[1]);
  a.preg = -1; a.mateCd = S.restAfterBirth;
  for (let k = 0; k < n; k++) {
    addAnimal(sim, a.sp, a.x, a.y, { age: 0, group: a.group, mother: a.id, hunger: 0.25, thirst: 0.1, cond: 0.5, mateCd: 0 });
    a.kids++; a.cond = Math.max(0, a.cond - 0.1);
  }
  sim.count.births[a.sp] += n;
  logEvent(sim, "birth", a, n);
}

function hitPlayer(sim, a, S) {
  if (a.attackCd > 0) return;
  a.attackCd = 1.1;
  sim.hurtPlayer(S.bite, a.sp);
  if (!sim.player.alive) { a.hunger = Math.max(0, a.hunger - 0.7); a.provoked = 0; a.state = "idle"; a.think = 2; }
}

function tickAnimal(sim, a) {
  const S = SPECIES[a.sp], w = sim.world, dd = DT / DAY, rng = sim.rng;
  a.px = a.x; a.py = a.y;
  a.age += dd;
  const asleep = a.state === "sleep";
  const work = asleep ? 0.55 : a.fast ? 1.6 : 1;
  a.hunger += S.hungerPerDay * dd * work * (a.preg >= 0 ? 1.15 : 1);
  const i = tileOf(a.x, a.y);
  if (S.aquatic) a.thirst = w.wdist[i] <= 1 || w.wat[i] ? 0 : a.thirst + 1.2 * dd;
  else a.thirst += S.thirstPerDay * dd * work;
  a.energy = asleep ? Math.min(1, a.energy + S.sleepGain * dd) : Math.max(0, a.energy - S.awakeDrain * dd * (a.fast ? 2 : 1));
  a.cond = clamp(a.cond + (0.5 - a.hunger) * S.condRate * dd, 0, 1);
  let cause = null;
  // Starving burns body reserves first, so the lean die before the fat and not all on one day.
  if (a.hunger >= 1) { a.hunger = 1; if (a.cond < 0.12) { a.hp -= (S.hp * dd) / S.starveDays; cause = "hunger"; } }
  if (a.thirst >= 1) { a.thirst = 1; a.hp -= (S.hp * dd) / 0.5; cause = "thirst"; }
  if (!cause && a.hp < S.hp && a.hunger < 0.6 && a.thirst < 0.9) a.hp = Math.min(S.hp, a.hp + S.hp * dd * 0.6);
  if (w.fire[i] > 0 && !a.air) { a.hp -= FIRE.damage * DT; cause = "fire"; }
  if (a.age > a.life) { a.hp = 0; cause = "old age"; }
  if (a.hp <= 0) { killAnimal(sim, a, cause || a.lastHurt || "wounds"); return; }
  a.air = false;
  if (a.mateCd > 0) a.mateCd -= dd;
  if (a.huntCd > 0) a.huntCd -= DT;
  if (a.attackCd > 0) a.attackCd -= DT;
  if (a.provoked > 0) a.provoked -= DT;
  if (!a.weaned && a.age >= S.wean) { a.weaned = true; const mom = sim.byId.get(a.mother); if (mom) mom.kids = Math.max(0, mom.kids - 1); }
  if (a.preg >= 0) { a.preg -= dd; if (a.preg <= 0) giveBirth(sim, a, S); }
  if (a.gut) { a.gut.t -= DT; if (a.gut.t <= 0 && a.state !== "flee" && a.state !== "chase" && a.state !== "mating") poop(sim, a, S); }
  else if (a.gutNext) { a.gut = a.gutNext; a.gut.t = S.digest * DAY; a.gutNext = null; }

  const st = a.state;
  if (st !== "flee" && st !== "chase" && st !== "lunge" && st !== "attack" && (sim.tick + a.id) % 4 === 0) {
    // A starving or parched animal takes risks it would not take when fed.
    const th = findThreat(sim, a, S, asleep, nerve(a));
    if (th) startFlee(sim, a, S, th.x, th.y, true, th.sp);
  }
  a.think -= DT; a.t -= DT;
  switch (a.state) {
    case "idle": if (a.think <= 0) think(sim, a, S); break;
    case "sleep": if (a.think <= 0) think(sim, a, S); break;
    case "regroup": case "search": case "prowl":
      if (stepTo(sim, a, S, a.tx, a.ty, S.walk) || a.think <= 0 || a.t <= 0) think(sim, a, S);
      break;
    case "trek":
      if (stepTo(sim, a, S, a.tx, a.ty, S.walk) || a.t <= 0 || w.wat[i] === 2) { a.trek = false; think(sim, a, S); }
      break;
    case "flee": {
      const dx = a.x - a.fleeX, dy = a.y - a.fleeY, d = Math.hypot(dx, dy) || 1;
      a.fast = true;
      if (a.refuge >= 0) {
        if (stepTo(sim, a, S, (a.refuge % W) + 0.5, ((a.refuge / W) | 0) + 0.55, S.run) && S.climbs) {
          const id = w.thingAt[a.refuge];
          if (id >= 0 && w.things[id].kind === K_TREE) { a.inTree = true; a.fast = false; a.state = "perch"; a.t = 6 + rng() * 5; break; }
          a.refuge = -1;
        }
      }
      else stepTo(sim, a, S, clamp(a.x + (dx / d) * 5, 1.5, W - 1.5), clamp(a.y + (dy / d) * 5, 1.5, H - 1.5), S.run);
      if (a.t <= 0) {
        const th = findThreat(sim, a, S, false, 1.5 * nerve(a));
        if (th) { a.fleeX = th.x; a.fleeY = th.y; a.t = 1.5; } else { a.fast = false; a.state = "idle"; a.think = 0.5 + rng(); }
      }
      break;
    }
    case "todrink": {
      if (w.wdist[i] === 0) {
        a.state = "drink";
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const j = i + ay * W + ax, id = w.lakeId[j];
          if (w.wat[j] === 2 && id >= 0) { const L = w.lakes[id]; L.drinks.push({ x: a.x, y: a.y }); if (L.drinks.length > 10) L.drinks.shift(); a.dir = ax || a.dir; break; }
        }
        break;
      }
      const nx = w.wnext[i];
      if (nx < 0 || a.t <= 0) { think(sim, a, S); break; }
      stepTo(sim, a, S, (nx % W) + 0.5, ((nx / W) | 0) + 0.5, a.thirst > 0.85 ? S.walk * 1.5 : S.walk);
      break;
    }
    case "drink":
      a.thirst -= 0.13 * DT;
      if (a.thirst <= 0.02) { a.thirst = 0; think(sim, a, S); }
      break;
    case "graze": {
      if (Math.abs(a.x - a.tx) + Math.abs(a.y - a.ty) > 0.12) { stepTo(sim, a, S, a.tx, a.ty, S.walk); if (a.t <= 0) think(sim, a, S); break; }
      // Thin grass gives small mouthfuls, so a crowded range feeds each animal less.
      // (Mouthful size falls off fast below half-grown grass, so hunger bites early and not all at once.)
      const g = w.grass[i], bite = Math.min(S.graze * DT * ((g * g) / (g * g + 0.5)) * 1.5, g - GRASS.floor);
      if (bite <= 0 || w.fire[i] > 0) { think(sim, a, S); break; }
      w.grass[i] = g - bite; a.hunger = Math.max(0, a.hunger - bite * S.grassFood * (a.weaned ? 1 : 0.5));
      a.eating = true; eatSeeds(a, "grass", bite);
      a.plenty += (g - a.plenty) * 0.004;
      if (a.hunger <= 0.02 || g - bite < 0.25 || a.think <= 0) think(sim, a, S);
      break;
    }
    case "tofruit": {
      const t = w.things[a.target];
      if (!t || foodAt(S, t) <= 0 || a.t <= 0) { think(sim, a, S); break; }
      if (stepTo(sim, a, S, t.x, t.y + 0.05, S.walk) || Math.hypot(t.x - a.x, t.y - a.y) < 0.5) {
        a.state = "eatfruit"; a.t = S.flies ? 1.8 : 2.4; a.inTree = !!S.climbs && t.kind === K_TREE && t.fruit > 0;
      } else if (a.think <= 0) think(sim, a, S);
      break;
    }
    case "eatfruit": {
      if (a.t > 0) break;
      const t = w.things[a.target];
      if (!t || foodAt(S, t) <= 0) { think(sim, a, S); break; }
      // Picked-over forest means lean times, and lean animals do not breed.
      if (S.diet === "fruit") a.plenty += (fullness(sim, a, S) - a.plenty) * 0.08;
      let food;
      if (t.kind === K_BUSH) { t.fruit--; food = S.berryFood; eatSeeds(a, "bush", 1); }
      else { if (S.climbs && t.fruit > 0) t.fruit--; else t.fallen--; food = S.fruitFood; eatSeeds(a, "tree", 1); }
      a.hunger = Math.max(0, a.hunger - food * (a.weaned ? 1 : 0.5));
      if (S.fruitWater) a.thirst = Math.max(0, a.thirst - S.fruitWater * (t.kind === K_BUSH ? 0.5 : 1));
      a.eating = true;
      if (a.hunger <= 0.03 || foodAt(S, t) <= 0 || a.thirst > 0.85) think(sim, a, S); else a.t = S.flies ? 1.8 : 2.4;
      break;
    }
    case "tosleep": {
      const t = w.things[a.target];
      if (!t || !t.alive || a.t <= 0) { a.state = "sleep"; a.think = 3; break; }
      if (stepTo(sim, a, S, t.x, t.y + 0.05, S.walk)) { a.state = "sleep"; a.inTree = true; a.think = 3; }
      break;
    }
    case "perch": a.inTree = true; if (a.t <= 0) { a.state = "idle"; a.think = 0.2; } break;
    case "poop": if (a.t <= 0) { a.state = "idle"; think(sim, a, S); } break;
    case "follow": {
      const mom = sim.byId.get(a.mother);
      if (!mom || !mom.alive) { think(sim, a, S); break; }
      const d = Math.hypot(mom.x - a.x, mom.y - a.y);
      a.fast = d > 4;
      if (d > 1.1) stepTo(sim, a, S, mom.x, mom.y, d > 4 ? S.run : S.walk * 1.4);
      if (a.think <= 0) think(sim, a, S);
      break;
    }
    case "nurse": {
      const mom = sim.byId.get(a.mother);
      if (!mom || !mom.alive || Math.hypot(mom.x - a.x, mom.y - a.y) > 2.2 || a.t <= 0 || a.hunger <= 0.02) { a.state = "idle"; a.think = 0.3; break; }
      a.hunger = Math.max(0, a.hunger - 0.1 * DT); a.thirst = Math.max(0, a.thirst - 0.12 * DT);
      mom.hunger += 0.03 * DT;
      break;
    }
    case "tomate": {
      const f = sim.byId.get(a.target);
      if (!f || !receptive(f, a, S) || a.t <= 0) { a.mateCd = 0.05; a.state = "idle"; a.think = 0.5; break; }
      const d = Math.hypot(f.x - a.x, f.y - a.y);
      if (d < 1) {
        a.state = "mating"; a.t = 3; a.think = 9;
        f.state = "mating"; f.t = 3; f.think = 9; f.target = a.id; f.eating = false;
        f.preg = S.gest * rng.range(0.9, 1.1); a.mateCd = 0.5; f.mateCd = S.gest + 0.2;
        sim.count.matings++;
        logEvent(sim, "mate", a);
      } else stepTo(sim, a, S, f.x, f.y, S.walk * 1.4);
      break;
    }
    case "mating": if (a.t <= 0) { a.state = "idle"; a.think = 0.5; } break;
    case "stalk": {
      const isP = a.target === PLAYER_ID, o = isP ? sim.player : sim.byId.get(a.target);
      if (!o || !o.alive || a.t <= 0 || (isP ? !playerIsPrey(sim, a, S, 16) : o.inTree || o.air || w.wat[tileOf(o.x, o.y)] === 2)) { a.state = "idle"; a.think = 0.5; a.huntCd = 10; break; }
      const d = Math.hypot(o.x - a.x, o.y - a.y);
      if (d < S.charge || (o.state === "flee" && d < S.charge * 2)) { a.state = "chase"; a.stamina = S.stamina; break; }
      if (d > S.sense * 1.6) { a.huntCd = 15; a.state = "idle"; a.think = 1; a.plenty *= 0.9; break; }
      stepTo(sim, a, S, o.x, o.y, S.stalk);
      break;
    }
    case "chase": {
      const isP = a.target === PLAYER_ID, o = isP ? sim.player : sim.byId.get(a.target);
      if (!o || !o.alive || (isP ? !playerIsPrey(sim, a, S, 18) : o.inTree || o.air || w.wat[tileOf(o.x, o.y)] === 2)) { a.state = "idle"; a.think = 3; a.fast = false; a.huntCd = 30 + rng() * 30; break; }
      const d = Math.hypot(o.x - a.x, o.y - a.y);
      a.fast = true;
      if (d < 0.8) {
        if (isP) { a.state = "attack"; a.t = 12; break; }
        killAnimal(sim, o, a.sp); sim.count.hunts.kills++;
        a.plenty += (1 - a.plenty) * 0.4;
        a.fast = false; a.state = "tomeat"; a.tx = o.x; a.ty = o.y; a.t = 20; a.think = 20;
        a.target = sim.drops[sim.drops.length - 1].id;
        break;
      }
      a.stamina -= DT;
      if (a.stamina <= 0 || d > 14) { a.huntCd = 40 + rng() * 50; a.fast = false; a.state = "idle"; a.think = 5; a.plenty *= 0.8; if (isP) a.provoked = 0; break; }
      stepTo(sim, a, S, o.x, o.y, S.run);
      break;
    }
    case "attack": {
      const p = sim.player, d = Math.hypot(p.x - a.x, p.y - a.y);
      if (!p.alive || !playerIsPrey(sim, a, S, 10) || a.t <= 0 || a.hp < S.hp * 0.45) { a.state = "idle"; a.think = 1; a.huntCd = 30; break; }
      if (d > 1) stepTo(sim, a, S, p.x, p.y, S.aquatic ? S.walk * 2 : S.run * 0.75); else hitPlayer(sim, a, S);
      break;
    }
    case "chaseoff": {
      const o = sim.byId.get(a.target);
      if (!o || !o.alive || a.t <= 0) { a.state = "idle"; a.think = 1; a.fast = false; break; }
      a.fast = true; stepTo(sim, a, S, o.x, o.y, S.run * 0.8);
      break;
    }
    case "tomeat": {
      let c = null;
      for (const dr of sim.drops) if (dr.id === a.target) { c = dr; break; }
      if (!c || c.meat <= 0 || a.t <= 0) { a.state = "idle"; a.think = 0.5; break; }
      a.trek = true;
      const there = stepTo(sim, a, S, c.x, c.y, S.walk) || Math.hypot(c.x - a.x, c.y - a.y) < 0.7;
      a.trek = false;
      if (there) { a.state = "eatmeat"; a.t = 60; a.think = 60; }
      break;
    }
    case "eatmeat": {
      let c = null;
      for (const dr of sim.drops) if (dr.id === a.target) { c = dr; break; }
      if (!c || c.meat <= 0 || a.t <= 0) { a.state = "idle"; a.think = 0.5; break; }
      const bite = Math.min(c.meat, S.eatRate * DT);
      c.meat -= bite; a.hunger = Math.max(0, a.hunger - bite * S.meatFood);
      if (a.hunger <= 0.02) { a.state = S.aquatic ? "idle" : "sleep"; a.think = S.aquatic ? 1 : 40; }
      break;
    }
    case "tobask": if (stepTo(sim, a, S, a.tx, a.ty, S.swim) || a.t <= 0) { a.state = "sleep"; a.think = 4; } break;
    case "tolurk": if (stepTo(sim, a, S, a.tx, a.ty, S.swim) || a.t <= 0) { a.state = "lurk"; a.think = 8; } break;
    case "lurk": {
      if (a.huntCd <= 0 && a.hunger > S.eatAt && (sim.tick + a.id) % 3 === 0) {
        let prey = null, bd = S.sense;
        forNear(sim, a.x, a.y, S.sense, (o) => {
          if (!o.alive || o.inTree || o.air || S.prey.indexOf(o.sp) < 0) return;
          const d = Math.hypot(o.x - a.x, o.y - a.y);
          if (d < bd) { bd = d; prey = o; }
        });
        if (prey) { a.state = "lunge"; a.target = prey.id; a.t = 0.8; sim.count.hunts.tries++; break; }
        if (playerIsPrey(sim, a, S, 2.6)) { a.state = "lunge"; a.target = PLAYER_ID; a.t = 0.8; break; }
      }
      if (a.think <= 0) think(sim, a, S);
      break;
    }
    case "lunge": {
      const isP = a.target === PLAYER_ID, o = isP ? sim.player : sim.byId.get(a.target);
      if (!o || !o.alive || a.t <= 0) { a.huntCd = 25; a.state = "lurk"; a.think = 6; a.fast = false; break; }
      a.fast = true; a.trek = true;
      stepTo(sim, a, S, o.x, o.y, S.run);
      a.trek = false;
      if (Math.hypot(o.x - a.x, o.y - a.y) < 0.8) {
        a.fast = false;
        if (isP) { hitPlayer(sim, a, S); a.state = "attack"; a.t = 5; break; }
        if (rng() < S.lungeHit) {
          killAnimal(sim, o, a.sp); sim.count.hunts.kills++;
          a.state = "tomeat"; a.target = sim.drops[sim.drops.length - 1].id; a.tx = o.x; a.ty = o.y; a.t = 20; a.think = 20;
        } else { startFlee(sim, o, SPECIES[o.sp], a.x, a.y, true); a.huntCd = 25; a.state = "lurk"; a.think = 6; }
      }
      break;
    }
    default: a.state = "idle";
  }
}

// Words for what an animal is doing, for the player who taps on it.
export function describe(a) {
  const say = {
    perch: "Hiding in a tree", idle: a.note === "nowater" ? "Cannot reach water" : "Resting", sleep: a.sp === "crocodile" ? "Basking asleep" : "Sleeping",
    regroup: a.sp === "leopard" ? "Walking its territory" : "Rejoining its group", search: "Searching for food", prowl: "Prowling for prey",
    trek: "Moving to new water", flee: "Fleeing", todrink: "Walking to water", drink: "Drinking", graze: "Grazing",
    tofruit: "Going to fruit", eatfruit: "Eating fruit", tosleep: "Going to its sleeping tree", poop: "Dropping seeds",
    follow: "Following its mother", nurse: "Nursing", tomate: "Courting", mating: "Mating", stalk: "Stalking prey",
    chase: "Chasing", attack: "Attacking", chaseoff: "Driving off a rival", tomeat: "Going to a carcass", eatmeat: "Eating meat",
    tobask: "Going to bask", tolurk: "Swimming to an ambush", lurk: "Lying in ambush", lunge: "Striking",
  };
  return say[a.state] || a.state;
}

// Icon shown above an animal so its action can be read at a glance.
export function iconOf(a) {
  switch (a.state) {
    case "sleep": return "sleep";
    case "drink": return "drink";
    case "graze": case "eatfruit": case "eatmeat": case "nurse": return "eat";
    case "flee": return "flee";
    case "mating": case "tomate": return "mate";
    case "stalk": case "chase": case "attack": case "lunge": case "chaseoff": return "hunt";
    case "poop": return "poop";
    case "search": case "prowl": return "search";
    default: return "";
  }
}

export function findHome(sim, sp, from) {
  const S = SPECIES[sp], w = sim.world, rng = sim.rng;
  let best = null, bs = -1e9;
  for (let k = 0; k < 60; k++) {
    const x = rng.range(4, W - 4), y = rng.range(4, H - 4), i = tileOf(x, y);
    if (!walkable(w, i) || w.terrain[i] !== T_SOIL) continue;
    if (S.homeNearWater && w.wdist[i] > 3) continue;
    if (w.wdist[i] > 40) continue;
    const c = ((y / CH) | 0) * CW + ((x / CH) | 0);
    let s = S.diet === "grass" ? w.chunkGrass[c] / 30 : S.diet === "fruit" ? w.chunkFruit[c] / 6 : sim.chunkPrey[c] / 3;
    if (s > 1.5) s = 1.5;
    let near = 1e9;
    for (const g of sim.groups.values()) {
      if (g.sp !== sp || g.n === 0) continue;
      const p = S.solitary ? g.home : { x: g.cx, y: g.cy };
      near = Math.min(near, Math.hypot(p.x - x, p.y - y));
    }
    s += Math.min(near, S.solitary ? 40 : 30) / 14;
    if (from) s -= Math.hypot(from.x - x, from.y - y) / 45;
    if (s > bs) { bs = s; best = { x, y }; }
  }
  return best;
}

// Once in a while: count groups, split the ones that grew too big, let the grown young of loners leave.
function tendGroups(sim) {
  const rng = sim.rng;
  for (const g of sim.groups.values()) { g.n = 0; g.sx = 0; g.sy = 0; g.adults = 0; }
  for (const a of sim.animals) {
    if (!a.alive) continue;
    let g = sim.groups.get(a.group);
    if (!g) { g = newGroup(sim, a.sp, a.x, a.y); a.group = g.id; g.sx = 0; g.sy = 0; g.adults = 0; }
    g.n++; g.sx += a.x; g.sy += a.y; if (a.weaned) g.adults++;
  }
  sim.chunkGroups.fill(0);
  for (const g of [...sim.groups.values()]) {
    if (g.n === 0) { sim.groups.delete(g.id); continue; }
    g.cx = g.sx / g.n; g.cy = g.sy / g.n;
    if (g.goal) { g.goalT -= 1; if (g.goalT <= 0 || Math.hypot(g.cx - g.goal.x, g.cy - g.goal.y) < 3.5) g.goal = null; }
    sim.chunkGroups[((g.cy / CH) | 0) * CW + ((g.cx / CH) | 0)]++;
  }
  if (sim.tick % 600 !== 0) return;
  for (const g of [...sim.groups.values()]) {
    const S = SPECIES[g.sp];
    if (S.solitary) {
      const members = sim.animals.filter((a) => a.alive && a.group === g.id);
      let owner = members.find((a) => a.id === g.owner);
      if (!owner) { owner = members.reduce((m, a) => (a.age > m.age ? a : m), members[0]); g.owner = owner.id; }
      for (const a of members) {
        if (a === owner || a.age < S.mature) continue;
        const home = S.aquatic ? null : findHome(sim, g.sp, a);
        const ng = newGroup(sim, g.sp, home ? home.x : a.x, home ? home.y : a.y);
        ng.owner = a.id; ng.lake = g.lake; a.group = ng.id; ng.n = 1;
      }
    } else if (g.adults > S.maxGroup) {
      const home = findHome(sim, g.sp, { x: g.cx, y: g.cy });
      if (!home) continue;
      const ng = newGroup(sim, g.sp, g.cx, g.cy);
      ng.goal = home; ng.goalT = 240;
      const adults = sim.animals.filter((a) => a.alive && a.group === g.id && a.weaned);
      const moving = new Set();
      for (const a of adults) if (rng() < 0.5) moving.add(a.id);
      for (const a of sim.animals) if (a.alive && a.group === g.id && (moving.has(a.id) || (!a.weaned && moving.has(a.mother)))) a.group = ng.id;
    } else if (g.adults <= 2) {
      // The last one or two of a group look for company of their own kind.
      let best = null, bd = 90;
      for (const o of sim.groups.values()) {
        if (o === g || o.sp !== g.sp || o.n === 0 || o.adults + g.adults > S.maxGroup) continue;
        const d = Math.hypot(o.cx - g.cx, o.cy - g.cy);
        if (d < bd) { bd = d; best = o; }
      }
      if (best) { for (const a of sim.animals) if (a.alive && a.group === g.id) a.group = best.id; best.adults += g.adults; g.adults = 9; }
    }
  }
}

export function stepAnimals(sim) {
  const list = sim.animals;
  if (sim.tick % 2 === 0) {
    const grid = sim.agrid;
    for (let c = 0; c < CHN; c++) grid[c].length = 0;
    sim.chunkPrey.fill(0);
    for (let k = 0; k < list.length; k++) {
      const a = list[k], c = ((a.y / CH) | 0) * CW + ((a.x / CH) | 0);
      grid[c].push(a);
      if (a.sp === "deer" || a.sp === "capybara" || a.sp === "monkey") sim.chunkPrey[c]++;
    }
  }
  if (sim.tick % 10 === 0) tendGroups(sim);
  const n = list.length;
  for (let k = 0; k < n; k++) { const a = list[k]; if (a.alive) tickAnimal(sim, a); }
  let dead = false;
  for (let k = 0; k < list.length; k++) if (!list[k].alive) { dead = true; break; }
  if (dead) {
    let j = 0;
    for (let k = 0; k < list.length; k++) { const a = list[k]; if (a.alive) list[j++] = a; else sim.byId.delete(a.id); }
    list.length = j;
  }
}
