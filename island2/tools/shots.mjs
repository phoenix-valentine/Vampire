// Opens the built game in a headless browser, plays through the main verbs, saves screenshots to island2/reports/.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "reports"); fs.mkdirSync(out, { recursive: true });
const url = "file://" + path.join(root, "dist/castaway.html");
const browser = await chromium.launch(); const errors = [];
const only = process.argv[2];
async function open(w, h, dsf = 2) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dsf });
  page.on("pageerror", (e) => errors.push(String(e.stack || e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(url); await page.waitForFunction(() => window.game, null, { timeout: 30000 });
  return page;
}
const shot = async (page, name) => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(out, name + ".png") }); };

let page = await open(390, 844);
await shot(page, "01-start");
await page.evaluate(() => { game.start(); });
await shot(page, "02-wake-on-the-beach");
console.log("frames (headless, a proxy):", await page.evaluate(() => new Promise((res) => { const t = []; let last = performance.now(); const f = (now) => { t.push(now - last); last = now; if (t.length < 90) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res(`median ${t[45].toFixed(1)} ms, worst ${t[89].toFixed(1)} ms at ${innerWidth}x${innerHeight}`); } }; requestAnimationFrame(f); })));
{ // real input: a key held, a drag, and a tap on the nearest stick
  const pos = () => page.evaluate(() => [game.sim.player.x, game.sim.player.y, game.sim.player.inv.wood]);
  const a = await pos();
  await page.keyboard.down("d"); await page.waitForTimeout(500); await page.keyboard.up("d");
  const b = await pos();
  await page.mouse.move(195, 500); await page.mouse.down(); await page.mouse.move(195, 440, { steps: 4 }); await page.waitForTimeout(500); await page.mouse.up();
  const c = await pos();
  const stick = await page.evaluate(() => { const s = game.sim, p = s.player; let best = null, bd = 1e9; for (const o of s.objs) if (o && o.k === "stick") { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd && d > 2.5 && d < 7 && Math.abs(o.x - p.x) < 6) { bd = d; best = o; } } const TS = 24; return best ? [195 + (best.x + 0.5 - game.cam.x) * TS, 422 + (best.y + 0.5 - game.cam.y) * TS, bd] : null; });
  if (stick) { await page.mouse.click(stick[0], stick[1]); await page.waitForTimeout(3500); }
  const d = await pos();
  console.log(`input: key moved ${(b[0] - a[0]).toFixed(2)} tiles right, drag moved ${(b[1] - c[1]).toFixed(2)} tiles up, tap on a stick ${stick ? stick[2].toFixed(1) : "?"} tiles away gave wood ${a[2]} -> ${d[2]}`);
}
// walk to a herd of goats and look at them
await page.evaluate(() => { const g = game.sim.groups.find((g) => g.sp === "goat"); game.sim.player.x = g.cx + 7; game.sim.player.y = g.cy + 1; game.cam.x = g.cx + 7; game.cam.y = g.cy; game.sim.reveal(); });
await shot(page, "03-goats");
await page.evaluate(() => { const g = game.sim.groups.find((g) => g.sp === "monkey"); game.tp(Math.round(g.cx) + 5, Math.round(g.cy) + 2); });
await shot(page, "04-monkeys-in-figs");
await page.evaluate(() => { const g = game.sim.groups.find((g) => g.sp === "pig"); game.tp(Math.round(g.cx) + 5, Math.round(g.cy) + 1); });
await shot(page, "05-pigs");
await page.evaluate(() => { const l = game.sim.leopards[0]; game.tp(Math.round(l.x) + 6, Math.round(l.y) + 1); });
await shot(page, "06-leopard");
await page.close();

// the verbs, on a desktop-sized screen
page = await open(1280, 800, 1);
const log = await page.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const s = game.sim, p = s.player, inv = p.inv, done = [];
  game.start();
  Object.assign(inv, { wood: 30, stone: 12, fiber: 20, coconut: 2, guava: 3, meat: 2 });
  for (const id of ["axe", "fire", "shelter", "shovel", "spear", "shell", "torch", "fence"]) done.push(id + ":" + s.craft(id));
  // find a stream tile with dry-ish land beside it, on the dry side if possible
  const W = 256; let spot = -1;
  for (const i of s.landList) if (s.water[i] > 0.01 && s.water[i] < 0.2 && s.water[i + W] < 0.002 && s.water[i + 2 * W] < 0.002 && s.water[i + 3 * W] < 0.002 && s.objAt[i + W] < 0 && s.objAt[i + 2 * W] < 0 && !s.rock[i + W] && s.bias[i] < 0.5) { spot = i; break; }
  const x = spot % W, y = (spot / W) | 0; game.tp(x + 2, y + 2); done.push("stream at " + x + "," + y);
  game.pick("shovel");
  for (let k = 1; k <= 7; k++) { game.use(x, y + k); game.use(x, y + k); }
  done.push("earth " + inv.earth);
  p.thirst = 0; p.hunger = 0; game.run(600); game.refresh(); await wait(300);
  return { done, spot: [x, y], sites: s.sites.map((q) => q.kind + JSON.stringify(q.n)) };
});
console.log(JSON.stringify(log));
await shot(page, "07-ditch-just-dug");
await page.evaluate(() => { game.sim.player.thirst = 0; game.run(4000); game.sim.player.thirst = 0; game.refresh(); });
await shot(page, "08-ditch-later");
const log2 = await page.evaluate(async (spot) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const s = game.sim, p = s.player, [x, y] = spot, done = [];
  game.pick("fire"); game.use(x + 3, y + 3); game.pick("shelter"); game.use(x + 5, y + 3); game.pick("fence"); game.use(x + 4, y + 5);
  game.pick("seed_guava"); p.inv.seed_guava = 2; game.pick("seed_guava"); game.use(x + 1, y + 4);
  game.pick("earth"); game.use(x - 1, y); game.use(x - 1, y);
  game.pick("axe"); const tree = s.plants.find((q) => q.k === "fig" && q.size > 0.9); game.tp(tree.x + 1, tree.y + 1); for (let k = 0; k < 8; k++) game.use(tree.x, tree.y);
  done.push("wood " + p.inv.wood);
  const goat = s.animals.find((a) => a.sp === "goat"); game.tp(Math.round(goat.x) + 3, Math.round(goat.y)); game.pick("spear"); p.cd = 0; s.throwSpear(goat); p.cd = 0; s.throwSpear(goat); done.push("goat hp " + goat.hp + " dead " + goat.dead);
  game.pick("guava"); game.pick("guava"); done.push("hunger " + p.hunger.toFixed(0));
  game.tp(x + 3, y + 4); for (let k = 0; k < 200 && s.night < 0.98; k++) { p.thirst = 0; p.hunger = 0; p.hp = 100; game.run(100); } game.refresh(); await wait(400);
  done.push("hour " + s.hour.toFixed(1) + " night " + s.night.toFixed(2));
  return { done, sites: s.sites.map((q) => q.kind + JSON.stringify(q.n) + " " + q.log.map((l) => l.t).join(" / ")) };
}, log.spot);
console.log(JSON.stringify(log2, null, 1));
await shot(page, "09-camp-at-night");
await page.evaluate(() => { game.openMap(); });
await shot(page, "10-map-and-journal");
await page.evaluate(() => { document.getElementById("map").hidden = true; game.openCraft(); });
await shot(page, "11-craft");
await page.close(); await browser.close();
console.log(errors.length ? "PAGE ERRORS:\n" + errors.join("\n") : "no page errors");
