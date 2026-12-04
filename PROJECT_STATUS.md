# PROJECT STATUS

Updated: 2026-12-04, v0.1.0 "First Drive"

## Working now
- World generation: 10x10 block grid, roads, footpaths, lane markings, instanced buildings,
  window bands, signboards, streetlights, trees, landmarks (police, hospital, market, park,
  petrol pump), railway corridor, station, moving local train
- Player: third/first person, walk/sprint/jump, building collision, camera collision
- Vehicles: 8 Indian vehicle types, arcade physics, enter/exit, damage-free collisions
- Traffic AI: graph-following cars, traffic signals, avoidance; pedestrians on footpaths
- Wanted system: stars, police pursuit, arrest and fine, decay
- Missions: Welcome to Bhayander, First Ride, repeatable delivery job; chai stall heal
- HUD: money, stars, health, speed, objective, prompts, minimap; full map with click waypoints
- Day/night cycle, engine/horn audio, save/load, settings, autosave

## Known limitations (honest list)
- City is a stylised grid inspired by Bhayander, not yet real OSM geometry
- Combat/weapons not yet implemented (planned phase 3)
- No weather yet (rain/fog planned); streetlamp brightness does not yet change at night
- No interior buildings; station area is exterior only
- Traffic signal timing is global, not per-intersection
