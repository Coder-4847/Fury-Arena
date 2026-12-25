# Ironwake

A 3D giant-robot fighting game: robots against robots, and robots against kaiju. Every machine, creature, sign and sound is original and generated in code with Three.js.

**Status: Phase 1 of 6.** You can pilot Meridian Vow through a living harbour city. There is no combat yet.

## Run it

`npm start`, then open http://127.0.0.1:4173. There is no build step.

| Action | Keyboard | Gamepad |
|---|---|---|
| Move | W A S D | Left stick |
| Run | Shift | L3 or RT |
| Jump, hold for jets | Space | A |
| Thruster dash | Q | B |
| Look / zoom | Mouse or arrows / wheel | Right stick |
| Camera (chase, shoulder, street) | V | View |
| Weather / horn / headlamps | T / H / L | D-pad up / Y / LB |
| Pause | Esc or P | Menu |

Touch controls appear on phones and tablets.

## Phases

1. **3D foundation** (done): renderer, weather, camera, giant movement, city, Meridian Vow
2. Combat: jabs, crosses, hooks, uppercuts, slams, kicks for light frames, grabs, powers, sparks, AI, first kaiju
3. Destruction: collapsing buildings, falling through them, picking them up, fleeing crowds
4. Full roster: every robot and kaiju, limbs that break off
5. Arenas and finishers
6. Modes, polish and launch

## Code map

- `src/data`: fighters, weight classes, strike lists. Each fighter spends the same 30 stat points; only light and medium robots can kick.
- `src/mech`: `kit.js` (chamfered plates), `materials.js` (worn paint), `meridian.js` (the model), `mech.js` (physics, procedural walk, leg IK)
- `src/world`: `layout.js` (city plan and collision, no rendering), `city.js` (facades, streets, traffic)
- `src/render`: view and camera, atmosphere, effects, textures
- `tests`: `npm test`. `tools/shots.mjs` and `tools/check-ui.mjs` drive the real game in headless Chromium.

Three.js is MIT licensed. Big Shoulders Display and Barlow are under the OFL. Licences sit beside the files in `vendor`.
