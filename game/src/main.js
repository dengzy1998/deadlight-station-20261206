// Deadlight Station — main loop and wiring.
// One job: boot the game, run the frame loop (oxygen tick, walking, render),
// and connect input + sound. Everything else lives in its own file.

import { FLOOR_Y, O2_ALARM_BELOW, O2_DRAIN_PER_SEC, O2_RECOVER_PER_SEC, VIEW_H, VIEW_W, WALK_SPEED } from './config.js';
import { createState, say, stopWalking } from './state.js';
import { miraSay } from './dialogue.js';
import { attachInput, checkWin } from './input.js';
import { render } from './render.js';
import { sounds, startHum } from './audio.js';
import { applyShot, parseMode, runDemo } from './autopilot.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const mode = parseMode(window.location.search);
const shot = mode.shot ? applyShot(mode.shot) : null;

let state = shot ? shot.state : createState();
const ui = {
  hover: null,
  hoverSlot: -1,
  mouse: { x: 0, y: 0 },
  showAllLabels: shot ? shot.showAllLabels : false,
};

const game = {
  state,
  ui,
  startGame,
  onEvent,
};

function startGame() {
  state = createState();
  game.state = state;
  state.screen = 'play';
  say(state, 'MIRA', 'Rook. You are awake — good. Solar flare fried the grid while you slept. Three systems down: power, oxygen, comms. And the pipe in Engineering is venting our air. No pressure.');
  sounds.unlock();
  startHum();
  sounds.success();
}

function onEvent(kind) {
  if (state.muted) return;
  switch (kind) {
    case 'click': sounds.click(); break;
    case 'select': sounds.select(); break;
    case 'walk': sounds.walk(); break;
    case 'act': sounds.act(); break;
    case 'use': sounds.use(); break;
    case 'success': sounds.success(); break;
    case 'win': sounds.win(); break;
    case 'lose': sounds.lose(); break;
    default: break;
  }
}

attachInput(canvas, game);

// First user gesture unlocks audio even before the start button.
canvas.addEventListener('pointerdown', () => sounds.unlock(), { once: true });

// ---- frame loop ------------------------------------------------------------

let last = performance.now();
let alarmAt = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = state.shotTime !== null && state.shotTime !== undefined ? state.shotTime : now / 1000;

  if (state.screen === 'play') {
    state.elapsed += dt;

    // Oxygen: the leak vents air until the pipe is sealed.
    if (!state.systems.oxygen) {
      state.oxygen = Math.max(0, state.oxygen - O2_DRAIN_PER_SEC * dt);
      if (state.oxygen < O2_ALARM_BELOW && now - alarmAt > 4000) {
        alarmAt = now;
        if (!state.muted) sounds.alarm();
      }
      if (state.oxygen <= 0) {
        state.screen = 'lose';
        miraSay(state, 'lose');
        onEvent('lose');
      }
    } else if (state.oxygen < 100) {
      state.oxygen = Math.min(100, state.oxygen + O2_RECOVER_PER_SEC * dt);
    }

    // Walking: move toward the target, then run the pending action.
    const p = state.player;
    if (p.walking) {
      const dx = p.tx - p.x;
      const step = WALK_SPEED * dt;
      p.bob += dt * 9;
      if (Math.abs(dx) <= step) {
        stopWalking(state);
        const action = state.pendingAction;
        state.pendingAction = null;
        if (action) action();
        checkWin(game);
      } else {
        p.x += Math.sign(dx) * step;
        p.facing = dx > 0 ? 1 : -1;
      }
      p.y = FLOOR_Y;
    }
  }

  render(ctx, state, ui, t);
  requestAnimationFrame(frame);
}

// In shot mode the first frame is rendered synchronously, so a headless
// screenshot taken the moment the page loads already shows the full scene.
render(ctx, state, ui, state.shotTime !== null && state.shotTime !== undefined ? state.shotTime : 0);
requestAnimationFrame(frame);

if (mode.demo) {
  startGame();
  window.setTimeout(() => runDemo(game), 600);
}

// Debug handle: lets a screenshot harness read the state (window.__game).
window.__game = game;
