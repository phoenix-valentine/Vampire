// Living Island: the page. Drawing, input and panels. All rules live in sim.js.
import { Sim, W, H, DAY, YEAR_DAYS, WET_DAYS, PARAMS, PLANTS, SPECIES, SPECIES_LIST } from "./sim.js";

const $ = (id) => document.getElementById(id);
const cv = $("c"), ctx = cv.getContext("2d");
const SERIES = { goat: "#3987e5", monkey: "#199e70", leopard: "#c98500", pig: "#d55181" };
const PLURAL = { goat: "Goats", pig: "Pigs", monkey: "Monkeys", leopard: "Leopards" };
const ZOOMS = [3, 4, 6, 8, 12, 16, 24, 32];

let sim = new Sim(1);
let mode = "watch"; // "watch" or "cast"
let tool = "look", plantType = "fig", addType = "goat", overlay = "none";
let speed = 1, paused = true, acc = 0, last = performance.now(), dirty = true, lastPaint = 0;
let cw = 0, ch = 0, dpr = 1;
const cam = { x: W / 2, y: H / 2, z: 8 };
let sel = null, follow = false, pending = null, hover = null;
const fx = [], ticker = [];
const keys = new Set();
let joy = null;

// ---------- sprites, drawn in code ----------
const PAL = { w: "#efe9d8", W: "#cfc7b2", k: "#2b211c", d: "#8d7c67", b: "#5b4737", B: "#463528", p: "#d39a94", m: "#93775a", f: "#e2c4a4", t: "#6f573f", y: "#dba94a", Y: "#b98630", s: "#4f361c", h: "#3a2a20", n: "#e3ab7c", r: "#d04a3c", l: "#2e3c5e", o: "#f08a2c", e: "#ffd75a", R: "#c8402a", x: "#e8e2d2", g: "#6cc04f", G: "#2f7a37", c: "#7b5a3a" };
function mk(rows) {
  const c = document.createElement("canvas");
  c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext("2d");
  rows.forEach((row, yy) => { for (let xx = 0; xx < row.length; xx++) { const q = row[xx]; if (q === ".") continue; x.fillStyle = PAL[q]; x.fillRect(xx, yy, 1, 1); } });
  const f = document.createElement("canvas");
  f.width = c.width; f.height = c.height;
  const fxx = f.getContext("2d");
  fxx.translate(c.width, 0); fxx.scale(-1, 1); fxx.drawImage(c, 0, 0);
  c.flip = f;
  return c;
}
const SPR = {
  goat: mk(["......k.k.", "......www.", ".wwwwwwkw.", "wwwwwwwww.", "wWwwwwWw..", ".d.d.d.d.."]),
  pig: mk(["..bbbbb...", ".bbbbbbbk.", "bbbbbbbbbp", ".BbbbbBb..", ".k.k.k.k.."]),
  monkey: mk(["t...mmm.", "t..mfkf.", "t..mmfm.", ".tmmmm..", "..mmmm..", "..m..m.."]),
  leopard: mk([".........yy.", "t..yyyyyyyky", "t.ysysysyyy.", ".tyyyyyyyy..", "..Y.Y..Y.Y.."]),
  player: mk([".hhh.", ".nnn.", "rrrrr", "nrrrn", ".rrr.", ".l.l.", ".l.l."]),
  carcass: mk(["x.xRx.", "RxxxRx", ".x.x.."]),
  fire1: mk(["..o..", ".oeo.", "oeeeo", "oeReo", ".RRR."]),
  fire2: mk([".o...", ".oo..", "oeeo.", "oeeeo", ".RoR."]),
  sprout: mk(["g.g", ".g.", ".G."]),
  snag: mk(["c..c", ".cc.", ".c..", ".c.."]),
};
const DOT = { goat: "#f4efe0", pig: "#4a372a", monkey: "#a8855f", leopard: "#f0b93a" };
const LEAF = {
  fig: [["#1d5529", "#2c7435", "#479645"], ["#55682a", "#7f8d3a", "#a5aa50"], ["#6c6450", "#89816a", "#a29a84"]],
  guava: [["#3a6a2a", "#5b9240", "#83b85c"], ["#6b7430", "#959a44", "#b9b85e"], ["#75705a", "#938c74", "#aba48c"]],
  palm: [["#24663a", "#3a8c4c", "#62b06a"], ["#5f7334", "#8a9a48", "#aebb62"], ["#6e6a52", "#8b866c", "#a5a088"]],
};
const FRUIT = { fig: "#8d2f6b", guava: "#f3d766", palm: "#5e4024" };
const SIZE = { fig: [5, 9, 13], guava: [3, 5, 7], palm: [5, 7, 11] };
const canopies = {};
function hash2(x, y) { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967296; }
function canopy(type, stage, hi) {
  const key = type + stage + hi;
  if (canopies[key]) return canopies[key];
  const s = SIZE[type][stage], c = document.createElement("canvas"), cols = LEAF[type][hi];
  c.width = c.height = s;
  const x = c.getContext("2d"), r = s / 2;
  for (let py = 0; py < s; py++) for (let px = 0; px < s; px++) {
    const dx = px + 0.5 - r, dy = py + 0.5 - r, d = Math.hypot(dx, dy), n = hash2(px + stage * 31, py + type.length * 17);
    let on, lum;
    if (type === "palm") {
      const a = Math.atan2(dy, dx), frond = Math.abs(Math.sin(a * 4));
      on = d < r && (d < 1.6 || frond > 0.55 - d * 0.02);
      lum = d < 1.3 ? -1 : (dx + dy) / r + (n - 0.5) * 0.6;
    } else {
      on = d < r * (0.8 + 0.22 * n);
      lum = (dx + dy) / r + (n - 0.5) * 0.9;
    }
    if (!on) continue;
    x.fillStyle = lum === -1 ? PAL.c : lum < -0.35 ? cols[2] : lum > 0.45 ? cols[0] : cols[1];
    x.fillRect(px, py, 1, 1);
  }
  return (canopies[key] = c);
}

// ---------- terrain picture: four art pixels per tile ----------
const TS = 4, TW = W * TS;
const terr = document.createElement("canvas");
terr.width = terr.height = TW;
const tctx = terr.getContext("2d"), img = tctx.createImageData(TW, TW), px32 = new Uint32Array(img.data.buffer);
const noise = new Uint8Array(TW * TW + 8);
{ let s = 12345; for (let i = 0; i < noise.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; noise[i] = s >>> 24; } }
function rgb(r, g, b, k) {
  r = (r * k) | 0; g = (g * k) | 0; b = (b * k) | 0;
  return (255 << 24) | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r);
}
function paintTerrain(x0, y0, x1, y1, now) {
  const { h, water, moist, fert, grass, gh, sea, sand, rock, ash, dug, fear, hum } = sim;
  const phase = (now / 300) | 0;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W - 1, x1); y1 = Math.min(H - 1, y1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x, base = y * TS * TW + x * TS;
    if (sea[i]) {
      const d = Math.min(1, -h[i] / 2.6);
      const shore = x > 0 && y > 0 && x < W - 1 && y < H - 1 && (!sea[i - 1] || !sea[i + 1] || !sea[i - W] || !sea[i + W]);
      const c0 = rgb(70 - 46 * d, 180 - 96 * d, 196 - 62 * d, 1), c1 = shore ? rgb(190, 232, 232, 1) : rgb(70 - 46 * d, 180 - 96 * d, 196 - 62 * d, 1.12);
      for (let sy = 0; sy < TS; sy++) for (let sx = 0; sx < TS; sx++) {
        const idx = base + sy * TW + sx, n = noise[idx];
        px32[idx] = ((n + phase) & (shore ? 3 : 31)) === 0 ? c1 : c0;
      }
      continue;
    }
    const lit = h[i + 1] - h[i - 1] + (h[i + W] - h[i - W]);
    let k = 1 + Math.max(-0.22, Math.min(0.22, lit * 0.07));
    let r, g, b;
    const m = moist[i];
    if (sand[i]) { r = 226; g = 208; b = 152; }
    else if (rock[i]) { r = 132; g = 128; b = 120; }
    else { r = 180 - 72 * m; g = 144 - 64 * m; b = 100 - 48 * m; }
    if (ash[i]) { const a = (ash[i] / 200) * 0.8; r += (58 - r) * a; g += (54 - g) * a; b += (52 - b) * a; }
    if (dug[i]) k *= 0.88;
    let c0 = rgb(r, g, b, k), c1 = rgb(r, g, b, k * 0.93), c2 = 0, c3 = 0, cover = 0, wA = 0, w0 = 0, w1 = 0;
    const g0 = grass[i];
    if (g0 > 0.03) {
      cover = Math.min(255, (g0 * 1.25 + 0.12) * 255) | 0;
      const hl = gh[i];
      let gr, gg, gb;
      if (hl > 0.5) { const q = (hl - 0.5) * 2; gr = 192 - 110 * q; gg = 180 - 28 * q; gb = 86 - 26 * q; }
      else { const q = hl * 2; gr = 150 + 42 * q; gg = 144 + 36 * q; gb = 124 - 38 * q; }
      const lush = g0 > 0.6;
      c2 = rgb(gr, gg, gb, k * (lush ? 0.9 : 1)); c3 = rgb(gr, gg, gb, k * (lush ? 0.76 : 0.88));
    }
    const w = water[i];
    if (w > 0.004) {
      wA = w > 0.03 ? 255 : (((w - 0.004) / 0.026) * 190 + 65) | 0;
      const d = Math.min(1, w / 0.5);
      w0 = rgb(98 - 54 * d, 174 - 66 * d, 218 - 40 * d, 1); w1 = rgb(190, 226, 240, 1);
    }
    if (overlay !== "none") {
      let v, a, bcol;
      if (overlay === "moist") { v = m; a = [70, 48, 28]; bcol = [70, 170, 255]; }
      else if (overlay === "fert") { v = fert[i]; a = [46, 40, 34]; bcol = [240, 206, 70]; }
      else if (overlay === "fear") { v = Math.min(1, fear[i] * 1.5); a = [40, 44, 44]; bcol = [255, 70, 50]; }
      else { v = hum[(y >> 3) * (W >> 3) + (x >> 3)]; a = [40, 46, 46]; bcol = [90, 236, 200]; }
      c0 = c1 = c2 = c3 = rgb(a[0] + (bcol[0] - a[0]) * v, a[1] + (bcol[1] - a[1]) * v, a[2] + (bcol[2] - a[2]) * v, k);
    }
    for (let sy = 0; sy < TS; sy++) for (let sx = 0; sx < TS; sx++) {
      const idx = base + sy * TW + sx, n = noise[idx];
      let c = cover && n < cover ? ((n >> 3) & 1 ? c2 : c3) : n & 2 ? c0 : c1;
      if (wA && noise[idx + 5] < wA) c = ((n + phase) & 15) === 0 ? w1 : w0;
      px32[idx] = c;
    }
  }
  tctx.putImageData(img, 0, 0, x0 * TS, y0 * TS, (x1 - x0 + 1) * TS, (y1 - y0 + 1) * TS);
}

// ---------- view ----------
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cw = cv.clientWidth; ch = cv.clientHeight;
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  dirty = true;
}
const sx = (wx) => (wx - cam.x) * cam.z + cw / 2;
const sy = (wy) => (wy - cam.y) * cam.z + ch / 2;
function setZoom(z, ax = cw / 2, ay = ch / 2) {
  z = Math.max(2.5, Math.min(40, z));
  const wx = cam.x + (ax - cw / 2) / cam.z, wy = cam.y + (ay - ch / 2) / cam.z;
  cam.z = z;
  cam.x = wx - (ax - cw / 2) / z; cam.y = wy - (ay - ch / 2) / z;
  dirty = true;
}
function stepZoom(dir) {
  let k = 0;
  for (let j = 0; j < ZOOMS.length; j++) if (Math.abs(ZOOMS[j] - cam.z) < Math.abs(ZOOMS[k] - cam.z)) k = j;
  setZoom(ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, k + dir))]);
}
function fitIsland() {
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (const i of sim.landList) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  cam.x = (x0 + x1 + 1) / 2; cam.y = (y0 + y1 + 1) / 2 + 4;
  const z = Math.min(cw / (x1 - x0 + 8), (ch - 200) / (y1 - y0 + 8));
  cam.z = Math.max(3, Math.min(12, Math.floor(z)));
}

function blit(spr, wx, wy, ap, flipX, squash) {
  const w = spr.width * ap, h = spr.height * ap * (squash ? 0.8 : 1);
  ctx.drawImage(flipX ? spr.flip : spr, Math.round(sx(wx) - w / 2), Math.round(sy(wy) - h + ap), w, h);
}

function draw(now, alpha) {
  const z = cam.z, ap = z / TS;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#184e82";
  ctx.fillRect(0, 0, cw, ch);
  const vx0 = Math.floor(cam.x - cw / 2 / z) - 1, vx1 = Math.ceil(cam.x + cw / 2 / z) + 1;
  const vy0 = Math.floor(cam.y - ch / 2 / z) - 1, vy1 = Math.ceil(cam.y + ch / 2 / z) + 1;
  if (dirty || now - lastPaint > 320) {
    if (now - lastPaint > 110) { paintTerrain(vx0, vy0, vx1, vy1, now); lastPaint = now; dirty = false; }
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(terr, 0, 0, TW, TW, Math.round(sx(0)), Math.round(sy(0)), W * z, H * z);
  const vis = (x, y, pad) => x > vx0 - pad && x < vx1 + pad && y > vy0 - pad && y < vy1 + pad;

  // small things on the ground
  if (z >= 8) {
    const { poop, fallen, fallenType } = sim, types = ["guava", "fig", "palm"];
    for (let y = Math.max(1, vy0); y <= Math.min(H - 2, vy1); y++) for (let x = Math.max(1, vx0); x <= Math.min(W - 2, vx1); x++) {
      const i = y * W + x;
      if (poop[i]) { ctx.fillStyle = "#4a3320"; ctx.fillRect(Math.round(sx(x + 0.3)), Math.round(sy(y + 0.6)), Math.ceil(ap), Math.ceil(ap)); }
      if (fallen[i]) {
        ctx.fillStyle = FRUIT[types[fallenType[i]]];
        for (let k = 0; k < fallen[i]; k++) ctx.fillRect(Math.round(sx(x + 0.2 + k * 0.3)), Math.round(sy(y + 0.25 + (k & 1) * 0.3)), Math.ceil(ap), Math.ceil(ap));
      }
    }
  }
  for (const c of sim.carcasses) if (vis(c.x, c.y, 2)) blit(SPR.carcass, c.x, c.y, Math.max(1, ap), false);

  // animals
  const dots = z < 6;
  for (const a of sim.animals) {
    if (a.dead) continue;
    const x = a.px + (a.x - a.px) * alpha, y = a.py + (a.y - a.py) * alpha;
    if (!vis(x, y, 2)) continue;
    const S = SPECIES[a.sp], young = a.age < S.adult;
    if (dots) {
      const s = a.sp === "leopard" ? 4 : young ? 2 : 3;
      ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(Math.round(sx(x)) - 1, Math.round(sy(y)) - 1, s + 2, s + 2);
      ctx.fillStyle = DOT[a.sp]; ctx.fillRect(Math.round(sx(x)), Math.round(sy(y)), s, s);
    } else {
      const k = young ? ap * (0.55 + 0.4 * (a.age / S.adult)) : ap;
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(Math.round(sx(x) - 3 * k), Math.round(sy(y) + k * 0.4), Math.round(6 * k), Math.max(1, Math.round(k)));
      blit(SPR[a.sp], x, y, k, a.dir < 0, a.state === "rest");
      if (a.state === "flee") { ctx.fillStyle = "#ffd75a"; const ex = Math.round(sx(x)), ey = Math.round(sy(y) - 8.5 * k); ctx.fillRect(ex, ey, Math.ceil(k), Math.ceil(k * 2)); ctx.fillRect(ex, ey + Math.ceil(k * 2.6), Math.ceil(k), Math.ceil(k)); }
    }
  }

  // the castaway
  const pl = sim.player;
  if (pl.active && !pl.dead) {
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(Math.round(sx(pl.x) - 2 * ap), Math.round(sy(pl.y) + ap * 0.4), Math.round(4 * ap), Math.max(1, Math.round(ap)));
    blit(SPR.player, pl.x, pl.y, Math.max(1.5, ap), pl.dir < 0, pl.asleep);
    if (pending) { ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 1; ctx.strokeRect(Math.round(sx(pending.i % W)) + 0.5, Math.round(sy((pending.i / W) | 0)) + 0.5, z - 1, z - 1); }
  }

  // plants on top: animals shelter under the canopy
  for (const p of sim.plants) {
    if (p.gone || !vis(p.x, p.y, 3)) continue;
    const cx = sx(p.x + 0.5), cy = sy(p.y + 0.5);
    if (p.dead) { const s = SPR.snag; ctx.drawImage(s, Math.round(cx - 2 * ap), Math.round(cy - 2 * ap), 4 * ap, 4 * ap); continue; }
    if (p.growth < 0.15) { ctx.drawImage(SPR.sprout, Math.round(cx - 1.5 * ap), Math.round(cy - 1.5 * ap), 3 * ap, 3 * ap); continue; }
    const stage = p.growth >= 1 ? 2 : p.growth >= 0.5 ? 1 : 0, hi = p.health > 0.66 ? 0 : p.health > 0.33 ? 1 : 2;
    const c = canopy(p.type, stage, hi), s = c.width * ap;
    ctx.globalAlpha = stage === 2 && p.type === "fig" ? 0.9 : 1;
    ctx.drawImage(c, Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
    ctx.globalAlpha = 1;
    if (p.fruit > 0 && z >= 6) {
      ctx.fillStyle = FRUIT[p.type];
      const fr = c.width * 0.3 * ap, fs = Math.max(2, Math.ceil(ap));
      for (let k = 0; k < p.fruit; k++) { const an = k * 2.4 + p.id; ctx.fillRect(Math.round(cx + Math.cos(an) * fr * (0.5 + (k % 3) * 0.25)), Math.round(cy + Math.sin(an) * fr * (0.5 + (k % 3) * 0.25)), fs, fs); }
    }
  }

  // selection, hover
  if (sel && sel.kind !== "tile" && !(sel.ref.dead || sel.ref.gone)) {
    const o = sel.ref, ox = sel.kind === "plant" ? o.x + 0.5 : o.x, oy = sel.kind === "plant" ? o.y + 0.5 : o.y - 0.4, r = Math.max(9, z * 1.3);
    ctx.strokeStyle = "#f0c24a"; ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(sx(ox) - r), Math.round(sy(oy) - r), r * 2, r * 2);
  } else if (sel && sel.kind === "tile") {
    ctx.strokeStyle = "#f0c24a"; ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(sx(sel.i % W)), Math.round(sy((sel.i / W) | 0)), z, z);
  }
  if (hover && tool !== "look" && z >= 6) { ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 1; ctx.strokeRect(Math.round(sx(hover.x | 0)) + 0.5, Math.round(sy(hover.y | 0)) + 0.5, z - 1, z - 1); }

  // rain
  for (const s of sim.storms) {
    const cx = sx(s.x), cy = sy(s.y), r = s.r * z;
    if (cx + r < 0 || cx - r > cw || cy + r < 0 || cy - r > ch) continue;
    ctx.fillStyle = "rgba(24,34,58,0.24)";
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.fill();
    ctx.strokeStyle = "rgba(200,226,255,0.6)"; ctx.lineWidth = 1;
    ctx.beginPath();
    const n = Math.min(160, (r * r) / 500), t = now / 50;
    for (let k = 0; k < n; k++) {
      const a = hash2(k, 7) * 6.283, d = Math.sqrt(hash2(k, 13)) * r, f = (hash2(k, 3) * 40 + t) % 14;
      const rx = cx + Math.cos(a) * d - f * 0.4, ry = cy + Math.sin(a) * d + f;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 6);
    }
    ctx.stroke();
  }

  // night
  if (sim.night > 0) { ctx.fillStyle = `rgba(8,14,44,${0.5 * sim.night})`; ctx.fillRect(0, 0, cw, ch); }
  const hr = sim.hour;
  if ((hr > 17 && hr < 19.5) || (hr > 4.5 && hr < 6.5)) { ctx.fillStyle = "rgba(255,130,50,0.07)"; ctx.fillRect(0, 0, cw, ch); }

  // fire glows through the dark
  const flame = (now / 120) & 1 ? SPR.fire1 : SPR.fire2;
  const drawFire = (i) => {
    const x = (i % W) + 0.5, y = ((i / W) | 0) + 0.5;
    if (!vis(x, y, 2)) return;
    if (z >= 6) blit(flame, x, y + 0.3, Math.max(1, ap), (i & 1) === 1);
    else { ctx.fillStyle = "#f08a2c"; ctx.fillRect(Math.round(sx(x)) - 1, Math.round(sy(y)) - 1, 3, 3); }
  };
  for (const i of sim.fires) drawFire(i);
  for (const c of sim.camps) drawFire(c.i);

  // moments: alarm calls, kills, births
  for (let k = fx.length - 1; k >= 0; k--) {
    const e = fx[k], age = (now - e.t) / 1000;
    if (age > 1.1) { fx.splice(k, 1); continue; }
    const cx = sx(e.x), cy = sy(e.y);
    ctx.lineWidth = 2;
    if (e.kind === "alarm") { ctx.strokeStyle = `rgba(255,215,90,${1 - age / 1.1})`; ctx.beginPath(); ctx.arc(cx, cy, age * 11 * z, 0, 6.3); ctx.stroke(); }
    else if (e.kind === "kill") { ctx.strokeStyle = `rgba(226,70,50,${1 - age / 1.1})`; ctx.beginPath(); ctx.arc(cx, cy, 4 + age * 2.5 * z, 0, 6.3); ctx.stroke(); }
    else if (e.kind === "birth" && z >= 6) { ctx.fillStyle = `rgba(255,170,190,${1 - age / 1.1})`; ctx.fillRect(cx - 1, cy - 10 - age * 14, 3, 3); }
    else if (e.kind === "sprout" && z >= 6) { ctx.fillStyle = `rgba(150,240,120,${1 - age / 1.1})`; ctx.fillRect(cx - 1, cy - 4 - age * 12, 3, 3); }
  }
  if (joy && joy.on) { ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(joy.x0, joy.y0, 36, 0, 6.3); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.beginPath(); ctx.arc(joy.x0 + joy.dx * 36, joy.y0 + joy.dy * 36, 12, 0, 6.3); ctx.fill(); }
}

// ---------- words on screen ----------
function say(text, cls) {
  if (!text) return;
  if (ticker.length && ticker[ticker.length - 1].text === text) { ticker[ticker.length - 1].t = performance.now(); return; }
  ticker.push({ text, cls: cls || "", t: performance.now() });
  while (ticker.length > 3) ticker.shift();
  renderTicker();
}
function renderTicker() {
  $("ticker").innerHTML = ticker.map((m) => `<div class="${m.cls}">${m.text}</div>`).join("");
}
function drainEvents(now) {
  for (const e of sim.events) {
    if (e.kind === "alarm" || e.kind === "kill" || e.kind === "birth" || e.kind === "sprout") { if (fx.length < 60) fx.push({ kind: e.kind, x: e.x, y: e.y, t: now }); }
    if (e.text && (speed <= 16 || e.kind === "season" || e.kind === "extinct" || e.kind === "playerDead" || e.kind === "hurt")) say(e.text, e.kind === "hurt" || e.kind === "playerDead" || e.kind === "extinct" ? "bad" : "");
    if (e.kind === "playerDead") { $("dead").hidden = false; }
  }
  sim.events.length = 0;
  if (ticker.length && now - ticker[0].t > 7000) { ticker.shift(); renderTicker(); }
}

const TOOLS = [
  { id: "look", label: "Look", modes: "wc", hint: "Tap an animal, plant or patch of ground to read its numbers. Drag to move the view." },
  { id: "hand", label: "Hand", modes: "c", hint: "Tap to walk there. Tap fruit, fresh water or a carcass to eat or drink." },
  { id: "dig", label: "Dig", modes: "wc", hint: "Lower the ground half a step. Water takes the lowest way out, so dig a ditch deeper than the stream bed." },
  { id: "dam", label: "Dam", modes: "wc", hint: "Raise the ground half a step. Block a stream: lake above, drought below." },
  { id: "plant", label: "Plant", modes: "wc", hint: "Plant a seed. It lives only where the soil suits it." },
  { id: "water", label: "Water", modes: "wc", hint: "Pour water on the soil." },
  { id: "cut", label: "Chop", modes: "wc", hint: "Cut down a tree or bush." },
  { id: "burn", label: "Burn", modes: "wc", hint: "Set fire to grass or a plant. On bare ground it makes a campfire." },
  { id: "spear", label: "Spear", modes: "c", hint: "Throw a spear at an animal within six steps. You can miss." },
  { id: "cull", label: "Remove", modes: "w", hint: "Remove the animal you tap. It leaves a carcass." },
  { id: "add", label: "Add", modes: "w", hint: "Put a new adult animal on the island." },
  { id: "sleep", label: "Sleep", modes: "c", hint: "" },
];
function renderTools() {
  const m = mode === "watch" ? "w" : "c";
  $("tools").innerHTML = TOOLS.filter((t) => t.modes.includes(m)).map((t) => `<button type="button" data-tool="${t.id}" class="${t.id === tool ? "on" : ""}">${t.label}</button>`).join("");
  const sub = $("sub");
  if (tool === "plant") {
    const pl = sim.player, names = { grass: "Grass", guava: "Guava", fig: "Fig", palm: "Coconut palm" };
    sub.innerHTML = ["grass", "guava", "fig", "palm"].map((k) => `<button type="button" data-sub="${k}" class="${k === plantType ? "on" : ""}">${names[k]}${mode === "cast" && k !== "grass" ? " (" + pl.seeds[k] + ")" : ""}</button>`).join("");
    sub.hidden = false;
  } else if (tool === "add") {
    sub.innerHTML = SPECIES_LIST.map((k) => `<button type="button" data-sub="${k}" class="${k === addType ? "on" : ""}">${SPECIES[k].name}</button>`).join("");
    sub.hidden = false;
  } else { sub.hidden = true; sub.innerHTML = ""; }
  const t = TOOLS.find((q) => q.id === tool);
  $("hint").textContent = t ? t.hint : "";
}
function renderSpeed() {
  const opts = [[0, "II"], [1, "1x"], [4, "4x"], [16, "16x"], [48, "48x"]];
  $("speed").innerHTML = opts.map(([v, l]) => `<button type="button" data-speed="${v}" class="${(v === 0 && paused) || (!paused && v === speed) ? "on" : ""}" aria-label="${v ? "Speed " + l : "Pause"}">${l}</button>`).join("");
}

const bar = (v, badHigh) => {
  const cls = badHigh ? (v > 75 ? "bad" : v > 45 ? "warn" : "") : v < 25 ? "bad" : v < 50 ? "warn" : "";
  return `<div class="bar"><i class="${cls}" style="width:${Math.max(0, Math.min(100, v)).toFixed(0)}%"></i></div>`;
};
function doing(a) {
  const f = { grass: "grass", travel: "better feeding ground", fruit: "a fruit tree", browse: "a bush to browse", leaves: "leaves", fallen: "fallen fruit", root: "soft soil to root in" };
  const e = { grass: "Grazing", fruit: "Eating fruit", browse: "Stripping a bush", leaves: "Eating leaves", fallen: "Eating fallen fruit", root: "Rooting in the soil" };
  switch (a.state) {
    case "flee": return "Fleeing";
    case "toWater": return "Walking to water";
    case "drink": return "Drinking";
    case "toFood": return "Heading for " + (f[a.food] || "food");
    case "eat": return e[a.food] || "Eating";
    case "rest": return a.sp === "pig" && sim.wdist[(a.y | 0) * W + (a.x | 0)] <= 1 ? "Wallowing in the mud" : sim.night > 0.5 ? "Asleep" : "Resting";
    case "toRest": return a.food === "wallow" ? "Heading for the mud" : "Looking for shade";
    case "follow": return "Following its mother";
    case "play": return "Playing";
    case "wander": return a.food === "roam" ? "On the prowl" : "Wandering with the group";
    case "stalk": return "Stalking prey";
    case "chase": return "Chasing prey";
    case "feed": return "Feeding on a kill";
    default: return "Standing, watching";
  }
}
function renderInspect() {
  const box = $("inspect");
  if (!sel) { box.hidden = true; return; }
  let html = "";
  if (sel.kind === "animal") {
    const a = sel.ref, S = SPECIES[a.sp];
    if (a.dead) {
      const why = { starved: "It starved.", thirst: "It died of thirst.", old: "It died of old age.", killed: "A leopard killed it.", speared: "It was speared." };
      html = `<h4>${S.name}</h4><div class="doing">${why[a.cause] || "It died."} Its body will feed the soil.</div>`;
      follow = false;
    } else {
      const age = a.age < S.adult ? "young" : a.age > a.life * 0.8 ? "old" : "adult";
      html = `<h4>${S.name}<small>${age}, ${(a.age / DAY).toFixed(0)} days</small></h4><div class="doing">${doing(a)}</div><div class="kv">` +
        `<span>Hunger</span>${bar(a.hunger, true)}<span>${a.hunger.toFixed(0)}</span><span>Thirst</span>${bar(a.thirst, true)}<span>${a.thirst.toFixed(0)}</span>` +
        `<span>Energy</span>${bar(a.energy)}<span>${a.energy.toFixed(0)}</span><span>Health</span>${bar(a.health)}<span>${a.health.toFixed(0)}</span></div>`;
      if (a.gut.length) html += `<p>Seeds in its gut: ${a.gut.map((g) => g.type).join(", ")}</p>`;
      if (a.preg > 0) html += `<p>Pregnant, ${(a.preg / DAY).toFixed(1)} days to go</p>`;
      if (a.mom && !a.mom.dead && a.age < S.adult) html += `<p>Stays with its mother</p>`;
    }
    html += `<div class="acts">${a.dead ? "" : `<button type="button" data-act="follow" class="${follow ? "on" : ""}">Follow</button>`}<button type="button" data-act="close">Close</button></div>`;
  } else if (sel.kind === "plant") {
    const p = sel.ref, T = PLANTS[p.type], m = sim.moist[p.i];
    if (p.gone) html = `<h4>${T.name}</h4><div class="doing">It is gone.</div>`;
    else {
      const stage = p.dead ? "dead" : p.growth >= 1 ? "mature" : p.growth >= 0.5 ? "young" : p.growth >= 0.15 ? "sapling" : "sprout";
      html = `<h4>${T.name}<small>${stage}, ${(p.age / DAY).toFixed(0)} days</small></h4>` +
        `<div class="doing">${p.dead ? "Dead wood" : m >= T.need ? "Soil is wet enough" : "Thirsty: soil is too dry"}${p.growth < 1 && !p.dead ? `, ${(p.growth * 100).toFixed(0)}% grown` : ""}</div><div class="kv">` +
        `<span>Health</span>${bar(p.health * 100)}<span>${(p.health * 100).toFixed(0)}</span><span>Soil water</span>${bar(m * 100)}<span>${(m * 100).toFixed(0)}</span>` +
        `<span>Fertility</span>${bar(sim.fert[p.i] * 100)}<span>${(sim.fert[p.i] * 100).toFixed(0)}</span></div>` +
        `<p>Needs soil water of ${(T.need * 100).toFixed(0)}. Fruit: ${p.fruit} of ${T.fruitMax}${T.wetOnly ? " (wet season only)" : ""}</p>`;
    }
    html += `<div class="acts"><button type="button" data-act="close">Close</button></div>`;
  } else {
    const i = sel.i, kind = sim.sea[i] ? "Sea" : sim.water[i] > 0.005 ? "Fresh water" : sim.sand[i] ? "Beach sand" : sim.rock[i] ? "Bare rock" : sim.grass[i] > 0.05 ? "Grass" : "Bare soil";
    html = `<h4>${kind}<small>height ${sim.h[i].toFixed(1)}</small></h4><div class="kv">` +
      `<span>Soil water</span>${bar(sim.moist[i] * 100)}<span>${(sim.moist[i] * 100).toFixed(0)}</span><span>Fertility</span>${bar(sim.fert[i] * 100)}<span>${(sim.fert[i] * 100).toFixed(0)}</span>` +
      `<span>Grass</span>${bar(sim.grass[i] * 100)}<span>${(sim.grass[i] * 100).toFixed(0)}</span><span>Grass health</span>${bar(sim.gh[i] * 100)}<span>${(sim.gh[i] * 100).toFixed(0)}</span>` +
      `<span>Fear</span>${bar(sim.fear[i] * 100, true)}<span>${(sim.fear[i] * 100).toFixed(0)}</span></div>` +
      `<p>Water on top: ${(sim.water[i] * 100).toFixed(1)}. Grass needs soil water of 22.</p><div class="acts"><button type="button" data-act="close">Close</button></div>`;
  }
  box.innerHTML = html;
  box.hidden = false;
}

let lastHud = 0, lastCounts = null;
function hud(now) {
  if (now - lastHud < 200) return;
  lastHud = now;
  const d = sim.dayNum, hr = sim.hour, hh = Math.floor(hr), mm = Math.floor((hr - hh) * 60);
  $("date").textContent = `Day ${d + 1}, year ${Math.floor(d / YEAR_DAYS) + 1}`;
  const part = hr < 4.5 ? "night" : hr < 6.5 ? "dawn" : hr < 11 ? "morning" : hr < 15 ? "midday" : hr < 17.5 ? "afternoon" : hr < 19.5 ? "dusk" : "night";
  const left = (sim.wetSeason ? WET_DAYS : YEAR_DAYS) - (d % YEAR_DAYS);
  $("time").textContent = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${part}`;
  const c = sim.counts(), hs = sim.hist, k = hs.t.length - 1;
  lastCounts = c;
  $("pops").innerHTML = `<span class="chip"><i style="background:${sim.wetSeason ? "#63b7dc" : "#f0c24a"}"></i>${sim.wetSeason ? "Wet" : "Dry"} season, ${left} day${left === 1 ? "" : "s"} left</span>` + ["goat", "pig", "monkey", "leopard"].map((s) => `<span class="chip"><i style="background:${SERIES[s]}"></i>${PLURAL[s]} <b>${c[s]}</b></span>`).join("") +
    `<span class="chip"><i style="background:#3f8f45"></i>Trees <b>${hs.trees[k]}</b></span><span class="chip"><i style="background:#7cc063"></i>Green <b>${hs.green[k]}%</b></span>` +
    (sim.storms.length ? `<span class="chip"><i style="background:#9ccfe8"></i>Raining</span>` : "") + (sim.fires.length ? `<span class="chip"><i style="background:#e2674a"></i>Fire <b>${sim.fires.length}</b></span>` : "");
  const pl = sim.player, needs = $("needs");
  if (mode === "cast") {
    needs.hidden = false;
    needs.innerHTML = `<div class="need">Food${bar(100 - pl.hunger)}</div><div class="need">Water${bar(100 - pl.thirst)}</div><div class="need">Energy${bar(pl.energy)}</div><div class="need">Health${bar(pl.health)}</div>` +
      `<div id="carry">${pl.asleep ? "Asleep. Time runs fast. " : ""}Seeds: fig ${pl.seeds.fig}, guava ${pl.seeds.guava}, coconut ${pl.seeds.palm} · Water in shell: ${pl.waterCarry} · Wood: ${pl.wood}</div>`;
  } else needs.hidden = true;
  if (sel) renderInspect();
  if (!$("graph").hidden) drawGraphs();
}

// ---------- population graph ----------
let gHover = -1;
function niceMax(v) { const steps = [10, 20, 40, 60, 80, 100, 150, 200, 300, 400, 600, 800, 1000]; for (const s of steps) if (v <= s) return s; return Math.ceil(v / 500) * 500; }
function drawGraphs() {
  const hs = sim.hist, n = hs.t.length, ink = "#f1ecd9", dim = "#b9b39c";
  const t0 = hs.t[0], t1 = Math.max(hs.t[n - 1], t0 + 2 * DAY);
  const order = ["goat", "monkey", "leopard", "pig"];
  const plot = (cvs, series, ymax, yTicks, fill) => {
    const x = cvs.getContext("2d"), Wd = cvs.width, Hd = cvs.height, L = 44, R = 176, T = 10, B = 26;
    const X = (t) => L + ((t - t0) / (t1 - t0)) * (Wd - L - R), Y = (v) => T + (1 - v / ymax) * (Hd - T - B);
    x.clearRect(0, 0, Wd, Hd);
    for (let yr = Math.floor(t0 / DAY / YEAR_DAYS); yr * YEAR_DAYS * DAY < t1; yr++) {
      const a = Math.max(t0, (yr * YEAR_DAYS + WET_DAYS) * DAY), b = Math.min(t1, (yr + 1) * YEAR_DAYS * DAY);
      if (b > a) { x.fillStyle = "rgba(240,194,74,0.08)"; x.fillRect(X(a), T, X(b) - X(a), Hd - T - B); }
    }
    x.font = "20px 'Atkinson Hyperlegible', system-ui, sans-serif"; x.textBaseline = "middle";
    for (const v of yTicks) {
      x.strokeStyle = "rgba(241,236,217,0.12)"; x.lineWidth = 1; x.beginPath(); x.moveTo(L, Y(v) + 0.5); x.lineTo(Wd - R, Y(v) + 0.5); x.stroke();
      x.fillStyle = dim; x.textAlign = "right"; x.fillText(String(v), L - 6, Y(v));
    }
    const days = (t1 - t0) / DAY, stepD = days <= 12 ? 2 : days <= 30 ? 6 : days <= 80 ? 12 : days <= 200 ? 24 : 48;
    x.textAlign = "center"; x.textBaseline = "top"; x.fillStyle = dim;
    for (let dd = Math.ceil(t0 / DAY / stepD) * stepD; dd * DAY <= t1; dd += stepD) x.fillText("day " + dd, X(dd * DAY), Hd - B + 4);
    const ends = [];
    for (const s of series) {
      const arr = hs[s.key];
      x.beginPath();
      for (let k = 0; k < n; k++) { const px = X(hs.t[k]), py = Y(Math.min(ymax, arr[k])); if (k) x.lineTo(px, py); else x.moveTo(px, py); }
      if (fill) { x.lineTo(X(hs.t[n - 1]), Y(0)); x.lineTo(X(t0), Y(0)); x.closePath(); x.fillStyle = "rgba(124,192,99,0.22)"; x.fill(); x.beginPath(); for (let k = 0; k < n; k++) { const px = X(hs.t[k]), py = Y(arr[k]); if (k) x.lineTo(px, py); else x.moveTo(px, py); } }
      x.strokeStyle = s.color; x.lineWidth = 3; x.lineJoin = "round"; x.stroke();
      const ex = X(hs.t[n - 1]), ey = Y(Math.min(ymax, arr[n - 1]));
      x.fillStyle = "#18211d"; x.beginPath(); x.arc(ex, ey, 7, 0, 6.3); x.fill();
      x.fillStyle = s.color; x.beginPath(); x.arc(ex, ey, 5, 0, 6.3); x.fill();
      ends.push({ y: ey, label: `${s.name} ${arr[n - 1]}${s.unit || ""}`, color: s.color });
    }
    ends.sort((a, b) => a.y - b.y);
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 22) ends[k].y = ends[k - 1].y + 22;
    for (let k = ends.length - 1; k >= 0; k--) { const lim = Hd - B - 8 - (ends.length - 1 - k) * 22; if (ends[k].y > lim) ends[k].y = lim; }
    x.textAlign = "left"; x.textBaseline = "middle";
    for (const e of ends) { x.fillStyle = e.color; x.fillRect(Wd - R + 10, e.y - 2, 12, 4); x.fillStyle = ink; x.fillText(e.label, Wd - R + 27, e.y); }
    if (gHover >= 0 && gHover < n) { const hx = X(hs.t[gHover]) + 0.5; x.strokeStyle = "rgba(241,236,217,0.6)"; x.lineWidth = 1; x.beginPath(); x.moveTo(hx, T); x.lineTo(hx, Hd - B); x.stroke(); }
    cvs._map = { L, R, t0, t1, Wd };
  };
  let mx = 10;
  for (const s of order) for (const v of hs[s]) if (v > mx) mx = v;
  const ym = niceMax(mx);
  plot($("g1"), order.map((s) => ({ key: s, name: PLURAL[s], color: SERIES[s] })), ym, [0, ym / 2, ym], false);
  plot($("g2"), [{ key: "green", name: "Green", color: "#7cc063", unit: "%" }], 100, [0, 50, 100], true);
}
function graphHover(ev) {
  const cvs = ev.currentTarget, m = cvs._map, hs = sim.hist;
  if (!m) return;
  const rect = cvs.getBoundingClientRect(), gx = ((ev.clientX - rect.left) / rect.width) * m.Wd;
  const t = m.t0 + ((gx - m.L) / (m.Wd - m.L - m.R)) * (m.t1 - m.t0);
  let best = 0;
  for (let k = 0; k < hs.t.length; k++) if (Math.abs(hs.t[k] - t) < Math.abs(hs.t[best] - t)) best = k;
  gHover = best;
  const tip = $("gtip"), day = Math.floor(hs.t[best] / DAY), wet = day % YEAR_DAYS < WET_DAYS, prect = $("graph").getBoundingClientRect();
  tip.innerHTML = `<b>Day ${day + 1}</b> (${wet ? "wet" : "dry"} season)<br>Goats ${hs.goat[best]} · Pigs ${hs.pig[best]}<br>Monkeys ${hs.monkey[best]} · Leopards ${hs.leopard[best]}<br>Green ${hs.green[best]}% · Trees ${hs.trees[best]}`;
  tip.hidden = false;
  tip.style.left = Math.max(6, Math.min(prect.width - 190, ev.clientX - prect.left + 12)) + "px";
  tip.style.top = ev.clientY - prect.top + $("graph").scrollTop + 14 + "px";
  drawGraphs();
}
for (const id of ["g1", "g2"]) {
  $(id).addEventListener("pointermove", graphHover);
  $(id).addEventListener("pointerdown", graphHover);
  $(id).addEventListener("pointerleave", () => { gHover = -1; $("gtip").hidden = true; drawGraphs(); });
}
$("legend").innerHTML = ["goat", "monkey", "leopard", "pig"].map((s) => `<span><i style="background:${SERIES[s]}"></i>${PLURAL[s]}</span>`).join("");

// ---------- tools ----------
function useTool(i, wx, wy, quiet) {
  let r = { ok: false, msg: "" };
  switch (tool) {
    case "hand": r = sim.use(i); break;
    case "dig": r = sim.dig(i); break;
    case "dam": r = sim.raise(i); break;
    case "plant": r = sim.plant(i, plantType); break;
    case "water": r = sim.pour(i); break;
    case "cut": r = sim.cut(i); break;
    case "burn": r = sim.light(i); break;
    case "spear": case "cull": r = sim.strike(wx, wy); break;
    case "add": r = sim.addAnimal(wx, wy, addType); break;
  }
  if (r.msg && !(quiet && !r.ok)) say(r.msg, r.ok ? "you" : "bad");
  dirty = true;
  if (tool === "plant" && mode === "cast") renderTools();
  return r;
}
function pick(wx, wy) {
  let best = null, bd = 1.8;
  for (const a of sim.animals) { if (a.dead) continue; const d2 = (a.x - wx) ** 2 + (a.y - 0.4 - wy) ** 2; if (d2 < bd) { bd = d2; best = a; } }
  follow = false;
  if (best) { sel = { kind: "animal", ref: best }; renderInspect(); return; }
  const i = (wy | 0) * W + (wx | 0);
  let p = sim.plantAt[i];
  if (!p) { let pd = 2.6; for (const q of sim.plants) { if (q.gone || q.growth < 1) continue; const d2 = (q.x + 0.5 - wx) ** 2 + (q.y + 0.5 - wy) ** 2; if (d2 < pd && (q.type === "fig" || d2 < 1.2)) { pd = d2; p = q; } } }
  sel = p ? { kind: "plant", ref: p } : { kind: "tile", i };
  renderInspect();
}
function world(px, py) { return { x: cam.x + (px - cw / 2) / cam.z, y: cam.y + (py - ch / 2) / cam.z }; }
function tap(px, py) {
  const w = world(px, py);
  if (w.x < 1 || w.y < 1 || w.x >= W - 1 || w.y >= H - 1) return;
  const i = (w.y | 0) * W + (w.x | 0);
  if (tool === "look") { pick(w.x, w.y); return; }
  if (mode === "cast") { if (!sim.player.dead) { sim.player.asleep = false; pending = { i, x: w.x, y: w.y, tool }; } return; }
  useTool(i, w.x, w.y);
}

// ---------- input ----------
const ptrs = new Map();
let pinch = null, paintLast = -1;
cv.addEventListener("pointerdown", (e) => {
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), moved: false, btn: e.button });
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    joy = null;
    for (const p of ptrs.values()) p.moved = true;
  } else if (mode === "cast" && e.button === 0 && tool !== "look") joy = { x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, on: false };
  paintLast = -1;
});
cv.addEventListener("pointermove", (e) => {
  const p = ptrs.get(e.pointerId);
  hover = e.pointerType === "mouse" ? world(e.clientX, e.clientY) : null;
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(p.x - p.x0, p.y - p.y0) > 8) p.moved = true;
  if (ptrs.size === 2 && pinch) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    cam.x -= (mx - pinch.mx) / cam.z; cam.y -= (my - pinch.my) / cam.z;
    pinch.mx = mx; pinch.my = my;
    setZoom((pinch.z * d) / pinch.d, mx, my);
    return;
  }
  if (!p.moved) return;
  const panning = p.btn !== 0 || tool === "look";
  if (panning) { if (mode === "watch" || p.btn !== 0 || tool === "look") { cam.x -= dx / cam.z; cam.y -= dy / cam.z; follow = false; camFree = performance.now(); dirty = true; } return; }
  if (mode === "cast") {
    if (joy) { const jx = p.x - joy.x0, jy = p.y - joy.y0, m = Math.hypot(jx, jy); joy.on = m > 8; const k = Math.min(1, m / 36) / (m || 1); joy.dx = jx * k; joy.dy = jy * k; pending = null; }
    return;
  }
  if (["dig", "dam", "plant", "water", "burn", "cut"].includes(tool)) {
    const w = world(p.x, p.y);
    if (w.x < 1 || w.y < 1 || w.x >= W - 1 || w.y >= H - 1) return;
    const i = (w.y | 0) * W + (w.x | 0);
    if (i !== paintLast) { paintLast = i; useTool(i, w.x, w.y, true); }
  }
});
const up = (e) => {
  const p = ptrs.get(e.pointerId);
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  joy = null;
  if (p && !p.moved && p.btn === 0 && performance.now() - p.t < 500) tap(p.x, p.y);
};
cv.addEventListener("pointerup", up);
cv.addEventListener("pointercancel", (e) => { ptrs.delete(e.pointerId); pinch = null; joy = null; });
cv.addEventListener("pointerleave", () => { hover = null; });
cv.addEventListener("contextmenu", (e) => e.preventDefault());
cv.addEventListener("wheel", (e) => { e.preventDefault(); setZoom(cam.z * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY); }, { passive: false });
let camFree = 0;
window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  const k = e.key.toLowerCase();
  if (k === " ") { paused = !paused; renderSpeed(); e.preventDefault(); return; }
  if (k === "+" || k === "=") return stepZoom(1);
  if (k === "-") return stepZoom(-1);
  keys.add(k);
  if (k.startsWith("arrow")) e.preventDefault();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", resize);

function keyDir() {
  let dx = 0, dy = 0;
  if (keys.has("a") || keys.has("arrowleft")) dx--;
  if (keys.has("d") || keys.has("arrowright")) dx++;
  if (keys.has("w") || keys.has("arrowup")) dy--;
  if (keys.has("s") || keys.has("arrowdown")) dy++;
  const m = Math.hypot(dx, dy) || 1;
  return { dx: dx / m, dy: dy / m };
}
function movePlayer(dt) {
  const pl = sim.player;
  let { dx, dy } = keyDir();
  if (dx || dy) pending = null;
  else if (joy && joy.on) { dx = joy.dx; dy = joy.dy; }
  else if (pending) {
    const tx = (pending.i % W) + 0.5, ty = ((pending.i / W) | 0) + 0.5, d = Math.hypot(tx - pl.x, ty - pl.y);
    const reach = pending.tool === "spear" ? 5 : pending.tool === "hand" ? 1.2 : 1.6;
    if (d <= reach) {
      const was = tool; tool = pending.tool;
      const p = pending; pending = null;
      useTool(p.i, p.x, p.y);
      tool = was;
      return;
    }
    dx = (tx - pl.x) / d; dy = (ty - pl.y) / d;
    if (!pending.last || Math.abs(pending.last - d) > 0.001) pending.last = d; else if (++pending.stall > 30) pending = null;
    if (pending && pending.stall === undefined) pending.stall = 0;
  }
  if (!dx && !dy) return;
  const v = 3.6 * (pl.energy < 8 ? 0.55 : 1) * (dt / 1000);
  if (dx > 0.1) pl.dir = 1; else if (dx < -0.1) pl.dir = -1;
  sim.playerWalk(dx * v, dy * v);
}

// ---------- buttons and panels ----------
$("tools").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const id = b.dataset.tool;
  if (id === "sleep") { const pl = sim.player; if (!pl.dead) { pl.asleep = !pl.asleep; pending = null; say(pl.asleep ? "You lie down to sleep. A fire nearby keeps animals away" : "You get up", "you"); } return; }
  tool = id; pending = null; renderTools();
});
$("sub").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (tool === "plant") plantType = b.dataset.sub; else if (tool === "add") addType = b.dataset.sub; renderTools(); });
$("speed").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const v = Number(b.dataset.speed); if (v === 0) paused = !paused; else { speed = v; paused = false; } renderSpeed(); });
$("inspect").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.act === "close") { sel = null; follow = false; } else follow = !follow; renderInspect(); });
$("zin").onclick = () => stepZoom(1);
$("zout").onclick = () => stepZoom(-1);
const panel = (id) => { for (const p of ["graph", "lab"]) $(p).hidden = p !== id || !$(p).hidden; if (!$("graph").hidden) drawGraphs(); };
$("bgraph").onclick = () => panel("graph");
$("blab").onclick = () => panel("lab");
$("bhelp").onclick = () => { $("resume").hidden = false; $("start").hidden = false; };
$("resume").onclick = () => { $("start").hidden = true; };
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => ($(b.dataset.close).hidden = true)));

function buildLab() {
  $("sliders").innerHTML = Object.keys(PARAMS).map((k) => { const p = PARAMS[k]; return `<div class="slider"><label for="p_${k}">${p.label}</label><output id="o_${k}">${sim.p[k].toFixed(2)}</output><input id="p_${k}" data-k="${k}" type="range" min="${p.min}" max="${p.max}" step="0.05" value="${sim.p[k]}"></div>`; }).join("");
  const ov = [["none", "Nothing"], ["moist", "Soil water"], ["fert", "Fertility"], ["fear", "Fear"], ["hum", "Forest humidity"]];
  $("overlays").innerHTML = ov.map(([k, l]) => `<button type="button" data-ov="${k}" class="${k === overlay ? "on" : ""}">${l}</button>`).join("");
  $("modeSwitch").textContent = mode === "watch" ? "Wash ashore as a castaway" : "Leave your body and watch";
}
$("sliders").addEventListener("input", (e) => { const k = e.target.dataset.k; if (!k) return; sim.p[k] = Number(e.target.value); $("o_" + k).textContent = sim.p[k].toFixed(2); });
$("overlays").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; overlay = b.dataset.ov; dirty = true; buildLab(); });
$("newIsland").onclick = () => { const s = Math.max(1, Math.min(9999, Number($("seed").value) || 1)); const p = sim.p; sim = new Sim(s); Object.assign(sim.p, p); sel = null; pending = null; fx.length = 0; setMode(mode, true); $("lab").hidden = true; say(`Island number ${s}`, "you"); };
$("modeSwitch").onclick = () => { setMode(mode === "watch" ? "cast" : "watch"); $("lab").hidden = true; };

function setMode(m, fresh) {
  mode = m;
  const pl = sim.player;
  pl.active = m === "cast";
  if (m === "cast") {
    if (pl.dead) { pl.dead = false; pl.health = 100; pl.hunger = 25; pl.thirst = 25; pl.energy = 90; const i = sim.sandList[(Math.random() * sim.sandList.length) | 0]; pl.x = (i % W) + 0.5; pl.y = ((i / W) | 0) + 0.5; }
    tool = "hand"; cam.x = pl.x; cam.y = pl.y; cam.z = 16; sel = null;
  } else {
    if (tool === "hand" || tool === "spear" || tool === "sleep") tool = "look";
    if (fresh || cam.z > 12) fitIsland();
  }
  pending = null; dirty = true;
  renderTools(); buildLab();
}
$("goWatch").onclick = () => { setMode("watch", true); $("start").hidden = true; if ($("resume").hidden) { paused = false; speed = 4; } renderSpeed(); };
$("goCast").onclick = () => { setMode("cast"); $("start").hidden = true; if ($("resume").hidden) { paused = false; speed = 1; } renderSpeed(); say("You wake on a beach. Find fresh water before anything else", "you"); };
$("deadWatch").onclick = () => { $("dead").hidden = true; setMode("watch", true); };
$("deadNew").onclick = () => { $("dead").hidden = true; setMode("cast"); };

// ---------- the loop ----------
function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  const pl = sim.player, blocked = !$("start").hidden || !$("dead").hidden;
  let sp = paused || blocked ? 0 : speed;
  if (sp && pl.active && pl.asleep) sp = Math.max(sp, 32);
  acc += (dt / 1000) * 10 * sp;
  let n = 0;
  const t0 = performance.now();
  while (acc >= 1 && performance.now() - t0 < 12) { sim.step(); acc -= 1; n++; }
  if (acc > 3) acc = 0;
  if (n) dirty = true;
  if (mode === "cast" && !pl.dead && !blocked) {
    if (!pl.asleep) movePlayer(dt);
    cam.x += (pl.x - cam.x) * 0.12; cam.y += (pl.y - cam.y) * 0.12;
  } else if (!blocked) {
    const { dx, dy } = keyDir();
    if (dx || dy) { cam.x += (dx * dt * 0.5) / cam.z; cam.y += (dy * dt * 0.5) / cam.z; follow = false; dirty = true; }
    if (follow && sel && sel.kind === "animal" && !sel.ref.dead) { cam.x += (sel.ref.x - cam.x) * 0.1; cam.y += (sel.ref.y - cam.y) * 0.1; }
  }
  cam.x = Math.max(0, Math.min(W, cam.x)); cam.y = Math.max(0, Math.min(H, cam.y));
  drainEvents(now);
  draw(now, sp > 0 && sp <= 1 ? Math.min(1, acc) : 1);
  hud(now);
  requestAnimationFrame(frame);
}

resize();
fitIsland();
renderTools(); renderSpeed(); buildLab();
requestAnimationFrame(frame);

// for the screenshot and check tools
window.island = {
  get sim() { return sim; }, cam,
  run(n) { for (let k = 0; k < n; k++) sim.step(); sim.events.length = 0; dirty = true; },
  start(m) { $(m === "cast" ? "goCast" : "goWatch").click(); },
  set(o) { if (o.tool) { tool = o.tool; renderTools(); } if (o.z) setZoom(o.z); if (o.x !== undefined) { cam.x = o.x; cam.y = o.y; } if (o.overlay) { overlay = o.overlay; } if (o.speed !== undefined) { speed = o.speed; paused = o.speed === 0; renderSpeed(); } dirty = true; },
  tapWorld(x, y) { tap(sx(x), sy(y)); },
};
