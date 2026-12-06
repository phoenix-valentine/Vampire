// Opens the built page in a headless browser and saves screenshots to island/reports/.
//   node island/tools/shots.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // the globally installed one
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "reports");
fs.mkdirSync(out, { recursive: true });
const url = "file://" + path.join(root, "dist/living-island.html");
const browser = await chromium.launch();
const errors = [];

async function open(w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(url);
  await page.waitForTimeout(400);
  return page;
}
const shot = async (page, name) => { await page.waitForTimeout(450); await page.screenshot({ path: path.join(out, name + ".png") }); };

// phone, upright
let page = await open(390, 844);
await shot(page, "01-start");
await page.evaluate(() => { island.start("watch"); island.set({ speed: 0 }); island.run(900); });
await shot(page, "02-watch-whole-island");
await page.evaluate(() => {
  const s = island.sim, g = s.animals.find((a) => a.sp === "goat");
  island.set({ z: 16, x: g.x, y: g.y, tool: "look" });
  island.tapWorld(g.x, g.y - 0.4);
});
await shot(page, "03-goats-close-inspect");
await page.evaluate(() => { const s = island.sim; const l = s.lakes[0]; island.set({ z: 12, x: l.x, y: l.y }); });
await shot(page, "04-lake-and-stream");
await page.evaluate(() => { island.run(8 * 600 + 500); island.set({ z: 4, x: 60, y: 62 }); });
await shot(page, "05-dry-season");
await page.evaluate(() => { island.run(14 * 600); document.getElementById("bgraph").click(); });
await shot(page, "06-graph");
await page.evaluate(() => { document.getElementById("bgraph").click(); document.getElementById("blab").click(); });
await shot(page, "07-lab");
await page.close();

// castaway on the phone
page = await open(390, 844);
await page.evaluate(() => { island.start("cast"); island.set({ speed: 0 }); island.run(300); });
await shot(page, "08-castaway");
await page.close();

// every tool once, in both modes, with time running: this is a crash test, not a picture
page = await open(390, 844);
const used = await page.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (sel) => document.querySelector(sel).click();
  island.start("watch"); island.set({ speed: 16 });
  const s = island.sim, land = s.landList.filter((i) => s.grass[i] > 0.3 && !s.plantAt[i]);
  const done = [];
  for (const t of ["dig", "dam", "plant", "water", "cut", "burn", "cull", "add", "look"]) {
    click(`[data-tool="${t}"]`);
    const g = s.animals.find((a) => !a.dead), tree = s.plants.find((p) => !p.gone);
    const i = land[(done.length * 97) % land.length];
    const at = t === "cull" || t === "look" ? [g.x, g.y - 0.3] : t === "cut" ? [tree.x + 0.5, tree.y + 0.5] : [(i % 128) + 0.5, ((i / 128) | 0) + 0.5];
    island.set({ z: 16, x: at[0], y: at[1] });
    island.tapWorld(at[0], at[1]);
    for (const b of document.querySelectorAll("#sub button")) { b.click(); island.tapWorld(at[0] + 1, at[1]); }
    done.push(t);
    await wait(120);
  }
  document.getElementById("blab").click(); document.querySelector('[data-ov="fear"]').click(); await wait(150);
  document.getElementById("modeSwitch").click();
  const pl = s.player, x0 = pl.x, y0 = pl.y;
  island.set({ speed: 1 });
  for (const t of ["hand", "dig", "plant", "burn", "spear"]) { click(`[data-tool="${t}"]`); island.tapWorld(pl.x - 2, pl.y + 1); await wait(700); done.push("castaway " + t); }
  click('[data-tool="sleep"]'); await wait(500); click('[data-tool="sleep"]');
  return { done, walked: Math.hypot(pl.x - x0, pl.y - y0).toFixed(1), day: s.dayNum };
});
console.log("exercised:", JSON.stringify(used));
await shot(page, "11-after-exercise");
await page.close();

// desktop
page = await open(1280, 800);
await page.evaluate(() => { island.start("watch"); island.set({ speed: 0 }); island.run(1500); island.set({ z: 8 }); });
await shot(page, "09-desktop");
await page.evaluate(() => { island.run(250); island.set({ z: 16, x: island.sim.lakes[1].x, y: island.sim.lakes[1].y }); });
await shot(page, "10-desktop-close");
await page.close();
await browser.close();
console.log(errors.length ? "PAGE ERRORS:\n" + errors.join("\n") : "no page errors");
