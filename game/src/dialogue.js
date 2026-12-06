// Deadlight Station — MIRA's dialogue.
// One job: every line the station AI says, chosen by what the player has
// already done. MIRA remembers: trying comms with no power, poking the
// sparking conduit, and the order systems come back all change what she says.

import { flag, say } from './state.js';

const LINES = {
  greet:
    "Rook. You're awake — good. Solar flare fried the grid while you slept. " +
    'Three systems down: power, oxygen, comms. And the pipe in Engineering ' +
    'is venting our air. No pressure.',
  greetAgain:
    'Still me, still here. Three systems, Rook. Power, oxygen, comms — ' +
    'in that order if you can manage it.',
  powerHint:
    'The breaker in Engineering is missing its fuse. The storage locker ' +
    'on this deck had a spare — did you look?',
  powerFixed:
    'Lights! I forgot what the deck looks like lit. One down, two to go. ' +
    'The pipe is still venting, Rook — air first, then the dish.',
  oxygenFixed:
    'Air holding steady. You did that with tape and stubbornness. ' +
    'Now the comms array — the console needs its nav chip.',
  commsFixed:
    'Relay K-7 answers! Signal locked at bearing 147. We are not alone ' +
    'out here anymore. You did it, Rook. All three systems green.',
  triedCommsNoPower:
    "Dead console. Power first, Rook — I can't shout into the dark on an " +
    'empty battery. Fix the breaker in Engineering.',
  triedBreakerNoFuse:
    'The breaker is missing its fuse. Check the storage locker on the ' +
    'Command Deck — I logged a spare there before the flare.',
  fuseSeated:
    'Fuse seated. Now flip the breaker, Rook. Big red switch. Try not ' +
    'to enjoy it too much.',
  triedPipeNoTape:
    'The pipe is venting our air into space. I need sealant tape on that ' +
    'split — the tool cabinet in Engineering should have a roll.',
  pipeTaped:
    'Tape holds — for now. It still weeps. Torque the valve shut with ' +
    'the wrench and the leak is done.',
  triedPipeTapedNoWrench:
    'Taped, but it still weeps. The valve needs a wrench, Rook. ' +
    'The tool rack on the Command Deck had one.',
  conduitPoked:
    'You poked the sparking conduit. Brave. Or lucky. The wires are live ' +
    'until the grid is stable — leave them alone.',
  conduitPokedAgain:
    'Again? The conduit is still live, Rook. I am logging this as ' +
    '"electrical curiosity". Twice.',
  conduitCalm:
    'The conduit hums quietly now. Grid stable. See? Much better than ' +
    'poking it.',
  chipInserted:
    "Nav chip in. The console knows where relay K-7 is now — bearing 147. " +
    'Turn the dish dial to 147 and hold it there.',
  dishWeak:
    'Signal weak. The dish is pointing at cold rock. The captain wrote ' +
    'the bearing in his note — 147.',
  dishClose:
    'There — the signal is climbing. A little more. 147, Rook. Hold it.',
  dishLocked:
    'LOCK. Relay K-7 answers! Comms are back. Say hello to the void, Rook.',
  win:
    'All three systems green. Deadlight lives because you woke up. ' +
    'I have already told relay K-7 you are insufferable. — MIRA',
  lose:
    'Oxygen... gone. I am sorry, Rook. The station goes dark with you.',
  lockerEmpty:
    'Empty. Just dust and a dead flashlight. The fuse is already in ' +
    'your hands, Rook.',
  deskEmpty:
    "The captain's note again: 'Relay K-7, bearing 147. If the flare " +
    "takes the grid, the dish is the way home.' He was right.",
  wrenchGone:
    'Empty hooks. The wrench is with you — try not to lose it in a vent.',
  tapeGone:
    'Empty shelf. The tape roll is in your kit, Rook.',
  pipeSealed:
    'Sealed tight. Air is ours again.',
  antennaBefore:
    'Through the glass: the dish, frozen mid-turn, and a lot of stars ' +
    'that do not care. Fix the console and it will care.',
  antennaAfter:
    'The dish glints — relay K-7 answers. Somewhere out there, someone ' +
    'just heard Deadlight say hello.',
  logRead:
    "Signal log: 03:12 flare hit. 03:13 grid down. 03:14 captain's last " +
    "entry — 'wake Rook'. That was you. No pressure.",
  wrongTool:
    'That will not help there, Rook.',
  nothingHere:
    'Nothing to do here. The station is patient. I am less so.',
};

// Pick MIRA's line for a moment, from what she remembers.
export function miraLine(state, moment) {
  switch (moment) {
    case 'greet':
      return LINES.greet;
    case 'greetAgain':
      return LINES.greetAgain;
    case 'powerFixed':
      return LINES.powerFixed;
    case 'oxygenFixed':
      return LINES.oxygenFixed;
    case 'commsFixed':
      return LINES.commsFixed;
    case 'conduit':
      if (state.systems.power) return LINES.conduitCalm;
      if (flag(state, 'conduitPokedTwice')) return LINES.conduitPokedAgain;
      return LINES.conduitPoked;
    case 'hint': {
      // Idle hint: point at the next unsolved problem.
      if (!state.systems.power) return LINES.powerHint;
      if (!state.systems.oxygen) return LINES.triedPipeNoTape;
      if (!state.systems.comms) return LINES.chipInserted;
      return LINES.win;
    }
    default:
      return LINES[moment] || LINES.nothingHere;
  }
}

// Say a MIRA line (by moment key) into the dialogue bar.
export function miraSay(state, moment) {
  return say(state, 'MIRA', miraLine(state, moment));
}

// Rook's own lines — short, dry, his.
export function rookSay(state, text) {
  return say(state, 'ROOK', text);
}
