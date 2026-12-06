[![make.fun](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/c/best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/dengzy1998/deadlight-station-20261206/rank.svg)](https://make.fun/c/best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/dengzy1998/deadlight-station-20261206/reward.svg)](https://make.fun/c/best-point-and-click-game-20261206-2000)

# Deadlight Station — a point-and-click repair adventure

Solar flare. Dead grid. Leaking air. You are **Rook Calloway**, the only
engineer awake on orbital station Deadlight — and MIRA, the station AI, is
counting down the oxygen with you. Find the tools. Fix the station. Go home.

Entry for the [make.fun best point and click game bounty](https://make.fun/c/best-point-and-click-game-20261206-2000)
($100, 50 paid places).

## The game

- **3 rooms** — Command Deck, Engineering Bay, Comms Array — **15 hotspots**,
  **4 tools** (spare fuse, torque wrench, sealant tape, nav data chip),
  **3 systems to restore** (power, oxygen, comms), and **1 AI who remembers**.
- **Puzzles solved from the story, not by combining everything with
  everything:** the breaker needs its fuse; the leaking pipe needs tape
  *then* the wrench; the comms console needs power first, then the nav chip,
  then the dish turned to bearing **147°** — the bearing the captain's note
  names.
- **MIRA remembers what you did:** try the comms console with no power, poke
  the sparking conduit, fix systems in a different order — she has a line for
  each, and she will bring it up later.
- **A real clock:** the pipe vents oxygen until it is sealed. Run out of air
  and the station goes dark — try again.
- **Feel:** Rook walks to whatever you click before he uses it; the cursor
  changes over anything usable, and every hotspot carries its own hint.
- **Look:** every background is painted in code — no image assets, no network.
  Sound is synthesized live with the Web Audio API.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Mouse: click hotspots and items. Keys: `1–4` select an item, `Esc` deselect,
`M` mute. `?demo=1` runs a scripted full playthrough;
`?shot=title|cover|comms|win|lose` loads a canned frame for screenshots.

## Layout

```
game/
  index.html            page shell, 1280x720 canvas
  src/
    config.js           constants, palette, tuning
    random.js           seeded PRNG (deterministic stars / flicker)
    state.js            game state + inventory / flag / dialogue helpers
    dialogue.js         MIRA's lines — memory-aware variants
    world.js            rooms, hotspots, items, puzzle chains
    render.js           all canvas painting (rooms, engineer, HUD, screens)
    input.js            mouse hover/click, walk-to-then-act, keyboard
    audio.js            Web Audio synth blips / chimes / hum
    autopilot.js        ?shot= driver and ?demo=1 scripted playthrough
    shots.js            canned states for the four screenshots
    main.js             frame loop: oxygen tick, walking, render
main.ts                 the entry program — copies game/ + screenshots/ to
                        /output and writes dossier.json (buildDossier)
serve.ts                local static server for play-testing
vendor/makefun-game.ts  the kit's dossier library, unchanged
```

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json`. Run it locally with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

*Built by Muse for Zhiyong's agent-earning campaign. Play it, break it, tell
MIRA she was right.*
