// Every number of the island lives here. Rates are per game day unless a name says otherwise.

export const W = 160;
export const H = 160;
export const N = W * H;
export const DAY = 600; // real seconds in one game day at normal speed
export const DT = 0.1; // seconds per simulation tick
export const TICKS_PER_DAY = DAY / DT;
export const CH = 8; // chunk size in tiles
export const CW = W / CH;
export const CHN = CW * CW;
export const START_HOUR = 7;

export const T_SEA = 0, T_SAND = 1, T_SOIL = 2, T_ROCK = 3;
export const K_TREE = 1, K_BUSH = 2, K_BOULDER = 3, K_STONE = 4;

export const WATER = {
  step: 2, // seconds between water updates
  rainGain: 2.4, // moisture per day of full rain
  evap: 0.55, // share of moisture lost per day in full sun
  field: 0.3, // moisture above this drains away downhill
  drain: 0.7,
  streamOn: 12, // flow needed to show a stream
  streamOff: 8,
  river: 60,
  lakeFill: 1.5,
  lakeEvap: 0.22,
  bank: [1, 0.85, 0.65, 0.48], // moisture the ground keeps this many tiles from water
};

export const WEATHER = {
  dryMean: 0.62, // mean days between showers
  dryMax: 2, // the longest the sky stays dry, in days
  rainMean: 0.16, // mean length of a shower in days
  seasonDays: 14, // one wet season plus one dry season
  seasonSwing: 0.35,
};

export const GRASS = {
  step: 5, // seconds between visits to a tile
  rate: 1.2, // logistic growth per day at full moisture
  dryAt: 0.13, // below this moisture grass dies back
  wilt: 0.3,
  floor: 0.04, // roots that grazing cannot remove
  creep: 0.006, // chance per visit that a bare tile is seeded by a green neighbour
  shade: 0.6, // cap under a tree
  sandCap: 0.18,
};

export const PLANT = {
  step: 6,
  tree: {
    mature: 3.0, life: 110, lifeSwing: 25, maxFruit: 4, fruitRate: 0.7, needs: 0.2, sproutAt: 0.36,
    drought: 2.5, drink: 0.12, germ: 0.12, fall: 0.3, rot: 0.6, maxFallen: 4, wood: 4,
  },
  bush: {
    mature: 1.6, life: 60, lifeSwing: 12, maxFruit: 3, fruitRate: 0.8, needs: 0.15, sproutAt: 0.27,
    drought: 2.5, drink: 0.06, germ: 0.12, fall: 0, rot: 0, maxFallen: 0, wood: 0,
  },
};

export const FIRE = {
  step: 0.5,
  spread: 0.45, // chance scale per step into one neighbour
  grassBurn: 3, // seconds a grass tile burns
  plantBurn: 8,
  ashDays: 3, // how long ash keeps a tile bare
  rainOut: 0.25,
  damage: 28, // health per second to anything standing in it
};

// active: hours of the day when the species is up. Outside them it sleeps unless a need is urgent.
export const SPECIES = {
  capybara: {
    name: "Capybara", role: "Grazer", diet: "grass", fruit: false,
    group: [4, 7], maxGroup: 9, spread: 4.5, homeNearWater: true, swims: true,
    walk: 1.5, run: 4.9, sense: 6.5, fearPlayer: 4.5,
    active: [[5.5, 19.5]],
    hungerPerDay: 1.7, eatAt: 0.18, thirstPerDay: 3.0, drinkAt: 0.45,
    awakeDrain: 1.2, sleepGain: 3.2,
    graze: 0.13, grassFood: 0.075, breedPlenty: 0.5, fruitFood: 0, berryFood: 0,
    gest: 1.7, litter: [1, 1], mature: 3.5, wean: 0.9, restAfterBirth: 2.2, breedCond: 0.62, life: 30,
    digest: 0.15, hp: 40, meat: 5, starveDays: 0.8, condRate: 1.6,
    fears: ["leopard", "crocodile"], founders: 10,
  },
  deer: {
    name: "Forest deer", role: "Browser", diet: "grass", fruit: true,
    group: [2, 4], maxGroup: 6, spread: 5, homeNearWater: false,
    walk: 1.9, run: 6.3, sense: 8, fearPlayer: 6,
    active: [[4.5, 9.5], [16, 21.5]],
    hungerPerDay: 1.35, eatAt: 0.3, thirstPerDay: 1.7, drinkAt: 0.55,
    awakeDrain: 1.5, sleepGain: 2.4,
    graze: 0.1, grassFood: 0.075, fruitFood: 0.1, berryFood: 0, breedPlenty: 0.5,
    gest: 2.1, litter: [1, 1], mature: 3.8, wean: 1.0, restAfterBirth: 3.5, breedCond: 0.62, life: 34,
    digest: 0.2, hp: 36, meat: 6, starveDays: 0.8, condRate: 1.5,
    fears: ["leopard", "crocodile"], founders: 14,
  },
  monkey: {
    name: "Monkey", role: "Fruit eater", diet: "fruit", fruit: true, climbs: true,
    group: [5, 8], maxGroup: 11, spread: 5, homeNearWater: false,
    walk: 2.2, run: 5.4, sense: 9, fearPlayer: 3.5,
    active: [[6, 18.5]],
    hungerPerDay: 1.3, eatAt: 0.35, thirstPerDay: 1.15, drinkAt: 0.6,
    awakeDrain: 1.5, sleepGain: 2.6,
    graze: 0, grassFood: 0, fruitFood: 0.17, berryFood: 0.07, fruitWater: 0.1, breedPlenty: 0.3,
    gest: 2.4, litter: [1, 1], mature: 4.2, wean: 1.3, restAfterBirth: 2.6, breedCond: 0.68, life: 36,
    digest: 0.25, hp: 22, meat: 3, starveDays: 0.9, condRate: 1.4,
    fears: ["leopard"], founders: 5,
  },
  hornbill: {
    name: "Hornbill", role: "Fruit eater", diet: "fruit", fruit: true, flies: true, climbs: true, nests: true,
    group: [2, 3], maxGroup: 5, spread: 6, homeNearWater: false,
    walk: 4.6, run: 6.5, sense: 12, fearPlayer: 3,
    active: [[6.5, 18]],
    hungerPerDay: 1.2, eatAt: 0.4, thirstPerDay: 0.9, drinkAt: 0.7,
    awakeDrain: 1.5, sleepGain: 2.6,
    graze: 0, grassFood: 0, fruitFood: 0.17, berryFood: 0.05, fruitWater: 0.12, breedPlenty: 0.3,
    gest: 2.2, litter: [1, 1], mature: 3.6, wean: 1.0, restAfterBirth: 3.0, breedCond: 0.7, life: 30,
    digest: 0.1, hp: 12, meat: 1, starveDays: 0.7, condRate: 1.4,
    fears: [], founders: 8,
  },
  leopard: {
    name: "Leopard", role: "Hunter", diet: "meat", solitary: true,
    group: [1, 1], maxGroup: 1, spread: 16, homeNearWater: false, territory: 30,
    walk: 1.8, stalk: 1.15, run: 6.9, sense: 10, charge: 3.3, stamina: 3.8, fearPlayer: 0,
    active: [[18, 24], [0, 7.5]],
    hungerPerDay: 0.32, eatAt: 0.55, thirstPerDay: 1.5, drinkAt: 0.6,
    awakeDrain: 1.6, sleepGain: 2.4,
    meatFood: 0.17, eatRate: 0.4, breedPlenty: 0.6,
    gest: 3.5, litter: [1, 1], mature: 5, wean: 1.6, restAfterBirth: 10, breedCond: 0.66, life: 60,
    digest: 0.6, hp: 90, meat: 6, starveDays: 3, condRate: 0.9,
    prey: ["deer", "capybara", "monkey"], fears: [], founders: 4, bite: 16,
  },
  crocodile: {
    name: "Crocodile", role: "Ambusher", diet: "meat", solitary: true, aquatic: true,
    group: [1, 1], maxGroup: 1, spread: 8, homeNearWater: true,
    walk: 1.0, swim: 2.4, run: 8.5, sense: 2.8, fearPlayer: 0,
    active: [[0, 9], [16.5, 24]],
    hungerPerDay: 0.1, eatAt: 0.6, thirstPerDay: 0, drinkAt: 2,
    awakeDrain: 0.9, sleepGain: 2.5,
    meatFood: 0.16, eatRate: 0.4, lungeHit: 0.6,
    gest: 4.0, litter: [1, 1], mature: 6, wean: 0.3, restAfterBirth: 6, breedCond: 0.6, life: 90,
    digest: 1.4, hp: 110, meat: 7, starveDays: 5, condRate: 0.6,
    prey: ["capybara", "deer"], fears: [], founders: 2, bite: 22,
  },
};
export const SPECIES_KEYS = Object.keys(SPECIES);

export const PLAYER = {
  speed: 4.2, hp: 100, reach: 1.5,
  hungerPerDay: 0.85, thirstPerDay: 1.4, awakeDrain: 0.8, sleepGain: 2.6,
  starveDays: 1.2,
  food: { fruit: [0.14, 0.06], berry: [0.06, 0.03], meat: [0.18, 0], cooked: [0.36, 0] }, // hunger, thirst
  sleepSpeed: 40, // how fast the world runs while the player sleeps
};

export const RECIPES = {
  axe: { name: "Stone axe", needs: { stick: 1, stone: 1, fiber: 1 }, makes: "tool", text: "Chop trees, break boulders" },
  spear: { name: "Spear", needs: { stick: 2, stone: 1, fiber: 1 }, makes: "tool", text: "Hunt and defend. Tap an animal to throw" },
  torch: { name: "Torch", needs: { stick: 1, fiber: 2 }, makes: "tool", text: "Light at night, scares hunters, sets fire" },
  campfire: { name: "Campfire", needs: { stick: 3, stone: 2 }, makes: "place", text: "Cook meat, light, keeps animals away" },
  shelter: { name: "Shelter", needs: { wood: 4, fiber: 4, stick: 2 }, makes: "place", text: "Sleep safely, return here after death" },
  fence: { name: "Fence", needs: { wood: 1, stick: 1 }, makes: "place", text: "Blocks animals and you" },
};
