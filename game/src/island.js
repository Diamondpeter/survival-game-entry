// Ember Isle — the island itself. A seeded generator scatters trees, rocks,
// berry bushes and tide pools over an elliptical island ringed by sand and
// sea, and tracks which nodes are standing, which are spent, and when they
// grow back. Nothing here reads the clock: the same seed is the same island.
import { WORLD, NODES } from './config.js';
import { mulberry32, int, range } from './rng.js';

const NODE_KINDS = ['tree', 'rock', 'bush', 'pool'];

/** Is (x, y) on dry land (inside the grass ellipse, off the beach)? */
export function onLand(x, y) {
  const dx = (x - WORLD.cx) / (WORLD.rx - WORLD.beach);
  const dy = (y - WORLD.cy) / (WORLD.ry - WORLD.beach);
  return dx * dx + dy * dy <= 1;
}

/** Is (x, y) on the beach ring (sand, walkable, no nodes)? */
export function onBeach(x, y) {
  const dx = (x - WORLD.cx) / WORLD.rx;
  const dy = (y - WORLD.cy) / WORLD.ry;
  const d = dx * dx + dy * dy;
  return d <= 1 && !onLand(x, y);
}

/** Is (x, y) in the sea (outside the island)? */
export function inSea(x, y) {
  const dx = (x - WORLD.cx) / WORLD.rx;
  const dy = (y - WORLD.cy) / WORLD.ry;
  return dx * dx + dy * dy > 1;
}

/** Build a fresh island for a seed. Nodes carry their own regrow timers. */
export function buildIsland(seed) {
  const rng = mulberry32(seed);
  const nodes = [];
  const counts = { tree: 46, rock: 26, bush: 24, pool: 10 };
  for (const kind of NODE_KINDS) {
    for (let i = 0; i < counts[kind]; i += 1) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        const angle = rng() * Math.PI * 2;
        const r = Math.sqrt(rng());
        x = WORLD.cx + Math.cos(angle) * r * (WORLD.rx - WORLD.beach - 60);
        y = WORLD.cy + Math.sin(angle) * r * (WORLD.ry - WORLD.beach - 60);
        tries += 1;
      } while (tries < 40 && nodes.some((n) => (n.x - x) ** 2 + (n.y - y) ** 2 < 70 * 70));
      // Tide pools live on the beach, not in the grass.
      if (kind === 'pool') {
        const angle = rng() * Math.PI * 2;
        const rr = 0.94 + rng() * 0.05;
        x = WORLD.cx + Math.cos(angle) * rr * WORLD.rx;
        y = WORLD.cy + Math.sin(angle) * rr * WORLD.ry;
      }
      nodes.push({
        id: nodes.length,
        kind,
        x,
        y,
        hits: kind === 'tree' ? NODES.treeHits : kind === 'rock' ? NODES.rockHits : NODES.bushHits,
        maxHits: kind === 'tree' ? NODES.treeHits : kind === 'rock' ? NODES.rockHits : NODES.bushHits,
        alive: true,
        regrow: 0,
        sway: rng() * Math.PI * 2,
        size: range(rng, 0.85, 1.2),
      });
    }
  }
  // A few decorative palms and shells that are never gatherable, for mood.
  const decor = [];
  for (let i = 0; i < 60; i += 1) {
    const angle = rng() * Math.PI * 2;
    const r = 0.55 + rng() * 0.45;
    decor.push({
      kind: rng() < 0.6 ? 'palm' : 'shell',
      x: WORLD.cx + Math.cos(angle) * r * WORLD.rx,
      y: WORLD.cy + Math.sin(angle) * r * WORLD.ry,
      s: range(rng, 0.7, 1.3),
      a: rng() * Math.PI * 2,
    });
  }
  return {
    seed,
    nodes,
    decor,
    campfires: [], // {x, y, lit, fuel}
    shelters: [], // {x, y}
    time: 0, // seconds since dawn of day 1
  };
}

/** Day number (1-based) and whether it is night at island time `t`. */
export function clockOf(t, dayLength, nightLength) {
  const cycle = dayLength + nightLength;
  const inCycle = t % cycle;
  const day = Math.floor(t / cycle) + 1;
  const night = inCycle >= dayLength;
  const phase = night ? (inCycle - dayLength) / nightLength : inCycle / dayLength;
  return { day, night, phase };
}

/** Tick regrow timers; spent nodes come back after NODES.regrowSeconds. */
export function tickIsland(island, dt) {
  for (const node of island.nodes) {
    if (!node.alive) {
      node.regrow -= dt;
      if (node.regrow <= 0) {
        node.alive = true;
        node.hits = node.maxHits;
      }
    }
  }
}

/** Nearest living node of any kind within `range` of (x, y), or null. */
export function nearestNode(island, x, y, rangePx) {
  let best = null;
  let bestD = rangePx * rangePx;
  for (const node of island.nodes) {
    if (!node.alive) continue;
    const d = (node.x - x) ** 2 + (node.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/** Spend one hit on a node; returns what it dropped, or null when it survives. */
export function hitNode(island, node) {
  node.hits -= 1;
  if (node.hits > 0) return { kind: node.kind, fell: false, loot: {} };
  node.alive = false;
  node.regrow = NODES.regrowSeconds;
  if (node.kind === 'tree') return { kind: 'tree', fell: true, loot: { wood: NODES.treeWood } };
  if (node.kind === 'rock') return { kind: 'rock', fell: true, loot: { stone: NODES.rockStone } };
  if (node.kind === 'bush') return { kind: 'bush', fell: true, loot: { berry: NODES.bushBerries, fiber: NODES.bushFiber } };
  return { kind: 'pool', fell: true, loot: { fish: NODES.poolFish } };
}

/** A lit campfire within `radius` of (x, y), or null. */
export function nearFire(island, x, y, radius) {
  for (const fire of island.campfires) {
    if (!fire.lit) continue;
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < radius) return fire;
  }
  return null;
}

/** A shelter within `radius` of (x, y), or null. */
export function nearShelter(island, x, y, radius) {
  for (const s of island.shelters) {
    if (Math.hypot(s.x - x, s.y - y) < radius) return s;
  }
  return null;
}

/** The island's spawn point: a clearing near the centre. */
export function spawnPoint() {
  return { x: WORLD.cx, y: WORLD.cy + 40 };
}

export { int };
