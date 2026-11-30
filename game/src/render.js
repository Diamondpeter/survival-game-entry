// Ember Isle — everything the eye sees. One canvas, drawn in layers: sea and
// sand and grass, the island's trees and stones, Mara and the wolves, then a
// night-lighting pass that darkens the world and punches warm holes of light
// around every fire, and finally the HUD in the same hand-drawn art as the
// world. The HUD is drawn on the canvas so a screenshot shows the whole game.
import { VIEW, WORLD } from './config.js';
import { onLand, onBeach, clockOf } from './island.js';
import { RECIPES, recipeCost } from './crafting.js';
import { DAY } from './config.js';

// Craft buttons: laid out bottom-right; main.js asks hitCraftButton(x, y).
const BTN_W = 236;
const BTN_H = 34;
const BTN_GAP = 8;

export function craftButtonRect(i) {
  const x = VIEW.width - BTN_W - 16;
  const y = VIEW.height - 16 - BTN_H * (RECIPES.length - i) - BTN_GAP * (RECIPES.length - 1 - i);
  return { x, y, w: BTN_W, h: BTN_H };
}

export function hitCraftButton(x, y) {
  for (let i = 0; i < RECIPES.length; i += 1) {
    const r = craftButtonRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return RECIPES[i];
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Camera: follows Mara, clamped so the view never leaves the island. */
export function cameraFor(player) {
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2));
  return { x, y };
}

function drawTree(ctx, node, t) {
  const sway = Math.sin(t * 1.1 + node.sway) * 2;
  const s = node.size;
  const hp = node.hits / node.maxHits;
  ctx.save();
  ctx.translate(node.x, node.y);
  // Trunk.
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-4 * s, -26 * s, 8 * s, 30 * s);
  // Canopy: three overlapping circles, thinner as it is chopped.
  const green = hp > 0.66 ? '#2f7d3a' : hp > 0.33 ? '#4a8a3f' : '#7d9a4a';
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.arc(sway, -34 * s, 20 * s * (0.6 + hp * 0.4), 0, Math.PI * 2);
  ctx.arc(sway - 13 * s, -24 * s, 14 * s * (0.6 + hp * 0.4), 0, Math.PI * 2);
  ctx.arc(sway + 13 * s, -24 * s, 14 * s * (0.6 + hp * 0.4), 0, Math.PI * 2);
  ctx.fill();
  // Coconuts when whole.
  if (hp > 0.66) {
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath();
    ctx.arc(-4 * s, -16 * s, 3 * s, 0, Math.PI * 2);
    ctx.arc(5 * s, -14 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, node) {
  const s = node.size;
  const hp = node.hits / node.maxHits;
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(-18 * s, 6 * s);
  ctx.lineTo(-12 * s, -14 * s * (0.5 + hp * 0.5));
  ctx.lineTo(6 * s, -18 * s * (0.5 + hp * 0.5));
  ctx.lineTo(18 * s, 2 * s);
  ctx.lineTo(10 * s, 8 * s);
  ctx.lineTo(-10 * s, 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b9b9c0';
  ctx.beginPath();
  ctx.moveTo(-12 * s, -14 * s * (0.5 + hp * 0.5));
  ctx.lineTo(6 * s, -18 * s * (0.5 + hp * 0.5));
  ctx.lineTo(10 * s, -6 * s);
  ctx.lineTo(-4 * s, -4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, node, t) {
  const s = node.size;
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.fillStyle = '#3d7a34';
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + node.sway;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 10 * s, Math.sin(a) * 6 * s - 6 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Berries.
  ctx.fillStyle = '#d23b4e';
  const berries = [[-8, -10], [4, -14], [10, -6], [-2, -4]];
  for (const [bx, by] of berries) {
    ctx.beginPath();
    ctx.arc(bx * s, by * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPool(ctx, node, t) {
  const s = node.size;
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.fillStyle = '#7ec8e3';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.stroke();
  // A fish tail flicking.
  const wig = Math.sin(t * 3 + node.sway) * 4;
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath();
  ctx.moveTo(-8 + wig, -2);
  ctx.lineTo(2 + wig, -6);
  ctx.lineTo(8 + wig, 0);
  ctx.lineTo(2 + wig, 6);
  ctx.lineTo(-8 + wig, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPalm(ctx, d, t) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(Math.sin(t * 0.8 + d.a) * 0.03);
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5 * d.s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6 * d.s, -18 * d.s, 2 * d.s, -34 * d.s);
  ctx.stroke();
  ctx.strokeStyle = '#2f7d3a';
  ctx.lineWidth = 4 * d.s;
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i - 2) * 0.5;
    ctx.beginPath();
    ctx.moveTo(2 * d.s, -34 * d.s);
    ctx.quadraticCurveTo(
      2 * d.s + Math.cos(a) * 20 * d.s,
      -34 * d.s + Math.sin(a) * 14 * d.s,
      2 * d.s + Math.cos(a) * 30 * d.s,
      -34 * d.s + Math.sin(a) * 26 * d.s + 8 * d.s,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawCampfire(ctx, fire, t) {
  ctx.save();
  ctx.translate(fire.x, fire.y);
  // Stone ring.
  ctx.fillStyle = '#8d8d94';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 16, Math.sin(a) * 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.lineTo(10, -4);
  ctx.moveTo(10, 4);
  ctx.lineTo(-10, -4);
  ctx.stroke();
  if (fire.lit) {
    const fl = 1 + Math.sin(t * 9) * 0.15 + Math.sin(t * 23) * 0.08;
    ctx.fillStyle = '#ff7b1c';
    ctx.beginPath();
    ctx.moveTo(0, -26 * fl);
    ctx.quadraticCurveTo(10, -8, 6, 2);
    ctx.quadraticCurveTo(0, 6, -6, 2);
    ctx.quadraticCurveTo(-10, -8, 0, -26 * fl);
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.moveTo(0, -16 * fl);
    ctx.quadraticCurveTo(6, -5, 3, 2);
    ctx.quadraticCurveTo(0, 4, -3, 2);
    ctx.quadraticCurveTo(-6, -5, 0, -16 * fl);
    ctx.fill();
  }
  ctx.restore();
}

function drawShelter(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = '#8a6b45';
  ctx.beginPath();
  ctx.moveTo(-34, 10);
  ctx.lineTo(0, -30);
  ctx.lineTo(34, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d7a3a';
  ctx.beginPath();
  ctx.moveTo(-30, 6);
  ctx.lineTo(0, -24);
  ctx.lineTo(30, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.moveTo(-10, 10);
  ctx.lineTo(0, -8);
  ctx.lineTo(10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWolf(ctx, w, t) {
  ctx.save();
  ctx.translate(w.x, w.y);
  const dir = w.state === 'flee' ? -1 : 1;
  ctx.scale(dir, 1);
  const bob = Math.sin(t * 10 + w.seed) * 1.5;
  // Body and head.
  ctx.fillStyle = '#6f6f78';
  ctx.beginPath();
  ctx.ellipse(0, -8 + bob, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(18, -16 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  // Snout, ears, tail.
  ctx.beginPath();
  ctx.moveTo(24, -18 + bob);
  ctx.lineTo(32, -13 + bob);
  ctx.lineTo(24, -11 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -24 + bob);
  ctx.lineTo(15, -32 + bob);
  ctx.lineTo(19, -24 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6f6f78';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, -10 + bob);
  ctx.quadraticCurveTo(-30, -16 + bob, -28, -26 + bob + Math.sin(t * 6 + w.seed) * 3);
  ctx.stroke();
  // Legs.
  ctx.strokeStyle = '#55555e';
  ctx.lineWidth = 4;
  const step = Math.sin(t * 12 + w.seed) * 4;
  ctx.beginPath();
  ctx.moveTo(-10, -2 + bob);
  ctx.lineTo(-10 + step, 8);
  ctx.moveTo(10, -2 + bob);
  ctx.lineTo(10 - step, 8);
  ctx.stroke();
  // Eyes: red when chasing.
  ctx.fillStyle = w.state === 'chase' ? '#ff3b30' : '#ffd23d';
  ctx.beginPath();
  ctx.arc(20, -18 + bob, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const bob = p.moving ? Math.sin(t * 11) * 2 : Math.sin(t * 2) * 0.8;
  ctx.scale(p.facing, 1);
  // Legs.
  ctx.strokeStyle = '#3a2e22';
  ctx.lineWidth = 6;
  const step = p.moving ? Math.sin(t * 11) * 6 : 0;
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.lineTo(-4 + step, 8);
  ctx.moveTo(4, -8);
  ctx.lineTo(4 - step, 8);
  ctx.stroke();
  // Body: a torn red shirt.
  ctx.fillStyle = '#b03a2e';
  ctx.beginPath();
  ctx.moveTo(-9, -24 + bob);
  ctx.quadraticCurveTo(0, -28 + bob, 9, -24 + bob);
  ctx.lineTo(8, -6 + bob);
  ctx.lineTo(-8, -6 + bob);
  ctx.closePath();
  ctx.fill();
  // Head and hair.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -32 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.arc(0, -34 + bob, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  // Axe in hand, raised mid-swing.
  const swing = p.swing > 0 ? (0.22 - p.swing) / 0.22 : 0;
  const armA = -0.6 - swing * 1.6;
  ctx.strokeStyle = '#e8b98a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(6, -20 + bob);
  ctx.lineTo(6 + Math.cos(armA) * 14, -20 + bob + Math.sin(armA) * 14);
  ctx.stroke();
  const hx = 6 + Math.cos(armA) * 14;
  const hy = -20 + bob + Math.sin(armA) * 14;
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + 10, hy - 14);
  ctx.stroke();
  ctx.fillStyle = '#c8c8d0';
  ctx.beginPath();
  ctx.moveTo(hx + 10, hy - 14);
  ctx.lineTo(hx + 18, hy - 8);
  ctx.lineTo(hx + 12, hy - 2);
  ctx.closePath();
  ctx.fill();
  // Torch glow in the other hand, when lit.
  if (p.torch > 0) {
    ctx.fillStyle = '#ff9d1c';
    ctx.beginPath();
    ctx.arc(-12, -18 + bob, 4 + Math.sin(t * 9) * 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A meter bar with its label, drawn top-left. */
function drawMeter(ctx, x, y, w, label, value, color, icon) {
  ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
  roundRect(ctx, x, y, w, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#f4ead8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon + ' ' + label, x + 9, y + 14);
  const bx = x + 92;
  const bw = w - 102;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, bx, y + 7, bw, 12, 6);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, bx, y + 7, Math.max(4, (bw * value) / 100), 12, 6);
  ctx.fill();
  ctx.fillStyle = '#f4ead8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.round(value)), x + w - 8, y + 14);
  ctx.textAlign = 'left';
}

/** The whole frame: world, lighting, HUD, and any overlay screen. */
export function render(ctx, game) {
  const { island, player, pack, screen, log, time } = game;
  const t = island.time;
  const cam = cameraFor(player);
  const clock = clockOf(t, DAY.dayLength, DAY.nightLength);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);

  // ---- terrain ----
  ctx.fillStyle = '#1d6f9e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Gentle waves: a few arcs that drift with time.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    const wx = ((i * 397 + t * 12) % (WORLD.width + 400)) - 200;
    const wy = (i * 211) % WORLD.height;
    ctx.beginPath();
    ctx.arc(wx - cam.x, wy - cam.y, 26 + (i % 3) * 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  // Sand ring, then grass.
  ctx.fillStyle = '#e3cf9a';
  ctx.beginPath();
  ctx.ellipse(WORLD.cx, WORLD.cy, WORLD.rx, WORLD.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#69a84f';
  ctx.beginPath();
  ctx.ellipse(WORLD.cx, WORLD.cy, WORLD.rx - WORLD.beach, WORLD.ry - WORLD.beach, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grass texture: darker tufts.
  ctx.fillStyle = 'rgba(46, 110, 45, 0.5)';
  for (let i = 0; i < 240; i += 1) {
    const gx = WORLD.cx + Math.sin(i * 12.9898) * (WORLD.rx - 120);
    const gy = WORLD.cy + Math.cos(i * 78.233) * (WORLD.ry - 120);
    if (onLand(gx, gy)) {
      ctx.fillRect(gx, gy, 5, 3);
    }
  }
  // Decor: palms and shells.
  for (const d of island.decor) {
    if (d.kind === 'palm') drawPalm(ctx, d, t);
    else {
      ctx.fillStyle = '#f2e6c9';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 4 * d.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shelters, then nodes sorted by y so nearer things overlap further ones.
  for (const s of island.shelters) drawShelter(ctx, s);
  const sorted = [...island.nodes].sort((a, b) => a.y - b.y);
  for (const node of sorted) {
    if (!node.alive) {
      // A stump or a picked bush: the mark of something gathered.
      ctx.fillStyle = node.kind === 'tree' ? '#7a5230' : 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.kind === 'tree' ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (node.kind === 'tree') drawTree(ctx, node, t);
    else if (node.kind === 'rock') drawRock(ctx, node);
    else if (node.kind === 'bush') drawBush(ctx, node, t);
    else drawPool(ctx, node, t);
  }
  for (const fire of island.campfires) drawCampfire(ctx, fire, t);
  for (const w of pack.wolves) drawWolf(ctx, w, t);
  drawPlayer(ctx, player, t);
  ctx.restore();

  // ---- night lighting: darken the world, punch light around fires ----
  const darkness = clock.night ? 0.62 * (0.6 + 0.4 * Math.min(1, clock.phase * 2)) : clock.phase > 0.86 ? (clock.phase - 0.86) * 2.2 : 0;
  if (darkness > 0.01) {
    const light = document.createElement('canvas');
    light.width = VIEW.width;
    light.height = VIEW.height;
    const lctx = light.getContext('2d');
    lctx.fillStyle = `rgba(8, 10, 34, ${darkness})`;
    lctx.fillRect(0, 0, VIEW.width, VIEW.height);
    lctx.globalCompositeOperation = 'destination-out';
    const punch = (sx, sy, r, a) => {
      const g = lctx.createRadialGradient(sx, sy, 8, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, r, 0, Math.PI * 2);
      lctx.fill();
    };
    for (const fire of island.campfires) {
      if (fire.lit) punch(fire.x - cam.x, fire.y - cam.y, 260, 0.95);
    }
    if (player.torch > 0) punch(player.x - cam.x, player.y - cam.y, 170, 0.9);
    punch(player.x - cam.x, player.y - cam.y, 90, 0.55);
    ctx.drawImage(light, 0, 0);
    // Fireflies at night.
    ctx.fillStyle = 'rgba(255, 240, 140, 0.9)';
    for (let i = 0; i < 24; i += 1) {
      const fx = (Math.sin(i * 7.3 + t * 0.7) * 0.5 + 0.5) * VIEW.width;
      const fy = (Math.cos(i * 5.1 + t * 0.5) * 0.5 + 0.5) * VIEW.height;
      ctx.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(t * 2 + i));
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Stars at night.
  if (clock.night) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 60; i += 1) {
      const sx = (i * 173.3) % VIEW.width;
      const sy = (i * 97.7) % 220;
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t + i));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD ----
  drawMeter(ctx, 16, 14, 250, 'Health', player.health, '#d23b4e', '♥');
  drawMeter(ctx, 16, 48, 250, 'Hunger', player.hunger, '#e8a33d', '🍖');
  drawMeter(ctx, 16, 82, 250, 'Warmth', player.warmth, '#ff7b1c', '🔥');
  // Day / night clock, top centre.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
  roundRect(ctx, VIEW.width / 2 - 150, 14, 300, 40, 9);
  ctx.fill();
  ctx.fillStyle = '#f4ead8';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const sunMoon = clock.night ? '☾' : '☀';
  ctx.fillText(`${sunMoon}  Day ${clock.day} — ${clock.night ? 'Night' : 'Daytime'}`, VIEW.width / 2, 34);
  // Progress through the cycle.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, VIEW.width / 2 - 130, 46, 260, 5, 3);
  ctx.fill();
  ctx.fillStyle = clock.night ? '#7d8fd4' : '#ffd23d';
  roundRect(ctx, VIEW.width / 2 - 130, 46, 260 * clock.phase, 5, 3);
  ctx.fill();
  // Score, top right.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
  roundRect(ctx, VIEW.width - 216, 14, 200, 40, 9);
  ctx.fill();
  ctx.fillStyle = '#f4ead8';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Nights: ${player.nights}/${DAY.nightsToWin}`, VIEW.width - 28, 27);
  ctx.fillText(`Score: ${game.score}`, VIEW.width - 28, 45);
  ctx.textAlign = 'left';
  // Inventory, bottom left.
  const inv = player.pack;
  ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
  roundRect(ctx, 16, VIEW.height - 64, 330, 48, 9);
  ctx.fill();
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#f4ead8';
  ctx.fillText(`🪵 ${inv.wood}   🪨 ${inv.stone}   🫐 ${inv.berry}   🧵 ${inv.fiber}   🐟 ${inv.fish}`, 28, VIEW.height - 40);
  // Craft buttons, bottom right.
  for (let i = 0; i < RECIPES.length; i += 1) {
    const name = RECIPES[i];
    const r = craftButtonRect(i);
    const cost = recipeCost(name);
    const ok = Object.entries(cost).every(([k, v]) => (inv[k] || 0) >= v);
    ctx.fillStyle = ok ? 'rgba(46, 110, 45, 0.9)' : 'rgba(10, 14, 20, 0.62)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = ok ? '#9ed68a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.stroke();
    ctx.fillStyle = '#f4ead8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    const costText = Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    ctx.fillText(`[${name === 'campfire' ? '1' : name === 'torch' ? '2' : name === 'shelter' ? '3' : '4'}] ${name} — ${costText}`, r.x + 10, r.y + 18);
  }
  // Hint line.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
  roundRect(ctx, 16, VIEW.height - 96, 430, 24, 7);
  ctx.fill();
  ctx.fillStyle = '#e8e0cc';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD move · Click / E gather · Space axe · Q eat · 1–4 craft · M mute', 26, VIEW.height - 83);
  // Message log, above the inventory.
  ctx.font = '14px system-ui, sans-serif';
  const recent = log.slice(-4);
  recent.forEach((m, i) => {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
    const w = ctx.measureText(m).width + 18;
    roundRect(ctx, 16, VIEW.height - 200 + i * 24, w, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(m, 25, VIEW.height - 189 + i * 24);
  });
  // Night warning banner.
  if (clock.night && clock.phase < 0.12 && screen === 'play') {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.7)';
    roundRect(ctx, VIEW.width / 2 - 210, 70, 420, 34, 9);
    ctx.fill();
    ctx.fillStyle = '#ff9d9d';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌙 Night falls — the wolves are out. Stay by the fire!', VIEW.width / 2, 88);
    ctx.textAlign = 'left';
  }
  // ---- overlay screens ----
  if (screen === 'title') {
    ctx.fillStyle = 'rgba(8, 14, 24, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('EMBER ISLE', VIEW.width / 2, 190);
    ctx.fillStyle = '#f4ead8';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Shipwrecked. Five nights. One island that wants you gone.', VIEW.width / 2, 240);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Gather wood, stone, berries and fish. Build a campfire before dark.', VIEW.width / 2, 300);
    ctx.fillText('Keep your belly full and your body warm — and keep an axe ready for the wolves.', VIEW.width / 2, 328);
    ctx.fillStyle = '#9ed68a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press Enter or click to begin', VIEW.width / 2, 400);
    ctx.fillStyle = '#c9c2ae';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD move · Click / E gather · Space swing the axe · Q eat · 1–4 craft', VIEW.width / 2, 448);
    ctx.textAlign = 'left';
  } else if (screen === 'over') {
    ctx.fillStyle = 'rgba(20, 6, 8, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('THE ISLAND WINS', VIEW.width / 2, 260);
    ctx.fillStyle = '#f4ead8';
    ctx.font = '21px system-ui, sans-serif';
    const causeText =
      player.cause === 'starved'
        ? 'Mara starved on the sand.'
        : player.cause === 'froze'
          ? 'The cold took Mara in the dark.'
          : 'The wolves took Mara in the night.';
    ctx.fillText(causeText, VIEW.width / 2, 310);
    ctx.fillText(`Survived ${player.nights} night${player.nights === 1 ? '' : 's'} · Score ${game.score}`, VIEW.width / 2, 346);
    ctx.fillStyle = '#9ed68a';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('Press R to wash up again', VIEW.width / 2, 400);
    ctx.textAlign = 'left';
  } else if (screen === 'win') {
    ctx.fillStyle = 'rgba(8, 20, 12, 0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('YOU SURVIVED!', VIEW.width / 2, 260);
    ctx.fillStyle = '#f4ead8';
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillText(`Five nights on Ember Isle — and dawn breaks on a rescue sail.`, VIEW.width / 2, 310);
    ctx.fillText(`Gathered ${player.gathered} · Crafted ${player.crafted} · Wolves driven off ${player.wolvesDrivenOff}`, VIEW.width / 2, 346);
    ctx.fillText(`Final score ${game.score}`, VIEW.width / 2, 380);
    ctx.fillStyle = '#9ed68a';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('Press R to play again', VIEW.width / 2, 430);
    ctx.textAlign = 'left';
  }
}
