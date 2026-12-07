// Wren and the Dusk Bell — the story, the world and every rule of the game.
//
// Gullswick, a harbour town, on the last evening of the Lantern Fair. The
// night ferry cannot sail until the beacon is lit and the Dusk Bell rung.
// Wren, the bell-keeper's grandchild and junior lamplighter, has lost the
// tower key — to a cat. A four-step errand follows:
//
//   1. Mina at the fish stall gives Wren a dried fish and the lamp oil.
//   2. The fish bribes Captain the cat off the brass tower key.
//   3. The key opens the bell-tower door, up to the loft.
//   4. Oil fills the beacon lamp; with the light lit, the bell may ring.
//
// Everything here is data and pure state changes: rendering and input live in
// their own modules, and sound is requested through state.events so this
// file never touches the audio stack.

import { makeRandom } from './random.js';

export const ITEMS = {
  fish: { name: 'Dried fish', caption: "Dried fish — Captain's one weakness." },
  oil: { name: 'Lamp oil', caption: 'A flask of lamp oil, left by Bram this morning.' },
  key: { name: 'Brass key', caption: 'The brass tower key. Warm from one (1) cat.' },
};

/** Hotspots of the harbour square. Boxes are hit areas; walkTo is where Wren stands. */
export const SQUARE_HOTSPOTS = [
  { id: 'stall', name: "Mina's fish stall", box: { x: 120, y: 300, w: 300, h: 190 }, walkTo: { x: 330, y: 560 }, tag: { x: 270, y: 282 } },
  { id: 'fountain', name: 'The old fountain', box: { x: 520, y: 380, w: 180, h: 120 }, walkTo: { x: 610, y: 560 }, tag: { x: 610, y: 362 } },
  { id: 'cat', name: 'Captain the cat', box: { x: 880, y: 470, w: 130, h: 80 }, walkTo: { x: 830, y: 565 }, tag: { x: 945, y: 452 } },
  { id: 'door', name: 'Bell-tower door', box: { x: 1020, y: 300, w: 130, h: 240 }, walkTo: { x: 1085, y: 565 }, tag: { x: 1085, y: 282 } },
  { id: 'key', name: 'Something glinting', box: { x: 905, y: 520, w: 80, h: 40 }, walkTo: { x: 880, y: 565 }, tag: { x: 945, y: 505 }, hidden: true },
];

/** Hotspots of the bell loft, up the tower stairs. */
export const LOFT_HOTSPOTS = [
  { id: 'lamp', name: 'The beacon lamp', box: { x: 120, y: 250, w: 170, h: 200 }, walkTo: { x: 260, y: 560 }, tag: { x: 205, y: 232 } },
  { id: 'chart', name: "Grandmother's tide chart", box: { x: 380, y: 240, w: 150, h: 120 }, walkTo: { x: 450, y: 560 }, tag: { x: 455, y: 222 } },
  { id: 'rope', name: 'The bell rope', box: { x: 800, y: 180, w: 90, h: 330 }, walkTo: { x: 800, y: 565 }, tag: { x: 845, y: 162 } },
  { id: 'window', name: 'The harbour window', box: { x: 980, y: 170, w: 210, h: 200 }, walkTo: { x: 1010, y: 560 }, tag: { x: 1085, y: 152 } },
  { id: 'stairs', name: 'Stairs down', box: { x: 560, y: 430, w: 130, h: 150 }, walkTo: { x: 625, y: 575 }, tag: { x: 625, y: 412 } },
];

export function hotspotsFor(scene) {
  const list = scene === 'loft' ? LOFT_HOTSPOTS : SQUARE_HOTSPOTS;
  return list.filter((h) => !h.hidden || h.id === 'key');
}

/** A fresh world. `seed` drives every decorative random choice. */
export function createWorld(seed) {
  return {
    rng: makeRandom(seed),
    time: 0,
    screen: 'title', // title | play | end
    scene: 'square', // square | loft | ending
    flags: {
      introDone: false,
      metMina: false,
      catFed: false,
      loftIntroDone: false,
      lampLit: false,
      bellRung: false,
    },
    inventory: [],
    selected: null,
    wren: { x: 640, y: 566, face: 1, walkTarget: null, phase: 0, moving: false },
    pending: null, // hotspot id to trigger when Wren arrives
    dialogue: [], // queue of { who, text }
    line: null, // line on screen now: { who, text, shown }
    hover: null, // hotspot id under the pointer
    showTags: false, // draw hotspot name tags (hover, or staged shots)
    message: '', // small caption over the inventory strip
    events: [], // sound cues for the shell: 'blip' | 'pickup' | 'meow' | 'bell' | 'splash'
    stats: { startedAt: null, finishedAt: null },
  };
}

/** Queue a line of dialogue; the shell types it out and waits for a click. */
export function say(state, who, text) {
  state.dialogue.push({ who, text });
}

/** Give Wren an item (once), with the pickup cue. */
function give(state, item) {
  if (!state.inventory.includes(item)) {
    state.inventory.push(item);
    state.events.push('pickup');
  }
}

/** Run the interaction for a hotspot, honouring the selected inventory item. */
export function interact(state, id) {
  const f = state.flags;
  const sel = state.selected;
  const use = (item) => sel === item;
  const clearSel = () => { state.selected = null; };

  if (state.scene === 'square') {
    if (id === 'stall') {
      if (!f.metMina) {
        f.metMina = true;
        say(state, 'Mina', "Evening, Wren. You look like a bell that hasn't rung.");
        say(state, 'Wren', "The tower key, Mina — have you seen it? No key, no beacon, no bell.");
        say(state, 'Mina', "Seen it? Captain's sitting on it. Warm as a fresh loaf, down by the tower door.");
        say(state, 'Wren', 'And he\'ll move for...?');
        say(state, 'Mina', "For my dried fish, love. Take one. And take Bram's lamp oil too — the beacon's dry, he said so this morning.");
        give(state, 'fish');
        give(state, 'oil');
        say(state, 'Wren', "You're a lifesaver, Mina.");
        say(state, 'Mina', "I'm a fish-seller. But I'll allow it.");
      } else {
        say(state, 'Mina', 'Fish for the cat, oil for the lamp, key for the door. Even you can\'t lose that list, Wren.');
      }
      return;
    }
    if (id === 'fountain') {
      if (state.rng() < 0.5) say(state, 'Wren', "The fountain's been dry since summer. The pigeons have filed a formal complaint.");
      else say(state, 'Wren', 'Still dry. The pigeons are unionising.');
      return;
    }
    if (id === 'cat') {
      if (f.catFed) {
        say(state, 'Captain', 'Mrrp. *cronch cronch*');
        say(state, 'Wren', 'Worth every scale, your lordship.');
      } else if (use('fish')) {
        clearSel();
        f.catFed = true;
        state.inventory = state.inventory.filter((i) => i !== 'fish');
        state.events.push('meow');
        say(state, 'Wren', 'One dried fish, as tribute.');
        say(state, 'Captain', 'Mrrp! *cronch cronch cronch*');
        say(state, 'Wren', 'And underneath one smug cat... the brass tower key, glinting.');
      } else if (sel) {
        say(state, 'Wren', 'Captain regards the offering with deep suspicion. A cat has standards.');
      } else {
        say(state, 'Wren', "Captain. That's the tower key under your paw.");
        say(state, 'Captain', 'Mrrrrow.');
        say(state, 'Wren', 'Diplomatically put. I\'ll find a bribe. Something fishy, perhaps.');
      }
      return;
    }
    if (id === 'key') {
      if (f.catFed && !state.inventory.includes('key')) {
        give(state, 'key');
        say(state, 'Wren', 'The brass tower key! Warm, slightly furry, but mine.');
      }
      return;
    }
    if (id === 'door') {
      if (use('key')) {
        clearSel();
        state.events.push('blip');
        say(state, 'Wren', 'The key turns like it missed the place. Up we go.');
        state.pendingScene = 'loft';
      } else if (sel) {
        say(state, 'Wren', 'That does nothing for a locked door. The key, though — the key would.');
      } else if (state.inventory.includes('key')) {
        say(state, 'Wren', 'Locked tight. Select the brass key, then click the door.');
      } else {
        say(state, 'Wren', 'Locked. And the key is otherwise engaged. By a cat.');
      }
      return;
    }
  }

  if (state.scene === 'loft') {
    if (id === 'lamp') {
      if (f.lampLit) {
        say(state, 'Wren', 'The beacon burns bright and steady. Bram could steer by it blindfold. Almost.');
      } else if (use('oil')) {
        clearSel();
        f.lampLit = true;
        state.events.push('pickup');
        say(state, 'Wren', 'Oil in... wick trimmed... and — there! She catches!');
        say(state, 'Bram', "That's the light, lamplighter! I can see the channel! Now ring her, Wren!");
      } else if (sel) {
        say(state, 'Wren', 'Not that. The lamp wants oil, plain and simple.');
      } else {
        say(state, 'Wren', "The beacon lamp. Dry as a bone — it'll never catch without oil.");
      }
      return;
    }
    if (id === 'rope') {
      if (!f.lampLit) {
        say(state, 'Wren', 'If I ring now, Bram sails blind. Light first, then noise — that\'s the rule.');
      } else if (!f.bellRung) {
        f.bellRung = true;
        state.events.push('bell');
        say(state, 'Wren', 'For the ferry, for the fair — for everyone waiting on the dock. Heave!');
        state.pendingScene = 'ending';
      }
      return;
    }
    if (id === 'chart') {
      say(state, 'Wren', "Grandmother's tide chart. 'The sea keeps her appointments. So must you.'");
      return;
    }
    if (id === 'window') {
      say(state, 'Wren', "The whole harbour, holding its breath. Mina's lanterns, Bram's ferry... all waiting on one small bell.");
      return;
    }
    if (id === 'stairs') {
      state.pendingScene = 'square';
      return;
    }
  }
}

/** Scene-entry lines, played once each. */
export function enterScene(state, scene) {
  state.scene = scene;
  state.selected = null;
  state.hover = null;
  if (scene === 'square') {
    state.wren.x = 1085;
    state.wren.face = -1;
    if (!state.flags.introDone) {
      state.flags.introDone = true;
      say(state, 'Wren', "Dusk already. If the bell doesn't ring by moonrise, the night ferry stays tied up — and half of Gullswick misses the Lantern Fair.");
      say(state, 'Bram', 'Wren! That you, lamplighter? The tide won\'t wait, and neither will my passengers!');
    }
  }
  if (scene === 'loft') {
    state.wren.x = 625;
    state.wren.face = 1;
    if (!state.flags.loftIntroDone) {
      state.flags.loftIntroDone = true;
      say(state, 'Wren', 'The old loft. Dust, rope, and one very patient bell.');
      say(state, 'Wren', 'First the beacon, then the bell. Light before noise.');
    }
  }
  if (scene === 'ending') {
    state.stats.finishedAt = state.time;
    say(state, 'Bram', 'Away we go! Gullswick — your lamplighter did it again!');
  }
}
