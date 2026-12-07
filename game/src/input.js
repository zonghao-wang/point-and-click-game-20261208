// Wren and the Dusk Bell — hit-testing: which hotspot, which inventory slot
// sits under a logical point. Kept apart from the shell so the geometry the
// renderer paints and the geometry the pointer tests can be checked against
// each other in one reading.

import { STAGE, STRIP } from './config.js';
import { hotspotsFor } from './state.js';

const FLOOR = STAGE.height - STRIP.height;

/** The hotspot whose box holds (x, y) in the current scene, or null. */
export function hotspotAt(state, x, y) {
  if (y >= FLOOR) return null;
  const list = hotspotsFor(state.scene);
  // later entries win: the glinting key sits inside the cat's wider box
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i];
    if (h.id === 'key' && !(state.flags.catFed && !state.inventory.includes('key'))) continue;
    const b = h.box;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return h;
  }
  return null;
}

/** The inventory item whose slot holds (x, y), or null. */
export function itemAt(state, x, y) {
  const slotY = FLOOR + 26;
  if (y < slotY || y > slotY + 50) return null;
  let sx = STRIP.pad;
  for (const id of state.inventory) {
    if (x >= sx && x <= sx + STRIP.slot) return id;
    sx += STRIP.slot + STRIP.gap;
  }
  return null;
}

/** Is (x, y) on the walkable boards of the current scene? */
export function walkable(state, x, y) {
  const band = state.scene === 'loft' ? { min: 520, max: 606 } : { min: 520, max: 606 };
  return x >= 36 && x <= STAGE.width - 36 && y >= band.min && y <= band.max;
}

/** Clamp a ground click into the walk band, so Wren never strolls into the sky. */
export function clampWalk(state, x, y) {
  const band = { min: 528, max: 600 };
  return {
    x: Math.min(Math.max(x, 40), STAGE.width - 40),
    y: Math.min(Math.max(y, band.min), band.max),
  };
}
