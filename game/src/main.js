// Wren and the Dusk Bell — the shell: canvas, clock, pointer, keyboard and
// the little WebAudio synth. It owns no story at all; state.js decides what
// things mean, render.js paints them, and this file just keeps time and
// carries clicks to the right place.
//
// Modes:
//   (no query)          the title screen, then the game, played with mouse
//                       (walk, talk, take, use) and keyboard (arrows, Enter).
//   ?shot=<name>&seed=  one staged frame of real play, clock frozen, for the
//                       entry's screenshots; sets window.__shotReady.

import { STAGE, STEP, WALK_SPEED } from './config.js';
import { createWorld, enterScene, interact } from './state.js';
import { clampWalk, hotspotAt, itemAt } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 20261206) || 20261206;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let world = createWorld(seed);
world.screen = 'title';
enterSceneSilent(world);

function enterSceneSilent(state) {
  // The title screen shows the square behind the card, without its dialogue.
  state.scene = 'square';
  state.flags.introDone = false;
}

if (shotName !== null) {
  world = createWorld(seed);
  stageShot(shotName, world);
}

// ---- layout: fit the 1280x720 stage into the window, letterboxed -------------

function fit() {
  const scale = Math.min(innerWidth / STAGE.width, innerHeight / STAGE.height);
  canvas.style.width = `${Math.floor(STAGE.width * scale)}px`;
  canvas.style.height = `${Math.floor(STAGE.height * scale)}px`;
}
addEventListener('resize', fit);
fit();

function toLogical(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - r.left) / r.width) * STAGE.width,
    y: ((ev.clientY - r.top) / r.height) * STAGE.height,
  };
}

// ---- the tiny synth -------------------------------------------------------------

let audio = null;
function ensureAudio() {
  if (audio === null) {
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      audio = false;
    }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}

function tone(freq, t0, dur, type = 'sine', gain = 0.12, slideTo = null) {
  if (!audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  const start = audio.currentTime + t0;
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo !== null) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
  o.connect(g).connect(audio.destination);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function playCue(cue) {
  if (!audio) return;
  if (cue === 'blip') tone(660, 0, 0.07, 'triangle', 0.08);
  else if (cue === 'pickup') {
    tone(523, 0, 0.12, 'sine', 0.1);
    tone(784, 0.09, 0.18, 'sine', 0.1);
  } else if (cue === 'meow') {
    tone(690, 0, 0.32, 'sawtooth', 0.05, 320);
    tone(920, 0.36, 0.2, 'sawtooth', 0.04, 500);
  } else if (cue === 'bell') {
    for (const [f, g] of [[392, 0.22], [587, 0.12], [784, 0.07], [196, 0.1]]) tone(f, 0, 2.6, 'sine', g);
    for (const [f, g] of [[392, 0.1], [587, 0.05]]) tone(f, 1.4, 2.2, 'sine', g);
  }
}

// ---- dialogue flow -----------------------------------------------------------------

function pumpDialogue(dt) {
  const s = world;
  if (s.line === null && s.dialogue.length > 0) {
    const next = s.dialogue.shift();
    s.line = { who: next.who, text: next.text, shown: 0 };
  }
  if (s.line !== null && s.line.shown < s.line.text.length) {
    s.line.shown = Math.min(s.line.text.length, s.line.shown + dt * 55);
  }
  if (s.line === null && s.dialogue.length === 0) {
    if (s.pendingScene) {
      const target = s.pendingScene;
      s.pendingScene = null;
      enterScene(s, target);
    } else if (s.scene === 'ending' && s.screen === 'play') {
      s.screen = 'end';
    }
  }
}

function advanceDialogue() {
  const s = world;
  if (s.line === null) return false;
  if (s.line.shown < s.line.text.length) {
    s.line.shown = s.line.text.length;
    return true;
  }
  s.line = null;
  return true;
}

// ---- walking -------------------------------------------------------------------------

function stepWorld(dt) {
  const s = world;
  s.time += dt;
  const w = s.wren;
  if (w.walkTarget) {
    const dx = w.walkTarget.x - w.x;
    const dy = w.walkTarget.y - w.y;
    const dist = Math.hypot(dx, dy);
    const step = WALK_SPEED * dt;
    if (dist <= step) {
      w.x = w.walkTarget.x;
      w.y = w.walkTarget.y;
      w.walkTarget = null;
      w.moving = false;
      if (s.pending) {
        const id = s.pending;
        s.pending = null;
        interact(s, id);
      }
    } else {
      w.x += (dx / dist) * step;
      w.y += (dy / dist) * step;
      w.face = dx < -2 ? -1 : dx > 2 ? 1 : w.face;
      w.phase += dt * 11;
      w.moving = true;
    }
  } else w.moving = false;
  pumpDialogue(dt);
  while (s.events.length > 0) playCue(s.events.shift());
}

// ---- pointer and keyboard ---------------------------------------------------------------

function beginPlay() {
  world.screen = 'play';
  world.stats.startedAt = world.time;
  enterScene(world, 'square');
}

canvas.addEventListener('pointermove', (ev) => {
  const p = toLogical(ev);
  const h = world.screen === 'play' && world.line === null ? hotspotAt(world, p.x, p.y) : null;
  world.hover = h ? h.id : null;
  canvas.style.cursor = h ? 'pointer' : 'default';
  if (status) status.textContent = h ? h.name : '';
});

canvas.addEventListener('pointerdown', (ev) => {
  ensureAudio();
  const p = toLogical(ev);
  const s = world;
  if (shotName !== null) return;
  if (s.screen === 'title') {
    beginPlay();
    return;
  }
  if (s.screen === 'end') {
    world = createWorld(seed);
    world.screen = 'title';
    enterSceneSilent(world);
    return;
  }
  if (advanceDialogue()) return;
  const item = itemAt(s, p.x, p.y);
  if (item !== null) {
    s.selected = s.selected === item ? null : item;
    playCue('blip');
    return;
  }
  const h = hotspotAt(s, p.x, p.y);
  if (h) {
    s.wren.walkTarget = { x: h.walkTo.x, y: h.walkTo.y };
    s.pending = h.id;
    return;
  }
  const spot = clampWalk(s, p.x, p.y);
  s.pending = null;
  s.wren.walkTarget = spot;
});

addEventListener('keydown', (ev) => {
  const s = world;
  if (shotName !== null) return;
  ensureAudio();
  if (s.screen === 'title' && (ev.key === 'Enter' || ev.key === ' ')) {
    beginPlay();
    return;
  }
  if (ev.key === 'Escape') {
    s.selected = null;
    return;
  }
  if ((ev.key === 'Enter' || ev.key === ' ') && s.line !== null) {
    advanceDialogue();
    return;
  }
  const dir = ev.key === 'ArrowLeft' || ev.key === 'a' ? -1 : ev.key === 'ArrowRight' || ev.key === 'd' ? 1 : 0;
  if (dir !== 0 && s.screen === 'play' && s.line === null) {
    s.pending = null;
    s.wren.walkTarget = clampWalk(s, s.wren.x + dir * 130, s.wren.y);
  }
});

// ---- the loop ------------------------------------------------------------------------------

let last = performance.now();
let acc = 0;
const SHOT_FREEZE_AT = 2.4; // seconds of staged life before the clock stops

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  while (acc >= STEP) {
    if (shotName === null) stepWorld(STEP);
    else if (world.time < SHOT_FREEZE_AT) stepWorld(STEP);
    acc -= STEP;
  }
  draw(ctx, world);
  if (shotName !== null && world.time >= SHOT_FREEZE_AT) window.__shotReady = true;
}
requestAnimationFrame(frame);
