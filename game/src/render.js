// Deadlight Station — all canvas painting.
// One job: draw everything the player sees — the three painted rooms, the
// engineer, the hotspots, the HUD, the inventory strip, MIRA's dialogue bar,
// and the title / win / lose screens. No image assets: every pixel is drawn
// here, so the game ships as code alone and every screenshot is a render of
// this file.

import {
  DIALOGUE_H,
  DISH_LOCK_TOLERANCE,
  DISH_MAX_BEARING,
  DISH_MIN_BEARING,
  DISH_TARGET_BEARING,
  FLOOR_Y,
  HUD_H,
  INVENTORY_H,
  PALETTE,
  ROOM_NAMES,
  ROOM_ORDER,
  ROOM_SEEDS,
  SCENE_BOTTOM,
  SCENE_TOP,
  SYSTEMS,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { flickerLevel, starField } from './random.js';
import { restoredCount } from './state.js';
import { ITEMS, roomOf, signalStrength } from './world.js';

// The dish bearing dial, in canvas coordinates (shared with input.js).
export const DISH_DIAL = { x: 496, y: 356, w: 288, h: 24 };

const P = PALETTE;
const STAR_FIELDS = {
  command: starField(ROOM_SEEDS.command, 90, 400, 170),
  engineering: starField(ROOM_SEEDS.engineering, 40, 400, 120),
  comms: starField(ROOM_SEEDS.comms, 110, 400, 190),
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function panel(ctx, x, y, w, h, fill, edge) {
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function ledRow(ctx, x, y, n, t, on) {
  for (let i = 0; i < n; i++) {
    const lit = on && Math.sin(t * 2 + i * 1.7) > -0.2;
    ctx.fillStyle = lit ? P.screenGlow : P.screenDim;
    ctx.beginPath();
    ctx.arc(x + i * 14, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- rooms ---------------------------------------------------------------

function drawWall(ctx, state) {
  const g = ctx.createLinearGradient(0, SCENE_TOP, 0, SCENE_BOTTOM);
  g.addColorStop(0, P.wallTop);
  g.addColorStop(1, P.wallBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, SCENE_TOP, VIEW_W, SCENE_BOTTOM - SCENE_TOP);
  // Wall panel seams.
  ctx.strokeStyle = P.floorLine;
  ctx.lineWidth = 1;
  for (let x = 80; x < VIEW_W; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, SCENE_TOP);
    ctx.lineTo(x, SCENE_BOTTOM);
    ctx.stroke();
  }
  // Floor.
  ctx.fillStyle = P.floor;
  ctx.fillRect(0, FLOOR_Y + 14, VIEW_W, SCENE_BOTTOM - FLOOR_Y - 14);
  ctx.strokeStyle = P.floorLine;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y + 14);
  ctx.lineTo(VIEW_W, FLOOR_Y + 14);
  ctx.stroke();
  // Floor perspective lines.
  ctx.strokeStyle = 'rgba(35,61,85,0.7)';
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(640 + i * 160, FLOOR_Y + 14);
    ctx.lineTo(640 + i * 320, SCENE_BOTTOM);
    ctx.stroke();
  }
}

function drawWindow(ctx, x, y, w, h, stars, t, planet) {
  ctx.fillStyle = P.space;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.save();
  rr(ctx, x, y, w, h, 10);
  ctx.clip();
  for (const s of stars) {
    const a = 0.5 + 0.5 * Math.sin(t * 0.8 + s.twinkle);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe9ff';
    ctx.beginPath();
    ctx.arc(x + s.x, y + s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (planet) {
    const pg = ctx.createRadialGradient(x + w * 0.72, y + h * 0.62, 8, x + w * 0.72, y + h * 0.62, 64);
    pg.addColorStop(0, '#d98a4a');
    pg.addColorStop(0.6, '#8a4a2a');
    pg.addColorStop(1, '#3a1c10');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(x + w * 0.72, y + h * 0.62, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,235,245,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.72, y + h * 0.62, 84, 16, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 10);
  ctx.stroke();
  // Window crossbars.
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
}

function drawDoor(ctx, x, y, label, open, t) {
  ctx.fillStyle = open ? '#0a1a26' : P.panelDark;
  rr(ctx, x - 46, y - 88, 92, 176, 10);
  ctx.fill();
  ctx.strokeStyle = P.amber;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = P.amberDim;
  ctx.fillRect(x - 46, y - 88, 92, 14);
  ctx.fillStyle = P.amber;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AIRLOCK', x, y - 94 + 11);
  ctx.fillStyle = open ? P.screenGlow : P.textDim;
  ctx.font = '11px sans-serif';
  ctx.fillText(label, x, y + 100);
  if (!open) {
    ctx.fillStyle = 'rgba(57,213,232,0.25)';
    ctx.fillRect(x - 4, y - 88, 8, 176);
  }
}

function drawLocker(ctx, x, y, open, t) {
  panel(ctx, x - 62, y - 104, 124, 208, open ? P.panel : P.panelDark, P.panelEdge);
  ctx.strokeStyle = P.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x, y - 104);
  ctx.lineTo(x, y + 104);
  ctx.stroke();
  ctx.fillStyle = P.metal;
  ctx.fillRect(x - 8, y - 10, 16, 6);
  ctx.fillStyle = P.textDim;
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STORAGE', x, y - 112);
  if (open) {
    ctx.fillStyle = P.screenGlow;
    ctx.font = '10px sans-serif';
    ctx.fillText('EMPTY', x, y + 40);
  }
}

function drawDesk(ctx, x, y, searched, t) {
  // Desktop and legs.
  ctx.fillStyle = P.panel;
  rr(ctx, x - 110, y - 18, 220, 26, 4);
  ctx.fill();
  ctx.fillStyle = P.panelDark;
  ctx.fillRect(x - 100, y + 8, 14, 60);
  ctx.fillRect(x + 86, y + 8, 14, 60);
  // Coffee mug, papers, blinking terminal strip.
  ctx.fillStyle = '#7a4a2a';
  ctx.fillRect(x - 78, y - 38, 18, 20);
  ctx.fillStyle = '#dfe9f2';
  ctx.fillRect(x - 30, y - 30, 60, 12);
  ctx.fillRect(x - 24, y - 44, 48, 10);
  ctx.fillStyle = searched ? P.screenDim : P.screenGlow;
  ctx.fillRect(x + 52, y - 46, 34, 28);
  ledRow(ctx, x + 52, y + 26, 3, t, true);
}

function drawMiraTerminal(ctx, x, y, t, powerOn) {
  // A tall console with MIRA's face: a ring and a waveform.
  panel(ctx, x - 78, y - 96, 156, 192, P.panel, P.panelEdge);
  const cx = x;
  const cy = y - 30;
  ctx.strokeStyle = powerOn ? P.screenGlow : P.danger;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = powerOn ? 'rgba(57,213,232,0.15)' : 'rgba(255,90,90,0.12)';
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();
  // Waveform bars.
  ctx.fillStyle = powerOn ? P.screenGlow : P.danger;
  for (let i = -4; i <= 4; i++) {
    const h = 10 + Math.abs(Math.sin(t * 3 + i * 0.9)) * 22;
    ctx.fillRect(cx + i * 8 - 2, cy - h / 2, 4, h);
  }
  ctx.fillStyle = P.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MIRA', cx, y + 62);
  ctx.fillStyle = P.textDim;
  ctx.font = '10px sans-serif';
  ctx.fillText(powerOn ? 'STATION AI — ONLINE' : 'STATION AI — BATTERY', cx, y + 80);
}

function drawToolRack(ctx, x, y, wrenchTaken, t) {
  panel(ctx, x - 56, y - 44, 112, 88, P.panelDark, P.panelEdge);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = P.metalDark;
    ctx.fillRect(x - 44 + i * 26, y - 34, 4, 14);
  }
  if (!wrenchTaken) {
    // The wrench, hanging on the second hook.
    ctx.strokeStyle = P.metal;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 20);
    ctx.lineTo(x - 18, y + 26);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x - 18, y - 26, 9, Math.PI * 0.6, Math.PI * 1.9);
    ctx.stroke();
  }
}

function drawBreaker(ctx, x, y, fuseIn, powerOn, t) {
  panel(ctx, x - 72, y - 104, 144, 208, P.panel, P.panelEdge);
  ctx.fillStyle = P.panelDark;
  rr(ctx, x - 52, y - 84, 104, 120, 6);
  ctx.fill();
  // Fuse slot.
  ctx.fillStyle = fuseIn ? P.amber : P.dangerDim;
  rr(ctx, x - 34, y - 64, 68, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#0a1520';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fuseIn ? 'FUSE 40A' : 'NO FUSE', x, y - 46);
  // The big switch.
  ctx.fillStyle = powerOn ? P.screenGlow : P.danger;
  rr(ctx, x - 22, y - 20, 44, 62, 6);
  ctx.fill();
  ctx.fillStyle = '#0a1520';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(powerOn ? 'ON' : 'OFF', x, y + 18);
  ctx.fillStyle = P.text;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('BREAKER', x, y + 76);
  ledRow(ctx, x - 30, y + 92, 5, t, powerOn);
}

function drawPipe(ctx, x, y, taped, fixed, t) {
  // Vertical pipe with a split at its middle; vapour jets while leaking.
  ctx.fillStyle = P.metalDark;
  ctx.fillRect(x - 16, y - 92, 32, 184);
  ctx.fillStyle = P.metal;
  ctx.fillRect(x - 16, y - 92, 8, 184);
  ctx.fillStyle = P.panelEdge;
  ctx.fillRect(x - 24, y - 96, 48, 10);
  ctx.fillRect(x - 24, y + 86, 48, 10);
  if (!fixed) {
    const leak = taped ? 0.35 : 1; // taped: a thin weep; untaped: a jet
    for (let i = 0; i < 9; i++) {
      const p = ((t * 0.9 + i / 9) % 1);
      const px = x + 30 + p * 90 * leak;
      const py = y + Math.sin(i * 2.4) * 14 - p * 20;
      ctx.globalAlpha = (1 - p) * 0.55 * leak;
      ctx.fillStyle = '#cfe9ff';
      ctx.beginPath();
      ctx.arc(px, py, 4 + p * 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!taped) {
      // Spark of escaping pressure: an amber warning chevron.
      ctx.fillStyle = P.amber;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('! LEAK', x, y - 108);
    }
  } else {
    ctx.fillStyle = P.screenGlow;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SEALED', x, y - 108);
  }
  if (taped && !fixed) {
    ctx.fillStyle = '#d8b25a';
    ctx.fillRect(x - 20, y - 8, 40, 16);
    ctx.fillStyle = '#7a6428';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TAPE', x, y + 4);
  }
}

function drawCabinet(ctx, x, y, tapeTaken, t) {
  panel(ctx, x - 62, y - 96, 124, 192, P.panel, P.panelEdge);
  ctx.strokeStyle = P.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x - 62, y);
  ctx.lineTo(x + 62, y);
  ctx.stroke();
  if (!tapeTaken) {
    ctx.fillStyle = '#d8b25a';
    ctx.beginPath();
    ctx.arc(x, y - 46, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.panelDark;
    ctx.beginPath();
    ctx.arc(x, y - 46, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = P.metalDark;
  ctx.fillRect(x - 40, y + 30, 80, 10);
  ctx.fillRect(x - 40, y + 52, 80, 10);
}

function drawConduit(ctx, x, y, powerOn, t) {
  ctx.fillStyle = P.metalDark;
  ctx.fillRect(x - 64, y - 44, 128, 22);
  ctx.fillStyle = P.metal;
  ctx.fillRect(x - 64, y - 44, 128, 6);
  if (!powerOn) {
    // Arcing sparks.
    for (let i = 0; i < 4; i++) {
      const a = Math.sin(t * 17 + i * 2.1);
      if (a > 0.2) {
        ctx.strokeStyle = i % 2 ? '#ffe08a' : P.screenGlow;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const sx = x - 20 + i * 14;
        ctx.moveTo(sx, y - 22);
        ctx.lineTo(sx + 8 * a, y - 44 - Math.abs(a) * 14);
        ctx.lineTo(sx - 4, y - 30);
        ctx.stroke();
      }
    }
    ctx.fillStyle = P.amber;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPARKING', x, y - 62);
  } else {
    ledRow(ctx, x - 28, y - 30, 5, t, true);
  }
}

function drawConsole(ctx, x, y, state, t) {
  // The dish console: wide desk, bearing readout, dial strip, signal meter.
  panel(ctx, x - 160, y - 84, 320, 190, P.panel, P.panelEdge);
  // Screen: the bearing readout.
  ctx.fillStyle = P.panelDark;
  rr(ctx, x - 144, y - 72, 288, 48, 6);
  ctx.fill();
  ctx.fillStyle = P.textDim;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISH BEARING', x - 132, y - 44);
  ctx.fillStyle = P.text;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(state.dish.bearing + '°', x + 132, y - 40);
  // Bearing dial.
  ctx.fillStyle = '#0a1520';
  rr(ctx, DISH_DIAL.x, DISH_DIAL.y, DISH_DIAL.w, DISH_DIAL.h, 4);
  ctx.fill();
  for (let b = DISH_MIN_BEARING; b <= DISH_MAX_BEARING; b += 15) {
    const bx = DISH_DIAL.x + ((b - DISH_MIN_BEARING) / (DISH_MAX_BEARING - DISH_MIN_BEARING)) * DISH_DIAL.w;
    ctx.strokeStyle = P.metalDark;
    ctx.beginPath();
    ctx.moveTo(bx, DISH_DIAL.y + DISH_DIAL.h - 6);
    ctx.lineTo(bx, DISH_DIAL.y + DISH_DIAL.h);
    ctx.stroke();
  }
  // Target tick at 147 (faint — the note, not the console, names it).
  const tx = DISH_DIAL.x + ((DISH_TARGET_BEARING - DISH_MIN_BEARING) / (DISH_MAX_BEARING - DISH_MIN_BEARING)) * DISH_DIAL.w;
  ctx.strokeStyle = 'rgba(255,180,84,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tx, DISH_DIAL.y - 2);
  ctx.lineTo(tx, DISH_DIAL.y + DISH_DIAL.h + 2);
  ctx.stroke();
  // Current bearing marker.
  const mx = DISH_DIAL.x + ((state.dish.bearing - DISH_MIN_BEARING) / (DISH_MAX_BEARING - DISH_MIN_BEARING)) * DISH_DIAL.w;
  ctx.fillStyle = state.systems.comms ? P.screenGlow : P.amber;
  ctx.beginPath();
  ctx.moveTo(mx, DISH_DIAL.y - 6);
  ctx.lineTo(mx - 6, DISH_DIAL.y - 16);
  ctx.lineTo(mx + 6, DISH_DIAL.y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(mx - 2, DISH_DIAL.y, 4, DISH_DIAL.h);
  // Signal meter.
  const strength = signalStrength(state);
  ctx.fillStyle = P.text;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SIGNAL', x - 132, y + 46);
  ctx.fillStyle = '#0a1520';
  rr(ctx, x - 76, y + 34, 176, 16, 4);
  ctx.fill();
  ctx.fillStyle = state.systems.comms ? P.screenGlow : strength >= 70 ? P.amber : P.danger;
  const sw = (strength / 100) * 176;
  if (sw > 0) {
    rr(ctx, x - 76, y + 34, sw, 16, 4);
    ctx.fill();
  }
  ctx.fillStyle = P.text;
  ctx.textAlign = 'right';
  ctx.fillText((state.systems.comms ? 'LOCKED ' : '') + strength + '%', x + 132, y + 46);
  // Chip slot.
  ctx.fillStyle = state.dish.chipInserted ? P.screenGlow : P.dangerDim;
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.dish.chipInserted ? 'NAV CHIP IN' : 'NAV CHIP MISSING', x, y + 80);
}

function drawSiglog(ctx, x, y, t) {
  panel(ctx, x - 76, y - 76, 152, 152, P.panel, P.panelEdge);
  ctx.fillStyle = P.screenGlow;
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  const lines = ['03:12 FLARE HIT', '03:13 GRID DOWN', "03:14 WAKE ROOK", '03:15 ...', '03:16 ...'];
  lines.forEach((ln, i) => ctx.fillText(ln, x - 62, y - 46 + i * 22));
  ctx.fillStyle = P.amber;
  ctx.fillText('> SIGNAL LOG', x - 62, y + 62);
}

function drawAntennaWindow(ctx, x, y, state, t) {
  drawWindow(ctx, x - 88, y - 104, 176, 208, STAR_FIELDS.comms, t, false);
  // The dish, seen through the glass: a parabolic dish on a short mast.
  ctx.strokeStyle = P.metal;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 84);
  ctx.lineTo(x + 14, y + 34);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 30, y + 6, 42, Math.PI * 0.85, Math.PI * 2.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 30, y + 6, 42, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.fillStyle = state.systems.comms ? P.screenGlow : P.amber;
  ctx.beginPath();
  ctx.arc(x + 30, y + 6, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawRoom(ctx, state, t) {
  drawWall(ctx, state);
  const powerOn = state.systems.power;
  if (state.room === 'command') {
    drawWindow(ctx, 440, 92, 400, 170, STAR_FIELDS.command, t, true);
    drawDesk(ctx, 215, 385, !!state.flags.deskSearched, t);
    drawMiraTerminal(ctx, 640, 300, t, powerOn);
    drawToolRack(ctx, 905, 205, !!state.flags.wrenchTaken, t);
    drawLocker(ctx, 1080, 330, !!state.flags.lockerOpened, t);
    drawDoor(ctx, 82, 425, 'ENGINEERING', false, t);
    drawDoor(ctx, 1198, 425, 'COMMS', false, t);
  } else if (state.room === 'engineering') {
    // Wall pipes running along the top of the bay.
    ctx.fillStyle = P.metalDark;
    ctx.fillRect(0, 108, VIEW_W, 16);
    ctx.fillRect(0, 132, VIEW_W, 10);
    ctx.fillStyle = P.metal;
    ctx.fillRect(0, 108, VIEW_W, 4);
    // Big vent grate behind the conduit — visual weight, no text, no hotspot.
    ctx.fillStyle = P.panelDark;
    rr(ctx, 420, 168, 260, 220, 12);
    ctx.fill();
    ctx.strokeStyle = P.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = P.floorLine;
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(440, 196 + i * 26);
      ctx.lineTo(660, 196 + i * 26);
      ctx.stroke();
    }
    drawBreaker(ctx, 300, 300, state.breaker.fuseInserted, powerOn, t);
    drawConduit(ctx, 560, 240, powerOn, t);
    drawPipe(ctx, 760, 330, state.pipe.taped, state.systems.oxygen, t);
    drawCabinet(ctx, 1080, 340, !!state.flags.tapeTaken, t);
    drawDoor(ctx, 82, 425, 'COMMAND', false, t);
  } else {
    drawSiglog(ctx, 240, 300, t);
    drawConsole(ctx, 640, 360, state, t);
    drawAntennaWindow(ctx, 1060, 260, state, t);
    drawDoor(ctx, 82, 425, 'COMMAND', false, t);
  }
}

// ---- the engineer ---------------------------------------------------------

function drawCharacter(ctx, state, t) {
  const p = state.player;
  const bob = p.walking ? Math.abs(Math.sin(p.bob)) * 4 : Math.sin(t * 1.2) * 1.5;
  const x = p.x;
  const y = p.y - bob;
  const f = p.facing;
  ctx.save();
  ctx.translate(x, y);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Backpack.
  ctx.fillStyle = P.suitDark;
  rr(ctx, -f * 4 - 16, -72, 16, 34, 5);
  ctx.fill();
  // Legs.
  const step = p.walking ? Math.sin(p.bob) * 7 : 0;
  ctx.fillStyle = P.suitDark;
  ctx.fillRect(-12, -34 + Math.max(0, step * 0.4), 10, 34 - Math.max(0, step * 0.4));
  ctx.fillRect(2, -34 + Math.max(0, -step * 0.4), 10, 34 - Math.max(0, -step * 0.4));
  // Boots.
  ctx.fillStyle = '#e8eef2';
  ctx.fillRect(-13, -4, 12, 6);
  ctx.fillRect(1, -4, 12, 6);
  // Torso: orange suit with light chest panel.
  ctx.fillStyle = P.suit;
  rr(ctx, -17, -74, 34, 44, 10);
  ctx.fill();
  ctx.fillStyle = P.suitLight;
  rr(ctx, -9, -68, 18, 26, 5);
  ctx.fill();
  // Arms.
  ctx.fillStyle = P.suit;
  ctx.fillRect(-23, -70, 7, 30);
  ctx.fillRect(16, -70, 7, 30);
  // Helmet dome + visor.
  ctx.fillStyle = '#dfe9f2';
  ctx.beginPath();
  ctx.arc(0, -88, 17, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-17, -88, 34, 8);
  ctx.fillStyle = P.visor;
  rr(ctx, f * 2 - 10, -92, 20, 10, 5);
  ctx.fill();
  // Helmet lamp.
  ctx.fillStyle = state.systems.power ? P.screenGlow : P.amber;
  ctx.beginPath();
  ctx.arc(f * 12, -102, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- hotspots --------------------------------------------------------------

function drawHotspots(ctx, state, ui, t) {
  for (const h of roomOf(state).hotspots) {
    const hovered = ui.hover === h.id;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + h.cx * 0.01);
    ctx.save();
    ctx.strokeStyle = hovered ? P.selectedEdge : 'rgba(57,213,232,' + (0.35 + pulse * 0.4) + ')';
    ctx.lineWidth = hovered ? 3 : 2;
    ctx.setLineDash(hovered ? [] : [6, 5]);
    ctx.beginPath();
    ctx.ellipse(h.cx, h.cy, h.rx, h.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Centre dot.
    ctx.fillStyle = hovered ? P.selectedEdge : 'rgba(57,213,232,0.85)';
    ctx.beginPath();
    ctx.arc(h.cx, h.cy, hovered ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Label tag: always on in shot mode, on hover in play.
    if (hovered || ui.showAllLabels) {
      ctx.font = 'bold 12px sans-serif';
      const w = ctx.measureText(h.label).width + 18;
      const lx = Math.max(8, Math.min(VIEW_W - w - 8, h.cx - w / 2));
      const ly = h.cy - h.ry - 30;
      ctx.fillStyle = hovered ? 'rgba(10,25,38,0.95)' : 'rgba(10,25,38,0.8)';
      rr(ctx, lx, ly, w, 22, 11);
      ctx.fill();
      ctx.strokeStyle = hovered ? P.selectedEdge : P.panelEdge;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = hovered ? '#ffffff' : P.text;
      ctx.textAlign = 'center';
      ctx.fillText(h.label, lx + w / 2, ly + 15);
    }
    ctx.restore();
  }
}

// ---- HUD, dialogue, inventory ---------------------------------------------

function drawHUD(ctx, state, t) {
  ctx.fillStyle = P.hudBg;
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = P.hudEdge;
  ctx.fillRect(0, HUD_H - 2, VIEW_W, 2);
  ctx.fillStyle = P.titleB;
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DEADLIGHT STATION', 16, 24);
  ctx.fillStyle = P.textDim;
  ctx.font = '11px sans-serif';
  ctx.fillText(ROOM_NAMES[state.room], 16, 42);
  // Room tabs.
  ctx.font = 'bold 11px sans-serif';
  ROOM_ORDER.forEach((r, i) => {
    const x = 300 + i * 128;
    const cur = state.room === r;
    ctx.fillStyle = cur ? P.screenGlow : P.textDim;
    ctx.textAlign = 'left';
    ctx.fillText((cur ? '▶ ' : '○ ') + ROOM_NAMES[r], x, 24);
  });
  // Systems checklist.
  let sx = 700;
  ctx.font = 'bold 12px sans-serif';
  for (const s of SYSTEMS) {
    const on = state.systems[s.id];
    ctx.fillStyle = on ? P.screenGlow : P.textDim;
    ctx.textAlign = 'left';
    ctx.fillText((on ? '✓ ' : '○ ') + s.label, sx, 24);
    sx += 108;
  }
  ctx.fillStyle = P.textDim;
  ctx.font = '11px sans-serif';
  ctx.fillText(restoredCount(state) + '/3 SYSTEMS', 700, 42);
  // Oxygen gauge.
  const o2 = Math.max(0, Math.round(state.oxygen));
  const low = o2 < 30;
  ctx.fillStyle = low && Math.sin(t * 6) > 0 ? P.danger : P.text;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('O₂ ' + o2 + '%', 1050, 24);
  ctx.fillStyle = '#0a1520';
  rr(ctx, 1050, 30, 120, 12, 6);
  ctx.fill();
  ctx.fillStyle = low ? P.danger : o2 < 60 ? P.amber : P.screenGlow;
  if (o2 > 0) {
    rr(ctx, 1050, 30, (o2 / 100) * 120, 12, 6);
    ctx.fill();
  }
  // Timer.
  const mm = String(Math.floor(state.elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(state.elapsed % 60)).padStart(2, '0');
  ctx.fillStyle = P.textDim;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('T+' + mm + ':' + ss, 1264, 42);
  ctx.fillStyle = P.textDim;
  ctx.font = '11px sans-serif';
  ctx.fillText('CLICKS ' + state.clicks, 1264, 24);
}

function drawDialogue(ctx, state) {
  const y = SCENE_BOTTOM;
  ctx.fillStyle = P.dialogueBg;
  ctx.fillRect(0, y, VIEW_W, DIALOGUE_H);
  ctx.fillStyle = P.hudEdge;
  ctx.fillRect(0, y, VIEW_W, 2);
  // MIRA portrait: ring + waveform.
  const cx = 44;
  const cy = y + DIALOGUE_H / 2;
  ctx.strokeStyle = P.screenGlow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = P.screenGlow;
  for (let i = -3; i <= 3; i++) {
    const h = 6 + Math.abs(Math.sin(i * 1.3 + 1)) * 10;
    ctx.fillRect(cx + i * 5 - 1.5, cy - h / 2, 3, h);
  }
  ctx.fillStyle = P.screenGlow;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.dialogue.speaker || 'MIRA', 78, y + 22);
  ctx.fillStyle = P.text;
  ctx.font = '15px sans-serif';
  const lines = wrapText(ctx, state.dialogue.text || '…', VIEW_W - 180);
  lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 78, y + 44 + i * 19));
}

// Item icons, drawn small (used by the inventory strip).
export function drawItemIcon(ctx, id, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (id === 'fuse') {
    ctx.fillStyle = '#d8b25a';
    rr(ctx, -s * 0.16, -s * 0.42, s * 0.32, s * 0.84, 4);
    ctx.fill();
    ctx.fillStyle = P.metal;
    ctx.fillRect(-s * 0.22, -s * 0.5, s * 0.44, s * 0.14);
    ctx.fillRect(-s * 0.22, s * 0.36, s * 0.44, s * 0.14);
  } else if (id === 'wrench') {
    ctx.strokeStyle = P.metal;
    ctx.lineWidth = s * 0.14;
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, s * 0.42);
    ctx.lineTo(s * 0.2, -s * 0.2);
    ctx.stroke();
    ctx.lineWidth = s * 0.1;
    ctx.beginPath();
    ctx.arc(s * 0.26, -s * 0.3, s * 0.22, Math.PI * 0.7, Math.PI * 1.95);
    ctx.stroke();
  } else if (id === 'tape') {
    ctx.fillStyle = '#d8b25a';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.slotBg;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5d98a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.42, -0.6, 0.9);
    ctx.stroke();
  } else if (id === 'chip') {
    ctx.fillStyle = '#2c5a3a';
    rr(ctx, -s * 0.32, -s * 0.32, s * 0.64, s * 0.64, 4);
    ctx.fill();
    ctx.strokeStyle = P.metal;
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s * 0.2, -s * 0.32);
      ctx.lineTo(i * s * 0.2, -s * 0.46);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * s * 0.2, s * 0.32);
      ctx.lineTo(i * s * 0.2, s * 0.46);
      ctx.stroke();
    }
    ctx.fillStyle = P.screenGlow;
    ctx.fillRect(-s * 0.14, -s * 0.14, s * 0.28, s * 0.28);
  }
  ctx.restore();
}

function drawInventory(ctx, state, ui) {
  const y = SCENE_BOTTOM + DIALOGUE_H;
  ctx.fillStyle = P.inventoryBg;
  ctx.fillRect(0, y, VIEW_W, INVENTORY_H);
  ctx.fillStyle = P.hudEdge;
  ctx.fillRect(0, y, VIEW_W, 2);
  ctx.fillStyle = P.textDim;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KIT', 16, y + 24);
  ctx.font = '10px sans-serif';
  ctx.fillText(state.selectedItem ? 'USING: ' + ITEMS[state.selectedItem].name.toUpperCase() + ' — CLICK A HOTSPOT' : 'CLICK AN ITEM, THEN A HOTSPOT', 16, y + 44);
  // Slots: 5 slots, items in pickup order.
  const slotSize = 48;
  const startX = 330;
  for (let i = 0; i < 5; i++) {
    const sx = startX + i * 62;
    const sy = y + 8;
    const itemId = state.inventory[i];
    const selected = itemId && state.selectedItem === itemId;
    const hovered = ui.hoverSlot === i;
    ctx.fillStyle = P.slotBg;
    rr(ctx, sx, sy, slotSize, slotSize, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? P.selectedEdge : hovered ? P.text : P.slotEdge;
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
    if (itemId) {
      drawItemIcon(ctx, itemId, sx + slotSize / 2, sy + slotSize / 2, 34);
      if (selected) {
        ctx.fillStyle = P.selectedEdge;
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('IN USE', sx + slotSize / 2, sy + slotSize + 0);
      }
    } else {
      ctx.strokeStyle = P.slotEdge;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sx + 14, sy + slotSize / 2);
      ctx.lineTo(sx + slotSize - 14, sy + slotSize / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (itemId && hovered) {
      ctx.fillStyle = P.text;
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ITEMS[itemId].name, sx + slotSize / 2, y + INVENTORY_H - 4);
    }
  }
  // Objective reminder, right side.
  ctx.fillStyle = P.textDim;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('OBJECTIVE: RESTORE POWER · OXYGEN · COMMS', 1264, y + 24);
  ctx.fillStyle = P.textDim;
  ctx.fillText(state.systems.power ? '✓ POWER' : '○ POWER', 1264, y + 44);
}

// ---- title / win / lose ----------------------------------------------------

function drawTitle(ctx, state, t) {
  // Starfield backdrop + station silhouette.
  ctx.fillStyle = P.space;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const s of STAR_FIELDS.command) {
    ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 0.6 + s.twinkle);
    ctx.fillStyle = '#cfe9ff';
    ctx.beginPath();
    ctx.arc(s.x * 3.2, s.y * 3.4 + 40, s.r * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Station ring silhouette across the bottom, with lit portholes.
  ctx.fillStyle = '#0e1c2b';
  ctx.beginPath();
  ctx.ellipse(640, 780, 700, 180, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(640, 780, 700, 180, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (i / 13) * Math.PI;
    const px = 640 + Math.cos(a) * 690;
    const py = 780 + Math.sin(a) * 172;
    ctx.fillStyle = i % 3 === 0 ? P.screenGlow : P.amberDim;
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Title.
  ctx.textAlign = 'center';
  ctx.fillStyle = P.titleA;
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText('DEADLIGHT', 640, 210);
  ctx.fillStyle = P.titleB;
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText('STATION', 640, 300);
  ctx.fillStyle = P.amber;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('A POINT-AND-CLICK REPAIR ADVENTURE', 640, 340);
  // Content counts (the game, enumerated).
  ctx.fillStyle = P.text;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('3 ROOMS  ·  15 HOTSPOTS  ·  4 TOOLS  ·  3 SYSTEMS TO RESTORE  ·  1 AI WHO REMEMBERS', 640, 392);
  // Story.
  ctx.fillStyle = P.textDim;
  ctx.font = '15px sans-serif';
  const story = [
    'Solar flare. Dead grid. Leaking air. You are Rook Calloway, the only engineer',
    'awake on orbital station Deadlight — and MIRA, the station AI, is counting',
    'down the oxygen with you. Find the tools. Fix the station. Go home.',
  ];
  story.forEach((ln, i) => ctx.fillText(ln, 640, 440 + i * 24));
  // Start button.
  const pulse = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.fillStyle = 'rgba(57,213,232,' + (0.14 + pulse * 0.1) + ')';
  rr(ctx, 490, 540, 300, 56, 12);
  ctx.fill();
  ctx.strokeStyle = P.screenGlow;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('▶  CLICK TO BEGIN', 640, 576);
  ctx.fillStyle = P.textDim;
  ctx.font = '12px sans-serif';
  ctx.fillText('MOUSE: click hotspots & items  ·  KEYS: 1–4 select item, ESC deselect, M mute', 640, 640);
  ctx.fillText('Restore POWER, OXYGEN and COMMS before the air runs out.', 640, 664);
}

function drawEnd(ctx, state, t, win) {
  ctx.fillStyle = 'rgba(4,9,14,0.95)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // The dialogue + inventory bands go fully opaque: no ghost text behind
  // the end screen's own lines.
  ctx.fillStyle = '#04090e';
  ctx.fillRect(0, SCENE_BOTTOM, VIEW_W, VIEW_H - SCENE_BOTTOM);
  ctx.textAlign = 'center';
  if (win) {
    ctx.fillStyle = P.screenGlow;
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('STATION RESTORED', 640, 190);
    ctx.fillStyle = P.titleA;
    ctx.font = '20px sans-serif';
    ctx.fillText('Power, oxygen and comms — all three systems green. Deadlight lives.', 640, 236);
  } else {
    ctx.fillStyle = P.danger;
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('THE STATION GOES DARK', 640, 190);
    ctx.fillStyle = P.titleA;
    ctx.font = '20px sans-serif';
    ctx.fillText('The oxygen ran out. MIRA kept the lights on for you until the end.', 640, 236);
  }
  // Stats.
  const mm = String(Math.floor(state.elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(state.elapsed % 60)).padStart(2, '0');
  ctx.fillStyle = P.text;
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('TIME  ' + mm + ':' + ss + '      CLICKS  ' + state.clicks + '      SYSTEMS  ' + restoredCount(state) + '/3', 640, 300);
  // Event log.
  ctx.fillStyle = P.textDim;
  ctx.font = '14px sans-serif';
  const lines = state.log.slice(-4);
  lines.forEach((ln, i) => ctx.fillText('✓  ' + ln, 640, 344 + i * 26));
  if (win) {
    ctx.fillStyle = P.screenGlow;
    ctx.font = 'italic 16px sans-serif';
    ctx.fillText('“All three systems green. Deadlight lives because you woke up.” — MIRA', 640, 480);
  }
  // Restart button.
  const pulse = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.fillStyle = 'rgba(57,213,232,' + (0.14 + pulse * 0.1) + ')';
  rr(ctx, 490, 540, 300, 56, 12);
  ctx.fill();
  ctx.strokeStyle = P.screenGlow;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(win ? '↻  PLAY AGAIN' : '↻  TRY AGAIN', 640, 576);
  ctx.fillStyle = P.textDim;
  ctx.font = '12px sans-serif';
  ctx.fillText('3 rooms · 15 hotspots · 4 tools · 1 remembering AI', 640, 640);
}

// ---- top-level render ------------------------------------------------------

export function render(ctx, state, ui, t) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') {
    drawTitle(ctx, state, t);
    return;
  }
  drawRoom(ctx, state, t);
  drawCharacter(ctx, state, t);
  drawHotspots(ctx, state, ui, t);
  // Power-out darkness: a flickering gloom over the scene (not over HUD).
  if (!state.systems.power) {
    const f = flickerLevel(t);
    ctx.fillStyle = 'rgba(2,6,12,' + (0.42 * (1 - f) + 0.18).toFixed(3) + ')';
    ctx.fillRect(0, SCENE_TOP, VIEW_W, SCENE_BOTTOM - SCENE_TOP);
    // Emergency red wash, pulsing slowly.
    ctx.fillStyle = 'rgba(255,60,60,' + (0.05 + 0.03 * Math.sin(t * 1.4)).toFixed(3) + ')';
    ctx.fillRect(0, SCENE_TOP, VIEW_W, SCENE_BOTTOM - SCENE_TOP);
  }
  drawHUD(ctx, state, t);
  drawDialogue(ctx, state);
  drawInventory(ctx, state, ui);
  // Hover tooltip near the cursor.
  if (ui.hover && ui.mouse) {
    const h = roomOf(state).hotspots.find((x) => x.id === ui.hover);
    if (h) {
      ctx.font = '12px sans-serif';
      const w = ctx.measureText(h.hint).width + 18;
      const tx = Math.max(8, Math.min(VIEW_W - w - 8, ui.mouse.x + 14));
      const ty = Math.max(SCENE_TOP + 8, Math.min(SCENE_BOTTOM - 30, ui.mouse.y + 16));
      ctx.fillStyle = 'rgba(10,25,38,0.95)';
      rr(ctx, tx, ty, w, 22, 11);
      ctx.fill();
      ctx.strokeStyle = P.panelEdge;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = P.text;
      ctx.textAlign = 'left';
      ctx.fillText(h.hint, tx + 9, ty + 15);
    }
  }
  if (state.screen === 'win') drawEnd(ctx, state, t, true);
  if (state.screen === 'lose') drawEnd(ctx, state, t, false);
}
