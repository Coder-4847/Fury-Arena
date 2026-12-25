# Ironwake

A 3D giant-robot fighting game: robots against robots, and robots against kaiju. Every machine, creature, sign and sound is original and generated in code with Three.js.

**Play it: https://coder-4847.github.io/Fury-Arena/**

Ten robots to drive and twelve kaiju to fight, each with its own body, stats and powers. Arms, heads, tails, wings and necks tear off, four arenas break, and a fighter on its last legs can be finished: heart torn out, core pulled, head smashed, shot point blank or mauled.

## Modes

- **Single fight**: any robot against any kaiju or robot, in any arena, at three difficulties. Pick "Nobody" to roam and wreck things.
- **Campaign**: twelve kaiju in order, ending with The Undertow. Progress is saved in the browser.
- **Survival**: damage carries over between fights, with partial repairs. The boss turns up every tenth round.
- **Demolition**: two minutes to level as much as possible.
- **Two players**: robots only, on one screen. Player two uses a gamepad, or arrows to move and the number pad: 4 5 6 punch, heavy, kick; 0 block; Enter grab; 7 8 9 jets, dash, finish; 1 2 3 powers; + run.
- **Training**: nine short lessons.

## Run it

`npm start`, then open http://127.0.0.1:4173. There is no build step.

| Action | Keyboard and mouse | Gamepad |
|---|---|---|
| Move / run | W A S D / Shift | Left stick / hold RT or click L3 |
| Jets / dash | Space / Q | A / RB |
| Punch string (jab, cross, hook, uppercut) | J or left click | X |
| Heavy (overhead slam, body blow after a punch, uppercut with S) | K or right click | Y |
| Kick string (front, roundhouse, axe; low sweep with S). Heavy frames headbutt and ground pound instead | L | B |
| Shoulder charge / flying knee | Run + J / run + L | Run + X / run + B |
| Backhand | A or D + J | Side + X |
| Block, or tap late to parry | F | LB |
| Grab and throw | U | LT |
| Tear up a building, then smash / throw it | U facing it, then J / U | LT, then X / LT |
| Finish a reeling opponent. S or a side picks another ending | X | D-pad down |
| Shake it off when you are the one reeling | Mash any attack | Mash any attack |
| Crash through a wall | Run or dash into it | Run or dash into it |
| The three powers of whichever robot you drive | 1 / 2 / 3 | D-pad left / up / right |
| Lock on / camera | E / V | R3 / View |
| Weather / headlamps / horn | T / N / H | |
| Pause and move list | Esc or P | Menu |

Touch controls appear on phones and tablets. Any controller works, in fights and in menus, and every button can be changed under Controller on the title screen. Browsers only show a controller after you press a button on it.

## Phases

1. **3D foundation** (done): renderer, weather, camera, giant movement, city, Meridian Vow
2. **Combat** (done): 14 strikes, blocks, parries, throws, three powers, armour that tears off, AI, first kaiju
3. **Destruction** (done): collapsing buildings, falling through them, picking them up, fleeing crowds
4. **Full roster** (done): 10 robots, 12 kaiju, 55 powers, limbs that break off
5. **Arenas and finishers** (done): suburbs, mountain pass and countryside beside the city, five finishing moves
6. **Modes, polish and launch** (done): six modes, saved progress, soundtrack, two-player camera, automatic graphics scaling

## Code map

- `src/data`: fighters, weight classes, strike lists. Each fighter spends the same 30 stat points; only light and medium robots can kick.
- `src/data/modes.js` (modes, campaign, survival order, scoring, lessons, no rendering), `src/combat/coach.js` (training)
- `src/core/score.js` (the soundtrack), `audio.js` (every other sound), `src/ui/padnav.js` (menus by gamepad)
- `src/mech`: `kit.js` (chamfered plates), `materials.js` (worn paint), `meridian.js` (the first model), `forge.js` (the shared parts shop), `heavies.js` and `strikers.js` (the other nine), `mech.js` (physics, procedural walk, leg IK)
- `src/data/styles.js`: every fighter's favourite strings and its temper, which decides how it moves between eight moods (press, stalk, bait, rush, flank, zone, rest, retreat). `tools/variety.mjs` measures repetition and knockdowns
- `src/core/pad.js`: controller layouts and rebinding
- `src/combat`: `fight.js` (rules, no rendering), `powers.js` (every power as rules), `ai.js` (opponent and pathfinding), `motion.js` (strike paths to limb targets), `duel.js` (staging)
- `src/world/ruin.js`: how buildings fail (support, load, toppling), no rendering; `breakage.js` draws it; `crowd.js` is the people
- `src/render/wreckage.js`: debris, dust, fires
- `src/kaiju`: `flesh.js` (skinned bodies, wounds), `harrowmaw.js`, `beast.js` (four-legged movement), `brute.js` (upright kaiju), `sculpt.js` (the shared flesh tools), `beasts.js` and `brutes.js` (the other eleven)
- `src/world`: `layout.js` (city plan and collision, no rendering), `city.js` (facades, streets, traffic)
- `src/world/places.js` (plans and land for the other arenas, no rendering), `wilds.js` (forests, turbines, pools, animals)
- `src/data/finishers.js` (timing of each finisher), `src/render/finale.js` (staging and camera)
- `src/render`: view and camera, atmosphere, effects, textures; `spectacle.js` (how powers look), `sever.js` (taking limbs off and putting them back)
- `tests`: `npm test`. `tools/ladder.mjs` measures win rates and writes `src/data/trim.js`. `tools/shots.mjs`, `tools/powers.mjs`, `tools/lineup.mjs`, `tools/finish.mjs`, `tools/soak.mjs` and `tools/check-ui.mjs` drive the real game in headless Chromium.

Three.js is MIT licensed. Big Shoulders Display and Barlow are under the OFL. Licences sit beside the files in `vendor`.
