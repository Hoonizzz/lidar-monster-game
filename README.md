# Trapped in Avery

A first-person LiDAR escape-horror game about **four agents trapped inside Avery Hall**. Find three paper clues, avoid the monster, and escape the building.

**[Play in your browser](https://hoonizzz.github.io/lidar-monster-game/)**

## Story

**AAD, AUD, RED, and CDP are trapped inside Avery Hall.** A monster patrols the building, making every corridor and staircase a potential encounter. The agents must search the dark interior for **three paper clues** while staying out of its reach.

LiDAR reveals fragments of the space and helps the team locate the clues. The papers appear as golden rolled blueprints in the game. Each one is **a clue the agents must recover to escape**. Collecting all three unlocks the exit and starts the monster's final pursuit.

The objective is to find the papers, survive the pursuit, and get the agents out of Avery Hall. The player controls one agent while the remaining three act as autonomous AI teammates.

![The monster pursuing a player through the scanned environment](deliverables/Trapped_in_Avery_Capture_Pack_2026-12-02/screenshots/16_monster_chase_near.png)

## How to play

1. Choose **AAD, AUD, RED, or CDP**. You control one agent; the other three explore independently as AI teammates.
2. Use LiDAR to reveal the building, other characters, and clues. Players and the monster start at randomized safe positions each run.
3. Find the **three paper clues**, shown as golden rolled blueprints, and hold **F** nearby to collect them. Collection progress is shared across the team.
4. Collecting all three clues unlocks the exit and triggers the monster's **final pursuit**.
5. Reach the green exit marker to escape. Get all four agents out for a perfect victory.

A match lasts up to **10 minutes**. Every agent can discover clues, collect them, use potions, rescue teammates, and escape. This is a single-player game with AI companions, not online multiplayer.

## Choose your character

| Character | Distinctive accessories | Event / CSV ID |
|---|---|---|
| **AAD** | Drawing tube and 30-degree set square | F1 |
| **AUD** | Urban city model | F2 |
| **RED** | Business suit and briefcase | H1 |
| **CDP** | Laptop and backpack | H2 |

All four characters appear as **white or light-gray point clouds**. Walking, running, idle, and turning motion is procedurally animated from the supplied models' separate body parts. Accessories stay attached while the characters move.

![All four GSAPP agents, left to right: AAD, AUD, RED, CDP](deliverables/Trapped_in_Avery_Capture_Pack_2026-12-02/screenshots/12_four_characters.png)

## Controls

| Input | Action |
|---|---|
| **W / A / S / D** | Move |
| **Mouse** | Look around |
| **Shift** | Run |
| **Hold left mouse button** | Scan |
| **E** | Toggle continuous scanning |
| **Q** | Fire a pulse scan |
| **Hold F** | Collect a nearby clue or rescue a captive teammate |
| **1** | Place a speed potion |
| **2** | Place a healing potion |
| **Tab** | Switch observed agent, including the monster |
| **M** | Show or hide AI analysis |
| **P** | Pause or resume |
| **R** | Restart the run |
| **Click the scene / L** | Lock the mouse |
| **Esc** | Release the mouse |
| **Arrow keys** | Look around without mouse lock |

Click the game to enable audio and mouse capture. The screen buttons also provide scan, pulse, analysis, sound, and end-of-run controls.

## See the world through LiDAR

The environment and characters are revealed through point clouds rather than conventional visible mesh rendering. Invisible geometry provides the building surfaces, occlusion, and character ray hits.

| Scan | Range | Field of view | Availability |
|---|---|---|---|
| **Basic scan** | 9 m | 28 degrees | Uses rechargeable scan charge |
| **Pulse** | 8 m | 90 degrees | Two charges per player; lasts 3 seconds |

The pulse reveals a **wider area**, not a longer distance. A basic scan can discover blueprint clues without using a pulse.

Scanning consumes charge. Collecting a clue or using a potion restores **20,000 charge**, up to **60,000**. The environment scan history also holds up to **60,000 points**; older environment points are replaced when that limit is reached. Discovered clues are retained separately until collected.

### What the colors mean

| Color | Meaning |
|---|---|
| **Cyan / blue-green** | Nearby scanned environment surfaces |
| **Mint / green** | More distant scanned surfaces within the scan range |
| **White / light gray** | Agents and a non-pursuing monster |
| **Red** | A monster in active pursuit |
| **Golden yellow — #FFD54A** | Blueprint clues |
| **Amber** | Locked exit marker |
| **Green** | Unlocked exit marker |
| **Pink** | Holding-area marker for captured teammates |

Surface orientation and distance fog also affect brightness. Red monster points indicate pursuit behavior, not simply a farther scan distance.

## The monster

The monster glides through the building using **idle, patrol, investigate, chase, and search** states. It follows navigation geometry, searches last-known positions after losing sight, leans forward during pursuit, and retracts its arms in narrow corridors.

Its scanned shape preserves the rounded head, overhead curved appendage, long claws, and openings in its body. Non-pursuit points are white; pursuit points turn red and jitter more strongly. Scanned monster points leave fading **world-space trails for approximately three seconds**.

Collecting more clues increases its aggression. The final clue opens the exit and begins the final pursuit.

Audio helps communicate danger: the heartbeat speeds up as the monster gets closer, alongside directional teammate footsteps and low-frequency monster sounds.

### Damage, capture, and rescue

- Each agent starts with **two health points**. One hit injures them; a second hit downs them.
- Confirmed damage briefly adds a **red edge gradient for about 0.85 seconds** and **subtle screen shake for about 0.32 seconds**. Reduced-motion settings retain the red feedback while disabling shake.
- The monster can capture a downed agent and carry them to the **pink holding-area marker**.
- A teammate must hold **F continuously for five seconds**, near the holding area, within the **30-second rescue window**. A rescued agent returns with one health point.
- Healing potions restore an injured agent to full health. Speed potions give a **30% movement boost for four seconds**.

## Paper clues and waypoint icons

Blueprint clues resemble **rolled paper tied with a ribbon**. Each clue uses **6,000 golden-yellow points**, with a 1.5 px core point size, subtle glow, floating motion, and rotation.

The clue floats 0.25 m above its placement surface, oscillates by +/-0.08 m over a 2.5-second cycle, and completes a rotation every eight seconds. Once discovered through LiDAR, it remains visible until collected, subject to physical occlusion. Collection disperses its yellow particles and fades them out over approximately two seconds.

The exit and holding-area icons are **pass-through signs**, not solid obstacles. They do not block movement or scan rays. The actual exit, capture, and rescue interactions remain at their marked locations.

| Golden blueprint clue | Damage feedback |
|---|---|
| ![Rolled-paper blueprint clue](deliverables/Trapped_in_Avery_Capture_Pack_2026-12-02/screenshots/18_blueprint_close.png) | ![Red impact gradient after damage](deliverables/Trapped_in_Avery_Capture_Pack_2026-12-02/screenshots/28_damage_impact.png) |

## AI simulation and path analysis

Select **AI simulation** in the start menu to let all four agents act autonomously. Each agent maintains its own observations and explores, searches for clues, avoids the monster, and attempts to escape. Agents use the building's navigation graph and physical stair traversal rather than teleporting between floors.

The analysis panel shows the observed agent's remembered space, last sightings, and planned route. In simulation mode, its speed button cycles through **1x, 2x, and 4x**.

Choose **End & View Paths** to review movement trajectories and download a CSV. The CSV includes simulation time, horizontal position, floor elevation, and agent state. The result map is a plan-view projection; the CSV retains elevation for multi-floor analysis.

## Screenshots and explanation pack

The repository includes **32 original 1600 x 1000 PNG captures**, covering the characters, near/far scans, monster states, trails, clues, waypoint icons, capture/rescue, damage feedback, stairs, and AI analysis.

- [Browse the screenshots](deliverables/Trapped_in_Avery_Capture_Pack_2026-12-02/screenshots)
- [View the complete contact sheet](deliverables/Trapped_in_Avery_Capture_Pack_2026-12-02/CONTACT_SHEET.png)
- [Read the Korean capture guide](deliverables/Trapped_in_Avery_Capture_Pack_2026-12-02/README_KO.md)
- [Download the capture pack ZIP](deliverables/Trapped_in_Avery_Capture_Pack_2026-12-02.zip)

Captures **02, 03, and 32** document actual autonomous simulation runs. The remaining images are **staged in-engine demonstrations** with selected positions or events to clearly explain a feature. They use the real game assets, rules, and renderer. The pack's `index.html` and `sequence.html` can be opened locally after extraction; the sequence viewer compares still captures rather than playing a real-time recording.

## Run locally

Use a recent Chrome or Edge browser with WebGL and compressed-stream support. A recent Node.js installation is needed for the included local server and tests.

```sh
git clone https://github.com/Hoonizzz/lidar-monster-game.git
cd lidar-monster-game
node tools/qa-server.cjs
```

Open **http://127.0.0.1:5500/index.html**. Serve the files over HTTP rather than opening `index.html` directly from the filesystem, so the browser can load the model assets.

The committed runtime map files are sufficient to play. The large original OBJ/MTL source files are not required.

## Project structure

| File or directory | Purpose |
|---|---|
| `index.html` | Start screen, character selection, HUD, and controls |
| `nightmare-game.js` | Game integration, WebGL point rendering, input, and analysis |
| `nightmare-engine.js` | Gameplay rules, perception, AI, objectives, capture, and rescue |
| `nightmare-map.js` | Map loading, surface raycasts, layered navigation, and movement |
| `nightmare-entities.js` | Monster, agent, and paper-clue models and point-cloud behavior |
| `nightmare-landmarks.js` | Pass-through exit and holding-area icons |
| `nightmare-feedback.js` | Confirmed-hit gradient and screen shake |
| `nightmare-audio.js` | Heartbeat, pickup feedback, and spatial ambience |
| `gsapp_characters/` | AAD, AUD, RED, and CDP model assets |
| `asset/models/` | Compressed building geometry, navigation, and metadata |
| `tools/` | Map preparation, simulation checks, and browser QA fixtures |
| `deliverables/` | Screenshot gallery, explanations, and capture archive |

## Validation

Run the automated gameplay, audio, map, model, waypoint, and damage-feedback tests:

```sh
node --test nightmare.test.js nightmare-audio.test.js nightmare-map.test.js nightmare-entities.test.js nightmare-studio.test.js nightmare-landmarks.test.js nightmare-feedback.test.js
```

Run the real-map movement simulation:

```sh
node tools/simulate-entities.cjs
```

It checks three seeded 180-second runs with the studio characters and their body colliders, reporting movement stalls and sampled wall penetration. These are finite regression checks, not a guarantee for every possible interaction.

For implementation and QA details, see [studio mechanics](tools/studio-implementation.md), [monster integration](tools/monster-implementation.md), and the [semantic model](SEMANTIC_MODEL.md).

Pushes to `main` run the automated tests and deploy the static game through the repository's [GitHub Pages workflow](.github/workflows/pages.yml).
