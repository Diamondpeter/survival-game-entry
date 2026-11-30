// Ember Isle — tuning constants. One place holds every number the rest of the
// game balances against, so a balance pass touches this file and nothing else.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = {
  width: 2600,
  height: 1700,
  // Island ellipse: centre and radii of the sand ring; water outside it.
  cx: 1300,
  cy: 850,
  rx: 1180,
  ry: 760,
  beach: 70,
};

export const DAY = {
  // Seconds of daylight, then seconds of night, in one full cycle.
  dayLength: 75,
  nightLength: 45,
  nightsToWin: 5,
};

// How fast each meter moves, per second, unless a rule below says otherwise.
export const METERS = {
  hungerDrain: 0.55, // always draining; eat to refill
  hungerStarve: 1.6, // health lost per second while hunger is empty
  warmthNightDrain: 2.2, // at night, away from fire and without a torch
  warmthDayRegen: 1.4,
  warmthFireRegen: 6.0, // standing in a campfire's glow
  warmthFreeze: 1.2, // health lost per second while warmth is empty
  healthRegenFed: 0.9, // health regained per second while fed and warm
};

export const PLAYER = {
  speed: 205, // pixels per second
  radius: 16,
  gatherRange: 74,
  swingRange: 92,
  swingArc: 1.15, // radians either side of the aim
  swingCooldown: 0.42,
  axeDamage: 1,
};

export const NODES = {
  treeHits: 3,
  treeWood: 4,
  rockHits: 3,
  rockStone: 3,
  bushHits: 1,
  bushBerries: 2,
  bushFiber: 1,
  poolHits: 1,
  poolFish: 1,
  regrowSeconds: 40,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  torch: { wood: 2, fiber: 1, label: 'Torch', key: '2' },
  shelter: { wood: 8, stone: 4, label: 'Shelter', key: '3' },
  bandage: { fiber: 2, label: 'Bandage', key: '4' },
};

export const WOLF = {
  speed: 168,
  radius: 15,
  hp: 3,
  bite: 9,
  biteCooldown: 1.1,
  fireFear: 200, // will not come closer than this to a lit campfire
  spawnPerNight: [0, 1, 2, 2, 3],
};

export const SCORE = {
  wood: 1,
  stone: 1,
  berry: 2,
  fish: 3,
  craft: 15,
  night: 100,
  wolf: 25,
};
