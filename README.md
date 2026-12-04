# BHAYANDER OPEN WORLD

An original, GTA-inspired **Indian open-world game** set in Bhayander East & West, Maharashtra.
Runs entirely in the browser. Three.js, zero build step, no installs, designed to play on an
ordinary 8 GB RAM laptop.

## Play

Open the hosted page (GitHub Pages) or serve locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

No build step, no API keys, no backend. Saves live in your browser (IndexedDB).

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
