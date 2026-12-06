// Deadlight Station — the world: rooms, hotspots, items, puzzle chains.
// One job: what exists in each room, where it is, and what happens when the
// player clicks it or uses an item on it. The puzzles are solved from the
// story, not by combining everything with everything:
//   POWER  — spare fuse (Command locker) -> breaker (Engineering)
//   OXYGEN — sealant tape (tool cabinet) + wrench (Command rack) -> pipe valve
//   COMMS  — needs POWER; nav chip (captain's desk) -> console; dish to 147 deg
//            (the bearing the captain's note names)

import {
  DISH_LOCK_TOLERANCE,
  DISH_MAX_BEARING,
  DISH_MIN_BEARING,
  DISH_TARGET_BEARING,
} from './config.js';
import { miraSay, rookSay } from './dialogue.js';
import {
  addItem,
  flag,
  hasItem,
  note,
  restoreSystem,
  say,
  setFlag,
} from './state.js';

export const ITEMS = {
  fuse: {
    id: 'fuse',
    name: 'Spare Fuse',
    desc: 'A 40-amp station fuse. Fits the Engineering breaker.',
  },
  wrench: {
    id: 'wrench',
    name: 'Torque Wrench',
    desc: 'Heavy, honest. Fits every valve on Deadlight.',
  },
  tape: {
    id: 'tape',
    name: 'Sealant Tape',
    desc: 'Pressure-rated patch tape. Sticks to anything, even a hissing pipe.',
  },
  chip: {
    id: 'chip',
    name: 'Nav Data Chip',
    desc: "The captain's nav chip. The comms console needs it to find relay K-7.",
  },
};

// A hotspot: { id, label, hint, cx, cy, rx, ry, stand:{x,y}, door?, room? }
// cx/cy/rx/ry is the clickable ellipse in scene coordinates; stand is where
// Rook walks to before the action runs.
export const ROOMS = {
  command: {
    id: 'command',
    name: 'COMMAND DECK',
    blurb: 'The viewport shows a planet that does not care. The deck is dark.',
    hotspots: [
      { id: 'locker', label: 'Storage Locker', hint: 'Something rattles inside.', cx: 1080, cy: 330, rx: 72, ry: 112, stand: { x: 1010, y: 540 } },
      { id: 'desk', label: "Captain's Desk", hint: 'A note, a chip, a cold coffee.', cx: 215, cy: 385, rx: 115, ry: 72, stand: { x: 300, y: 540 } },
      { id: 'mira', label: 'MIRA Terminal', hint: 'The station AI. She remembers everything.', cx: 640, cy: 300, rx: 92, ry: 100, stand: { x: 640, y: 545 } },
      { id: 'rack', label: 'Tool Rack', hint: 'Hooks, grease, one good wrench.', cx: 905, cy: 205, rx: 62, ry: 52, stand: { x: 905, y: 540 } },
      { id: 'door-eng', label: 'To Engineering', hint: 'Down the spine corridor.', cx: 82, cy: 425, rx: 52, ry: 92, stand: { x: 130, y: 545 }, door: 'engineering' },
      { id: 'door-comms', label: 'To Comms Array', hint: 'Up the spine corridor.', cx: 1198, cy: 425, rx: 52, ry: 92, stand: { x: 1150, y: 545 }, door: 'comms' },
    ],
  },
  engineering: {
    id: 'engineering',
    name: 'ENGINEERING BAY',
    blurb: 'Pipes sweat. Somewhere, a valve hisses the air away.',
    hotspots: [
      { id: 'breaker', label: 'Breaker Panel', hint: 'Dead. A fuse-shaped hole.', cx: 300, cy: 300, rx: 82, ry: 112, stand: { x: 380, y: 545 } },
      { id: 'pipe', label: 'Leaking Pipe', hint: 'White vapour. That is your air.', cx: 760, cy: 330, rx: 92, ry: 92, stand: { x: 700, y: 545 } },
      { id: 'cabinet', label: 'Tool Cabinet', hint: 'Labelled, tidy, mostly empty.', cx: 1080, cy: 340, rx: 72, ry: 102, stand: { x: 1010, y: 545 } },
      { id: 'conduit', label: 'Sparking Conduit', hint: 'Live wires. Probably best left alone.', cx: 560, cy: 240, rx: 72, ry: 60, stand: { x: 560, y: 545 } },
      { id: 'door-cmd', label: 'To Command Deck', hint: 'Back up the spine corridor.', cx: 82, cy: 425, rx: 52, ry: 92, stand: { x: 130, y: 545 }, door: 'command' },
    ],
  },
  comms: {
    id: 'comms',
    name: 'COMMS ARRAY',
    blurb: 'The dish hangs frozen. The stars say nothing back. Yet.',
    hotspots: [
      { id: 'console', label: 'Dish Console', hint: 'Bearing dial, signal meter, one red button.', cx: 640, cy: 360, rx: 165, ry: 92, stand: { x: 640, y: 545 } },
      { id: 'siglog', label: 'Signal Log', hint: 'Three entries. The last one names you.', cx: 240, cy: 300, rx: 82, ry: 82, stand: { x: 320, y: 545 } },
      { id: 'antenna', label: 'Antenna Window', hint: 'The dish, the dark, and relay K-7.', cx: 1060, cy: 260, rx: 92, ry: 112, stand: { x: 1000, y: 545 } },
      { id: 'door-cmd', label: 'To Command Deck', hint: 'Back down the spine corridor.', cx: 82, cy: 425, rx: 52, ry: 92, stand: { x: 130, y: 545 }, door: 'command' },
    ],
  },
};

export function roomOf(state) {
  return ROOMS[state.room];
}

export function hotspotById(state, id) {
  return roomOf(state).hotspots.find((h) => h.id === id) || null;
}

// Point-in-ellipse test for hotspot clicks.
export function hotspotAt(state, x, y) {
  for (const h of roomOf(state).hotspots) {
    const dx = (x - h.cx) / h.rx;
    const dy = (y - h.cy) / h.ry;
    if (dx * dx + dy * dy <= 1) return h;
  }
  return null;
}

// ---- actions: what happens when Rook arrives at a hotspot -------------

function actLocker(state) {
  if (flag(state, 'lockerOpened')) return miraSay(state, 'lockerEmpty');
  setFlag(state, 'lockerOpened');
  addItem(state, 'fuse');
  note(state, 'Found a spare fuse in the Command locker.');
  rookSay(state, 'A spare fuse. Forty amp. The breaker in Engineering is missing exactly this.');
  return state;
}

function actDesk(state) {
  if (flag(state, 'deskSearched')) return miraSay(state, 'deskEmpty');
  setFlag(state, 'deskSearched');
  addItem(state, 'chip');
  note(state, "Took the captain's nav chip. His note: relay K-7, bearing 147.");
  rookSay(state, "The captain's nav chip — and his note: 'Relay K-7, bearing 147. The dish is the way home.'");
  return state;
}

function actRack(state) {
  if (flag(state, 'wrenchTaken')) return miraSay(state, 'wrenchGone');
  setFlag(state, 'wrenchTaken');
  addItem(state, 'wrench');
  note(state, 'Took the torque wrench from the Command tool rack.');
  rookSay(state, 'Torque wrench. Heavy, honest. Fits every valve on this station.');
  return state;
}

function actMira(state) {
  const first = !flag(state, 'metMira');
  setFlag(state, 'metMira');
  if (first) return miraSay(state, 'greet');
  if (flag(state, 'conduitPoked') && !flag(state, 'miraNotedConduit')) {
    setFlag(state, 'miraNotedConduit');
    return miraSay(state, 'conduit');
  }
  return miraSay(state, 'hint');
}

function actCabinet(state) {
  if (flag(state, 'tapeTaken')) return miraSay(state, 'tapeGone');
  setFlag(state, 'tapeTaken');
  addItem(state, 'tape');
  note(state, 'Took the sealant tape from the Engineering tool cabinet.');
  rookSay(state, 'Sealant tape. Pressure-rated. This will hold a split pipe — mostly.');
  return state;
}

function actBreaker(state) {
  if (state.systems.power) {
    return rookSay(state, 'Breaker humming, lights on, grid stable. The station breathes again.');
  }
  if (!state.breaker.fuseInserted) {
    if (hasItem(state, 'fuse')) return useFuseOnBreaker(state);
    return miraSay(state, 'triedBreakerNoFuse');
  }
  // Fuse is in — flip the switch.
  restoreSystem(state, 'power');
  note(state, 'Power restored: fuse seated, breaker flipped.');
  return miraSay(state, 'powerFixed');
}

function actPipe(state) {
  if (state.systems.oxygen) return miraSay(state, 'pipeSealed');
  if (!state.pipe.taped) {
    if (hasItem(state, 'tape')) return useTapeOnPipe(state);
    return miraSay(state, 'triedPipeNoTape');
  }
  if (hasItem(state, 'wrench')) return useWrenchOnPipe(state);
  return miraSay(state, 'triedPipeTapedNoWrench');
}

function actConduit(state) {
  if (state.systems.power) return miraSay(state, 'conduitCalm');
  if (flag(state, 'conduitPoked')) {
    setFlag(state, 'conduitPokedTwice');
    return miraSay(state, 'conduit');
  }
  setFlag(state, 'conduitPoked');
  return miraSay(state, 'conduit');
}

function actConsole(state) {
  if (!state.systems.power) {
    setFlag(state, 'triedCommsNoPower');
    return miraSay(state, 'triedCommsNoPower');
  }
  if (!state.dish.chipInserted) {
    if (hasItem(state, 'chip')) return useChipOnConsole(state);
    return say(state, 'MIRA', "The console wants its nav chip — the one from the captain's desk. Without it I can't find relay K-7.");
  }
  return say(state, 'MIRA', 'Dish at bearing ' + state.dish.bearing + '°. Click the dial to turn it. The captain wrote 147 — hold it there and the signal locks.');
}

function actSiglog(state) {
  setFlag(state, 'logRead');
  return miraSay(state, 'logRead');
}

function actAntenna(state) {
  return miraSay(state, state.systems.comms ? 'antennaAfter' : 'antennaBefore');
}

// ---- item use: the same chains, driven by an inventory item -----------

function useFuseOnBreaker(state) {
  state.breaker.fuseInserted = true;
  // The fuse is spent: it stays in the breaker, not in the kit.
  state.inventory = state.inventory.filter((x) => x !== 'fuse');
  if (state.selectedItem === 'fuse') state.selectedItem = null;
  note(state, 'Fuse seated in the breaker.');
  return miraSay(state, 'fuseSeated');
}

function useTapeOnPipe(state) {
  state.pipe.taped = true;
  note(state, 'Pipe taped. It still weeps — needs the wrench on the valve.');
  return miraSay(state, 'pipeTaped');
}

function useWrenchOnPipe(state) {
  restoreSystem(state, 'oxygen');
  note(state, 'Oxygen restored: pipe taped, valve torqued shut.');
  return miraSay(state, 'oxygenFixed');
}

function useChipOnConsole(state) {
  state.dish.chipInserted = true;
  state.inventory = state.inventory.filter((x) => x !== 'chip');
  if (state.selectedItem === 'chip') state.selectedItem = null;
  note(state, "Nav chip inserted. Console knows relay K-7: bearing 147.");
  return miraSay(state, 'chipInserted');
}

// Use a selected inventory item on a hotspot. Returns the (mutated) state.
export function useItemOn(state, itemId, hotspotId) {
  const pair = itemId + '>' + hotspotId;
  switch (pair) {
    case 'fuse>breaker':
      if (state.systems.power) return rookSay(state, 'The breaker is already live. Leave the fuse where it is.');
      if (state.breaker.fuseInserted) return rookSay(state, 'The fuse is already seated. Flip the switch.');
      return useFuseOnBreaker(state);
    case 'tape>pipe':
      if (state.systems.oxygen) return rookSay(state, 'The pipe is sealed. Save the tape.');
      if (state.pipe.taped) return rookSay(state, 'Already taped. The valve still needs the wrench.');
      return useTapeOnPipe(state);
    case 'wrench>pipe':
      if (state.systems.oxygen) return rookSay(state, 'Sealed tight. The wrench did its job.');
      if (!state.pipe.taped) return miraSay(state, 'triedPipeNoTape');
      return useWrenchOnPipe(state);
    case 'chip>console':
      if (!state.systems.power) return miraSay(state, 'triedCommsNoPower');
      if (state.dish.chipInserted) return rookSay(state, 'The chip is already in. Turn the dial.');
      return useChipOnConsole(state);
    case 'wrench>breaker':
      return say(state, 'MIRA', 'The wrench will not help the breaker. It wants a fuse, Rook.');
    case 'fuse>console':
      return say(state, 'MIRA', 'The console eats nav chips, not fuses.');
    case 'tape>console':
    case 'tape>breaker':
      return say(state, 'MIRA', 'Tape fixes pipes, not that.');
    case 'chip>breaker':
    case 'chip>pipe':
      return say(state, 'MIRA', 'The nav chip belongs in the comms console, nowhere else.');
    default:
      return miraSay(state, 'wrongTool');
  }
}

// Aim the dish: click position on the console dial sets the bearing.
// Returns true when the signal locks (comms restored).
export function aimDish(state, bearing) {
  const clamped = Math.max(DISH_MIN_BEARING, Math.min(DISH_MAX_BEARING, Math.round(bearing)));
  state.dish.bearing = clamped;
  const off = Math.abs(clamped - DISH_TARGET_BEARING);
  if (off <= DISH_LOCK_TOLERANCE) {
    restoreSystem(state, 'comms');
    note(state, 'Comms restored: dish locked on relay K-7 at bearing 147.');
    miraSay(state, 'dishLocked');
    return true;
  }
  const strength = Math.max(4, Math.round(100 - (off / 90) * 100));
  if (strength >= 70) miraSay(state, 'dishClose');
  else miraSay(state, 'dishWeak');
  say(state, 'MIRA', 'Signal ' + strength + '% at bearing ' + clamped + '°. ' +
    (strength >= 70 ? 'Close — a little more. The captain wrote 147.' : 'Weak. The dish is pointing at cold rock. The captain wrote 147.'));
  return false;
}

// Signal strength at the current bearing (0–100), for the meter.
export function signalStrength(state) {
  const off = Math.abs(state.dish.bearing - DISH_TARGET_BEARING);
  return Math.max(4, Math.round(100 - (off / 90) * 100));
}

// Run a hotspot's action when Rook arrives. Doors change rooms.
export function actOnHotspot(state, hotspotId) {
  const h = hotspotById(state, hotspotId);
  if (!h) return state;
  if (h.door) {
    state.room = h.door;
    state.player.x = h.door === 'command' ? 1150 : 130;
    state.player.tx = state.player.x;
    state.player.y = 552;
    state.player.ty = 552;
    state.pendingAction = null;
    say(state, 'MIRA', ROOMS[h.door].blurb);
    return state;
  }
  switch (hotspotId) {
    case 'locker': return actLocker(state);
    case 'desk': return actDesk(state);
    case 'rack': return actRack(state);
    case 'mira': return actMira(state);
    case 'cabinet': return actCabinet(state);
    case 'breaker': return actBreaker(state);
    case 'pipe': return actPipe(state);
    case 'conduit': return actConduit(state);
    case 'console': return actConsole(state);
    case 'siglog': return actSiglog(state);
    case 'antenna': return actAntenna(state);
    default: return miraSay(state, 'nothingHere');
  }
}
