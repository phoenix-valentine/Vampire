// Opens the built page in a headless phone-sized browser, plays a little, and saves pictures to shots/.
//   node tools/shots.mjs          phone upright 390 x 844
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const url = "file://" + path.join(root, "dist/index.html");
const out = (n) => path.join(root, "shots", n + ".png");
const errors = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(url);
await page.waitForTimeout(600);
await page.screenshot({ path: out("01-cover") });
await page.tap("#start");
await page.waitForFunction(() => window.__island.started, null, { timeout: 120000 });
await page.waitForTimeout(800);
await page.screenshot({ path: out("02-beach") });
// Walk inland with the thumb stick.
const drag = async (dx, dy, ms) => {
  await page.touchscreen.tap(5, 5).catch(() => {});
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 120, y: 600 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 120 + dx, y: 600 + dy }] });
  await page.waitForTimeout(ms);
  if (ms > 500) await page.screenshot({ path: out("03-walking") });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};
await drag(0, -60, 2500);
await page.waitForTimeout(300);
const info = await page.evaluate(() => { const s = window.__island.sim, p = s.player; return { x: p.x, y: p.y, day: s.day, hour: s.hour, pop: s.pop, vw: window.__island.R.vw, vh: window.__island.R.vh, scale: window.__island.R.scale }; });
console.log(JSON.stringify(info));
// Stand next to the nearest group of animals and look at one.
await page.evaluate(() => {
  const I = window.__island, s = I.sim, p = s.player;
  let best = null, bd = 1e9;
  for (const a of s.animals) { if (a.sp !== "capybara") continue; const d = Math.hypot(a.x - p.x, a.y - p.y); if (d < bd) { bd = d; best = a; } }
  p.x = best.x - 2.5; p.y = best.y + 1.5; p.px = p.x; p.py = p.y;
  I.R.selected = { type: "animal", ref: best };
});
await page.waitForTimeout(700);
await page.screenshot({ path: out("04-capybara-card") });
for (const sp of ["deer", "monkey", "hornbill", "leopard", "crocodile"]) {
  await page.evaluate((sp) => {
    const I = window.__island, s = I.sim, p = s.player;
    const a = s.animals.find((o) => o.sp === sp);
    if (!a) return;
    p.x = a.x - 2; p.y = a.y + 2; p.px = p.x; p.py = p.y; p.hidden = true;
    I.R.selected = { type: "animal", ref: a };
  }, sp);
  await page.waitForTimeout(500);
  await page.screenshot({ path: out("05-" + sp) });
}
await page.evaluate(() => { window.__island.sim.player.hidden = false; window.__island.R.selected = null; });
await page.tap("#btn-journal");
await page.waitForTimeout(300);
await page.screenshot({ path: out("06-journal") });
await page.tap('[data-tab="map"]');
await page.waitForTimeout(300);
await page.screenshot({ path: out("07-map") });
await page.tap('[data-tab="make"]');
await page.waitForTimeout(200);
await page.screenshot({ path: out("08-make") });
await page.tap("#sheet-x");
console.log("errors:", errors.length, errors.slice(0, 5).join(" | "));
await browser.close();
