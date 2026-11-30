// Ember Isle — the castaway. Mara washed up with an axe, a rumbling stomach
// and five nights to survive. This file owns her position, her three meters
// (health, hunger, warmth), her pack, and the rules that drain and refill them.
import { PLAYER, METERS, WORLD } from './config.js';
import { onLand, onBeach, nearFire, nearShelter, clockOf } from './island.js';
import { DAY } from './config.js';

export function newSurvivor(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    facing: 1, // -1 left, 1 right; the sprite mirrors on it
    moving: false,
    swing: 0, // seconds left on the axe swing animation
    swingAt: 0, // cooldown left before the next swing
    aimX: spawn.x + 40,
    aimY: spawn.y,
    health: 100,
    hunger: 100,
    warmth: 100,
    torch: 0, // seconds of torch light left
    pack: { wood: 0, stone: 0, berry: 0, fiber: 0, fish: 0 },
    gathered: 0,
    crafted: 0,
    wolvesDrivenOff: 0,
    nights: 0, // nights survived so far
    ate: 0,
    dead: false,
    cause: '',
  };
}

/** Clamp a meter to 0..100. */
function clamp(v) {
  return Math.max(0, Math.min(100, v));
}

/**
 * Move Mara by (dx, dy) for `dt` seconds, clamped to the island and out of
 * the sea. Returns true when she actually moved.
 */
export function moveSurvivor(s, dx, dy, dt) {
  const len = Math.hypot(dx, dy);
  if (len < 0.001) {
    s.moving = false;
    return false;
  }
  const nx = s.x + (dx / len) * PLAYER.speed * dt;
  const ny = s.y + (dy / len) * PLAYER.speed * dt;
  const px = Math.max(WORLD.cx - WORLD.rx + 8, Math.min(WORLD.cx + WORLD.rx - 8, nx));
  const py = Math.max(WORLD.cy - WORLD.ry + 8, Math.min(WORLD.cy + WORLD.ry - 8, ny));
  // She can walk the sand, never the water.
  if (!onLand(px, py) && !onBeach(px, py)) {
    // Slide along the shore instead of stopping dead.
    if (onLand(px, s.y) || onBeach(px, s.y)) {
      s.x = px;
    } else if (onLand(s.x, py) || onBeach(s.x, py)) {
      s.y = py;
    }
  } else {
    s.x = px;
    s.y = py;
  }
  if (dx !== 0) s.facing = dx > 0 ? 1 : -1;
  s.moving = true;
  return true;
}

/** Start an axe swing (if the cooldown allows) and aim it at (x, y). */
export function swingAxe(s, x, y) {
  if (s.swingAt > 0 || s.dead) return false;
  s.swing = 0.22;
  s.swingAt = PLAYER.swingCooldown;
  s.aimX = x;
  s.aimY = y;
  return true;
}

/** Add loot to the pack and count it. */
export function addLoot(s, loot) {
  for (const [k, v] of Object.entries(loot)) {
    s.pack[k] = (s.pack[k] || 0) + v;
    s.gathered += v;
  }
}

/** Eat one berry (or one fish, if no berries) and refill hunger. */
export function eatFood(s) {
  if (s.pack.berry > 0) {
    s.pack.berry -= 1;
    s.hunger = clamp(s.hunger + 26);
    s.health = clamp(s.health + 2);
    s.ate += 1;
    return 'berry';
  }
  if (s.pack.fish > 0) {
    s.pack.fish -= 1;
    s.hunger = clamp(s.hunger + 42);
    s.health = clamp(s.health + 4);
    s.ate += 1;
    return 'fish';
  }
  return null;
}

/**
 * One tick of Mara's meters. Hunger always drains; warmth drains at night
 * unless she is by a fire, holding a torch, or under a shelter; health falls
 * when she starves or freezes, and creeps back when she is fed and warm.
 */
export function tickSurvivor(s, island, dt) {
  if (s.dead) return;
  const clock = clockOf(island.time, DAY.dayLength, DAY.nightLength);
  s.hunger = clamp(s.hunger - METERS.hungerDrain * dt);
  const byFire = nearFire(island, s.x, s.y, 190) !== null;
  const sheltered = nearShelter(island, s.x, s.y, 120) !== null;
  const hasTorch = s.torch > 0;
  if (s.torch > 0) s.torch -= dt;
  if (clock.night) {
    if (byFire) s.warmth = clamp(s.warmth + METERS.warmthFireRegen * dt);
    else if (sheltered) s.warmth = clamp(s.warmth + 1.0 * dt);
    else if (hasTorch) s.warmth = clamp(s.warmth - METERS.warmthNightDrain * 0.35 * dt);
    else s.warmth = clamp(s.warmth - METERS.warmthNightDrain * dt);
  } else {
    s.warmth = clamp(s.warmth + METERS.warmthDayRegen * dt);
  }
  if (s.hunger <= 0) s.health -= METERS.hungerStarve * dt;
  if (s.warmth <= 0) s.health -= METERS.warmthFreeze * dt;
  if (s.hunger > 40 && s.warmth > 40 && s.health > 0 && s.health < 100) {
    s.health = clamp(s.health + METERS.healthRegenFed * dt);
  }
  if (s.swing > 0) s.swing -= dt;
  if (s.swingAt > 0) s.swingAt -= dt;
  if (s.health <= 0) {
    s.health = 0;
    s.dead = true;
    s.cause = s.hunger <= 0 ? 'starved' : s.warmth <= 0 ? 'froze' : 'taken by the wolves';
  }
}

/** Hurt Mara by `n` health (a wolf bite, a fall). Returns true if it kills. */
export function hurt(s, n, cause) {
  if (s.dead) return false;
  s.health = clamp(s.health - n);
  if (s.health <= 0) {
    s.dead = true;
    s.cause = cause || 'taken by the wolves';
    return true;
  }
  return false;
}
