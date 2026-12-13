# Lowtide Banner

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/akdeaso/best-turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/akdeaso/best-turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

An original turn-based tactics game for the browser, made for the make.fun
bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

**Every third round, the tide takes the low ground.** Five banner-bearers —
a knight, an archer, an ember mage, a tide cleric and a fen scout — fight the
drowned host across three maps that end: The Shallows, Emberwood Crossing and
The Drowned Throne. Units act in speed order on an 11×8 grid: blue tiles are
the active unit's move, red enemies are in weapon range, and the panel reads
the combat forecast (damage, hit, crit, counterattack) before you commit.
Emberwood gives cover, high ground stretches bows and staves, tide shrines
mend, and the pale tideflats warn one round and flood the next — stand low
when the tide turns and you pay 4 HP. Each hero carries a named ability on a
cooldown (Banner Cleave, Piercing Reed, Ember Nova, Returning Tide, Undertow
Step), gains XP and levels between maps, and the enemy commander scores every
destination for kills, cover and dry feet. Press **D** to light the danger
zone: every tile an enemy can strike next activation.

![Wren lines up a shot: move tiles, strike range, turn order and combat forecast](screenshots/1-cover.jpg)

| Danger zone as the tide floods | Ember Nova over the Drowned Warden | The banner stands |
| --- | --- | --- |
| ![Flooded tideflats and the enemy danger zone](screenshots/2-danger.jpg) | ![Ilsa targets a 3x3 Ember Nova on the boss and his guard](screenshots/3-boss.jpg) | ![Campaign victory: all five heroes standing](screenshots/4-victory.jpg) |

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server, e.g. `node serve.ts`). No network, no build step, no assets to load.

- **Click** blue tiles to move, red enemies to strike, units to inspect
- **Arrow keys** move the cursor · **Enter** confirms
- **Q** ability · **W** wait · **D** danger zone · **M** sound · **Esc** cancel · **R** restart

## How it is built

Plain ES modules under `game/src/`, one job each: `config.js` (terrain, ten
unit classes, three campaign maps), `engine.js` (Dijkstra pathfinding over
terrain costs, combat forecasts, the three-round tide cycle, the enemy
commander's scoring, danger-zone computation), `render.js` (the tide-washed
battlefield, cloaked unit sprites, move/strike overlays, turn-order ribbon,
command panel), `audio.js` (synthesized tide bells, bowstrings and ember
crackle — no audio files), `shots.js` (deterministic screenshot states) and
`main.js` (turn flow, input, animation, campaign progression). `main.ts`
hands `game/` and `screenshots/` in with a dossier built by
`vendor/makefun-game.ts`.

MIT licensed. All names, art, sounds and mechanics are original to this entry.
