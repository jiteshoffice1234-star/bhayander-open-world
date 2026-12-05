# PROJECT AUDIT — BHAYANDER OPEN WORLD

Updated: 2026-12-05 (v0.6.0). Repository: https://github.com/jiteshoffice1234-star/bhayander-open-world (public, branch `main`).
Live: https://jiteshoffice1234-star.github.io/bhayander-open-world/

## 1. Identity
An original Indian open-world browser game set in Bhayander East & West, Mira-Bhayandar, Maharashtra.
GTA VI is the quality bar, not the content: every character, name, dialogue, logo, mission and asset is original.
No GTA copyrighted content is used or will be used.

## 2. Engine and stack (verified from source)
- Engine: Three.js via ES modules + WebGL, no bundler, no build step, static GitHub Pages deploy.
- NOT Godot/Unreal/Unity and not migrating: the game is a browser game that runs on an 8 GB RAM Windows laptop
  with zero installs; a native-engine migration would discard five phases of working code, break the
  run-anywhere promise, and show no technical necessity. All visual quality goals below are achievable in Three.js.
- Data: real street graph from OpenStreetMap (ODbL, attribution kept in ASSET_CREDITS.md), served as JSON.
- Saves: IndexedDB.

## 3. Source inventory (this run, `wc -l src/*.js`)
| File | Lines | Role |
|---|---|---|
| world.js | 600 | OSM streets, roads, rail, buildings, landmarks, POIs, scenery (lamps/trees/palms/zebra/lane dashes), day-night hooks |
| main.js | 435 | loop, input, combat, wanted, interactions, debug HUD |
| traffic.js | 366 | vehicles, traffic graph, pedestrians, police, roadblocks |
| life.js | 224 | store, scooter, showroom/garage, flat, petrol, economy |
| vehicle.js | 159 | vehicle meshes (rickshaw, scooter, bike, hatch, sedan, SUV, bus, taxi), paint variety, headlight beams |
| characters.js | 127 | articulated low-poly humans, canvas faces, saree variants, walk/run cycles |
| daynight.js | 121 | sun/moon/stars/clouds sky dome, streetlight and glow state |
| missions.js | 109 | mission system (early) |
| player.js | 115 | player controls, camera |
| hud.js | 101 | money, stars, health, speed, weapon, fuel, minimap, big map, clock |
| ui.js, audio.js, config.js | 146 | menu/UI shell, audio stub, tuning constants |
| Total | 2,479 | |

## 4. What works today (play-verified this run)
- Real Bhayander street network (bhayander_roads.json HTTP 200), rail corridor, station, landmark buildings.
- Movement, enter/exit vehicles, combat, wanted stars, police chases, roadblocks.
- Economy: shop purchase, scooter, showroom/garage, flat purchase (Rs.1,00,000) with rest/save, petrol refuel (Rs.97 exact).
- Day/night full system: HUD clock, gradient sky with sun/moon/stars/clouds, night streetlights with glow,
  night headlight beams, dawn/dusk palettes. Debug HUD confirms 420 lamps, 700 trees, 19 palms, 175 zebra crossings, 821 lane dashes.
- Characters with painted faces, hair, clothing palettes (incl. 4 saree variants), walk/run/idle cycles.
- Vehicle variety incl. black-yellow taxis, paint palettes, rooftop water tanks, canvas shop signboards.

## 5. Key gaps (drives the roadmap)
- No shadows/normal/PBR-quality materials yet; buildings are flat-colour boxes with canvas facades.
- No weather (rain/monsoon), no wet-road reflection, no fog-by-weather.
- No audio content beyond a stub; no engine/ambient/dialogue sound.
- NPCs are path-walkers: no schedules, no dialogue, no reactions to player events.
- No interiors, no dialogue system, no inventory, thin missions.
- Game-time sim runs ~0.6x wall-clock under dt clamping when fps drops; perf work needed.

## 6. Standing constraints
- Runs on the owner's 8 GB RAM Windows laptop; near-field LOD only, instanced distant geometry.
- No spending, paid services or paid assets. Free/licensed assets only, attribution recorded.
- Quality over speed; no deadline. Autonomous build on reversible decisions.
