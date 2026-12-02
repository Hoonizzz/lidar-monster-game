# GSAPP characters and golden blueprint clues

Production starts `Game({studio:true})`. One of AAD / AUD / RED / CDP is
human-controlled, and the other three have independent AI navigation,
perception and memories. All four have identical clue discovery/collection,
escape, health, pulse, potion and rescue abilities. Legacy finder/healer
mode remains available to existing rule fixtures, but is not used by the UI.

Character assets: `gsapp_characters/{AAD,AUD,RED,CDP}.glb` and the corresponding
`_points.npy`. The supplied models have separate rigid body parts but no
animation clips or skin. Procedural articulation uses their original bind
positions, shoulder/elbow/hip/knee/ankle pivots, measured movement distance,
smoothed velocity and yaw. It includes planted feet, running lean, breathing,
head motion and turn banking. Body parts and held props share transforms:
AAD's set square and RED's case follow the right hand; AAD's tube and bag
follow the torso; AUD's city and CDP's laptop stay in their carrying poses.

All character surfaces render with light-gray GL_POINTS. Point samples are
assigned to the actual GLB part surface before articulation. A scan records
local sample identities per viewer, so sampled points move with the character
instead of leaving static body blobs. Nearest GLB triangle hits and an invisible
depth pass keep unsampled surfaces and objects behind walls hidden. First-person
avatars are excluded from their own camera, but appear to the other agents.

Collision: the certified Map2 capsule/ground controller is supplemented with
radial contacts taken from each GLB's torso, pelvis and head triangles. Props
are nonblocking attachments; a briefcase or city model cannot trap its owner
in a narrow doorway. The same check runs for human and AI movement. Existing
failed-edge rerouting and collision-checked recovery remain in use.

The clue uses `forgotten_blueprint.glb` with the exact 6,000 positions in
`forgotten_blueprint_points.npy`; matching `forgotten_blueprint_yellow.ply`
is checked at load. Base point color is **#FFD54A**, core size **1.5 CSS px**,
placement offset **0.25 m**, bobbing **±0.08 m / 2.5 s**, rotation **8 s**.
The existing 1.4x clue scale preserves the rolled-paper/ribbon silhouette.
Once a viewer discovers the clue through LiDAR, its complete 6,000-point
cloud remains available until collection, independently of the environment's
point eviction budget. Walls still occlude it. A low-opacity halo and alpha
pulse supply the glow without a visible mesh. Collection freezes world-space
particle origins, disperses them with seeded velocities, and fades them out
over two simulation seconds. Reset clears discovery, masks and particle bursts.

Fixed character/clue buffers are separate from the 60,000-point environment
scan history. Raycasts have a bounding-sphere rejection before per-part BVHs;
depth geometry and point buffers are shared/reused. No visible triangle pass
is added, and existing monster effects and controls remain in place.

## Validation

`node --test nightmare.test.js nightmare-audio.test.js nightmare-map.test.js nightmare-entities.test.js nightmare-studio.test.js`

The studio tests cover exact clue parameters, persistent discovery, particle
dispersal/fade, all four selections, equal abilities, sample privacy, articulated
accessories, mesh body contacts and all four characters traversing the actual
Map2 staircase in both directions.

`node tools/simulate-entities.cjs` runs the real map with all four studio
characters and their GLB body colliders. Seeds 42 / 185749 / 20261201 each ran
180 seconds: zero sampled wall/body penetrations; survivor requested-movement
stalls at most 2 seconds, monster stalls at most 1.9 seconds. Each run collected
one clue during that period. Inactive/captive waiting is not classified as a
movement stall. This is a finite regression
sample, not a guarantee for every possible player interaction.

`node tools/qa-studio.cjs` writes `qa-studio.html` and `.qa-game.js`.
Serve with `node tools/qa-server.cjs`, then open
`http://127.0.0.1:5500/qa-studio.html?mode=blueprint` (also `characters`,
`burst`, `selection`). The fixture records pass/error information on the body
element, checks all four selections, and renders with the production shaders.
Chrome validation passed the 6,000-particle clue, persistent visibility,
collection fade and all three simultaneously visible AI point clouds with
no WebGL errors. It exposes no debug API in the production game.

## Exit and holding-area signs

`nightmare-landmarks.js` splits `Exit_and_Bin.glb` into the emergency-exit
parts and the waste-bin parts, recenters each icon, and samples 4,000 points
per sign. The signs float above the original exit/bin trigger locations and
face the viewer. A locked exit is amber, an unlocked exit is green, and the
holding-area sign is pink. Discovery persists per viewer after a valid LiDAR
scan; the existing perception memory can also identify a known waypoint.

These signs are visual-only: no collision collider, no blocking scan surface,
no triangle depth pass, and no depth writes. Physical world geometry still
occludes them. Exit, capture, holding and rescue triggers stay in the rule
engine at their original locations. Signs never affect navigation or sight.

Validation: add `nightmare-landmarks.test.js` to the test command. For Chrome,
`node tools/qa-landmarks.cjs` generates `qa-landmarks.html` using the existing
local QA server. It verifies both point clouds, scan-ray transparency and
walking through a locked exit sign with no WebGL errors.

Damage feedback is separate from heartbeat: confirmed `hit` events for the
viewed player trigger a 0.85-second red edge gradient and a subtle 0.32-second
canvas shake. It never changes world coordinates or aim. Invulnerable hits and
other players' damage do not trigger it; restarting/changing view clears it.
Reduced-motion preferences disable shake while retaining the damage flash.
`node tools/qa-feedback.cjs` generates the browser fixture `qa-feedback.html`.
