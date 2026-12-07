// The page: runs the island at a fixed step, turns touches and keys into the player's intent, and shows what is going on.
import { DT, DAY, W, H, PLAYER, SPECIES, SPECIES_KEYS, RECIPES, K_TREE, K_BUSH, K_BOULDER, PLANT, TICKS_PER_DAY, T_SEA, T_SAND, T_ROCK } from "../core/config.js";
import { createSim, step } from "../core/sim.js";
import { act, findTarget, craft, canCraft, useItem, sleep, wake, throwSpear, ITEM_NAMES } from "../core/player.js";
import { describe } from "../core/animals.js";
import { isMature } from "../core/world.js";
import { makeRenderer, SP_COLOR } from "./render.js";
import { animalSprite, treeSprite, bushSprite, thing } from "./sprites.js";

const $ = (id) => document.getElementById(id);
const view = $("view"), R = makeRenderer(view);
let sim = null, paused = true, started = false, acc = 0, last = 0, tab = null, held = false, hudT = 0, cardT = 0, lastDay = 0, toastT = 0;
const keys = new Set(), stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0, on: false, t0: 0 };

function newIsland(seed) {
  sim = createSim(seed);
  const p = sim.player;
  p.ghost = true; p.hidden = true; // the island runs for a day before the human wakes
  R.selected = null; started = false; paused = true; lastDay = sim.day;
}

// ---------------------------------------------------------------------------------- loop
function applyInput() {
  const p = sim.player;
  let mx = 0, my = 0;
  if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
  if (keys.has("d") || keys.has("arrowright")) mx += 1;
  if (keys.has("w") || keys.has("arrowup")) my -= 1;
  if (keys.has("s") || keys.has("arrowdown")) my += 1;
  if (stick.on) { mx = stick.x; my = stick.y; }
  p.mx = mx; p.my = my;
  p.auto = held;
  if (held && !p.busy && p.cd <= 0 && p.alive && !p.sleeping) act(sim);
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (sim && !paused) {
    sim.speed = sim.player.sleeping ? PLAYER.sleepSpeed : 1;
    acc += dt * sim.speed;
    const max = sim.speed > 1 ? 60 : 4;
    let n = 0;
    while (acc >= DT && n < max) { applyInput(); step(sim); acc -= DT; n++; }
    if (acc > DT * 3) acc = 0;
  }
  if (sim) {
    R.draw(sim, paused || sim.speed > 1 ? 1 : acc / DT, dt);
    hudT -= dt; cardT -= dt;
    if (hudT <= 0) { hudT = 0.1; hud(); }
    if (cardT <= 0) { cardT = 0.25; card(); }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $("toast").classList.remove("on"); }
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------------- hud
function toast(text, secs = 2.8) { const t = $("toast"); t.textContent = text; t.classList.add("on"); toastT = secs; }
function setBar(id, v) { const el = $(id); el.querySelector(".fill").style.width = Math.round(Math.max(0, Math.min(1, v)) * 100) + "%"; el.classList.toggle("low", v < 0.25); }
const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");

function causeWords(deaths) {
  const by = {};
  for (const k of SPECIES_KEYS) for (const c in deaths[k]) { const key = c === "leopard" || c === "crocodile" ? "eaten" : c === "player" ? "killed by you" : c; by[key] = (by[key] || 0) + deaths[k][c]; }
  return Object.entries(by).sort((a, b) => b[1] - a[1]).map(([c, n]) => n + " " + c).join(", ");
}

function hud() {
  const p = sim.player;
  setBar("b-hp", p.hp / PLAYER.hp); setBar("b-food", 1 - p.hunger); setBar("b-water", 1 - p.thirst); setBar("b-rest", p.energy);
  const h = sim.hour | 0, m = ((sim.hour - h) * 60) | 0;
  $("c-day").textContent = "Day " + sim.day;
  $("c-hour").textContent = String(h).padStart(2, "0") + ":" + String(m - (m % 10)).padStart(2, "0");
  $("c-sky").textContent = sim.weather.rain > 0.08 ? "Rain" : sim.light < 0.3 ? "Night" : sim.light < 1 ? (sim.hour < 12 ? "Dawn" : "Dusk") : "Clear";
  $("h-tool").textContent = p.tool ? ITEM_NAMES[p.tool].toLowerCase() : "nothing";
  const a = $("act");
  let label = "Nothing here", cls = "none";
  if (!p.alive) label = "...";
  else if (p.sleeping) { label = "Wake up"; cls = ""; }
  else {
    const t = findTarget(sim);
    if (t) { label = t.label; cls = t.type === "none" ? "none" : t.type === "attack" || t.type === "ignite" ? "danger" : ""; }
  }
  if (a.textContent !== label) a.textContent = label;
  a.className = cls;
  $("btn-sleep").hidden = p.sleeping || !p.alive;
  if (p.msg && p.msgT > 2.35) { toast(p.msg); p.msgT = 2.3; }
  const b = $("banner");
  if (!p.alive && started) { b.hidden = false; b.textContent = "You died of " + (p.diedOf || "wounds") + ". You wake again " + (p.home ? "at your shelter." : "on the beach."); }
  else if (p.sleeping) { b.hidden = false; b.textContent = "Sleeping. The island runs " + PLAYER.sleepSpeed + " times faster."; }
  else b.hidden = true;
  if (sim.day !== lastDay) {
    lastDay = sim.day;
    const s = sim.history[sim.history.length - 1];
    if (started && s) {
      const born = SPECIES_KEYS.reduce((t, k) => t + s.births[k], 0), died = causeWords(s.deaths);
      toast("Day " + sim.day + ". Yesterday: " + born + " born" + (died ? "; died: " + died : "") + ".", 6);
    }
  }
}

// ---------------------------------------------------------------------------------- inspect card
function pick(wx, wy) {
  const w = sim.world;
  let best = null, bd = 1.25;
  for (const a of sim.animals) {
    if (!a.alive) continue;
    const lift = a.inTree || a.air ? 0.9 : 0.3;
    const d = Math.hypot(a.x - wx, a.y - lift - wy);
    if (d < bd) { bd = d; best = a; }
  }
  if (best) return { type: "animal", ref: best };
  for (const d of sim.drops) if (d.kind === "carcass" && Math.hypot(d.x - wx, d.y - wy) < 0.8) return { type: "carcass", ref: d };
  const tx = wx | 0, ty = wy | 0;
  for (const [ax, ay] of [[0, 0], [0, 1]]) {
    const x = tx + ax, y = ty + ay;
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const id = w.thingAt[y * W + x];
    if (id >= 0) { const t = w.things[id]; if (ay === 0 || (t.kind === K_TREE && t.grown > PLANT.tree.mature * 0.4)) return { type: "thing", ref: t }; }
  }
  if (tx < 0 || ty < 0 || tx >= W || ty >= H) return null;
  return { type: "tile", i: ty * W + tx };
}

const pct = (v) => Math.round(Math.max(0, Math.min(1, v)) * 100);
const barHtml = (name, v, col) => `<div class="bar${v < 0.25 ? " low" : ""}"><span>${name}</span><div class="track"><i class="fill" style="width:${pct(v)}%;background:${col}"></i></div></div>`;
const DIET = { grass: "eats grass", fruit: "eats fruit", meat: "eats meat" };

function card() {
  const el = $("card"), s = R.selected;
  if (!s || tab) { el.hidden = true; return; }
  let head = "", doing = "", needs = "", facts = [], sprite = null, go = "";
  const w = sim.world, p = sim.player;
  if (s.type === "animal") {
    const a = s.ref, S = SPECIES[a.sp];
    sprite = animalSprite(a.sp, "stand", 1, false);
    const stage = a.age < S.wean ? "infant" : a.age < S.mature ? "young" : a.age > S.life * 0.8 ? "old" : "adult";
    head = S.name + ", " + stage + " " + (a.sex === "f" ? "female" : "male");
    if (!a.alive) { doing = "Dead: " + (a.cause === "player" ? "killed by you" : a.cause === "leopard" || a.cause === "crocodile" ? "eaten by a " + a.cause : a.cause === "rival" ? "killed by a rival" : a.cause); }
    else {
      doing = describe(a);
      needs = barHtml("Food", 1 - a.hunger, "#f0a23c") + barHtml("Water", 1 - a.thirst, "#5cb8ee") + barHtml("Rest", a.energy, "#b79cf0") + barHtml("Health", a.hp / S.hp, "#e2574a") + barHtml("Body fat", a.cond, "#7fc24e");
      facts.push(S.role + ", " + DIET[S.diet] + (S.fears.length ? ", fears " + S.fears.join(" and ") : "") + ".");
      facts.push("Age " + a.age.toFixed(1) + " of about " + S.life + " days." + (a.founder ? "" : " Born here on day " + a.born + "."));
      if (a.preg >= 0) facts.push("Pregnant: birth in " + a.preg.toFixed(1) + " days.");
      if (a.kids > 0) facts.push("Raising " + plural(a.kids, "infant") + ".");
      if (!a.weaned) facts.push("Still drinks its mother's milk.");
      const g = sim.groups.get(a.group);
      if (g) facts.push(S.solitary ? "Lives alone and keeps a territory." : "Lives in a group of " + g.n + ".");
      if (p.tool === "spear" && Math.hypot(a.x - p.x, a.y - p.y) < 8) go = `<button class="go" id="card-go" type="button">Throw spear</button>`;
    }
  } else if (s.type === "thing") {
    const t = s.ref;
    if (!t.alive) { R.selected = null; el.hidden = true; return; }
    if (t.kind === K_TREE || t.kind === K_BUSH) {
      const P = t.kind === K_TREE ? PLANT.tree : PLANT.bush, mature = isMature(t);
      sprite = t.kind === K_TREE ? treeSprite(mature ? 2 : 1, false) : bushSprite(true, false);
      head = t.kind === K_TREE ? (mature ? "Fruit tree" : "Young tree") : mature ? "Berry bush" : "Young bush";
      doing = t.stress > 0.4 ? "Wilting: its roots are dry" : mature ? (t.fruit + t.fallen > 0 ? "Bearing fruit" : "Growing new fruit") : "Growing";
      needs = barHtml("Water", t.wet / 0.6, "#5cb8ee") + barHtml("Growth", t.grown / P.mature, "#7fc24e") + barHtml("Fruit", t.fruit / P.maxFruit, "#f0a23c") + barHtml("Age", t.age / t.life, "#b9ad92");
      facts.push(t.planted ? "You planted it." : t.by && SPECIES[t.by] ? "Grew from a seed in the dung of a " + SPECIES[t.by].name.toLowerCase() + "." : "Was here before you.");
      if (t.kind === K_TREE && t.fallen > 0) facts.push(plural(t.fallen, "fruit", "fruit") + " on the ground under it.");
      facts.push(t.kind === K_TREE ? "Monkeys and hornbills eat the fruit and carry the seeds. Deer eat what falls." : "Monkeys eat the berries and carry the seeds.");
    } else { sprite = thing(t.kind === K_BOULDER ? "boulder" : "stone"); head = t.kind === K_BOULDER ? "Boulder" : "Loose stone"; doing = t.kind === K_BOULDER ? "An axe breaks stones off it" : "Pick it up"; }
  } else if (s.type === "carcass") {
    const d = s.ref;
    if (d.meat <= 0.05 || d.ttl <= 0) { R.selected = null; el.hidden = true; return; }
    sprite = thing("carcass"); head = "Dead " + SPECIES[d.sp].name.toLowerCase();
    doing = d.cause === "player" ? "Killed by you" : d.cause === "leopard" || d.cause === "crocodile" ? "Killed by a " + d.cause : d.cause === "rival" ? "Killed in a fight over territory" : "Died of " + d.cause;
    facts.push("Meat left: " + d.meat.toFixed(1) + ". Hunters and you can eat from it.");
  } else {
    const i = s.i, ter = w.terrain[i];
    head = ter === T_SEA ? "Sea" : w.wat[i] === 2 ? "Lake" : w.wat[i] === 1 ? "Stream" : ter === T_SAND ? "Sand" : ter === T_ROCK ? "Rock" : w.burnt[i] > 0.3 ? "Burnt ground" : "Ground";
    if (ter !== T_SEA && !w.wat[i]) {
      needs = barHtml("Grass", w.grass[i], "#7fc24e") + barHtml("Moisture", w.moist[i], "#5cb8ee");
      doing = w.fire[i] > 0 ? "Burning" : w.burnt[i] > 0.55 ? "Ash: nothing grows here for a few days" : w.moist[i] < 0.13 ? "Too dry: grass dies back" : w.grass[i] < 0.3 ? "Grazed short or bare" : "Grass is growing";
      facts.push("Rain soaks in, the sun dries it, the rest runs downhill. Grass grows only where the ground is moist.");
    } else doing = w.wat[i] === 2 ? "Animals come here to drink. Crocodiles wait under the bank." : w.wat[i] === 1 ? "Runs downhill after rain" : "Salt water";
  }
  const key = head + doing + needs + facts.join("") + go;
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.innerHTML = `<button class="x" id="card-x" type="button" aria-label="Close">x</button><h2><canvas id="card-pic"></canvas>${head}</h2><div class="doing">${doing}</div><div class="needs">${needs}</div><p class="facts">${facts.join(" ")}</p>${go}`;
    const pic = $("card-pic");
    if (sprite) { pic.width = sprite.width; pic.height = sprite.height; pic.style.width = sprite.width * 2 + "px"; pic.style.height = sprite.height * 2 + "px"; pic.getContext("2d").drawImage(sprite, 0, 0); }
    else { pic.width = 1; pic.height = 1; pic.style.width = "0"; }
  }
  el.hidden = false;
}

$("card").addEventListener("click", (e) => {
  const id = e.target.id;
  if (id === "card-x") { R.selected = null; card(); }
  if (id === "card-go" && R.selected && R.selected.type === "animal") { const a = R.selected.ref; throwSpear(sim, a.x, a.y); }
});

// ---------------------------------------------------------------------------------- bag, make, journal, map
const USE = { fruit: "Eat", berry: "Eat", meat: "Eat raw", cooked: "Eat", seed: "Plant in front", axe: "Hold", spear: "Hold", torch: "Hold", campfire: "Place in front", shelter: "Place in front", fence: "Place in front" };
const MARKS = { treesCut: ["cut", "tree"], bushesCut: ["cut", "bush", "bushes"], firesSet: ["set", "fire"], planted: ["planted", "seed"], fences: ["built", "fence"], fruitTaken: ["took", "fruit", "fruit"], berriesTaken: ["took", "berry", "berries"], grassCut: ["cut", "tuft of grass", "tufts of grass"], deaths: ["died", "time"] };

function markWords(you) {
  const out = [];
  for (const k in you) {
    if (k.startsWith("kill_")) out.push("killed " + plural(you[k], SPECIES[k.slice(5)].name.toLowerCase()));
    else if (MARKS[k]) out.push(MARKS[k][0] + " " + plural(you[k], MARKS[k][1], MARKS[k][2]));
  }
  return out.join(", ");
}

function chart(cv, series, days, marks, yLabel) {
  const g = cv.getContext("2d"), Wd = (cv.width = 640), Hd = (cv.height = 300), L = 38, Rr = 10, T = 16, B = 24;
  g.clearRect(0, 0, Wd, Hd);
  let max = 1; for (const s of series) for (const v of s.v) if (v > max) max = v;
  max = yLabel === "%" ? 100 : Math.ceil(max / 20) * 20;
  const n = Math.max(2, days.length), X = (k) => L + ((Wd - L - Rr) * k) / (n - 1), Y = (v) => Hd - B - ((Hd - T - B) * v) / max;
  g.font = "13px ui-monospace, Menlo, monospace"; g.textBaseline = "middle";
  for (let k = 0; k <= 4; k++) { const v = (max * k) / 4, y = Y(v); g.strokeStyle = "#2c2319"; g.lineWidth = 1; g.beginPath(); g.moveTo(L, y + 0.5); g.lineTo(Wd - Rr, y + 0.5); g.stroke(); g.fillStyle = "#b9ad92"; g.textAlign = "right"; g.fillText(String(Math.round(v)), L - 6, y); }
  g.textAlign = "center"; g.textBaseline = "top";
  const every = Math.max(1, Math.ceil(n / 8));
  for (let k = 0; k < days.length; k += every) g.fillText("d" + days[k], X(k), Hd - B + 6);
  for (const m of marks) { const x = X(m.k); g.strokeStyle = "#ffd86b"; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x + 0.5, T); g.lineTo(x + 0.5, Hd - B); g.stroke(); g.setLineDash([]); g.fillStyle = "#ffd86b"; g.textBaseline = "bottom"; g.fillText("you", x, T); g.textBaseline = "top"; }
  for (const s of series) {
    g.strokeStyle = s.c; g.lineWidth = 2.5; g.beginPath();
    s.v.forEach((v, k) => { if (k) g.lineTo(X(k), Y(v)); else g.moveTo(X(k), Y(v)); });
    g.stroke();
    const k = s.v.length - 1; g.fillStyle = s.c; g.beginPath(); g.arc(X(k), Y(s.v[k]), 4, 0, 6.3); g.fill();
  }
}

function sheet() {
  const body = $("sheet-body"), p = sim.player;
  for (const b of document.querySelectorAll("#sheet header button[data-tab]")) b.classList.toggle("on", b.dataset.tab === tab);
  if (tab === "bag") {
    let html = `<h3>In hand: ${p.tool ? ITEM_NAMES[p.tool] : "nothing"}</h3><div class="items">`;
    let any = false;
    for (const k in p.inv) {
      if (p.inv[k] < 1) continue; any = true;
      html += `<button class="item${p.tool === k ? " held" : ""}" type="button" data-use="${k}" ${USE[k] ? "" : "disabled"}><b>${ITEM_NAMES[k]} x${p.inv[k]}</b><span>${p.tool === k ? "In hand. Tap to put away" : USE[k] || "Material"}</span></button>`;
    }
    html += `</div>` + (any ? "" : `<p>Empty. Break sticks off a bush, pick up loose stones, cut tall grass for fiber, pick fruit. Then look under Make.</p>`);
    html += `<h3>What your hands can do</h3><p>Stand next to something and press the round button. With an axe in hand it chops trees and bushes and breaks boulders. With a torch it sets fire to the ground in front of you. With a spear, tap an animal and throw.</p>`;
    body.innerHTML = html;
  } else if (tab === "make") {
    let html = "";
    for (const k in RECIPES) {
      const r = RECIPES[k];
      const need = Object.entries(r.needs).map(([i, n]) => `<i class="${p.inv[i] >= n ? "ok" : ""}">${ITEM_NAMES[i]} ${Math.min(p.inv[i], 99)}/${n}</i>`).join(", ");
      html += `<div class="recipe"><div><b>${r.name}</b>${p.inv[k] ? " (have " + p.inv[k] + ")" : ""}<small>${r.text}</small><span class="need">${need}</span></div><button type="button" data-make="${k}" ${canCraft(sim, k) ? "" : "disabled"}>Make</button></div>`;
    }
    body.innerHTML = html + `<p>Sticks: bushes. Stones: loose on the ground, or off a boulder with an axe. Fiber: tall grass. Wood: a grown tree, with an axe.</p>`;
  } else if (tab === "journal") {
    const hist = sim.history, days = hist.map((s, k) => (k ? s.day : 0)), marks = [];
    hist.forEach((s, k) => { if (s.you && Object.keys(s.you).some((m) => m !== "fruitTaken" && m !== "berriesTaken" && m !== "grassCut")) marks.push({ k }); });
    const total = SPECIES_KEYS.reduce((t, k) => t + sim.pop[k], 0);
    let html = `<h3>Animals alive, day by day</h3><canvas class="chart" id="ch-pop"></canvas><div class="legend">` + SPECIES_KEYS.map((k) => `<span><i style="background:${SP_COLOR[k]}"></i>${SPECIES[k].name} ${sim.pop[k]}</span>`).join("") + `</div><p>${total} animals on the island now. A dashed line marks a day when you cut, burned, built, planted or killed.</p>`;
    html += `<h3>What they live on</h3><canvas class="chart" id="ch-green"></canvas><div class="legend"><span><i style="background:#7fc24e"></i>Grass cover</span><span><i style="background:#f0a23c"></i>Fruit hanging</span><span><i style="background:#3f9a6a"></i>Trees and bushes</span><span><i style="background:#5cb8ee"></i>Ground moisture</span></div><p>Each line is a share of the most this island has had so far (grass and moisture: of full cover).</p>`;
    const c = sim.count, bornNow = SPECIES_KEYS.map((k) => c.births[k]), y = hist[hist.length - 1];
    html += `<h3>Births and deaths</h3><table class="rows"><tr><th></th><th>born today</th><th>died today</th><th>born yesterday</th><th>died yesterday</th></tr>`;
    SPECIES_KEYS.forEach((k, n) => {
      const d = (o) => Object.entries(o[k] || {}).map(([cs, v]) => v + " " + (cs === "player" ? "by you" : cs)).join(", ") || "0";
      html += `<tr><td>${SPECIES[k].name}</td><td>${bornNow[n]}</td><td>${d(c.deaths)}</td><td>${y ? y.births[k] : 0}</td><td>${y ? d(y.deaths) : 0}</td></tr>`;
    });
    html += `</table><h3>Your marks on the island</h3>`;
    const lines = [];
    const today = markWords(sim.today); if (today) lines.push(`<tr><td>Today</td><td>${today}</td></tr>`);
    for (let k = hist.length - 1; k >= 0 && lines.length < 12; k--) { const t = markWords(hist[k].you || {}); if (t) lines.push(`<tr><td>Day ${hist[k].day}</td><td>${t}</td></tr>`); }
    html += lines.length ? `<table class="rows">${lines.join("")}</table>` : `<p>Nothing yet. The island has not noticed you.</p>`;
    body.innerHTML = html;
    chart($("ch-pop"), SPECIES_KEYS.map((k) => ({ c: SP_COLOR[k], v: hist.map((s) => s.pop[k]) })), days, marks, "");
    const top = (f) => Math.max(1, ...hist.map(f));
    const mf = top((s) => s.fruit), mp = top((s) => s.trees + s.bushes);
    chart($("ch-green"), [{ c: "#5cb8ee", v: hist.map((s) => s.moist * 100) }, { c: "#3f9a6a", v: hist.map((s) => ((s.trees + s.bushes) / mp) * 100) }, { c: "#f0a23c", v: hist.map((s) => (s.fruit / mf) * 100) }, { c: "#7fc24e", v: hist.map((s) => s.grass * 100) }], days, marks, "%");
  } else if (tab === "map") {
    body.innerHTML = `<h3>The island now</h3><canvas id="map"></canvas><div class="legend">` + SPECIES_KEYS.map((k) => `<span><i style="background:${SP_COLOR[k]}"></i>${SPECIES[k].name}</span>`).join("") + `<span><i style="background:#e23c3c;outline:2px solid #fff"></i>You</span></div><p>Green is grass, dark green is forest, brown is bare ground, black is burnt. Each dot is one animal.</p>`;
    R.map(sim, $("map"));
  }
}

function openTab(name) {
  if (!started) return;
  tab = name; paused = !!name; held = false; stick.on = false; $("stick").hidden = true;
  $("sheet").hidden = !name;
  if (name) { sheet(); $("sheet-body").scrollTop = 0; }
  card();
}

$("sheet").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "sheet-x") return openTab(null);
  if (b.dataset.tab) return openTab(b.dataset.tab);
  if (b.dataset.use) {
    const k = b.dataset.use, place = k === "campfire" || k === "shelter" || k === "fence" || k === "seed";
    const ok = useItem(sim, k);
    if (place || !ok) { openTab(null); if (sim.player.msg) toast(sim.player.msg); } else sheet();
  }
  if (b.dataset.make) { craft(sim, b.dataset.make); sheet(); if (sim.player.msg) toast(sim.player.msg); }
});
$("btn-bag").addEventListener("click", () => openTab("bag"));
$("btn-journal").addEventListener("click", () => openTab("journal"));
$("btn-sleep").addEventListener("click", () => { if (started && !paused) { if (!sleep(sim) && sim.player.msg) toast(sim.player.msg); } });

// ---------------------------------------------------------------------------------- input
const actBtn = $("act");
function press() {
  if (!started || paused) return;
  const p = sim.player;
  if (p.sleeping) { wake(sim, "You wake"); return; }
  held = true;
  if (!act(sim)) { const t = findTarget(sim); if (t && t.type === "none") toast(t.label); }
}
actBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); actBtn.setPointerCapture(e.pointerId); press(); });
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) actBtn.addEventListener(ev, () => { held = false; });

view.addEventListener("pointerdown", (e) => {
  if (!started || paused || stick.id !== -1) return;
  view.setPointerCapture(e.pointerId);
  stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; stick.x = 0; stick.y = 0; stick.on = false; stick.t0 = performance.now();
});
view.addEventListener("pointermove", (e) => {
  if (e.pointerId !== stick.id) return;
  const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, d = Math.hypot(dx, dy);
  if (!stick.on && d > 12) { stick.on = true; const s = $("stick"); s.hidden = false; s.style.left = stick.x0 + "px"; s.style.top = stick.y0 + "px"; if (sim.player.sleeping) wake(sim, "You wake"); }
  if (stick.on) {
    const m = Math.min(1, d / 46), f = d > 0 ? m / d : 0;
    stick.x = dx * f; stick.y = dy * f;
    $("stick").firstElementChild.style.transform = "translate(" + (stick.x * 32).toFixed(0) + "px," + (stick.y * 32).toFixed(0) + "px)";
  }
});
function release(e) {
  if (e.pointerId !== stick.id) return;
  const wasTap = !stick.on && performance.now() - stick.t0 < 400;
  stick.id = -1; stick.on = false; stick.x = 0; stick.y = 0; $("stick").hidden = true;
  if (wasTap && e.type === "pointerup") {
    const r = view.getBoundingClientRect(), wpos = R.toWorld(e.clientX - r.left, e.clientY - r.top);
    R.selected = pick(wpos.x, wpos.y); $("card").dataset.key = ""; card();
  }
}
view.addEventListener("pointerup", release);
view.addEventListener("pointercancel", release);

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === " " || k.startsWith("arrow")) e.preventDefault();
  if (!started) { if (k === "enter" || k === " ") start(); return; }
  if (k === "escape") { if (tab) openTab(null); else { R.selected = null; card(); } return; }
  if (k === "b") return openTab(tab === "bag" ? null : "bag");
  if (k === "j") return openTab(tab === "journal" ? null : "journal");
  if (k === "m") return openTab(tab === "map" ? null : "map");
  if (tab || e.repeat) return;
  if (k === " " || k === "e") return press();
  if (k === "z") { if (sim.player.sleeping) wake(sim, "You wake"); else if (!sleep(sim) && sim.player.msg) toast(sim.player.msg); return; }
  keys.add(k);
  if (sim.player.sleeping && (k.length === 1 || k.startsWith("arrow"))) wake(sim, "You wake");
});
window.addEventListener("keyup", (e) => { const k = e.key.toLowerCase(); keys.delete(k); if (k === " " || k === "e") held = false; });
window.addEventListener("blur", () => { keys.clear(); held = false; });
window.addEventListener("resize", () => R.resize());
document.addEventListener("contextmenu", (e) => e.preventDefault());

// ---------------------------------------------------------------------------------- start
function start() {
  if (started || start.busy) return;
  start.busy = true;
  $("start").disabled = true; $("start-other").disabled = true;
  // The island lives one day on its own first, so the human wakes into a world already under way.
  let left = TICKS_PER_DAY;
  const chunk = () => {
    const t0 = performance.now();
    while (left > 0 && performance.now() - t0 < 24) { step(sim); left--; }
    $("load").textContent = "The island is living its day before you wake: " + Math.round((1 - left / TICKS_PER_DAY) * 100) + "%";
    if (left > 0) return setTimeout(chunk, 0);
    const p = sim.player;
    p.ghost = false; p.hidden = false; p.px = p.x; p.py = p.y;
    started = true; paused = false; start.busy = false; lastDay = sim.day; acc = 0;
    $("cover").hidden = true;
    $("start").disabled = false; $("start-other").disabled = false;
    toast("You wake on the beach. Find water first.", 5);
  };
  chunk();
}
$("start").addEventListener("click", start);
$("start-other").addEventListener("click", () => { if (start.busy) return; newIsland(2 + ((Math.random() * 997) | 0)); start(); });

R.resize();
newIsland(1);
requestAnimationFrame(frame);

// For the checks that drive the page from outside.
window.__island = { get sim() { return sim; }, get started() { return started; }, R, openTab, pick, press, step: (n) => { for (let k = 0; k < n; k++) { applyInput(); step(sim); } } };
