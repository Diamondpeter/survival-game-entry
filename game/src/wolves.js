// Ember Isle — the night threat. Grey wolves come out of the dark treeline
// once the sun is down, circle in, and bite. They will not step into a
// campfire's glow, and an axe swing that connects sends one yelping back into
// the trees. One wolf is a scare; three is a night to survive.
import { WOLF, WORLD } from './config.js';
import { mulberry32, range } from './rng.js';
import { nearFire } from './island.js';

export function newPack(seed) {
  return { rng: mulberry32(seed ^ 0x9e3779b9), wolves: [], spawnedNight: 0 };
}

/** How many wolves tonight is, by the night number (1-based). */
export function wolvesTonight(night) {
  const table = WOLF.spawnPerNight;
  return table[Math.min(night - 1, table.length - 1)];
}

/** Release tonight's wolves at the island's edge, downwind of the player. */
export function spawnNight(pack, island, night, player) {
  const n = wolvesTonight(night);
  for (let i = 0; i < n; i += 1) {
    const angle = range(pack.rng, 0, Math.PI * 2);
    const r = 0.92;
    pack.wolves.push({
      x: WORLD.cx + Math.cos(angle) * r * WORLD.rx,
      y: WORLD.cy + Math.sin(angle) * r * WORLD.ry,
      hp: WOLF.hp,
      biteAt: 0,
      state: 'stalk', // stalk -> chase -> flee
      fleeT: 0,
      seed: range(pack.rng, 0, 1000),
    });
  }
  pack.spawnedNight = night;
}

/** Distance from a wolf to the player, in pixels. */
function distTo(w, p) {
  return Math.hypot(w.x - p.x, w.y - p.y);
}

/**
 * One tick of the pack. Wolves stalk from range, charge when close, bite
 * when they reach Mara, and break off to flee when hurt or when a lit fire
 * stands between them and her. Returns the number of bites landed this tick.
 */
export function tickPack(pack, island, player, dt, onBite) {
  let bites = 0;
  const fire = nearFire(island, player.x, player.y, WOLF.fireFear + 40);
  for (const w of pack.wolves) {
    if (w.biteAt > 0) w.biteAt -= dt;
    if (w.fleeT > 0) {
      w.fleeT -= dt;
      const away = Math.atan2(w.y - player.y, w.x - player.x);
      w.x += Math.cos(away) * WOLF.speed * 1.25 * dt;
      w.y += Math.sin(away) * WOLF.speed * 1.25 * dt;
      if (w.fleeT <= 0) w.state = 'stalk';
      continue;
    }
    const d = distTo(w, player);
    const fireBetween = fire !== null && Math.hypot(w.x - fire.x, w.y - fire.y) < WOLF.fireFear;
    if (fireBetween) {
      // Circle the glow, never step into it.
      const ang = Math.atan2(w.y - fire.y, w.x - fire.x) + dt * 0.5;
      w.x = fire.x + Math.cos(ang) * WOLF.fireFear;
      w.y = fire.y + Math.sin(ang) * WOLF.fireFear;
      w.state = 'stalk';
      continue;
    }
    if (d > 420) {
      w.state = 'stalk';
      const ang = Math.atan2(player.y - w.y, player.x - w.x);
      const wobble = Math.sin(island.time * 1.3 + w.seed) * 0.35;
      w.x += Math.cos(ang + wobble) * WOLF.speed * 0.55 * dt;
      w.y += Math.sin(ang + wobble) * WOLF.speed * 0.55 * dt;
    } else {
      w.state = 'chase';
      const ang = Math.atan2(player.y - w.y, player.x - w.x);
      w.x += Math.cos(ang) * WOLF.speed * dt;
      w.y += Math.sin(ang) * WOLF.speed * dt;
    }
    if (d < WOLF.radius + 18 && w.biteAt <= 0 && !player.dead) {
      w.biteAt = WOLF.biteCooldown;
      bites += 1;
      if (onBite) onBite(w);
    }
  }
  // Wolves that fled far off the island are gone for the night.
  pack.wolves = pack.wolves.filter(
    (w) => Math.hypot(w.x - WORLD.cx, w.y - WORLD.cy) < WORLD.rx + 260,
  );
  return bites;
}

/**
 * Mara's axe swing: any wolf inside the swing arc takes a hit. A wolf at 0 hp
 * flees; the third hit drives it off the island for the night.
 */
export function swingAtWolves(pack, player) {
  const aim = Math.atan2(player.aimY - player.y, player.aimX - player.x);
  let hits = 0;
  for (const w of pack.wolves) {
    const d = distTo(w, player);
    if (d > 92) continue;
    const ang = Math.atan2(w.y - player.y, w.x - player.x);
    let diff = Math.abs(ang - aim);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.15) continue;
    w.hp -= 1;
    hits += 1;
    if (w.hp <= 0) {
      w.fleeT = 3;
      w.hp = 3;
      player.wolvesDrivenOff += 1;
    } else {
      w.fleeT = 0.8;
    }
  }
  return hits;
}

/** True while any wolf is on the island. */
export function wolvesAbout(pack) {
  return pack.wolves.length > 0;
}
