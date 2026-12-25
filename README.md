# Ironwake

A 3D giant-robot fighting game: robots against robots, and robots against kaiju. Every machine, creature, sign and sound is original and generated in code with Three.js.

**Status: Phase 4 of 6.** Ten robots to drive and twelve kaiju to fight, each with its own body, stats and powers. Arms, heads, tails, wings and necks tear off, and it all happens in a harbour city that breaks.

## Run it

`npm start`, then open http://127.0.0.1:4173. There is no build step.

| Action | Keyboard and mouse | Gamepad |
|---|---|---|
| Move / run | W A S D / Shift | Left stick / L3 or RT |
| Jets / dash | Space / Q | A / RB |
| Punch string (jab, cross, hook, uppercut) | J or left click | X |
| Heavy (overhead slam, body blow after a punch, uppercut with S) | K or right click | Y |
| Kick string (front, roundhouse, axe; low sweep with S). Heavy frames headbutt and ground pound instead | L | B |
| Shoulder charge / flying knee | Run + J / run + L | Run + X / run + B |
| Backhand | A or D + J | Side + X |
| Block, or tap late to parry | F | LB |
| Grab and throw | U | LT |
| Tear up a building, then smash / throw it | U facing it, then J / U | LT, then X / LT |
| Crash through a wall | Run or dash into it | Run or dash into it |
| The three powers of whichever robot you drive | 1 / 2 / 3 | D-pad left / up / right |
| Lock on / camera | E / V | R3 / View |
| Weather / headlamps / horn | T / N / H | D-pad down for lamps |
| Pause and move list | Esc or P | Menu |

Touch controls appear on phones and tablets.

## Phases

1. **3D foundation** (done): renderer, weather, camera, giant movement, city, Meridian Vow
2. **Combat** (done): 14 strikes, blocks, parries, throws, three powers, armour that tears off, AI, first kaiju
3. **Destruction** (done): collapsing buildings, falling through them, picking them up, fleeing crowds
4. **Full roster** (done): 10 robots, 12 kaiju, 60+ powers, limbs that break off
5. Arenas and finishers
6. Modes, polish and launch

## Code map

- `src/data`: fighters, weight classes, strike lists. Each fighter spends the same 30 stat points; only light and medium robots can kick.
- `src/mech`: `kit.js` (chamfered plates), `materials.js` (worn paint), `meridian.js` (the first model), `forge.js` (the shared parts shop), `heavies.js` and `strikers.js` (the other nine), `mech.js` (physics, procedural walk, leg IK)
- `src/combat`: `fight.js` (rules, no rendering), `powers.js` (every power as rules), `ai.js` (opponent and pathfinding), `motion.js` (strike paths to limb targets), `duel.js` (staging)
- `src/world/ruin.js`: how buildings fail (support, load, toppling), no rendering; `breakage.js` draws it; `crowd.js` is the people
- `src/render/wreckage.js`: debris, dust, fires
- `src/kaiju`: `flesh.js` (skinned bodies, wounds), `harrowmaw.js`, `beast.js` (four-legged movement), `brute.js` (upright kaiju), `sculpt.js` (the shared flesh tools), `beasts.js` and `brutes.js` (the other eleven)
- `src/world`: `layout.js` (city plan and collision, no rendering), `city.js` (facades, streets, traffic)
- `src/render`: view and camera, atmosphere, effects, textures; `spectacle.js` (how powers look), `sever.js` (taking limbs off and putting them back)
- `tests`: `npm test`. `tools/ladder.mjs` measures win rates and writes `src/data/trim.js`. `tools/shots.mjs`, `tools/powers.mjs`, `tools/lineup.mjs`, `tools/soak.mjs` and `tools/check-ui.mjs` drive the real game in headless Chromium.

Three.js is MIT licensed. Big Shoulders Display and Barlow are under the OFL. Licences sit beside the files in `vendor`.
