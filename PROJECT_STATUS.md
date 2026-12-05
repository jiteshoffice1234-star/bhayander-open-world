# PROJECT STATUS

Updated: 2026-12-05, v0.5.6 (phase 4 complete + graphics pass 1)

## Working now
- World generation: 10x10 block grid, roads, footpaths, lane markings, instanced buildings,
  window bands, signboards, streetlights, trees, landmarks (police, hospital, market, park,
  petrol pump), railway corridor, station, moving local train
- Player: third/first person, walk/sprint/jump, building collision, camera collision
- Vehicles: 8 Indian vehicle types, arcade physics, enter/exit, damage-free collisions
- Traffic AI: graph-following cars, traffic signals, avoidance; pedestrians on footpaths
- Wanted system: stars, police pursuit, arrest and fine, decay, roadblocks at 3+ stars
- Weapons: fists, lathi, pistol (dev-granted; shop access planned)
- Life systems: general store (vada pav heal), vehicle showroom (buy scooters/cars), garage
  (store/bring out vehicles), flat purchase with rest/save, petrol refuelling with fuel drain
- Missions: Welcome to Bhayander, First Ride, repeatable delivery job; chai stall heal
- HUD: money, stars, health, speed, objective, prompts, minimap; full map with click waypoints
- Day/night cycle, engine/horn audio, save/load, settings, autosave
- Characters: articulated humans with painted canvas faces, hair, clothes; walk/run/idle
  animation for the player and near-field pedestrians (LOD); cars have glass window bands
- Buildings: canvas facade textures with lit windows; text signboards on landmark shops

## Known limitations (honest list)
- Roads and rails are real OSM geometry; buildings and landmark buildings are procedural
  approximations near their real locations
- Minimap draws a 560 m local window; full map shows the whole 13 x 11 km city
- Streetlamp brightness does not yet change at night; no weather yet; no interiors
- Traffic signals use one global phase, not per-junction timing
- Combat is unarmed/lathi/pistol only; no melee weapon shop yet
- Police escalation exists (1-5 stars, roadblocks) but no helicopter-style pursuit
- No weather yet (rain/fog planned); streetlamp brightness does not yet change at night
- No interior buildings; station area is exterior only
- Traffic signal timing is global, not per-intersection
