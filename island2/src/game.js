// Living Island, second prototype: drawing, input and panels. All rules are in sim.js.
import { Sim, W, H, N, DAY, SP, PL, NAMES, FOOD, RECIPES, SITE_NAME } from "./sim.js";

const $ = (id) => document.getElementById(id);
const canvas = $("c"), ctx = canvas.getContext("2d");
let sim = null, cw = 0, ch = 0, dpr = 1, Z = 2, TS = 24, started = false, mapOpened = false;
const cam = { x: 0, y: 0 };
const A = 12; // art pixels per tile
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hsh = (x, y) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) / 4294967296;

// ---------- sprites, drawn in code ----------
function sprite(rows, pal, outline = "#191713") {
  const w = rows[0].length, h = rows.length, c = document.createElement("canvas");
  c.width = w + 2; c.height = h + 2;
  const g = c.getContext("2d"), on = (x, y) => y >= 0 && y < h && x >= 0 && x < w && rows[y][x] !== ".";
  if (outline) { g.fillStyle = outline; for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = rows[y][x]; if (k !== ".") { g.fillStyle = pal[k]; g.fillRect(x + 1, y + 1, 1, 1); } }
  return c;
}
const SPR = {};
function buildSprites() {
  SPR.goat = sprite([
    "...........hh...", "..........h..h..", "..........wwwh..", ".........wwwkww.", ".wwwwwwwwwwwwww.", "wwwwwwwwwwwww.b.",
    "wwwwwwwwwwwww...", "wggggggggggww...", ".gggggggggg.....", ".ww.ww..ww.ww...", ".ww.ww..ww.ww...", ".dd.dd..dd.dd...",
  ], { w: "#f2ecd9", g: "#cfc7b0", h: "#6b5b47", k: "#191713", d: "#3a3128", b: "#d8d0ba" });
  SPR.pig = sprite([
    "...mmmmmmm......", "..ddddddddddm...", ".dddddddddddddd.", "ddddddddddddkdpp", "dddddddddddddwpp", "deeeeeeeeeeddd..",
    ".eeeeeeeeeee....", ".dd.dd..dd.dd...", ".dd.dd..dd.dd...",
  ], { d: "#4d3b33", e: "#6a544b", m: "#231c19", k: "#0c0a09", p: "#e0a093", w: "#f4efe2" });
  SPR.monkey = sprite([
    "......mmmm.", ".....mffffm", ".....mfkfkm", "t....mffffm", "t.....mmmm.", "t....mmmmm.", "t...mmmmmmm", "t...mmfffmm",
    ".t..mmfffmm", ".tt.mmmmmmm", "..ttmm...mm", "....ff...ff",
  ], { m: "#96704e", f: "#edd0a8", k: "#191713", t: "#7a5a3e" });
  SPR.leopard = sprite([
    ".................aa.", "t...............aaaa", "t.aaaaaaaaaaaaaaakaa", "t.asaasaasaasaaaaaan", ".taaasaasaasaasaaa..", "..aasaasaasaasaay...",
    "..ayyyyyyyyyyyya....", "..aa.aa.....aa.aa...", "..aa.aa.....aa.aa...", "..ss.ss.....ss.ss...",
  ], { a: "#eab23c", s: "#4f3416", k: "#0c0a09", n: "#2a1c12", t: "#eab23c", y: "#f7e2a0" });
  const body = ["...hhhh...", "..hhhhhh..", "..hsssss..", "..skssks..", "..ssssss..", "...ssss...", ".rrrrrrrr.", "srrrrrrrrs", "srrrrrrrrs", "s.rrrrrr.s", "..bbbbbb.."];
  const pp = { h: "#3b2a1e", s: "#e9b98c", k: "#191713", r: "#d8483a", b: "#3d5a8a" };
  SPR.you = [sprite([...body, "..bb..bb..", "..bb..bb..", "..ss..ss.."], pp), sprite([...body, "..bb..bb..", "..ss..bb..", "......ss.."], pp), sprite([...body, "..bb..bb..", "..bb..ss..", "..ss......"], pp)];
  SPR.stone = sprite([".ggg..", "gGGGg.", "gGGGGg", ".gggg."], { g: "#8b8c88", G: "#b9bab4" });
  SPR.stick = sprite(["......bb", "....bbb.", "..bbb...", "bbb....."], { b: "#8a6238" });
  SPR.guavaF = sprite([".y.", "yyy", ".y."], { y: "#f1d64f" });
  SPR.figF = sprite([".p.", "ppp", ".p."], { p: "#a2457c" });
  SPR.coconutF = sprite([".cc.", "cccc", "cccc", ".cc."], { c: "#7a5a3a" });
  SPR.carcass = sprite(["..rrrrr...", ".rwrwrwr..", "rrwrwrwrr.", ".rrrrrrrw."], { r: "#a8483c", w: "#f1e9d6" });
  SPR.fence = sprite(["b...b...b...", "bbbbbbbbbbbb", "b...b...b...", "bbbbbbbbbbbb", "b...b...b...", "b...b...b..."], { b: "#9a7244" });
  SPR.firepit = sprite(["..gg.gg...", ".gbbbbbgg.", "gbbkkbbbg.", ".gggggg..."], { g: "#8b8c88", b: "#6a4a2a", k: "#2a211a" });
  SPR.sapling = sprite(["..l..", ".lll.", "l.s.l", "..s..", "..s.."], { l: "#7fd05c", s: "#6a8a3a" });
  // lean-to
  { const rows = []; for (let y = 0; y < 14; y++) { let r = ""; const half = 2 + y * 0.62; for (let x = 0; x < 22; x++) { const d = Math.abs(x - 10.5); r += d > half ? "." : y > 8 && d < 2.6 ? "k" : (x + y) % 4 === 0 ? "s" : y % 3 === 0 ? "L" : "l"; } rows.push(r); } SPR.shelter = sprite(rows, { l: "#5e8c3e", L: "#4a7332", s: "#8a6238", k: "#1d1a14" }); }
  // trees: lumpy canopies shaded from the upper left
  const blob = (g, cx, cy, rx, ry, cols, seed) => {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry, d = nx * nx + ny * ny + (hsh(x + seed, y) - 0.5) * 0.3;
      if (d >= 1) continue;
      const light = -nx * 0.5 - ny * 0.8 + (hsh(x, y + seed) - 0.5) * 0.6;
      g.fillStyle = d > 0.8 ? cols[3] : light > 0.4 ? cols[0] : light > -0.3 ? cols[1] : cols[2];
      g.fillRect(x, y, 1, 1);
    }
  };
  const cv = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  { const c = cv(42, 46), g = c.getContext("2d"); g.fillStyle = "#191713"; g.fillRect(18, 28, 7, 18); g.fillStyle = "#6e4f33"; g.fillRect(19, 28, 5, 17); g.fillStyle = "#8a6642"; g.fillRect(19, 28, 2, 17);
    const cols = ["#5fae4a", "#3f8a3a", "#2c6a30", "#1c3f22"]; blob(g, 12, 20, 11, 9, cols, 3); blob(g, 30, 20, 11, 9, cols, 7); blob(g, 21, 13, 14, 12, cols, 11); SPR.fig = c; SPR.figDots = [[10, 18], [30, 16], [20, 8], [15, 24], [27, 25], [22, 18], [34, 22], [8, 23]]; }
  { const c = cv(30, 36), g = c.getContext("2d"); for (let y = 12; y < 36; y++) { const x = 14 + Math.round(Math.sin((36 - y) / 9) * 2); g.fillStyle = "#191713"; g.fillRect(x - 1, y, 5, 1); g.fillStyle = y % 3 ? "#9a7a52" : "#7c6040"; g.fillRect(x, y, 3, 1); }
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.62; for (let t = 0; t < 13; t++) { const x = 17 + Math.cos(a) * t, y = 11 + Math.sin(a) * t * 0.75 + t * t * 0.035; g.fillStyle = "#1c3f22"; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3); } }
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.62; for (let t = 0; t < 13; t++) { const x = 17 + Math.cos(a) * t, y = 11 + Math.sin(a) * t * 0.75 + t * t * 0.035; g.fillStyle = k % 2 ? "#58a848" : "#7cc65a"; g.fillRect(Math.round(x), Math.round(y), 1, 1); } }
    SPR.palm = c; SPR.palmDots = [[15, 12], [18, 13], [16, 15]]; }
  { const c = cv(16, 13), g = c.getContext("2d"); blob(g, 8, 7, 7.5, 5.5, ["#9bd66a", "#6fb552", "#4f9440", "#254d24"], 5); SPR.guava = c; SPR.guavaDots = [[4, 6], [10, 4], [8, 9], [12, 8]]; }
}

// ---------- size ----------
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  cw = window.innerWidth; ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  Z = cw < 700 ? 2 : 3; TS = A * Z;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
}
window.addEventListener("resize", resize);
const sx = (wx) => Math.round(((wx - cam.x) * TS + cw / 2) * dpr) / dpr;
const sy = (wy) => Math.round(((wy - cam.y) * TS + ch / 2) * dpr) / dpr;

// ---------- the ground ----------
function groundRGB(i, x, y) {
  const s = sim, m = s.moist[i];
  let r, g, b;
  if (s.rock[i]) { r = 134; g = 134; b = 128; }
  else if (s.sand[i]) { r = 234 - m * 30; g = 216 - m * 30; b = 164 - m * 30; }
  else {
    r = 196 - m * 100; g = 166 - m * 92; b = 116 - m * 66;
    const gr = s.grass[i];
    if (gr > 0.03) {
      const hl = s.gh[i]; let gr_, gg, gb;
      if (hl > 0.5) { const k = (hl - 0.5) * 2; gr_ = 196 - 118 * k; gg = 180 - 26 * k; gb = 88 - 22 * k; }
      else { const k = hl * 2; gr_ = 154 + 42 * k; gg = 148 + 32 * k; gb = 124 - 36 * k; }
      const c = clamp(gr * 1.3, 0, 1);
      r += (gr_ - r) * c; g += (gg - g) * c; b += (gb - b) * c;
      if (gr > 0.8 && hl > 0.5) { r -= 8; g -= 6; b -= 6; }
    }
  }
  if (s.dug[i]) { r *= 0.84; g *= 0.84; b *= 0.84; }
  if (s.ash[i]) { const k = (s.ash[i] / 120) * 0.72; r += (52 - r) * k; g += (48 - g) * k; b += (46 - b) * k; }
  const k = (0.8 + 0.2 * clamp(s.h[i] / 11, 0, 1)) * (0.97 + 0.06 * hsh(x, y));
  return [r * k, g * k, b * k];
}
function drawGround(t) {
  const s = sim, x0 = Math.floor(cam.x - cw / 2 / TS) - 1, x1 = Math.ceil(cam.x + cw / 2 / TS), y0 = Math.floor(cam.y - ch / 2 / TS) - 1, y1 = Math.ceil(cam.y + ch / 2 / TS);
  const wave = Math.floor(t * 1.4);
  for (let y = y0; y <= y1; y++) {
    const py = sy(y), ph = sy(y + 1) - py;
    for (let x = x0; x <= x1; x++) {
      const px = sx(x), pw = sx(x + 1) - px;
      if (x < 0 || y < 0 || x >= W || y >= H) { ctx.fillStyle = "#1c5f8c"; ctx.fillRect(px, py, pw, ph); continue; }
      const i = y * W + x;
      if (s.sea[i]) {
        const shore = x > 1 && y > 1 && x < W - 2 && y < H - 2 && !(s.sea[i - 1] && s.sea[i + 1] && s.sea[i - W] && s.sea[i + W] && s.sea[i - 2] && s.sea[i + 2] && s.sea[i - 2 * W] && s.sea[i + 2 * W]);
        ctx.fillStyle = shore ? "#3d9ab0" : "#1c5f8c"; ctx.fillRect(px, py, pw, ph);
        if ((x * 3 + y * 7 + wave) % 13 === 0) { ctx.fillStyle = shore ? "#bfe6e6" : "#3a7fa8"; ctx.fillRect(px + 2 * Z, py + 5 * Z, 5 * Z, Z); }
        continue;
      }
      const c = groundRGB(i, x, y);
      ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; ctx.fillRect(px, py, pw, ph);
      const gr = s.grass[i], wd = s.wv[i];
      if (wd > 0.0025) {
        const a = clamp(0.74 + wd * 1.2, 0.74, 0.95), d = clamp(wd * 1.6, 0, 1);
        ctx.fillStyle = `rgba(${(78 - 40 * d) | 0},${(168 - 70 * d) | 0},${(232 - 52 * d) | 0},${a})`; ctx.fillRect(px, py, pw, ph);
        if ((x * 5 + y * 3 + wave) % 5 === 0) { ctx.fillStyle = "rgba(230,246,255,0.55)"; ctx.fillRect(px + ((hsh(x, y) * 6) | 0) * Z, py + ((hsh(y, x) * 9) | 0) * Z, 4 * Z, Z); }
      } else if (gr > 0.3 && !s.sand[i] && !s.rock[i]) {
        const hl = s.gh[i], h1 = hsh(x, y + 9), h2 = hsh(x + 5, y);
        ctx.fillStyle = hl > 0.5 ? "rgba(30,84,36,0.5)" : "rgba(104,96,60,0.5)";
        ctx.fillRect(px + ((h1 * 9) | 0) * Z, py + ((h2 * 9) | 0) * Z, 2 * Z, Z);
        ctx.fillRect(px + ((h2 * 10) | 0) * Z, py + ((h1 * 7 + 3) | 0) * Z, Z, 2 * Z);
        if (gr > 0.75) { ctx.fillStyle = hl > 0.5 ? "rgba(150,214,110,0.75)" : "rgba(214,204,150,0.7)"; ctx.fillRect(px + ((h1 * 7 + 2) | 0) * Z, py + ((h2 * 6 + 1) | 0) * Z, Z, 3 * Z); ctx.fillRect(px + ((h2 * 6 + 5) | 0) * Z, py + ((h1 * 5 + 6) | 0) * Z, Z, 3 * Z); }
      } else if (s.rock[i]) { ctx.fillStyle = "rgba(60,60,58,0.35)"; ctx.fillRect(px + ((hsh(x, y + 2) * 7) | 0) * Z, py + ((hsh(x + 3, y) * 8) | 0) * Z, 4 * Z, Z); }
      if (s.rooted[i]) { ctx.fillStyle = "rgba(70,48,30,0.55)"; ctx.fillRect(px + 2 * Z, py + 3 * Z, 4 * Z, 2 * Z); ctx.fillRect(px + 6 * Z, py + 7 * Z, 4 * Z, 2 * Z); }
      if (s.dung[i]) { ctx.fillStyle = "#3b2a1c"; ctx.fillRect(px + 5 * Z, py + 6 * Z, 2 * Z, 2 * Z); }
      // relief: a higher neighbour casts an edge, so ditches and banks can be read
      const hh = s.h[i] + (wd > 0.05 ? wd : 0);
      if (y > 0 && !s.sea[i - W]) { const d = s.h[i - W] - hh; if (d > 0.4) { ctx.fillStyle = `rgba(20,14,8,${clamp(0.14 + d * 0.2, 0, 0.5)})`; ctx.fillRect(px, py, pw, 3 * Z); } else if (d < -0.4) { ctx.fillStyle = "rgba(255,244,210,0.2)"; ctx.fillRect(px, py, pw, 2 * Z); } }
      if (x > 0 && !s.sea[i - 1]) { const d = s.h[i - 1] - hh; if (d > 0.4) { ctx.fillStyle = `rgba(20,14,8,${clamp(0.08 + d * 0.15, 0, 0.4)})`; ctx.fillRect(px, py, 2 * Z, ph); } }
      if (s.burn[i]) { const f = (hsh(x + wave, y) * 3) | 0; ctx.fillStyle = "#e4572e"; ctx.fillRect(px + Z, py + (3 + f) * Z, pw - 2 * Z, ph - (3 + f) * Z); ctx.fillStyle = "#f6c544"; ctx.fillRect(px + 3 * Z, py + (6 + f) * Z, pw - 6 * Z, ph - (6 + f) * Z); }
    }
  }
  return [x0, x1, y0, y1];
}

// ---------- things and creatures, sorted by depth ----------
const floats = [], pointers = [], spears = [];
function blit(c, wx, wy, scale, flip, alpha) {
  const w = c.width * Z * scale, h = c.height * Z * scale, x = sx(wx) - w / 2, y = sy(wy) - h;
  if (alpha < 1) ctx.globalAlpha = alpha;
  if (flip) { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0, w, h); ctx.restore(); }
  else ctx.drawImage(c, x, y, w, h);
  if (alpha < 1) ctx.globalAlpha = 1;
}
function shadow(wx, wy, r) { ctx.fillStyle = "rgba(10,14,10,0.28)"; ctx.beginPath(); ctx.ellipse(sx(wx), sy(wy), r * TS, r * TS * 0.42, 0, 0, 6.3); ctx.fill(); }
function icon(wx, wy, text, color) {
  ctx.font = `700 ${7 * Z}px "Pixelify Sans", ui-monospace, monospace`; ctx.textAlign = "center";
  ctx.lineWidth = 3; ctx.strokeStyle = "#14110d"; ctx.strokeText(text, sx(wx), sy(wy)); ctx.fillStyle = color; ctx.fillText(text, sx(wx), sy(wy));
}
function drawWorld(alpha, t, view) {
  const s = sim, p = s.player, [x0, x1, y0, y1] = view, list = [];
  for (let y = Math.max(1, y0 - 1); y <= Math.min(H - 2, y1 + 4); y++) for (let x = Math.max(1, x0 - 3); x <= Math.min(W - 2, x1 + 3); x++) {
    const o = s.objs[s.objAt[y * W + x]]; if (o) list.push({ y: y + 0.85, o });
  }
  for (const a of s.animals) {
    if (a.dead) continue;
    const ax = a.px + (a.x - a.px) * alpha, ay = a.py + (a.y - a.py) * alpha;
    if (ax < x0 - 2 || ax > x1 + 2 || ay < y0 - 1 || ay > y1 + 2) continue;
    list.push({ y: ay, a, ax, ay });
  }
  list.push({ y: p.y, you: true });
  list.sort((u, v) => u.y - v.y);
  for (const e of list) {
    if (e.you) {
      if (p.dead) continue;
      shadow(p.x, p.y, 0.32);
      const fr = p.moving ? 1 + (Math.floor(t * 7) % 2) : 0;
      if (p.asleep) { ctx.globalAlpha = 0.5; }
      blit(SPR.you[fr], p.x, p.y + 0.1, 1, p.face < 0, p.hurtT > 0 ? 0.5 : 1);
      ctx.globalAlpha = 1;
      const hx = sx(p.x + p.face * 0.42), hy = sy(p.y - 0.45);
      if (p.held === "torch") { ctx.fillStyle = "#8a6238"; ctx.fillRect(hx - Z, hy, 2 * Z, 6 * Z); ctx.fillStyle = "#f6c544"; ctx.fillRect(hx - 2 * Z, hy - 4 * Z, 4 * Z, 4 * Z); ctx.fillStyle = "#e4572e"; ctx.fillRect(hx - Z, hy - 6 * Z + ((t * 9) | 0) % 2 * Z, 2 * Z, 3 * Z); }
      else if (p.held === "spear") { ctx.fillStyle = "#191713"; ctx.fillRect(hx - Z, hy - 9 * Z, 3 * Z, 17 * Z); ctx.fillStyle = "#9a7244"; ctx.fillRect(hx, hy - 6 * Z, Z, 14 * Z); ctx.fillStyle = "#c9cac4"; ctx.fillRect(hx, hy - 9 * Z, Z, 3 * Z); }
      else if (p.held === "axe") { ctx.fillStyle = "#9a7244"; ctx.fillRect(hx, hy - 3 * Z, Z, 9 * Z); ctx.fillStyle = "#b9bab4"; ctx.fillRect(hx - Z, hy - 4 * Z, 4 * Z, 3 * Z); }
      else if (p.held === "shovel") { ctx.fillStyle = "#9a7244"; ctx.fillRect(hx, hy - 4 * Z, Z, 11 * Z); ctx.fillStyle = "#6a4a2a"; ctx.fillRect(hx - Z, hy + 6 * Z, 3 * Z, 3 * Z); }
      continue;
    }
    if (e.a) {
      const a = e.a, S = SP[a.sp], young = a.age < S.adult, sc = young ? 0.62 + 0.3 * (a.age / S.adult) : 1, c = SPR[a.sp];
      const moving = Math.abs(a.x - a.px) + Math.abs(a.y - a.py) > 0.005, bob = moving && Math.floor(t * 8 + a.id) % 2 ? -1 / A : 0;
      const sleeping = a.st === "sleep";
      shadow(e.ax, e.ay, 0.5 * sc * (a.sp === "leopard" ? 1.3 : a.sp === "monkey" ? 0.7 : 1));
      const head = (a.st === "graze" || a.st === "root" || a.st === "drink" || a.st === "feed") && !moving ? 1.5 / A : 0;
      blit(c, e.ax, e.ay + 0.12 + bob + (sleeping ? 2 / A : 0) + head * 0.5, sc, a.face < 0, 1);
      const top = e.ay - (c.height / A) * sc - 0.1;
      if (a.st === "flee") icon(e.ax, top, "!", "#ff7a5c");
      else if (sleeping) icon(e.ax + 0.3, top + Math.sin(t * 2 + a.id) * 0.08, "z", "#cfe0ff");
      else if (a.st === "stalk" || a.st === "chase") icon(e.ax, top, a.st === "chase" ? "!!" : "…", "#ffd24a");
      else if (a.st === "drink" && !moving) { ctx.fillStyle = "#8fd3ff"; ctx.fillRect(sx(e.ax) - Z, sy(top) - 3 * Z, 2 * Z, 3 * Z); }
      else if ((a.st === "graze" || a.st === "root" || a.st === "chew" || a.st === "feed") && !moving && Math.floor(t * 3 + a.id) % 2) { ctx.fillStyle = a.st === "feed" ? "#c9584a" : a.st === "root" ? "#8a6238" : "#8fd36a"; ctx.fillRect(sx(e.ax + a.face * 0.5) - Z, sy(e.ay) - 3 * Z, 2 * Z, 2 * Z); }
      if (a.preg > 0 && a.sp !== "leopard") { ctx.fillStyle = "#ff9ec4"; ctx.fillRect(sx(e.ax) - Z, sy(top) - Z, 2 * Z, 2 * Z); }
      continue;
    }
    const o = e.o, ox = o.x + 0.5, oy = o.y + 0.85;
    if (PL[o.k]) {
      if (o.size < 0.18) { blit(SPR.sapling, ox, oy, 1, false, 1); if (o.mine) { ctx.fillStyle = "#f2c44d"; ctx.fillRect(sx(ox) - Z, sy(oy) + Z, 2 * Z, Z); } continue; }
      const c = SPR[o.k], sc = 0.35 + 0.65 * o.size, wT = (c.width / A) * sc, hT = (c.height / A) * sc;
      const behind = o.k !== "guava" && Math.abs(p.x - ox) < wT / 2 && p.y < oy && p.y > oy - hT;
      shadow(ox, oy - 0.05, wT * (o.k === "palm" ? 0.2 : 0.36));
      blit(c, ox, oy, sc, false, behind ? 0.45 : 1);
      const dots = SPR[o.k + "Dots"], n = Math.min(dots.length, Math.floor(o.fruit)), f = SPR[(o.k === "palm" ? "coconut" : o.k) + "F"];
      for (let k = 0; k < n; k++) { const d = dots[k]; ctx.drawImage(f, sx(ox) + (d[0] - c.width / 2) * Z * sc - Z, sy(oy) + (d[1] - c.height) * Z * sc - Z, f.width * Z * 0.8, f.height * Z * 0.8); }
      if (o.chop > 0) icon(ox, oy - hT - 0.1, "x".repeat(Math.min(3, o.chop)), "#f2c44d");
      continue;
    }
    switch (o.k) {
      case "stone": blit(SPR.stone, ox, o.y + 0.8, 1, false, 1); break;
      case "stick": blit(SPR.stick, ox, o.y + 0.8, 1, o.id % 2 === 0, 1); break;
      case "fruit": blit(SPR[o.type + "F"], ox, o.y + 0.75, 1, false, 1); break;
      case "carcass": blit(SPR.carcass, ox, o.y + 0.85, 1, false, 1); break;
      case "fence": blit(SPR.fence, ox, o.y + 1, 1, false, 1); break;
      case "shelter": blit(SPR.shelter, ox, o.y + 1.05, 1, false, 1); break;
      case "fire":
        blit(SPR.firepit, ox, o.y + 0.95, 1, false, 1);
        if (o.fuel > 0) { const f = ((t * 10 + o.id) | 0) % 3, bx = sx(ox), by = sy(o.y + 0.75); ctx.fillStyle = "#e4572e"; ctx.fillRect(bx - 3 * Z, by - (6 + f) * Z, 6 * Z, (6 + f) * Z); ctx.fillStyle = "#f6c544"; ctx.fillRect(bx - 2 * Z, by - (4 + f) * Z, 4 * Z, (4 + f) * Z); ctx.fillStyle = "#fff3c4"; ctx.fillRect(bx - Z, by - 2 * Z, 2 * Z, 2 * Z); }
        break;
    }
  }
  // thrown spears, floating words, and markers that point at something the island just told you
  const now = performance.now();
  for (let k = spears.length - 1; k >= 0; k--) { const q = spears[k], u = (now - q.t0) / 180; if (u > 1) { spears.splice(k, 1); continue; } ctx.strokeStyle = "#f1e9d6"; ctx.lineWidth = Z; const x = q.x0 + (q.x1 - q.x0) * u, y = q.y0 + (q.y1 - q.y0) * u - 0.5, dx = (q.x1 - q.x0), dy = (q.y1 - q.y0), d = Math.hypot(dx, dy) || 1; ctx.beginPath(); ctx.moveTo(sx(x), sy(y)); ctx.lineTo(sx(x - dx / d * 0.9), sy(y - dy / d * 0.9)); ctx.stroke(); }
  ctx.font = `700 ${6 * Z}px "Pixelify Sans", ui-monospace, monospace`; ctx.textAlign = "center";
  for (let k = floats.length - 1; k >= 0; k--) { const f = floats[k], u = (now - f.t0) / 1100; if (u > 1) { floats.splice(k, 1); continue; } ctx.globalAlpha = 1 - u * u; ctx.lineWidth = 3; ctx.strokeStyle = "#14110d"; ctx.strokeText(f.t, sx(f.x), sy(f.y - u * 0.9)); ctx.fillStyle = "#fff6d8"; ctx.fillText(f.t, sx(f.x), sy(f.y - u * 0.9)); ctx.globalAlpha = 1; }
  for (let k = pointers.length - 1; k >= 0; k--) {
    const q = pointers[k]; if (now > q.until) { pointers.splice(k, 1); continue; }
    const px = sx(q.x + 0.5), py = sy(q.y + 0.5), m = 26;
    if (px > m && px < cw - m && py > m + 60 && py < ch - 130) { ctx.strokeStyle = "#f2c44d"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, TS * (0.8 + 0.25 * Math.sin(now / 200)), 0, 6.3); ctx.stroke(); }
    else { const ex = clamp(px, m, cw - m), ey = clamp(py, m + 70, ch - 140), a = Math.atan2(py - ey, px - ex); ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.fillStyle = "#f2c44d"; ctx.strokeStyle = "#14110d"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  }
  if (auto) { ctx.strokeStyle = "rgba(255,246,216,0.8)"; ctx.lineWidth = 2; ctx.strokeRect(sx(auto.tx) + 2, sy(auto.ty) + 2, TS - 4, TS - 4); }
}

// ---------- night, lights, rain ----------
const nc = document.createElement("canvas"), nctx = nc.getContext("2d");
function drawNight(t) {
  const s = sim, p = s.player, n = s.night, hr = s.hour;
  const dusk = hr > 17 && hr < 20 ? Math.sin(((hr - 17) / 3) * Math.PI) : hr > 4.5 && hr < 7 ? Math.sin(((hr - 4.5) / 2.5) * Math.PI) : 0;
  if (dusk > 0) { ctx.fillStyle = `rgba(255,130,50,${0.14 * dusk})`; ctx.fillRect(0, 0, cw, ch); }
  if (s.rainAt(p.x, p.y)) {
    ctx.fillStyle = "rgba(40,60,80,0.18)"; ctx.fillRect(0, 0, cw, ch); ctx.strokeStyle = "rgba(200,225,255,0.5)"; ctx.lineWidth = 1; ctx.beginPath();
    for (let k = 0; k < 70; k++) { const x = (hsh(k, 1) * cw + t * 90) % cw, y = (hsh(k, 2) * ch + t * 700) % ch; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 12); } ctx.stroke();
  }
  if (n <= 0.02) return;
  const q = 4, w = Math.ceil(cw / q), h = Math.ceil(ch / q);
  if (nc.width !== w || nc.height !== h) { nc.width = w; nc.height = h; }
  nctx.globalCompositeOperation = "source-over"; nctx.clearRect(0, 0, w, h); nctx.fillStyle = `rgba(6,9,30,${0.84 * n})`; nctx.fillRect(0, 0, w, h);
  nctx.globalCompositeOperation = "destination-out";
  const light = (wx, wy, r, k) => { const x = sx(wx) / q, y = sy(wy) / q, R = (r * TS) / q; if (x < -R || y < -R || x > w + R || y > h + R) return; const g = nctx.createRadialGradient(x, y, R * 0.15, x, y, R); g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(1, "rgba(0,0,0,0)"); nctx.fillStyle = g; nctx.fillRect(x - R, y - R, R * 2, R * 2); };
  light(p.x, p.y - 0.4, p.held === "torch" ? 6.5 + Math.sin(t * 9) * 0.2 : 2.6, p.held === "torch" ? 0.95 : 0.55);
  for (const f of s.fires) if (f.fuel > 0) light(f.x + 0.5, f.y + 0.4, 7 + Math.sin(t * 8 + f.id) * 0.3, 0.97);
  for (let k = 0; k < s.burning.length; k += 3) { const i = s.burning[k]; light((i % W) + 0.5, ((i / W) | 0) + 0.5, 4, 0.9); }
  ctx.imageSmoothingEnabled = true; ctx.drawImage(nc, 0, 0, w * q, h * q); ctx.imageSmoothingEnabled = false;
}

// ---------- maps ----------
const mapC = document.createElement("canvas"); mapC.width = W; mapC.height = H;
const mapX = mapC.getContext("2d"), mapI = mapX.createImageData(W, H);
function paintMap() {
  const s = sim, d = mapI.data;
  for (let i = 0; i < N; i++) {
    let r = 30, g = 40, b = 48;
    if (s.seen[i]) {
      if (s.sea[i]) { r = 28; g = 96; b = 140; }
      else if (s.wv[i] > 0.0025) { r = 110; g = 190; b = 235; }
      else { const c = groundRGB(i, i % W, (i / W) | 0); r = c[0]; g = c[1]; b = c[2]; const o = s.objs[s.objAt[i]]; if (o && PL[o.k] && o.size > 0.5) { r = 30; g = 84; b = 40; } else if (o && (o.k === "fire" || o.k === "shelter")) { r = 255; g = 150; b = 60; } }
    }
    const k = i * 4; d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255;
  }
  mapX.putImageData(mapI, 0, 0);
}
function drawMini() {
  const m = $("mini").getContext("2d"), p = sim.player; m.imageSmoothingEnabled = false;
  m.fillStyle = "#10161c"; m.fillRect(0, 0, 96, 96);
  m.drawImage(mapC, (p.x | 0) - 48, (p.y | 0) - 48, 96, 96, 0, 0, 96, 96);
  for (const s of sim.sites) { const x = s.x - (p.x | 0) + 48, y = s.y - (p.y | 0) + 48; if (x > 1 && y > 1 && x < 94 && y < 94) { m.fillStyle = "#f2c44d"; m.fillRect(x - 1, y - 1, 3, 3); } }
  m.fillStyle = "#fff"; m.fillRect(47, 47, 3, 3); m.fillStyle = "#d8483a"; m.fillRect(48, 48, 1, 1);
}
function openMap() {
  mapOpened = true; paintMap();
  const b = $("big").getContext("2d"), p = sim.player, k = 2; b.imageSmoothingEnabled = false; b.drawImage(mapC, 0, 0, 512, 512);
  b.font = '700 13px "Pixelify Sans", ui-monospace, monospace'; b.textAlign = "center";
  for (const s of sim.sites) { b.fillStyle = "#14110d"; b.fillRect(s.x * k - 8, s.y * k - 8, 16, 16); b.fillStyle = "#f2c44d"; b.fillText(String(s.id), s.x * k, s.y * k + 5); }
  b.fillStyle = "#fff"; b.fillRect(p.x * k - 4, p.y * k - 4, 8, 8); b.fillStyle = "#d8483a"; b.fillRect(p.x * k - 2, p.y * k - 2, 4, 4);
  const J = $("journal"); J.innerHTML = "";
  if (!sim.sites.length) J.innerHTML = '<p class="cap">Nothing yet. Dig, dam, plant, fell, burn or hunt, and the island will answer here.</p>';
  const label = { flood: "tiles flooded", dry: "water tiles gone dry", wet: "tiles turned wet", green: "tiles turned green", wither: "tiles withered", tall: "tiles grown tall", sprout: "seedlings", burn: "tiles burned", eat: "animal meals", drink: "animal drinks" };
  for (const s of sim.sites.slice().reverse()) {
    const el = document.createElement("div"); el.className = "site";
    const counts = Object.keys(label).filter((c) => s.n[c]).map((c) => `${s.n[c]} ${label[c]}`).join(", ");
    el.innerHTML = `<b>${s.id}. ${SITE_NAME[s.kind]}</b> <span>made on day ${s.day}, ${where(s.x, s.y) || "right here"}</span>` + (s.log.length ? "<ul>" + s.log.map((l) => `<li>Day ${l.day}: ${l.t}</li>`).join("") + "</ul>" : '<div class="counts">Nothing has followed yet. Give it time.</div>') + (counts ? `<div class="counts">So far: ${counts}.</div>` : "");
    J.appendChild(el);
  }
  const c = sim.counts(), st = sim.stats, sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  $("notes").textContent = `Alive on the whole island now (a prototype aid, not something a castaway would know): ${c.goat} goats, ${c.pig} wild pigs, ${c.monkey} monkeys, ${c.leopard} leopards. Since you woke: ${sum(st.born)} births, ${sum(st.died)} deaths, ${st.kills} leopard kills, ${st.sprouts} new seedlings.`;
  $("map").hidden = false;
}
function where(x, y) {
  const p = sim.player, dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d < 9) return "";
  const a = Math.atan2(dy, dx), dirs = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
  return `${Math.round(d)} steps ${dirs[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]}`;
}

// ---------- panels and the bar of things you carry ----------
const ITEMS = [
  ["hand", "Hand", "Tap things to pick them up, water to drink, grass to pull fibre."],
  ["axe", "Axe", "Tap a bush or tree to chop it down."],
  ["spear", "Spear", "Tap an animal within five steps to throw."],
  ["shovel", "Dig", "Tap ground to dig it half a step lower. Water only runs downhill: where it stops, dig deeper."],
  ["earth", "Earth", "Tap ground or shallow water to raise it. A wall across a stream is a dam."],
  ["torch", "Torch", "Lights your way. Tap dry grass to set it alight."],
  ["shell", "Shell", "Tap water to fill. Tap soil or a plant to pour. Tap Shell again to drink."],
  ["guava", "Guava", "Tap again to eat."], ["fig", "Fig", "Tap again to eat."], ["coconut", "Coconut", "Tap again to eat, or tap sand to plant a palm."],
  ["meat", "Raw meat", "Tap a burning campfire to cook it. Tap again to eat it raw."], ["cooked", "Meat", "Tap again to eat."],
  ["seed_guava", "Guava seed", "Tap moist soil to plant."], ["seed_fig", "Fig seed", "Tap moist soil near water to plant."],
  ["fire", "Campfire", "Tap ground to build it."], ["fence", "Fence", "Tap ground to set a piece. Tap a piece to take it back."], ["shelter", "Lean-to", "Tap ground to build it."],
];
let barSig = "";
function refreshBar() {
  const p = sim.player, inv = p.inv, have = [];
  for (const [id, name, hint] of ITEMS) {
    const tool = id in { hand: 1, axe: 1, spear: 1, shovel: 1, torch: 1, shell: 1 };
    if (tool ? !p.tools[id] : !(inv[id] > 0)) continue;
    have.push([id, name, id === "shell" ? `${p.shell}/3` : tool ? "" : String(inv[id]), hint]);
  }
  if (!have.some((h) => h[0] === p.held)) p.held = "hand";
  const sig = have.map((h) => h[0] + h[2]).join("|") + p.held;
  if (sig !== barSig) {
    barSig = sig; const bar = $("hotbar"); bar.innerHTML = "";
    have.forEach(([id, name, n], k) => { const b = document.createElement("button"); b.type = "button"; b.dataset.item = id; if (id === p.held) b.className = "on"; b.innerHTML = `${name}<small>${n || (k < 9 ? k + 1 : "")}</small>`; bar.appendChild(b); });
  }
  const cur = ITEMS.find((i) => i[0] === p.held);
  $("hint").textContent = p.asleep ? "" : cur ? cur[2] : "";
  $("res").innerHTML = `<span>Wood <b>${inv.wood}</b></span><span>Stone <b>${inv.stone}</b></span><span>Grass <b>${inv.fiber}</b></span>`;
}
function pick(id) {
  const p = sim.player;
  if (p.held === id) { if (FOOD[id]) sim.eat(id); else if (id === "shell") sim.drinkShell(); }
  else p.held = id;
  refreshBar();
}
$("hotbar").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) pick(b.dataset.item); });
const COSTNAME = { wood: "wood", stone: "stone", fiber: "grass", coconut: "coconut" };
function openCraft() {
  const R = $("recipes"), inv = sim.player.inv; R.innerHTML = "";
  for (const r of RECIPES) {
    const owned = r.tool && sim.player.tools[r.id], can = Object.keys(r.cost).every((k) => inv[k] >= r.cost[k]);
    const el = document.createElement("div"); el.className = "recipe";
    el.innerHTML = `<b>${r.name}</b><span class="cost">${Object.keys(r.cost).map((k) => `<span class="${inv[k] >= r.cost[k] ? "" : "no"}">${r.cost[k]} ${COSTNAME[k]} (have ${inv[k]})</span>`).join(", ")}</span><p>${r.text}</p><button type="button" data-r="${r.id}" ${owned || !can ? "disabled" : ""}>${owned ? "Have" : "Make"}</button>`;
    R.appendChild(el);
  }
  $("craft").hidden = false;
}
$("recipes").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && sim.craft(b.dataset.r)) { toast(`Made: ${RECIPES.find((r) => r.id === b.dataset.r).name}.`, "you"); openCraft(); refreshBar(); } });
$("craftBtn").addEventListener("click", () => ($("craft").hidden ? openCraft() : ($("craft").hidden = true)));
$("mapBtn").addEventListener("click", () => ($("map").hidden ? openMap() : ($("map").hidden = true)));
document.addEventListener("click", (e) => { const c = e.target.dataset && e.target.dataset.close; if (c) $(c).hidden = true; });

function toast(t, c, x, y) {
  const el = document.createElement("div"); el.className = c || ""; let w = "";
  if (x !== undefined && c === "eco") { w = where(x, y); pointers.push({ x, y, until: performance.now() + 12000 }); }
  el.textContent = t + (w ? ` (${w})` : "");
  const T = $("toasts"); T.appendChild(el); while (T.children.length > 5) T.firstChild.remove();
  setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 900); }, c === "eco" ? 11000 : 6500);
}
const GOALS = [
  [(s) => { const w = s.waterNear(s.player.x, s.player.y), d = w ? where(w.x, w.y) : ""; return `Find fresh water and drink. ${d ? "A stream runs " + d + "." : "It is right here."} Walk to it and tap the water.`; }, (s) => s.goal.drank > 0],
  ["Pick up 2 sticks and 2 stones, pull 2 grass, then open Craft and make a stone axe.", (s) => s.player.tools.axe],
  ["Eat. Guava bushes and fig trees carry fruit; coconuts lie under palms.", (s) => s.goal.ate > 0],
  ["Craft a campfire and set it down before dark. Leopards hunt at night.", (s) => s.goal.fire],
  ["Build a lean-to and sleep through a night in it.", (s) => s.goal.slept > 0],
  ["Craft a digging stick. Dig a ditch leading off a stream and see where the water goes.", (s) => s.sites.some((x) => x.kind === "ditch" && x.n.flood >= 2)],
  ["Open the Map to read what your work has changed.", () => mapOpened],
  ["The island is yours. Try a dam, a planting, a hunt, a fire in the dry season. Watch what follows.", () => false],
];
let goalK = 0;
const goalText = () => (typeof GOALS[goalK][0] === "function" ? GOALS[goalK][0](sim) : GOALS[goalK][0]);
function refreshHUD() {
  const s = sim, p = s.player;
  const bar = (name, v, bad) => `<div class="need">${name}<div class="bar"><i class="${v < 20 ? "bad" : v < 40 ? "warn" : ""}" style="width:${clamp(v, 0, 100)}%"></i></div></div>`;
  $("stats").innerHTML = bar("Health", p.hp) + bar("Food", 100 - p.hunger) + bar("Water", 100 - p.thirst) + bar("Rest", p.energy);
  const hr = s.hour, hh = Math.floor(hr), mm = Math.floor((hr - hh) * 6) * 10;
  $("clock").textContent = `Day ${s.dayNum} \u00b7 ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} \u00b7 ${s.night > 0.6 ? "Night" : hr >= 17.5 && hr < 20 ? "Dusk" : hr < 7 ? "Dawn" : "Day"} \u00b7 ${s.season}`;
  while (goalK < GOALS.length - 1 && GOALS[goalK][1](s)) { goalK++; if (started) toast("Done. Next: " + goalText(), "you"); }
  $("goal").hidden = !started; $("goal").innerHTML = `<b>Goal</b> ${goalText()}`;
  $("sleeping").hidden = !p.asleep;
  refreshBar();
}
let warned = {};
function warn() {
  const p = sim.player, w = (k, on, t) => { if (on && !warned[k]) { warned[k] = 1; toast(t, "bad"); } else if (!on) warned[k] = 0; };
  w("thirst", p.thirst > 75, "You are very thirsty. Find fresh water."); w("hunger", p.hunger > 75, "You are very hungry."); w("rest", p.energy < 12, "You are worn out and slow. Sleep in a lean-to.");
  w("dusk", sim.hour > 18 && sim.hour < 19, "The sun is going down. Light and fire keep the leopard off.");
  w("dryseason", sim.dry > 0.5, "The rains have stopped. Streams will shrink and the grass will yellow.");
  w("wetseason", sim.dry < 0.5 && sim.dayNum > 2, "The rains are back.");
}

// ---------- input ----------
const keys = {}; let joy = null, auto = null, faceX = 1, faceY = 0;
function toWorld(cx, cy) { return [(cx - cw / 2) / TS + cam.x, (cy - ch / 2) / TS + cam.y]; }
function tap(wx, wy) {
  const s = sim, p = s.player; if (p.dead || p.asleep) return;
  if (p.held === "spear") {
    let best = null, bd = 1.5;
    for (const a of s.animals) { if (a.dead) continue; const d = Math.hypot(a.x - wx, a.y - 0.4 - wy); if (d < bd) { bd = d; best = a; } }
    if (best) { const d = Math.hypot(best.x - p.x, best.y - p.y); if (d <= 5.6) { p.face = best.x > p.x ? 1 : -1; s.throwSpear(best); return; } toast("Too far to throw. Get within five steps.", "you"); return; }
  }
  const tx = Math.floor(wx), ty = Math.floor(wy);
  if (Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y) <= 1.9) { p.face = tx + 0.5 > p.x ? 1 : -1; s.useAt(tx, ty); }
  else auto = { tx, ty, t: 0, lx: p.x, ly: p.y };
}
canvas.addEventListener("pointerdown", (e) => { if (!started) return; canvas.setPointerCapture(e.pointerId); joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), moved: false }; });
canvas.addEventListener("pointermove", (e) => { if (joy && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; if (Math.hypot(joy.x - joy.x0, joy.y - joy.y0) > 12) { joy.moved = true; auto = null; } } });
const up = (e) => { if (!joy || e.pointerId !== joy.id) return; const j = joy; joy = null; if (!j.moved && performance.now() - j.t0 < 600) { const [wx, wy] = toWorld(j.x0, j.y0); tap(wx, wy); } };
canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", () => (joy = null));
window.addEventListener("keydown", (e) => {
  if (!started || e.metaKey || e.ctrlKey) return;
  const k = e.key.toLowerCase(); keys[k] = true;
  if (k === "e" || k === " ") { const p = sim.player, tx = Math.floor(p.x + faceX * 0.9), ty = Math.floor(p.y + faceY * 0.9); sim.useAt(tx, ty); e.preventDefault(); }
  else if (k === "c") $("craftBtn").click(); else if (k === "m") $("mapBtn").click();
  else if (k === "escape") { $("craft").hidden = true; $("map").hidden = true; }
  else if (k >= "1" && k <= "9") { const b = $("hotbar").children[+k - 1]; if (b) pick(b.dataset.item); }
  if (k.startsWith("arrow")) e.preventDefault();
});
window.addEventListener("keyup", (e) => (keys[e.key.toLowerCase()] = false));
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; joy = null; });
function movePlayer(dt) {
  const s = sim, p = s.player; let dx = 0, dy = 0;
  if (keys.a || keys.arrowleft) dx -= 1; if (keys.d || keys.arrowright) dx += 1; if (keys.w || keys.arrowup) dy -= 1; if (keys.s || keys.arrowdown) dy += 1;
  if (dx || dy) auto = null;
  if (joy && joy.moved) { const jx = joy.x - joy.x0, jy = joy.y - joy.y0, d = Math.hypot(jx, jy), k = Math.min(1, d / 46); dx = (jx / d) * k; dy = (jy / d) * k; }
  if (auto && !dx && !dy) {
    const ax = auto.tx + 0.5 - p.x, ay = auto.ty + 0.5 - p.y, d = Math.hypot(ax, ay);
    if (d <= 1.5) { p.face = ax > 0 ? 1 : -1; s.useAt(auto.tx, auto.ty); auto = null; }
    else { dx = ax / d; dy = ay / d; auto.t += dt; if (auto.t > 0.6) { if (Math.hypot(p.x - auto.lx, p.y - auto.ly) < 0.3) auto = null; else { auto.t = 0; auto.lx = p.x; auto.ly = p.y; } } }
  }
  const d = Math.hypot(dx, dy);
  p.moving = d > 0.05 && !p.asleep && !p.dead;
  if (p.moving) { if (d > 1) { dx /= d; dy /= d; } faceX = dx / (d > 1 ? 1 : d); faceY = dy / (d > 1 ? 1 : d); s.playerMove(dx, dy, dt); }
}

// ---------- the loop ----------
let last = 0, acc = 0, hudT = 0, mapT = 0, tsec = 0;
function drain() {
  for (const e of sim.out) {
    if (e.k === "toast") toast(e.t, e.c, e.x, e.y);
    else if (e.k === "float") floats.push({ x: e.x, y: e.y, t: e.t, t0: performance.now() });
    else if (e.k === "spear") spears.push({ ...e, t0: performance.now() });
    else if (e.k === "call" && Math.hypot(e.x - sim.player.x, e.y - sim.player.y) < 18) { floats.push({ x: e.x, y: e.y - 1.2, t: "kra! kra!", t0: performance.now() }); if (!warned.call) { warned.call = 1; toast("Monkeys are screaming an alarm. A leopard is near them.", "eco", e.x, e.y); setTimeout(() => (warned.call = 0), 30000); } }
    else if (e.k === "dead") { const why = { leopard: "A leopard killed you.", thirst: "You died of thirst.", hunger: "You starved.", fire: "You burned in the fire." }[e.cause] || "You died."; $("deadText").textContent = `${why} You lasted until day ${sim.dayNum}.`; $("dead").hidden = false; }
  }
  sim.out.length = 0;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; tsec += dt;
  if (!sim) return;
  const p = sim.player;
  if (started) {
    movePlayer(dt);
    acc += dt * 10 * (p.asleep ? 40 : 1);
    const t0 = performance.now(); let n = 0;
    while (acc >= 1 && n < 60) { sim.step(); acc -= 1; n++; if (sim.out.length) drain(); if (performance.now() - t0 > 14) { acc = Math.min(acc, 1); break; } }
  }
  cam.x += (p.x - cam.x) * Math.min(1, dt * 8); cam.y += (p.y - 0.5 - cam.y) * Math.min(1, dt * 8);
  const view = drawGround(tsec);
  drawWorld(started ? clamp(acc, 0, 1) : 1, tsec, view);
  drawNight(tsec);
  if (joy && joy.moved) { ctx.strokeStyle = "rgba(255,246,216,0.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(joy.x0, joy.y0, 46, 0, 6.3); ctx.stroke(); const jx = joy.x - joy.x0, jy = joy.y - joy.y0, d = Math.hypot(jx, jy), k = Math.min(46, d) / (d || 1); ctx.fillStyle = "rgba(255,246,216,0.5)"; ctx.beginPath(); ctx.arc(joy.x0 + jx * k, joy.y0 + jy * k, 16, 0, 6.3); ctx.fill(); }
  if (now - hudT > 250) { hudT = now; refreshHUD(); if (started) warn(); }
  if (now - mapT > 1500) { mapT = now; paintMap(); drawMini(); }
}

function boot() {
  buildSprites(); resize();
  const go = $("go"); go.disabled = true; go.firstElementChild.textContent = "Growing the island...";
  setTimeout(() => {
    sim = new Sim(1); cam.x = sim.player.x; cam.y = sim.player.y;
    go.disabled = false; go.firstElementChild.textContent = "Wake up";
    window.game = { sim, cam, run(n) { for (let k = 0; k < n; k++) { sim.step(); } drain(); }, start() { go.click(); }, tap(tx, ty) { tap(tx + 0.5, ty + 0.5); }, use(tx, ty) { sim.player.cd = 0; sim.useAt(tx, ty); drain(); }, tp(x, y) { sim.player.x = x + 0.5; sim.player.y = y + 0.5; cam.x = x; cam.y = y; sim.reveal(); }, pick, openMap, openCraft, refresh() { refreshHUD(); paintMap(); drawMini(); } };
    requestAnimationFrame(frame);
  }, 30);
  go.addEventListener("click", () => { started = true; $("start").hidden = true; last = performance.now(); toast("You wake on the sand, thirsty.", "you"); });
  $("again").addEventListener("click", () => { sim.respawn(); $("dead").hidden = true; cam.x = sim.player.x; cam.y = sim.player.y; });
}
boot();
