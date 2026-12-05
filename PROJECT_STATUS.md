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

## 2026-12-05 - v0.6.0 day/night full system (verified live)
- HUD clock pill top-center tracking the game clock through the whole cycle.
- Night headlight beams on all 8 vehicle types (additive cones, toggle with the night flag).
- Dashed centre lines on main roads (821 marks) + scenery counters in the debug line
  (lamps 420, trees 700, palms 19, zebra 175, dashes 821 - all confirmed built).
- Live verification (debug browser, new game): sunset red sky at 5:36 PM, blue hour at 6:38 PM,
  full night with stars and dark clouds by 7:35 PM, night lighting state flipped past 8:00 PM.
  No console errors. Streetlight glow cones render; camera-angle confirmation of beams pending a street view.
- Docs suite added per the master development prompt: PROJECT_AUDIT, GAMEPLAY_AUDIT, GRAPHICS_AUDIT,
  ASSET_INVENTORY, DEVELOPMENT_ROADMAP, BHAYANDER_REFERENCE_DATABASE, ASSET_LICENSES.
- Engine stays Three.js/WebGL (browser game, 8 GB RAM target, no migration necessity).

## 2026-12-05 - v0.7.0 mobile touch support
- Game is now playable on phones: joystick + buttons + drag-look, light graphics profile on touch devices.
- Desktop untouched; ?touch=1 previews the controls. Verification below in TEST_REPORT.

## 2026-12-05 - v0.8.0 Phase G1 material pass (verified live)
- Procedural facade texture system (canvas, seeded): 4x4 window tiles with per-window
  variety, sills, AC boxes under windows, rain-grime streaks, age blotches; 6 palette
  variants across all instanced buildings plus gentle per-building brightness jitter.
- Buildings bucketed by variant x texture repeat so window scale stays true per size;
  one instanced draw call per bucket (draw-call cost roughly flat).
- Rooftop clutter: water tanks kept, AC units and dishes added on mid/tall roofs.
- Roads and footpaths get a subtle asphalt grain (world-planar UVs, seamless across
  segments); open ground gets a dirt-grain tint.
- Live verification (new game, debug): window grids and lit windows visible across
  streetscapes, varied facades, grain on ground/roads, no console errors, counters intact.
- Next: Phase G2 street detail (cables, shutters, stalls, posters, drain covers, dogs).
