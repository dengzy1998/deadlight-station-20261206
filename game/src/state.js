// Deadlight Station — game state.
// One job: the shape of a run, plus the small pure helpers that read and
// change it. No DOM, no canvas here, so node can import this file and
// play the whole game headlessly (see tests/logic-test.mjs).

import {
  DISH_START_BEARING,
  FLOOR_Y,
  O2_START,
} from './config.js';

export function createState() {
  return {
    screen: 'title', // 'title' | 'play' | 'win' | 'lose'
    room: 'command',
    systems: { power: false, oxygen: false, comms: false },
    oxygen: O2_START,
    elapsed: 0, // seconds of play (title screen excluded)
    clicks: 0,
    inventory: [], // item ids, in pickup order
    selectedItem: null, // item id, or null
    flags: {}, // story memory: lockerOpened, deskSearched, conduitPoked, ...
    player: {
      x: 640, y: FLOOR_Y,
      tx: 640, ty: FLOOR_Y, // walk target
      walking: false, facing: 1, bob: 0,
    },
    pendingAction: null, // { kind: 'hotspot'|'use', hotspotId, itemId } run on arrival
    dialogue: { speaker: 'MIRA', text: '', history: [] },
    dish: { bearing: DISH_START_BEARING, chipInserted: false },
    breaker: { fuseInserted: false },
    pipe: { taped: false },
    log: [], // event lines shown on the win screen
    shotTime: null, // fixed clock for screenshot mode (null = live clock)
    muted: false,
  };
}

export function hasItem(state, id) {
  return state.inventory.includes(id);
}

export function addItem(state, id) {
  if (!hasItem(state, id)) state.inventory.push(id);
  return state;
}

// The tape roll is never consumed: you use some tape, you keep the roll.
export function removeItem(state, id) {
  state.inventory = state.inventory.filter((x) => x !== id);
  if (state.selectedItem === id) state.selectedItem = null;
  return state;
}

export function setFlag(state, key, value = true) {
  state.flags[key] = value;
  return state;
}

export function flag(state, key) {
  return !!state.flags[key];
}

// Put a line in MIRA's dialogue bar and remember it (last 3 lines kept).
export function say(state, speaker, text) {
  state.dialogue.speaker = speaker;
  state.dialogue.text = text;
  state.dialogue.history.push({ speaker, text });
  if (state.dialogue.history.length > 3) state.dialogue.history.shift();
  return state;
}

export function note(state, line) {
  state.log.push(line);
  return state;
}

// Mark a system restored. Returns true only the first time it flips.
export function restoreSystem(state, id) {
  if (state.systems[id]) return false;
  state.systems[id] = true;
  return true;
}

export function restoredCount(state) {
  return Object.values(state.systems).filter(Boolean).length;
}

export function allSystemsRestored(state) {
  return restoredCount(state) === 3;
}

// Send the engineer walking to a point; `onArrive` runs when he gets there.
export function walkTo(state, x, y, onArrive) {
  state.player.tx = x;
  state.player.ty = y;
  state.player.walking = true;
  state.player.facing = x >= state.player.x ? 1 : -1;
  state.pendingAction = onArrive;
  return state;
}

export function stopWalking(state) {
  state.player.walking = false;
  state.player.x = state.player.tx;
  state.player.y = state.player.ty;
  return state;
}
