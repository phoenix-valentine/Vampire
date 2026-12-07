// All the pixel art, drawn in code. Every picture is a few rows of letters and a palette.
const cache = new Map();

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

function art(rows, pal) {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  const c = canvas(w, h), g = c.getContext("2d");
  for (let y = 0; y < h; y++) for (let x = 0; x < rows[y].length; x++) {
    const ch = rows[y][x];
    if (ch === "." || ch === " ") continue;
    g.fillStyle = pal[ch] || "#f0f";
    g.fillRect(x, y, 1, 1);
  }
  return c;
}

function flip(src) {
  const c = canvas(src.width, src.height), g = c.getContext("2d");
  g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0);
  return c;
}

function scaled(src, f) {
  const c = canvas(Math.max(3, Math.round(src.width * f)), Math.max(3, Math.round(src.height * f))), g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

const K = "#231a16";

// ---------------------------------------------------------------------------------- animals
const ANIMALS = {
  capybara: {
    pal: { b: "#a06e3c", l: "#c08f55", d: "#5c3a20", e: K, n: "#3a2416" },
    stand: [
      "..............",
      ".........d..d.",
      "...lllllbbbbbb",
      "..llllbbbbbebb",
      ".bbbbbbbbbbbbn",
      ".bbbbbbbbbbbbn",
      ".bbbbbbbbbbbb.",
      "..bbbbbbbbbb..",
      "..d.d....d.d..",
      "..d.d....d.d..",
    ],
    walk: [
      "..............",
      ".........d..d.",
      "...lllllbbbbbb",
      "..llllbbbbbebb",
      ".bbbbbbbbbbbbn",
      ".bbbbbbbbbbbbn",
      ".bbbbbbbbbbbb.",
      "..bbbbbbbbbb..",
      ".d...d..d...d.",
      "d.....d.d....d",
    ],
    eat: [
      "..............",
      "..............",
      "...lllllbb....",
      "..llllbbbbbd.d",
      ".bbbbbbbbbbbbb",
      ".bbbbbbbbbbbeb",
      ".bbbbbbbbbbbbb",
      "..bbbbbbbbbbbn",
      "..d.d....d.dnn",
      "..d.d....d.d..",
    ],
    sleep: [
      "..............",
      "..............",
      "..............",
      "..............",
      ".........d..d.",
      "...lllllbbbbbb",
      "..llllbbbbbkbb",
      ".bbbbbbbbbbbbn",
      ".bbbbbbbbbbbbb",
      "..dbbbbbbbbdd.",
    ],
  },
  deer: {
    pal: { t: "#c49a62", l: "#e8d2a6", d: "#6b4a2c", e: K, w: "#f4ecd8", n: K },
    stand: [
      "..........d.d.",
      "..........tt..",
      ".........ttet.",
      ".........tttn.",
      ".........tt...",
      ".wtttttttttt..",
      ".tttttttttt...",
      ".tttttttttt...",
      ".ttllllllt....",
      "..t.t...t.t...",
      "..t.t...t.t...",
      "..t.t...t.t...",
      "..d.d...d.d...",
    ],
    walk: [
      "..........d.d.",
      "..........tt..",
      ".........ttet.",
      ".........tttn.",
      ".........tt...",
      ".wtttttttttt..",
      ".tttttttttt...",
      ".tttttttttt...",
      ".ttllllllt....",
      "..t..t..t..t..",
      ".t...t...t.t..",
      ".t....t..t..t.",
      ".d....d..d..d.",
    ],
    eat: [
      "..............",
      "..............",
      "..............",
      "..............",
      "..............",
      ".wttttttttt...",
      ".ttttttttttt..",
      ".tttttttttttt.",
      ".ttlllllltttd.",
      "..t.t...t.ttt.",
      "..t.t...t.tet.",
      "..t.t...t.ttt.",
      "..d.d...d.d.n.",
    ],
    sleep: [
      "..............",
      "..............",
      "..............",
      "..............",
      "..............",
      "..............",
      "..............",
      "..........d.d.",
      "..........tt..",
      ".wtttttttttkt.",
      ".tttttttttttn.",
      ".ttllllllttt..",
      "..ddttttttdd..",
    ],
  },
  monkey: {
    pal: { m: "#5b3b28", f: "#d9a877", e: K, d: "#3d2619" },
    stand: [
      "...........",
      "d....mmmm..",
      "d...mmffm..",
      "d...mfefe..",
      ".d..mmfff..",
      ".d.mmmmm...",
      "..dmmmmmm..",
      "...mmmmmm..",
      "...mm..mm..",
      "...m....m..",
      "...d....d..",
    ],
    walk: [
      "...........",
      ".....mmmm..",
      "d...mmffm..",
      "d...mfefe..",
      "d...mmfff..",
      ".d.mmmmm...",
      "..dmmmmmmm.",
      "...mmmmmm.m",
      "..mm....m..",
      ".m.......m.",
      ".d.......d.",
    ],
    eat: [
      "...........",
      "d....mmmm..",
      "d...mmffm..",
      "d...mfefe..",
      ".d..mmfof..",
      ".d.mmmmom..",
      "..dmmmmmm..",
      "...mmmmmm..",
      "...mm..mm..",
      "...m....m..",
      "...d....d..",
    ],
    sleep: [
      "...........",
      "...........",
      "...........",
      "...........",
      "...........",
      "....mmmm...",
      "...mmmmmm..",
      "..mmmmmffm.",
      "..mmmmmfkf.",
      "d.mmmmmmm..",
      ".dddmmmdd..",
    ],
  },
  hornbill: {
    pal: { k: "#1d1b22", w: "#f1ead8", y: "#f5b82e", o: "#e2701c", e: "#f4f4f4", d: "#55504a" },
    stand: [
      "......oo....",
      ".....kkoyy..",
      "....kkekyyy.",
      "....kkkk.y..",
      "...kkkww....",
      "..kkkkww....",
      ".kkkkkw.....",
      "kkk.d.d.....",
      "kk..d.d.....",
    ],
    walk: [
      "kkk.........",
      ".kkkk..oo...",
      "..kkkkkkoyy.",
      "kkkkkkkekyyy",
      ".kkkkkkkk.y.",
      "....kwwk....",
      "....kww.....",
      "............",
      "............",
    ],
    fly2: [
      "............",
      ".......oo...",
      "..kkkkkkoyy.",
      "kkkkkkkekyyy",
      ".kkkkkkkk.y.",
      "..kkkwwk....",
      ".kkkkww.....",
      "kkk.........",
      "............",
    ],
    eat: [
      "............",
      "............",
      "....kkkk....",
      "...kkkkekoo.",
      "...kkkwwyyy.",
      "..kkkkwwyy..",
      ".kkkkkw.y...",
      "kkk.d.d.....",
      "kk..d.d.....",
    ],
    sleep: [
      "............",
      "............",
      "............",
      ".....kkk....",
      "....kkkkoo..",
      "...kkkkkyy..",
      "..kkkkkwyy..",
      ".kkkkkww....",
      "kkk.d.d.....",
    ],
  },
  leopard: {
    pal: { y: "#e3b04b", l: "#f3dc9c", s: "#4a2f14", e: K, n: "#2a1a10", d: "#b98a34" },
    stand: [
      "..................",
      "d.............y.y.",
      ".d...........yyyyy",
      ".d..yysyyysyyyyeyy",
      "..dyyyysyyyysyyyyn",
      "...ysyyyysyyyyyll.",
      "...yyysyyyysyyl...",
      "...yyllllllyyy....",
      "...y.y.....y.y....",
      "...y.y.....y.y....",
      "...d.d.....d.d....",
    ],
    walk: [
      "..................",
      "..............y.y.",
      "ddd..........yyyyy",
      "...dyysyyysyyyyeyy",
      "...yyyysyyyysyyyyn",
      "...ysyyyysyyyyyll.",
      "...yyysyyyysyyl...",
      "...yyllllllyyy....",
      "..y...y...y...y...",
      ".y.....y.y.....y..",
      ".d.....d.d.....d..",
    ],
    eat: [
      "..................",
      "..................",
      "d.................",
      ".d..yysyyysyy.....",
      ".d.yyyysyyyysyy.y.",
      "..dysyyyysyyyyyyyy",
      "...yyysyyyysyyyeyy",
      "...yyllllllyyyyyyn",
      "...y.y.....y.yll..",
      "...y.y.....y.y....",
      "...d.d.....d.d....",
    ],
    sleep: [
      "..................",
      "..................",
      "..................",
      "..................",
      "..................",
      "..............y.y.",
      "....yysyyysyyyyyyy",
      "...yyyysyyyysyykyy",
      "d..ysyyyysyyyyyyyn",
      ".d.yyysyyyysyyyll.",
      "..ddddllllllddd...",
    ],
  },
  crocodile: {
    pal: { g: "#4f7a3a", G: "#35582a", l: "#c9c58a", e: "#f2d544", k: K, w: "#f4f1e0" },
    stand: [
      ".....................",
      "................ee...",
      "...GgGgGgGgGggggggggg",
      "ggggggggggggggggkgggg",
      ".gggggggggggggggwgwgw",
      "...lllllllllllllllll.",
      "....gg.......gg......",
      "....g........g.......",
    ],
    walk: [
      ".....................",
      "................ee...",
      "...GgGgGgGgGggggggggg",
      "ggggggggggggggggkgggg",
      ".gggggggggggggggwgwgw",
      "...lllllllllllllllll.",
      "...gg.........gg.....",
      "..g............g.....",
    ],
    eat: [
      ".....................",
      "................ee.gg",
      "...GgGgGgGgGgggggggg.",
      "ggggggggggggggggk....",
      ".ggggggggggggggggwgw.",
      "...llllllllllllllllgg",
      "....gg.......gg......",
      "....g........g.......",
    ],
    sleep: [
      ".....................",
      ".....................",
      ".....................",
      "...GgGgGgGgGgggggggg.",
      "ggggggggggggggggkgggg",
      ".gggggggggggggggggggg",
      "..glllllllllllllllll.",
      "...gg........gg......",
    ],
    swim: [
      ".....................",
      ".....................",
      ".....................",
      "................ee...",
      "...G.G.G.G.G..ggkgg..",
      ".....................",
      ".....................",
      ".....................",
    ],
  },
};

const HUMAN = {
  pal: { h: "#2b1d14", s: "#c98d5e", e: K, l: "#5d8a3a", d: "#9a6840" },
  stand: [
    "...hhhh...",
    "..hhhhhh..",
    "..hssssh..",
    "..sessse..",
    "..ssssss..",
    "...ssss...",
    "..ssssss..",
    ".ssssssss.",
    ".s.ssss.s.",
    ".s.llll.s.",
    "...llll...",
    "...s..s...",
    "...s..s...",
    "...d..d...",
  ],
  walk: [
    "...hhhh...",
    "..hhhhhh..",
    "..hssssh..",
    "..sessse..",
    "..ssssss..",
    "...ssss...",
    "..ssssss..",
    ".ssssssss.",
    "s..ssss..s",
    "...llll...",
    "...llll...",
    "..s....s..",
    ".s......s.",
    ".d......d.",
  ],
  sleep: [
    "..........",
    "..........",
    "..........",
    "..........",
    "..........",
    "..........",
    "..........",
    "..........",
    "..........",
    "..........",
    "hhh.......",
    "hsssssllss",
    "hsksssllss",
    ".dddddlldd",
  ],
};

// One animal picture: species, pose, facing, young or grown.
export function animalSprite(sp, pose, dir, young) {
  const key = sp + pose + dir + (young ? "y" : "a");
  let c = cache.get(key);
  if (c) return c;
  const A = ANIMALS[sp];
  c = art(A[pose] || A.stand, A.pal);
  if (sp === "deer" && young) {
    // Fawns carry white spots.
    const g = c.getContext("2d"); g.fillStyle = "#f4ecd8";
    for (const [x, y] of [[3, 6], [5, 7], [7, 6], [9, 7]]) g.fillRect(x, y, 1, 1);
  }
  if (young) c = scaled(c, 0.66);
  if (dir < 0) c = flip(c);
  cache.set(key, c);
  return c;
}

export function humanSprite(pose, dir) {
  const key = "human" + pose + dir;
  let c = cache.get(key);
  if (c) return c;
  c = art(HUMAN[pose] || HUMAN.stand, HUMAN.pal);
  if (dir < 0) c = flip(c);
  cache.set(key, c);
  return c;
}

// ---------------------------------------------------------------------------------- plants
function blob(g, cx, cy, rx, ry, col) {
  g.fillStyle = col;
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.01))));
    g.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}

// Trees in three sizes: sapling, young, grown. Fruit is drawn on top by the renderer.
export function treeSprite(stage, dry) {
  const key = "tree" + stage + (dry ? "d" : "");
  let c = cache.get(key);
  if (c) return c;
  const dark = dry ? "#6d6a2c" : "#1f5a2c", mid = dry ? "#8e8a3a" : "#2f7d3a", light = dry ? "#aaa54a" : "#4aa24c";
  if (stage === 0) {
    c = canvas(7, 9); const g = c.getContext("2d");
    g.fillStyle = "#6b4526"; g.fillRect(3, 5, 1, 4);
    blob(g, 3, 3, 2, 2, mid); g.fillStyle = light; g.fillRect(2, 2, 2, 1);
  } else if (stage === 1) {
    c = canvas(14, 18); const g = c.getContext("2d");
    g.fillStyle = "#6b4526"; g.fillRect(6, 10, 2, 8); g.fillStyle = "#4e311b"; g.fillRect(7, 10, 1, 8);
    blob(g, 7, 6, 6, 5, dark); blob(g, 6, 5, 5, 4, mid); blob(g, 5, 4, 2, 1, light);
  } else {
    c = canvas(24, 30); const g = c.getContext("2d");
    g.fillStyle = "#6b4526"; g.fillRect(10, 17, 4, 13); g.fillStyle = "#4e311b"; g.fillRect(12, 17, 2, 13);
    g.fillStyle = "#6b4526"; g.fillRect(9, 28, 6, 2);
    blob(g, 12, 11, 11, 9, dark); blob(g, 11, 10, 10, 8, mid);
    blob(g, 7, 7, 3, 2, light); blob(g, 15, 6, 3, 2, light); blob(g, 11, 12, 3, 1, light);
    g.fillStyle = dark; for (const [x, y] of [[5, 13], [17, 12], [10, 4], [19, 8], [8, 16]]) g.fillRect(x, y, 2, 1);
  }
  cache.set(key, c);
  return c;
}

export function bushSprite(grown, dry) {
  const key = "bush" + grown + (dry ? "d" : "");
  let c = cache.get(key);
  if (c) return c;
  const dark = dry ? "#7a7436" : "#2c6b34", mid = dry ? "#9a9442" : "#3f8f42", light = dry ? "#b6b05a" : "#63b356";
  if (!grown) { c = canvas(7, 6); const g = c.getContext("2d"); blob(g, 3, 3, 3, 2, mid); g.fillStyle = light; g.fillRect(2, 2, 2, 1); }
  else {
    c = canvas(14, 11); const g = c.getContext("2d");
    blob(g, 7, 6, 6, 4, dark); blob(g, 6, 5, 5, 3, mid); blob(g, 4, 4, 2, 1, light); blob(g, 9, 5, 1, 1, light);
    g.fillStyle = "#4e311b"; g.fillRect(6, 10, 2, 1);
  }
  cache.set(key, c);
  return c;
}

const THINGS = {
  boulder: { pal: { g: "#8d8f92", l: "#b4b6b8", d: "#5d5f63" }, rows: [
    "....llll......", "..llllllgg....", ".lllllggggg...", ".llggggggggd..", "gggggggggggdd.", "ggggggggggddd.", "gggggggdddddd.", ".dgggdddddddd.", "..dddddddddd..",
  ] },
  stone: { pal: { g: "#9a9c9f", l: "#c2c4c6", d: "#66686c" }, rows: [".ll..", "lggd.", "gggdd", ".ddd."] },
  campfire: { pal: { s: "#77797c", w: "#5a3a1e", k: "#2b2420" }, rows: [
    "............", "............", "............", "............", "............", "............", "..w......w..", "...ww..ww...", ".s..wwww..s.", "sss.kkkk.sss", ".ssssssssss.",
  ] },
  flame1: { pal: { r: "#e2501c", o: "#f59a23", y: "#ffe36e" }, rows: ["....r...", "...ro...", "..roor..", "..royor.", ".rooyor.", ".royyyor", ".royyyor", "..rooor."] },
  flame2: { pal: { r: "#e2501c", o: "#f59a23", y: "#ffe36e" }, rows: ["...r....", "....or..", "..rroo..", ".roryor.", ".royyor.", "royyyor.", ".royyor.", "..roor.."] },
  shelter: { pal: { l: "#6f9a3c", d: "#4d7128", w: "#6b4526", k: "#241a12", h: "#8fb84e" }, rows: [
    ".........ww.........",
    "........hllw........",
    ".......hllldw.......",
    "......hlllllld......",
    ".....hllllllldd.....",
    "....hlllldlllldd....",
    "...hllldllllldldd...",
    "..hllllllkkllllddd..",
    ".hllldllkkkkllldldd.",
    "hllllllkkkkkklllddd.",
    "wlldllkkkkkkkkldlddw",
    "w.....kkkkkkkk.....w",
  ] },
  fence: { pal: { w: "#8a6236", d: "#5f4022", l: "#a87c48" }, rows: [
    ".l....l....l....",
    ".w....w....w....",
    "lwllllwllllwllll",
    "dwddddwddddwdddd",
    ".w....w....w....",
    "lwllllwllllwllll",
    "dwddddwddddwdddd",
    ".w....w....w....",
    ".d....d....d....",
  ] },
  carcass: { pal: { r: "#8f2f2a", b: "#efe7d4", d: "#5e1f1c" }, rows: ["...b.b.b...", "..rbrbrbr..", ".rrrrrrrrb.", "brrdrrdrrbb", ".drrrrrrd.."] },
  bones: { pal: { b: "#efe7d4", d: "#bdb49c" }, rows: ["..b.b.b...", ".bdbdbdb.b", "b.b.b.b.bb", "..d.d.d..."] },
  dung: { pal: { d: "#4b3320", l: "#6a4a2e" }, rows: [".l..", "ldl.", "dddl"] },
  spear: { pal: { w: "#8a6236", s: "#c2c4c6" }, rows: ["..........ss", "wwwwwwwwwwss", "..........ss"] },
  axe: { pal: { w: "#8a6236", s: "#c2c4c6", d: "#77797c" }, rows: [".ssd", "sssw", ".sdw", "...w", "...w", "...w"] },
  spearUp: { pal: { w: "#8a6236", s: "#c2c4c6" }, rows: [".s.", "sss", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w.", ".w."] },
  torch: { pal: { w: "#8a6236", r: "#e2501c", y: "#ffe36e" }, rows: [".r.", "ryr", "ryr", ".w.", ".w.", ".w.", ".w."] },
  torchOff: { pal: { w: "#8a6236", k: "#2b2420" }, rows: ["...", ".k.", "kkk", ".w.", ".w.", ".w.", ".w."] },
};

export function thing(name) {
  let c = cache.get("t" + name);
  if (!c) { c = art(THINGS[name].rows, THINGS[name].pal); cache.set("t" + name, c); }
  return c;
}

// ---------------------------------------------------------------------------------- icons
const ICONS = {
  sleep: { pal: { z: "#dfe8ff" }, rows: ["zzzz...", "..z....", ".z..zzz", "zzzz.z.", "....zzz", ".......", "......."] },
  drink: { pal: { b: "#57b6ee", l: "#c9ecff" }, rows: ["...b...", "..bbb..", "..blb..", ".bblbb.", ".bbbbb.", "..bbb..", "......."] },
  eat: { pal: { g: "#7fd45a", d: "#3f8f42" }, rows: [".....g.", "...ggg.", "..gggd.", ".ggdg..", ".gdg...", "d......", "......."] },
  meat: { pal: { r: "#d2463c", w: "#f2ead8" }, rows: ["..rrr..", ".rrrrr.", ".rrrrr.", "..rrr..", "...w...", "..ww...", "......."] },
  flee: { pal: { y: "#ffd84a" }, rows: ["..yyy..", "..yyy..", "..yyy..", "...y...", "...y...", ".......", "...y..."] },
  mate: { pal: { p: "#ff7aa8" }, rows: [".pp.pp.", "ppppppp", "ppppppp", ".ppppp.", "..ppp..", "...p...", "......."] },
  hunt: { pal: { r: "#ff5a3c" }, rows: ["r.r.r..", "r.r.r..", "r.r.r..", ".r.r.r.", ".r.r.r.", "..r.r.r", "......."] },
  poop: { pal: { d: "#8a5a34", l: "#b07a48" }, rows: ["...l...", "..ldd..", "..ddd..", ".ldddd.", ".ddddd.", "ddddddd", "......."] },
  search: { pal: { w: "#f4f1e0" }, rows: [".www...", "w...w..", "....w..", "..ww...", "..w....", ".......", "..w...."] },
  nurse: { pal: { w: "#ffffff", p: "#ff7aa8" }, rows: [".......", ".p...p.", "ppp.ppp", ".ppppp.", "..ppp..", "...p...", "......."] },
  preg: { pal: { p: "#ffb0cc" }, rows: [".......", "..ppp..", ".p...p.", ".p.p.p.", ".p...p.", "..ppp..", "......."] },
};

export function icon(name) {
  let c = cache.get("i" + name);
  if (c) return c;
  const src = art(ICONS[name].rows, ICONS[name].pal);
  // A dark plate behind the icon keeps it readable on grass, sand and water alike.
  c = canvas(11, 11); const g = c.getContext("2d");
  g.fillStyle = "rgba(20,16,14,0.78)"; g.fillRect(1, 0, 9, 11); g.fillRect(0, 1, 11, 9);
  g.drawImage(src, 2, 2);
  cache.set("i" + name, c);
  return c;
}

// Grass tufts for a tile: five levels of cover, two variants, three states of thirst.
export function grassTile(level, variant, tone) {
  const key = "g" + level + variant + tone;
  let c = cache.get(key);
  if (c) return c;
  c = canvas(16, 16); const g = c.getContext("2d");
  const base = [["#b9a44e", "#cdbb62", "#9c8a3e"], ["#6fa53f", "#86bb4e", "#55873a"], ["#3f9140", "#55ab4e", "#2f7436"]][tone];
  let s = (level * 7919 + variant * 104729 + 17) >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  if (level >= 4) { g.fillStyle = base[0]; g.fillRect(0, 0, 16, 16); }
  else if (level === 3) { g.fillStyle = base[0]; for (let k = 0; k < 150; k++) g.fillRect((rnd() * 16) | 0, (rnd() * 16) | 0, 2, 1); }
  const blades = [0, 9, 22, 30, 26, 34][level];
  for (let k = 0; k < blades; k++) {
    const x = (rnd() * 16) | 0, y = (rnd() * 15) | 0;
    g.fillStyle = base[rnd() < 0.5 ? 1 : 2];
    g.fillRect(x, y, 1, level >= 5 ? 3 : 2);
  }
  cache.set(key, c);
  return c;
}
