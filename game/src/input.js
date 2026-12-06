// Deadlight Station — input: mouse hover/click, keyboard.
// One job: turn pointer and key events into game actions. The feel rule:
// Rook walks to the hotspot first and the action runs when he arrives, so
// walking and using answer at once; the cursor always says what answers back.

import {
  DIALOGUE_H,
  DISH_MAX_BEARING,
  DISH_MIN_BEARING,
  FLOOR_Y,
  HUD_H,
  INVENTORY_H,
  SCENE_BOTTOM,
  VIEW_H,
} from './config.js';
import { allSystemsRestored, walkTo } from './state.js';
import { DISH_DIAL } from './render.js';
import { actOnHotspot, aimDish, hotspotAt, useItemOn } from './world.js';

const START_BUTTON = { x: 490, y: 540, w: 300, h: 56 };
const INVENTORY_SLOTS = { x: 330, y: SCENE_BOTTOM + DIALOGUE_H + 8, size: 48, gap: 62, count: 5 };

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function canvasPos(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

// Which inventory slot (if any) sits under a point, in canvas coordinates.
export function slotAt(state, x, y) {
  const s = INVENTORY_SLOTS;
  if (y < s.y || y > s.y + s.size) return -1;
  for (let i = 0; i < s.count; i++) {
    const sx = s.x + i * s.gap;
    if (x >= sx && x <= sx + s.size) return i;
  }
  return -1;
}

// Attach input to the canvas. `game` carries { state, ui, onEvent }:
// onEvent(kind) lets main.js play the matching sound.
export function attachInput(canvas, game) {
  const { state, ui } = game;

  function updateHover(pos) {
    ui.mouse = pos;
    ui.hover = null;
    ui.hoverSlot = -1;
    if (state.screen !== 'play') return;
    if (pos.y >= SCENE_BOTTOM + DIALOGUE_H) {
      ui.hoverSlot = slotAt(state, pos.x, pos.y);
      return;
    }
    if (pos.y < SCENE_BOTTOM && pos.y >= HUD_H) {
      const h = hotspotAt(state, pos.x, pos.y);
      if (h) ui.hover = h.id;
    }
    canvas.style.cursor = ui.hover !== null || ui.hoverSlot >= 0 ? 'pointer' : 'default';
  }

  canvas.addEventListener('pointermove', (event) => {
    updateHover(canvasPos(canvas, event));
  });

  canvas.addEventListener('pointerdown', (event) => {
    const pos = canvasPos(canvas, event);
    state.clicks += 1;

    // Title / end screens: the big button.
    if (state.screen === 'title' || state.screen === 'win' || state.screen === 'lose') {
      if (inRect(pos.x, pos.y, START_BUTTON)) {
        game.startGame();
        game.onEvent('click');
      }
      return;
    }
    if (state.screen !== 'play') return;

    // Inventory strip: select / deselect an item.
    if (pos.y >= SCENE_BOTTOM + DIALOGUE_H) {
      const slot = slotAt(state, pos.x, pos.y);
      if (slot >= 0 && state.inventory[slot]) {
        const id = state.inventory[slot];
        state.selectedItem = state.selectedItem === id ? null : id;
        game.onEvent('select');
      }
      return;
    }

    // Dish dial: clicking the dial aims the dish (console must be booted).
    if (
      state.room === 'comms' &&
      state.systems.power &&
      state.dish.chipInserted &&
      !state.systems.comms &&
      inRect(pos.x, pos.y, DISH_DIAL)
    ) {
      const frac = (pos.x - DISH_DIAL.x) / DISH_DIAL.w;
      const bearing = DISH_MIN_BEARING + frac * (DISH_MAX_BEARING - DISH_MIN_BEARING);
      const locked = aimDish(state, Math.round(bearing / 3) * 3);
      game.onEvent(locked ? 'success' : 'click');
      checkWin(game);
      return;
    }

    // A hotspot: walk there, then act (or use the selected item there).
    const h = hotspotAt(state, pos.x, pos.y);
    if (!h) {
      // Clicked empty scene: just walk there.
      walkTo(state, Math.max(60, Math.min(1220, pos.x)), FLOOR_Y, null);
      game.onEvent('click');
      return;
    }
    const itemId = state.selectedItem;
    walkTo(state, h.stand.x, h.stand.y, () => {
      if (itemId) {
        useItemOn(state, itemId, h.id);
        state.selectedItem = null;
        game.onEvent('use');
      } else {
        actOnHotspot(state, h.id);
        game.onEvent('act');
      }
      checkWin(game);
    });
    game.onEvent('walk');
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      state.selectedItem = null;
      return;
    }
    if (event.key >= '1' && event.key <= '5') {
      const i = Number(event.key) - 1;
      if (state.inventory[i]) {
        const id = state.inventory[i];
        state.selectedItem = state.selectedItem === id ? null : id;
        game.onEvent('select');
      }
      return;
    }
    if (event.key === 'm' || event.key === 'M') {
      state.muted = !state.muted;
    }
  });
}

// After any action, check the win condition (all three systems green).
export function checkWin(game) {
  const { state } = game;
  if (state.screen === 'play' && allSystemsRestored(state)) {
    state.screen = 'win';
    game.onEvent('win');
  }
}
