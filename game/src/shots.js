// Deadlight Station — canned states for the screenshots.
// One job: define exactly what each of the four screenshots shows, as a
// deterministic game state. The autopilot applies one of these when the page
// opens with ?shot=<name>; the clock is frozen, so the frame is identical
// every time it is taken.

import { createState, note, restoreSystem, say } from './state.js';
import { miraSay } from './dialogue.js';

// A mid-game Engineering Bay: power back on, pipe still venting, Rook
// standing at the leak with a full kit. The busiest frame — the cover.
function coverState() {
  const state = createState();
  state.screen = 'play';
  state.room = 'engineering';
  state.shotTime = 12.4;
  restoreSystem(state, 'power');
  state.breaker.fuseInserted = true;
  state.flags.lockerOpened = true;
  state.flags.deskSearched = true;
  state.flags.wrenchTaken = true;
  state.flags.tapeTaken = true;
  state.flags.metMira = true;
  state.inventory = ['wrench', 'tape', 'chip'];
  state.oxygen = 78;
  state.elapsed = 96;
  state.clicks = 14;
  state.player.x = 700;
  state.player.tx = 700;
  state.player.facing = 1;
  note(state, 'Power restored: fuse seated, breaker flipped.');
  say(state, 'MIRA', 'Pipe is still venting — tape it, then torque the valve with the wrench. Air first, Rook.');
  return state;
}

// The Comms Array: power and oxygen back, chip in, dish turning toward 147.
function commsState() {
  const state = createState();
  state.screen = 'play';
  state.room = 'comms';
  state.shotTime = 7.9;
  restoreSystem(state, 'power');
  restoreSystem(state, 'oxygen');
  state.breaker.fuseInserted = true;
  state.pipe.taped = true;
  state.dish.chipInserted = true;
  state.dish.bearing = 132;
  state.flags.lockerOpened = true;
  state.flags.deskSearched = true;
  state.flags.wrenchTaken = true;
  state.flags.tapeTaken = true;
  state.flags.metMira = true;
  state.inventory = ['wrench', 'tape'];
  state.oxygen = 91;
  state.elapsed = 168;
  state.clicks = 26;
  state.player.x = 640;
  state.player.tx = 640;
  state.player.facing = 1;
  note(state, 'Power restored: fuse seated, breaker flipped.');
  note(state, 'Oxygen restored: pipe taped, valve torqued shut.');
  say(state, 'MIRA', 'Signal climbing — 78% at bearing 132°. A little more. The captain wrote 147.');
  return state;
}

// The win screen: all three systems green, stats filled in.
function winState() {
  const state = createState();
  state.screen = 'win';
  state.room = 'comms';
  state.shotTime = 3.1;
  restoreSystem(state, 'power');
  restoreSystem(state, 'oxygen');
  restoreSystem(state, 'comms');
  state.breaker.fuseInserted = true;
  state.pipe.taped = true;
  state.dish.chipInserted = true;
  state.dish.bearing = 147;
  state.oxygen = 96;
  state.elapsed = 214;
  state.clicks = 47;
  state.player.x = 640;
  state.player.tx = 640;
  note(state, 'Power restored: fuse seated, breaker flipped.');
  note(state, 'Oxygen restored: pipe taped, valve torqued shut.');
  note(state, 'Comms restored: dish locked on relay K-7 at bearing 147.');
  miraSay(state, 'win');
  return state;
}

// The lose screen: oxygen gone, station dark.
function loseState() {
  const state = createState();
  state.screen = 'lose';
  state.room = 'engineering';
  state.shotTime = 5.5;
  state.oxygen = 0;
  state.elapsed = 232;
  state.clicks = 31;
  miraSay(state, 'lose');
  return state;
}

export const SHOTS = {
  title: () => {
    const state = createState();
    state.screen = 'title';
    state.shotTime = 2.2;
    return state;
  },
  cover: coverState,
  comms: commsState,
  win: winState,
  lose: loseState,
};

export function shotNames() {
  return Object.keys(SHOTS);
}
