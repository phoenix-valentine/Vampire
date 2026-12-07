// Checks that must pass before anything is shown.  node tools/check.mjs
//   1. Same seed, same history. 2. Nothing spawns. 3. The player's whole loop works: gather, make all six things, build, eat, drink,
//   sleep, burn, hunt, die and wake again. 4. The built page starts in a phone-sized browser with no errors and draws the island.
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createSim, step, fingerprint } from "../src/core/sim.js";
import { W, H, DAY, TICKS_PER_DAY, SPECIES_KEYS, RECIPES, K_TREE, K_BUSH, K_STONE, K_BOULDER, T_SOIL } from "../src/core/config.js";
import { act, findTarget, craft, useItem, sleep } from "../src/core/player.js";
import { isMature, walkable } from "../src/core/world.js";
import { build } from "./build.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failed = 0;
const ok = (name, pass, detail = "") => { console.log((pass ? "PASS  " : "FAIL  ") + name + (detail ? "  (" + detail + ")" : "")); if (!pass) failed++; };
const run = (sim, n) => { for (let k = 0; k < n; k++) step(sim); };

// 1. Determinism
{
  const a = createSim(7, { noPlayer: true }), b = createSim(7, { noPlayer: true }), c = createSim(8, { noPlayer: true });
  run(a, 3000); run(b, 3000); run(c, 3000);
  ok("same seed gives the same island after 3000 steps", fingerprint(a) === fingerprint(b), String(fingerprint(a)));
  ok("another seed gives another island", fingerprint(a) !== fingerprint(c));
}

// 2. Nothing spawns
{
  const sim = createSim(3, { noPlayer: true }), w = sim.world;
  const a0 = sim.animals.length, p0 = w.thingCount[K_TREE] + w.thingCount[K_BUSH];
  run(sim, TICKS_PER_DAY * 4);
  const t = sim.total, c = sim.count;
  let births = 0, deaths = 0, plantDeaths = 0;
  for (const k of SPECIES_KEYS) { births += t.births[k] + c.births[k]; for (const cs in t.deaths[k]) deaths += t.deaths[k][cs]; for (const cs in c.deaths[k]) deaths += c.deaths[k][cs]; }
  for (const k in t.plantDeaths) plantDeaths += t.plantDeaths[k] + c.plantDeaths[k];
  const seeded = t.seeded.tree + t.seeded.bush + c.seeded.tree + c.seeded.bush;
  ok("4 days: animals alive = founders + births - deaths", sim.animals.length === a0 + births - deaths, `${a0} + ${births} - ${deaths} = ${sim.animals.length}`);
  ok("4 days: every animal is a founder or has a mother", sim.animals.every((a) => a.founder || a.mother >= 0));
  ok("4 days: plants standing = first stand + sprouted seeds - deaths", w.thingCount[K_TREE] + w.thingCount[K_BUSH] === p0 + seeded - plantDeaths, `${p0} + ${seeded} - ${plantDeaths}`);
  ok("4 days: births happened and seeds sprouted", births > 0 && seeded > 0, `${births} births, ${seeded} sprouts`);
}

// 3. The player's loop, driven through the same functions the buttons call
{
  const sim = createSim(1), w = sim.world, p = sim.player;
  const keep = () => { p.hunger = 0.3; p.thirst = 0.3; p.energy = 1; p.hp = 100; };
  // Stand on a free tile next to tile i, facing it.
  const goTo = (i) => {
    const x = i % W, y = (i / W) | 0;
    for (const [ax, ay] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const j = (y + ay) * W + x + ax;
      if (walkable(w, j) && w.thingAt[j] < 0 && !w.wat[j]) { p.x = x + ax + 0.5; p.y = y + ay + 0.5; p.fx = -ax; p.fy = -ay; p.mx = 0; p.my = 0; return true; }
    }
    return false;
  };
  const doAct = (want) => { const t = findTarget(sim); if (!t || (want && t.type !== want)) return false; if (!act(sim)) return false; let n = 0; while (p.busy && n++ < 100) step(sim); return true; };
  const things = (f) => w.things.filter((t) => t && t.alive && f(t)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  const gather = (list, type, key, need) => { for (const t of list) { if (p.inv[key] >= need) break; if (!goTo(t.i)) continue; let n = 0; while (p.inv[key] < need && n++ < 8 && doAct(type)); } return p.inv[key] >= need; };

  ok("sticks from bushes", gather(things((t) => t.kind === K_BUSH && t.sticks >= 1 && !(isMature(t) && t.fruit > 0)), "sticks", "stick", 12), "sticks " + p.inv.stick);
  ok("loose stones", gather(things((t) => t.kind === K_STONE), "stone", "stone", 5), "stones " + p.inv.stone);
  // Fiber: cut tall grass on open tiles.
  { let got = 0; for (let i = 0; i < W * H && p.inv.fiber < 9; i++) { if (w.grass[i] > 0.6 && w.terrain[i] === T_SOIL && !w.wat[i] && w.thingAt[i] < 0 && Math.hypot((i % W) - p.x, ((i / W) | 0) - p.y) < 40) { p.x = (i % W) + 0.5; p.y = ((i / W) | 0) + 0.5; p.fx = 0; p.fy = 0; if (findTarget(sim) && findTarget(sim).type === "grass" && doAct("grass")) got++; } }
    ok("fiber from tall grass", p.inv.fiber >= 9, "fiber " + p.inv.fiber); }
  ok("make a stone axe", craft(sim, "axe") && p.tool === "axe" && p.inv.axe === 1);
  { const before = w.thingCount[K_TREE]; const trees = things((t) => t.kind === K_TREE && isMature(t)); let cut = 0;
    for (const t of trees) { if (p.inv.wood >= 10) break; if (!goTo(t.i)) continue; let n = 0; while (t.alive && n++ < 8) doAct("chop"); if (!t.alive) cut++; }
    ok("chop grown trees for wood", p.inv.wood >= 10 && w.thingCount[K_TREE] === before - cut && sim.today.treesCut === cut, `wood ${p.inv.wood}, ${cut} trees fell, journal counts ${sim.today.treesCut}`); }
  { const b = things((t) => t.kind === K_BOULDER)[0]; const s0 = p.inv.stone; if (b && goTo(b.i)) doAct("mine"); ok("break stone off a boulder with the axe", !!b && p.inv.stone === s0 + 1); }
  for (const k of ["spear", "torch", "campfire", "shelter", "fence"]) ok("make " + RECIPES[k].name.toLowerCase(), craft(sim, k) && p.inv[k] >= 1, Object.entries(RECIPES[k].needs).map(([i, n]) => n + " " + i).join(", "));
  // Build on open sand or soil.
  const open = () => { for (let r = 2; r < 60; r++) for (let k = 0; k < 60; k++) { const x = (p.x + (sim.rng() - 0.5) * 2 * r) | 0, y = (p.y + (sim.rng() - 0.5) * 2 * r) | 0, i = y * W + x; if (x > 2 && y > 2 && x < W - 2 && y < H - 3 && walkable(w, i) && walkable(w, i + W) && !w.wat[i] && !w.wat[i + W] && w.thingAt[i] < 0 && w.thingAt[i + W] < 0 && w.terrain[i] === T_SOIL && !sim.structs.some((s) => s.i === i || s.i === i + W)) return i; } return -1; };
  const place = (k) => { const i = open(); p.x = (i % W) + 0.5; p.y = ((i / W) | 0) + 1.5; p.fx = 0; p.fy = -1; const n = sim.structs.length; return useItem(sim, k) && sim.structs.length === n + 1 && sim.structs[n].kind === k; };
  ok("place the campfire", place("campfire") && sim.structs.some((s) => s.kind === "campfire" && s.fuel > 0));
  step(sim);
  const fire = sim.structs.find((s) => s.kind === "campfire");
  ok("campfire keeps animals away (heat field set)", w.heat[fire.i] === 1);
  ok("place the fence, and it blocks the tile", place("fence") && w.wall[sim.structs[sim.structs.length - 1].i] === 1);
  ok("place the shelter, and it becomes home", place("shelter") && !!p.home);
  // Eat and drink.
  { const t = things((t) => t.kind === K_TREE && isMature(t) && t.fruit + t.fallen > 0)[0]; p.tool = null; goTo(t.i); const f0 = p.inv.fruit; doAct("pick"); p.hunger = 0.6; const got = p.inv.fruit > f0; useItem(sim, "fruit");
    ok("pick fruit and eat it", got && p.hunger < 0.6, "hunger 0.60 to " + p.hunger.toFixed(2)); }
  { let i = -1; for (let k = 0; k < W * H; k++) if (w.wdist[k] === 0 && walkable(w, k) && !w.wat[k] && w.thingAt[k] < 0) { i = k; break; } p.x = (i % W) + 0.5; p.y = ((i / W) | 0) + 0.5; p.thirst = 0.7; p.fx = 0; p.fy = 0;
    const t = findTarget(sim); ok("drink at the water's edge", !!t && t.type === "drink" && doAct("drink") && p.thirst < 0.7, "thirst 0.70 to " + p.thirst.toFixed(2)); }
  // Hunt with the spear, take the meat, cook it.
  { p.tool = "spear"; const prey = sim.animals.filter((a) => a.sp === "capybara" && a.alive && a.weaned).sort((a, b) => a.hp - b.hp)[0]; const pop0 = sim.pop.capybara; let n = 0;
    while (prey.alive && n++ < 40) { p.x = prey.x + 0.6; p.y = prey.y; p.cd = 0; const t = findTarget(sim); if (t && t.type === "attack") act(sim); step(sim); }
    // (An infant standing beside its mother can take a thrust first, so the count may be more than one.)
    ok("kill a capybara with the spear, and the journal counts every kill", !prey.alive && sim.today.kill_capybara >= 1 && sim.pop.capybara === pop0 - sim.today.kill_capybara, `${n} steps, alive ${prey.alive}, capybaras ${pop0} to ${sim.pop.capybara}, journal ${sim.today.kill_capybara}`);
    const c = sim.drops.find((d) => d.kind === "carcass" && d.sp === "capybara" && d.cause === "player"); p.x = c.x; p.y = c.y; p.tool = null;
    ok("take meat from the carcass", doAct("butcher") && p.inv.meat > 0, "meat " + p.inv.meat);
    p.x = fire.x; p.y = fire.y + 1; p.fx = 0; p.fy = -1;
    ok("cook the meat on the campfire", doAct("cook") && p.inv.cooked === 1); }
  // Sleep skips to the morning while the island keeps running.
  { keep(); const sh = sim.structs.find((s) => s.kind === "shelter"); p.x = sh.x; p.y = sh.y + 1; const t0 = sim.time, tick0 = sim.tick; const went = sleep(sim); let n = 0;
    while (p.sleeping && n++ < TICKS_PER_DAY * 2) { step(sim); if (n % 50 === 0) { p.hunger = Math.min(p.hunger, 0.5); p.thirst = Math.min(p.thirst, 0.5); } }
    ok("sleep in the shelter until morning, hidden from hunters, world still stepping", went && !p.sleeping && Math.abs(sim.hour - 6) < 0.2 && sim.tick > tick0 + 1000, `woke at ${sim.hour.toFixed(1)} h after ${((sim.time - t0) / DAY * 24).toFixed(1)} game hours`); }
  // Fire with the torch.
  { keep(); let i = -1; for (let k = 0; k < W * H; k++) if (w.terrain[k] === T_SOIL && !w.wat[k] && w.grass[k] > 0.6 && w.thingAt[k] < 0 && walkable(w, k + W) && !w.wat[k + W] && w.thingAt[k + W] < 0 && w.wdist[k] > 6) { i = k; break; }
    p.tool = "torch"; p.x = (i % W) + 0.5; p.y = ((i / W) | 0) + 1.5; p.fx = 0; p.fy = -1; const t = findTarget(sim);
    ok("set fire with the torch", !!t && t.type === "ignite" && doAct("ignite") && w.burning.length > 0 && p.inv.torch === 0 && sim.today.firesSet === 1); }
  // Needs can kill, and death is not the end.
  { p.x = p.home.x; p.y = p.home.y; p.thirst = 0.99; p.hunger = 0.5; p.hp = 100; let n = 0; while (p.alive && n++ < TICKS_PER_DAY) step(sim);
    const died = !p.alive && p.lastHurt === "thirst"; n = 0; while (!p.alive && n++ < 100) step(sim);
    ok("thirst kills, and the player wakes again at the shelter", died && p.alive && Math.hypot(p.x - p.home.x, p.y - p.home.y) < 0.1, "died of " + p.lastHurt); }
}

// 4. The built page in a phone-sized browser
{
  await build();
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("file://" + path.join(root, "dist/index.html"));
  await page.tap("#start");
  await page.waitForFunction(() => window.__island.started, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const I = window.__island, s = I.sim, c = document.getElementById("view"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    const seen = new Set(); for (let k = 0; k < d.length; k += 4 * 37) seen.add(d[k] + "," + d[k + 1] + "," + d[k + 2]);
    const t0 = performance.now(); I.step(600); const ms = (performance.now() - t0) / 600;
    I.openTab("journal"); const charts = document.querySelectorAll("#sheet canvas.chart").length; I.openTab("map"); const map = !!document.getElementById("map"); I.openTab(null);
    const fits = [...document.querySelectorAll("#hud button, #bars, #clock")].every((e) => { const b = e.getBoundingClientRect(); return b.width === 0 || (b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight); });
    const act = document.getElementById("act").getBoundingClientRect();
    return { day: s.day, colours: seen.size, ms, charts, map, fits, act: Math.round(act.width), animals: s.animals.length, scroll: document.documentElement.scrollWidth <= innerWidth };
  });
  ok("page: starts, the human wakes on day 2", r.day === 2, "day " + r.day);
  ok("page: no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  ok("page: the canvas shows a picture", r.colours > 12, r.colours + " colours sampled");
  ok("page: journal has two charts, map draws", r.charts === 2 && r.map);
  ok("page: at 390 x 844 every control is on screen, nothing scrolls sideways", r.fits && r.scroll);
  ok("page: action button is thumb sized", r.act >= 88, r.act + " px");
  ok("page: one simulation step is cheap in the browser", r.ms < 2.5, r.ms.toFixed(2) + " ms per step on this machine; sleeping needs 400 steps per second");
  await browser.close();
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
