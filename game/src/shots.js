// Ember Isle — screenshot scenes. Each one replays the real rules forward
// from a fresh seeded world with a scripted autopilot, so the frame is what
// a short game really looks like and the same seed always gives the same
// frame. No screenshot is staged by hand: the pilot walks, gathers, crafts
// and fights with the same stepGame the player uses.
import { STEP, createGame, startRun, stepGame, idleInput, say } from './main.js';
import { DAY, PLAYER } from './config.js';
import { clockOf, nearestNode, nearFire } from './island.js';
import { canCraft } from './crafting.js';

const START_SECONDS = 6;
const DAY_SECONDS = 58;
const NIGHT_SECONDS = 335;
const DAWN_SECONDS = 365;

/**
 * Where the pilot wants to go right now: a campfire comes before everything
 * (without one the first night is fatal), then food when the belly is empty
 * or the pack is short of it, then wood and stone for the next build. The
 * target is always the NEAREST node among the kinds she actually needs —
 * picking the first kind on the list instead stranded her chopping trees
 * while she had no stone for the fire.
 */
function pickTarget(game) {
  const p = game.player;
  const noFire = game.island.campfires.length === 0;
  let kinds;
  if (noFire && (p.pack.wood < 5 || p.pack.stone < 3)) {
    // Only the fire materials she is short of: wood, stone, or both.
    kinds = [];
    if (p.pack.wood < 5) kinds.push('tree');
    if (p.pack.stone < 3) kinds.push('rock');
  } else if (p.hunger < 80 || p.pack.berry < 6 || p.pack.fish < 2) {
    kinds = ['bush', 'pool'];
  } else if (p.pack.wood < 14) {
    kinds = ['tree'];
  } else if (p.pack.stone < 8) {
    kinds = ['rock'];
  } else {
    kinds = ['bush', 'pool', 'tree', 'rock'];
  }
  let best = null;
  let bestD = Infinity;
  for (const node of game.island.nodes) {
    if (!node.alive || !kinds.includes(node.kind)) continue;
    const d = (node.x - p.x) ** 2 + (node.y - p.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/** One autopilot step: move toward the target, swing when in reach. */
function autopilot(game, stayNearFire) {
  const p = game.player;
  const input = idleInput();
  // Eat when hungry and food is in the pack.
  if (p.hunger < 70 && (p.pack.berry > 0 || p.pack.fish > 0)) input.eat = true;
  // Craft the moment the pack allows it. A torch or a shelter never comes
  // before the first campfire: the fire is what the night is survived by.
  if (canCraft(p, 'campfire') && game.island.campfires.length === 0) {
    input.craft = 'campfire';
    return input;
  }
  const hasFire = game.island.campfires.length > 0;
  if (hasFire && canCraft(p, 'torch') && p.torch <= 0 && game.island.time > 40) {
    input.craft = 'torch';
    return input;
  }
  if (hasFire && canCraft(p, 'shelter') && game.island.shelters.length === 0) {
    input.craft = 'shelter';
    return input;
  }
  // A wolf in axe range gets swung at, day or night, before anything else.
  const nearWolf = game.pack.wolves
    .map((w) => ({ w, d: Math.hypot(w.x - p.x, w.y - p.y) }))
    .filter((o) => o.d < PLAYER.swingRange + 10)
    .sort((a, b) => a.d - b.d)[0];
  if (nearWolf) {
    input.swing = true;
    input.aimX = nearWolf.w.x;
    input.aimY = nearWolf.w.y;
    return input;
  }
  // At night, with a fire, stand in its glow, and without one keep moving so no wolf can settle.
  const clock = clockOf(game.island.time, DAY.dayLength, DAY.nightLength);
  if (clock.night) {
    if (hasFire) {
      const fire = game.island.campfires[0];
      const dFire = Math.hypot(fire.x - p.x, fire.y - p.y);
      if (dFire > 90) {
        input.mx = (fire.x - p.x) / Math.max(1, dFire);
        input.my = (fire.y - p.y) / Math.max(1, dFire);
      }
      return input;
    }
    const wolf = game.pack.wolves
      .map((w) => ({ w, d: Math.hypot(w.x - p.x, w.y - p.y) }))
      .sort((a, b) => a.d - b.d)[0];
    if (wolf && wolf.d < 320) {
      const away = Math.atan2(p.y - wolf.w.y, p.x - wolf.w.x);
      input.mx = Math.cos(away);
      input.my = Math.sin(away);
      return input;
    }
    return input;
  }
  if (stayNearFire && game.island.campfires.length > 0) {
    const fire = game.island.campfires[0];
    const dFire = Math.hypot(fire.x - p.x, fire.y - p.y);
    if (dFire > 130) {
      input.mx = (fire.x - p.x) / dFire;
      input.my = (fire.y - p.y) / dFire;
      return input;
    }
    return input;
  }
  const target = pickTarget(game);
  if (!target) return input;
  const d = Math.hypot(target.x - p.x, target.y - p.y);
  if (d < PLAYER.gatherRange - 6) {
    input.swing = true;
    input.aimX = target.x;
    input.aimY = target.y;
  } else {
    input.mx = (target.x - p.x) / d;
    input.my = (target.y - p.y) / d;
  }
  return input;
}

/** Run the simulation for `seconds`, one fixed step at a time. */
function runFor(game, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.screen !== 'play') break;
    stepGame(game, STEP, pilot ? pilot(game) : idleInput(), false);
  }
}

/**
 * Set `game` to the named scene (start, day, night or dawn) and return the
 * screen to draw over it. Any other name is the title scene.
 */
export function stageShot(name, game) {
  const fresh = createGame(game.seed);
  Object.assign(game, fresh);
  if (name !== 'day' && name !== 'night' && name !== 'dawn') {
    // Title: a quiet morning on the island, Mara by the shore.
    game.screen = 'title';
    runFor(game, 0, null);
    // Idle a few seconds behind the title so the world is alive, not frozen.
    startRun(game);
    runFor(game, START_SECONDS, () => idleInput());
    game.screen = 'title';
    return { screen: 'title' };
  }
  startRun(game);
  if (name === 'day') {
    runFor(game, DAY_SECONDS, (g) => autopilot(g, false));
    say(game, 'Wood and stone in the pack — time to build a fire.');
    return { screen: 'play' };
  }
  if (name === 'night') {
    runFor(game, NIGHT_SECONDS, (g) => autopilot(g, false));
    say(game, 'Night 3 — the wolves circle the firelight.');
    return { screen: 'play' };
  }
  // dawn: through two nights to the morning of day 4, shelter standing.
  runFor(game, DAWN_SECONDS, (g) => autopilot(g, false));
  say(game, 'Dawn of day 4 — three nights survived, shelter standing.');
  return { screen: 'play' };
}
