# BHAYANDER OPEN WORLD

An original, GTA-inspired **Indian open-world game** set in Bhayander East & West, Maharashtra.
Runs entirely in the browser. Three.js, zero build step, no installs, designed to play on an
ordinary 8 GB RAM laptop.

## Play now (no install needed)

**Open this link in any browser (laptop or phone):**

**https://jiteshoffice1234-star.github.io/bhayander-open-world/**

That is the live game on GitHub Pages. It always serves the newest build (currently **v0.9.9**).
Saves live in your browser (IndexedDB), one save per device.

## Screenshots

![Main menu](docs/screenshots/menu.png)

![Gameplay](docs/screenshots/gameplay.png)

## Deployment

- Hosted on **GitHub Pages**, deployed straight from the `main` branch: every push to main updates the live link above automatically.
- The running version is shown in the menu footer at the bottom of the start screen (for example `v0.9.9`).
- To run it locally instead: `python3 -m http.server 8000`, then open http://localhost:8000. No build step, no API keys, no backend.

## Releases

Every phase lands as a tagged release with notes: https://github.com/jiteshoffice1234-star/bhayander-open-world/releases

- **v0.9.9 (Dec 5, 2026)** - Phase G8 audio: per-vehicle engine voices, city ambience (crows, train horns, station announcements), footsteps, rain, police siren, mission jingle, and a 3-station procedural radio (R to cycle in a vehicle).
- Earlier phases: G7 missions and narrative (v0.9.7/8), G6 vehicles and traffic (v0.9.6), G5 NPC life (v0.9.5), G4 weather (v0.9.4), G3 lighting (v0.9.3).

## Controls

WASD move/steer - Shift sprint - Space jump/handbrake - F enter/exit vehicle -
V first/third person - E interact - H horn - M map - P pause.

## What is in v0.2 "Real Streets"

- Real Bhayander road and rail network from OpenStreetMap (12.9 x 11.1 km area, 2,628 road
  ways, 47 rail ways), traffic driving the actual road graph with left-hand lanes
- Station placed at the real Bhayandar railway line position; landmarks spread over nearby
  real junctions; procedural buildings along real streets
- Stylised-grid fallback keeps the game playable even if map data fails to load

## What was in v0.1 "First Drive"

- Procedural Bhayander: road grid, footpaths, buildings with Indian palette, markets, police
  station, hospital, petrol pump, park, streetlights, trees
- Railway corridor with a moving local train and Bhayandar-style station
- On-foot player: walk, sprint, jump, third/first person camera with collision
- Drivable vehicles: hatchback, sedan, SUV, motorcycle, scooter, auto-rickshaw, bus, police jeep
- Indian traffic AI (left-hand driving), signals, pedestrians
- Wanted system with police pursuit and arrest
- Two story missions, a repeatable delivery job, chai stall, money
- Day/night cycle, WebAudio engine/horn sounds, minimap and full map with waypoints
- Save/load with versioned IndexedDB slots, autosave, settings

## Documentation

PROJECT_STATUS.md, ROADMAP.md, CONTROLS.md, TECHNICAL_ARCHITECTURE.md, TEST_REPORT.md,
ASSET_CREDITS.md

## Licence

MIT for the code. Map data inspired by OpenStreetMap will follow ODbL attribution when the
real-geometry phase lands (see ROADMAP).
