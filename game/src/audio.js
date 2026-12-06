// Deadlight Station — sound, synthesized, no audio assets.
// One job: every blip, chime and hum the game makes, built with the
// Web Audio API at run time. Nothing is fetched, nothing is stored.

let ctx = null;
let humNodes = null;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, gainValue, when = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(gainValue, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sounds = {
  unlock() {
    ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  },
  click() {
    tone(660, 0.07, 'square', 0.04);
  },
  select() {
    tone(520, 0.06, 'sine', 0.05);
    tone(780, 0.08, 'sine', 0.05, 0.05);
  },
  walk() {
    tone(300, 0.05, 'triangle', 0.03);
  },
  act() {
    tone(440, 0.09, 'sine', 0.05);
  },
  use() {
    tone(520, 0.08, 'sine', 0.05);
    tone(660, 0.08, 'sine', 0.05, 0.07);
    tone(880, 0.12, 'sine', 0.05, 0.14);
  },
  success() {
    tone(523, 0.12, 'sine', 0.06);
    tone(659, 0.12, 'sine', 0.06, 0.1);
    tone(784, 0.2, 'sine', 0.06, 0.2);
  },
  alarm() {
    tone(220, 0.16, 'square', 0.04);
    tone(180, 0.16, 'square', 0.04, 0.18);
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'sine', 0.06, i * 0.12));
  },
  lose() {
    [330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.06, i * 0.2));
  },
};

// Low ambient hum while playing (started on first interaction).
export function startHum() {
  const ac = ensure();
  if (!ac || humNodes) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = 55;
    gain.gain.value = 0.015;
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    humNodes = { osc, gain };
  } catch {
    humNodes = null;
  }
}

export function stopHum() {
  if (!humNodes) return;
  try {
    humNodes.osc.stop();
  } catch {
    // Already stopped.
  }
  humNodes = null;
}
