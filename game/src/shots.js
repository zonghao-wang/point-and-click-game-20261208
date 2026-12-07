// Wren and the Dusk Bell — the staged scenes behind ?shot=<name>&seed=<n>.
//
// Each stage sets the world to one true moment of the story — flags,
// inventory, positions and the line of dialogue on screen — exactly as real
// play could reach it, then the shell freezes the clock and the browser
// captures the frame. Nothing here draws anything of its own: the pictures
// are the game's own renderer, caught mid-life.
//
//   cover — the square at dusk: Mina's counsel, two objects in the strip,
//           and the stall, the cat and the tower door all tagged as hotspots.
//   cat   — the bribe accepted: Captain at his fish, the key in Wren's pocket.
//   loft  — the beacon lit: Bram's voice from the dock below, the bell waiting.
//   end   — the ferry under way and the end card up.

import { enterScene, say } from './state.js';

function setLine(state, who, text) {
  state.dialogue.length = 0;
  state.line = { who, text, shown: text.length };
}

export function stageShot(name, state) {
  state.screen = 'play';
  if (name === 'cat') {
    enterScene(state, 'square');
    state.flags.metMina = true;
    state.flags.catFed = true;
    state.inventory = ['oil', 'key'];
    state.wren.x = 806;
    state.wren.y = 548;
    state.wren.face = 1;
    setLine(state, 'Wren', 'The brass tower key! Warm, slightly furry, but mine.');
    return;
  }
  if (name === 'loft') {
    enterScene(state, 'loft');
    state.flags.metMina = true;
    state.flags.catFed = true;
    state.flags.lampLit = true;
    state.inventory = ['key', 'oil'];
    state.wren.x = 430;
    state.wren.y = 548;
    state.wren.face = -1;
    setLine(state, 'Bram', "That's the light, lamplighter! I can see the channel! Now ring her, Wren!");
    return;
  }
  if (name === 'end') {
    enterScene(state, 'ending');
    state.flags.metMina = true;
    state.flags.catFed = true;
    state.flags.lampLit = true;
    state.flags.bellRung = true;
    state.inventory = ['key', 'oil'];
    state.dialogue.length = 0;
    state.line = null;
    state.screen = 'end';
    return;
  }
  // cover, and the default for any other name
  enterScene(state, 'square');
  state.flags.metMina = true;
  state.inventory = ['fish', 'oil'];
  state.wren.x = 618;
  state.wren.y = 548;
  state.wren.face = -1;
  state.showTags = true;
  setLine(state, 'Mina', 'Fish for the cat, oil for the lamp, key for the door. Even you can\'t lose that list, Wren.');
}
