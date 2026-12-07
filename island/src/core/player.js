// The player: a wild human with the same needs as every other creature, and hands that change the island.
import { W, H, DAY, DT, PLAYER, RECIPES, SPECIES, K_TREE, K_BUSH, K_BOULDER, K_STONE, T_SOIL, T_SAND, GRASS, PLANT } from "./config.js";
import { walkable, walkableXY, tileOf, inMap, removeThing, ignite, isMature } from "./world.js";
import { dropSeed } from "./plants.js";
import { hurtAnimal, forNear } from "./animals.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ITEMS = ["stick", "stone", "fiber", "wood", "fruit", "berry", "meat", "cooked", "seed", "axe", "spear", "torch", "campfire", "shelter", "fence"];
export const ITEM_NAMES = {
  stick: "Stick", stone: "Stone", fiber: "Fiber", wood: "Wood", fruit: "Fruit", berry: "Berries", meat: "Raw meat", cooked: "Cooked meat",
  seed: "Seed", axe: "Stone axe", spear: "Spear", torch: "Torch", campfire: "Campfire", shelter: "Shelter", fence: "Fence",
};

export function makePlayer(sim, x, y) {
  const inv = {}; for (const k of ITEMS) inv[k] = 0;
  return {
    x, y, px: x, py: y, dir: 1, fx: 0, fy: 1, mx: 0, my: 0, moving: false,
    hp: PLAYER.hp, hunger: 0.25, thirst: 0.25, energy: 1,
    alive: true, hidden: false, sleeping: false, sleepUntil: 0, tool: null, inv,
    busy: null, cd: 0, swing: 0, home: null, start: { x, y }, deaths: 0, respawn: 0, lastHurt: "",
    hurtFlash: 0, msg: "", msgT: 0,
  };
}

function say(sim, text) { const p = sim.player; p.msg = text; p.msgT = 2.6; }
function mark(sim, key, n = 1) { const d = sim.today; d[key] = (d[key] || 0) + n; }

function frontTile(sim) {
  const p = sim.player;
  const x = Math.floor(p.x + p.fx * 0.9), y = Math.floor(p.y + p.fy * 0.9);
  return inMap(x, y) ? y * W + x : tileOf(p.x, p.y);
}

function structAt(sim, i) { for (const s of sim.structs) if (s.i === i) return s; return null; }

// What the action button would do right now.
export function findTarget(sim) {
  const p = sim.player, w = sim.world;
  if (!p.alive || p.sleeping) return null;
  for (const d of sim.drops) {
    if (d.kind === "carcass" && d.meat > 0.2 && Math.hypot(d.x - p.x, d.y - p.y) < 1.3) return { type: "butcher", label: "Take meat", ref: d, x: d.x, y: d.y };
  }
  // An animal in reach, when armed or when it is on top of us.
  let prey = null, pd = p.tool === "spear" ? 2.1 : 1.4;
  forNear(sim, p.x, p.y, 3, (a) => {
    if (!a.alive || a.air) return;
    const d = Math.hypot(a.x - p.x, a.y - p.y);
    if (d < pd && (p.tool === "spear" || p.tool === "axe" || a.state === "attack" || a.state === "chase")) { pd = d; prey = a; }
  });
  if (prey) return { type: "attack", label: "Attack", ref: prey, x: prey.x, y: prey.y };
  const here = tileOf(p.x, p.y), front = frontTile(sim);
  const cand = [front, here];
  for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (p.x | 0) + ax, y = (p.y | 0) + ay; if (inMap(x, y)) cand.push(y * W + x); }
  for (const i of cand) {
    const s = structAt(sim, i);
    if (!s) continue;
    if (s.kind === "campfire") {
      if (p.inv.meat > 0 && s.fuel > 0) return { type: "cook", label: "Cook meat", ref: s, x: s.x, y: s.y };
      if (p.inv.stick > 0 || p.inv.wood > 0) return { type: "fuel", label: s.fuel > 0 ? "Add fuel" : "Relight", ref: s, x: s.x, y: s.y };
    }
    if (s.kind === "shelter") return { type: "sleep", label: "Sleep", ref: s, x: s.x, y: s.y };
    if (s.kind === "fence" && i === front) return { type: "unfence", label: "Remove fence", ref: s, x: s.x, y: s.y };
  }
  for (const i of cand) {
    const id = w.thingAt[i]; if (id < 0) continue;
    const t = w.things[id];
    if (t.kind === K_TREE) {
      if (p.tool === "axe") return { type: "chop", label: "Chop tree", ref: t, x: t.x, y: t.y };
      if (isMature(t) && t.fruit + t.fallen > 0) return { type: "pick", label: "Pick fruit", ref: t, x: t.x, y: t.y };
    } else if (t.kind === K_BUSH) {
      if (p.tool === "axe") return { type: "chop", label: "Cut bush", ref: t, x: t.x, y: t.y };
      if (isMature(t) && t.fruit > 0) return { type: "pick", label: "Pick berries", ref: t, x: t.x, y: t.y };
      if (t.sticks >= 1) return { type: "sticks", label: "Break sticks", ref: t, x: t.x, y: t.y };
    } else if (t.kind === K_BOULDER) {
      if (p.tool === "axe") return { type: "mine", label: "Break rock", ref: t, x: t.x, y: t.y };
    } else if (t.kind === K_STONE) return { type: "stone", label: "Pick up stone", ref: t, x: t.x, y: t.y };
  }
  if (p.tool === "torch") return { type: "ignite", label: "Set fire", i: front, x: (front % W) + 0.5, y: ((front / W) | 0) + 0.5 };
  if (w.wdist[here] === 0 && p.thirst > 0.03) return { type: "drink", label: "Drink", x: p.x, y: p.y };
  for (const i of [front, here]) {
    if (w.grass[i] > 0.45 && w.wat[i] === 0) return { type: "grass", label: "Cut grass", i, x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5 };
  }
  for (const i of cand) {
    const id = w.thingAt[i]; if (id < 0) continue;
    const t = w.things[id];
    if (t.kind === K_TREE || t.kind === K_BOULDER) return { type: "none", label: "Needs an axe", ref: t, x: t.x, y: t.y };
  }
  return null;
}

const TIME = { pick: 0.45, sticks: 0.9, chop: 0.6, mine: 0.7, stone: 0.3, grass: 0.6, drink: 1.0, butcher: 0.9, cook: 1.4, fuel: 0.4, ignite: 0.5, unfence: 0.6 };

// Start the action the button shows. Timed actions finish in stepPlayer.
export function act(sim) {
  const p = sim.player;
  if (!p.alive || p.sleeping || p.busy) return false;
  const t = findTarget(sim);
  if (!t || t.type === "none") return false;
  if (t.type === "attack") return attack(sim, t.ref);
  if (t.type === "sleep") return sleep(sim);
  if (t.x !== undefined && Math.abs(t.x - p.x) > 0.2) p.dir = t.x < p.x ? -1 : 1;
  p.busy = { type: t.type, t: TIME[t.type], total: TIME[t.type], ref: t.ref, i: t.i, label: t.label };
  return true;
}

function attack(sim, a) {
  const p = sim.player;
  if (p.cd > 0) return false;
  p.cd = 0.55; p.swing = 0.25;
  if (Math.abs(a.x - p.x) > 0.1) p.dir = a.x < p.x ? -1 : 1;
  const dmg = p.tool === "spear" ? 22 : p.tool === "axe" ? 13 : 5;
  const sp = a.sp;
  hurtAnimal(sim, a, dmg, "player");
  if (!a.alive) { mark(sim, "kill_" + sp); say(sim, "You killed a " + SPECIES[sp].name.toLowerCase()); }
  return true;
}

// Tap on an animal with the spear in hand: throw it.
export function throwSpear(sim, x, y) {
  const p = sim.player;
  if (!p.alive || p.sleeping || p.tool !== "spear" || p.inv.spear < 1 || p.cd > 0) return false;
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1;
  if (d > 8) { say(sim, "Too far to throw"); return false; }
  p.inv.spear--; if (p.inv.spear < 1) p.tool = null;
  p.cd = 0.6; p.swing = 0.25; p.dir = dx < 0 ? -1 : 1; p.busy = null;
  sim.shots.push({ x: p.x, y: p.y, vx: (dx / d) * 15, vy: (dy / d) * 15, left: Math.min(8, d + 1.5) });
  return true;
}

function finish(sim, b) {
  const p = sim.player, w = sim.world, inv = p.inv, t = b.ref;
  switch (b.type) {
    case "pick":
      if (!t.alive || t.fruit + t.fallen <= 0) break;
      if (t.fallen > 0) t.fallen--; else t.fruit--;
      if (t.kind === K_TREE) { inv.fruit++; mark(sim, "fruitTaken"); } else { inv.berry++; mark(sim, "berriesTaken"); }
      break;
    case "sticks":
      if (!t.alive || t.sticks < 1) break;
      t.sticks -= 1; inv.stick++;
      break;
    case "chop":
      if (!t.alive) break;
      p.swing = 0.25;
      if (--t.hits > 0) break;
      if (t.kind === K_TREE) {
        const big = isMature(t);
        inv.wood += big ? PLANT.tree.wood : 0; inv.stick += big ? 2 : 1; inv.fruit += t.fruit + t.fallen;
        mark(sim, "treesCut"); sim.count.plantDeaths.cut++;
        say(sim, big ? "Tree down. Its fruit is gone with it" : "Sapling cut");
      } else { inv.stick += 2; inv.fiber += 1; inv.berry += t.fruit; mark(sim, "bushesCut"); sim.count.plantDeaths.cut++; }
      removeThing(w, t);
      break;
    case "mine":
      if (!t.alive) break;
      p.swing = 0.25; inv.stone++;
      if (--t.hits <= 0) removeThing(w, t);
      break;
    case "stone": if (t.alive) { inv.stone++; removeThing(w, t); } break;
    case "grass":
      if (w.grass[b.i] > 0.3) { w.grass[b.i] = Math.max(GRASS.floor, w.grass[b.i] - 0.6); inv.fiber++; mark(sim, "grassCut"); }
      break;
    case "drink": p.thirst = Math.max(0, p.thirst - 0.34); break;
    case "butcher": {
      if (t.meat <= 0) break;
      const n = Math.min(2, Math.ceil(t.meat)); t.meat -= n; inv.meat += n;
      if (t.meat <= 0.2) t.ttl = 0;
      break;
    }
    case "cook": if (inv.meat > 0 && t.fuel > 0) { inv.meat--; inv.cooked++; } break;
    case "fuel":
      if (inv.stick > 0) { inv.stick--; t.fuel = Math.min(2, t.fuel + 0.35); } else if (inv.wood > 0) { inv.wood--; t.fuel = Math.min(2, t.fuel + 0.8); }
      sim.heatDirty = true;
      break;
    case "ignite":
      if (inv.torch < 1) break;
      if (ignite(w, b.i, true)) { inv.torch--; if (inv.torch < 1) p.tool = null; mark(sim, "firesSet"); say(sim, "Fire. Dry ground will carry it"); }
      else say(sim, "It will not burn");
      break;
    case "unfence": {
      const k = sim.structs.indexOf(t);
      if (k >= 0) { sim.structs.splice(k, 1); w.wall[t.i] = 0; w.waterDirty = true; inv.fence++; }
      break;
    }
  }
}

export function craft(sim, key) {
  const p = sim.player, r = RECIPES[key];
  if (!r || !p.alive || p.sleeping) return false;
  for (const k in r.needs) if (p.inv[k] < r.needs[k]) { say(sim, "Not enough " + ITEM_NAMES[k].toLowerCase()); return false; }
  for (const k in r.needs) p.inv[k] -= r.needs[k];
  p.inv[key]++;
  if (r.makes === "tool" && !p.tool) p.tool = key;
  say(sim, "Made: " + r.name);
  return true;
}

export function canCraft(sim, key) {
  const r = RECIPES[key], inv = sim.player.inv;
  for (const k in r.needs) if (inv[k] < r.needs[k]) return false;
  return true;
}

// Use an item from the bag: eat it, hold it, place it, or plant it.
export function useItem(sim, key) {
  const p = sim.player, inv = p.inv, w = sim.world;
  if (!p.alive || p.sleeping || inv[key] < 1) return false;
  const food = PLAYER.food[key];
  if (food) {
    inv[key]--; p.hunger = Math.max(0, p.hunger - food[0]); p.thirst = Math.max(0, p.thirst - food[1]);
    if (key === "fruit" && sim.rng() < 0.6) { inv.seed++; say(sim, "You kept the seed"); }
    if (key === "meat" && sim.rng() < 0.25) { p.hp -= 8; say(sim, "Raw meat made you sick"); }
    return true;
  }
  if (key === "axe" || key === "spear" || key === "torch") { p.tool = p.tool === key ? null : key; return true; }
  const i = frontTile(sim);
  if (key === "seed") {
    if (w.terrain[i] !== T_SOIL || w.wat[i] || w.thingAt[i] >= 0 || structAt(sim, i)) { say(sim, "A seed needs open soil"); return false; }
    if (w.moist[i] < PLANT.tree.sproutAt) { say(sim, "Too dry here for a tree"); return false; }
    const t = dropSeed(sim, "tree", i, "player");
    if (!t) { say(sim, "Too crowded: trees need light"); return false; }
    inv.seed--; mark(sim, "planted"); say(sim, "Planted. It fruits in about 3 days if it has water");
    return true;
  }
  if (key === "campfire" || key === "shelter" || key === "fence") {
    if (!walkable(w, i) || w.wat[i] || w.thingAt[i] >= 0 || structAt(sim, i) || i === tileOf(p.x, p.y) || (w.terrain[i] !== T_SOIL && w.terrain[i] !== T_SAND)) { say(sim, "No room to build there"); return false; }
    inv[key]--;
    const s = { kind: key, i, x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5, fuel: key === "campfire" ? 1 : 0 };
    sim.structs.push(s);
    if (key === "fence") { w.wall[i] = 1; w.waterDirty = true; mark(sim, "fences"); }
    if (key === "campfire") { sim.heatDirty = true; w.grass[i] = 0; }
    if (key === "shelter") { p.home = { x: p.x, y: p.y }; say(sim, "Shelter built. You will wake here"); }
    return true;
  }
  return false;
}

export function sleep(sim) {
  const p = sim.player;
  if (!p.alive || p.sleeping) return false;
  if (p.hunger > 0.9 || p.thirst > 0.9) { say(sim, "Too hungry or thirsty to sleep"); return false; }
  p.sleeping = true; p.busy = null; p.mx = 0; p.my = 0;
  p.hidden = sim.structs.some((s) => s.kind === "shelter" && Math.hypot(s.x - p.x, s.y - p.y) < 1.8);
  // Sleep until the next morning.
  const dayStart = Math.floor(sim.time / DAY) * DAY, six = dayStart + (6 / 24) * DAY;
  p.sleepUntil = sim.time < six - 5 ? six : six + DAY;
  return true;
}

export function wake(sim, why) {
  const p = sim.player;
  if (!p.sleeping) return;
  p.sleeping = false; p.hidden = false;
  if (why) say(sim, why);
}

export function hurtPlayer(sim, dmg, by) {
  const p = sim.player;
  if (!p.alive) return;
  if (p.sleeping) wake(sim, "Something attacks you");
  p.hp -= dmg; p.lastHurt = by; p.hurtFlash = 0.3; p.busy = null;
  if (p.hp <= 0) {
    p.alive = false; p.hp = 0; p.deaths++; p.respawn = 4; p.busy = null; p.sleeping = false;
    const names = { hunger: "hunger", thirst: "thirst", fire: "fire", leopard: "a leopard", crocodile: "a crocodile" };
    p.diedOf = names[by] || by;
    sim.events.push({ day: sim.day, hour: sim.hour, kind: "playerDeath", sp: "player", x: p.x, y: p.y, extra: by });
    mark(sim, "deaths");
  }
}

export function stepPlayer(sim) {
  const p = sim.player, w = sim.world, dd = DT / DAY;
  p.px = p.x; p.py = p.y;
  if (p.msgT > 0) p.msgT -= DT / Math.max(1, sim.speed);
  if (p.hurtFlash > 0) p.hurtFlash -= DT;
  if (!p.alive) {
    p.respawn -= DT;
    if (p.respawn <= 0) {
      const at = p.home || p.start;
      p.x = at.x; p.y = at.y; p.px = p.x; p.py = p.y; p.alive = true; p.hp = 70; p.hunger = 0.4; p.thirst = 0.4; p.energy = 0.8; p.hidden = false;
    }
    return;
  }
  const slow = p.sleeping ? 0.5 : 1;
  p.hunger = Math.min(1, p.hunger + PLAYER.hungerPerDay * dd * slow);
  p.thirst = Math.min(1, p.thirst + PLAYER.thirstPerDay * dd * slow);
  p.energy = p.sleeping ? Math.min(1, p.energy + PLAYER.sleepGain * dd) : Math.max(0, p.energy - PLAYER.awakeDrain * dd);
  const i = tileOf(p.x, p.y);
  if (p.hunger >= 1) hurtPlayer(sim, (PLAYER.hp * dd) / PLAYER.starveDays, "hunger");
  if (p.thirst >= 1) hurtPlayer(sim, (PLAYER.hp * dd) / 0.6, "thirst");
  if (w.fire[i] > 0) hurtPlayer(sim, 22 * DT, "fire");
  if (!p.alive) return;
  if (p.hunger < 0.7 && p.thirst < 0.7 && p.hp < PLAYER.hp) p.hp = Math.min(PLAYER.hp, p.hp + PLAYER.hp * dd * (p.sleeping ? 1.2 : 0.5));
  if (p.cd > 0) p.cd -= DT;
  if (p.swing > 0) p.swing -= DT;
  if (p.sleeping) {
    if (sim.time >= p.sleepUntil) wake(sim, "Morning");
    else if (p.hunger > 0.92) wake(sim, "Hunger wakes you");
    else if (p.thirst > 0.92) wake(sim, "Thirst wakes you");
    return;
  }
  const m = Math.hypot(p.mx, p.my);
  p.moving = m > 0.15;
  if (p.moving) {
    p.busy = null;
    p.fx = p.mx / m; p.fy = p.my / m;
    if (Math.abs(p.fx) > 0.2) p.dir = p.fx < 0 ? -1 : 1;
    const sp = PLAYER.speed * DT * Math.min(1, m) * (p.energy < 0.08 ? 0.65 : 1) * (w.wat[i] === 1 ? 0.75 : 1);
    const nx = p.x + p.fx * sp, ny = p.y + p.fy * sp;
    if (walkableXY(w, nx, p.y)) p.x = nx;
    if (walkableXY(w, p.x, ny)) p.y = ny;
    p.x = clamp(p.x, 1, W - 1); p.y = clamp(p.y, 1, H - 1);
    for (let k = sim.drops.length - 1; k >= 0; k--) {
      const d = sim.drops[k];
      if (d.kind === "spear" && Math.hypot(d.x - p.x, d.y - p.y) < 0.9) { p.inv.spear++; if (!p.tool) p.tool = "spear"; sim.drops.splice(k, 1); }
    }
  } else if (p.busy) {
    p.busy.t -= DT;
    if (p.busy.t <= 0) { const b = p.busy; p.busy = null; finish(sim, b); if (p.auto) act(sim); }
  }
}

export function stepShots(sim) {
  for (let k = sim.shots.length - 1; k >= 0; k--) {
    const s = sim.shots[k];
    s.x += s.vx * DT; s.y += s.vy * DT; s.left -= 15 * DT;
    let hit = null;
    forNear(sim, s.x, s.y, 2, (a) => { if (a.alive && !hit && Math.hypot(a.x - s.x, a.y - s.y) < 0.75) hit = a; });
    if (hit) {
      const sp = hit.sp;
      hurtAnimal(sim, hit, 34, "player");
      if (!hit.alive) { mark(sim, "kill_" + sp); say(sim, "You killed a " + SPECIES[sp].name.toLowerCase()); }
    }
    if (hit || s.left <= 0 || !inMap(s.x, s.y)) {
      sim.drops.push({ id: sim.nextId++, kind: "spear", x: clamp(s.x, 1, W - 1), y: clamp(s.y, 1, H - 1), ttl: 1e9 });
      sim.shots.splice(k, 1);
    }
  }
}
