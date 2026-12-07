// Draws the island on a small canvas that the page scales up, so every art pixel stays square and sharp.
import { W, H, T_SEA, T_SAND, T_ROCK, K_TREE, K_BUSH, K_BOULDER, K_STONE, PLANT, SPECIES } from "../core/config.js";
import { isMature } from "../core/world.js";
import { iconOf } from "../core/animals.js";
import { hash2 } from "../core/rng.js";
import { animalSprite, humanSprite, treeSprite, bushSprite, thing, icon, grassTile } from "./sprites.js";

const TS = 16;
export const SP_COLOR = { capybara: "#c2813a", deer: "#f0e2b0", monkey: "#b683dc", hornbill: "#ffd23c", leopard: "#ff6a3c", crocodile: "#6cc04a" };

const lerp = (a, b, t) => a + (b - a) * t;
function mix(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t)), g = Math.round(lerp(c1[1], c2[1], t)), b = Math.round(lerp(c1[2], c2[2], t));
  return "rgb(" + r + "," + g + "," + b + ")";
}
const SOIL = []; for (let k = 0; k <= 8; k++) SOIL.push(mix([178, 146, 96], [104, 78, 50], k / 8));
const FRUIT_AT = [[6, 9], [15, 7], [10, 14], [18, 13]], BERRY_AT = [[3, 4], [8, 3], [10, 6]], FALLEN_AT = [[-6, -1], [5, 0], [-2, 1], [8, -2]];

export function makeRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  const dark = document.createElement("canvas"), dctx = dark.getContext("2d");
  const R = { canvas, vw: 240, vh: 400, scale: 4, css: 1, camX: 0, camY: 0, time: 0, selected: null, ox: 0, oy: 0 };

  R.resize = () => {
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth || 390, ch = canvas.clientHeight || 844;
    const pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    R.scale = Math.max(1, Math.round(Math.min(pw, ph) / 232));
    R.vw = Math.ceil(pw / R.scale); R.vh = Math.ceil(ph / R.scale);
    canvas.width = R.vw; canvas.height = R.vh; dark.width = R.vw; dark.height = R.vh;
    R.css = cw / R.vw;
    ctx.imageSmoothingEnabled = false;
  };

  // Where on the island is this point of the page?
  R.toWorld = (cssX, cssY) => ({ x: R.camX + cssX / R.css / TS, y: R.camY + cssY / R.css / TS });

  function drawTiles(sim) {
    const w = sim.world, t = R.time;
    const x0 = Math.max(0, Math.floor(R.camX)), x1 = Math.min(W - 1, Math.ceil(R.camX + R.vw / TS));
    const y0 = Math.max(0, Math.floor(R.camY)), y1 = Math.min(H - 1, Math.ceil(R.camY + R.vh / TS));
    ctx.fillStyle = "#1c5f96"; ctx.fillRect(0, 0, R.vw, R.vh);
    const streams = [];
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const i = ty * W + tx, sx = tx * TS - R.ox, sy = ty * TS - R.oy, ter = w.terrain[i], h = hash2(tx, ty, 7);
      if (ter === T_SEA) {
        ctx.fillStyle = "#1c5f96"; ctx.fillRect(sx, sy, TS, TS);
        const ph = (t * 0.6 + h * 9) % 3;
        if (ph < 1) { ctx.fillStyle = "#3a7fb4"; ctx.fillRect(sx + ((h * 11) | 0), sy + ((h * 97) % 13 | 0), 4, 1); }
        continue;
      }
      if (w.wat[i] === 2) {
        ctx.fillStyle = w.lakeDepth[i] > 0.05 ? "#2a73ad" : "#3585bf"; ctx.fillRect(sx, sy, TS, TS);
        const ph = (t * 0.5 + h * 7) % 4;
        if (ph < 1) { ctx.fillStyle = "#6fb4e0"; ctx.fillRect(sx + 2 + ((h * 9) | 0), sy + 3 + ((h * 53) % 9 | 0), 3, 1); }
        ctx.fillStyle = "#8fd0ee";
        if (ty > 0 && w.wat[i - W] !== 2) ctx.fillRect(sx, sy, TS, 1);
        if (tx > 0 && w.wat[i - 1] !== 2) ctx.fillRect(sx, sy, 1, TS);
        if (tx < W - 1 && w.wat[i + 1] !== 2) ctx.fillRect(sx + TS - 1, sy, 1, TS);
        ctx.fillStyle = "#1d5a8c";
        if (ty < H - 1 && w.wat[i + W] !== 2) ctx.fillRect(sx, sy + TS - 1, TS, 1);
        continue;
      }
      if (ter === T_SAND) { ctx.fillStyle = "#e4d199"; ctx.fillRect(sx, sy, TS, TS); ctx.fillStyle = "#cdb97f"; ctx.fillRect(sx + ((h * 13) | 0), sy + ((h * 71) % 14 | 0), 2, 1); }
      else if (ter === T_ROCK) { ctx.fillStyle = "#8f8a7c"; ctx.fillRect(sx, sy, TS, TS); ctx.fillStyle = "#777266"; ctx.fillRect(sx + ((h * 12) | 0), sy + ((h * 61) % 13 | 0), 3, 2); ctx.fillStyle = "#a6a193"; ctx.fillRect(sx + ((h * 37) % 12 | 0), sy + ((h * 23) % 12 | 0), 2, 1); }
      else { ctx.fillStyle = SOIL[Math.min(8, (w.moist[i] * 9) | 0)]; ctx.fillRect(sx, sy, TS, TS); if (h < 0.3) { ctx.fillStyle = "rgba(60,40,20,0.25)"; ctx.fillRect(sx + ((h * 40) | 0), sy + ((h * 83) % 14 | 0), 2, 1); } }
      if (w.burnt[i] > 0.15) { ctx.fillStyle = "rgba(34,28,24," + Math.min(0.85, w.burnt[i]).toFixed(2) + ")"; ctx.fillRect(sx, sy, TS, TS); if (h > 0.6) { ctx.fillStyle = "#6b655c"; ctx.fillRect(sx + ((h * 13) | 0), sy + ((h * 31) % 13 | 0), 2, 1); } }
      const g = w.grass[i];
      if (g >= 0.08) {
        const level = g < 0.22 ? 1 : g < 0.4 ? 2 : g < 0.6 ? 3 : g < 0.8 ? 4 : 5, m = w.moist[i];
        ctx.drawImage(grassTile(level, h < 0.5 ? 0 : 1, m < 0.16 ? 0 : m < 0.36 ? 1 : 2), sx, sy);
      }
      if (w.wat[i] === 1) streams.push(i);
      if (w.fire[i] > 0) {
        ctx.fillStyle = "rgba(255,140,30,0.45)"; ctx.fillRect(sx, sy, TS, TS);
        ctx.drawImage(thing(((t * 8 + h * 10) | 0) % 2 ? "flame1" : "flame2"), sx + 4, sy + 4);
      }
    }
    // Streams go on last so a channel can run over tile corners and join up diagonally.
    for (const i of streams) {
      const tx = i % W, ty = (i / W) | 0, sx = tx * TS - R.ox, sy = ty * TS - R.oy;
      ctx.fillStyle = "#7a6238"; ctx.fillRect(sx + 2, sy + 2, TS - 4, TS - 4);
    }
    for (const i of streams) {
      const tx = i % W, ty = (i / W) | 0, sx = tx * TS - R.ox, sy = ty * TS - R.oy, h = hash2(tx, ty, 7);
      const up = ty > 0 && w.wat[i - W] > 0, dn = ty < H - 1 && w.wat[i + W] > 0, lf = tx > 0 && w.wat[i - 1] > 0, rt = tx < W - 1 && w.wat[i + 1] > 0;
      ctx.fillStyle = "#4b9bd2"; ctx.fillRect(sx + 3, sy + 3, TS - 6, TS - 6);
      if (up) ctx.fillRect(sx + 3, sy, TS - 6, 3);
      if (dn) ctx.fillRect(sx + 3, sy + TS - 3, TS - 6, 3);
      if (lf) ctx.fillRect(sx, sy + 3, 3, TS - 6);
      if (rt) ctx.fillRect(sx + TS - 3, sy + 3, 3, TS - 6);
      if (ty < H - 1 && !dn) {
        if (tx < W - 1 && !rt && w.wat[i + W + 1] > 0) ctx.fillRect(sx + TS - 6, sy + TS - 6, 12, 12);
        if (tx > 0 && !lf && w.wat[i + W - 1] > 0) ctx.fillRect(sx - 6, sy + TS - 6, 12, 12);
      }
      const ph = (t * 1.4 + h * 5) % 2;
      ctx.fillStyle = "#9fd6f2"; ctx.fillRect(sx + 4 + ((ph * 4) | 0), sy + 5 + ((h * 6) | 0), 3, 1);
    }
    return { x0, x1, y0, y1 };
  }

  function drawAnimal(sim, a, alpha, list) {
    const S = SPECIES[a.sp], w = sim.world;
    const x = a.px + (a.x - a.px) * alpha, y = a.py + (a.y - a.py) * alpha;
    if (x < R.camX - 2 || x > R.camX + R.vw / TS + 2 || y < R.camY - 3 || y > R.camY + R.vh / TS + 2) return;
    const moving = Math.abs(a.x - a.px) + Math.abs(a.y - a.py) > 0.004;
    const dx = a.x - a.px, dir = Math.abs(dx) > 0.002 ? (dx < 0 ? -1 : 1) : a.dir || 1;
    const st = a.state, young = a.age < S.mature * 0.6, tile = w.wat[(y | 0) * W + (x | 0)];
    let pose = "stand", lift = 0;
    const step = ((R.time * (a.fast ? 9 : 5) + a.id) | 0) % 2;
    if (st === "sleep") pose = "sleep";
    else if (st === "graze" && !moving || st === "eatfruit" || st === "eatmeat" || st === "drink") pose = "eat";
    else if (moving) pose = step ? "walk" : "stand";
    if (a.sp === "hornbill") {
      if (a.air || (moving && st !== "eatfruit")) { pose = step ? "walk" : "fly2"; lift = 13; }
      else if (a.inTree || st === "sleep" || st === "eatfruit") lift = 15;
    } else if (a.inTree) lift = 15;
    if (a.sp === "crocodile" && tile === 2 && st !== "lunge") pose = "swim";
    list.push({ y: y + (lift ? 0.6 : 0), a, x, yy: y, pose, lift, dir, young, kind: 0 });
  }

  function paintAnimal(sim, d) {
    const a = d.a, spr = animalSprite(a.sp, d.pose, d.dir, d.young);
    const sx = Math.round(d.x * TS - R.ox), sy = Math.round(d.yy * TS - R.oy);
    const bob = (a.state === "graze" || a.state === "eatfruit" || a.state === "eatmeat" || a.state === "drink" || a.state === "nurse") && ((R.time * 3 + a.id) | 0) % 2 ? 1 : 0;
    const top = sy - spr.height + 3 - d.lift + bob;
    if (d.pose !== "swim") { ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.fillRect(sx - (spr.width >> 1) + 2, sy + 2, spr.width - 4, 2); }
    if (R.selected && R.selected.type === "animal" && R.selected.ref === a) ring(sx, sy + 2, spr.width);
    ctx.drawImage(spr, sx - (spr.width >> 1), top);
    if (a.hp < SPECIES[a.sp].hp * 0.6 && a.lastHurt === "player") { ctx.fillStyle = "#c92a2a"; ctx.fillRect(sx - 4, top - 2, Math.max(1, Math.round(8 * a.hp / SPECIES[a.sp].hp)), 1); }
    let ic = a.state === "nurse" ? "nurse" : iconOf(a);
    if (ic === "eat" && SPECIES[a.sp].diet === "meat") ic = "meat";
    if (ic) ctx.drawImage(icon(ic), sx - 5, top - 12 + (((R.time * 2 + a.id) | 0) % 2));
  }

  function ring(sx, sy, wide) {
    const r = Math.max(7, (wide >> 1) + 2);
    ctx.fillStyle = "#fff6c8";
    for (let k = 0; k < 20; k++) {
      const an = (k / 20) * 6.283 + R.time * 1.5;
      ctx.fillRect(Math.round(sx + Math.cos(an) * r), Math.round(sy + Math.sin(an) * r * 0.45), 1, 1);
    }
  }

  function paintThing(sim, t) {
    const w = sim.world, sx = Math.round(t.x * TS - R.ox), base = Math.round(t.y * TS - R.oy) + 6;
    const sel = R.selected && R.selected.type === "thing" && R.selected.ref === t;
    if (t.kind === K_TREE) {
      const mature = isMature(t), stage = mature ? 2 : t.grown < PLANT.tree.mature * 0.4 ? 0 : 1;
      const spr = treeSprite(stage, t.stress > 0.4), left = sx - (spr.width >> 1), top = base - spr.height;
      if (sel) ring(sx, base - 1, spr.width);
      ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.fillRect(sx - (spr.width >> 2) - 1, base - 1, (spr.width >> 1) + 2, 2);
      ctx.drawImage(spr, left, top);
      if (mature) {
        for (let k = 0; k < Math.min(4, t.fruit); k++) { ctx.fillStyle = "#f29a1f"; ctx.fillRect(left + FRUIT_AT[k][0], top + FRUIT_AT[k][1], 2, 2); ctx.fillStyle = "#ffd27a"; ctx.fillRect(left + FRUIT_AT[k][0], top + FRUIT_AT[k][1], 1, 1); }
        for (let k = 0; k < Math.min(4, t.fallen); k++) { ctx.fillStyle = "#d9801a"; ctx.fillRect(sx + FALLEN_AT[k][0], base + FALLEN_AT[k][1], 2, 2); }
      }
      if (w.fire[t.i] > 0) { ctx.drawImage(thing(((R.time * 8) | 0) % 2 ? "flame1" : "flame2"), sx - 4, top + 4); ctx.drawImage(thing(((R.time * 8 + 1) | 0) % 2 ? "flame1" : "flame2"), sx - 8, top + 10); }
    } else if (t.kind === K_BUSH) {
      const mature = isMature(t), spr = bushSprite(mature, t.stress > 0.4), left = sx - (spr.width >> 1), top = base - spr.height;
      if (sel) ring(sx, base - 2, spr.width);
      ctx.drawImage(spr, left, top);
      if (mature) for (let k = 0; k < Math.min(3, t.fruit); k++) { ctx.fillStyle = "#c2306e"; ctx.fillRect(left + BERRY_AT[k][0], top + BERRY_AT[k][1], 2, 2); ctx.fillStyle = "#f08ab4"; ctx.fillRect(left + BERRY_AT[k][0], top + BERRY_AT[k][1], 1, 1); }
      if (w.fire[t.i] > 0) ctx.drawImage(thing(((R.time * 8) | 0) % 2 ? "flame1" : "flame2"), sx - 4, top);
    } else {
      const spr = thing(t.kind === K_BOULDER ? "boulder" : "stone");
      if (sel) ring(sx, base - 2, spr.width);
      ctx.drawImage(spr, sx - (spr.width >> 1), base - spr.height - (t.kind === K_STONE ? 3 : 0));
    }
  }

  function paintPlayer(sim, alpha) {
    const p = sim.player;
    if (p.ghost) return;
    const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha;
    const sx = Math.round(x * TS - R.ox), sy = Math.round(y * TS - R.oy);
    if (!p.alive) { ctx.drawImage(thing("bones"), sx - 5, sy - 2); return; }
    const pose = p.sleeping ? "sleep" : p.moving ? (((R.time * 7) | 0) % 2 ? "walk" : "stand") : "stand";
    const spr = humanSprite(pose, p.dir), top = sy - spr.height + 3;
    if (p.hidden) return;
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(sx - 4, sy + 2, 8, 2);
    ctx.drawImage(spr, sx - 5, top);
    if (p.tool && !p.sleeping) {
      const up = p.swing > 0 ? 3 : 0, name = p.tool === "spear" ? "spearUp" : p.tool === "torch" ? "torch" : "axe", tspr = thing(name);
      ctx.drawImage(tspr, sx + (p.dir > 0 ? 5 : -5 - tspr.width), top + 4 - up - (p.tool === "spear" ? 3 : 0));
    }
    if (p.busy) {
      const f = 1 - p.busy.t / p.busy.total;
      ctx.fillStyle = "rgba(20,16,14,0.8)"; ctx.fillRect(sx - 7, top - 5, 14, 3);
      ctx.fillStyle = "#ffe36e"; ctx.fillRect(sx - 6, top - 4, Math.round(12 * f), 1);
    }
  }

  function paintStruct(s) {
    const sx = Math.round(s.x * TS - R.ox), base = Math.round(s.y * TS - R.oy) + 6;
    if (s.kind === "campfire") {
      const spr = thing("campfire"); ctx.drawImage(spr, sx - 6, base - spr.height);
      if (s.fuel > 0) ctx.drawImage(thing(((R.time * 9) | 0) % 2 ? "flame1" : "flame2"), sx - 4, base - 15);
    } else if (s.kind === "shelter") { const spr = thing("shelter"); ctx.drawImage(spr, sx - 10, base - spr.height + 1); }
    else { const spr = thing("fence"); ctx.drawImage(spr, sx - 8, base - spr.height + 1); }
  }

  function paintDrop(d) {
    const sx = Math.round(d.x * TS - R.ox), sy = Math.round(d.y * TS - R.oy);
    if (sx < -20 || sy < -20 || sx > R.vw + 20 || sy > R.vh + 20) return;
    if (d.kind === "carcass") { const spr = thing(d.meat > 0.8 ? "carcass" : "bones"); ctx.drawImage(spr, sx - 5, sy - 2); if (R.selected && R.selected.ref === d) ring(sx, sy + 1, 12); }
    else if (d.kind === "dung") ctx.drawImage(thing("dung"), sx - 2, sy);
    else if (d.kind === "spear") ctx.drawImage(thing("spear"), sx - 6, sy);
  }

  function nightAndWeather(sim) {
    const p = sim.player, w = sim.world, darkness = (1 - sim.light) * 0.64;
    if (darkness > 0.02) {
      dctx.globalCompositeOperation = "source-over";
      dctx.clearRect(0, 0, R.vw, R.vh);
      dctx.fillStyle = "rgba(8,12,44," + darkness.toFixed(3) + ")"; dctx.fillRect(0, 0, R.vw, R.vh);
      dctx.globalCompositeOperation = "destination-out";
      const hole = (x, y, r) => {
        const sx = x * TS - R.ox, sy = y * TS - R.oy;
        if (sx < -r || sy < -r || sx > R.vw + r || sy > R.vh + r) return;
        const gr = dctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r);
        gr.addColorStop(0, "rgba(0,0,0,0.95)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        dctx.fillStyle = gr; dctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      };
      for (const s of sim.structs) if (s.kind === "campfire" && s.fuel > 0) hole(s.x, s.y - 0.3, 86 + Math.sin(R.time * 9) * 3);
      if (p.alive && !p.ghost && p.tool === "torch") hole(p.x, p.y - 0.5, 62 + Math.sin(R.time * 11) * 2);
      else if (p.alive && !p.ghost) hole(p.x, p.y - 0.4, 22);
      const lit = w.burning;
      for (let k = 0; k < lit.length; k += lit.length > 80 ? 3 : 1) hole((lit[k] % W) + 0.5, ((lit[k] / W) | 0) + 0.5, 30);
      ctx.drawImage(dark, 0, 0);
    }
    const rain = sim.weather.rain;
    if (rain > 0.04) {
      ctx.fillStyle = "rgba(60,90,130," + (rain * 0.16).toFixed(3) + ")"; ctx.fillRect(0, 0, R.vw, R.vh);
      ctx.fillStyle = "rgba(200,225,255,0.55)";
      const n = Math.round(rain * R.vw * 0.5);
      for (let k = 0; k < n; k++) {
        const x = (k * 97 + ((R.time * 60) | 0) * 3) % R.vw, y = (k * 57 + ((R.time * 260) | 0) + k * k) % R.vh;
        ctx.fillRect(x, y, 1, 4);
      }
    }
    if (p.hurtFlash > 0) { ctx.fillStyle = "rgba(200,20,20,0.28)"; ctx.fillRect(0, 0, R.vw, R.vh); }
  }

  R.draw = (sim, alpha, dt) => {
    R.time += dt;
    const p = sim.player, vwT = R.vw / TS, vhT = R.vh / TS;
    const fx = p.px + (p.x - p.px) * alpha, fy = p.py + (p.y - p.py) * alpha;
    const tx = R.follow ? R.follow.x : fx, ty = R.follow ? R.follow.y : fy;
    R.camX = Math.max(0, Math.min(W - vwT, tx - vwT / 2));
    R.camY = Math.max(0, Math.min(H - vhT, ty - vhT * 0.46));
    R.ox = Math.round(R.camX * TS); R.oy = Math.round(R.camY * TS);
    const v = drawTiles(sim), w = sim.world;
    if (R.selected && R.selected.type === "tile") {
      const i = R.selected.i, sx = (i % W) * TS - R.ox, sy = ((i / W) | 0) * TS - R.oy;
      ctx.strokeStyle = "#fff6c8"; ctx.lineWidth = 1; ctx.strokeRect(sx + 0.5, sy + 0.5, TS - 1, TS - 1);
    }
    for (const d of sim.drops) paintDrop(d);
    const list = [];
    for (let y = v.y0; y <= Math.min(H - 1, v.y1 + 2); y++) for (let x = Math.max(0, v.x0 - 1); x <= Math.min(W - 1, v.x1 + 1); x++) {
      const id = w.thingAt[y * W + x];
      if (id >= 0) { const t = w.things[id]; list.push({ y: t.y, t, kind: 1 }); }
    }
    for (const s of sim.structs) list.push({ y: s.y, s, kind: 2 });
    for (const a of sim.animals) if (a.alive) drawAnimal(sim, a, alpha, list);
    list.push({ y: fy, kind: 3 });
    list.sort((a, b) => a.y - b.y);
    const high = [];
    for (const d of list) {
      if (d.kind === 0) { if (d.lift) high.push(d); else paintAnimal(sim, d); }
      else if (d.kind === 1) paintThing(sim, d.t);
      else if (d.kind === 2) paintStruct(d.s);
      else paintPlayer(sim, alpha);
    }
    for (const d of high) paintAnimal(sim, d);
    for (const s of sim.shots) {
      const sx = Math.round(s.x * TS - R.ox), sy = Math.round(s.y * TS - R.oy) - 6;
      ctx.fillStyle = "#e9dcc0"; ctx.fillRect(sx - 3, sy, 7, 1); ctx.fillStyle = "#c2c4c6"; ctx.fillRect(s.vx > 0 ? sx + 3 : sx - 4, sy - 1, 2, 3);
    }
    nightAndWeather(sim);
  };

  // The whole island at one pixel per tile, for the journal.
  R.map = (sim, cv, layer) => {
    const g = cv.getContext("2d"), w = sim.world, img = g.createImageData(W, H), px = img.data;
    for (let i = 0; i < W * H; i++) {
      let c;
      const ter = w.terrain[i];
      if (ter === T_SEA) c = [28, 95, 150];
      else if (w.wat[i]) c = [70, 150, 210];
      else if (w.fire[i] > 0) c = [255, 140, 30];
      else if (w.burnt[i] > 0.3) c = [52, 44, 38];
      else if (ter === T_SAND) c = [228, 209, 153];
      else if (ter === T_ROCK) c = [143, 138, 124];
      else { const gr = Math.min(1, w.grass[i]); c = [lerp(168, 63, gr), lerp(138, 145, gr), lerp(92, 64, gr)]; }
      const id = w.thingAt[i];
      if (id >= 0) { const t = w.things[id]; if (t.kind === K_TREE) c = [22, 84, 40]; else if (t.kind === K_BUSH) c = [46, 110, 54]; }
      px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255;
    }
    cv.width = W * 2; cv.height = H * 2;
    const tmp = document.createElement("canvas"); tmp.width = W; tmp.height = H; tmp.getContext("2d").putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(tmp, 0, 0, W * 2, H * 2);
    for (const a of sim.animals) { if (!a.alive) continue; g.fillStyle = "#14100e"; g.fillRect(a.x * 2 - 2, a.y * 2 - 2, 4, 4); g.fillStyle = SP_COLOR[a.sp]; g.fillRect(a.x * 2 - 1, a.y * 2 - 1, 3, 3); }
    for (const s of sim.structs) { g.fillStyle = "#ffffff"; g.fillRect(s.x * 2 - 1, s.y * 2 - 1, 3, 3); }
    const p = sim.player;
    if (!p.ghost) { g.fillStyle = "#14100e"; g.fillRect(p.x * 2 - 4, p.y * 2 - 4, 8, 8); g.fillStyle = "#ffffff"; g.fillRect(p.x * 2 - 3, p.y * 2 - 3, 6, 6); g.fillStyle = "#e23c3c"; g.fillRect(p.x * 2 - 2, p.y * 2 - 2, 4, 4); }
  };

  return R;
}
