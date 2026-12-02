# LiDAR entity integration

Runtime assets remain at the repository root: `lidar_monster.glb`,
`lidar_monster.ply`, `lidar_monster_points.npy`, and `forgotten_blueprint.glb`.
Other similarly named assets are not substituted automatically.

`nightmare-entities.js` reads glTF triangle geometry into per-part BVHs.
The monster keeps all 12 original parts and the blueprint keeps all 7.
PLY/NPY points aim scan rays; they never reveal surfaces directly. Both
random scanner rays and targeted rays share the closest-hit test against
the real map, monster and other entities. No torso/head sphere substitute
is used. Only GL_POINTS produce visible pixels. An invisible depth pass
prevents remembered points and trails from appearing through nearer walls
or the monster's currently occluding surfaces.

Each viewpoint owns a bounded 9,000-point monster trail, storing immutable
world positions and simulation timestamps. Brightness decays over 3 seconds;
pause also pauses trail aging. Pursuit smoothly changes white to red, adds
small jitter and forward tilt. Separate arm/claw parts contract according
to side-wall clearance. The player and AI still use Map2's certified layered
navigation and physical staircase controller. There is no teleport recovery.

The monster has idle, patrol, investigate, chase and search perception states.
It investigates recent nearby movement, chases visible survivors and searches
the last known location after losing sight. Each collected blueprint adds
15% to base speed and 2 m to sight, and reduces attack cooldown. Detection
still applies the existing 1.2x chase multiplier. Collecting the third clue
opens the exit and starts the final pursuit, broadcasting the collector's
location once; it does not continuously disclose players through walls.

Audio preserves heartbeat/pickup sounds and adds distance/occlusion-attenuated
stereo footsteps from other moving survivors and a low-frequency monster
presence sound. Muting/pausing suppresses new sounds. No recurring clue beep.

Validation: `node --test nightmare.test.js nightmare-audio.test.js nightmare-map.test.js nightmare-entities.test.js`.
For repeatable real-map stress tests: `node tools/simulate-entities.cjs`.
The three 180-second runs (seeds 42, 185749, 20261201) had no sampled body/wall
penetration. Monster travel was 150.40 / 125.63 / 153.20 m; maximum requested
movement stalls were 0.2 / 1.9 / 0.2 seconds. Survivor stalls never exceeded
2 seconds. These finite samples are a regression check, not a guarantee for
every possible player interaction. Existing tests also cover both staircase
directions, failed-edge recovery and layered-floor separation.

Browser QA: `node tools/qa-entities.cjs` generates a temporary fixture;
`node tools/qa-server.cjs` serves it at `http://127.0.0.1:5500/qa-entities.html`.
The fixture records results in `body[data-qa-result]` and errors in
`body[data-qa-error]`; it freezes animation scheduling, aims at a real clear
Map2 location, validates scanned monster points, red pursuit, 3-second expiry,
and GL error state. It never modifies the production game's public API.
