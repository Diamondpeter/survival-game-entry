// Ember Isle — crafting. Four things Mara can make from what she gathers,
// each one answering a danger: fire against the cold and the wolves, a torch
// to carry the light with her, a shelter to sleep through the worst of a
// night, a bandage to patch a bite. One function per recipe keeps the rules
// readable in the dossier outline.
import { CRAFT } from './config.js';

/** The four recipes, in the order the HUD shows them. */
export const RECIPES = ['campfire', 'torch', 'shelter', 'bandage'];

/** What a recipe costs, as {resource: count}. */
export function recipeCost(name) {
  const r = CRAFT[name];
  const cost = {};
  for (const k of ['wood', 'stone', 'fiber']) if (r[k]) cost[k] = r[k];
  return cost;
}

/** True when Mara's pack holds everything the recipe needs. */
export function canCraft(survivor, name) {
  const cost = recipeCost(name);
  return Object.entries(cost).every(([k, v]) => (survivor.pack[k] || 0) >= v);
}

/** Spend the cost. Call only after canCraft. */
function pay(survivor, name) {
  for (const [k, v] of Object.entries(recipeCost(name))) survivor.pack[k] -= v;
}

/**
 * Craft `name` at Mara's feet. Returns a message for the log, or null when
 * the pack is short. The island gains the built thing where it belongs.
 */
export function craft(survivor, island, name) {
  if (!canCraft(survivor, name)) return null;
  pay(survivor, name);
  survivor.crafted += 1;
  if (name === 'campfire') {
    island.campfires.push({ x: survivor.x + 46 * survivor.facing, y: survivor.y + 30, lit: true, fuel: 999 });
    return 'Campfire built — the night just got safer.';
  }
  if (name === 'torch') {
    survivor.torch = 90;
    return 'Torch lit — 90 seconds of light in your hand.';
  }
  if (name === 'shelter') {
    island.shelters.push({ x: survivor.x - 70 * survivor.facing, y: survivor.y + 44 });
    return 'Shelter raised — sleep off the cold here.';
  }
  // bandage
  survivor.health = Math.min(100, survivor.health + 30);
  return 'Bandage on — patched up.';
}
