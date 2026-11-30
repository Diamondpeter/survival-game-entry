// Ember Isle — sound, synthesized, no audio files. A few short WebAudio
// blips give pickups, chops, crafting and wolf growls a voice. Everything is
// guarded: no gesture yet means no AudioContext, and the game never depends
// on sound being there.
let ctx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}

export function isMuted() {
  return muted;
}

/** Create (or reuse) the context. Call from a user gesture. */
export function ensureAudio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted || !ctx) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

/** A wood knock, a stone clink, a berry pluck, a splash — one per resource. */
export function playGather(kind) {
  if (kind === 'tree') {
    tone(180, 0.09, 'square', 0.1);
    setTimeout(() => tone(120, 0.12, 'square', 0.1), 60);
  } else if (kind === 'rock') {
    tone(900, 0.05, 'triangle', 0.1, 500);
  } else if (kind === 'bush') {
    tone(660, 0.08, 'sine', 0.12, 990);
  } else {
    tone(420, 0.14, 'sine', 0.1, 240);
  }
}

export function playCraft() {
  tone(523, 0.1, 'triangle', 0.12);
  setTimeout(() => tone(784, 0.16, 'triangle', 0.12), 90);
}

export function playEat() {
  tone(300, 0.08, 'sine', 0.1, 520);
}

export function playHurt() {
  tone(140, 0.22, 'sawtooth', 0.14, 70);
}

export function playWolf() {
  tone(98, 0.5, 'sawtooth', 0.08, 65);
}

export function playDawn() {
  tone(392, 0.14, 'triangle', 0.1);
  setTimeout(() => tone(523, 0.14, 'triangle', 0.1), 130);
  setTimeout(() => tone(659, 0.24, 'triangle', 0.1), 260);
}
