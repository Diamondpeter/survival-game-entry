// Ember Isle — the game itself: state, the fixed-step simulation, input, and
// the title / play / game-over / win flow. The simulation is a pure function
// of (state, input, dt), which is what lets shots.js replay a scripted run
// and land on the exact same frame every time.
import { VIEW, DAY, PLAYER, SCORE } from './config.js';
import { buildIsland, spawnPoint, tickIsland, nearestNode, hitNode, clockOf } from './island.js';
import { newSurvivor, moveSurvivor, swingAxe, addLoot, eatFood, tickSurvivor, hurt } from './survivor.js';
import { newPack, spawnNight, tickPack, swingAtWolves } from './wolves.js';
import { craft, canCraft } from './crafting.js';
import { render, hitCraftButton, cameraFor } from './render.js';
import * as sfx from './audio.js';

export const STEP = 1 / 60;
export const SEED = 20261130;

/** A fresh game: island, castaway, wolves, and an empty log. */
export function createGame(seed) {
  const island = buildIsland(seed);
  const spawn = spawnPoint();
  return {
    seed,
    island,
    player: newSurvivor(spawn),
    pack: newPack(seed),
    screen: 'title', // title | play | over | win
    log: ['Washed up on Ember Isle. Gather, build, survive.'],
    score: 0,
    lastDay: 1,
    wasNight: false,
  };
}

/** Add a line to the message log (newest last, render shows the last four). */
export function say(game, line) {
  game.log.push(line);
  if (game.log.length > 24) game.log.shift();
}

/** Recompute the score from what Mara has done so far. */
export function tally(game) {
  const p = game.player;
  game.score =
    p.gathered * 2 + p.crafted * SCORE.craft + p.nights * SCORE.night + p.wolvesDrivenOff * SCORE.wolf;
}

/**
 * One fixed step of the simulation. `input` is {mx, my} movement in -1..1,
 * {swing, aimX, aimY} an axe swing, {eat} a meal, {craft} a recipe name.
 * Sound plays only when `audible` is true (never in a staged screenshot).
 */
export function stepGame(game, dt, input, audible) {
  const { island, player, pack } = game;
  if (game.screen !== 'play' || player.dead) return;
  island.time += dt;

  // Dawn and dusk: a new day survived, or wolves at the treeline.
  const clock = clockOf(island.time, DAY.dayLength, DAY.nightLength);
  if (clock.day !== game.lastDay) {
    game.lastDay = clock.day;
    if (clock.day > 1) {
      player.nights = clock.day - 1;
      say(game, `Dawn of day ${clock.day} — night ${player.nights} survived.`);
      // The wolves melt back into the trees at sunrise: the day is for
      // gathering, and no wolf from last night may hunt in daylight.
      if (pack.wolves.length > 0) {
        pack.wolves = [];
        say(game, 'The wolves slip away into the treeline.');
      }
      if (audible) sfx.playDawn();
      if (player.nights >= DAY.nightsToWin) {
        game.screen = 'win';
        tally(game);
        return;
      }
    }
  }
  if (clock.night && !game.wasNight) {
    say(game, `Night ${clock.day} — something moves in the trees…`);
    if (audible) sfx.playWolf();
  }
  if (clock.night && pack.spawnedNight !== clock.day) {
    spawnNight(pack, island, clock.day, player);
  }
  game.wasNight = clock.night;

  // Movement.
  if (input.mx || input.my) moveSurvivor(player, input.mx, input.my, dt);

  // Eating.
  if (input.eat) {
    const food = eatFood(player);
    if (food) {
      say(game, food === 'berry' ? 'Ate a berry. (+hunger)' : 'Ate a fish. (+hunger)');
      if (audible) sfx.playEat();
    } else {
      say(game, 'Nothing to eat — gather berries or fish first.');
    }
  }

  // Crafting.
  if (input.craft) {
    const msg = craft(player, island, input.craft);
    if (msg) {
      say(game, msg);
      if (audible) sfx.playCraft();
    } else {
      say(game, `Need more for a ${input.craft}.`);
    }
  }

  // The axe: gather a node in reach, or drive a wolf back.
  if (input.swing) {
    if (swingAxe(player, input.aimX, input.aimY)) {
      const node = nearestNode(island, player.x, player.y, PLAYER.swingRange);
      let hitSomething = false;
      if (node) {
        const aim = Math.atan2(node.y - player.y, node.x - player.x);
        const want = Math.atan2(input.aimY - player.y, input.aimX - player.x);
        let diff = Math.abs(aim - want);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < 1.4) {
          hitSomething = true;
          const res = hitNode(island, node);
          if (audible) sfx.playGather(res.kind);
          if (res.fell) {
            addLoot(player, res.loot);
            const got = Object.entries(res.loot).map(([k, v]) => `+${v} ${k}`).join(', ');
            say(game, `${res.kind === 'tree' ? 'Tree felled' : res.kind === 'rock' ? 'Rock cracked' : res.kind === 'bush' ? 'Bush picked clean' : 'Fish caught'}: ${got}.`);
          }
        }
      }
      const wolfHits = swingAtWolves(pack, player);
      if (wolfHits > 0) {
        hitSomething = true;
        say(game, wolfHits > 1 ? 'The axe drives the pack back!' : 'A wolf yelps and backs off!');
      }
      if (!hitSomething && audible) {
        // A swing at thin air: nothing to report.
      }
    }
  }

  tickSurvivor(player, island, dt);
  tickIsland(island, dt);
  tickPack(pack, island, player, dt, () => {
    hurt(player, 9, 'taken by the wolves');
    say(game, 'A wolf bites! (-9 health)');
    if (audible) sfx.playHurt();
  });
  if (player.dead) {
    game.screen = 'over';
    say(game, 'Mara did not survive Ember Isle.');
  }
  tally(game);
}

/** Start (or restart) a run from the title screen. */
export function startRun(game) {
  const fresh = createGame(game.seed);
  game.island = fresh.island;
  game.player = fresh.player;
  game.pack = fresh.pack;
  game.screen = 'play';
  game.log = ['Day 1. Find food, build a fire before dark.'];
  game.score = 0;
  game.lastDay = 1;
  game.wasNight = false;
}

/** No input: an empty input object for idle steps. */
export const idleInput = () => ({ mx: 0, my: 0, swing: false, aimX: 0, aimY: 0, eat: false, craft: null });

// ---- browser wiring: only runs when this module loads in a page ----

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || SEED);
  const game = createGame(seed);

  if (shot) {
    // Screenshot mode: stage a deterministic scene, draw it once, and keep
    // drawing the same frame so a headless capture always sees it.
    import('./shots.js').then(({ stageShot }) => {
      stageShot(shot, game);
      render(ctx, game);
      const loop = () => {
        render(ctx, game);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    return game;
  }

  const keys = {};
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2 };
  let clicked = null;

  const toWorld = (cx, cy) => {
    const rect = canvas.getBoundingClientRect();
    const sx = (cx - rect.left) / rect.width;
    const sy = (cy - rect.top) / rect.height;
    const cam = cameraFor(game.player);
    return { x: cam.x + sx * VIEW.width, y: cam.y + sy * VIEW.height };
  };

  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) {
      e.preventDefault();
    }
    sfx.ensureAudio();
    if (game.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
      startRun(game);
    } else if ((game.screen === 'over' || game.screen === 'win') && e.key.toLowerCase() === 'r') {
      startRun(game);
    } else if (game.screen === 'play') {
      if (e.key.toLowerCase() === 'q') queue.eat = true;
      if (e.key === '1') queue.craft = 'campfire';
      if (e.key === '2') queue.craft = 'torch';
      if (e.key === '3') queue.craft = 'shelter';
      if (e.key === '4') queue.craft = 'bandage';
      if (e.key.toLowerCase() === 'm') {
        sfx.setMuted(!sfx.isMuted());
        say(game, sfx.isMuted() ? 'Sound off.' : 'Sound on.');
      }
      if (e.key.toLowerCase() === 'e') queue.swing = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  canvas.addEventListener('mousedown', (e) => {
    sfx.ensureAudio();
    if (game.screen === 'title') {
      startRun(game);
      return;
    }
    if (game.screen === 'over' || game.screen === 'win') return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * VIEW.width;
    const cy = ((e.clientY - rect.top) / rect.height) * VIEW.height;
    const recipe = hitCraftButton(cx, cy);
    if (recipe) {
      queue.craft = recipe;
      return;
    }
    const w = toWorld(e.clientX, e.clientY);
    clicked = { x: w.x, y: w.y };
  });

  const queue = { eat: false, craft: null, swing: false };
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (game.screen === 'play') {
      const mx = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
      const my = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
      const aim = clicked || toWorld(mouse.x, mouse.y);
      const input = {
        mx,
        my,
        swing: queue.swing || clicked !== null || keys[' '] === true,
        aimX: aim.x,
        aimY: aim.y,
        eat: queue.eat,
        craft: queue.craft,
      };
      queue.eat = false;
      queue.craft = null;
      queue.swing = false;
      clicked = null;
      acc += dt;
      while (acc >= STEP) {
        stepGame(game, STEP, input, true);
        acc -= STEP;
      }
    }
    render(ctx, game);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return game;
}
