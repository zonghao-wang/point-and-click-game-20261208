// Wren and the Dusk Bell — every shared constant in one place.
// The stage is a fixed 1280x720 logical canvas; the renderer scales it to the
// window, so nothing in the game logic depends on the real screen size.

export const STAGE = { width: 1280, height: 720 };

/** Fixed simulation step (seconds): the world advances in 60ths of a second. */
export const STEP = 1 / 60;

/** The dusk palette: deep indigo sky melting into ember orange at the horizon. */
export const INK = {
  skyTop: '#1c2340',
  skyMid: '#4a3566',
  skyLow: '#b3543f',
  horizon: '#e8875a',
  moon: '#f6e7c8',
  star: '#ffeecf',
  roofFar: '#2c2a4a',
  roofNear: '#232038',
  towerStone: '#3a3358',
  towerShade: '#2b2547',
  timber: '#4a3226',
  timberDark: '#33231a',
  plaster: '#8a6a52',
  cobble: '#4c4258',
  cobbleLight: '#6b5a72',
  water: '#1d2b4d',
  waterGlint: '#e8a56b',
  lantern: '#ffb347',
  lanternCore: '#ffe6b0',
  beacon: '#ffd97a',
  brass: '#c9973f',
  brassLight: '#f0c96a',
  bronze: '#a8742c',
  paper: '#f3e5c8',
  paperEdge: '#d9c193',
  ribbon: '#8e3b46',
  teal: '#2e7f86',
  tealDark: '#1f5a60',
  cream: '#f7ead2',
  catOrange: '#e08a3c',
  catCream: '#f6ddba',
  ink: '#2a2135',
};

/** Font stacks: a rounded display face for titles, a readable face for dialogue. */
export const FONT_TITLE = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_BODY = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Segoe UI", system-ui, -apple-system, sans-serif';

/** The strip along the bottom that holds the inventory. */
export const STRIP = { height: 84, slot: 64, gap: 14, pad: 18 };

/** The dialogue parchment that floats above the inventory strip. */
export const DIALOG = { height: 104, margin: 26 };

/** Wren's walking speed, logical pixels per second. */
export const WALK_SPEED = 300;
