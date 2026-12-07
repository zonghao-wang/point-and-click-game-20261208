// Wren and the Dusk Bell — every pixel the game paints. Canvas 2D, no images,
// no fonts to load, no network: the whole painted look is gradients, paths
// and soft glows laid down in a painterly order (sky, far silhouettes, near
// buildings, ground, props, people, light, UI).
//
// Decorative randomness (stars, cobbles, dust) comes from fixed seeds in
// this module, never from the world state, so a frame depends only on the
// state and the clock — the staged screenshots are reproducible.

import { DIALOG, FONT_BODY, FONT_TITLE, FONT_UI, INK, STAGE, STRIP } from './config.js';
import { ITEMS, hotspotsFor } from './state.js';
import { makeRandom } from './random.js';

const W = STAGE.width;
const H = STAGE.height;
const FLOOR = H - STRIP.height; // 636: the scene paints above the strip

// ---- small drawing helpers -------------------------------------------------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function glow(ctx, x, y, r, colour, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function lanternBulb(ctx, x, y, r, t, phase) {
  const sway = Math.sin(t * 1.3 + phase) * 1.5;
  glow(ctx, x + sway, y, r * 4.2, 'rgba(255,160,60,0.55)', 0.5);
  ctx.fillStyle = INK.lantern;
  circle(ctx, x + sway, y, r);
  ctx.fill();
  ctx.fillStyle = INK.lanternCore;
  circle(ctx, x + sway, y, r * 0.55);
  ctx.fill();
}

/** A sagging string of lanterns between two points. */
function lanternString(ctx, x1, y1, x2, y2, count, t, seed) {
  ctx.strokeStyle = 'rgba(20,16,32,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 46, x2, y2);
  ctx.stroke();
  for (let i = 1; i <= count; i++) {
    const u = i / (count + 1);
    const x = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * ((x1 + x2) / 2) + u * u * x2;
    const y = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * (Math.max(y1, y2) + 46) + u * u * y2;
    lanternBulb(ctx, x, y + 8, 6.5, t, seed + i * 1.7);
  }
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line !== '') lines.push(line);
  return lines;
}

// ---- shared sky -------------------------------------------------------------

const STARS = (() => {
  const rng = makeRandom(7101);
  return Array.from({ length: 110 }, () => ({ x: rng() * W, y: rng() * 300, r: 0.8 + rng() * 1.6, p: rng() * 6.28 }));
})();

function paintSky(ctx, t, top = INK.skyTop) {
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, top);
  g.addColorStop(0.45, INK.skyMid);
  g.addColorStop(0.78, INK.skyLow);
  g.addColorStop(1, INK.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, FLOOR);
  for (const s of STARS) {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 0.9 + s.p);
    ctx.fillStyle = INK.star;
    circle(ctx, s.x, s.y, s.r);
    ctx.fill();
    ctx.restore();
  }
  // the moon, low and kind, clear of the tower
  glow(ctx, 872, 96, 120, 'rgba(246,231,200,0.5)', 0.55);
  ctx.fillStyle = INK.moon;
  circle(ctx, 872, 96, 44);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,188,150,0.5)';
  circle(ctx, 856, 84, 8);
  ctx.fill();
  circle(ctx, 886, 110, 6);
  ctx.fill();
}

function paintFarRoofs(ctx) {
  ctx.fillStyle = INK.roofFar;
  ctx.beginPath();
  ctx.moveTo(0, 430);
  const roofs = [0, 90, 210, 330, 470, 590, 720, 850, 960];
  const peaks = [392, 380, 398, 386, 394, 382, 400, 388, 396];
  roofs.forEach((x, i) => {
    ctx.lineTo(x, 430);
    ctx.lineTo(x + 40, peaks[i]);
    ctx.lineTo(x + 88, 430);
  });
  ctx.lineTo(W, 430);
  ctx.lineTo(W, FLOOR);
  ctx.lineTo(0, FLOOR);
  ctx.closePath();
  ctx.fill();
  // far windows, tiny and warm, kept on the roof band
  const rng = makeRandom(4242);
  ctx.fillStyle = 'rgba(255,179,71,0.75)';
  for (let i = 0; i < 26; i++) {
    const x = 20 + rng() * (W - 60);
    const y = 402 + rng() * 22;
    ctx.fillRect(x, y, 7, 9);
  }
}

const COBBLES = (() => {
  const rng = makeRandom(90210);
  const rows = [];
  for (let row = 0; row < 6; row++) {
    const y = 486 + row * 26;
    const stones = [];
    for (let x = -20 + (row % 2) * 30; x < W + 40; x += 62) {
      stones.push({ x: x + rng() * 8, w: 46 + rng() * 10, tone: rng() });
    }
    rows.push({ y, stones });
  }
  return rows;
})();

function paintCobbles(ctx) {
  const g = ctx.createLinearGradient(0, 470, 0, FLOOR);
  g.addColorStop(0, '#3d3350');
  g.addColorStop(1, '#2c2440');
  ctx.fillStyle = g;
  ctx.fillRect(0, 470, W, FLOOR - 470);
  for (const row of COBBLES) {
    for (const s of row.stones) {
      ctx.fillStyle = s.tone > 0.5 ? INK.cobble : INK.cobbleLight;
      ctx.save();
      ctx.globalAlpha = 0.5;
      rr(ctx, s.x, row.y, s.w, 17, 8);
      ctx.fill();
      ctx.restore();
    }
  }
  // warm pools of lantern light on the stones
  glow(ctx, 270, 520, 190, 'rgba(255,150,60,0.35)', 0.5);
  glow(ctx, 760, 540, 170, 'rgba(255,150,60,0.28)', 0.45);
  glow(ctx, 1090, 520, 150, 'rgba(255,150,60,0.3)', 0.45);
}

// ---- the harbour square ------------------------------------------------------

function paintTower(ctx, t, doorOpen) {
  // the bell tower, right of frame: stone shaft, belfry, little roof
  ctx.fillStyle = INK.towerShade;
  ctx.fillRect(1006, 120, 190, 420);
  ctx.fillStyle = INK.towerStone;
  ctx.fillRect(986, 120, 190, 420);
  // stone courses
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let y = 160; y < 540; y += 38) {
    ctx.beginPath();
    ctx.moveTo(986, y);
    ctx.lineTo(1176, y);
    ctx.stroke();
  }
  // belfry opening with the bell inside
  ctx.fillStyle = '#17122a';
  rr(ctx, 1014, 58, 134, 104, 44);
  ctx.fill();
  paintBell(ctx, 1081, 72, 0.8, t, false);
  // roof
  ctx.fillStyle = '#59324a';
  ctx.beginPath();
  ctx.moveTo(962, 66);
  ctx.lineTo(1081, 6);
  ctx.lineTo(1200, 66);
  ctx.closePath();
  ctx.fill();
  lanternBulb(ctx, 1081, 14, 5, t, 3.1);
  // the door
  ctx.fillStyle = doorOpen ? '#120e22' : INK.timberDark;
  rr(ctx, 1022, 316, 118, 224, 52);
  ctx.fill();
  ctx.strokeStyle = INK.brass;
  ctx.lineWidth = 3;
  rr(ctx, 1022, 316, 118, 224, 52);
  ctx.stroke();
  if (!doorOpen) {
    ctx.fillStyle = INK.brass;
    circle(ctx, 1116, 436, 7);
    ctx.fill();
    ctx.fillStyle = INK.timber;
    ctx.fillRect(1030, 360, 102, 10);
    ctx.fillRect(1030, 480, 102, 10);
  }
  // a window with Mina's cousin's curtains, why not
  ctx.fillStyle = 'rgba(255,179,71,0.9)';
  rr(ctx, 1036, 210, 40, 52, 6);
  ctx.fill();
  ctx.strokeStyle = INK.timberDark;
  ctx.lineWidth = 3;
  rr(ctx, 1036, 210, 40, 52, 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1056, 210);
  ctx.lineTo(1056, 262);
  ctx.stroke();
}

function paintBell(ctx, cx, top, scale, t, swing) {
  const sway = swing ? Math.sin(t * 1.8) * 6 : Math.sin(t * 0.6) * 1.2;
  ctx.save();
  ctx.translate(cx + sway, top);
  ctx.scale(scale * 1.18, scale * 0.94);
  // crown loop and headstock stub
  ctx.strokeStyle = '#4a3520';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 2, 10, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#4a3520';
  ctx.fillRect(-16, 0, 32, 10);
  const g = ctx.createLinearGradient(-46, 0, 46, 0);
  g.addColorStop(0, '#7d5522');
  g.addColorStop(0.35, INK.brassLight);
  g.addColorStop(0.6, INK.bronze);
  g.addColorStop(1, '#6e4a1e');
  ctx.fillStyle = g;
  ctx.beginPath();
  // a bell's profile: narrow crown, swelling shoulder, flared sound bow
  ctx.moveTo(-13, 10);
  ctx.bezierCurveTo(-15, 30, -20, 40, -27, 54);
  ctx.bezierCurveTo(-36, 72, -44, 82, -47, 94);
  ctx.lineTo(47, 94);
  ctx.bezierCurveTo(44, 82, 36, 72, 27, 54);
  ctx.bezierCurveTo(20, 40, 15, 30, 13, 10);
  ctx.closePath();
  ctx.fill();
  // incised rings, the bellfounder's decoration
  ctx.strokeStyle = 'rgba(70,45,14,0.5)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-31, 62);
  ctx.quadraticCurveTo(0, 70, 31, 62);
  ctx.moveTo(-26, 46);
  ctx.quadraticCurveTo(0, 53, 26, 46);
  ctx.stroke();
  // the sound bow: a thicker, darker band at the mouth
  ctx.fillStyle = 'rgba(70,45,14,0.55)';
  ctx.beginPath();
  ctx.moveTo(-47, 94);
  ctx.lineTo(47, 94);
  ctx.lineTo(44, 82);
  ctx.quadraticCurveTo(0, 90, -44, 82);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d3f18';
  ctx.fillRect(-49, 94, 98, 8);
  ctx.fillStyle = '#3d2a10';
  circle(ctx, 0, 110, 9);
  ctx.fill();
  ctx.restore();
}

function paintStall(ctx, t) {
  // posts and awning
  ctx.fillStyle = INK.timber;
  ctx.fillRect(128, 330, 14, 190);
  ctx.fillRect(398, 330, 14, 190);
  ctx.fillRect(112, 486, 316, 16);
  // striped awning, teal and cream
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? INK.cream : INK.teal;
    ctx.beginPath();
    ctx.moveTo(104 + i * 54, 300);
    ctx.lineTo(158 + i * 54, 300);
    ctx.lineTo(168 + i * 54, 344);
    ctx.lineTo(96 + i * 54, 344);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fillRect(96, 338, 340, 6);
  // counter with the day's catch laid on crushed ice
  ctx.fillStyle = INK.timberDark;
  rr(ctx, 118, 452, 304, 40, 6);
  ctx.fill();
  ctx.fillStyle = '#cfd8de';
  rr(ctx, 128, 440, 284, 18, 8);
  ctx.fill();
  const rng = makeRandom(5150);
  for (let i = 0; i < 6; i++) {
    const x = 150 + i * 44 + rng() * 8;
    paintFishShape(ctx, x, 446, 30, i % 2 ? '#7fa8b8' : '#a8bfc9', 1);
  }
  // crates of more fish below
  ctx.fillStyle = INK.timber;
  rr(ctx, 132, 500, 74, 38, 4);
  ctx.fill();
  rr(ctx, 330, 500, 74, 38, 4);
  ctx.fill();
  lanternBulb(ctx, 128, 356, 7, t, 0.4);
  lanternBulb(ctx, 412, 356, 7, t, 2.2);
}

function paintFishShape(ctx, x, y, len, colour, dir) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(0, 0, len / 2, len / 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(len / 2 - 2, 0);
  ctx.lineTo(len / 2 + len / 4, -len / 4.4);
  ctx.lineTo(len / 2 + len / 4, len / 4.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#22303a';
  circle(ctx, -len / 3.4, -1, 2.2);
  ctx.fill();
  ctx.restore();
}

function paintMina(ctx, t) {
  const bob = Math.sin(t * 1.6) * 2;
  const x = 268;
  const y = 452 + bob; // behind the counter; only head and shoulders show
  ctx.fillStyle = '#7a4a63'; // dress
  rr(ctx, x - 34, y - 62, 68, 66, 16);
  ctx.fill();
  ctx.fillStyle = INK.cream; // apron
  rr(ctx, x - 24, y - 44, 48, 48, 8);
  ctx.fill();
  ctx.fillStyle = '#f2c49b'; // face
  circle(ctx, x, y - 84, 21);
  ctx.fill();
  ctx.fillStyle = '#5a3a26'; // hair and bun
  ctx.beginPath();
  ctx.arc(x, y - 90, 21, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  circle(ctx, x, y - 110, 9);
  ctx.fill();
  ctx.fillStyle = '#2a2135'; // eyes and smile
  circle(ctx, x - 7, y - 84, 2);
  ctx.fill();
  circle(ctx, x + 7, y - 84, 2);
  ctx.fill();
  ctx.strokeStyle = '#2a2135';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y - 78, 7, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232,120,110,0.45)'; // cheeks
  circle(ctx, x - 13, y - 78, 4.5);
  ctx.fill();
  circle(ctx, x + 13, y - 78, 4.5);
  ctx.fill();
}

function paintFountain(ctx) {
  ctx.fillStyle = '#5a4f6e';
  ctx.beginPath();
  ctx.ellipse(610, 492, 104, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d6082';
  ctx.beginPath();
  ctx.ellipse(610, 486, 104, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4c4260';
  ctx.beginPath();
  ctx.ellipse(610, 486, 82, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a4f6e';
  ctx.fillRect(598, 402, 24, 76);
  ctx.beginPath();
  ctx.ellipse(610, 402, 30, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK.brass;
  circle(ctx, 610, 388, 7);
  ctx.fill();
}

function paintCat(ctx, state) {
  const t = state.time;
  const fed = state.flags.catFed;
  const x = 945;
  const groundY = 540;
  // the crate Captain reigns from
  ctx.fillStyle = INK.timber;
  rr(ctx, 884, 496, 128, 46, 5);
  ctx.fill();
  ctx.strokeStyle = INK.timberDark;
  ctx.lineWidth = 3;
  rr(ctx, 884, 496, 128, 46, 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(884, 519);
  ctx.lineTo(1012, 519);
  ctx.stroke();
  // the cat himself, painted a touch larger than life
  ctx.save();
  ctx.translate(945, 500);
  ctx.scale(1.15, 1.15);
  ctx.translate(-945, -500);
  if (!fed) {
    // curled asleep, tail tip flicking, key glinting under one paw
    ctx.fillStyle = INK.catOrange;
    ctx.beginPath();
    ctx.ellipse(x, 488, 44, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, x - 34, 480, 16);
    ctx.fill();
    ctx.fillStyle = INK.catCream;
    ctx.beginPath();
    ctx.ellipse(x - 34, 486, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK.catOrange;
    ctx.beginPath(); // ears
    ctx.moveTo(x - 48, 470);
    ctx.lineTo(x - 44, 456);
    ctx.lineTo(x - 36, 468);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 30, 468);
    ctx.lineTo(x - 24, 455);
    ctx.lineTo(x - 19, 469);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK.catOrange; // tail, flicking at the tip
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 40, 492);
    ctx.quadraticCurveTo(x + 62, 496, x + 64, 480 + Math.sin(t * 2.2) * 4);
    ctx.stroke();
    ctx.strokeStyle = '#2a2135'; // closed eye
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x - 38, 480, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // floating z's
    ctx.fillStyle = 'rgba(247,234,210,0.8)';
    ctx.font = `600 ${13 + Math.sin(t * 1.4) * 1.5}px ${FONT_UI}`;
    ctx.fillText('z', x - 58, 452 - (t * 6 % 12));
    ctx.font = `600 17px ${FONT_UI}`;
    ctx.fillText('z', x - 70, 436 - (t * 6 % 12));
    // the key, glinting under the paw
    if ((t * 2 | 0) % 3 !== 0) {
      ctx.fillStyle = INK.brassLight;
      circle(ctx, 906, 500, 3.2);
      ctx.fill();
    }
  } else {
    // awake, upright, attending to the fish on the ground
    ctx.fillStyle = INK.catOrange;
    ctx.beginPath();
    ctx.ellipse(x - 6, 478, 26, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, x - 6, 448, 15);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 19, 440);
    ctx.lineTo(x - 16, 426);
    ctx.lineTo(x - 8, 437);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 2, 437);
    ctx.lineTo(x + 7, 425);
    ctx.lineTo(x + 10, 440);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK.catOrange;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 16, 490);
    ctx.quadraticCurveTo(x + 38, 486, x + 40, 468 + Math.sin(t * 3) * 3);
    ctx.stroke();
    ctx.fillStyle = '#2a2135';
    circle(ctx, x - 11, 448, 2);
    ctx.fill();
    circle(ctx, x - 1, 448, 2);
    ctx.fill();
    // the tribute, half eaten, on the crate beside him
    paintFishShape(ctx, 898, 490, 32, '#a8bfc9', -1);
    // the key, revealed on the crate, until Wren takes it
    if (!state.inventory.includes('key')) paintKey(ctx, 948, 492, 1);
  }
  ctx.restore();
}

function paintKey(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK.brass;
  ctx.lineWidth = 4;
  circle(ctx, -8, 0, 7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 2);
  ctx.lineTo(16, 10);
  ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(10, 7);
  ctx.lineTo(12, 13);
  ctx.moveTo(15, 9);
  ctx.lineTo(17, 15);
  ctx.stroke();
  ctx.restore();
}

// ---- Wren, the player character ----------------------------------------------

export function paintWren(ctx, state, x, y, scale = 1) {
  const t = state.time;
  const moving = state.wren.moving;
  const phase = state.wren.phase;
  const bob = moving ? Math.abs(Math.sin(phase)) * 4 : Math.sin(t * 2) * 1.4;
  const face = state.wren.face;
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(face * scale, scale);
  // shadow stays behind (drawn by caller, unflipped)
  ctx.fillStyle = '#1f5a60'; // cloak, back layer
  ctx.beginPath();
  ctx.moveTo(-16, -58);
  ctx.quadraticCurveTo(-24, -10, -20, 0);
  ctx.lineTo(20, 0);
  ctx.quadraticCurveTo(24, -12, 15, -58);
  ctx.closePath();
  ctx.fill();
  // boots, swinging when walking
  const swing = moving ? Math.sin(phase) * 9 : 0;
  ctx.fillStyle = '#33231a';
  rr(ctx, -13 + swing, -8, 10, 9, 3);
  ctx.fill();
  rr(ctx, 4 - swing, -8, 10, 9, 3);
  ctx.fill();
  ctx.fillStyle = INK.teal; // cloak front
  ctx.beginPath();
  ctx.moveTo(-13, -60);
  ctx.quadraticCurveTo(-17, -16, -13, -2);
  ctx.lineTo(13, -2);
  ctx.quadraticCurveTo(17, -16, 12, -60);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK.ribbon; // scarf
  rr(ctx, -11, -64, 23, 8, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -60);
  ctx.lineTo(20, -46 + Math.sin(t * 3) * 2);
  ctx.lineTo(12, -42);
  ctx.lineTo(4, -54);
  ctx.closePath();
  ctx.fill();
  // head
  ctx.fillStyle = '#f2c49b';
  circle(ctx, 0, -80, 15);
  ctx.fill();
  ctx.fillStyle = '#4a3226'; // hair: cap and side sweep
  ctx.beginPath();
  ctx.arc(0, -84, 15, Math.PI * 1.0, Math.PI * 2.02);
  ctx.fill();
  circle(ctx, -13, -94, 6);
  ctx.fill();
  ctx.fillStyle = '#2a2135'; // eye and smile
  circle(ctx, 6, -79, 1.9);
  ctx.fill();
  ctx.strokeStyle = '#2a2135';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(5, -74, 4.4, 0.2, Math.PI * 0.55);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232,120,110,0.4)';
  circle(ctx, 11, -74, 3.4);
  ctx.fill();
  // arm and the lantern Wren always carries
  ctx.strokeStyle = INK.tealDark;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10, -52);
  ctx.quadraticCurveTo(22, -44, 26, -34);
  ctx.stroke();
  ctx.restore();
  // lantern glow is drawn unflipped, at the hand's real position
  const lx = x + face * 27 * scale;
  const ly = y - bob - 30 * scale;
  glow(ctx, lx, ly, 44 * scale, 'rgba(255,170,70,0.5)', 0.55);
  ctx.fillStyle = '#3a2c1c';
  rr(ctx, lx - 6 * scale, ly - 8 * scale, 12 * scale, 15 * scale, 3);
  ctx.fill();
  ctx.fillStyle = INK.lanternCore;
  rr(ctx, lx - 3.6 * scale, ly - 5 * scale, 7.2 * scale, 9 * scale, 2);
  ctx.fill();
}

function paintWrenShadow(ctx, state) {
  ctx.fillStyle = 'rgba(10,8,20,0.35)';
  ctx.beginPath();
  ctx.ellipse(state.wren.x, state.wren.y + 4, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---- the bell loft -------------------------------------------------------------

function paintLoft(ctx, state) {
  const t = state.time;
  // plank walls
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, '#3a2a20');
  g.addColorStop(1, '#2a1e16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, FLOOR);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let x = 40; x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FLOOR);
    ctx.stroke();
  }
  // roof beams
  ctx.fillStyle = '#241811';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 34);
  ctx.lineTo(0, 84);
  ctx.closePath();
  ctx.fill();
  // floor boards
  const fg = ctx.createLinearGradient(0, 470, 0, FLOOR);
  fg.addColorStop(0, '#54382a');
  fg.addColorStop(1, '#3c271c');
  ctx.fillStyle = fg;
  ctx.fillRect(0, 470, W, FLOOR - 470);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  for (let y = 500; y < FLOOR; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // the great bell, top centre-right, hung from its beam
  ctx.fillStyle = INK.timberDark;
  ctx.fillRect(690, 92, 330, 24);
  ctx.fillRect(700, 116, 18, 26);
  ctx.fillRect(972, 116, 18, 26);
  paintBell(ctx, 845, 104, 1.02, t, state.flags.bellRung);
  // the rope, hanging from the bell to the floor
  ctx.strokeStyle = '#c8a06a';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const sway = Math.sin(t * 0.8) * 3;
  ctx.moveTo(845, 214);
  ctx.quadraticCurveTo(845 + sway, 370, 845, 500);
  ctx.stroke();
  ctx.fillStyle = '#a8742c';
  ctx.beginPath();
  ctx.ellipse(845, 512, 10, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // the harbour window, right: night sea and the waiting ferry
  ctx.fillStyle = '#131c38';
  rr(ctx, 984, 168, 208, 204, 10);
  ctx.fill();
  ctx.save();
  rr(ctx, 984, 168, 208, 204, 10);
  ctx.clip();
  ctx.fillStyle = INK.moon;
  circle(ctx, 1130, 214, 22);
  ctx.fill();
  ctx.fillStyle = '#1d2b4d';
  ctx.fillRect(984, 300, 208, 72);
  ctx.fillStyle = 'rgba(232,165,107,0.8)';
  const rng = makeRandom(777);
  for (let i = 0; i < 12; i++) ctx.fillRect(992 + rng() * 190, 306 + rng() * 56, 12 + rng() * 20, 2);
  paintFerry(ctx, 1044 + Math.sin(t * 0.22) * 8, 306, 0.42, t);
  ctx.restore();
  ctx.strokeStyle = INK.timberDark;
  ctx.lineWidth = 8;
  rr(ctx, 984, 168, 208, 204, 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1088, 168);
  ctx.lineTo(1088, 372);
  ctx.moveTo(984, 270);
  ctx.lineTo(1192, 270);
  ctx.stroke();
  // tide chart, pinned to the wall
  ctx.save();
  ctx.translate(455, 300);
  ctx.rotate(-0.03);
  ctx.fillStyle = INK.paper;
  rr(ctx, -72, -58, 144, 116, 4);
  ctx.fill();
  ctx.strokeStyle = '#7a9cc4';
  ctx.lineWidth = 2.4;
  for (let r = 0; r < 3; r++) {
    ctx.beginPath();
    for (let x = -60; x <= 60; x += 6) {
      const y = -30 + r * 26 + Math.sin(x * 0.11 + r * 2) * 7;
      if (x === -60) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#b3543f';
  circle(ctx, -58, -46, 4);
  ctx.fill();
  circle(ctx, 58, -46, 4);
  ctx.fill();
  ctx.restore();
  // a coil of spare rope and a hook on the wall, between chart and bell
  ctx.strokeStyle = '#8a6a44';
  ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(618, 268 + i * 13, 30 - i * 4, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#241d18';
  circle(ctx, 618, 238, 5);
  ctx.fill();
  ctx.strokeStyle = '#241d18';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(618, 238);
  ctx.lineTo(618, 252);
  ctx.stroke();
  // the beacon lamp on its stand, left
  paintBeaconLamp(ctx, state);
  // stairs down: an open hatch with treads sinking into the dark
  ctx.fillStyle = '#120b06';
  rr(ctx, 562, 444, 126, 132, 6);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const shade = ['#6b4c33', '#54382a', '#3c271c', '#2a1a12'][i];
    ctx.fillStyle = shade;
    ctx.fillRect(574 + i * 5, 470 + i * 26, 102 - i * 10, 13);
  }
  ctx.strokeStyle = '#241811';
  ctx.lineWidth = 6;
  rr(ctx, 562, 444, 126, 132, 6);
  ctx.stroke();
  // the hatch lid, thrown back against the floor
  ctx.fillStyle = '#4a3226';
  ctx.save();
  ctx.translate(562, 448);
  ctx.rotate(-0.5);
  ctx.fillRect(-52, -8, 56, 120);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-52, -8 + i * 30);
    ctx.lineTo(4, -8 + i * 30);
    ctx.stroke();
  }
  ctx.restore();
  // dust motes in the lamplight
  const rng2 = makeRandom(31337);
  ctx.fillStyle = 'rgba(255,220,160,0.35)';
  for (let i = 0; i < 16; i++) {
    const x = 120 + rng2() * 700;
    const y = 140 + rng2() * 380 + Math.sin(t * 0.7 + i) * 6;
    circle(ctx, x, y, 1.6);
    ctx.fill();
  }
}

function paintBeaconLamp(ctx, state) {
  const lit = state.flags.lampLit;
  const t = state.time;
  // iron stand
  ctx.strokeStyle = '#241d18';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(205, 470);
  ctx.lineTo(205, 336);
  ctx.moveTo(172, 470);
  ctx.lineTo(205, 428);
  ctx.lineTo(238, 470);
  ctx.stroke();
  if (lit) {
    glow(ctx, 205, 300, 190, 'rgba(255,190,90,0.5)', 0.6);
    // the beam, leaning out toward the window side
    const beam = ctx.createLinearGradient(220, 290, 640, 240);
    beam.addColorStop(0, 'rgba(255,217,122,0.30)');
    beam.addColorStop(1, 'rgba(255,217,122,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(222, 272);
    ctx.lineTo(660, 196);
    ctx.lineTo(660, 330);
    ctx.lineTo(222, 322);
    ctx.closePath();
    ctx.fill();
  }
  // lamp body: brass base, glass chamber, cap
  ctx.fillStyle = INK.bronze;
  rr(ctx, 168, 322, 74, 16, 5);
  ctx.fill();
  ctx.fillStyle = lit ? 'rgba(255,214,130,0.92)' : 'rgba(160,180,200,0.30)';
  rr(ctx, 176, 252, 58, 72, 10);
  ctx.fill();
  ctx.strokeStyle = '#241d18';
  ctx.lineWidth = 4;
  rr(ctx, 176, 252, 58, 72, 10);
  ctx.stroke();
  if (lit) {
    const flick = Math.sin(t * 11) * 2 + Math.sin(t * 23) * 1.2;
    ctx.fillStyle = '#ffdf8e';
    ctx.beginPath();
    ctx.ellipse(205, 302 + flick * 0.2, 9, 17 + flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6da';
    ctx.beginPath();
    ctx.ellipse(205, 306, 4.4, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#4a4238';
    ctx.fillRect(202, 292, 6, 22);
  }
  ctx.fillStyle = '#241d18';
  rr(ctx, 172, 236, 66, 14, 6);
  ctx.fill();
  ctx.strokeStyle = '#241d18';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(205, 226, 12, Math.PI, Math.PI * 2);
  ctx.stroke();
}

// ---- the ending panorama -------------------------------------------------------

function paintFerry(ctx, x, y, scale, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.1) * 2);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#141126';
  ctx.beginPath(); // hull
  ctx.moveTo(-90, 0);
  ctx.lineTo(96, 0);
  ctx.lineTo(72, 26);
  ctx.lineTo(-64, 26);
  ctx.closePath();
  ctx.fill();
  rr(ctx, -52, -34, 96, 34, 5); // cabin
  ctx.fill();
  ctx.fillRect(24, -58, 14, 26); // funnel
  ctx.fillStyle = 'rgba(255,200,110,0.95)'; // lit windows
  for (let i = 0; i < 4; i++) ctx.fillRect(-42 + i * 22, -26, 12, 12);
  ctx.fillStyle = INK.lanternCore;
  circle(ctx, -84, -12, 5);
  ctx.fill();
  circle(ctx, 88, -12, 5);
  ctx.fill();
  ctx.restore();
}

function paintEnding(ctx, state) {
  const t = state.time;
  paintSky(ctx, t);
  // distant roofs along the shore
  ctx.fillStyle = INK.roofNear;
  ctx.fillRect(0, 356, W, 60);
  paintFarRoofs(ctx);
  // the tower at the left edge, its beacon sweeping
  ctx.fillStyle = INK.towerShade;
  ctx.fillRect(28, 130, 96, 290);
  ctx.fillStyle = INK.towerStone;
  ctx.fillRect(20, 130, 96, 290);
  const ang = Math.sin(t * 0.45) * 0.5 + 0.35;
  const beam = ctx.createLinearGradient(68, 170, 68 + Math.cos(ang) * 700, 170 + Math.sin(ang) * 700);
  beam.addColorStop(0, 'rgba(255,217,122,0.4)');
  beam.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(68, 170);
  ctx.lineTo(68 + Math.cos(ang - 0.07) * 720, 170 + Math.sin(ang - 0.07) * 720);
  ctx.lineTo(68 + Math.cos(ang + 0.07) * 720, 170 + Math.sin(ang + 0.07) * 720);
  ctx.closePath();
  ctx.fill();
  glow(ctx, 68, 168, 60, 'rgba(255,205,100,0.7)', 0.7);
  ctx.fillStyle = INK.beacon;
  circle(ctx, 68, 168, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,179,71,0.85)';
  rr(ctx, 52, 300, 30, 40, 5);
  ctx.fill();
  // the sea
  const sg = ctx.createLinearGradient(0, 416, 0, FLOOR);
  sg.addColorStop(0, '#24355e');
  sg.addColorStop(1, INK.water);
  ctx.fillStyle = sg;
  ctx.fillRect(0, 416, W, FLOOR - 416);
  const rng = makeRandom(60606);
  ctx.fillStyle = 'rgba(232,165,107,0.55)';
  for (let i = 0; i < 46; i++) {
    const x = rng() * W;
    const y = 428 + rng() * (FLOOR - 446);
    ctx.fillRect(x, y, 8 + rng() * 26, 2);
  }
  ctx.fillStyle = 'rgba(246,231,200,0.5)';
  for (let i = 0; i < 20; i++) ctx.fillRect(826 + rng() * 90, 428 + rng() * 120, 10 + rng() * 18, 2);
  // the ferry, under way at last
  const fx = 240 + ((t * 26) % 900);
  paintFerry(ctx, fx, 470, 1.05, t);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.ellipse(fx, 506, 120, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wren on the dock, waving the ferry off
  paintWrenShadow(ctx, { ...state, wren: { ...state.wren, x: 150, y: 600 } });
  const saved = { x: state.wren.x, y: state.wren.y, moving: state.wren.moving };
  state.wren.x = 150;
  state.wren.y = 600;
  state.wren.moving = false;
  paintWren(ctx, state, 150, 600, 1.05);
  state.wren.x = saved.x;
  state.wren.y = saved.y;
  state.wren.moving = saved.moving;
  // dock boards underfoot
  ctx.fillStyle = '#33241a';
  ctx.fillRect(40, 606, 260, 30);
}

// ---- UI: hotspots, dialogue, inventory, cards -----------------------------------

function paintHotspots(ctx, state) {
  const t = state.time;
  const list = hotspotsFor(state.scene).filter((h) => h.id !== 'key' || (state.flags.catFed && !state.inventory.includes('key')));
  for (const h of list) {
    const cx = h.box.x + h.box.w / 2;
    const cy = h.box.y + h.box.h / 2;
    const isHover = state.hover === h.id;
    if (state.showTags || isHover) {
      const pulse = 0.55 + 0.25 * Math.sin(t * 2.6 + cx);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = INK.lanternCore;
      ctx.lineWidth = 2.4;
      rr(ctx, h.box.x, h.box.y, h.box.w, h.box.h, 12);
      ctx.stroke();
      ctx.restore();
      // parchment name tag
      ctx.font = `600 17px ${FONT_UI}`;
      const tw = ctx.measureText(h.name).width + 22;
      const tx = Math.min(Math.max(h.tag.x - tw / 2, 8), W - tw - 8);
      ctx.fillStyle = 'rgba(20,14,10,0.35)';
      rr(ctx, tx + 2, h.tag.y - 13, tw, 27, 13);
      ctx.fill();
      ctx.fillStyle = INK.paper;
      rr(ctx, tx, h.tag.y - 15, tw, 27, 13);
      ctx.fill();
      ctx.fillStyle = INK.ink;
      ctx.textAlign = 'center';
      ctx.fillText(h.name, tx + tw / 2, h.tag.y + 4);
      ctx.textAlign = 'left';
    }
  }
}

export function drawItemIcon(ctx, id, cx, cy, size) {
  const s = size / 44;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  if (id === 'fish') {
    paintFishShape(ctx, 0, 0, 40, '#9fc3cf', 1);
    ctx.strokeStyle = 'rgba(34,48,58,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, -7);
    ctx.quadraticCurveTo(2, 0, -4, 7);
    ctx.stroke();
  } else if (id === 'oil') {
    ctx.fillStyle = '#8a5a24';
    rr(ctx, -11, -6, 22, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#e8a83e';
    rr(ctx, -11, 2, 22, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#5d3f18';
    ctx.fillRect(-5, -16, 10, 10);
    ctx.fillStyle = '#33231a';
    rr(ctx, -7, -21, 14, 7, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    rr(ctx, -7, 0, 5, 16, 2);
    ctx.fill();
  } else if (id === 'key') {
    paintKey(ctx, 0, 0, 1.15);
  }
  ctx.restore();
}

function paintInventory(ctx, state) {
  const y = FLOOR;
  const g = ctx.createLinearGradient(0, y, 0, H);
  g.addColorStop(0, '#4a3226');
  g.addColorStop(1, '#33231a');
  ctx.fillStyle = g;
  ctx.fillRect(0, y, W, STRIP.height);
  ctx.fillStyle = 'rgba(255,200,120,0.25)';
  ctx.fillRect(0, y, W, 3);
  ctx.font = `600 13px ${FONT_UI}`;
  ctx.fillStyle = 'rgba(247,234,210,0.75)';
  ctx.fillText('INVENTORY', STRIP.pad, y + 20);
  let x = STRIP.pad;
  const slotY = y + 26;
  for (const id of state.inventory) {
    const selected = state.selected === id;
    ctx.fillStyle = selected ? '#6d4a2f' : '#2c1e14';
    rr(ctx, x, slotY, STRIP.slot, 50, 9);
    ctx.fill();
    ctx.strokeStyle = selected ? INK.lanternCore : 'rgba(247,234,210,0.35)';
    ctx.lineWidth = selected ? 2.6 : 1.6;
    rr(ctx, x, slotY, STRIP.slot, 50, 9);
    ctx.stroke();
    drawItemIcon(ctx, id, x + STRIP.slot / 2, slotY + 25, 40);
    x += STRIP.slot + STRIP.gap;
  }
  if (state.inventory.length === 0) {
    ctx.font = `italic 16px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(247,234,210,0.5)';
    ctx.fillText('— empty pockets, for now —', STRIP.pad, slotY + 31);
  }
  // caption: the selected item's note, or the last passing message
  const caption = state.selected ? ITEMS[state.selected].caption : state.message;
  if (caption) {
    ctx.font = `italic 17px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(247,234,210,0.9)';
    const maxX = W - 24;
    let text = caption;
    while (ctx.measureText(text).width > maxX - x - 16 && text.length > 4) text = `${text.slice(0, -2)}…`;
    ctx.fillText(text, x + 16, slotY + 31);
  }
}

function paintDialogue(ctx, state) {
  const line = state.line;
  if (!line) return;
  const x = DIALOG.margin;
  const w = W - DIALOG.margin * 2;
  const y = FLOOR - DIALOG.height - 12;
  ctx.fillStyle = 'rgba(16,10,8,0.4)';
  rr(ctx, x + 4, y + 6, w, DIALOG.height, 14);
  ctx.fill();
  ctx.fillStyle = INK.paper;
  rr(ctx, x, y, w, DIALOG.height, 14);
  ctx.fill();
  ctx.strokeStyle = INK.paperEdge;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, DIALOG.height, 14);
  ctx.stroke();
  // speaker ribbon
  ctx.font = `700 16px ${FONT_UI}`;
  const nameW = ctx.measureText(line.who).width + 26;
  ctx.fillStyle = line.who === 'Wren' ? INK.teal : line.who === 'Captain' ? '#b06a28' : INK.ribbon;
  rr(ctx, x + 18, y - 13, nameW, 27, 13);
  ctx.fill();
  ctx.fillStyle = '#fff8ea';
  ctx.fillText(line.who, x + 31, y + 6);
  // the words, typed out
  ctx.font = `20px ${FONT_BODY}`;
  ctx.fillStyle = INK.ink;
  const text = line.text.slice(0, line.shown);
  const lines = wrapText(ctx, text, w - 56);
  lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, x + 28, y + 40 + i * 25));
  if (line.shown >= line.text.length) {
    ctx.fillStyle = INK.ribbon;
    const bob = Math.sin(state.time * 5) * 2;
    ctx.beginPath();
    ctx.moveTo(x + w - 34, y + DIALOG.height - 24 + bob);
    ctx.lineTo(x + w - 20, y + DIALOG.height - 24 + bob);
    ctx.lineTo(x + w - 27, y + DIALOG.height - 14 + bob);
    ctx.closePath();
    ctx.fill();
  }
}

function paintVignette(ctx) {
  const g = ctx.createRadialGradient(W / 2, H / 2 - 40, H * 0.42, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(8,6,18,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function paintTitleCard(ctx, state) {
  ctx.fillStyle = 'rgba(14,10,26,0.45)';
  ctx.fillRect(0, 0, W, FLOOR);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.paper;
  ctx.font = `700 74px ${FONT_TITLE}`;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.fillText('Wren and the Dusk Bell', W / 2, 268);
  ctx.shadowBlur = 0;
  ctx.font = `italic 25px ${FONT_BODY}`;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('a tiny point & click errand in the harbour town of Gullswick', W / 2, 316);
  ctx.font = `600 21px ${FONT_UI}`;
  ctx.fillStyle = INK.cream;
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 2.4);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillText('— click to begin —', W / 2, 420);
  ctx.restore();
  ctx.textAlign = 'left';
}

function paintEndCard(ctx, state) {
  const w = 560;
  const h = 208;
  const x = (W - w) / 2;
  const y = 150;
  ctx.fillStyle = 'rgba(16,10,8,0.45)';
  rr(ctx, x + 5, y + 7, w, h, 16);
  ctx.fill();
  ctx.fillStyle = INK.paper;
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = INK.paperEdge;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.ink;
  ctx.font = `700 46px ${FONT_TITLE}`;
  ctx.fillText('The End', W / 2, y + 68);
  ctx.font = `italic 20px ${FONT_BODY}`;
  ctx.fillStyle = '#5a4632';
  ctx.fillText('The beacon is lit, the bell has rung,', W / 2, y + 112);
  ctx.fillText('and the night ferry sails for the Lantern Fair.', W / 2, y + 140);
  ctx.font = `600 15px ${FONT_UI}`;
  ctx.fillStyle = INK.teal;
  ctx.fillText('WREN AND THE DUSK BELL · THANKS FOR PLAYING', W / 2, y + 172);
  ctx.textAlign = 'left';
}

// ---- the frame -----------------------------------------------------------------

/** Paint one whole frame for `state`. */
export function draw(ctx, state) {
  ctx.clearRect(0, 0, W, H);
  if (state.scene === 'loft') {
    paintLoft(ctx, state);
  } else if (state.scene === 'ending') {
    paintEnding(ctx, state);
  } else {
    paintSky(ctx, state.time);
    paintFarRoofs(ctx);
    paintTower(ctx, state.time, false);
    paintCobbles(ctx);
    paintStall(ctx, state.time);
    paintMina(ctx, state.time);
    paintFountain(ctx);
    paintCat(ctx, state);
    lanternString(ctx, 140, 268, 620, 240, 6, state.time, 0.9);
    lanternString(ctx, 640, 236, 1000, 258, 5, state.time, 4.2);
  }
  if (state.scene !== 'ending') {
    paintWrenShadow(ctx, state);
    paintWren(ctx, state, state.wren.x, state.wren.y, 1);
    paintHotspots(ctx, state);
  }
  paintInventory(ctx, state);
  paintDialogue(ctx, state);
  if (state.screen === 'title') paintTitleCard(ctx, state);
  if (state.screen === 'end') paintEndCard(ctx, state);
  paintVignette(ctx);
}
