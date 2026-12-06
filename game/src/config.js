// Deadlight Station — shared constants: canvas size, palette, tuning.
// One job: every number the rest of the game agrees on lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Layout bands (y coordinates on the 1280x720 stage).
export const HUD_H = 56; // top status bar
export const SCENE_TOP = 56; // painted scene starts here
export const SCENE_BOTTOM = 588; // scene ends, dialogue bar begins
export const DIALOGUE_H = 68; // MIRA dialogue bar
export const INVENTORY_H = 64; // inventory strip at the very bottom
export const FLOOR_Y = 552; // characters walk along this line

// Movement and pacing.
export const WALK_SPEED = 300; // px per second
export const CLICK_COOLDOWN_MS = 120; // ignore double-fire clicks faster than this

// Oxygen: the leaking pipe vents air until it is sealed.
export const O2_START = 100;
export const O2_DRAIN_PER_SEC = 0.45; // ~3.7 minutes of air from full
export const O2_RECOVER_PER_SEC = 0.9; // air creeps back once the pipe is sealed
export const O2_ALARM_BELOW = 30; // HUD gauge turns red, alarm blip

// The comms puzzle: the captain's note names relay K-7's bearing.
export const DISH_MIN_BEARING = 90;
export const DISH_MAX_BEARING = 180;
export const DISH_TARGET_BEARING = 147;
export const DISH_LOCK_TOLERANCE = 3; // degrees either side of 147 locks the signal
export const DISH_START_BEARING = 90;

// Deterministic art: one seed per room, so every render of a room matches.
export const ROOM_SEEDS = { command: 101, engineering: 202, comms: 303 };

export const ROOM_ORDER = ['command', 'engineering', 'comms'];
export const ROOM_NAMES = {
  command: 'COMMAND DECK',
  engineering: 'ENGINEERING BAY',
  comms: 'COMMS ARRAY',
};

export const SYSTEMS = [
  { id: 'power', label: 'POWER' },
  { id: 'oxygen', label: 'OXYGEN' },
  { id: 'comms', label: 'COMMS' },
];

// Palette: deep station navy, cyan MIRA light, amber warnings, orange suit.
export const PALETTE = {
  space: '#070d16',
  wallTop: '#1b2f42',
  wallBottom: '#0e1c2b',
  floor: '#16283a',
  floorLine: '#233d55',
  panel: '#22394f',
  panelEdge: '#3a5a76',
  panelDark: '#12222f',
  screenGlow: '#39d5e8',
  screenDim: '#1d7f92',
  amber: '#ffb454',
  amberDim: '#8a6428',
  danger: '#ff5a5a',
  dangerDim: '#7a2b2b',
  suit: '#ff8c42',
  suitDark: '#c85f1e',
  suitLight: '#ffc08a',
  visor: '#7fe7f5',
  metal: '#9fb4c4',
  metalDark: '#5d7488',
  text: '#dcebf5',
  textDim: '#8fa9bd',
  hudBg: '#0a1520',
  hudEdge: '#22405c',
  dialogueBg: '#0d1d2c',
  inventoryBg: '#0a141f',
  slotBg: '#132434',
  slotEdge: '#2c4a66',
  selectedEdge: '#39d5e8',
  titleA: '#eaf7ff',
  titleB: '#39d5e8',
};
